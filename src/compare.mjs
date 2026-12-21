// Offline comparison of two measurements. Nothing here touches the network.
// A change is reported only when both results are for the same site, carry a numeric score and the same scoring
// version, and (for a release check) the baseline predates the deployment and the new measurement follows it.

import { domainKey } from './domain.mjs';
import { cleanResult, isObj, isoTime, recordOf } from './sanitize.mjs';

const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
export const parseInstant = (v) => (typeof v === 'string' && TIME.test(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : null);

/** Accepts a project record, this tool's JSON output, or an API-shaped answer; returns a record or null. */
export function toRecord(data) {
  if (!isObj(data)) return null;
  const source = isObj(data.record) ? data.record : isObj(data.result) ? { ...cleanResult(data.result, { rubric: data.rubric }), cached: data.cached === true ? true : null } : data;
  const domain = typeof source.domain === 'string' ? domainKey(source.domain) : '';
  if (!/^[a-z0-9.-]{1,253}$/.test(domain)) return null;
  return {
    domain,
    scanned_at: isoTime(source.scanned_at),
    rubric: Number.isSafeInteger(source.rubric) && source.rubric >= 0 ? source.rubric : null,
    score: Number.isInteger(source.score) && source.score >= 0 && source.score <= 100 ? source.score : null,
    cached: source.cached === true ? true : null,
  };
}

/**
 * status: 'verified' (a release check that passed every condition), 'historical' (comparable, but no deployment time
 * was given, so it says nothing about a release) or 'unverified' (the reasons say why; delta is null).
 */
export function compareRecords(beforeRaw, afterRaw, { deployedAt = null, now = Date.now() } = {}) {
  const before = toRecord(beforeRaw), after = toRecord(afterRaw);
  const reasons = [];
  if (!before) reasons.push('The earlier result is missing or unreadable.');
  if (!after) reasons.push('The new result is missing or unreadable.');
  const deployed = deployedAt == null ? null : parseInstant(deployedAt);
  if (deployedAt != null && deployed == null) reasons.push('The deployment time is not a UTC timestamp such as 2026-12-21T09:30:00Z.');
  if (before && after) {
    if (before.domain !== after.domain) reasons.push('The two results are for different hostnames.');
    if (before.score == null) reasons.push('The earlier result has no score. A missing score is not a zero.');
    if (after.score == null) reasons.push('The new result has no score. A missing score is not a zero.');
    if (before.rubric == null || after.rubric == null) reasons.push('The scoring version is unknown for at least one result.');
    else if (before.rubric !== after.rubric) reasons.push(`The scoring versions differ (${before.rubric} and ${after.rubric}).`);
    const t0 = parseInstant(before.scanned_at), t1 = parseInstant(after.scanned_at);
    if (t0 == null || t1 == null) reasons.push('A scan time is missing.');
    else {
      if (t1 <= t0) reasons.push('The new measurement is not later than the earlier one.');
      if (t1 > now + 5 * 60_000) reasons.push('The new scan time is in the future.');
      if (deployed != null) {
        if (deployed > now + 5 * 60_000) reasons.push('The deployment time is in the future.');
        if (t0 >= deployed) reasons.push('The earlier result was not measured before the deployment, so it is not a baseline.');
        if (t1 <= deployed) reasons.push('The new result was measured before the deployment finished. A reused result cannot confirm a release; wait until the 24-hour reuse window has passed, and do not force a refresh or change the hostname.');
      }
    }
  }
  const ok = reasons.length === 0 && before && after;
  const delta = ok ? after.score - before.score : null;
  return {
    status: !ok ? 'unverified' : deployed != null ? 'verified' : 'historical',
    delta,
    direction: delta == null ? null : delta > 0 ? 'up' : delta < 0 ? 'down' : 'same',
    domain: after?.domain ?? before?.domain ?? null,
    before, after, deployed_at: deployed != null ? new Date(deployed).toISOString() : null, reasons,
  };
}

export { recordOf };
