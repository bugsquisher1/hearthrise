#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/copy-lint.mjs — PLAYER COPY HAS NO PLUMBING SLIPS (b568; cut to plumbing 2026-11-16)
//
//   node tests/copy-lint.mjs             gate: no slip in any src string
//   node tests/copy-lint.mjs --report    gate + every finding listed
//   node tests/copy-lint.mjs --selftest  mutation proof (one planted slip per rule)
//   node tests/copy-lint.mjs --prune-names  drop baseline rows whose name was fixed
//                                           (never adds a row: the ratchet only shrinks)
//
// WHAT THIS IS NOT. Voice. Tyler, 2026-11-16, after the label rules pushed every line into compressed broken English
// ("Food: 20 Cooked Shrimp carried, then Salted Shrimp from the store, 14 gp each"): a check has no business looking at
// punctuation. Whether a line reads like a person wrote it is judged by READING it (a writer pass, and the release's
// reader pass, tools/player-read.local.mjs), never by a pattern. So the punctuation, word-count, sentence-count, "you",
// bracket, coach-card, person-phrase and control-word rules are gone, with their baselines. Where the words LIVE is
// tests/text-home.mjs. What stays here are the slips no reader wants and no pattern can push a writer into:
//
// WHAT IS SCANNED. Every string and template literal in src/**/*.js (comments skipped by a small tokenizer; `${…}` holes
// become a placeholder), except the vendored bundle and the in-page test suite, whose strings are fixtures. Also every
// CHANGELOG.md entry from v0.2.64 on (the welcome modal reads it) and the SQL functions whose sentences GoTrue hands a player.
//
// THE RULES:
//   in-all        "<n> <things> in all"            → drop "in all" (Tyler 2026-10-11: "craft 60 items in all — what?")
//   plural-hack   "item(s)" / "worker(s)"          → pluralize for real
//   article       "a"/"an" before a plural item    → no article, or "a pair of"
//                 name from src/data/items.js ("an Apprentice Gloves")
//   double-space  two spaces between words         → one
//   spelling      a British form (armour, colour, centre, grey, favourite, defence, cancelled, -ise…): player copy is
//                 American (Tyler 2026-10-28); one-word labels are read too, and so is the CHANGELOG
//   stance        the word "stance" in player copy (Steam EA fit bar B5: a newcomer met two "stances", the bar's Offensive /
//                 Balanced / Defensive and Risk Careful / Steady / Bold): the fight setting is "Fighting style", Risk is
//                 "Risk". Read like spelling (a prose line, or a capitalized label); ids, classes and selectors stay silent
//   filler-name   a SHRINK-ONLY RATCHET on filler fantasy words in NAMES (DESIGN_STANDARDS §2): Shadow, Void, Ancient,
//                 Eternal, Dark, Forgotten (whole word, any case) in the `name`/`label`/`title`/`n` field of a data row
//                 under src/data/**. Prose fields ("it's dark") are not names. Today's hits are pinned in
//                 tests/copy-lint-names.baseline.json as "<file>#<name>" → word(s).
//   stale-name    a pinned name that no longer exists: drop its row (--prune-names)
//
// Exit: 0 green · 1 a slip found · 2 harness error.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards, step "Presentation floor - copy reads like a person wrote it"):
//  b568 (Tyler: "craft 60 items in all ... sounds like broken english"):
//  player copy carries no "in all" padding, no "item(s)" hack, no "a"/"an"
//  before a plural item name, no double spaces and no glued "·".
// ════════════════════════════════════════════════════════════════════════

import { readFileSync, readdirSync, statSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, normalize, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';

const HERE_ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const argv = process.argv.slice(2);

const SKIP = [
  /[\\/]vendor[\\/]/,
  /[\\/]features[\\/]smoke[\\/]/,
  /[\\/]features[\\/]smoke-test(-loader)?\.js$/,
];

export function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith('.js') && !SKIP.some((re) => re.test(p))) out.push(p);
  }
  return out;
}

/* A small JS tokenizer: enough to tell a comment from a string from a regex
   literal. Yields { text, at } (at = source offset) for every string/template literal. Template
   holes are replaced by "§" so "${n} items in all" is still read as copy. */
