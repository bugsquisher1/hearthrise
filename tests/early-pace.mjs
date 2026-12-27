#!/usr/bin/env node
// ci-step: in-page-9 | Early pace - a new player meets Level 5 inside early.hours and climbs to Level 10 with no wall, on the scale (LEVEL_PACE.early)
// ci-run: node tests/early-pace.mjs
// ci-run: node tools/mutant-gate.mjs node tests/early-pace.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/early-pace.mjs — A NEW PLAYER MEETS LEVEL 5 INSIDE ITS BAND, AND THE CLIMB TO LEVEL 10 HAS NO WALL, PLAYED ON THE REAL ENGINE.
//
// The redesign's first hour (docs/design/redesign/02 package 8; src/data/core-model.js LEVEL_PACE.early): the first party, the Mill Cellar,
// the company arriving at Level 5, and Level 5 inside early.hours hunted hours. The hero is the new player (LEVEL_PACE.newPlayer: its
// party, the start kit and the start bar, policy new) playing the Danger scale as the server does: the default stance
// (src/data/danger.js DEFAULT_RISK), a hunt opening at step 0 on a ground it never held and going on at the step it held
// (tools/balance-sim/life.mjs `risk`). The dials that own it are core-model.js LEVEL_HOURS.firstS (the first Levels' doubling ramp) and
// LEVEL_HOURS.pauseAt (the Level the doubling pauses at), lane/early-pace 2026-11-29.
//
//   EP-0  the doubling pauses at the Level the company arrives at: LEVEL_HOURS.pauseAt is early.level and the Mill Cellar's end
//         (hunt-grounds.js endsAtLevel), the first Level played on the Sewer
//   EP-1  the new player reaches early.level inside early.hours [lo, hi] (early.aim printed)
//   EP-2  THE HAND-OFF (the same life, on to newPlayer.level): from Level 1, no Level takes less time than the one before (a: level-curve
//         C8d's least, played); from two Levels past the company's on, none takes more than LEVEL_PACE.smooth.ratio times the one before (b: its most,
//         played); and the company's Level and the next, the first on the Sewer, at most HANDOFF_MAX_H hours (c)
//   EP-4  THE START GROUND OPENS AT STEP 0: a scale ground at entryLevel 1 opens a never-held hero at step 0 (danger.js openStepOf), whatever
//         its band's floor (the designer, lane/regen-throw 2026-12-08: the Cellar's floor 75 read the first kill 1.3x long and EP-2c 2.64x)
//   EP-3  THE FIRST KILL: a fresh lone hero's first Cellar kill lands inside FIRST_KILL_S on the real settle (DANGER_GROUNDS.mill_cellar hpPm)
//   EP-6  A BAND RE-CUT LEAVES THE HAND-OFF: the Cellar's refStep moved REF_MOVE either way leaves EP-2c to the bit, played on a planted copy
//         of the tree (the life reads src/data/danger.js from disk); the start ground pays from its opening step (danger.js payRefOf)
//
//   node tests/early-pace.mjs           the guard (four lives to Level 10 and three to Level 6, about 40 s)
//   node tests/early-pace.mjs --mutate  each planted drift must turn its own line red (four lives each)
//
// mutant-anchors: src/core/hunt/danger.js, src/core/hunt/monster-formula.js
// (EP-6's mutant plants the engine's gap on a temp copy of the tree; the rest plant a
// Level reading or a lever in memory (a monster plant does not reach the scale: its grounds play the monster formula)
//
// A red EP-1 or EP-2: the first Levels moved. The dials are LEVEL_HOURS.firstS and pauseAt (then node tools/gen-danger.mjs,
// gen-skill-curve.mjs, gen-level-costs.mjs and gen-ref-hero.mjs); a content change on the Cellar or the Sewer is judged here first.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import * as XP from '../src/core/xp.js';
import { LEVEL_PACE, LEVEL_HOURS } from '../src/data/core-model.js';
import { DEFAULT_RISK, DANGER_GROUNDS, openStepOf } from '../src/data/danger.js';
import { HUNT_GROUNDS } from '../src/data/hunt-grounds.js';
import { playLife, LIFE_TREES } from '../tools/balance-sim/life.mjs';
import { RECRUITS } from '../src/data/recruits.js';

