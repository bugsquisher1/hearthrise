#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/start-kit-pace.mjs — THE NEW PLAYER'S FIRST FIFTEEN LEVELS, PLAYED ON THE REAL ENGINE.
//
// Tyler ruled balance call 27-2 "recommended" (2026-11-20; docs/design/balance-program/27-retention.md, 30-plan.md row L05 and
// guard line G6): hold "Level 10 in 6 hours" on the hero a new player really is, with no event, and re-cut Levels 7 to 9 so none
// takes over 2 hours; Levels 10 to 20 take the XP back (the designer's route, 2026-11-20: 10-15 alone could not hold 6 hours). Both light real players quit at Levels 7 to 9. The hero and its bounds are
// data, src/data/core-model.js LEVEL_PACE.newPlayer: the sword and shield on the start kit and the start bar, Normal, the Mill Cellar
// until its hunt ends at Level 5, then the ground its end card names (the Thicket) KEPT with Hunt again, every supply bought
// (tools/balance-sim/life.mjs playLife, policy new). CALIBRATED (2026-11-20, the plan audit's B2): the retention dive's blind play
// stayed in the Thicket with Wickstead open and earned 17,200 Level XP an hour on the analyzer's no-bonus line, about 19,800 with the
// solo bonus every lone hero gets (27-retention.md:31; src/data/party-class-xp.js SOLO_XP_PM 1150); this hero earns 19,300 and 20,100 an hour at Levels 8 and 9 there and takes
// 3.53 and 4.16 h for them on v0.2.142's curve against the dive's 3.4 and 4.2 with the bonus (within 4%), Level 10 at 10.6 h against
// its "about 11". The idle hero that walks to Wickstead at Level 8 read Level 10 at 8.6 h. The real P3's Level 9 at 12 h was played
// when the Cellar still held a hero 6 hours (10-real-players.md §7; THIN, one person) and is not this game. Same commit, same dice.
//
//   SK-1  the hero reaches newPlayer.level inside newPlayer.hours [lo, hi] hunted hours (newPlayer.aim, the ruling, printed)
//   SK-2  every step L -> L+1 inside a newPlayer.steps band takes at most that band's h hours (a band's aim printed)
//         THREE LIVES (2026-12-22, the Sewer first): a party that loses to the Rat King early hunts shallow for an hour and reads one step a third
//         longer (about one life in eight), so a step is the middle of LIFE_SEEDS' three; SK-1 and SK-3 hold every life, the unlucky one too.
//   SK-3  the life reaches the top of the last band (every judged step is played) inside the hours the bounds allow
//
//   node tests/start-kit-pace.mjs           the guard (three lives, about a minute)
//   node tests/start-kit-pace.mjs --mutate  each planted drift must turn its own line red (one life each)
//
// mutant-anchors: none — every mutant plants a curve or a monster scale in memory, never a file
//
// A red SK-1 or SK-2 is a curve or content change that moved the first hours: re-cut src/data/core-model.js LEVEL_CURVE (steps
// 7-20, the total to Level 21 held) and re-measure the careers (tests/level-curve.mjs C1).
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import * as XP from '../src/core/xp.js';
import { LEVEL_PACE } from '../src/data/core-model.js';
import { RECRUITS } from '../src/data/recruits.js';
import { playLife } from '../tools/balance-sim/life.mjs';
import { scaleMonsters } from '../tools/balance-sim/calibrate.mjs';

const NP = LEVEL_PACE.newPlayer;

/** Level reads for any total-XP function (rising in L): the planted curves' twin of xp.js charLevelFromXp. */
function curveOf(xpFor) {
  return {
    charXpForLevel: xpFor,
    charLevelFromXp: (x) => { let L = 1; while (L < 5000 && xpFor(L + 1) <= x) L++; return L; },
  };
}
/** The top Level the bands judge (the last step's next Level) and the hours a life on the bounds may take to reach it. */
const topOf = (np) => Math.max(...np.steps.map((b) => b.to)) + 1;
const budgetOf = (np) => np.hours[1] + np.steps.reduce((s, b) => s + Math.max(0, b.to - Math.max(b.from, np.level) + 1) * b.h, 0);

export const LIFE_SEEDS = Object.freeze([7000, 8000, 9000]);
const dated = (life) => (L) => (L === 1 ? 0 : life.miles['0:' + L] ? life.miles['0:' + L].h : null);
/** The hours a step L -> L+1 takes, the middle of the lives that played it, or null. */
const stepOf = (lives, L) => {
  const took = lives.map((life) => [dated(life)(L), dated(life)(L + 1)]).filter(([a, z]) => a !== null && z !== null).map(([a, z]) => z - a).sort((x, y) => x - y);
  return took.length ? took[took.length >> 1] : null;
};

