import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, resolve, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const starter = join(root, 'kit', 'starter');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(starter);
const rel = (p) => relative(root, p).replaceAll('\\', '/');
const read = (p) => readFileSync(p, 'utf8');
const texts = files.map((p) => [rel(p), read(p)]);

test('the starter has every promised file', () => {
  for (const f of ['README.md', 'LAUNCH-QA.md', 'USAGE.md', 'BUILDERS.md', 'AGENTS.md.example', 'CLAUDE.md.example',
    'templates/client-report.md', 'templates/before-after-report.md', 'templates/gitignore.example',
    'templates/integrations/cursor-rule.mdc.example', 'templates/integrations/copilot-instructions.md.example',
    'templates/integrations/opencode-agents.md.example']) assert.ok(existsSync(join(starter, f)), f);
});

test('no file can act as an active instruction, skill or configuration', () => {
  const active = /^(agents\.md|claude\.md|gemini\.md|skill\.md|\.cursorrules|copilot-instructions\.md|opencode\.jsonc?|settings(\.local)?\.json|\.gitignore|package\.json)$/i;
  for (const p of files) {
    const name = basename(p).toLowerCase();
    assert.ok(!active.test(name), rel(p));
    assert.ok(extname(name) !== '.mdc' && extname(name) !== '.sh' && extname(name) !== '.ps1' && extname(name) !== '.yml' && extname(name) !== '.mjs', rel(p));
  }
  for (const p of walk(join(starter, 'templates', 'integrations'))) assert.match(basename(p), /\.(example|txt)$/, rel(p));
  for (const f of ['AGENTS.md.example', 'CLAUDE.md.example']) assert.match(read(join(starter, f)), /inactive/i);
  for (const p of walk(join(starter, 'templates', 'integrations'))) assert.match(read(p), /inactive/i, rel(p));
  assert.match(read(join(starter, 'templates/integrations/cursor-rule.mdc.example')), /alwaysApply: false/);
});

test('nothing installs, schedules, runs or spends', () => {
  const bad = [/\b(npx|npm\s+(i|install|exec)|pnpm\s+add|yarn\s+add|pip3?\s+install|brew\s+install|apt(-get)?\s+install|winget|choco\s+install)\b/i,
    /\b(curl|wget|Invoke-WebRequest|Invoke-Expression|iwr|iex)\b/i, /\b(crontab|schtasks|setInterval|setTimeout|launchd|systemd)\b/i,
    /^\s*(cron|schedule|on|jobs|hooks)\s*:/im, /--consent/, /\bworkflow_dispatch\b/, /```(sh|bash|powershell|pwsh|yaml|yml|json|js)\b/i,
    /\b(paid|price|pricing|prices|US\$|full audit|checkout|subscription|invoice|payment|stripe|airwallex|discount|referral code)\b/i];
  for (const [name, t] of texts) for (const re of bad) assert.doesNotMatch(t, re, `${name}: ${re}`);
});

test('no private data, secrets, contacts or backend details', () => {
  const bad = [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, /\b(sk|pk|ghp|gho|xox[bp]|AKIA)[-_A-Za-z0-9]{12,}/, /eyJ[A-Za-z0-9_-]{20,}/,
    /\b(supabase|nexis-crm|edge function|site-chat|free-check|paid-audit|service[_ -]role|coolify|umami|traefik|\/v1\/|\/mcp\b|agents\.nexis-ai\.tech|password\s*[:=]|api[_-]?key\s*[:=])/i,
    /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/, /\b(localhost|127\.0\.0\.1|file:\/\/)/i, /[A-Za-z]:\\|\/Users\//];
  for (const [name, t] of texts) for (const re of bad) assert.doesNotMatch(t, re, `${name}: ${re}`);
});

test('every external link is an approved public address', () => {
  const allowed = new Set(['https://github.com/Nexis-ai-tech/nexis-ai-readiness-scan']);
  for (const [name, t] of texts) for (const u of t.match(/https?:\/\/[^\s)>\]"']+/g) ?? []) assert.ok(allowed.has(u), `${name}: ${u}`);
});

const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
test('every relative link resolves to a real file and heading', () => {
  let count = 0;
  for (const p of files.filter((f) => f.endsWith('.md') || f.endsWith('.example'))) {
    const t = read(p);
    for (const m of t.matchAll(/\]\(([^)\s]+)\)/g)) {
      const [target, anchor] = m[1].split('#');
      if (/^https?:/.test(target)) continue;
      const dest = target ? resolve(dirname(p), target) : p;
      assert.ok(dest.startsWith(root) && existsSync(dest), `${rel(p)} -> ${m[1]}`);
      count++;
      if (anchor && statSync(dest).isFile() && dest.endsWith('.md')) {
        const slugs = [...read(dest).matchAll(/^#{1,6}\s+(.+)$/gm)].map((h) => slug(h[1].replace(/[`*_]/g, '')));
        assert.ok(slugs.includes(decodeURIComponent(anchor)), `${rel(p)} -> ${m[1]} (no such heading)`);
      }
    }
  }
  assert.ok(count > 25);
});

