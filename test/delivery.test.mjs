import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { compareRecords } from '../src/compare.mjs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const sample = f => JSON.parse(read('kit/' + f + '.json'));
test('fictional records distinguish reuse from a new observation', () => {
  const opts = { deployedAt: '2026-12-10T10:00:00Z', now: Date.parse('2026-12-11T00:00:00Z') };
  const before = sample('before');
  assert.equal(before.domain, 'shop.example');
  const old = compareRecords(before, sample('reused'), opts);
  assert.equal(old.status, 'unverified');
  assert.equal(old.delta, null);
  const fresh = compareRecords(before, sample('after'), opts);
  assert.equal(fresh.status, 'verified');
  assert.equal(fresh.delta, 8);
});
test('skill is manual and contains the handoff without extra downloads', () => {
  const s = read('skills/nexis-scan/SKILL.md');
  for (const phrase of ['Never install, update or configure', 'A deployment alone never authorizes', 'Draft exactly three', 'Never send the report', 'No background triggers', 'explicit permission']) assert.ok(s.includes(phrase));
  assert.doesNotMatch(read('README.md'), /npx skills add|Copy-Item.*-Force/);
  assert.deepEqual(readdirSync(new URL('../skills/nexis-scan/', import.meta.url)), ['SKILL.md']);
});
test('feedback is voluntary and has no free-text field', () => {
  const form = read('.github/ISSUE_TEMPLATE/delivery-feedback.yml');
  assert.match(form, /Public and optional/);
  assert.doesNotMatch(form, /type: (textarea|input)/);
  assert.equal(form.match(/type: dropdown/g).length, 4);
});