/** Every failed line for the played lives (`miles` as playLife returns them). */
export function judge(lives, np = NP) {
  const out = lives.flatMap((life) => judgeLife(life, np));
  for (const b of np.steps) for (let L = b.from; L <= b.to; L++) {
    const h = stepOf(lives, L);
    if (h !== null && h > b.h) out.push(`SK-2: Level ${L} -> ${L + 1} takes ${h.toFixed(2)} h, at most ${b.h} h`); /* SK-3 names a life that stopped short */
  }
  return out;
}
function judgeLife(life, np) {
  const out = [], at = dated(life), top = topOf(np);
  if (at(top) === null) out.push(`SK-3: the hero stopped at Level ${life.reached[0]} after ${life.hours.toFixed(1)} h, short of Level ${top} (budget ${budgetOf(np)} h)`);
  const t = at(np.level);
  if (t === null || !(t >= np.hours[0] && t <= np.hours[1])) out.push(`SK-1: Level ${np.level} at ${t === null ? 'never' : t + ' h'}, held to ${np.hours.join('-')} h`);
  return out;
}

/** One life of the start-kit hero, on the game's curve or a planted one. */
const lifeOf = (np, xp = null, seedBase = LIFE_SEEDS[0]) => playLife({ seedBase, party: [...np.party], policy: np.policy, to: topOf(np), maxHours: budgetOf(np), xp,
  ...(np.recruits ? { recruits: RECRUITS } : {}), ...(np.risk ? { risk: np.risk } : {}) });

const real = (L) => XP.charXpForLevel(L);
/* v0.2.142's curve to Level 16 (steps 7-9 at 25,072 / 68,087 / 83,477 XP, then 83,478 + 657 m^2), the same total from 16 on */
const V142 = [0, 0, 210, 619, 1417, 2977, 9418, 21731, 46803, 114890, 198367, 281845, 365980, 452086, 541477, 635467, 735370];
/* A slow Level SIZED AT THE SHIPPED PACE: the XP that makes step L -> L+1 take k times its band's cap at the rate the shipped life earned on it.
   A fixed XP plant goes blind as the pace quickens (set v0.3.38: the four's default fight settings earn about 45,000 Level XP an hour at Level 12,
   so "45,000 more" read 2.59 of 3 h and missed); a plant in hours keeps its teeth on any pace. */
const capOf = (L, np = NP) => (np.steps.find((b) => L >= b.from && L <= b.to) || {}).h;
function slowStep(life, L, k) {
  const a = life.miles['0:' + L], z = life.miles['0:' + (L + 1)];
  if (!a || !z || !(z.h > a.h) || !capOf(L)) throw new Error(`the shipped life never played Level ${L} -> ${L + 1} inside a band`);
  const rate = (real(L + 1) - real(L)) / (z.h - a.h);
  return Math.max(0, Math.round(rate * (k * capOf(L) - (z.h - a.h))));
}
/* Planted drifts: [line, what, { xpFor } | { from: (shipped life) => xpFor } | { monsters }]. Each must turn its own line red. */
const MUTANTS = [
  ['SK-1', 'the v0.2.142 curve back, the game before this re-cut (Level 10 at 10.6 h, Levels 8 and 9 at 3.5 and 4.2 h)', { xpFor: (L) => (L <= 16 ? V142[L] : real(L)) }],
  /* RETIRED 2026-12-12 (Tyler, decision card): 'monsters with half again their HP'. Every open ground is on the Danger scale (monsters: 'formula'), whose
     fights build monsters from the step, so a monster row's hp, atk, def or xp at 1.5-3x leaves Level 10 at exactly 2.29 h: it plants nothing the game reads. */
  ['SK-1', 'Levels 2-10 at half price (the first ten Levels rushed)', { xpFor: (L) => (L <= 10 ? Math.round(real(L) / 2) : real(L) - Math.round(real(10) / 2)) }],
  /* XP moved from Level 9 to Level 8 (a re-cut that holds Level 10): Level 9 pays all it holds but one XP, and only the rest moves Level 10 */
  ['SK-2', 'Level 8 -> 9 at 1.5x its band\'s cap at the shipped pace, paid out of Level 9 (a slow Level under 10, Level 10 moved as little as Level 9 allows)',
    { from: (life) => { const e = slowStep(life, 8, 1.5), m = Math.min(e, real(10) - real(9) - 1); return (L) => real(L) + (L === 9 ? e : L > 9 ? e - m : 0); } }],
  ['SK-2', 'Level 12 -> 13 at 1.5x its band\'s cap at the shipped pace (a 4.5-hour Level where 10-15 take XP back)',
    { from: (life) => { const e = slowStep(life, 12, 1.5); return (L) => real(L) + (L > 12 ? e : 0); } }],
  /* sized at the shipped pace too: at v0.3.44's pace a step ten times dearer was climbed inside the budget (run 51590994229) */
  ['SK-3', 'a wall at Level 15 (its step longer than every hour the bounds allow: the life never reaches 16)',
    { from: (life) => { const e = slowStep(life, 15, 1.5 * budgetOf(NP) / capOf(15)); return (L) => real(L) + (L > 15 ? e : 0); } }],
];