const E = LEVEL_PACE.early, NP = LEVEL_PACE.newPlayer, SMOOTH = LEVEL_PACE.smooth;
/* EP-2c's most, in HOURS (lane/cellar-pace 2026-12-19). It was 2.5x the last Cellar Level's time; Tyler's ruling shortens the Cellar on purpose
   ("3-5 minutes ish"), so that ratio grows while the first Level outside takes what it always took (0.15 to 0.17 h, the same before and after).
   Held on its own time it is tighter than the ratio was (2.5 x 0.09 h = 0.225 h). Doubling the Level's XP reads 0.33 h. */
export const HANDOFF_MAX_H = 0.2;

/** Level reads on a planted total-XP function (the engine keeps the game's curve). */
const curveOf = (xpFor) => ({ charXpForLevel: xpFor, charLevelFromXp: (x) => { let L = 1; while (L < 5000 && xpFor(L + 1) <= x) L++; return L; } });
const real = (L) => XP.charXpForLevel(L);
/* XP to the judged Level scaled by f, every later total moved by the same amount (the curve past it unchanged) */
const scaledTo = (f) => (L) => (L <= E.level ? Math.round(real(L) * f) : real(L) + Math.round(real(E.level) * (f - 1)));
/* the one step from Level s to s + 1 scaled by f, every later total moved by the same amount */
const stepScaled = (s, f) => (L) => (L <= s ? real(L) : real(L) + Math.round((real(s + 1) - real(s)) * (f - 1)));

const TO = NP.level, MAX_H = 2 * NP.hours[1];
/* the company as the new player has it (LEVEL_PACE.newPlayer, one kind of hunt 2026-12-12): its first hero alone to the recruits' Level, then the four */
const lifeOf = (xp = null, root = undefined, to = TO, seedBase = LIFE_SEEDS[0], fine = false) => playLife({ seedBase, fine, party: [...NP.party], policy: NP.policy, to, maxHours: MAX_H, risk: DEFAULT_RISK, xp, root,
  ...(NP.recruits ? { recruits: RECRUITS } : {}) });
/* THE LIFE IS THE MEDIAN OF THREE (2026-12-22): one life is one roll of the dice. Over eight lives on the early Levels (Sewer 5 to 9) Level 8 -> 9 took
   1.57 to 1.75 times Level 7 -> 8's in seven and 2.09 in one, seed 7000, where the party fell back five hunts running; on the ground before them the
   eight read 1.73 to 1.95. The question is whether the climb has a wall, so each Level is dated by the middle life, and the bounds stand.
   EP-2a ASKS THE FINE LIFE (life.mjs `fine`, three-minute chunks): on quarter hours the first hero waits alone in the ended Cellar until the chunk is over, all of
   it dated Level 5, so Level 5 -> 6 read 0.17 h and 6 -> 7 0.16 h where the fine life reads 0.09 and 0.18, on every seed. */
export const LIFE_SEEDS = Object.freeze([7000, 8000, 9000]);
export function middleLife(lives) {
  const mid = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], miles = {};
  for (const k of Object.keys(lives[0].miles)) if (lives.every((l) => l.miles[k])) miles[k] = { ...lives[0].miles[k], h: mid(lives.map((l) => l.miles[k].h)), exactH: mid(lives.map((l) => l.miles[k].exactH)) };
  return { ...lives[0], hours: mid(lives.map((l) => l.hours)), miles };
}
const climbOf = async (xp = null) => { const lives = []; for (const seed of LIFE_SEEDS) lives.push(await lifeOf(xp, undefined, TO, seed)); 
  const fine = await lifeOf(xp, undefined, TO, LIFE_SEEDS[0], true), early = [at(fine, E.level)];
  for (const seed of LIFE_SEEDS.slice(1)) early.push(at(await lifeOf(xp, undefined, E.level, seed, true), E.level));
  return { ...middleLife(lives), fine, early: early.includes(null) ? null : early.sort((a, b) => a - b)[1] };   // early: Level 5, the middle of three fine lives
};
const at = (life, L) => (L === 1 ? 0 : life.miles['0:' + L] ? life.miles['0:' + L].exactH : null);

