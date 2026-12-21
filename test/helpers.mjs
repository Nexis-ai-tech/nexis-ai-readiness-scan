// Offline test helpers: a scripted fetch that records every request, and a sleep that never waits.
export const ID = '0b6f3c1e-8d2a-4c57-9a41-5e3b7c9d1f20';

export function reply(status, body, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(text, { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}

export function scripted(...replies) {
  const calls = [];
  const queue = [...replies];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (!next) throw new Error('unexpected extra request');
    if (next instanceof Error) throw next;
    return typeof next === 'function' ? next(url, init) : next;
  };
  fetch.calls = calls;
  return fetch;
}

export function sleeps() {
  const waited = [];
  const sleep = async (ms) => { waited.push(ms); };
  sleep.waited = waited;
  return sleep;
}

export const RESULT = {
  domain: 'my-shop.co.th', score: 72, rubric: 3, scanned_at: '2026-12-21T05:00:00.000Z',
  areas: [{ label: 'Readable by AI', points: 14, max: 20, known: true }, { label: 'Structured data', points: 0, max: 20, known: false }],
  top: [{ label: 'No llms.txt', state: 'fail', found: 'No llms.txt file was found.', why: 'Assistants have no short guide to the site.' }],
  passed: 5, total: 9, problem: null,
};
export const done = (extra = {}, result = RESULT) => ({ ok: true, status: 'done', id: ID, result, rubric: 3, allowance: { website_scans_left_today: 2 }, ...extra });
export const queued = (extra = {}) => ({ ok: true, status: 'queued', id: ID, poll: `https://agents.nexis-ai.tech/v1/scan/${ID}`, retry_after: 5, ...extra });

export function capture() {
  const buf = { out: '', err: '' };
  return { buf, stdout: (s) => { buf.out += s; }, stderr: (s) => { buf.err += s; } };
}

/** A global fetch that fails the test if anything reaches it. */
export const forbidden = () => { throw new Error('network call attempted'); };
