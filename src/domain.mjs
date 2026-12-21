// Public hostname check. The scan accepts one public website name, nothing else.
// Mirrors the server's own refusals (agent-scan checkUrl) so a bad input never leaves this machine.

const RESERVED_SUFFIX = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|localdomain|home\.arpa|private|test|invalid|example|onion|arpa)$/;
const DOCUMENTATION_NAMES = /(^|\.)example\.(com|net|org)$/;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const TLD = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

/** Returns { ok: true, domain } with a lower-case ASCII hostname, or { ok: false, reason }. */
export function parseHostname(input) {
  if (typeof input !== 'string') return { ok: false, reason: 'Give one public hostname, for example your-site.com.' };
  const typed = input.trim();
  if (!typed) return { ok: false, reason: 'Give one public hostname, for example your-site.com.' };
  if (typed.length > 253) return { ok: false, reason: 'That hostname is too long.' };
  if (/\s/.test(typed)) return { ok: false, reason: 'A hostname has no spaces.' };
  if (/[^\x21-\x7e]/.test(typed)) return { ok: false, reason: 'Use the ASCII or punycode (xn--) form of the hostname.' };
  if (/:\/\//.test(typed)) return { ok: false, reason: 'Give the hostname only, without http:// or https://.' };
  if (/[/\\?#@%:\[\]*]/.test(typed)) return { ok: false, reason: 'Give the hostname only: no path, query, port, user name or fragment.' };
  const host = typed.toLowerCase();
  const labels = host.split('.');
  if (labels.length < 2) return { ok: false, reason: 'That is not a public website name.' };
  if (!labels.every((l) => LABEL.test(l))) return { ok: false, reason: 'That is not a valid hostname.' };
  if (!TLD.test(labels[labels.length - 1])) return { ok: false, reason: 'Use a website name, not an IP address.' };
  if (RESERVED_SUFFIX.test(host) || DOCUMENTATION_NAMES.test(host)) return { ok: false, reason: 'That is not a public production website.' };
  return { ok: true, domain: host };
}

/** The comparison key: lower case, without a leading www., as the service stores it. */
export function domainKey(domain) {
  return typeof domain === 'string' ? domain.toLowerCase().replace(/^www\./, '') : '';
}
