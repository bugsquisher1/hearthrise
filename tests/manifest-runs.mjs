#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/manifest-runs.mjs — THE WORLD'S PICTURE LISTS ARE WRITTEN SHORT AND READ WHOLE (src/data/world/art-budget.js, THE ATLAS MANIFEST).
//
//   node tests/manifest-runs.mjs             the guard
//   node tests/manifest-runs.mjs --selftest  each rule goes red on a planted defect
//
//   MR-1  packRects and openManifest are each other's inverse, whatever the list; opening twice changes nothing
//   MR-2  every assets/world/atlas-*.json is written in runs: packing it again changes nothing
//   MR-3  every file of src/, tests/ and tools/ that reads one names openManifest (a run read as a rect draws the wrong frame, in silence)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: client-guards | World picture lists - written in runs, read whole, by every reader
// ci-run: node tests/manifest-runs.mjs
// ci-run: node tools/mutant-gate.mjs node tests/manifest-runs.mjs --selftest
// mutant-anchors: none — every mutant is planted in memory
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openManifest } from '../src/data/world/art-budget.js';
import { packRects, stringifyManifest } from '../tools/world-art/build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), DIR = 'assets/world';
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const LISTS = [[], [[0, 0]], [[4, 0], [4, 0], [4, 0]], [[0, 8], [32, 8], [64, 8]], [[64, 8], [32, 8], [0, 8]], [[0, 0], [32, 0], [32, 0], [64, 0], [0, 32]], [[0, 0], [0, 32], [0, 64]]];
/* a manifest is asked for by its path or through atlasPaths(…).manifest, or parsed from a variable of either */
const READS = [/atlasPaths\([^)]*\)\.manifest/, /JSON\.parse\([^\n]*\.manifest\b/, /atlas-(['"] *\+ *[\w.]+ *\+ *['"]|\$\{[^}]*\}|[\w-]+)\.json/];
/* name one and read no rect */
const NO_RECTS = new Map([['tools/build-site.mjs', 'copies the files'], ['tools/world-art/build.mjs', 'writes them, and reads back only the page names']]);

const sources = () => ['src', 'tests', 'tools'].flatMap((d) => readdirSync(join(ROOT, d), { recursive: true }).map((f) => d + '/' + String(f).replaceAll('\\', '/')))
  .filter((f) => /\.(m?js|html)$/.test(f) && !f.includes('node_modules/') && f !== 'tests/manifest-runs.mjs').map((f) => [f, read(f)]);
const code = (s) => s.split('\n').filter((l) => !/^\s*(\/\/|\/?\*)/.test(l)).join('\n');

/* v0.3.47 ONLY, by name: a run starts on its own first rect, so a reader of nothing but frame 0 draws the right picture. Held to that: one list
   read, at [0], and none walked. v0.3.48 opens the manifest there and takes this row out. */
const FIRST_FRAME = new Map([['tools/lib/discord-art.mjs', (/** @type {string} */ s) => s.split('.dirs').length === 3 && /const \[x, y\] = at\[0\]/.test(s) && !/\bat\s*(\.(?!length\b)|\[(?!0\]))|\.\.\.at\b|\bof at\b|\.tiles\b/.test(s)]]);

/** Every finding as "RULE words"; `o` swaps in a planted defect. */
export function checks(o = {}) {
  const pack = o.pack || packRects, open = o.open || openManifest, bad = [];
  for (const list of LISTS) {
    const m = { sprites: { a: { anims: { idle: { dirs: { s: pack(list) } } } } }, terrain: { g: { tiles: { base: pack(list) } } } };
    open(m); open(m);
    if ([m.sprites.a.anims.idle.dirs.s, m.terrain.g.tiles.base].some((got) => JSON.stringify(got) !== JSON.stringify(list))) bad.push('MR-1 ' + JSON.stringify(list) + ' comes back as ' + JSON.stringify(m.terrain.g.tiles.base));
  }
  const files = o.files || readdirSync(join(ROOT, DIR)).filter((f) => /^atlas-.*\.json$/.test(f)).map((f) => [f, read(DIR + '/' + f)]);
  if (!files.length) bad.push('MR-2 no manifest found in ' + DIR);
  for (const [f, text] of files) if (stringifyManifest(openManifest(JSON.parse(text))) !== text.trimEnd()) bad.push('MR-2 ' + f + ' is not as tools/world-art/build.mjs writes it: rebuild the set');
  let readers = 0;
  for (const [f, text] of o.sources || sources()) {
    const s = code(text);
    if (!READS.some((r) => r.test(s)) || NO_RECTS.has(f)) continue;
    readers++;
    if (!/\bopenManifest\b/.test(s) && !(FIRST_FRAME.has(f) && FIRST_FRAME.get(f)(s))) bad.push('MR-3 ' + f + ' reads a manifest without openManifest');
  }
  if (!readers) bad.push('MR-3 no reader found: the search is broken');
  return bad;
}

const spelled = JSON.stringify({ version: 2, sprites: {}, terrain: { g: { tiles: { base: [[0, 0], [32, 0], [64, 0]] } } } });
const DISCORD = readFileSync(new URL('../tools/lib/discord-art.mjs', import.meta.url), 'utf8');
const MUTANTS = [
  ['MR-1', 'a run is one rect short', { open: (m) => { for (const t of Object.values(m.terrain)) t.tiles.base = t.tiles.base.flatMap(([x, y, n = 1, d = 0]) => Array.from({ length: Math.max(1, n - 1) }, (_, i) => [x + d * i, y])); return m; } }],
  ['MR-1', 'a rect said again is dropped', { pack: (l) => packRects(l.filter((r, i) => !i || String(r) !== String(l[i - 1]))) }],
  ['MR-2', 'a manifest is written rect by rect', { files: [['atlas-x.json', spelled]] }],
  ['MR-3', 'a new tool parses the file by itself', { sources: [['tools/new.mjs', "const m = JSON.parse(readFileSync(atlasPaths(set).manifest));"]] }],
  ['MR-3', 'the first-frame reader reads a second frame', { sources: [['tools/lib/discord-art.mjs', DISCORD.replace('= at[0]', '= at[1]')]] }],
  ['MR-3', 'the first-frame reader walks its list', { sources: [['tools/lib/discord-art.mjs', DISCORD.replace('const [x, y] = at[0]', 'at.map(String); const [x, y] = at[0]')]] }],
  ['MR-3', 'another file reads only the first frame', { sources: [['tools/lib/other-art.mjs', DISCORD]] }],
];

const bad = checks();
if (process.argv.includes('--selftest')) {
  let red = bad.length;
  for (const b of bad) console.log('✗ clean tree: ' + b);
  for (const [rule, what, o] of MUTANTS) { const hit = checks(o).some((b) => b.startsWith(rule)); console.log((hit ? '✓ caught: ' : '✗ MISSED: ') + rule + ' ' + what); if (!hit) red++; }
  process.exit(red ? 1 : 0);
}
for (const b of bad) console.log('✗ ' + b);
if (!bad.length) console.log('✓ manifest-runs: the lists are written in runs and every reader opens them');
process.exit(bad.length ? 1 : 0);
