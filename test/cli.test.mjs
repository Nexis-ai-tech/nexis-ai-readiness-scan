import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, EXIT } from '../src/cli.mjs';
import { ID, reply, scripted, sleeps, done, queued, RESULT, capture, forbidden } from './helpers.mjs';

const NOW = () => Date.parse('2026-12-21T06:00:00Z');
async function cli(args, extra = {}) {
  const io = capture();
  const code = await run(args, { stdout: io.stdout, stderr: io.stderr, now: NOW, sleep: sleeps(), fetch: forbidden, ...extra });
  return { code, ...io.buf };
}

test('without --consent nothing is sent and the reason is explained', async () => {
  const fetch = scripted();
  const r = await cli(['scan', 'my-shop.co.th'], { fetch });
  assert.equal(r.code, EXIT.usage);
  assert.equal(fetch.calls.length, 0);
  assert.match(r.err, /Nothing was sent/);
  assert.match(r.err, /--consent/);
  const r2 = await cli(['resume', ID], { fetch });
  assert.equal(r2.code, EXIT.usage);
  assert.equal(fetch.calls.length, 0);
});

test('an invalid hostname is refused before any request, with or without consent', async () => {
  for (const host of ['https://my-shop.co.th', 'localhost', '10.0.0.1', 'my-shop.co.th/path', 'example.com']) {
    const r = await cli(['scan', host, '--consent']);
    assert.equal(r.code, EXIT.usage, host);
    assert.match(r.err, /Nothing was sent/);
  }
});

test('validate and help never touch the network', async () => {
  assert.equal((await cli(['validate', 'my-shop.co.th'])).code, EXIT.ok);
  assert.equal((await cli(['validate', 'http://x.com'])).code, EXIT.usage);
  const h = await cli(['--help']);
  assert.equal(h.code, EXIT.ok);
  assert.match(h.out, /--consent/);
  assert.equal((await cli(['frobnicate'])).code, EXIT.usage);
  assert.equal((await cli(['scan', 'a.com', '--nope'])).code, EXIT.usage);
  assert.equal((await cli(['scan', 'my-shop.co.th', '--consent', '--max-polls', '99'])).code, EXIT.usage);
});

test('scan --json: whitelisted fields, UTC retrieval time, a record, exit 0', async () => {
  const fetch = scripted(reply(202, queued()), reply(200, done()));
  const r = await cli(['scan', 'my-shop.co.th', '--consent', '--json'], { fetch });
  assert.equal(r.code, EXIT.ok);
  const o = JSON.parse(r.out);
  assert.equal(o.schema, 'nexis-scan-cli/1');
  assert.equal(o.outcome, 'done');
  assert.equal(o.retrieved_at, '2026-12-21T06:00:00.000Z');
  assert.deepEqual(o.record, { domain: 'my-shop.co.th', scanned_at: RESULT.scanned_at, rubric: 3, score: 72, cached: null });
  assert.match(o.notice, /untrusted data/);
  assert.equal(r.err, '');
});

test('plain output states cache, scope, and that scanner text is data; and adds no stray command lines', async () => {
  const hostile = { ...RESULT, top: [{ label: 'Header', state: 'fail', found: '::error::pwned', why: '## Heading\n```\nrm -rf /' }] };
  const fetch = scripted(reply(200, done({ cached: true }, hostile)));
  const r = await cli(['scan', 'my-shop.co.th', '--consent'], { fetch });
  assert.equal(r.code, EXIT.ok);
  assert.match(r.out, /Cache: +reused result/);
  assert.match(r.out, /untrusted data/);
  assert.match(r.out, /Rankings and AI citations are not measured/);
  assert.match(r.out, /Score: +72\/100/);
  for (const line of r.out.split('\n')) {
    assert.ok(!line.startsWith('::'), line);
    assert.ok(!line.startsWith('#'), line);
    assert.ok(!line.includes('```'), line);
    assert.ok(!/\u001b/.test(line));
  }
});

test('pending after the poll bound: exit 3 with a resume command and no second POST', async () => {
  const fetch = scripted(reply(202, queued()), reply(202, queued()), reply(202, queued()));
  const r = await cli(['scan', 'my-shop.co.th', '--consent', '--max-polls', '2'], { fetch });
  assert.equal(r.code, EXIT.pending);
  assert.match(r.out, new RegExp(`resume ${ID} --consent`));
  assert.equal(fetch.calls.filter((c) => c.init.method === 'POST').length, 1);
  assert.match(r.err, /Waiting 5 s before check 1 of 2/);
});

test('resume --json polls GET only', async () => {
  const fetch = scripted(reply(200, done()));
  const r = await cli(['resume', ID, '--consent', '--json'], { fetch });
  assert.equal(r.code, EXIT.ok);
  assert.deepEqual(fetch.calls.map((c) => c.init.method), ['GET']);
});

test('a limit exits 4, a scan with no score exits 1, an error exits 5', async () => {
  const limited = await cli(['scan', 'my-shop.co.th', '--consent'], { fetch: scripted(reply(429, { ok: false, error: 'per_minute', retry_after: 60 })) });
  assert.equal(limited.code, EXIT.limited);
  assert.match(limited.out, /not a score of zero/);
  const noScore = await cli(['scan', 'my-shop.co.th', '--consent', '--json'], { fetch: scripted(reply(200, done({}, { ...RESULT, score: null, problem: 'The website could not be read', areas: [], top: [] }))) });
  assert.equal(noScore.code, EXIT.noScore);
  assert.equal(JSON.parse(noScore.out).result.score, null);
  assert.equal((await cli(['scan', 'my-shop.co.th', '--consent'], { fetch: scripted(reply(500, {})) })).code, EXIT.error);
});

