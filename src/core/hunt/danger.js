// ============================================================
// src/core/hunt/danger.js — THE DANGER SCALE: one step, the climb and the fall back, pulls on readiness (lane/v1-climb).
//
// docs/design/redesign/02-architecture.md package 3 and section 11: "The step is read for each pull inside the one settle. Climb and
// fall back are engine states, viewed or not", and "the settle starts a pull only when the party meets the readiness rule". Every
// number is src/data/danger.js's. A hunt plays the scale when its leader's plan names a risk stance (`hero.risk`, frozen on the world
// when it opens, with the step the company held before, `hero.danger`); a hunt with none plays the ground's rows as written (no dial).
//
// HUNT STATE, PERSISTED WITH THE WORLD (so any cut of the settle windows walks the same steps, and a viewed hunt and a closed one
// are the one hunt):
//   risk    the stance ('' = the scale is off: a tier hunt)
//   danger  the step the next pull is made at (0 = the ground as built)
//   climb   how far the next climb goes (1, doubling on each climb up to CLIMB.climbMax, back to 1 on any pull that is not clean)
//   clean   clean pulls in a row since the last climb
//   low     the lowest HP any hero reached in the pull under way, permille of its max (1000 at each pull's start; 0 = a hero died)
//   cool    pulls left before the party may climb again after a fall back
//   lowHero the seat of the hero that reached `low` (null: none yet, or a hero with no seat), and lowBy the kind of the monster whose
//           blow took it there ('' for none): what a fall back names (R2, lane/r2-danger-falls). Persisted with `low` because the blow
//           and the break-off can sit either side of a settle cut, and a hero that died has left the world by the next window.
// The step changes only where a pull ends (pullEnds): the swing's dial (inst.tier), the pull size (world.density) and the next pull's pack
// (pull-cycle.js startPull) follow it. Each pull's end is a `danger` event (step, to, low, why; a fall back or a death also names `hero`, the seat,
// and `monster`). The analyzer tally keeps the deepest step and the last falls (src/core/hunt/report.js).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { DANGER, CLIMB, RISKS, PAY, scaleRowOf, GEAR_STEPS, HOLDER, payRefOf, DANGER_GROUNDS, DEPTHS, DEEP, DEEP_BLOWS, EARLY_BLOWS, SAFE_DEPTH, DEPTH_LIMIT, depthLimitOk, DEFAULT_RISK } from '../../data/danger.js';
import { groundDangerOf } from '../../data/ground-danger.js';
import { MONSTER_FORMULA } from '../../data/monster-roles.js';
import { holderTank } from './targeting.js';
import { WAGE, powSquare } from '../../data/wage.js';
import { levelHoursOf } from '../../data/core-model.js';
import { charXpForLevel } from '../xp.js';
import { temperLevelsOn } from '../temper-steps.js';
import { plusLevelsOn } from '../gear-level.js';
import { makeEvent } from './events.js';
import { isHero, isMonster } from './sides.js';
import { practiceOf } from './practice.js';

/* down (a pack): its monsters killed since it last stood up whole (spawnPack). A broken-off pack is re-pulled as it stands, its dead
   still down until its normal respawn (fitPull): never re-formed whole, so kill, break off, re-kill pays nothing twice (wave 1). */
export const PERSISTED = Object.freeze({
  unit: Object.freeze([]),
  world: Object.freeze([['risk', 'str'], ['danger', 'int'], ['climb', 'int'], ['clean', 'int'], ['low', 'int'], ['cool', 'int'],
    ['lowHero', 'int?'], ['lowBy', 'str']]),
  pack: Object.freeze([['down', 'int']]),
});

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const clampStep = (s) => Math.max(0, Math.min(DANGER.deepMax, Number.isInteger(s) ? s : 0));
/* THE TOP OF THE GROUND (lane/r10-more-grounds; 12-targets.md 3.2): no step past its band's topStep (DANGER_GROUNDS), so the climb stops at
   depth 20 on every stance and a start held from before plays there; a ground with no row is held only by the scale's stepMax. */
const stepOn = (ground, s) => {
  const row = groundRow(ground);
  return Math.min(row && Number.isInteger(row.topStep) ? row.topStep + deepStepsOf(ground, DEPTH_LIMIT.max) : DANGER.stepMax, clampStep(s));
};
/* PAST THE TOP (src/data/danger.js DEEP): the steps a Depth Limit of `limit` adds under `ground`'s own top; none in an event room or off the scale. */
const deepStepsOf = (ground, limit) => (ground && own(DANGER_GROUNDS, ground.id) ? DEEP.stepsPerDepth * Math.max(0, limit - DEPTHS) : 0);
/** THE DEEPEST STEP a hunt on `risk` may stand at: its Depth Limit, held to SAFE_DEPTH on a stance that breaks its pulls off (a hunt opened on Careful or
    Steady before the one Depth rule). `limit`: the hunt's own (hr_hunt_instance_read `depth_limit`); absent or out of range, DEEP.start. The server's twin:
    hr_danger_deepest. */
export function deepestStep(ground, risk, limit) {
  const row = groundRow(ground), top = row && Number.isInteger(row.topStep) ? row.topStep : DANGER.stepMax;
  if (!own(RISKS, risk)) return top;
  const to = depthLimitOk(limit) ? limit : DEEP.start;
  return Math.min(DANGER.deepMax, top + deepStepsOf(ground, RISKS[risk].breakOff === false ? to : Math.min(to, SAFE_DEPTH)));
}
/** THE STANCE A PULL AT `step` IS FOUGHT ON (src/data/danger.js SAFE_DEPTH), of a hunt whose own is `risk`: on a hunting ground one that fights to the end
    breaks off as Steady does down to SAFE_DEPTH. A Risk of a boss or an event room is itself. */
export const stanceAt = (ground, risk, step) => (own(RISKS, risk) && RISKS[risk].breakOff === false && ground && own(DANGER_GROUNDS, ground.id)
  && deepOn(ground, step) <= SAFE_STEPS ? DEFAULT_RISK : risk);
