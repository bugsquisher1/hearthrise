#!/usr/bin/env node
// ci-step: db-replay-8 | Early pace - a new player meets Level 5 in the first quarter hour, on the scale (LEVEL_PACE.early)
// ci-run: node tests/early-pace.mjs
// ci-run: node tools/mutant-gate.mjs node tests/early-pace.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/early-pace.mjs — A NEW PLAYER MEETS LEVEL 5 IN THE FIRST QUARTER HOUR, PLAYED ON THE REAL ENGINE.
//
// The redesign's first hour (docs/design/redesign/02 package 8; src/data/core-model.js LEVEL_PACE.early): one hero, the Mill Cellar,
// the company arriving at Level 5, and Level 5 inside early.hours hunted hours. The hero is the new player (LEVEL_PACE.newPlayer: its
// party, the start kit and the start bar, policy new) playing the Danger scale as the server does: the default stance
// (src/data/danger.js DEFAULT_RISK), a hunt opening at step 0 on a ground it never held (tools/balance-sim/life.mjs `risk`).
// The dial that owns it is core-model.js LEVEL_HOURS.firstS (the first Levels' doubling ramp, lane/early-pace 2026-11-29).
//
//   EP-1  the new player reaches early.level inside early.hours [lo, hi] (early.aim printed)
//
//   node tests/early-pace.mjs           the guard (one life, about 10 s)
//   node tests/early-pace.mjs --mutate  each planted drift must turn EP-1 red (one life each)
//
// mutant-anchors: none — every mutant plants a Level reading in memory, never a file (a monster plant does not reach the scale:
// its grounds play the monster formula, so a row's HP is not what a Cellar kill reads)
//
// A red EP-1: the first Levels moved. Too slow or too quick, the dial is LEVEL_HOURS.firstS (then node tools/gen-danger.mjs,
// gen-skill-curve.mjs, gen-level-costs.mjs and gen-ref-hero.mjs); a content change on the Cellar is judged here first.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import * as XP from '../src/core/xp.js';
import { LEVEL_PACE } from '../src/data/core-model.js';
import { DEFAULT_RISK } from '../src/data/danger.js';
import { playLife } from '../tools/balance-sim/life.mjs';

const E = LEVEL_PACE.early, NP = LEVEL_PACE.newPlayer;

/** Level reads on a planted total-XP function (the engine keeps the game's curve). */
const curveOf = (xpFor) => ({ charXpForLevel: xpFor, charLevelFromXp: (x) => { let L = 1; while (L < 5000 && xpFor(L + 1) <= x) L++; return L; } });
const real = (L) => XP.charXpForLevel(L);
/* XP to the judged Level scaled by f, every later total moved by the same amount (the curve past it unchanged) */
const scaledTo = (f) => (L) => (L <= E.level ? Math.round(real(L) * f) : real(L) + Math.round(real(E.level) * (f - 1)));

const lifeOf = (xp = null) => playLife({ party: [...NP.party], policy: NP.policy, to: E.level, maxHours: 3 * E.hours[1], risk: DEFAULT_RISK, xp });
const at = (life) => (life.miles['0:' + E.level] ? life.miles['0:' + E.level].h : null);

/** EP-1's verdict for one life, or null when green. */
export function judge(life) {
  const t = at(life);
  return t !== null && t >= E.hours[0] && t <= E.hours[1] ? null
    : `EP-1: Level ${E.level} at ${t === null ? 'never (inside ' + 3 * E.hours[1] + ' h)' : t + ' h'}, held to ${E.hours.join('-')} h`;
}

const MUTANTS = [
  ['Levels 1-4 half again as dear (the ramp at firstS 45, not 30)', { xpFor: scaledTo(1.5) }],
  ['Levels 1-4 twice as dear (the first Levels\' ramp gone, as on the formula alone)', { xpFor: scaledTo(2) }],
  ['Levels 1-4 at a third of their XP (the first quarter hour rushed)', { xpFor: scaledTo(1 / 3) }],
];

async function main() {
  if (!E || !Number.isInteger(E.level) || !Array.isArray(E.hours) || !NP || !Array.isArray(NP.party)) {
    console.error('early-pace: HARNESS — src/data/core-model.js LEVEL_PACE.early or newPlayer is missing or malformed');
    process.exit(2);
  }
  const life = await lifeOf();
  const red = judge(life);
  if (process.argv.includes('--mutate')) {
    if (red) { console.error('early-pace --mutate: the shipped game is already red: ' + red); process.exit(1); }
    let miss = 0;
    for (const [what, plant] of MUTANTS) {
      const v = judge(await lifeOf(curveOf(plant.xpFor)));
      console.log(`  ${v ? 'ok  ' : 'MISS'} ${what}${v ? ' (' + v + ')' : ''}`);
      if (!v) miss++;
    }
    const again = judge(await lifeOf());
    if (again) { console.error('early-pace --mutate: the shipped game reads red after the mutants: ' + again); miss++; }
    console.log(miss ? `early-pace --mutate: ${miss} drift(s) not caught` : `early-pace --mutate: all ${MUTANTS.length} drifts caught`);
    process.exit(miss ? 1 : 0);
  }
  const marks = [];
  for (let L = 2; L <= E.level; L++) if (life.miles['0:' + L]) marks.push(`L${L} ${life.miles['0:' + L].h} h`);
  console.log('  ' + marks.join('  ') + `  (aim ${E.aim} h)`);
  if (red) { console.error('✗ ' + red); process.exit(1); }
  console.log(`early-pace: green (${NP.party.join('+')} on the start kit, ${DEFAULT_RISK}: Level ${E.level} at ${at(life)} h, held to ${E.hours.join('-')} h)`);
  process.exit(0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error('early-pace: HARNESS — ' + (e && e.stack ? e.stack : e)); process.exit(2); });