/** EP-0's verdicts for the levers `k`, the early target `e` and the Cellar's end `end`. Pure. */
export function judgeLevers(k = LEVEL_HOURS, e = E, end = HUNT_GROUNDS.mill_cellar && HUNT_GROUNDS.mill_cellar.endsAtLevel) {
  return k.pauseAt === e.level && k.pauseAt === end ? []
    : [`EP-0: the doubling pauses at Level ${k.pauseAt} (LEVEL_HOURS.pauseAt), the company arrives at Level ${e.level} (LEVEL_PACE.early) and the Cellar ends at ${end}`];
}

/** EP-4's verdicts for the Danger grounds `g`. Pure. */
export function judgeStart(g = DANGER_GROUNDS) {
  return Object.entries(g).filter(([, r]) => r.entryLevel === 1 && openStepOf(r) !== 0)
    .map(([id, r]) => `EP-4: ${id} (entryLevel 1) opens a new hero at step ${openStepOf(r)}, want 0 (openStep)`)
    /* EP-5 THE HAND-OFF'S OWN DIAL: openStep, not the band, places the first hunt, so a floor re-cut cannot move EP-2c. MEASURED 2026-12-08
       (each plant played to Level 10): floor 55 / 75 / 95 all 2.12x, hpPm 300 2.00x, hpPm 550 moves EP-1 (Level 5's hours). refStep 100
       read 2.47x through the XP pay's gap until the start ground paid from its opening step (EP-6). Re-read 2026-12-08 on that pay: the
       whole band moved -25, topStep and coinPm all 2.12x; refKillsHead (the kill's share of the hours table) still reaches it, 200 2.15x,
       300 1.74x with Level 5 at 0.37 h */
    .concat([0, 55, 95, 200].flatMap((f) => Object.entries(g).filter(([, r]) => r.entryLevel === 1 && openStepOf({ ...r, floorStep: f }) !== openStepOf(r))
      .map(([id]) => `EP-5: ${id} opens where its floor is (${f}), so a band re-cut moves the hand-off`)));
}

/** Every red line for one life (EP-1, EP-2). Pure. */
export function judge(life) {
  const fine = life.fine || life;
  /* EP-1 ASKS THE FINE LIVES TOO, the middle of three (2026-12-26): the first hero's walk through the Cellar ends with its spiders at about three minutes, and on a quarter hour's chunk Level 5
     is dated as if those kills were spread over the whole quarter: 0.0463 h on every seed and at every hpPm, where the fine life reads 0.0558 and 0.0594 (0.062 to 0.066 at 470) */
  const out = [], t = life.early === undefined ? at(fine, E.level) : life.early;
  if (!(t !== null && t >= E.hours[0] && t <= E.hours[1])) out.push(`EP-1: Level ${E.level} at ${t === null ? 'never (inside ' + MAX_H + ' h)' : t + ' h'}, held to ${E.hours.join('-')} h`);
  if (at(life, TO) === null) { out.push(`EP-2: the life stopped at Level ${life.reached[0]} after ${life.hours.toFixed(1)} h, short of Level ${TO}`); return out; }
  const step = (L) => at(life, L + 1) - at(life, L);
  for (let L = 2; L < TO; L++) {
    const a = step(L - 1), b = step(L), k = b / a, fa = at(fine, L) - at(fine, L - 1), fb = at(fine, L + 1) - at(fine, L), what = `Level ${L} -> ${L + 1} takes ${b.toFixed(2)} h, ${k.toFixed(2)}x Level ${L - 1} -> ${L}'s ${a.toFixed(2)} h`;
    if (!(fb >= fa)) out.push(`EP-2a: Level ${L} -> ${L + 1} takes ${fb.toFixed(3)} h on the fine life, Level ${L - 1} -> ${L} ${fa.toFixed(3)} h (none less than the one before)`);
    if (L === E.level && !(b <= HANDOFF_MAX_H)) out.push(`EP-2c: ${what} (the company's Level at most ${HANDOFF_MAX_H} h)`);
    /* the Cellar's last room pays into the company's Level (home at two thirds of Level 5), so the Level after it is held in hours too: no ratio to a part Level */
    if (L === E.level + 1 && !(b <= HANDOFF_MAX_H)) out.push(`EP-2c: ${what} (the Level after the company's at most ${HANDOFF_MAX_H} h)`);
    if (L > E.level + 1 && !(k <= SMOOTH.ratio)) out.push(`EP-2b: ${what} (at most ${SMOOTH.ratio}x)`);
  }
  return out;
}