const SAFE_STEPS = DEEP.stepsPerDepth * (SAFE_DEPTH - DEPTHS);
/** ...of the instance `inst`, at the step in force. */
export const stanceOf = (inst) => stanceAt(inst.ground, inst.world.risk, inst.world.danger);

/** True when this world plays the Danger scale (its plan named a stance). The server freezes a stance only on a ground of
    DANGER_GROUNDS (hr_danger_grounds); the engine plays what it was handed. */
export const dangerOn = (world) => !!world && typeof world.risk === 'string' && own(RISKS, world.risk);

/** A plan's stance and starting step from a hero (the party leader's), or null when it names none. */
export function riskOf(hero) {
  if (!hero || typeof hero.risk !== 'string' || !own(RISKS, hero.risk)) return null;
  return { risk: hero.risk, step: clampStep(hero.danger), limit: depthLimitOk(hero.depthLimit) ? hero.depthLimit : DEEP.start };
}

/* THE GROUND AS BUILT: the mean size of its route's pockets (each pocket's `spawns`, the pull a density of 0 makes). Once a ground ROW:
   keyed by the row itself, not its id, so a what-if copy of a ground (play-ground.mjs opts.ground, a test's stage) never reads the
   original's size, nor the original the copy's. */
const BASE = new WeakMap();
function basePull(ground) {
  const k = ground;
  if (BASE.has(k)) return BASE.get(k);
  const route = Array.isArray(ground.route) && ground.route.length ? ground.route : ground.pockets.map((_, i) => i);
  const n = route.reduce((a, p) => a + ground.pockets[p].spawns.length, 0) / route.length;
  BASE.set(k, n);
  return n;
}

/**
 * THE DIAL OF STEP `step` ON `ground` (read through src/core/hunt/dial.js atTier / levelAtTier by every engine reader):
 *   pull   monsters a pull, one entry per party size (the same for every size, as a tier's)
 *   hpPm   each monster's health, permille of its row: the step's ratio over the pull, times the as-built mean over this pull's size
 *   dmgPm  each monster's blow, the same share, and past Depth 25 on a later ground deepBlows more
 *   aimPm, lvPm  1000: its aim and its Level stay the row's, so the step's growth is the ratio exactly, once on health and once on blow
 *   xpPm   1000: a kill's Level XP on the scale is a share of each killer's own Level (levelShareXp, xp-share.js), never its row's
 *   coinPm a kill's coin: PAY.coinPm x the pull's share (coinShareAt) x the depth ratio at COIN_STEP (hunt-rewards.js payKill): a pull of any
 *          size pays one pull's coin, and an HOUR a step deeper the wage's coin ratio more
 *   dropPm a kill's own drop table, permille of each row's chance (drops.js effectiveDropChance, never past one roll a kill): the pull's share
 *          over the reference pull's x the depth ratio at LOOT_STEP (lane/foundations-block, 04 section 7 payStepLoot), so at the reference
 *          step the table plays as written and an HOUR a step deeper drops PAY.payStepLoot more of it, as coin pays payStepCoin more.
 */
export function dangerDial(ground, step, heroes = REF_HEROES) {
  const s = stepOn(ground, step);
  const n0 = basePull(ground);
  const pull = pullAt(n0, s);
  const share = n0 / pull;
  const each = 1000 * powStep(1 + DANGER.powerStep, s) * share;
  /** @type {Record<string, any>} */
  const dial = { id: 'danger', step: s, pull: [pull, pull, pull, pull], hpPm: each, dmgPm: each, aimPm: 1000, lvPm: 1000,
    xpPm: 1000, coinPm: coinShareAt(ground, s, n0) * coinDepthRatio(ground, s) * PAY.coinPm };
  /* a ground with its own coin level (coinLevelOf) pays that over PAY.coinPm; every other ground's dial is untouched to the bit */
  const lvl = coinLevelOf(ground);
  if (lvl !== PAY.coinPm) dial.coinPm = (dial.coinPm * lvl) / PAY.coinPm;
  dial.dropPm = dropPmAt(ground, s, n0);
  const out = formulaPull(ground, s, heroes, dial), harder = deepBlows(ground, s) * earlyBlows(ground, s);
  return harder === 1 ? out : { ...out, dmgPm: out.dmgPm * harder };
}
/* A KILL'S COIN SHARE OF ITS PULL (systems audit, 2026-12-23): a pull of any size pays one pull's coin, so an hour's coin moves with the depth ratio
   alone. On the formula the share is the pull the four FIGHTS over its own at the reference step, as its drops read it; at the reference it is the
   as-built pull's, where every ground's coin level was measured. It read the as-built pull at every step, and that one rounds up at other steps than
   the one fought: past one step a kill lost a quarter to a third of its coin with no more kills to show for it (Pyre Field 128, Mosslight Glade 82).
   Under the floor, the floor's pull (paidOn). A room of one pull (EVENT_GROUNDS onePull) never shares its coin out. */
function coinShareAt(ground, s, n0) {
  const row = groundRow(ground), at = paidOn(ground, s);
  if (!row || row.monsters !== 'formula' || !Number.isInteger(row.refLevel)) return n0 / pullAt(n0, at);
  const ref = refOf(ground), four = formulaBasePull(row, REF_HEROES);
  return (n0 / pullAt(n0, ref)) * (row.onePull ? 1 : pullAt(four, ref) / pullAt(four, at));
}
/* A FORMULA GROUND'S PULL (DANGER_GROUNDS `monsters: 'formula'`, src/core/hunt/monster-formula.js): sized to the party, heroes x
   MONSTER_FORMULA.encounterPerHero at the ground's reference step, growing by pullStep from there, each monster the step's ratio over it.
   Its coin is the four's pull's (coinShareAt), a smaller company's never more (wholePullPay), so the server's ceiling a kill
   (hr_danger_grounds.coin_pm_max, tools/gen-danger.mjs) holds for every size. Its LOOT follows the pull it fights (lane/monster-roles-ford-wings, 2026-11-23): the drop table's
   share is this pull's over its own reference pull's, so an hour's loot is the depth ratio exactly at every pull size, as on a hand ground
   (it read the as-built pull, so an hour's loot jumped wherever the two pulls round apart: Muster Barrows under step 547, Hask's Ford under
   579). Any other ground: the dial as it is. */
