#!/usr/bin/env node
// tests/calm-breath.mjs — NOBODY BOUNCES (Tyler 2026-12-26: "fix the random bouncing and make it more normal").
//
//   node tests/calm-breath.mjs            the rules
//   node tests/calm-breath.mjs --mutate   every planted defect must turn its rule RED
//
// ci-step: client-guards | Nobody bounces - a standing body breathes slowly, a walk is a walk, and a person's idle is their own still
// ci-run: node tests/calm-breath.mjs
// ci-run: node tools/mutant-gate.mjs node tests/calm-breath.mjs --mutate
//
//   CB-1  every hero and townsperson takes 3 s or more over a breath and every animal 1.5 s or more, resting on the still longest; a
//         flier, a fire and a placed building keep their own clip
//   CB-2  heroes who stand together are never all on one drawing through a breath, by seat (a hunt, a window) and by offset (the town)
//   CB-3  a hero walking in town takes 2 to 3.5 steps a second (it was over 6)
//   CB-4  no window steps a standing figure by itself: each asks render/motion.js for the drawing
//   CB-5  a person's idle is their own still, the head and shoulders and then the chest one pixel higher: nothing is redrawn (tools/world-art/calm-breath.mjs)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';
import { people, calmSheet } from '../tools/world-art/calm-breath.mjs';
import { decodePNG } from '../tools/world-art/png.mjs';

/* the windows that draw a standing figure on a canvas of their own */
const FIGURES = ['src/app/iron/scene.js', 'src/shell/windows/boss-room.js', 'src/shell/windows/gift-scene.js', 'src/shell/windows/settings-iron/preview.js',
  'src/shell/windows/shop-iron/wardrobe.js', 'src/shell/windows/social-iron/figures.js', 'src/shell/windows/town-iron/strip.js', 'src/shell/windows/town-iron/tavern-scene.js'];
const STEPS_A_CYCLE = 2;

async function pure(base) {
  const bad = [], u = (f) => import(pathToFileURL(join(base, f)).href);
  const { breathFrame, breathOffset, breathAt } = await u('src/render/motion.js'), { BREATH } = await u('src/data/world/motion.js');
  const lasts = (s) => { let t = BREATH.beatMs; while (t < 20000 && (breathFrame(s, t - BREATH.beatMs) !== 3 || breathFrame(s, t) !== 0)) t += BREATH.beatMs; return t; };   // one breath: from the still to the still again
  const four = { fps: 5, loop: true, dirs: { s: [0, 1, 2, 3] } }, body = (cls, o = {}) => ({ class: cls, layer: 'unit', hover: 0, anims: { idle: four }, ...o });

  for (const [cls, least] of [['character', 3000], ['brute', 3000], ['boss', 3000], ['hound', 1500], ['small_vermin', 1500]]) {
    const s = body(cls), ms = lasts(s), held = [0, 0, 0, 0];
    if (ms < least) bad.push('CB-1 a ' + cls + ' takes a whole breath in ' + ms + ' ms, under ' + least);
    for (let t = 0; t < ms; t += BREATH.beatMs) held[breathFrame(s, t)]++;
    if (held.some((n) => !n) || held[0] !== Math.max(...held)) bad.push('CB-1 a ' + cls + ' does not rest on its still and pass through all four drawings: ' + held);
  }
  for (const [what, s] of [['a flier', body('flier', { hover: 8 })], ['a building', body('building')], ['a prop', body('character', { layer: 'prop' })], ['a clip at its own rate', body('character', { anims: { idle: { ...four, fps: 8 } } })]]) {
    if (breathFrame(s, 0) !== null) bad.push('CB-1 ' + what + ' is given a breath, so its clip turns at the wrong pace');
  }

  const hero = body('character'), beats = lasts(hero) / BREATH.beatMs;
  for (const [how, at] of [['by seat', (t, i) => breathFrame(hero, t, i)], ['by offset', (t, i) => breathFrame(hero, t + breathOffset(i))], ['in a window', (t, i) => breathAt(t, i)]]) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) {
      let same = 0;
      for (let k = 0; k < beats; k++) if (at(k * BREATH.beatMs, i) === at(k * BREATH.beatMs, j)) same++;
      if (same > beats * 0.75) bad.push('CB-2 heroes ' + j + ' and ' + i + ' breathe in step ' + how + ': ' + same + ' beats of ' + beats);
    }
  }

  const { WALK_CYCLE_TILES, WALK_TILES_PER_S } = await u('src/world/steer-local.js');
  const steps = (WALK_TILES_PER_S / WALK_CYCLE_TILES) * STEPS_A_CYCLE;
  if (!(steps >= 2 && steps <= 3.5)) bad.push('CB-3 a hero in town takes ' + steps.toFixed(1) + ' steps a second');

  for (const f of FIGURES) if ((readFileSync(join(base, f), 'utf8').match(/\bbreathAt\(/g) || []).length < 1) bad.push('CB-4 ' + f + ' steps a standing figure without render/motion.js');
  return bad;
}

/** CB-5 reads the drawings, which no mutant of src touches: planted by hand below. */
function drawn(spoil) {
  const bad = [];
  for (const { set, id, file, sc } of spoil ? people().slice(0, 1) : people()) {
    const sheet = decodePNG(readFileSync(file));
    if (spoil) spoil(sheet);
    const n = calmSheet(sheet, sc);
    if (n) bad.push('CB-5 ' + set + '/' + id + ': ' + n + ' idle drawing(s) are not the still moved. Run node tools/world-art/calm-breath.mjs');
  }
  return bad;
}

const MUTANTS = [
  ['CB-1 everyone pants again', 'src/data/world/motion.js', "held: '000000001122222233'", "held: '0123'"],
  ['CB-1 a brute pants as a rat does', 'src/render/motion.js', '? 2 : 1)', '? 2 : 2)'],
  ['CB-1 a flier beats its wings at a breath\'s pace', 'src/render/motion.js', ' && !s.hover', ''],
  ['CB-1 a building breathes', 'src/render/motion.js', ' && !BREATH.never.includes(s.class)', ''],
  ['CB-2 a party breathes in step', 'src/render/motion.js', 'const SEAT_BEATS = 7;', 'const SEAT_BEATS = 0;'],
  ['CB-3 the town walk is a jog again', 'src/world/steer-local.js', 'WALK_CYCLE_TILES = 2;', 'WALK_CYCLE_TILES = 1;'],
  ['CB-4 the wardrobe mirror pants', 'src/shell/windows/shop-iron/wardrobe.js', 'breathAt(now.frame * 200)', 'now.frame'],
];
const mutate = process.argv.includes('--mutate');
const green = 'nobody bounces: slow breaths, out of step, a walking pace, and every person\'s idle is their own still';
let code = 0;
if (mutate) {
  /* one pixel of the second drawing changed, as a redrawn face would */
  const caught = drawn((sheet) => { sheet.data[(20 * sheet.width + 64 + 32) * 4] ^= 255; }).length > 0, clean = drawn(() => {}).length === 0;
  console.log(clean && caught ? '  caught   CB-5 a redrawn face' : '  ✗ ESCAPED CB-5 a redrawn face');
  if (!clean || !caught) code = 1;
}
const run = async (base) => (await pure(base)).concat(mutate ? [] : drawn(null));
process.exit((await runPureGuard({ guard: 'tests/calm-breath.mjs', green, pure: run, mutants: MUTANTS, mutate })) || code);
