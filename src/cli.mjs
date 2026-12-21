// Command line front end. Every network call needs --consent; nothing is read from the environment.

import { readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { parseHostname } from './domain.mjs';
import { runScan, pollScan, isScanId, LIMITS, ORIGIN, VERSION } from './client.mjs';
import { cleanResult, isObj, isoTime } from './sanitize.mjs';
import { compareRecords, toRecord, parseInstant } from './compare.mjs';
import { NOTICE, plainOutcome, plainCompare, plainHandoff } from './format.mjs';

export const EXIT = { ok: 0, noScore: 1, usage: 2, pending: 3, limited: 4, error: 5, unverified: 6 };

const HELP = `nexis-scan ${VERSION}: free AI-readiness scan of one public website

Usage
  nexis-scan validate <hostname> [--json]          Check a hostname offline. Nothing is sent.
  nexis-scan scan <hostname> --consent [--json]    Start one scan and wait for it.
  nexis-scan resume <id> --consent [--json]        Poll an existing scan. Never starts a new one.
  nexis-scan compare <earlier.json> <later.json> [--deployed-at <UTC time>] [--strict] [--json]
  nexis-scan handoff <result.json> [--before <earlier.json>] [--deployed-at <UTC time>]
  nexis-scan record <result.json>                  Print the small record to keep (no free text) for later comparisons.

Options
  --consent        Required for scan and resume. It says you may check this public website and agree to send
                   its hostname (and, to resume, the scan id) to Nexis AI at ${ORIGIN}.
  --json           Machine-readable output. Text inside it is untrusted data.
  --out <file>     scan and resume: also save the JSON result to a new file (UTF-8). Never overwrites.
  --max-polls <n>  Status checks after the first answer, 1 to ${LIMITS.maxPolls} (default ${LIMITS.maxPolls}), at least 5 seconds apart.
  --deployed-at    UTC time the release finished, such as 2026-12-21T09:30:00Z.
  --strict         compare: exit ${EXIT.unverified} unless the comparison is verified.

Exit codes
  0 measured    1 finished without a score (never a zero)    2 bad input or no consent    3 still pending (resume with the id)
  4 limit or service unavailable    5 error or scan failed    6 comparison not verified (with --strict)

Data sent: the hostname and ordinary request metadata. Never put credentials, private addresses or paths in a request.
Use it only for websites you are authorised to check. ${NOTICE}
`;

const VALUE_FLAGS = new Set(['max-polls', 'deployed-at', 'before', 'out']);
const BOOL_FLAGS = new Set(['consent', 'json', 'strict', 'help', 'version']);

function parseArgs(argv) {
  const flags = {}, args = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') { flags.help = true; continue; }
    if (!a.startsWith('--')) { args.push(a); continue; }
    const [name, inline] = a.slice(2).split(/=(.*)/s, 2);
    if (BOOL_FLAGS.has(name)) { if (inline !== undefined) return { error: `--${name} takes no value.` }; flags[name] = true; }
    else if (VALUE_FLAGS.has(name)) {
      const value = inline ?? argv[++i];
      if (value === undefined || value.startsWith('--')) return { error: `--${name} needs a value.` };
      flags[name] = value;
    } else return { error: `Unknown option --${name}.` };
  }
  return { flags, args };
}

/** Saved results may come from a Windows shell: strip a UTF-8 BOM and read UTF-16LE (what > writes in PowerShell 5.1). */
export function decodeJsonBytes(bytes) {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  const start = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(start));
}

function readJson(path) {
  try {
    if (statSync(path).size > LIMITS.maxBytes) throw new Error('large');
    return JSON.parse(decodeJsonBytes(readFileSync(path)));
  } catch { return null; }
}

const resumeCommand = (kind, id) => `nexis-scan.mjs ${kind} ${id} --consent`;