function formulaPull(ground, s, heroes, dial) {
  const fg = groundRow(ground);
  if (!fg || fg.monsters !== 'formula' || !Number.isInteger(fg.refLevel)) return dial;
  if (fg.onePull) return { ...dial, whole: 1, pull: [1, 1, 1, 1], hpPm: 1000 * powStep(1 + DANGER.powerStep, s), dmgPm: 1000 * powStep(1 + DANGER.powerStep, s) };
  const nf = formulaBasePull(fg, heroes);
  const pull = pullAt(nf, s);
  const each = 1000 * powStep(1 + DANGER.powerStep, s) * (nf / pull);
  /* (the drop table already reads this pull over its own at the reference, so it owes the reference's whole monster and no other) */
  dial.dropPm = dropPmAt(ground, s, nf) * wholePullPay(ground, refOf(ground), heroes);
  const whole = wholePullPay(ground, s, heroes);
  dial.coinPm *= whole;
  return { ...dial, whole, pull: [pull, pull, pull, pull], hpPm: each, dmgPm: each };
}
/** A SMALL COMPANY'S KILL IS PAID BY ITS SHARE OF THE FOUR'S PULL (S-125, lane/small-company-pay 2026-12-18). A pull is whole monsters sharing
    one health budget a head, and each kill pays in full, so where one, two or three heroes' pull rounds up past their share of the four's (or
    grows on where the four's is held at DANGER.pullMax) the same fight held more kills: a lone hero's third monster paid it 1.5x from step 198.
    Each kill's Level XP (xp-share.js depthSplit), coin, drops, Trait roll and Signature roll (the swing dial's `whole`) pay this:
    heroes x the four's pull / (4 x their own), never over 1, so the four's pay and every server ceiling a kill stand to the bit. 1 at and under the ground's formula step, where every pull is a whole two monsters a
    head or rounds within an eighth of it (so no new hero's first hours move), and off the formula (one pull for every company). */
export function wholePullPay(ground, step, heroes) {
  const g = groundRow(ground);
  if (!g || g.monsters !== 'formula' || g.onePull || !Number.isInteger(g.refLevel) || !Number.isInteger(heroes) || heroes < 1 || heroes >= REF_HEROES) return 1;
  const at = stepOn(ground, step);
  if (at <= formulaStepOf(g)) return 1;
  const own4 = pullAt(formulaBasePull(g, REF_HEROES), at), mine = pullAt(formulaBasePull(g, heroes), at);
  return Math.min(1, (heroes * own4) / (REF_HEROES * mine));
}
/* THE REFERENCE COMPANY'S SIZE (04 section 1: four heroes) */
export const REF_HEROES = 4;
/** THE PULL AT STEP 0 OF A FORMULA GROUND `g` (a DANGER_GROUNDS row) for `heroes` heroes: at the ground's reference step a pull is heroes x
    MONSTER_FORMULA.encounterPerHero, and it grows by DANGER.pullStep a step from there like every pull (04 section 8: "an encounter grows
    with the party", so a lone hero and a four have the same time budget). */
export function formulaBasePull(g, heroes) {
  const n = Math.max(1, Math.min(REF_HEROES, Number.isInteger(heroes) && heroes > 0 ? heroes : REF_HEROES));
  return (n * MONSTER_FORMULA.encounterPerHero) / powStep(1 + DANGER.pullStep, formulaStepOf(g));
}
/** THE STEP A FORMULA GROUND'S REFERENCE MONSTERS STAND AT (lane/monster-roles-ford-wings, 2026-11-23): DANGER_GROUNDS `formulaStep`, else
    its refStep. src/core/hunt/monster-formula.js writes every role at a gap of 0 for the formula's reference company here, and the pull is
    sized from here. refStep is the PAY's reference: where the band rule (tools/new-ground.mjs) finds the MEASURED reference company
    holding. The two are one step until the measured company is not the formula's: on the Catacomb wings the Level 175 company holds 60 to
    80 steps under the formula's anchor, so held at one step every stance there paid under the pay floor (Careful over Steady) */
export const formulaStepOf = (g) => (g && Number.isInteger(g.formulaStep) ? g.formulaStep : g.refStep);
/* the pull's size at step s from an as-built mean n0 (the dial's own rounding and box) */
const pullAt = (n0, s) => Math.max(1, Math.min(DANGER.pullMax, Math.round(n0 * powStep(1 + DANGER.pullStep, s))));
/* THE PAY'S REFERENCE: the row's refStep, where the ground's reference company HOLDS (the band rule, tools/new-ground.mjs), the step its
   kill rate (refKillsHead) and its coin level were measured at, so a kill there pays the hours table exactly. A formula ground whose
   monsters stand elsewhere names that anchor apart (formulaStep, formulaStepOf); the depth reading's middle is refHeld ?? refStep
   (src/core/bands.js refHeldOf). Three readers, two overrides (lane/monster-roles-ford-wings; lane/scale-early-grounds moved Muster, the
   Thicket and the Mill Cellar onto it: read at the anchor, the Thicket's reference four earned 1.36 of the hours table, tests/level-curve.mjs C7).
   A start ground pays from its opening step (payRefOf). */
/* the ground's pay reference step (0 on a ground with no row, which the server never opens on the scale) */
const refOf = (ground) => { const row = groundRow(ground); return row ? stepOn(ground, payRefOf(row)) : 0; };
/* THE COIN RATIO A PULL, SO THE HOUR PAYS THE WAGE'S (lane/ledger-l10, 19-power-ledger L10, V13 "gold follows depth"): a pull a step deeper
   carries (1 + powerStep) more health, so it takes about that much longer to clear and an hour holds that many fewer pulls. Paid at the
   wage's payStepCoin a PULL, coin an HOUR rose only (1 + payStepCoin) / (1 + powerStep), 0.05% a step, and loot (a kill's rows, no depth
   term) fell with the kills: +38 held steps moved gold +59 +- 63 a hero-hour (measured, tools/balance-program/redesign/roads l10). A pull
   pays the step's length back too: an hour a step deeper pays payStepCoin more, across grounds (the wage) and inside one. At the
   reference step it is 1. */