export function stringLiterals(src) {
  const out = [];
  const n = src.length;
  const REGEX_AFTER_WORD = /^(return|typeof|case|in|of|void|delete|throw|new|else|do|yield|await)$/;

  /* Scan code from `i`. With `hole` set, stop at the `}` that closes a
     template hole and return the index just past it. Template holes are code,
     so they are scanned by this same function (a regex or a quote inside a
     hole must not open a string). */
  function code(i, hole) {
    let prev = '';      // '' | 'a' (operand) | an operator char
    let word = '';
    let depth = 0;
    while (i < n) {
      const c = src[i], d = src[i + 1];
      if (c === '/' && d === '/') { const j = src.indexOf('\n', i); i = j < 0 ? n : j; continue; }
      if (c === '/' && d === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
      if (hole) {
        if (c === '{') depth++;
        else if (c === '}') { if (depth === 0) return i + 1; depth--; }
      }
      if (c === '\'' || c === '"') {
        const start = i; let j = i + 1, s = '';
        while (j < n && src[j] !== c) { if (src[j] === '\\') { s += src[j + 1] === 'n' ? '\n' : src[j + 1]; j += 2; continue; } if (src[j] === '\n') break; s += src[j]; j++; }
        out.push({ text: s, at: start }); i = j + 1; prev = 'a'; word = ''; continue;
      }
      if (c === '`') {
        const start = i; let j = i + 1, s = '';
        while (j < n && src[j] !== '`') {
          if (src[j] === '\\') { s += src[j + 1]; j += 2; continue; }
          if (src[j] === '$' && src[j + 1] === '{') { j = code(j + 2, true); s += '§'; continue; }
          s += src[j]; j++;
        }
        out.push({ text: s, at: start }); i = j + 1; prev = 'a'; word = ''; continue;
      }
      if (c === '/' && (prev !== 'a' || REGEX_AFTER_WORD.test(word))) {
        let j = i + 1, inClass = false;
        while (j < n && src[j] !== '\n') {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') inClass = true; else if (src[j] === ']') inClass = false;
          else if (src[j] === '/' && !inClass) break;
          j++;
        }
        i = j + 1; prev = 'a'; word = ''; continue;
      }
      if (/[A-Za-z0-9_$]/.test(c)) { word = (/[A-Za-z0-9_$]/.test(src[i - 1] || '') ? word : '') + c; prev = 'a'; }
      else if (/[)\]]/.test(c)) { prev = 'a'; word = ''; }
      else if (!/\s/.test(c)) { prev = c; word = ''; }
      i++;
    }
    return i;
  }
  code(0, false);
  return out;
}

/* Plural item names: the LAST word of a catalogue name is a plural-only noun. */
const PLURAL_HEADS = new Set(['Gloves', 'Boots', 'Studs', 'Gauntlets', 'Greaves', 'Chaps', 'Vambraces',
  'Slippers', 'Arrows', 'Platelegs', 'Earrings', 'Irons', 'Bones', 'Drops', 'Shears', 'Tongs', 'Leggings',
  'Bracers', 'Plates', 'Runes', 'Seeds', 'Chips', 'Trousers', 'Sabatons', 'Salts']);
export function isPluralName(name) {
  const last = String(name || '').trim().split(/\s+/).pop();
  return PLURAL_HEADS.has(last);
}

/* Every catalogue name, read from the live ITEMS table (generated ladders
   included — "Bronze Gauntlets" is never a literal in the source). */
async function itemNames(root) {
  const mod = await import(pathToFileURL(join(root, 'src', 'data', 'items.js')).href);
  return [...new Set(Object.values(mod.ITEMS).map((i) => i && i.n).filter(Boolean))];
}