function table(lives, np = NP) {
  const cap = (L) => (np.steps.find((b) => L >= b.from && L <= b.to) || {}).h;
  const rows = [];
  for (let L = 1; L < topOf(np); L++) {
    const h = stepOf(lives, L);
    rows.push(`L${L}->${L + 1} ${h === null ? '-' : h.toFixed(2)}${cap(L) ? '/' + cap(L) : ''}`);
  }
  return rows.join('  ');
}

async function main() {
  if (!NP || !Array.isArray(NP.steps) || !NP.steps.length || !Array.isArray(NP.hours)) {
    console.error('start-kit-pace: HARNESS — src/data/core-model.js LEVEL_PACE.newPlayer is missing or malformed');
    process.exit(2);
  }
  const lives = [];
  for (const seed of LIFE_SEEDS) lives.push(await lifeOf(NP, null, seed));
  const out = judge(lives);
  if (process.argv.includes('--mutate')) {
    if (out.length) { console.error('start-kit-pace --mutate: the shipped game is already red:\n  ' + out.join('\n  ')); process.exit(1); }
    let miss = 0;
    for (const [line, what, plant] of MUTANTS) {
      let undo = null, red = [];
      try {
        if (plant.monsters) undo = await scaleMonsters(plant.monsters);
        const xpFor = plant.from ? plant.from(lives[1]) : plant.xpFor;
        red = judge([await lifeOf(NP, xpFor ? curveOf(xpFor) : null, LIFE_SEEDS[1])]).filter((s) => s.startsWith(line));
      } finally { if (undo) undo(); }
      console.log(`  ${red.length ? 'ok  ' : 'MISS'} ${line} ${what}${red.length ? ' (' + red[0] + ')' : ''}`);
      if (!red.length) miss++;
    }
    /* the monster plant is undone: the shipped game must read green again in the same process */
    const again = judge([await lifeOf(NP, null, LIFE_SEEDS[1])]);
    if (again.length) { console.error('start-kit-pace --mutate: a plant leaked, the shipped game reads red after the mutants: ' + again[0]); miss++; }
    console.log(miss ? `start-kit-pace --mutate: ${miss} drift(s) not caught` : `start-kit-pace --mutate: all ${MUTANTS.length} drifts caught`);
    process.exit(miss ? 1 : 0);
  }
  for (const x of out) console.error('✗ ' + x);
  console.log('  ' + table(lives));
  /* the ruling's aims, printed beside the red lines (never red themselves: balance plan G6's target and red are two numbers) */
  const byLevel = (L) => lives.map((life) => dated(life)(L)).join(', '), aims = [];
  if (Number.isFinite(NP.aim) && lives.some((life) => dated(life)(NP.level) > NP.aim)) aims.push(`Level ${NP.level} at ${byLevel(NP.level)} h (aim ${NP.aim})`);
  for (const b of NP.steps) if (Number.isFinite(b.aim)) for (let L = b.from; L <= b.to; L++) {
    if (stepOf(lives, L) > b.aim) aims.push(`Level ${L} -> ${L + 1} ${stepOf(lives, L).toFixed(2)} h (aim ${b.aim})`);
  }
  if (aims.length) console.log('  over the ruling\'s aim, inside the red line: ' + aims.join(', '));
  console.log(out.length ? `start-kit-pace: ${out.length} line(s) red`
    : `start-kit-pace: green (${NP.party.join('+')} on the start kit, ${NP.policy}: Level ${NP.level} at ${byLevel(NP.level)} h, held to ${NP.hours.join('-')} h; Level ${topOf(NP)} at ${byLevel(topOf(NP))} h)`);
  process.exit(out.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error('start-kit-pace: HARNESS — ' + (e && e.stack ? e.stack : e)); process.exit(2); });
