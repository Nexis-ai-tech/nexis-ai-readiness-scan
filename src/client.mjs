// The only network code. One fixed HTTPS origin, one POST per scan, bounded polling, no redirects, no cookies,
// no credentials, no environment variables, no forwarded headers. fetch and sleep are passed in so tests run offline.

import { cleanResult, isObj, recordOf } from './sanitize.mjs';

export const VERSION = '1.0.0';
export const ORIGIN = 'https://agents.nexis-ai.tech';
export const USER_AGENT = 'NexisScanCLI/1.0';
export const LIMITS = { maxPolls: 12, minWaitMs: 5_000, maxWaitMs: 30_000, timeoutMs: 30_000, maxBytes: 262_144 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERSON_REF = /^p\.[A-Za-z0-9_-]{1,398}$/;
export const isScanId = (id) => typeof id === 'string' && (UUID.test(id) || PERSON_REF.test(id));

/** Our own wording for every refusal. The service's message text is never repeated back. */
export const REASONS = {
  per_minute: 'Too many scan requests in the last minute.',
  domain_daily: 'This website has used its free scans for today.',
  caller_daily: 'The daily limit of new websites has been reached.',
  system_daily: 'The free scan has reached its daily limit.',
  busy: 'The scan queue is full.',
  paused: 'The scan queue is paused for a moment.',
  unavailable: 'The scan is not available right now.',
};

const fail = (outcome, code, message, extra = {}) => ({ outcome, code, message, ...extra });
const retrySeconds = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.ceil(v), 86_400) : null);

/** One request to the fixed origin. Returns { status, json } or a failure outcome. */
async function call(deps, method, path, body) {
  const doFetch = deps.fetch;
  if (typeof doFetch !== 'function') return fail('error', 'no_fetch', 'This Node.js has no fetch. Use Node 18.17 or newer.');
  const headers = { Accept: 'application/json', 'User-Agent': USER_AGENT };
  const init = { method, headers, redirect: 'manual', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' };
  if (body !== undefined) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
  const timer = typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(LIMITS.timeoutMs) : undefined;
  if (timer) init.signal = timer;
  let res;
  try { res = await doFetch(ORIGIN + path, init); }
  catch (e) { return fail('error', e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : 'network', 'The scan service could not be reached.'); }
  if (res.status >= 300 && res.status < 400) return fail('error', 'redirect', 'The service answered with a redirect. Redirects are not followed.');
  if (typeof res.url === 'string' && res.url && !res.url.startsWith(ORIGIN + '/')) return fail('error', 'redirect', 'The answer did not come from the fixed address.');
  if (!/json/i.test(res.headers?.get?.('content-type') ?? '')) return fail('error', 'not_json', 'The service answered with something other than JSON.');
  let text;
  try { text = await readCapped(res); } catch { return fail('error', 'too_large', 'The answer was too large or could not be read.'); }
  let json;
  try { json = JSON.parse(text); } catch { return fail('error', 'not_json', 'The service answered with something other than JSON.'); }
  return { status: res.status, json };
}

async function readCapped(res) {
  const reader = res.body?.getReader?.();
  if (!reader) {
    const text = await res.text();
    if (text.length > LIMITS.maxBytes) throw new Error('too large');
    return text;
  }
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > LIMITS.maxBytes) { await reader.cancel().catch(() => {}); throw new Error('too large'); }
    chunks.push(value);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks));
}

/** Turns one answer into an outcome. Only whitelisted, cleaned fields are kept. */
export function interpret(reply, { id } = {}) {
  if (reply.outcome) return reply;
  const { status, json } = reply;
  if (!isObj(json)) return fail('error', 'bad_response', 'The answer was not in the expected shape.');
  const code = typeof json.error === 'string' ? json.error : '';
  if (status === 200 && json.ok === true && json.status === 'done' && isObj(json.result)) {
    const result = cleanResult(json.result, { rubric: json.rubric });
    return {
      outcome: 'done', id: isScanId(json.id) ? json.id : id ?? null, cached: json.cached === true ? true : null, result,
      record: recordOf(result, json.cached === true ? true : null),
      allowance: Number.isSafeInteger(json.allowance?.website_scans_left_today) ? { website_scans_left_today: json.allowance.website_scans_left_today } : null,
    };
  }
  if ((status === 202 || status === 200) && (json.status === 'queued' || json.status === 'running')) {
    const next = isScanId(json.id) ? json.id : id;
    if (!isScanId(next)) return fail('error', 'bad_response', 'The answer had no usable scan id.');
    return { outcome: 'pending', id: next, state: json.status, retry_after: retrySeconds(json.retry_after) ?? 5 };
  }
  if (status === 200 && json.status === 'failed') return fail('failed', 'failed', 'The scan did not finish. It can be asked for again later.', id ? { id } : {});
  if (status === 429 || status === 503) {
    const reason = Object.hasOwn(REASONS, code) ? code : (status === 503 ? 'unavailable' : 'per_minute');
    const last = cleanResult(json.last_result, { rubric: json.rubric });
    return { outcome: 'limited', code: reason, message: REASONS[reason], retry_after: retrySeconds(json.retry_after), ...(last ? { last_result: last } : {}), ...(id ? { id } : {}) };
  }
  if (status === 400) return fail('invalid', 'bad_domain', 'The service did not accept that hostname.');
  if (status === 404) return fail('error', 'not_found', 'No scan with that id.');
  return fail('error', 'unexpected_status', `The service answered with HTTP ${Number.isInteger(status) ? status : 'unknown'}.`, id ? { id } : {});
}

/** Starts one scan (a single POST) and, if it is queued, polls its id: at most `maxPolls` times, never re-posting. */
export async function runScan(domain, deps, opts = {}) {
  const first = interpret(await call(deps, 'POST', '/v1/scan', { domain }));
  if (first.outcome !== 'pending') return first;
  return pollScan(first.id, deps, { ...opts, waitFirst: true, retryAfter: first.retry_after });
}

/** Polls an existing scan id with GET only. */
export async function pollScan(id, deps, opts = {}) {
  if (!isScanId(id)) return fail('invalid', 'bad_id', 'That is not a scan id.');
  const maxPolls = Math.min(Math.max(Number.isInteger(opts.maxPolls) ? opts.maxPolls : LIMITS.maxPolls, 1), LIMITS.maxPolls);
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  let retry = opts.retryAfter ?? 5;
  let last = { outcome: 'pending', id, state: 'queued', retry_after: retry };
  for (let n = 1; n <= maxPolls; n++) {
    if (n > 1 || opts.waitFirst) {
      if (retry * 1000 > LIMITS.maxWaitMs) return { ...last, polls: n - 1, stopped: 'The service asked for a longer wait. Resume later.' };
      const ms = Math.max(retry * 1000, LIMITS.minWaitMs);
      opts.onWait?.(ms, n, maxPolls);
      await sleep(ms);
    }
    const got = interpret(await call(deps, 'GET', `/v1/scan/${encodeURIComponent(id)}`), { id });
    if (got.outcome !== 'pending') return { ...got, id: got.id ?? id, polls: n };
    last = got;
    retry = got.retry_after;
  }
  return { ...last, polls: maxPolls, stopped: `Still running after ${maxPolls} checks.` };
}
