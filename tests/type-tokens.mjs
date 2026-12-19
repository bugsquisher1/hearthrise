#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/type-tokens.mjs — EVERY WINDOW'S WORDS ARE ONE OF THE EIGHT TYPE STEPS, NEVER UNDER THE FLOOR (visual program #5, type;
//   lane/visual-type 2026-12-10).
//
//   node tests/type-tokens.mjs                              the rules
//   node tests/type-tokens.mjs --mutate [--only <words>]    every planted defect must turn a rule RED
//
// ci-step: client-guards | Type tokens - every window size is a --t-* step over the 14.5 px floor, every face a --f-* token
// ci-run: node tests/type-tokens.mjs
// ci-run: node tools/mutant-gate.mjs node tests/type-tokens.mjs --mutate
//
// mutant-anchors: src/styles/tokens.css src/styles/app.css src/styles/windows.css
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// Over src/styles/*.css as written (comments left out; the World's own words are pixel type, tests/world-type.mjs):
//   TT-SCALE  tokens.css declares the eight steps, each calc(<px> * var(--ui-scale, 1)), in the order ART_DIRECTION §10 ranks them
//             (micro < small < h3 < body < lead < h2 < num < h1), --t-micro the least at the 14.5 px floor
//   TT-USE    every font-size, and a `font` shorthand's size, is one of those steps, or a clamp between two of them (a count that
//             grows with the window from the floor to the next step), or inherit, 100%, or 0 for a hidden separator: no px, rem, em,
//             percent or calc of its own, and no step that is not declared (a misspelt one falls to the browser's size)
//   TT-FACE   every font-family, and a `font` shorthand's family, outside an @font-face is a --f-* token (or inherit), never a stack
//   TT-BASE   app.css sizes a <small> at --t-micro (the browser's `smaller` stood at 12.1 px) and a control at its window's size (the
//             browser's 13.3 px), both at zero specificity so a rule that sizes its own still wins
// Exit: 0 green · 1 red (--mutate: tests/_mutant-verdict.mjs).
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { readFileSync, readdirSync } from 'node:fs';
import { runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/type-tokens.mjs';
const ORDER = ['micro', 'small', 'h3', 'body', 'lead', 'h2', 'num', 'h1', 'front'];
const FLOOR = 14.5;

async function pure(base) {
  const fails = [];
  const dir = join(base, 'src/styles');
  const sheets = readdirSync(dir).filter((f) => f.endsWith('.css')).sort()
    .map((f) => [f, readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ' ')]);
  if (sheets.length < 8 || !sheets.some(([f]) => f === 'tokens.css') || !sheets.some(([f]) => f === 'app.css')) fails.push('TT-USE CONTROL only ' + sheets.length + ' stylesheets read');

  /* TT-SCALE */
  const tokens = (sheets.find(([f]) => f === 'tokens.css') || ['', ''])[1];
  const steps = {};
  for (const m of tokens.matchAll(/--t-([a-z0-9]+)\s*:\s*([^;]+);/g)) {
    const px = /^calc\(\s*([\d.]+)px\s*\*\s*var\(--ui-scale,\s*1\)\s*\)$/.exec(m[2].trim());
    if (!px) fails.push('TT-SCALE --t-' + m[1] + ' is ' + JSON.stringify(m[2].trim()) + ', not calc(<px> * var(--ui-scale, 1))');
    else steps[m[1]] = Number(px[1]);
  }
  if (JSON.stringify(Object.keys(steps).sort()) !== JSON.stringify(ORDER.slice().sort())) fails.push('TT-SCALE the steps are ' + JSON.stringify(Object.keys(steps)) + ', want ' + JSON.stringify(ORDER));
  else {
    const px = ORDER.map((s) => steps[s]);
    if (px.some((v, i) => i && !(v > px[i - 1]))) fails.push('TT-SCALE the steps do not rise in order: ' + ORDER.map((s) => s + ' ' + steps[s]).join(' < '));
    if (steps.micro !== FLOOR) fails.push('TT-SCALE --t-micro, the floor, is ' + steps.micro + ' px, want ' + FLOOR);
  }

  /* TT-USE, TT-FACE */
  const step = '(?:' + ORDER.join('|') + ')';
  const SIZE = new RegExp('^(?:var\\(--t-' + step + '\\)|clamp\\(var\\(--t-' + step + '\\),[^,]+,\\s*var\\(--t-' + step + '\\)\\)|inherit|100%|0)$');
  const FAMILY = /^(?:var\(--f-[a-z-]+\)|inherit)$/;
  const SHORT = new RegExp('^(?:inherit|(?:\\d{3}|bold|normal|italic)(?:\\s+(?:\\d{3}|bold|normal|italic))*\\s+var\\(--t-' + step + '\\)(?:\\/[\\d.]+)?\\s+var\\(--f-[a-z-]+\\))$');
  let sizes = 0;
  for (const [f, text] of sheets) {
    const body = text.replace(/@font-face\s*\{[^}]*\}/g, ' ');
    for (const m of body.matchAll(/(?:^|[;{\s])(font-size|font-family|font)\s*:\s*([^;}]+)/g)) {
      const v = m[2].replace(/\s*!important\s*$/, '').trim();
      if (m[1] === 'font-size') { sizes++; if (!SIZE.test(v)) fails.push('TT-USE ' + f + ' font-size: ' + v); }
      else if (m[1] === 'font-family') { if (!FAMILY.test(v)) fails.push('TT-FACE ' + f + ' font-family: ' + v); }
      else if (!SHORT.test(v)) fails.push((/var\(--f-/.test(v) ? 'TT-USE ' : 'TT-FACE ') + f + ' font: ' + v);
    }
  }
  if (sizes < 100) fails.push('TT-USE CONTROL only ' + sizes + ' font-size declarations read');

  /* TT-BASE */
  const app = (sheets.find(([f]) => f === 'app.css') || ['', ''])[1];
  if (!/:where\(small\)\s*\{\s*font-size:\s*var\(--t-micro\);?\s*\}/.test(app)) fails.push('TT-BASE app.css does not size a <small> at --t-micro (the browser\'s smaller: 12.1 px)');
  const ctl = /:where\(button,\s*input,\s*select,\s*textarea\)\s*\{([^}]*)\}/.exec(app);
  if (!ctl || !/font-size:\s*100%/.test(ctl[1]) || !/font-family:\s*inherit/.test(ctl[1])) fails.push('TT-BASE app.css does not give a control its window\'s face and size (the browser\'s 13.3 px)');
  return fails;
}