const COIN_STEP = (1 + WAGE.payStepCoin) * (1 + DANGER.powerStep) - 1;
/* UNDER THE REFERENCE, COIN FALLS AS A HELD DEPTH'S PAY (the designer, lane/a29-econ 2026-11-29; 12-targets C-6, C-7; the audit's R-05). One
   coin ratio a step at and over the reference (the wage's), and under it an hour's coin falls PAY.coinBelow a step, never past PAY.coinFloor:
   the one-sided shape of POWER.weightGearBelowPm. MEASURED (held-four.mjs, the mixed four from its held start against each style alone from
   the floor): a lone hero kills as many a head as a four's seat (the Thicket 122 to 124 an hour) and fights no support seat, so at the
   wage's 0.4% a step its coin read 0.85 to 1.10 of the four's head while its Level XP read 0.5. The four's edge is its depth, and gold now
   pays it. Over the reference nothing moves: the reference hour, the wage anchor and the server's coin ceiling a kill are unchanged. */
/** What a kill's coin gains a step past Depth DEEP.coinFrom: half the step (tools/gen-danger.mjs grows the server's ceiling by it past Depth 35). */
export const DEEP_COIN_STEP = COIN_STEP / 2;
const COIN_BELOW = (1 + PAY.coinBelow) * (1 + DANGER.powerStep) - 1;
/** A kill's coin depth ratio at step `step` on `ground`: the wage's ratio at or over the reference, half its growth past Depth DEEP.coinFrom, coinBelow
    under the reference (floored at coinFloor). */
export function coinDepthRatio(ground, step, level = null) {
  const g = Math.trunc(gapOf(ground, step, level));
  if (g < 0) return Math.max(PAY.coinFloor, 1 / powStep(1 + COIN_BELOW, -g));
  const slow = Math.min(g, Math.max(0, deepOn(ground, step) - DEEP.stepsPerDepth * (DEEP.coinFrom - DEPTHS)));
  return powStep(1 + COIN_STEP, g - slow) * powStep(1 + DEEP_COIN_STEP, slow);
}
/** What a hero of `level` is paid of its even share of a kill's coin: its own gap's ratio over the dial's (hunt-rewards.js payKill; levelGap). */
export const coinLevelRatio = (ground, step, level) => coinDepthRatio(ground, step, level) / coinDepthRatio(ground, step);
/* THE LOOT RATIO A PULL (04 section 7 payStepLoot): the same hour-neutral shape as
   COIN_STEP, so an hour a step deeper drops PAY.payStepLoot more of the kill's own table. */
const LOOT_STEP = (1 + PAY.payStepLoot) * (1 + DANGER.powerStep) - 1;
/* A KILL'S DROP TABLE, permille: the pull's share over the reference pull's (`n` the pull's size at step 0, as built or a formula ground's
   sized to its party) x the depth ratio at LOOT_STEP, so an hour's loot is the depth ratio at any pull size */
const dropPmAt = (ground, s, n) => ((1000 * pullAt(n, refOf(ground))) / pullAt(n, paidOn(ground, s))) * depthRatio(ground, s, LOOT_STEP);
/* UNDER THE FLOOR a kill's coin and drops keep the floor's share (12-targets 21): the pull thins down there, the pay floors do not */
const paidOn = (ground, s) => { const row = groundRow(ground); return row ? Math.max(s, row.floorStep) : s; };

/* A RATIO TO A WHOLE STEP by squaring: multiplications only, each exactly rounded on every JS engine, so a browser's live view and the
   edge's settle reach the same last bit (tests/hunt-scene-live.mjs LV-33). One home: src/data/wage.js powSquare. */
export const powStep = powSquare;

/** The steps `step` stands past the ground's top (its Depths past 20, src/data/danger.js DEEP): each lifts the gap's ceiling by one, so every one pays. */
export const deepOn = (ground, step) => {
  const row = groundRow(ground);
  return row ? Math.max(0, stepOn(ground, step) - row.topStep) : 0;
};
/* HOW MUCH HARDER A BLOW LANDS past DEEP_BLOWS.fromDepth on a ground of its Level or later with no danger of its own (src/data/ground-danger.js): 1
   anywhere else, to the bit. */
function deepBlows(ground, step) {
  const row = groundRow(ground), past = deepOn(ground, step) - DEEP.stepsPerDepth * (DEEP_BLOWS.fromDepth - DEPTHS);
  return past > 0 && row.refLevel >= DEEP_BLOWS.fromLevel && !groundDangerOf(ground.id) ? powStep(1 + DEEP_BLOWS.perStep, past) : 1;
}
/* ...and on the first grounds, from EARLY_BLOWS.fromDepth down: a straight line in Depths to the ground's `pm` more, then level. 1 anywhere else, to the bit. */
function earlyBlows(ground, step) {
  const row = groundRow(ground), E = EARLY_BLOWS, most = E.pm[ground && ground.id];
  if (!row || !most) return 1;
  const depth = 1 + ((step - row.floorStep) * (DEPTHS - 1)) / (row.topStep - row.floorStep);
  return 1 + (most * Math.max(0, Math.min(1, (depth - E.fromDepth) / (E.toDepth - E.fromDepth)))) / 1000;
}
/* WHAT THE DEEP STEPS PAY OVER PAY.payStepXp, where a DEEP row sets its own rate. Kept whole a row, so the answer is a product of whole powers. */
function deepRate(ground, step) {
  let left = deepOn(ground, step), from = DEPTHS, r = 1;
  for (const row of DEEP.rows) {
    const n = Math.min(left, (row.to - from) * DEEP.stepsPerDepth);
    if (n > 0 && row.payStepXp !== PAY.payStepXp) r *= powStep(1 + row.payStepXp, n) / powStep(1 + PAY.payStepXp, n);
    left -= n; from = row.to;
  }
  return r;
}
/* THE GAP THAT PAYS: the step over the ground's reference step (DANGER_GROUNDS; 0 on a ground with none, which the server never opens),
   held to PAY.gapMax above and to the ground's top (12-targets.md 3.2: no more pay past depth 20); under the reference it is never held
   (a shallower hold earns less a kill, so depth always pays). */
