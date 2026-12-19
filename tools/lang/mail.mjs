#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/lang/mail.mjs — THE AUTH SERVER'S EMAILS, IN THE PLAYER'S LANGUAGE.
//
// The letters (confirm the account, reset the password, ...) live in the auth server's config, not in the repository. This lays the
// Portuguese of tools/lang/mail.pt-BR.json and the Polish of mail.pl-PL.json beside the English already there: each subject and each body becomes
//     {{ if .Data.language }}{{ if eq .Data.language "pl-PL" }}<Polish>{{ else }}<Portuguese>{{ end }}{{ else }}<English>{{ end }}
// and the account says which it reads (user_metadata.language: src/net/auth.js writes it only for a language that is not English).
// The English is taken from the live config every time, word for word, so an edit to a letter is kept; a sentence with no Portuguese
// or no Polish stops the run. Running it twice changes nothing.
//
//   node tools/lang/mail.mjs              say what would change (reads the live config, writes nothing)
//   node tools/lang/mail.mjs --apply      write it. THE COORDINATOR'S, with Tyler's word: it changes what real players are sent
//   node tools/lang/mail.mjs --english    the way back: the letters in English alone (with --apply to write it)
// Its rules are proved by tests/lang-toggle.mjs LT-4.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const wordsOf = (code) => JSON.parse(readFileSync(join(HERE, 'mail.' + code + '.json'), 'utf8'));
export const WORDS = Object.freeze({ 'pt-BR': wordsOf('pt-BR'), 'pl-PL': wordsOf('pl-PL') });
/** The letters the game's auth server can send a player (the notices are switched off and stay as they are). */
export const LETTERS = Object.freeze(['confirmation', 'recovery', 'email_change', 'magic_link', 'reauthentication', 'invite']);
const OPEN = '{{ if .Data.language }}', POLISH = '{{ if eq .Data.language "pl-PL" }}', MID = '{{ else }}', END = '{{ end }}';

/** The English of a letter, whether or not another language was already laid beside it: what stands after the last switch. */
export function englishOf(s) {
  const a = s.indexOf(OPEN);
  if (a < 0) return s;
  const e = s.lastIndexOf(END), m = s.lastIndexOf(MID, e);
  if (a !== 0 || m < 0 || e < m || e + END.length !== s.length) throw new Error('a letter was edited around its language switch: ' + s.slice(0, 80));
  return s.slice(m + MID.length, e);
}

/* The sentences between the tags, each swapped for its words in language `code`; markup, addresses and {{ }} fields are left as they are. */
function inLanguage(code, english, missing) {
  return english.split(/(<[^>]*>)/).map((part) => {
    if (part.startsWith('<') || !/[A-Za-z]/.test(part.replace(/\{\{[^}]*\}\}|&[a-z]+;/g, ''))) return part;
    const said = part.trim();
    if (/^(HEARTHRISE|hearthrise\.net|Hearthrise &middot;)$/.test(said)) return part;
    const word = WORDS[code][said];
    if (!word) { missing.push(code + ': ' + said); return part; }
    return part.replace(said, () => word);
  }).join('');
}

/** One subject or body → { every, missing }: every language in one letter. */
export function everyLanguage(live) {
  const english = englishOf(live), missing = [];
  const pt = inLanguage('pt-BR', english, missing), pl = inLanguage('pl-PL', english, missing);
  return { every: OPEN + POLISH + pl + MID + pt + END + MID + english + END, english, missing };
}

/** The config's letters → the patch that changes them, and the sentences a language lacks. */
export function patchFor(config, { english = false } = {}) {
  const patch = {}, missing = [];
  for (const id of LETTERS) for (const key of ['mailer_subjects_' + id, 'mailer_templates_' + id + '_content']) {
    if (typeof config[key] !== 'string' || !config[key]) continue;
    const w = everyLanguage(config[key]);
    missing.push(...w.missing.map((s) => key + ': ' + s));
    const next = english ? w.english : w.every;
    if (next !== config[key]) patch[key] = next;
  }
  return { patch, missing };
}

async function main(argv) {
  const { SUPABASE_CONFIG } = await import(pathToFileURL(join(HERE, '../../src/net/supabase-bootstrap.js')).href);
  const url = 'https://api.supabase.com/v1/projects/' + new URL(SUPABASE_CONFIG.url).hostname.split('.')[0] + '/config/auth';
  const headers = { Authorization: 'Bearer ' + readFileSync(join(homedir(), '.supabase-token'), 'utf8').trim(), 'Content-Type': 'application/json' };
  const read = async () => { const r = await fetch(url, { headers }); if (!r.ok) throw new Error('the auth config did not open: ' + r.status); return r.json(); };
  const { patch, missing } = patchFor(await read(), { english: argv.includes('--english') });
  if (missing.length && !argv.includes('--english')) { console.error('✗ no words for:\n  ' + missing.join('\n  ')); return 1; }
  const keys = Object.keys(patch);
  if (!keys.length) { console.log('✓ the letters are as they should be'); return 0; }
  console.log((argv.includes('--apply') ? 'writing ' : 'would write ') + keys.join(', '));
  if (!argv.includes('--apply')) return 0;
  const r = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(patch) });
  if (!r.ok) { console.error('✗ refused: ' + r.status); return 1; }
  const left = Object.keys(patchFor(await read(), { english: argv.includes('--english') }).patch);
  if (left.length) { console.error('✗ written, but these read back otherwise: ' + left.join(', ')); return 1; }
  console.log('✓ written and read back');
  return 0;
}

if (isMain(import.meta.url)) {
  main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error('✗ ' + e.message); process.exitCode = 2; });
}