export async function run(argv, deps = {}) {
  const out = deps.stdout ?? ((s) => process.stdout.write(s));
  const err = deps.stderr ?? ((s) => process.stderr.write(s));
  const now = deps.now ?? Date.now;
  const parsed = parseArgs(argv);
  if (parsed.error) { err(`${parsed.error}\nRun nexis-scan --help.\n`); return EXIT.usage; }
  const { flags, args } = parsed;
  const [command, ...rest] = args;
  if (flags.version) { out(`${VERSION}\n`); return EXIT.ok; }
  if (flags.help || !command || command === 'help') { out(HELP); return command || flags.help ? EXIT.ok : EXIT.usage; }
  const say = (text) => out(text.endsWith('\n') ? text : text + '\n');
  const json = (value) => out(JSON.stringify(value, null, 2) + '\n');
  const usage = (m) => { err(`${m}\nRun nexis-scan --help.\n`); return EXIT.usage; };
  let deployedAt = null;
  if (flags['deployed-at'] !== undefined) {
    if (parseInstant(flags['deployed-at']) == null) return usage('--deployed-at needs a UTC timestamp such as 2026-12-21T09:30:00Z.');
    deployedAt = flags['deployed-at'];
  }

  if (command === 'validate') {
    if (rest.length !== 1) return usage('validate takes one hostname.');
    const r = parseHostname(rest[0]);
    if (flags.json) json(r.ok ? { ok: true, domain: r.domain, sends: { method: 'POST', url: `${ORIGIN}/v1/scan`, body: { domain: r.domain } } } : { ok: false, reason: r.reason });
    else say(r.ok ? `OK: ${r.domain}\nA scan would send only this hostname to ${ORIGIN}/v1/scan. Nothing was sent.` : `Not accepted: ${r.reason}`);
    return r.ok ? EXIT.ok : EXIT.usage;
  }

  if (command === 'scan' || command === 'resume') {
    if (rest.length !== 1) return usage(`${command} takes one ${command === 'scan' ? 'hostname' : 'scan id'}.`);
    let maxPolls = LIMITS.maxPolls;
    if (flags['max-polls'] !== undefined) {
      maxPolls = Number(flags['max-polls']);
      if (!Number.isInteger(maxPolls) || maxPolls < 1 || maxPolls > LIMITS.maxPolls) return usage(`--max-polls must be a whole number from 1 to ${LIMITS.maxPolls}.`);
    }
    if (flags.out !== undefined && (flags.out === '' || existsSync(flags.out))) return usage('--out needs a new file name. Nothing was sent.');
    let domain = null;
    if (command === 'scan') {
      const host = parseHostname(rest[0]);
      if (!host.ok) return usage(`Not accepted: ${host.reason} Nothing was sent.`);
      domain = host.domain;
    } else if (!isScanId(rest[0])) return usage('That is not a scan id. Nothing was sent.');
    if (!flags.consent) {
      err(`Nothing was sent. This would send ${command === 'scan' ? `the public hostname ${domain}` : 'the scan id'} to ${ORIGIN} (Nexis AI).\n` +
        'Add --consent only if you are authorised to check this public website and agree to that.\n');
      return EXIT.usage;
    }
    const callDeps = { fetch: deps.fetch ?? globalThis.fetch, sleep: deps.sleep };
    const opts = { maxPolls, onWait: flags.json ? undefined : (ms, n, total) => err(`Waiting ${Math.round(ms / 1000)} s before check ${n} of ${total}...\n`) };
    const outcome = command === 'scan' ? await runScan(domain, callDeps, opts) : await pollScan(rest[0], callDeps, opts);
    const retrievedAt = new Date(now()).toISOString();
    const payload = { schema: 'nexis-scan-cli/1', retrieved_at: retrievedAt, notice: NOTICE, ...outcome, ...(outcome.outcome === 'pending' ? { resume: resumeCommand('resume', outcome.id) } : {}) };
    if (flags.json) json(payload);
    else out(plainOutcome(outcome, { retrievedAt, command: resumeCommand }));
    if (flags.out !== undefined) {
      try { writeFileSync(flags.out, JSON.stringify(payload, null, 2) + '\n', { flag: 'wx', encoding: 'utf8' }); }
      catch { err('The result could not be saved to the --out file.\n'); return EXIT.error; }
    }
    switch (outcome.outcome) {
      case 'done': return outcome.result.score == null ? EXIT.noScore : EXIT.ok;
      case 'pending': return EXIT.pending;
      case 'limited': return EXIT.limited;
      case 'failed': return EXIT.error;
      case 'invalid': return EXIT.usage;
      default: return EXIT.error;
    }
  }

  if (command === 'compare') {
    if (rest.length !== 2) return usage('compare takes two saved result files.');
    const [a, b] = rest.map((p) => readJson(p));
    if (!a || !b) return usage('Both files must be readable JSON of at most 256 KB.');
    const c = compareRecords(a, b, { deployedAt, now: now() });
    if (flags.json) json({ schema: 'nexis-scan-cli/1', ...c }); else out(plainCompare(c));
    return flags.strict && c.status !== 'verified' ? EXIT.unverified : EXIT.ok;
  }

  if (command === 'record') {
    if (rest.length !== 1) return usage('record takes one saved result file.');
    const rec = toRecord(readJson(rest[0]));
    if (!rec || rec.score === undefined || !rec.scanned_at) return usage('That file is not a saved scan result.');
    json(rec);
    return EXIT.ok;
  }

  if (command === 'handoff') {
    if (rest.length !== 1) return usage('handoff takes one saved result file.');
    const data = readJson(rest[0]);
    const result = isObj(data) ? cleanResult(isObj(data.result) ? data.result : null, { rubric: data.rubric }) : null;
    if (!result || !result.domain) return usage('That file is not a saved scan result (use the JSON from nexis-scan scan --json).');
    let comparison = null;
    if (flags.before !== undefined) {
      const before = readJson(flags.before);
      if (!before || !toRecord(before)) return usage('--before must be a saved result or record.');
      comparison = compareRecords(before, data, { deployedAt, now: now() });
    } else if (deployedAt) return usage('--deployed-at needs --before.');
    out(plainHandoff({ result, cached: data.cached === true ? true : null, retrievedAt: isoTime(data.retrieved_at) || null, comparison }));
    return EXIT.ok;
  }

  return usage(`Unknown command ${JSON.stringify(String(command).slice(0, 40))}.`);
}