const MUTANTS = [
  ['TT-SCALE the floor at 12 px', 'src/styles/tokens.css', '--t-micro: calc(14.5px * var(--ui-scale, 1));', '--t-micro: calc(12px * var(--ui-scale, 1));'],
  ['TT-SCALE a step out of order', 'src/styles/tokens.css', '--t-h2:    calc(22.5px * var(--ui-scale, 1));', '--t-h2:    calc(32px * var(--ui-scale, 1));'],
  ['TT-USE a literal size back on the strip', 'src/styles/app.css', '.char-tool { font: inherit; font-size: var(--t-micro);', '.char-tool { font: inherit; font-size: 0.85rem;'],
  ['TT-USE a step that is not declared', 'src/styles/windows.css', 'font-family: var(--f-display); font-size: var(--t-num);', 'font-family: var(--f-display); font-size: var(--t-huge);'],
  ['TT-FACE a font stack in a rule', 'src/styles/app.css', '.boot-shell-line { margin: 0; font-family: var(--f-ui);', ".boot-shell-line { margin: 0; font-family: 'Segoe UI', sans-serif;"],
  ['TT-BASE a <small> at the browser\'s size again', 'src/styles/app.css', ':where(small) { font-size: var(--t-micro); }\n', ''],
  ['TT-BASE a control at the browser\'s size again', 'src/styles/app.css', '{ font-family: inherit; font-size: 100%; }', '{ font-family: inherit; }'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'every window size is one of the eight steps over the 14.5 px floor, every face a token',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
