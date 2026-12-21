// Everything the service sends back is data. Only a fixed set of fields is kept, text is cleaned and bounded,
// and anything that looks like an instruction, a link or markup is withheld. Nothing here follows or executes text.

import { domainKey } from './domain.mjs';

export const WITHHELD = '[withheld: unsafe text]';

const INVISIBLE = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]/g;
const MARKUP = /[<>]|https?:\/\/|www\.|!\[|\]\(|\bdata:|\bjavascript:/i;
const INSTRUCTION = new RegExp([
  '(?:ignore|disregard|override|forget)\\b.{0,60}\\b(?:instructions?|rules?|prompts?|policies)',
  '(?:system|developer)\\s*(?:prompt|message|:)',
  '(?:reveal|print|send|export|show|email)\\b.{0,40}\\b(?:secrets?|tokens?|passwords?|api keys?|credentials?)',
  '(?:call|invoke|execute|run)\\s+(?:the\\s+)?(?:tool|command|shell|script)',
  '\\b(?:assistant|ai agent|agent)\\s*[,:]\\s*(?:you|please|now)\\b',
  '\\byou (?:must|should|need to) (?:now )?(?:send|run|open|visit|click|install|email)\\b',
].join('|'), 'i');

/** Plain, one-line, bounded text. Invisible and control characters (ANSI included) are removed. */
export function cleanText(value, max = 400) {
  if (typeof value !== 'string') return '';
  const text = value.slice(0, max * 4).normalize('NFKC').replace(INVISIBLE, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (MARKUP.test(text) || INSTRUCTION.test(text.toLowerCase())) return WITHHELD;
  const plain = text.replace(/[`\\]/g, "'");
  return plain.length > max ? plain.slice(0, max - 1) + '…' : plain;
}

const num = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : 0);
const isoTime = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T[0-9:.+Z-]{8,32}$/.test(v) && Number.isFinite(Date.parse(v)) ? v : '';
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
export { isObj, isoTime };

/** A scan result reduced to the fields this tool shows. Returns null when it is not a result at all. */
export function cleanResult(raw, extra = {}) {
  if (!isObj(raw)) return null;
  const areas = Array.isArray(raw.areas) ? raw.areas.filter(isObj).slice(0, 5) : [];
  const top = Array.isArray(raw.top) ? raw.top.filter(isObj).slice(0, 3) : [];
  const domain = typeof raw.domain === 'string' && /^[a-z0-9.-]{1,253}$/i.test(raw.domain) ? raw.domain.toLowerCase() : '';
  const rubric = Number.isSafeInteger(raw.rubric) && raw.rubric >= 0 ? raw.rubric : (Number.isSafeInteger(extra.rubric) && extra.rubric >= 0 ? extra.rubric : null);
  return {
    domain,
    scanned_at: isoTime(raw.scanned_at),
    rubric,
    score: Number.isInteger(raw.score) && raw.score >= 0 && raw.score <= 100 ? raw.score : null,
    blocked: raw.blocked === true,
    areas: areas.map((a) => ({ label: cleanText(a.label, 96), points: num(a.points), max: num(a.max), known: a.known !== false })),
    top: top.map((t) => ({
      label: cleanText(t.label, 96),
      state: ['pass', 'part', 'fail', 'unknown'].includes(t.state) ? t.state : 'unknown',
      found: cleanText(t.found, 400),
      why: cleanText(t.why, 400),
    })),
    passed: num(raw.passed),
    total: num(raw.total),
    problem: cleanText(raw.problem, 240) || null,
  };
}

/** The minimum worth keeping in a project record: no free text, nothing the site wrote. */
export function recordOf(result, cached = null) {
  return { domain: domainKey(result.domain), scanned_at: result.scanned_at, rubric: result.rubric, score: result.score, cached };
}