/* EP-6 A BAND RE-CUT LEAVES THE HAND-OFF (lane/regen-throw 2026-12-08; src/data/danger.js payRefOf, PAY.openGap): the start ground pays XP, coin
   and loot from its opening step, so its band's refStep (tools/new-ground.mjs --write) reaches no Level of the first hour. The life reads
   src/data/danger.js from disk, so each moved life plays a planted copy of the tree (h1.js plant) to the hand-off's far Level. MEASURED with
   the pay on the band's refStep: 95 read 2.57x and 145 1.94x against 2.12x (the EP-6 mutant below) */
/* 25 -> 60 (lane/cellar-pace): the quick Cellar is over before a hero climbs past PAY.floor's gap, so 25 reached nothing with the fix undone. ON THE FINE LIFE
   (2026-12-26): the Cellar of rooms is over in about three minutes, inside a quarter hour's first chunk, so there a moved refStep read the same to the bit with the fix undone too */
export const REF_MOVE = 60;
const START = 'mill_cellar', DATA = 'src/data/danger.js';
const handoffOf = (life) => {
  const a = at(life, E.level - 1), b = at(life, E.level), c = at(life, E.level + 1);
  return a === null || b === null || c === null ? null : (c - b) / (b - a);
};
const ratioText = (k) => (k === null ? 'never' : k.toFixed(3) + 'x');
/** [from, to] for h1.js plant: the start ground's row in `src` (src/data/danger.js) with its refStep moved `d`. Throws unless one row. */
export function refMoved(src, d) {
  const rows = src.split('\n').filter((l) => l.trimStart().startsWith(START + ': ground('));
  if (rows.length !== 1 || !/\brefStep: \d+/.test(rows[0])) throw new Error(`${DATA} has ${rows.length} ${START} rows with a refStep, want 1`);
  return [rows[0], rows[0].replace(/\brefStep: (\d+)/, (m, n) => 'refStep: ' + (Number(n) + d))];
}
/** EP-6's verdicts. `base`: the shipped life (null: played on a copy with `edits`, a mutant's); each move plays a copy with `edits` too. */
async function judgeRefMoves(edits = [], base = null) {
  const { plant } = await import('./hunt-core/fixtures/h1.js');
  const src = readFileSync(new URL('../' + DATA, import.meta.url), 'utf8');
  const play = async (more) => {
    const p = plant([...edits, ...more], LIFE_TREES);
    try { return await lifeOf(null, p.root, E.level + 1, LIFE_SEEDS[0], true); } finally { p.done(); }
  };
  const k0 = handoffOf(base || (await play([]))), out = [], seen = [];
  for (const d of [-REF_MOVE, REF_MOVE]) {
    const k = handoffOf(await play([[DATA, ...refMoved(src, d)]])), by = (d > 0 ? '+' : '') + d;
    seen.push(by + ' ' + ratioText(k));
    if (k0 === null || k === null || Math.abs(k - k0) > 1e-9) {
      out.push(`EP-6: ${START}'s refStep moved ${by} reads the hand-off at ${ratioText(k)}, shipped ${ratioText(k0)} (a band re-cut reaches the first hour: danger.js payRefOf)`);
    }
  }
  console.log(`  the hand-off with the Cellar's refStep moved ${seen.join(' / ')} (shipped ${ratioText(k0)})`);
  return out;
}