function gapOf(ground, step, level = null) {
  const row = groundRow(ground), ref = row ? payRefOf(row) : 0;
  return Math.min(Math.min(PAY.gapMax, row ? row.topStep - ref : PAY.gapMax) + deepOn(ground, step), clampStep(step) - ref + levelGap(row, level));
}
/* ...AND THE HERO'S LEVEL MOVES IT (src/data/danger.js PAY.levelSteps): the steps its Levels under the row's refLevel add and its Levels over it
   take, 0 with no Level (the dial, the drops) or off the scale. The ceilings above hold the sum: the most Level XP a kill pays is unchanged. */
const levelStepsOf = (row) => (Number.isInteger(row.levelSteps) ? row.levelSteps : PAY.levelSteps);   // an event room's own (EVENT_GROUNDS levelSteps)
const levelGapAt = (row, level) => levelStepsOf(row) * (row.refLevel - level) + entryGap(row, level) - fadeGap(row, level);
/* UNDER THE ENTRY the entry Level's own steps fade in a straight line to 0 at PAY.entryFadeLevels under it: never over what the entry is paid, and a
   carried hero far under it is paid no more than the ground's table (owner 2026-12-22: it was 0 one Level under the entry) */
function levelGap(row, level) {
  if (!row || !Number.isInteger(level)) return 0;
  const under = row.entryLevel - level;
  if (!(under > 0)) return levelGapAt(row, level);
  return under < PAY.entryFadeLevels ? Math.round((levelGapAt(row, row.entryLevel) * (PAY.entryFadeLevels - under)) / PAY.entryFadeLevels) : 0;
}
/* ...AND UNDER ITS REFERENCE LEVEL A GROUND MAY PAY ITS FIRST LEVELS AT ITS OWN RATE (src/data/danger.js DANGER_GROUNDS entrySteps, lane/small-company-pay
   2026-12-18), the fade's mirror: each Level of a hero under refLevel adds the row's entrySteps to the gap instead of PAY.levelSteps (a row with none adds
   those). gapOf's ceilings hold the sum, so the most a kill pays is unchanged. */
export const entryGap = (row, level) => (row && Number.isInteger(row.entrySteps) && Number.isInteger(level) && level < row.refLevel ? (row.entrySteps - PAY.levelSteps) * (row.refLevel - level) : 0);
/* ...AND PAST ITS BAND A GROUND FADES AT ITS OWN RATE (src/data/danger.js DANGER_GROUNDS fadeSteps, lane/ladder-10-30, 12-targets C-11): each Level of a hero
   over the row's topLevel (its band's top) takes the row's fadeSteps off the gap instead of PAY.levelSteps; a row with none fades at PAY.levelSteps, as inside.
   Inside the band nothing moves; the pay floors (PAY.floor, PAY.coinFloor) bound it, so an outgrown ground never pays nothing. */
export const fadeStepsOf = (row) => (row && Number.isInteger(row.fadeSteps) ? row.fadeSteps : PAY.levelSteps);
export const fadeGap = (row, level) => (row && Number.isInteger(row.topLevel) && Number.isInteger(level) && level > row.topLevel ? (fadeStepsOf(row) - PAY.levelSteps) * (level - row.topLevel) : 0);
/* (1 + rate) ^ gap, by squaring both ways (a negative gap divides): multiplications and one division, exact on every engine. Under the
   reference it never falls past PAY.floor (12-targets 2.1): a shallower hold costs its kills an hour, not twice. */
function depthRatio(ground, step, rate, level = null) {
  return gapPayRatio(gapOf(ground, step, level), rate);
}
/** THE PAY RULE ON A WHOLE GAP (04 section 7: pay = reference pay x payStep ^ gap, never under PAY.floor below; the caller holds the gap to
    its ceiling, gapOf here, src/core/hunt/tower.js towerShareXp on the Tower): the one ratio a scale ground's depth and the Burning Tower's
    floors both pay by. */
export function gapPayRatio(gap, rate) {
  const g = Math.trunc(Number(gap) || 0);
  return g >= 0 ? powStep(1 + rate, g) : Math.max(PAY.floor, 1 / powStep(1 + rate, -g));
}

/* ── THE POWER STEP (lane/r9-power-step; src/data/danger.js POWER, the gear table src/data/gear-steps.js through it) ── */
/* A piece's item Level: its row's `iL` (every scale ground's drop carries its ground's: src/data/danger.js scaleItemLevels); a piece no
   scale ground drops has none, and its `reqLv` stands in. */
