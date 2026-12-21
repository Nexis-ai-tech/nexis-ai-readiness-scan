import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRecords, toRecord, parseInstant } from '../src/compare.mjs';

const NOW = Date.parse('2026-12-22T00:00:00Z');
const rec = (o = {}) => ({ domain: 'my-shop.co.th', scanned_at: '2026-12-20T08:00:00Z', rubric: 3, score: 60, ...o });
const DEPLOY = '2026-12-21T04:00:00Z';

test('verified: same site and scoring version, baseline before the release, new scan after it', () => {
  const c = compareRecords(rec(), rec({ scanned_at: '2026-12-21T05:00:00Z', score: 72 }), { deployedAt: DEPLOY, now: NOW });
  assert.equal(c.status, 'verified');
  assert.equal(c.delta, 12);
  assert.equal(c.direction, 'up');
  assert.deepEqual(c.reasons, []);
});

test('no deployment time: historical, never a release verification', () => {
  const c = compareRecords(rec(), rec({ scanned_at: '2026-12-21T05:00:00Z', score: 55 }), { now: NOW });
  assert.equal(c.status, 'historical');
  assert.equal(c.delta, -5);
  assert.equal(c.direction, 'down');
});

test('a result measured before the deployment cannot confirm it', () => {
  const c = compareRecords(rec(), rec({ scanned_at: '2026-12-21T03:00:00Z', score: 80 }), { deployedAt: DEPLOY, now: NOW });
  assert.equal(c.status, 'unverified');
  assert.equal(c.delta, null);
  assert.match(c.reasons.join(' '), /before the deployment finished/);
});

test('a baseline taken after the deployment is not a baseline', () => {
  const c = compareRecords(rec({ scanned_at: '2026-12-21T04:30:00Z' }), rec({ scanned_at: '2026-12-21T05:00:00Z' }), { deployedAt: DEPLOY, now: NOW });
  assert.equal(c.status, 'unverified');
});

test('different hostname, rubric, or missing score or time leaves the change unknown', () => {
  const later = { scanned_at: '2026-12-21T05:00:00Z' };
  assert.equal(compareRecords(rec(), rec({ ...later, domain: 'other.com' }), { deployedAt: DEPLOY, now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), rec({ ...later, rubric: 4 }), { deployedAt: DEPLOY, now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), rec({ ...later, rubric: null }), { deployedAt: DEPLOY, now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec({ score: null }), rec(later), { deployedAt: DEPLOY, now: NOW }).delta, null);
  assert.equal(compareRecords(rec(), rec({ ...later, score: null }), { deployedAt: DEPLOY, now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), rec({ scanned_at: '' }), { deployedAt: DEPLOY, now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), null, { now: NOW }).status, 'unverified');
});

test('www and case do not make two sites different; a score of 0 is a real score', () => {
  const c = compareRecords(rec({ domain: 'WWW.My-Shop.co.th', score: 0 }), rec({ scanned_at: '2026-12-21T05:00:00Z', score: 4 }), { deployedAt: DEPLOY, now: NOW });
  assert.equal(c.status, 'verified');
  assert.equal(c.delta, 4);
});

test('future times, bad deployment time and an equal or earlier new scan are refused', () => {
  assert.equal(compareRecords(rec(), rec({ scanned_at: '2027-01-01T00:00:00Z' }), { now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), rec({ scanned_at: '2026-12-21T05:00:00Z' }), { deployedAt: 'yesterday', now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), rec({ scanned_at: '2026-12-19T05:00:00Z' }), { now: NOW }).status, 'unverified');
  assert.equal(compareRecords(rec(), rec({ scanned_at: '2026-12-21T05:00:00Z' }), { deployedAt: '2027-02-01T00:00:00Z', now: NOW }).status, 'unverified');
});

test('toRecord reads records, this tool\'s JSON and API-shaped answers, and keeps no free text', () => {
  const full = { schema: 'nexis-scan-cli/1', cached: true, record: rec(), result: { top: [{ label: 'x' }] } };
  assert.deepEqual(toRecord(full), { domain: 'my-shop.co.th', scanned_at: '2026-12-20T08:00:00Z', rubric: 3, score: 60, cached: null });
  const api = { ok: true, rubric: 3, cached: true, result: { domain: 'My-Shop.co.th', score: 71, scanned_at: '2026-12-21T05:00:00Z', areas: [], top: [] } };
  assert.deepEqual(toRecord(api), { domain: 'my-shop.co.th', scanned_at: '2026-12-21T05:00:00Z', rubric: 3, score: 71, cached: true });
  assert.equal(toRecord('x'), null);
  assert.equal(toRecord({ domain: 'bad domain' }), null);
});

test('parseInstant wants an explicit UTC time or offset', () => {
  assert.ok(parseInstant('2026-12-21T09:30:00Z'));
  assert.ok(parseInstant('2026-12-21T09:30:00+07:00'));
  for (const bad of ['2026-12-21', '2026-12-21T09:30:00', 'now', '', null, '2026-13-45T00:00:00Z']) assert.equal(parseInstant(bad), null, String(bad));
});