export function prose(text) {
  // Only lines that read as words: at least two words of letters.
  return /[A-Za-z]{2,}[ ,.;:!?'’—-]+[A-Za-z]{2,}/.test(text) || /·/.test(text);
}

/* Developer text is not copy: a literal inside a console.* call, an Error, a
   validator's message (`problems.push(`, `bad(`), or a catalogue's documentation
   field (`formula`, `where`, and the price catalogue's `server_needs` /
   `spends_at` / `anchor` / `origin`) never reaches a player. Read from the
   statement the literal sits in (back to the last ; { or }). */
export function devOnly(src, at) {
  const back = src.slice(Math.max(0, at - 600), at);
  const stmt = back.slice(Math.max(back.lastIndexOf(';'), back.lastIndexOf('{'), back.lastIndexOf('}')) + 1);
  if (/console\.\w+\(|Error\(|\blog\(|blockers\.push\(|problems\.push\(|\bbad\(/.test(stmt)) return true;
  return /["']?\b(formula|where|server_needs|spends_at|anchor|origin)["']?\s*:\s*$/.test(back);
}

/* One alternation for every plural name, compiled once per scan. */
export function pluralArticleRe(plurals) {
  if (!plurals || !plurals.length) return null;
  const alt = plurals.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return new RegExp('\\b[Aa]n? (?:' + alt + ')\\b');
}

/** The slips a prose literal carries: ['in-all' | 'plural-hack' | 'double-space' | 'article' | 'spelling', …]. */
export function lintText(text, pluralRe) {
  const hits = [];
  const t = text.replace(/<[^>]*>/g, ' \u0000 ');   // tags are not copy; keep a gap marker
  /* also a literal glued to the number before it ("' + n + ' heroes in all'", "' in all'"): it starts with the space */
  if (/\b\d[\d,]*\s+[a-z]+(\s+[a-z]+)?\s+in all\b|§\s+[a-z]+(\s+[a-z]+)?\s+in all\b|^\s+(?:[a-z]+\s+){0,2}in all\b/i.test(t)) hits.push('in-all');
  if (/[A-Za-z]\(s\)/.test(t)) hits.push('plural-hack');
  const segs = t.split('\u0000');
  if (segs.some((seg) => !/\n/.test(seg) && /[A-Za-z0-9.,!?;:’']  +[A-Za-z0-9(]/.test(seg))) hits.push('double-space');
  if (pluralRe && pluralRe.test(t)) hits.push('article');
  if (britishWords(t).length) hits.push('spelling');
  if (stanceWords(t).length) hits.push('stance');
  return hits;
}

/* AMERICAN SPELLING in player copy (Tyler 2026-10-28: "centre in the change
   log? Center."). A British form read as a whole word — not part of an id,
   a path, a class or a selector ("armour-weights.js", `[data-combat="defence"]`
   stay silent: code names are not copy). The fix is the American form. */
export const BRITISH_RE = new RegExp('(?<![-\\w/.$])(?:'
  + 'armour(?:s|ed|ing|er|ers|y)?|colour(?:s|ed|ful|ing|less)?|centre[sd]?|jeweller(?:y|s)?'
  + '|grey(?:s|ed|ish|er)?|favourite[s]?|honour(?:s|ed|able|ing)?|behaviour(?:s|al)?|(?:centi|kilo|milli)?metre[s]?'
  + '|travell(?:ing|ed|er|ers)|cancell(?:ed|ing)|levell(?:ed|ing|er|ers)|labell(?:ed|ing)|defence[s]?|offence[s]?'
  + '|practis(?:e|ed|es|ing)|plough(?:s|ed|ing)?|mould(?:s|ed|ing|y|ering)?|storey[s]?|smoulder(?:s|ed|ing)?'
  + '|sombre|savoury|rumour[s]?|flavour(?:s|ed|ful)?|valour|vapour[s]?|harbour(?:s|ed)?|labour(?:s|ed|er)?'
  + '|neighbour(?:s|ing|hood)?|odour[s]?|splendour|theatre[s]?|fibre[s]?|sabre[s]?|lustre|spectre[s]?|sceptre[s]?'
  + '|paralys(?:e|ed|es|ing)|analys(?:e|ed|es|ing)|sulphur|prised'
  + '|(?:organi|recogni|reali|apologi|prioriti|customi|finali|minimi|maximi|optimi|summari|speciali|visuali'
  + '|authori|categori|carameli|personali|standardi|memori|critici|stabili|neutrali|normali|utili|crystalli'
  + '|materiali|mobili|immobili|sympathi|energi|harmoni|fertili|sterili|weaponi)s(?:e|ed|es|ing|ation|ations)'
  + ')(?![-\\w/])', 'gi');
export function britishWords(text) {
  const t = String(text).replace(/<[^>]*>/g, ' ').replace(/\[[^\]]*\]/g, ' ');
  return [...t.matchAll(BRITISH_RE)].map((m) => m[0]);
}

/* ONE WORD FOR EACH IDEA (Steam EA fit bar B5): "stance" named two choices, so no player line says it. A whole word, not part of an
   id, a class or a selector, read as britishWords reads (tags and [attribute] selectors are not copy). */
export const STANCE_RE = /(?<![-\w/.$"'=])stances?(?![-\w/"'])/gi;
export function stanceWords(text) {
  const t = String(text).replace(/<[^>]*>/g, ' ').replace(/\[[^\]]*\]/g, ' ');
  return [...t.matchAll(STANCE_RE)].map((m) => m[0]);
}

/* THE CHANGELOG IS PLAYER TEXT TOO (the welcome modal reads it; the Discord note is cut from it): every entry from
   CHANGELOG_FROM on is read for British spelling, `code` and link targets skipped. Older entries are history and are
   left as they shipped (Tyler 2026-10-28: the sweep starts at v0.2.64). */
export const CHANGELOG_FROM = '0.2.64';
const semver = (v) => v.split('.').map(Number);
const atLeast = (v, from) => { const a = semver(v), b = semver(from); for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]; return true; };
export function changelogFindings(text, file = 'CHANGELOG.md') {
  const out = [];
  let on = false;
  String(text).split(/\r?\n/).forEach((line, i) => {
    const h = /^## v(\d+\.\d+\.\d+)\b/.exec(line);
    if (h) on = atLeast(h[1], CHANGELOG_FROM);
    if (!on) return;
    const plain = line.replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, ']');
    const words = britishWords(plain);
    if (words.length) out.push({ file, line: i + 1, rule: 'spelling', text: words.join(', ') + ' — ' + line.slice(0, 90) });
  });
  return out;
}

/* SERVER-HELD PLAYER TEXT (lane/c-copy-server, 2026-11-06): the SQL functions whose sentences GoTrue or the client hand a
   player word for word. Each is read at its NEWEST definition in apply order (tests/schema-apply-order.json `order`), so a
   restating migration fixes it and an old file's history stays as it shipped. Its quoted strings are read for American
   spelling. A new player-facing SQL function joins this list. */
export const SQL_COPY_FUNCTIONS = Object.freeze(['hr_beta_gate_message', 'hr_beta_signup_message']);
/** `files`: [[name, sql], ...] in apply order. Findings for each listed function's newest body. */
export function sqlCopyFindings(files, fns = SQL_COPY_FUNCTIONS) {
  const out = [];
  for (const fn of fns) {
    const head = new RegExp('create\\s+or\\s+replace\\s+function\\s+public\\.' + fn + '\\s*\\(', 'i');
    const last = [...files].reverse().find(([, sql]) => head.test(sql));
    if (!last) { out.push({ file: 'supabase/migrations', line: 0, rule: 'sql-copy', text: fn + ' is defined by no migration in the apply order' }); continue; }
    const [name, sql] = last;
    const from = sql.search(head);
    const open = /\$([A-Za-z_]*)\$/.exec(sql.slice(from));
    const start = from + open.index + open[0].length;
    const body = sql.slice(start, sql.indexOf(open[0], start)).replace(/--[^\n]*/g, ' ');
    for (const m of body.matchAll(/'((?:[^']|'')*)'/g)) {
      const text = m[1].replace(/''/g, '\'');
      if (!prose(text) || !britishWords(text).length) continue;
      const line = sql.slice(0, start + m.index).split('\n').length;
      out.push({ file: 'supabase/migrations/' + name, line, rule: 'spelling', text: fn + ': ' + text.slice(0, 100) });
    }
  }
  return out;
}
function chainSql(root) {
  const order = loadApplyOrder(root).order;
  return order.map((n) => [n, readFileSync(join(root, 'supabase', 'migrations', n), 'utf8').replace(/\r\n/g, '\n')]);
}

/* opts.files: scan only these files (the selftest's plants). */
export async function scan(root, opts = {}) {
  /* American spelling, articles and plurals are English's: a translation (src/data/text/<language>/) is tests/lang-pack.mjs's */
  const files = opts.files || walk(join(root, 'src')).filter((f) => !/[\\/]data[\\/]text[\\/][a-z]{2}-[A-Z]{2}[\\/]/.test(f));
  const plurals = (await itemNames(root)).filter(isPluralName);
  const pluralRe = pluralArticleRe(plurals);
  const findings = [];
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const rel = relative(root, f).split(sep).join('/');
    /* THE TEXT TABLE (src/data/text/*): a row's {placeholder} is a hole, read like a template's ${…}. */
    const table = TEXT_TABLE_RE.test(f);
    for (const lit of stringLiterals(src)) {
      const { at } = lit;
      if (devOnly(src, at)) continue;
      const text = table ? lit.text.replace(/\{[a-z][A-Za-z0-9_]*\}/g, '§') : lit.text;
      /* A one-word label ("Armour", ' colour ') is copy too for spelling: a capitalized word or one with a space round it.
         A bare lower-case token ('armour', 'armour/helm') is an id, never read. */
      const rules = prose(text) ? lintText(text, pluralRe)
        : (/^[A-Z]|\s/.test(text) ? [...(britishWords(text).length ? ['spelling'] : []), ...(stanceWords(text).length ? ['stance'] : [])] : []);
      if (!rules.length) continue;
      const line = src.slice(0, at).split('\n').length;
      for (const rule of rules) findings.push({ file: rel, line, rule, text: text.replace(/\s+/g, ' ').slice(0, 110) });
    }
  }
  return { files: files.length, plurals: plurals.length, findings };
}

/* Every player sentence the windows show lives in src/data/text/ (src/render/player-text.js reads it). */
const TEXT_TABLE_RE = /[\\/]src[\\/]data[\\/]text[\\/][^\\/]+\.js$/;

/* ── Filler words in names (shrink-only ratchet) ─────────────────────── */
export const FILLER_RE = /\b(shadow|void|ancient|eternal|dark|forgotten)\b/gi;
const NAME_KEY_RE = /(?:^|[{,\s])["']?(?:name|label|title|n)["']?\s*:\s*$/;
export const NAMES_BASELINE = join(HERE_ROOT, 'tests', 'copy-lint-names.baseline.json');

export function fillerWords(text) {
  const w = [...String(text).matchAll(FILLER_RE)].map((m) => m[1][0].toUpperCase() + m[1].slice(1).toLowerCase());
  return [...new Set(w)].sort().join(',');
}

/* Every name-field literal in the given files that carries a filler word:
   Map("<rel file>#<name>" → { words: "Word[,Word]", line }). Keyed by the name
   text, not the line, so moving a row never reads as new or stale. */
export function fillerNames(root, files) {
  const hits = new Map();
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const rel = relative(root, f).split(sep).join('/');
    for (const { text, at } of stringLiterals(src)) {
      if (!NAME_KEY_RE.test(src.slice(Math.max(0, at - 40), at))) continue;
      const words = fillerWords(text);
      if (!words) continue;
      const id = `${rel}#${text}`;
      if (!hits.has(id)) hits.set(id, { words, line: src.slice(0, at).split('\n').length });
    }
  }
  return hits;
}

export function readNamesBaseline(path = NAMES_BASELINE) {
  return JSON.parse(readFileSync(path, 'utf8')).hits || {};
}

/* New hits fail; a pinned row that no longer matches fails as stale. */
export function nameFindings(hits, baseline, checkStale = true) {
  const out = [];
  for (const [id, { words, line }] of hits) {
    if (baseline[id] === words) continue;
    const file = id.slice(0, id.indexOf('#'));
    out.push({ file, line, rule: 'filler-name', text: `${id.slice(file.length + 1)} (${words}) — pick a concrete name (DESIGN_STANDARDS §2)` });
  }
  if (checkStale) for (const [id, words] of Object.entries(baseline)) {
    if (hits.has(id) && hits.get(id).words === words) continue;
    const file = id.slice(0, id.indexOf('#'));
    out.push({ file, line: 0, rule: 'stale-name', text: `${id.slice(file.length + 1)} (${words}) — renamed: drop the row (--prune-names)` });
  }
  return out;
}

function dataNames(root) { return fillerNames(root, walk(join(root, 'src', 'data'))); }

/* Drops fixed rows only; a row is never added here, so the baseline can only shrink. */
function pruneNames(root) {
  const doc = JSON.parse(readFileSync(NAMES_BASELINE, 'utf8'));
  const hits = dataNames(root);
  const kept = {};
  for (const [id, words] of Object.entries(doc.hits)) if (hits.has(id) && hits.get(id).words === words) kept[id] = words;
  const dropped = Object.keys(doc.hits).length - Object.keys(kept).length;
  doc.hits = kept;
  writeFileSync(NAMES_BASELINE, JSON.stringify(doc, null, 2) + '\n');
  console.log(`copy-lint --prune-names: dropped ${dropped} row(s), ${Object.keys(kept).length} pinned`);
  return 0;
}

async function gate(root, report) {
  const { files, plurals, findings } = await scan(root);
  const baseline = readNamesBaseline();
  findings.push(...nameFindings(dataNames(root), baseline));
  findings.push(...changelogFindings(readFileSync(join(root, 'CHANGELOG.md'), 'utf8')));
  findings.push(...sqlCopyFindings(chainSql(root)));
  if (report || findings.length) for (const f of findings) console.log(`  ${f.rule.padEnd(12)} ${f.file}:${f.line}  ${f.text}`);
  console.log(`copy-lint: ${files} files, ${plurals} plural item names, ${Object.keys(baseline).length} pinned filler name(s), ${findings.length} slip(s)`);
  return findings.length ? 1 : 0;
}

/* Mutation proof: the real tree must be green; then one slip per rule is planted in a temp file and each rule must fire
   on it; a comment carrying the same slips stays silent; ids, paths and classes stay silent; and the voice is NOT this
   check's business, so punctuation, long lines, "you" and brackets stay silent too (Tyler 2026-11-16). */
async function selftest() {
  const tmp = mkdtempSync(join(tmpdir(), 'copy-lint-'));
  let bad = 0;
  const say = (ok, what, word = ['caught', 'MISSED']) => { console.log(`  ${ok ? word[0] : word[1]}  ${what}`); if (!ok) bad++; };
  try {
    const clean = await scan(HERE_ROOT);
    clean.findings.push(...nameFindings(dataNames(HERE_ROOT), readNamesBaseline()));
    say(!clean.findings.length, `the real tree is green (${clean.findings.length})`, ['ok    ', 'FAILED']);
    const plant = join(tmp, '__copy_lint_plant.js');
    const cases = [
      ['in-all', "export const a = { label: 'Smith 60 items in all' };"],
      ['in-all', "export const a = 'Costs 9 gold, up to ' + n + ' heroes in all.';"],
      ['in-all', "export const a = pct + '% less XP lost' + (t > 1 ? ' in all' : '');"],
      ['plural-hack', "export const a = `${n} item(s) left in your bag`;"],
      ['article', "export const a = 'Craft an Apprentice Gloves first';"],
      ['double-space', "export const a = 'Your crops are  ready to pick';"],
      ['spelling', "export const a = 'Requires Defence 30 to wear';"],
      ['spelling', "export const TIP = { absorb: 'Heavy armour takes a share of every blow.' };"],
      ['spelling', "export const a = [{ key: 'armor', label: 'Armour' }];"],
      ['spelling', "export const a = r + ' colour ' + i;"],
      ['spelling', "export const a = 'Pick your favourite grey cloak from the centre rack';"],
      ['spelling', "export const a = 'Organise the bag: it was cancelled while travelling';"],
      ['stance', "export const T = Object.freeze({ stance: 'Stance' });"],
      ['stance', "export const a = 'Set the stance on your bar to Defensive';"],
      ['stance', "export const a = `No kills: ${n} min · Try an easier ground or stance`;"],
    ];
    for (const [rule, body] of cases) {
      writeFileSync(plant, '// planted\n' + body + '\n');
      const r = await scan(HERE_ROOT, { files: [plant] });
      say(r.findings.some((f) => f.rule === rule && f.file.endsWith('__copy_lint_plant.js')), rule + ': ' + body.slice(body.indexOf('=') + 2, -1));
    }
    // The text table (src/data/text/*): a row's {placeholder} reads as a hole, so "{count} items in all" is a slip
    // there, and the same row anywhere else is not read as one.
    mkdirSync(join(tmp, 'src', 'data', 'text'), { recursive: true });
    const tablePlant = join(tmp, 'src', 'data', 'text', '__copy_lint_table.js');
    const row = "export const T = Object.freeze({ crafted: 'Smith {count} items in all' });\n";
    writeFileSync(tablePlant, row);
    writeFileSync(plant, row);
    const inTable = (await scan(HERE_ROOT, { files: [tablePlant] })).findings.some((f) => f.rule === 'in-all');
    const outside = (await scan(HERE_ROOT, { files: [plant] })).findings.some((f) => f.rule === 'in-all');
    say(inTable && !outside, 'a text table row\'s {placeholder} reads as a number');
    // The CHANGELOG: an entry from CHANGELOG_FROM on is read (the real file is green), an older one is history,
    // and a British word in `code` or a link target is not copy.
    const log = (v) => '# Changelog\n\n## v' + v + ' — 2026-10-30 (Colors)\n\n**Armor.** The grey cloak is your favourite.\n`armour-weights.js` [notes](docs/armour.md)\n';
    say(changelogFindings(readFileSync(join(HERE_ROOT, 'CHANGELOG.md'), 'utf8')).length === 0, 'the CHANGELOG is green', ['ok    ', 'FAILED']);
    say(changelogFindings(log('0.2.65')).length === 1 && /grey, favourite/.test(changelogFindings(log('0.2.65'))[0].text), 'spelling in a CHANGELOG entry from ' + CHANGELOG_FROM);
    say(changelogFindings(log('0.2.63')).length === 0, 'an older CHANGELOG entry is left as it shipped', ['ok    ', 'FAILED']);
    // Code names are not copy: an id, an import path, a selector, a class.
    writeFileSync(plant, "import { W } from './armour-weights.js';\nexport const a = ['armour', 'armour/helm', '[data-combat=\"defence\"] b', '<i class=\"hw-tip-flavour\">Gray wool</i>', 'Hearthrise rises at sunrise'];\n");
    say(!(await scan(HERE_ROOT, { files: [plant] })).findings.some((f) => f.rule === 'spelling'), 'spelling in ids / paths / selectors / classes', ['ignored', 'FALSE-POSITIVE']);
    writeFileSync(plant, "export const a = ['stance', '.hpb-stance .hh-seg', '.hb-plaque [data-opt=\"stance\"] b', 'Risk ' + stanceName(id), '<span class=\"hb-stance\" data-coach-hook=\"stance\">Offensive</span>', 'Keep your distance'];\n");
    say(!(await scan(HERE_ROOT, { files: [plant] })).findings.some((f) => f.rule === 'stance'), 'stance in ids / selectors / classes / distance', ['ignored', 'FALSE-POSITIVE']);
    // THE VOICE IS READ, NOT LINTED (Tyler 2026-11-16): the shapes the dropped rules flagged (a semicolon, an em dash, a colon
    // join, a dot, two sentences, a long line, "you", an aside in brackets, a control phrase) are no slip here, in a window, a
    // text table row or the CHANGELOG. A reader judges them.
    const VOICE_LINES = ['Trying colors on is free; saving them costs gold.', 'You ran out of gold for supplies — the hunt ended.',
      'Creating a hero says there is nothing to choose: your hero owns every weapon.', 'Rename · 50 gp',
      'Tamsin pays for Giant Rats. Hunt some in the Mill Cellar, then come back to her board for the next one.',
      'Free until level 30. Lose less XP when you die.', '3,000 gp (you need 2,460 more)', 'Start from what you wear'];
    writeFileSync(plant, 'export const a = ' + JSON.stringify(VOICE_LINES) + ';\n');
    writeFileSync(tablePlant, 'export const T = Object.freeze({ ' + VOICE_LINES.map((l, i) => 'r' + i + ': ' + JSON.stringify(l)).join(', ') + ' });\n');
    const voiceHits = [...(await scan(HERE_ROOT, { files: [plant] })).findings, ...(await scan(HERE_ROOT, { files: [tablePlant] })).findings,
      ...changelogFindings('# Changelog\n\n## v0.2.140 (Words)\n\n' + VOICE_LINES.map((l) => '- ' + l).join('\n') + '\n')];
    say(!voiceHits.length, 'the voice is read, not linted: punctuation, length, "you", brackets' + (voiceHits.length ? ': ' + voiceHits.map((f) => f.rule + ' ' + f.text).join(' | ') : ''), ['ignored', 'FALSE-POSITIVE']);
    // Server-held copy: the newest definition of a listed SQL function is read; an older one is history; a function no file defines is red.
    const sqlBad = "create or replace function public.hr_beta_gate_message(p_reason text)\nreturns text language sql immutable as $$\n  select case p_reason when 'x' then 'That invite code was not recognised. Check it for typos.' end\n$$;\n";
    const sqlGood = sqlBad.replace('recognised', 'recognized');
    const sqlRed = sqlCopyFindings([['a.sql', sqlBad]], ['hr_beta_gate_message']).map((f) => f.rule).join(',');
    say(sqlRed === 'spelling', 'sql-copy: "recognised" in a SQL copy function (' + sqlRed + ')');
    say(sqlCopyFindings([['a.sql', sqlBad], ['b.sql', sqlGood]], ['hr_beta_gate_message']).length === 0, 'sql-copy: only the newest definition is read');
    say(sqlCopyFindings([['b.sql', sqlGood]], ['hr_no_such_copy']).some((f) => f.rule === 'sql-copy'), 'sql-copy: a listed function no migration defines');
    say(sqlCopyFindings(chainSql(HERE_ROOT)).length === 0, 'sql-copy: the real chain is green', ['ok    ', 'FAILED']);
    const sqlWithoutFix = sqlCopyFindings(chainSql(HERE_ROOT).filter(([n]) => n !== '2027-03-18-invite-refusal-words.sql')).length;
    say(sqlWithoutFix > 0, 'sql-copy: the chain without 2027-03-18-invite-refusal-words.sql is red (' + sqlWithoutFix + ')');
    // A comment is not copy.
    writeFileSync(plant, "/* 'Smith 60 items in all' */\n// 'item(s)' 'an Apprentice Gloves'\nexport const a = 1;\n");
    say(!(await scan(HERE_ROOT, { files: [plant] })).findings.some((f) => f.file.endsWith('__copy_lint_plant.js')), 'comment', ['ignored', 'FALSE-POSITIVE']);
    // Filler names: a new filler name goes red; the same words in a prose field stay silent; a stale baseline row goes red.
    writeFileSync(plant, "export const M = { wolf: { name: 'Eternal Shadow Wolf', desc: 'It hunts where it is dark and forgotten.' } };\n");
    const nh = fillerNames(HERE_ROOT, [plant]);
    say(nameFindings(nh, readNamesBaseline(), false).some((f) => f.rule === 'filler-name' && f.text.startsWith('Eternal Shadow Wolf (Eternal,Shadow)')), 'filler-name (new name)');
    say(nh.size === 1, 'filler word in a prose field', ['ignored', 'FALSE-POSITIVE']);
    const stale = nameFindings(dataNames(HERE_ROOT), { ...readNamesBaseline(), 'src/data/monsters.js#Forgotten Ghoul': 'Forgotten' });
    say(stale.some((f) => f.rule === 'stale-name' && f.text.startsWith('Forgotten Ghoul')), 'stale-name (baseline row with no name behind it)');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(bad ? `copy-lint selftest: ${bad} FAILED` : 'copy-lint selftest: every rule bites');
  return bad ? 1 : 0;
}

if (isMain(import.meta.url)) {
  try {
    process.exit(argv.includes('--selftest') ? await selftest()
      : argv.includes('--prune-names') ? pruneNames(HERE_ROOT)
      : await gate(HERE_ROOT, argv.includes('--report')));
  } catch (e) { console.error('copy-lint harness error:', e); process.exit(2); }
}