export const itemLevelOf = (it) => {
  const n = Math.floor(Number(it && (Number.isInteger(it.iL) ? it.iL : it.reqLv)));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
/**
 * A HERO'S GEAR PART, in thousandths of a step (member.js heroSnapshot, from the server's gear and the catalogue): each worn piece's item
 * Level x its slot's weight (GEAR_STEPS.slotPm; a two-handed weapon also carries GEAR_STEPS.twoHand's other slots). A whole kit at item
 * Level X is 1000 X; an empty slot adds 0; ammo has no weight (a supply). Whole numbers. Read only on the scale (amount.js ratings).
 * TEMPER (src/core/temper-steps.js; 21 section 2): `temperSteps`, the server's seated ranks by slot, add +ilPerRank item Level a rank to
 * whatever that slot wears (a two-handed weapon's carries with it; an empty slot adds nothing). Absent: the part is what it was.
 * STRENGTH is its own part beside this one (src/core/strength-part.js strengthPartPm).
 * RARITY (src/core/gear-level.js): `wornRarity`, the server's map by slot, adds its item Levels the same way; `false` counts the tiers alone.
 */
export function gearPartPm(equipment, items, temperSteps, wornRarity = null) {
  const eq = equipment || {}, W = GEAR_STEPS.slotPm;
  const at = (slot) => (eq[slot] && items ? items[eq[slot]] : null);
  const plus = (slot) => (wornRarity === false ? 0 : plusLevelsOn(eq, items, wornRarity, slot));
  const levelOn = (slot) => { const it = at(slot), il = itemLevelOf(it); return it && (il > 0 || plus(slot)) ? il + plus(slot) + temperLevelsOn(temperSteps, slot) : 0; };
  const weapon = at('weapon');
  const carried = weapon && weapon.twoHanded === true ? GEAR_STEPS.twoHand : null;
  let sum = 0;
  for (const slot of Object.keys(W)) {
    if (carried && carried.includes(slot)) continue;
    sum += W[slot] * levelOn(slot);
  }
  if (carried) sum += carried.reduce((a, s) => a + (W[s] || 0), 0) * levelOn('weapon');
  return sum;
}
const groundRow = (ground) => (ground ? scaleRowOf(ground.id) : null);
/* THE POWER STEP ON A BLOW lives in the amount pipeline now (src/core/hunt/amount.js, lane/stage3-pipeline, 27 D-1 to D-8): the gear part,
   the skill part and the ledger are the hero's ratings in the one step contest, no longer a patch after the old chain. */
/* (1 + powerStep) ^ steps, either sign, once per whole step (the Burning Tower's depth, src/core/hunt/tower.js) */
const RATIO = new Map();
export function stepRatio(steps) {
  let r = RATIO.get(steps);
  if (r === undefined) {
    r = steps >= 0 ? powStep(1 + DANGER.powerStep, steps) : 1 / powStep(1 + DANGER.powerStep, -steps);
    if (RATIO.size < 4096) RATIO.set(steps, r);
  }
  return r;
}

/* THE HOURS A LEVEL TAKES (lane/formula-overhaul, 2026-11-22): the formula of src/data/core-model.js LEVEL_HOURS, ceiling x L^2 /
   ((L + half) x (L + early)), whole levers, multiplications and one division: the browser and the edge agree to the bit, and the server's
   twin (tools/gen-danger.mjs hr_danger_hours_for) computes the same rational. The 2026-10-25 hand table it replaced is retired. */
export function hoursForLevel(level) {
  return levelHoursOf(level);
}

/* THE KILLS A HEAD AN HOUR THE HOURS TABLE IS SPLIT OVER: the ground's own, measured at its reference step (DANGER_GROUNDS refKillsHead,
   lane/r10-more-grounds: a Steady four on Hask's Ford kills 220 a head an hour where Muster's kills 120), else PAY.refKillsHead. Never under
   it (tools/gen-danger.mjs refuses one), so the server's one ceiling a kill (hr_danger_level_xp_max) bounds every ground. */
export const refKillsOf = (ground) => {
  const row = groundRow(ground);
  return row && Number.isInteger(row.refKillsHead) ? row.refKillsHead : PAY.refKillsHead;
};
/* THE GROUND'S COIN LEVEL (lane/scale-early-grounds): a scale kill's coin
   is its row's roll x this / 1000 (dangerDial coinPm). The row's own `coinPm` (src/data/ground-rates.js, solved from played
   hunts by tools/ground-rates.mjs: the one multiple that puts an hour there, coin and loot at the store's price, on the one share of the wage every
   ground pays), else PAY.coinPm. The old grounds' rows were typed for the old economy (a Level 3 hero's coin row is 1 gold, the wage's hour 13,035), so on the
   scale their kit, sized in wage hours, would cost four times what the hunt paid. The server's coin ceiling a kill reads the same dial
   (tools/gen-danger.mjs coin_pm_max). */
const coinLevelOf = (ground) => {
  const row = groundRow(ground);
  return row && Number.isInteger(row.coinPm) ? row.coinPm : PAY.coinPm;
};

/* A LEANING GROUND'S LEVEL XP (src/data/ground-rates.js xpPm, from tools/lib/ground-rates.mjs `lean`): over 1000 where a kill teaches more and pays
   less coin, under it the reverse, 1 on every other ground. It stands beside the kill rate and not in it, so no drop chance reads it. The server's
   ceiling a kill carries it (hr_danger_grounds.kill_xp_pm). */
export const xpLeanOf = (ground) => {
  const row = groundRow(ground);
  return row && Number.isInteger(row.xpPm) ? row.xpPm / 1000 : 1;
};

/**
 * ONE HERO'S LEVEL XP FOR ONE KILL, ALONE (xp-share.js divides it by the heroes at the kill): the share of its own Level the hours
 * table gives one kill at the reference rate, times the depth ratio. 04 section 5: "a kill pays a share of the killer's own Level".
 */
export function levelShareXp(level, step, ground) {
  return levelShareAt(level, refKillsOf(ground)) * depthRatio(ground, step, PAY.payStepXp, level) * deepRate(ground, step) * xpLeanOf(ground);
}
/** THE MOST ONE KILL PAYS a hero of `level` alone at any step, on a ground that leans to no side: the share at the scale's kill rate and the gap's ceiling, and every
    deep row whole past it. The server's ceiling a kill (tools/gen-danger.mjs hr_danger_level_xp_max) is this number. */
export const mostKillXp = (level, past = 0) => levelShareAt(level, PAY.refKillsHead) * powStep(1 + PAY.payStepXp, PAY.gapMax) * DEEP_MOST
  * powStep(1 + DEEP.rows[1].payStepXp, Math.max(0, past - DEEP_FULL));
const DEEP_FULL = (DEEP.rows[0].to - DEPTHS) * DEEP.stepsPerDepth, DEEP_MOST = powSquare(1 + DEEP.rows[0].payStepXp, DEEP_FULL);
/** WHAT A KILL PAYS OF THE LEVEL SHARE where a boss walks among the pack (DANGER_GROUNDS bossXpPm / restXpPm): the boss by its Health, every
    other kill a little under, the hour the same. 1 on every other ground. */
export function killWeight(ground, boss) {
  const row = groundRow(ground);
  return row && Number.isInteger(row.bossXpPm) ? (boss ? row.bossXpPm : row.restXpPm) / 1000 : 1;
}
/** THE PARTY'S PAY (src/data/danger.js PAY.partyPay; 12-targets 31): what each of `heroes` living heroes at a kill is paid of its even
    share (xp-share.js depthSplit): two or more PAY.partyPay, a hero alone 1. `accounts`: how many accounts those heroes belong to; two or
    more add the co-op bonus, PAY.friendPay. */
export const partyPayOf = (heroes, accounts = 1) => (heroes > 1 ? PAY.partyPay + (accounts > 1 ? PAY.friendPay : 0) : 1);
/** The hours table's share of Level `level` one kill pays at the reference, over `refKills` kills a head an hour: (XP to the next Level /
    the hours that Level takes) / refKills. The reference half of every Level-share kill (levelShareXp, the Tower's towerShareXp). */
export function levelShareAt(level, refKills) {
  const L = Number.isInteger(level) && level >= 1 ? level : 1;
  return (charXpForLevel(L + 1) - charXpForLevel(L)) / (hoursForLevel(L) * refKills);
}

/** A world opening on the scale: its stance and the step its plan starts at, nothing climbed yet. */
export function openDanger(world, risk, step) {
  world.risk = risk;
  world.danger = clampStep(step);
  world.climb = 1;
  world.clean = 0;
  world.low = 1000;
  world.cool = 0;
  world.lowHero = null;
  world.lowBy = '';
}

/** The heroes standing in a world (a formula ground's pull is sized to them: dangerDial). */
export const heroCount = (world) => (world && Array.isArray(world.units) ? world.units.reduce((n, u) => n + (isHero(u) ? 1 : 0), 0) : REF_HEROES);

/* The step's dial and pull size on the instance from now (the swing's other readers see it at once). */
function applyStep(inst) {
  const dial = dangerDial(inst.ground, inst.world.danger, heroCount(inst.world));
  inst.tier = dial;
  inst.world.density = dial.pull[0];
  return dial;
}

/* THE HOLDER'S LINE (src/data/danger.js HOLDER): the seat of the lap's holding tank (targeting.js holderTank: the leader's pick, else the
   tanks' turn, which moves only between laps), null with none or with no seat. Its HP reads against the stance's thresholds times
   HOLDER.linePm, so its margin is its HP over that share: one number every hero's HP reads as, compared against the stance's own lines.
   Floored: a whole margin is under a whole line exactly when the HP is under the line's share (pm x 1000 / linePm < fallPm). The world
   keeps the HP itself (`low`, what a fall back names: "Bran at 14%") and its seat; the margin is read from the two, so nothing new
   persists and a settle cut anywhere reads the same. */
function holderSeat(inst) {
  const h = holderTank(inst);
  return h && Number.isSafeInteger(h.seat) && h.seat >= 0 ? h.seat : null;
}
const marginOf = (pm, seat, hs) => (hs !== null && seat === hs && pm < 1000 ? Math.min(1000, Math.floor((pm * 1000) / HOLDER.linePm)) : pm);
/** The pull's margin so far: the lowest HP any hero reached, the holder's read on its line (permille, 1000 = whole, 0 = a death). */
export function marginPm(inst) {
  const w = inst.world;
  return w.low >= 1000 ? w.low : marginOf(w.low, w.lowHero, holderSeat(inst));
}

/** Hero `u`'s HP now: { pm, seat, hs (the holder's seat), margin (as a stance reads it) }; a boss room's too (room-fall.js). */
export function hurtOf(inst, u) {
  /* (a living hero reads at least 1: 0 is a death, and a hero left standing at 1 HP of 1,500 is no death: fall-save.js, lane/signatures-batch-4) */
  const pm = u.maxHp > 0 ? (u.hp > 0 ? Math.max(1, Math.floor((u.hp * 1000) / u.maxHp)) : 0) : 0;
  const seat = Number.isSafeInteger(u.seat) && u.seat >= 0 ? u.seat : null, hs = holderSeat(inst);
  return { pm, seat, hs, margin: marginOf(pm, seat, hs) };
}
/** THE MARGIN (damage.js landHit, after every blow that lands on a hero): the lowest HP any hero reached in this pull, and who reached
    it by whose blow (`source`, the dealer: a monster names its kind; none, or not a monster, names nothing). The hero is named by its
    seat (combat-sim.js syncUnit writes it at every boundary, never persisted), the identity the server keeps after the hero has gone. */
export function noteHurt(inst, u, source) {
  const w = inst.world;
  if (!dangerOn(w) || !isHero(u)) return;
  const { pm, seat, hs } = hurtOf(inst, u);
  if (marginOf(pm, seat, hs) >= marginOf(w.low, w.lowHero, hs)) return;
  w.low = pm;
  w.lowHero = Number.isSafeInteger(u.seat) && u.seat >= 0 ? u.seat : null;
  w.lowBy = isMonster(source) && typeof source.kind === 'string' ? source.kind : '';
}

/** THE FALL BACK INSIDE A PULL (pull-cycle.js runPhase, breakOff): on the scale, a hero under the stance's trigger (the holder under its
    own line), or dead, breaks the pull off at once, so the fall back comes before the blow that would kill (RD-Q3 a). Never off the
    scale. A stance whose row says `breakOff: false` (Bold) fights the pull on past its fall line, reads that line at pullEnds, and breaks
    off only under its last line (`lastPm`; none: never), read on the HP itself, the holder's too. Read on every swing: an HP at or over the
    line is never under it, whoever holds (a margin is never under its HP). */
export const breaksOff = (inst) => {
  /* (a practice fight has no fall back: its heroes are held over the line, practice.js heldBlow) */
  if (!dangerOn(inst.world) || practiceOf(inst)) return false;
  const st = RISKS[stanceOf(inst)], line = breakLineOf(st);
  return inst.world.low < line && (st.breakOff === false || marginPm(inst) < line);
};
/** The line a stance breaks a pull off under, permille: its fall line, or a `breakOff: false` stance's last line (0 with none: never). */
export const breakLineOf = (st) => (st.breakOff !== false ? st.fallPm : Number.isInteger(st.lastPm) ? st.lastPm : 0);

/** NO DEATHS DOWN TO SAFE_DEPTH, NOR ON CAREFUL AND STEADY (owner 2026-12-22: "if a huge hit occurs they don't die and just retreat and heal up"; damage.js landHit, right
    after the blow lands): on a stance that breaks its pulls off (every one but Bold), a blow or a tick `r` that took hero `t` to 0 leaves it at
    1 HP. It is under every line, so no monster swings again and the pull breaks off at the next sub-step (breaksOff): an ordinary fall back. The party
    loses CLIMB.fallSteps and rests as after any other, so nobody holds a Depth by it. */
export function stanceSave(inst, t, r) {
  if (!r.killed || !isHero(t) || !dangerOn(inst.world) || RISKS[stanceOf(inst)].breakOff === false) return;
  t.hp = 1;
  r.dmg = Math.max(0, r.dmg - 1);
  r.killed = false;
}

/** A pack monster falls on the scale (pull-cycle.js fallen): its pack counts it down until it stands up whole again (spawnPack). */
export function packDown(world, pocket) {
  const pk = dangerOn(world) && Array.isArray(world.packs) ? world.packs[pocket] : null;
  if (pk) pk.down = (Number.isInteger(pk.down) ? pk.down : 0) + 1;
}
/** May pack `pk` be re-formed at another size (fitPull)? Only whole: none of it is down, and it holds no wounds a fall back left
    (pull-cycle.js breakOff, `woundsUntil`): re-formed, it would stand up at full health under the party's feet. */
export const packWhole = (pk) => !pk || !((Number.isInteger(pk.down) && pk.down > 0) || pk.woundsUntil > 0);

/* The margin made whole for the next pull, with nobody named. */
function wholeMargin(w) {
  w.low = 1000;
  w.lowHero = null;
  w.lowBy = '';
}

/** A pull begins (pull-cycle.js startPull): its margin starts whole. */
export function pullBegins(world) {
  if (dangerOn(world)) wholeMargin(world);
}

/**
 * A PULL ENDS (pull-cycle.js: its pack cleared, its pull abandoned, or its leader dead): the stance reads the pull's margin and the
 * step moves. A hero died (low 0): down CLIMB.deathSteps. Under the stance's trigger: a fall back, down CLIMB.fallSteps. At or over its
 * climb threshold: a clean pull, and CLIMB.cleanRun of them in a row climb. Between the two: the step holds and the climb goes back
 * to one step. Answers the step's dial when it moved, else null.
 * ONLY A CLEARED PULL IS CLEAN (wave 1): a pull the leash took home cleared nothing and proves nothing, so over the climb threshold it
 * holds and leaves the run as it was (under the trigger it still falls back). So every climb is CLIMB.cleanRun cleared pulls, each
 * followed by its regroup: the server bounds a window's climb by its time (1056-danger-scale.sql hr_danger_bound).
 */
export function pullEnds(inst, sc, cleared = false) {
  const w = inst.world;
  if (!dangerOn(w)) return null;
  /* `low` the HP the event names, `margin` what the stance reads (the holder on its own line, marginPm) */
  const st = RISKS[stanceOf(inst)], from = w.danger, low = w.low, margin = marginPm(inst);
  const cooling = w.cool > 0;
  if (cooling) w.cool -= 1;
  let why = 'hold', to = from;
  if (low <= 0 || margin < st.fallPm) {
    why = low <= 0 ? 'death' : 'fall';
    to = from - (low <= 0 ? CLIMB.deathSteps : CLIMB.fallSteps);
    w.climb = 1; w.clean = 0; w.cool = CLIMB.coolPulls;
  } else if (margin >= st.cleanPm) {
    /* (a clean pull inside the cool-down after a fall back counts for nothing: the party steadies before it climbs again) */
    if (!cooling && cleared) {
      w.clean += 1;
      if (w.clean >= CLIMB.cleanRun) { why = 'climb'; to = from + w.climb; w.climb = Math.min(CLIMB.climbMax, w.climb * 2); w.clean = 0; }
    }
  } else { w.clean = 0; w.climb = 1; }
  /* A FALL BACK NAMES ITS CAUSE (R2): the hero that broke the pull off (its seat, when it has one) and the monster whose blow did it */
  const cause = why === 'fall' || why === 'death'
    ? { ...(Number.isSafeInteger(w.lowHero) ? { hero: w.lowHero } : {}), monster: w.lowBy || 'unknown' } : null;
  wholeMargin(w);
  /* A DEATH IN AN EVENT ROOM SETTLES THE STANCE (RISKS afterDeath): the rest of it plays the stance one notch safer. On a hunting ground the server lowers the
     hunt's Depth Limit instead (src/data/danger.js FALLEN) */
  if (why === 'death' && own(RISKS, st.afterDeath) && !own(DANGER_GROUNDS, inst.ground.id)) w.risk = st.afterDeath;
  /* ...and no step past the Depth Limit */
  w.danger = Math.min(stepOn(inst.ground, to), deepestStep(inst.ground, w.risk, inst.depthLimit));
  sc.emit(makeEvent('danger', sc.atMs, { step: from, to: w.danger, low, why, risk: w.risk, ...(cleared ? { ms: Math.abs(w.phaseMs) } : {}), ...cause }));
  return w.danger !== from ? applyStep(inst) : null;
}

/** READINESS (the regroup's exit, pull-cycle.js): every standing hero at or over DANGER.readyPm of its max HP. Always ready off the scale. */
export function readyToPull(inst, heroes) {
  if (!dangerOn(inst.world)) return true;
  return heroes.every((h) => !h.alive || h.hp * 1000 >= DANGER.readyPm * h.maxHp);
}

/** How long a cleared pack stays down: the scale's short wait (the pace is the party's), else the ground's respawn. */
export const respawnMsOf = (inst) => (dangerOn(inst.world) ? DANGER.respawnMs : inst.ground.respawnMs);