/* Planted drifts: [line, what, { xpFor } | { levers } | { edits }]. Each must turn its own line red. */
const MUTANTS = [
  ['EP-0', 'the pause one Level past the company (LEVEL_HOURS.pauseAt 6)', { levers: { ...LEVEL_HOURS, pauseAt: E.level + 1 } }],
  /* (half again until 2026-12-26: Level 5 comes sooner in the one-room Cellar, so half again as dear is 5 minutes, the band's own top) */
  /* (the walk pays 2.4 times Level 5's XP, so a dearer ramp shows once the walk no longer reaches it) */
  ['EP-1', 'Levels 1-4 at 2.6 times their XP (the Cellar sends the party home under Level 5)', { xpFor: scaledTo(2.6) }],
  ['EP-1', 'Levels 1-4 at a third of their XP (the first quarter hour rushed)', { xpFor: scaledTo(1 / 3) }],
  /* (twice until 2026-12-26: the Level takes 0.100 h beside the one-room Cellar, 0.15 to 0.17 before) */
  ['EP-2c', 'the company\'s Level three times as dear (no pause: the doubling through the hand-off)', { xpFor: stepScaled(E.level, 3) }],
  ['EP-2c', 'the Level after the company\'s three times as dear', { xpFor: stepScaled(E.level + 1, 3) }],
  ['EP-2b', 'a wall at Level 7 (its step three times dearer)', { xpFor: stepScaled(7, 3) }],
  ['EP-2a', 'Level 8 at a third of its XP (a Level cheaper than the one before)', { xpFor: stepScaled(8, 1 / 3) }],
];
/* ...and the ones planted into a temp copy of the tree (h1.js plant), in the shape tests/mutant-anchors.mjs reads */
const FILE_MUTANTS = [
  { line: 'EP-6', what: 'the engine pays the start ground from its band\'s refStep (the fix undone)', file: 'src/core/hunt/danger.js',
    from: 'const row = groundRow(ground), ref = row ? payRefOf(row) : 0;', to: 'const row = groundRow(ground), ref = row ? row.refStep : 0;' },
  { line: 'EP-3', what: 'the first rat falls to one blow (the Cellar\'s health at 150, not 380 to 390)', file: 'src/core/hunt/monster-formula.js',
    from: 'g.hpPm > 0 ? g.hpPm : 1000;', to: 'g.hpPm > 0 ? 150 : 1000;' },
];

/** EP-3's verdicts on a copy of the tree with `edits` (a mutant's). */
async function firstKillOn(edits) {
  const { plant } = await import('./hunt-core/fixtures/h1.js'), p = plant(edits, LIFE_TREES);
  try { return await firstKill(p.root); } finally { p.done(); }
}

/* EP-3 THE FIRST KILL (lane/levers-1208; DANGER_GROUNDS.mill_cellar hpPm): a fresh lone hero on the start kit, the Cellar at step 0 on the real
   settle, kills its first rat inside FIRST_KILL_S seconds of Enter on every seed. MEASURED on this fixture's hero (its blow is about two thirds
   of a played hero's, so its times run long): hpPm 1000 read 26.5-32.8 s, 500 14.5-16.8 s, 400 (shipped) 10.8-12.8 s. On local-world (a real
   account, the first hunt) hpPm 1000 read 16.8 and 18.8 s from Enter, 400 reads inside the 6-10 s target. 8 -> 6, 2026-12-26: the redrawn Cellar is one room and
   its first rats stand nearer the stairs: the same two blows land after a shorter walk, at 7.2 to 7.5 s, at hpPm 380 as at 470. What the least guards is a rat that falls to one blow, on
   arrival: 1.5 s at hpPm 150 (the EP-3 mutant) */
