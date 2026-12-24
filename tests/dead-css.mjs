#!/usr/bin/env node
// tests/dead-css.mjs — DERIVED dead-CSS-class census (cleanup slice 3).
//
// WHY THIS EXISTS
// ---------------
// The 2026-09-06 UI audit counted 101 class selectors across the nine
// stylesheets whose class name appears in no shipped JavaScript and no HTML.
// Nine sheets fighting on specificity is already the hardest thing in this
// codebase to reason about (CLAUDE.md §7); rules for elements that are never
// rendered make it worse than it needs to be, because a reader cannot tell
// "this is the rule that wins" from "this is a rule for a screen that was
// deleted in June". Deleting them once is worthless — a copy-pasted block
// brings them back — so the census is DERIVED on every run and the guard fails
// when an unreferenced class rule appears.
//
// DEFINITION OF DEAD (deliberately conservative — a false positive is an
// invisible visual regression, which is the most expensive kind here):
//   a class name C used in a selector is DEAD when
//     (a) C appears in NO src/**/*.js, src/**/*.html or old-client.html as a token,
//         AND
//     (b) C is not produced by string concatenation. A class built as
//         'scv-tier-' + n never appears whole in any source file, so ANY
//         hyphen-or-underscore-delimited prefix of C that appears in JS/HTML
//         adjacent to a quote or a template hole counts as reach, AND
//     (c) C is not a substring of any identifier/attribute in JS or HTML
//         (a looser net than (a) on purpose), AND
//     (d) C is not on the structural allowlist below (browser/library classes,
//         and classes only ever set by CSS-side state such as :has()).
//   A RULE is deletable only when EVERY selector in it is dead — a rule with
//   one live selector in a comma list keeps the whole rule.
//
// A LATE SHEET STYLES ITS OWN WINDOW (v0.3.40)
// --------------------------------------------
// A sheet that comes with its window (lazySheet) stays on the page. One bare
// `.hw-fit-name` in work.css restyled the Inventory's slot list after Work had been
// opened: on a phone every item's name and stats were gone. So a one-class rule in
// a late sheet may not name a class that windows.css rules and that more than one
// window builds: name the element for its window, or scope the rule.
//
// A :has() RULE NAMES WHAT IT STYLES (2026-12-23)
// ----------------------------------------------
// Tyler, live v0.3.40: selecting Inventory items "feels a bit laggy". A browser keeps ONE list of what the :has()
// rules style, and restyles all of it under the shell when a class any of them asks about (is-on) changes anywhere.
// Three rules ended in "> :not(.x)", which is every element: each press restyled the whole screen, about 1,440
// elements, four times, 88 ms of code against 20 ms on the old look. So the last part of a rule with a :has()
// before it names a class or an id: never :not() alone, a bare tag or an attribute.
//
// USAGE
//   node tests/dead-css.mjs            # guard: fail if a dead class rule, a leaking one or a costly :has() exists
//   node tests/dead-css.mjs --report   # print the census
//   node tests/dead-css.mjs --selftest # mutation proof: plant a dead rule, a leaking one, a costly :has() -> red

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Every stylesheet old-client.html actually loads, plus the ones under src/styles.
function sheets() {
  const dir = path.join(ROOT, 'src', 'styles');
  const out = [];
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.css')) out.push('src/styles/' + f);
  return out;
}

// The corpus that can NAME a class: shipped JS, shipped HTML. Test files are
// deliberately included — a class asserted by the suite is reached.
function consumerFiles() {
  const out = [];
  const walk = (abs, rel) => {
    let ents;
    try { ents = fs.readdirSync(abs, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.name.startsWith('.')) continue;
      if (e.name === 'node_modules') continue;
      const a = path.join(abs, e.name);
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(a, r);
      else if (/\.(js|mjs|html)$/.test(e.name)) out.push(r);
    }
  };
  walk(path.join(ROOT, 'src'), 'src');
  walk(path.join(ROOT, 'tests'), 'tests');
  for (const n of fs.readdirSync(ROOT)) if (n.endsWith('.html')) out.push(n);
  return out;
}

// (d) Structural allowlist. Each entry is a class this repo does not author and
// cannot be expected to name in JS.
const STRUCTURAL = [
  /^(?:hover|focus|active|visited|disabled|checked|before|after|root|host)$/,
];