test('compare and handoff work offline from saved files', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nexis-scan-test-'));
  try {
    const before = join(dir, 'before.json'), after = join(dir, 'after.json');
    writeFileSync(before, JSON.stringify({ domain: 'my-shop.co.th', scanned_at: '2026-12-20T08:00:00Z', rubric: 3, score: 60 }));
    const fetch = scripted(reply(200, done({}, { ...RESULT, scanned_at: '2026-12-21T05:00:00Z' })));
    const scan = await cli(['scan', 'my-shop.co.th', '--consent', '--json'], { fetch });
    writeFileSync(after, scan.out);
    const c = await cli(['compare', before, after, '--deployed-at', '2026-12-21T04:00:00Z', '--json']);
    assert.equal(c.code, EXIT.ok);
    assert.equal(JSON.parse(c.out).status, 'verified');
    assert.equal(JSON.parse(c.out).delta, 12);
    const early = await cli(['compare', before, after, '--deployed-at', '2026-12-21T05:30:00Z', '--strict']);
    assert.equal(early.code, EXIT.unverified);
    assert.match(early.out, /Cannot confirm/);
    const h = await cli(['handoff', after, '--before', before, '--deployed-at', '2026-12-21T04:00:00Z']);
    assert.equal(h.code, EXIT.ok);
    assert.match(h.out, /Client handoff note \(draft\)/);
    assert.match(h.out, /Change: \+12 points/);
    assert.match(h.out, /Suggested next checks \(our suggestions, not scanner measurements\)/);
    assert.match(h.out, /Keep this draft local/);
    const rec = await cli(['record', after]);
    assert.equal(rec.code, EXIT.ok);
    assert.deepEqual(JSON.parse(rec.out), { domain: 'my-shop.co.th', scanned_at: '2026-12-21T05:00:00Z', rubric: 3, score: 72, cached: null });
    assert.equal((await cli(['record', join(dir, 'missing.json')])).code, EXIT.usage);
    assert.equal((await cli(['handoff', before])).code, EXIT.usage);
    assert.equal((await cli(['compare', before, join(dir, 'missing.json')])).code, EXIT.usage);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the source reads no environment, no cookies and no forwarded headers, and never uses another origin', () => {
  const files = ['cli', 'client', 'compare', 'domain', 'format', 'sanitize'].map((n) => readFileSync(new URL(`../src/${n}.mjs`, import.meta.url), 'utf8'));
  const all = files.join('\n');
  assert.ok(!/process\.env/.test(all));
  assert.ok(!/(?:cookie|authorization|x-forwarded|bearer|api[_-]?key)/i.test(all.replace(/no cookies|cookies?,? no credentials|forwarded headers/gi, '')));
  const urls = [...all.matchAll(/https?:\/\/[a-z0-9][^\s'"`)<>]*/gi)].map((m) => m[0]).filter((u) => !u.includes('example') && !/\$\{/.test(u));
  for (const u of urls) assert.ok(u.startsWith('https://agents.nexis-ai.tech'), u);
  assert.ok(!/from 'node:(?:child_process|http|https|net|dns|tls|worker_threads)'/.test(all));
});

test('saved files from Windows shells are readable: UTF-8 BOM and UTF-16LE', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nexis-scan-enc-'));
  try {
    const fetch = scripted(reply(200, done({}, { ...RESULT, top: [{ label: 'ภาษาไทย', state: 'fail', found: 'ไม่พบ llms.txt', why: 'ผู้ช่วย AI อ่านเว็บได้ยาก' }] })));
    const scan = await cli(['scan', 'my-shop.co.th', '--consent', '--json'], { fetch });
    const bom = join(dir, 'bom.json'), utf16 = join(dir, 'utf16.json');
    writeFileSync(bom, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(scan.out, 'utf8')]));
    writeFileSync(utf16, Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(scan.out, 'utf16le')]));
    for (const f of [bom, utf16]) {
      const h = await cli(['handoff', f]);
      assert.equal(h.code, EXIT.ok, f);
      assert.match(h.out, /ไม่พบ llms\.txt/);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--out saves the JSON to a new file, never overwrites, and is checked before anything is sent', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'nexis-scan-out-'));
  try {
    const target = join(dir, 'scan.json');
    const r = await cli(['scan', 'my-shop.co.th', '--consent', '--out', target], { fetch: scripted(reply(200, done())) });
    assert.equal(r.code, EXIT.ok);
    assert.equal(JSON.parse(readFileSync(target, 'utf8')).record.score, 72);
    const fetch = scripted();
    const again = await cli(['scan', 'my-shop.co.th', '--consent', '--out', target], { fetch });
    assert.equal(again.code, EXIT.usage);
    assert.equal(fetch.calls.length, 0);
    assert.equal(JSON.parse(readFileSync(target, 'utf8')).record.score, 72);
    assert.equal((await cli(['scan', 'my-shop.co.th', '--out', join(dir, 'none.json')])).code, EXIT.usage);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a scan that failed exits 5 so a workflow never treats it as a result', async () => {
  const r = await cli(['scan', 'my-shop.co.th', '--consent', '--json'], { fetch: scripted(reply(200, { ok: false, status: 'failed' })) });
  assert.equal(r.code, EXIT.error);
  assert.ok(!('result' in JSON.parse(r.out)));
});
