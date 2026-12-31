#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/draw-cost.mjs — A HUNT'S EFFECTS ARE DRAWN IN FEW CALLS (src/world/core/chip-runs.js, src/render/outfit-sprite.js), and draw the same picture.
//
//   node tests/draw-cost.mjs            the rules (pure node)
//   node tests/draw-cost.mjs --mutate   every planted defect must turn a rule RED
//
//   DC-SAME   the rectangles paint what the single pixels painted, a later pixel over an earlier one, on made-up lists and on the big moves' own marks
//   DC-FEW    a blast's marks take half the fills or fewer
//   DC-ANCHOR a pattern is set once a camera step, on one matrix, and again when the camera moves
//   DC-DYE    a hero's dyes are read from the stylesheet once a page, and not kept while it is still on its way
//
// ci-step: client-guards | A hunt's effects in few calls - the same picture, one matrix a camera step, dyes read once
// ci-run: node tests/draw-cost.mjs
// ci-run: node tools/mutant-gate.mjs node tests/draw-cost.mjs --mutate
// mutant-anchors: src/world/core/chip-runs.js src/render/outfit-sprite.js src/world/render/canvas-backend.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
/* the picture a list of fills leaves: each pixel's last tone at each density */
const paint = (rects) => {
  const at = new Map();
  for (const r of rects) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const k = x + ',' + y; at.set(k, (at.get(k) || '') + '|' + r.tone + ':' + r.n); }
  return JSON.stringify([...at].sort());
};
const singles = (chips) => chips.map((c) => ({ x: c.x, y: c.y, w: 1, h: 1, tone: 'chip-' + c.tone, n: c.n || 16 }));

async function pure(root) {
  const from = (p) => import(pathToFileURL(join(root, p)).href + V), fails = [];
  const say = (ok, line) => { if (!ok) fails.push(line); };
  const { chipRuns, createAnchor } = await from('src/world/core/chip-runs.js');
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  for (let k = 0; k < 400; k++) {
    const chips = [];
    for (let i = 0, x = rnd(6), y = rnd(6); i < 40; i++) { if (rnd(3)) { if (rnd(2)) x++; else y++; } else { x = rnd(8) - 2; y = rnd(8) - 2; } chips.push({ x, y, tone: ['a', 'b'][rnd(5) ? 0 : 1], n: [undefined, 16, 8][rnd(6) ? 0 : rnd(3)] }); }
    if (paint(chipRuns(chips)) !== paint(singles(chips))) { say(false, 'DC-SAME list ' + k + ' paints another picture as rectangles'); break; }
  }
  say(chipRuns(null).length === 0 && chipRuns([]).length === 0, 'DC-SAME no effect at all is not an empty list');
  const five = (along) => chipRuns([0, 1, 2, 3, 4].map((i) => ({ x: along ? i : 0, y: along ? 0 : i, tone: 'a' }))).length;
  say(five(true) === 1 && five(false) === 1, 'DC-FEW five pixels in a line are ' + five(true) + ' fills along a row and ' + five(false) + ' down a column (want 1 and 1)');
  const B = await from('src/render/big-move-marks.js');
  let one = 0, few = 0;
  for (const [name, fn] of [['a blast', (age) => B.blastPixels(50, 40, age, B.FIRE, 1, 1.5)], ['a fading blast', (age) => B.blastPixels(50, 40, age, B.GOLD, 0.5)],
    ['a landing', (age) => B.slamPixels(50, 40, age, 1)], ['a wave', (age) => B.wavePixels(50, 40, 90, age, 900, 1)]]) {
    for (let age = 20; age < 460; age += 40) {
      const chips = fn(age), runs = chipRuns(chips);
      say(paint(runs) === paint(singles(chips)), 'DC-SAME ' + name + ' at ' + age + ' ms paints another picture');
      if (name.endsWith('blast')) { one += chips.length; few += runs.length; }
    }
  }
  say(one > 5000, 'HARNESS the blasts drew only ' + one + ' pixels');
  say(few * 2 <= one, 'DC-FEW a blast takes ' + few + ' fills for ' + one + ' pixels (want half or fewer)');

  let made = 0;
  const put = createAnchor((x, y) => { made++; return { x, y }; }), p = { sets: [], setTransform(m) { this.sets.push(m.x + ',' + m.y); } }, q = { sets: [], setTransform(m) { this.sets.push(m.x + ',' + m.y); } };
  for (let i = 0; i < 500; i++) { put(p, { ox: 3, oy: 4 }); put(q, { ox: 3, oy: 4 }); }
  put(p, { ox: 5, oy: 4 });
  say(made === 2 && p.sets.join(' ') === '-3,-4 -5,-4' && q.sets.join() === '-3,-4', 'DC-ANCHOR 500 pixels in two patterns, then a camera step: ' + made + ' matrices, set at ' + p.sets.slice(0, 4).join(' ') + ' and ' + q.sets.length + ' times (want 2, then -3,-4 -5,-4 and once)');
  const cb = readFileSync(join(root, 'src/world/render/canvas-backend.js'), 'utf8');
  say((cb.match(/new DOMMatrix\(/g) || []).length === 1 && /createAnchor\([^\n]*new DOMMatrix\(/.test(cb), 'DC-ANCHOR the canvas makes a matrix of its own outside the anchor');
  say(/chipsOf = [^\n]*chipRuns\(/.test(cb), 'DC-FEW the canvas fills an effect a pixel at a time');

  const O = await from('src/render/outfit-sprite.js');
  let reads = 0, value = '';
  const doc = { documentElement: {}, defaultView: { getComputedStyle: () => ({ getPropertyValue: () => { reads++; return value; } }) } };
  const dyed = O.dyeOf;
  say(dyed(doc, 3) === null, 'DC-DYE a dye not in the stylesheet yet has a color');
  value = ' #123456 ';
  const got = [dyed(doc, 3), dyed(doc, 3), dyed(doc, 3)];
  say(got.join() === '#123456,#123456,#123456', 'DC-DYE the dye read once the stylesheet is in is ' + got.join());
  say(reads === 2, 'DC-DYE one dye was read ' + reads + ' times (want 2: before the stylesheet, and once after)');
  return fails;
}

const RUNS = 'src/world/core/chip-runs.js', DYE = 'src/render/outfit-sprite.js', CB = 'src/world/render/canvas-backend.js';
const MUTANTS = [
  ['two tones join (DC-SAME)', RUNS, 'from === c.tone && ', ''],
  ['two densities join (DC-SAME)', RUNS, ' && run.n === n) {', ') {'],
  ['a block two wide grows down by one pixel (DC-SAME)', RUNS, 'if (run.w === 1 && ', 'if ('],
  ['nothing joins along a row (DC-FEW)', RUNS, 'if (run.h === 1 && c.y', 'if (false && c.y'],
  ['the canvas goes back to single pixels (DC-FEW)', CB, 'pixels(g, chipRuns(chips), view)', 'pixels(g, chips, view)'],
  ['a matrix for every pixel (DC-ANCHOR)', RUNS, 'if (!step || step.ox', 'if (true || step.ox'],
  ['a pattern stays where it was (DC-ANCHOR)', RUNS, 'step.ox !== view.ox || ', ''],
  ['a dye is read for every hero every frame (DC-DYE)', DYE, '  if (!had.has(i)) {', '  if (true) {'],
  ['a dye asked for too early is kept (DC-DYE)', DYE, '    if (!v) return null;\n', ''],
];

process.exitCode = await runPureGuard({ guard: 'tests/draw-cost.mjs', green: 'the same picture in half the fills or fewer, one matrix a camera step, each dye read once',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