function isStructural(c) { return STRUCTURAL.some(re => re.test(c)); }

// Strip comments and at-rule preludes, then walk rule blocks. Enough of a CSS
// parser for a selector census; it never needs to understand declarations.
function rules(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  // Rules at EVERY depth, not just the top level: roughly a third of this
  // codebase's selectors live inside a @media block, and a walker that only
  // saw depth 0 would report a tenth of the truth.
  const out = [];
  const stack = [];
  let start = 0;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '{') {
      stack.push({ prelude: clean.slice(start, i), preludeStart: start });
      start = i + 1;
    } else if (ch === '}') {
      const r = stack.pop();
      if (r) { r.end = i + 1; r.nested = stack.some(p => !/^\s*@/.test(p.prelude)); out.push(r); }
      start = i + 1;
    }
  }
  // At-rule preludes (@media, @supports, @keyframes) are containers, not rules.
  return out.filter(r => r.end != null && !/^\s*@/.test(r.prelude) && r.prelude.includes('.'));
}

// The hunt's reports are drawn by several windows on purpose.
const SHARED_LATE = new Set(['summary.css', 'report.css']);

function classesIn(prelude) {
  const out = new Set();
  for (const m of prelude.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)) out.add(m[1]);
  return out;
}

function census() {
  const consumers = consumerFiles().map(rel => {
    let t = '';
    try { t = fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch {}
    return t;
  });
  const blob = consumers.join('\n');

  // (b) concatenation prefixes: every quoted string in JS/HTML, so a class
  // 'scv-tier-3' is reached by the literal 'scv-tier-'.
  const literals = new Set();
  for (const m of blob.matchAll(/['"`]([A-Za-z_][\w -]*)['"`]/g)) literals.add(m[1]);
  for (const m of blob.matchAll(/['"`]([A-Za-z_][\w-]*)(?=\$\{|['"`]\s*\+)/g)) literals.add(m[1]);

  // A class recurs across rules and sheets; its answer is a pure function of the
  // blob, so each is computed once (guard diet 2026-10-10: 37 s -> 12 s measured).
  const memo = new Map();
  const reached = (c) => {
    if (!memo.has(c)) memo.set(c, reachedOnce(c));
    return memo.get(c);
  };
  const reachedOnce = (c) => {
    if (isStructural(c)) return 'structural';
    const tok = new RegExp('\\b' + c.replace(/[-]/g, '\\-') + '\\b');
    if (tok.test(blob)) return 'named';
    if (blob.includes(c)) return 'substring';           // (c)
    // (b) any delimiter-prefix of the class appearing as a string literal
    const parts = c.split(/(?=[-_])/);
    for (let i = parts.length - 1; i >= 1; i--) {
      const pre = parts.slice(0, i).join('');
      if (literals.has(pre) || literals.has(pre + '-') || blob.includes("'" + pre + "-") ||
          blob.includes('"' + pre + '-') || blob.includes('`' + pre + '-')) return 'concat:' + pre;
    }
    return null;
  };

  const sheetRows = [];
  for (const rel of sheets()) {
    const css = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const r of rules(css)) {
      // Per COMMA BRANCH, not per rule. `#hr-toasts, .toast-col, #notifs` has
      // one dead class and two live ids; deleting the rule on the strength of
      // the dead branch would silently unstyle the toast column. A branch is
      // dead only when it names a class that nothing can set, and the RULE is
      // deletable only when every branch is dead — a branch with no class at
      // all (a bare id or element selector) is never dead.
      const branches = r.prelude.split(',').map(s => s.trim()).filter(Boolean);
      if (!branches.length) continue;
      const cls = [...classesIn(r.prelude)];
      if (!cls.length) continue;
      const allDead = branches.every(b => {
        const bc = [...classesIn(b)];
        return bc.length > 0 && bc.some(c => reached(c) === null);
      });
      if (!allDead) continue;
      sheetRows.push({
        file: rel,
        line: css.slice(0, r.preludeStart).split('\n').length,
        selector: r.prelude.trim().replace(/\s+/g, ' ').slice(0, 120),
        classes: cls,
      });
    }
  }
  return sheetRows;
}

/** The one-class rules of the sheets that load with a window which also restyle another window. */
function leaks() {
  const js = consumerFiles().filter(rel => rel.startsWith('src/') && rel.endsWith('.js'))
    .map(rel => [rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')]);
  const read = rel => rules(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  const late = new Set();
  for (const [, text] of js) for (const m of text.matchAll(/lazySheet\(new URL\('[^']*styles\/([\w-]+\.css)'/g)) if (!SHARED_LATE.has(m[1])) late.add('src/styles/' + m[1]);
  if (late.size < 10) return ['only ' + late.size + ' late sheet(s) were found: the reader of lazySheet calls is broken'];
  const early = new Set();
  for (const r of read('src/styles/windows.css')) for (const c of classesIn(r.prelude)) early.add(c);
  // windows/work.js, work-bench.js and work-iron/body.js are one window: work
  const windowsOf = c => { const re = new RegExp('(?<![\\w-])' + c + '(?![\\w-])');
    return new Set(js.filter(([, text]) => text.includes(c) && re.test(text)).map(([rel]) => (/^src\/shell\/windows\/([a-z]+)/.exec(rel) || [])[1]).filter(Boolean)); };
  const out = [];
  for (const rel of [...late].sort()) for (const r of read(rel)) if (!r.nested) for (const b of r.prelude.split(/,(?![^()]*\))/)) {
    const c = (/^(?:\.hs-win\s+)?\.([\w-]+)$/.exec(b.trim()) || [])[1];
    const wins = c && early.has(c) ? [...windowsOf(c)] : [];
    if (wins.length > 1) out.push(rel + '  ' + b.trim() + '  (built by ' + wins.sort().join(', ') + ')');
  }
  return out;
}

/* `s` split at the top-level characters `seps` holds (none inside brackets or quotes). */
function splitTop(s, seps) {
  const out = [];
  let depth = 0, quote = '', at = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (!depth && seps.includes(c)) { out.push(s.slice(at, i)); at = i + 1; }
  }
  return out.concat(s.slice(at)).map(x => x.trim()).filter(Boolean);
}

/* Does the compound `c` name a class or an id it must have (every choice of an :is() naming one counts)? */
function names(c) {
  let own = '';
  for (let i = 0; i < c.length;) {
    const fn = /^::?([\w-]+)\(/.exec(c.slice(i));
    if (!fn && c[i] !== '[') { own += c[i++]; continue; }
    let j = i + (fn ? fn[0].length : 1), depth = 1;
    for (; j < c.length && depth; j++) { if (c[j] === '(' || c[j] === '[') depth++; else if (c[j] === ')' || c[j] === ']') depth--; }
    if (fn && /^(is|where)$/.test(fn[1]) && splitTop(c.slice(i + fn[0].length, j - 1), ',').every(x => names(splitTop(x, ' >+~\n').at(-1)))) return true;
    i = j;
  }
  return /[.#][\w-]/.test(own);
}

/** The rules whose :has() stands before a last part that names no class or id: one class change restyles far more than they mean. */
function costly() {
  const out = [];
  for (const rel of sheets()) {
    const css = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const r of rules(css)) for (const b of splitTop(r.prelude, ',')) {
      const parts = splitTop(b, ' >+~\n');
      if (parts.slice(0, -1).some(p => p.includes(':has(')) && !names(parts.at(-1))) out.push(rel + ':' + css.slice(0, r.preludeStart).split('\n').length + '  ' + b.replace(/\s+/g, ' '));
    }
  }
  return out;
}

function main() {
  const rows = census(), leaking = leaks(), slow = costly();
  if (process.argv.includes('--report')) {
    console.log('dead class rules: ' + rows.length);
    for (const r of rows) console.log('  ' + r.file + ':' + r.line + '  ' + r.selector);
    return 0;
  }
  if (rows.length) {
    console.error('FAIL dead-css: ' + rows.length + ' rule(s) whose every class is named nowhere in shipped JS/HTML.');
    for (const r of rows) console.error('  ' + r.file + ':' + r.line + '  ' + r.selector);
    console.error('Delete the rule, or give the class a consumer.');
    return 1;
  }
  if (leaking.length) {
    console.error('FAIL dead-css: ' + leaking.length + ' rule(s) of a sheet that loads with its window restyle other windows once it is open.');
    for (const l of leaking) console.error('  ' + l);
    console.error('Give the element a class of its own window, or scope the rule to the window.');
    return 1;
  }
  if (slow.length) {
    console.error('FAIL dead-css: ' + slow.length + ' rule(s) with a :has() end in a part that names no class or id, so one class change restyles the screen.');
    for (const l of slow) console.error('  ' + l);
    console.error('End the rule in the class of what it styles, or have the script that knows the state put a class on the box.');
    return 1;
  }
  console.log('PASS dead-css: every class rule across ' + sheets().length + ' stylesheets is named by shipped JS or HTML, no window\'s own sheet restyles another, and every :has() rule names what it styles.');
  return 0;
}

function selftest() {
  const target = path.join(ROOT, 'src', 'styles', 'world.css');
  const before = fs.readFileSync(target, 'utf8');
  if (census().length !== 0) { console.error('SELFTEST INCONCLUSIVE: baseline already red.'); return 1; }
  // Assembled, not spelled: this file is not in the consumer corpus, but the
  // sibling dead-exports self-test proved how easy it is to make a probe
  // reachable by writing its own name down.
  const cls = 'hrDeadCssProbe' + 'Xyzzy' + '9';
  fs.writeFileSync(target, before + '\n.' + cls + ' { color: red; }\n');
  let red = 0;
  try { red = census().length; } finally { fs.writeFileSync(target, before); }
  if (red === 0) { console.error('SELFTEST FAIL: planted dead rule did not turn the guard red.'); return 1; }
  if (census().length !== 0) { console.error('SELFTEST FAIL: guard stayed red after removing the probe.'); return 1; }
  console.log('SELFTEST PASS dead-css: planted rule -> RED (' + red + '), removed -> GREEN.');
  // the rule v0.3.40 nearly shipped: the tool fitting's label, named like a row of the Inventory's slot list
  const work = path.join(ROOT, 'src', 'styles', 'work.css'), was = fs.readFileSync(work, 'utf8');
  if (leaks().length) { console.error('SELFTEST INCONCLUSIVE: a leaking rule stands already.'); return 1; }
  let leaked = 0;
  try { fs.writeFileSync(work, was + '\n.hs-win .hw-fit-name { display: none; }\n'); leaked = leaks().length; } finally { fs.writeFileSync(work, was); }
  if (leaked !== 1) { console.error('SELFTEST FAIL: the planted leak read ' + leaked + ' rule(s), not 1.'); return 1; }
  console.log('SELFTEST PASS dead-css: a leaking rule in work.css -> RED, removed -> GREEN.');
  // the rules v0.3.40 shipped, and the shapes beside them; the named ones stay green
  if (costly().length) { console.error('SELFTEST INCONCLUSIVE: a costly :has() rule stands already.'); return 1; }
  const bad = ['.wk:has(.wk-x.is-on) > :not(.wk-y)', '.wk:has(.wk-x) .wk-y > *', '.wk:has(.wk-x) .wk-y > span', '.wk:has(.wk-x) [data-hs-act="wk"]', '.wk:has(.wk-x) > :is(.wk-y, b)'];
  const good = ['.wk:has(.wk-x) > .wk-y:not(.is-on)', '.wk:has(.wk-x) > :is(.wk-y, .wk-z)', '.wk .wk-y:has(> b)', '.wk.is-on > :not(.wk-y)'];
  let found = [];
  try { fs.writeFileSync(work, was + '\n' + bad.concat(good).map(x => x + ' { color: red; }').join('\n') + '\n'); found = costly(); } finally { fs.writeFileSync(work, was); }
  const missed = bad.filter(x => !found.some(l => l.endsWith('  ' + x)));
  if (missed.length || found.length !== bad.length) { console.error('SELFTEST FAIL: the costly :has() check missed ' + JSON.stringify(missed) + ' and read ' + JSON.stringify(found)); return 1; }
  console.log('SELFTEST PASS dead-css: ' + bad.length + ' costly :has() rules in work.css -> RED, ' + good.length + ' named ones -> GREEN.');
  return 0;
}

process.exit(process.argv.includes('--selftest') ? selftest() : main());