export const FIRST_KILL_S = Object.freeze([6, 18]);
async function firstKill(root = fileURLToPath(new URL('..', import.meta.url))) {
  const [{ loadPlay }, { START_EQUIPMENT }] = await Promise.all([import('./hunt-core/fixtures/play-ground.mjs'), import('../src/data/start-kit.js')]);
  const P = await loadPlay(root);
  const T0 = Date.UTC(2026, 9, 18, 12, 0, 0), out = [], seen = [];
  for (const secret of ['-4611686018427387904', '12345', '987654321']) {
    let first = null;
    P.run('mill_cellar', 1, ['melee'], { equipment: START_EQUIPMENT, windowMs: 1000, spanMs: 60000, secret, options: () => ({ risk: DEFAULT_RISK, danger: 0 }),
      onWindow(o) { const k = (o.events || []).find((e) => e && e.type === 'kill'); if (k && first === null) first = (k.atMs - T0) / 1000; } });
    seen.push(first);
    if (!(first !== null && first >= FIRST_KILL_S[0] && first <= FIRST_KILL_S[1])) out.push(`EP-3: a fresh hero's first Cellar kill at ${first === null ? 'never (inside 60 s)' : first + ' s'}, held to ${FIRST_KILL_S.join('-')} s`);
  }
  console.log('  first Cellar kill (fixture hero) ' + seen.join(' / ') + ' s');
  return out;
}

function table(life) {
  const rows = [];
  for (let L = 1; L < TO; L++) { const a = at(life, L), z = at(life, L + 1); rows.push(`L${L}->${L + 1} ${a === null || z === null ? '-' : (z - a).toFixed(2)}`); }
  return rows.join('  ');
}

async function main() {
  if (!E || !Number.isInteger(E.level) || !Array.isArray(E.hours) || !NP || !Array.isArray(NP.party) || !Number.isInteger(NP.level) || !SMOOTH || !(SMOOTH.ratio > 1)) {
    console.error('early-pace: HARNESS — src/data/core-model.js LEVEL_PACE.early, newPlayer or smooth is missing or malformed');
    process.exit(2);
  }
  const life = await climbOf(), first = await lifeOf(null, undefined, E.level + 1, LIFE_SEEDS[0], true);
  const red = [...judgeLevers(), ...judgeStart(), ...judge(life), ...(await firstKill()), ...(await judgeRefMoves([], first))];
  if (process.argv.includes('--mutate')) {
    if (red.length) { console.error('early-pace --mutate: the shipped game is already red:\n  ' + red.join('\n  ')); process.exit(1); }
    let miss = 0;
    const all = [...MUTANTS, ...FILE_MUTANTS.map((m) => [m.line, m.what, { edits: [[m.file, m.from, m.to]] }])];
    for (const [line, what, plant] of all) {
      const v = (plant.levers ? judgeLevers(plant.levers) : plant.edits ? await (line === 'EP-3' ? firstKillOn : judgeRefMoves)(plant.edits)
        : judge(await climbOf(curveOf(plant.xpFor)))).filter((s) => s.startsWith(line + ':'));
      console.log(`  ${v.length ? 'ok  ' : 'MISS'} ${line} ${what}${v.length ? ' (' + v[0] + ')' : ''}`);
      if (!v.length) miss++;
    }
    const again = judge(await climbOf());
    if (again.length) { console.error('early-pace --mutate: the shipped game reads red after the mutants: ' + again[0]); miss++; }
    console.log(miss ? `early-pace --mutate: ${miss} drift(s) not caught` : `early-pace --mutate: all ${all.length} drifts caught`);
    process.exit(miss ? 1 : 0);
  }
  console.log('  ' + table(life) + `  (Level ${E.level} aim ${E.aim} h)`);
  if (red.length) { for (const r of red) console.error('✗ ' + r); process.exit(1); }
  console.log(`early-pace: green (${NP.party.join('+')} on the start kit, ${DEFAULT_RISK}: Level ${E.level} at ${life.early} h, held to ${E.hours.join('-')} h; `
    + `Level ${TO} at ${at(life, TO)} h, no Level cheaper than the one before, none over ${SMOOTH.ratio}x past the company's, its own ${(at(life, E.level + 1) - at(life, E.level)).toFixed(3)} h of at most ${HANDOFF_MAX_H} h)`);
  process.exit(0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error('early-pace: HARNESS — ' + (e && e.stack ? e.stack : e)); process.exit(2); });