test('every copyable prompt stays offline, installs nothing and waits for permission', () => {
  let prompts = 0;
  for (const f of ['USAGE.md', 'BUILDERS.md']) {
    for (const m of read(join(starter, f)).matchAll(/```text\n([\s\S]*?)```/g)) {
      prompts++;
      const body = m[1];
      if (/[\u0E00-\u0E7F]/.test(body)) { assert.match(body, /ห้ามติดต่อ Nexis/); assert.match(body, /ห้ามติดตั้ง/); }
      else { assert.match(body, /Do not contact Nexis/); assert.match(body, /Do not install/); }
      assert.doesNotMatch(body, /\b(automatically|every (day|week|hour)|in the background|schedule[ds]?)\b|ทุกวัน|อัตโนมัติ/i);
    }
  }
  assert.ok(prompts >= 11);
});

test('the five builders, four assistants and both skill names are covered', () => {
  const builders = read(join(starter, 'BUILDERS.md'));
  for (const h of ['Lovable', 'Bolt', 'Replit', 'WordPress', 'Agency']) assert.match(builders, new RegExp(`^## ${h}`, 'm'));
  const usage = read(join(starter, 'USAGE.md'));
  for (const h of ['Codex', 'Claude Code', 'Cursor', 'OpenCode']) assert.match(usage, new RegExp(`^## ${h}`, 'm'));
  const all = texts.map(([, t]) => t).join('\n');
  assert.ok(all.includes('nexis-ai-readiness-scan') && all.includes('nexis-scan'));
  const names = new Set(all.match(/nexis[-_]?scan[-\w]*/gi).map((s) => s.replace(/[-_]+$/, '')));
  for (const n of names) assert.ok(['nexis-scan', 'nexis-ai-readiness-scan'].includes(n), n);
  assert.match(all, /never both|Choose one|Pick one/i);
});

test('the main starter pages are bilingual, with Thai in the places people read first', () => {
  for (const f of ['README.md', 'LAUNCH-QA.md', 'USAGE.md', 'BUILDERS.md', 'templates/client-report.md', 'templates/before-after-report.md'])
    assert.match(read(join(starter, f)), /[\u0E00-\u0E7F]/, f);
});

test('the report templates carry the handoff lines, caveats and a local-only rule', () => {
  for (const f of ['templates/client-report.md', 'templates/before-after-report.md']) {
    const t = read(join(starter, f));
    assert.match(t, /We checked \[scope\]/);
    assert.match(t, /subject to your review/);
    assert.match(t, /reports\//);
    assert.doesNotMatch(t, /https?:\/\//);
  }
  assert.match(read(join(starter, 'templates/before-after-report.md')), /not verified/i);
  assert.match(read(join(starter, 'templates/gitignore.example')), /^reports\/$/m);
});

test('the main README links to the starter and the skill files are untouched by it', () => {
  assert.match(read(join(root, 'README.md')), /\]\(kit\/starter\/README\.md\)/);
  assert.deepEqual(readdirSync(join(root, 'skills', 'nexis-scan')), ['SKILL.md']);
  assert.deepEqual(readdirSync(join(root, 'skills', 'nexis-ai-readiness-scan')), ['SKILL.md']);
});
