// ════════════════════════════════════════════════════════════════════════
// src/shell/depth-math.js — WHAT EACH OF A GROUND'S DEPTHS PAYS THIS PARTY, FROM THE ENGINE'S OWN RULES (?ui=iron: the Hunts window's
// Hunting Depth section and the Depth Guide).
//
//   factorsOf(hunt, levels)  { health, damage, xp, gold, loot, rare }: a number a Depth each, 1 to the deepest Depth Limit, a kill at that Depth over a kill at Depth 1. health and
//                            damage are a whole pack's (the first grounds' blows grow faster than its Health, EARLY_BLOWS; past 25 a ground's own danger, hardOf); xp and gold are summed over the heroes, each at its own Level
//   stepAt(hunt, depth)      the engine's step a Depth is read at
//   packsOf(hunt, heroes)    { min, max, respawnS }: the creatures in a pack for that many heroes, Depth 1 to 20, and a pack's respawn
//   startOf(hunt, step)      the Depth the next hunt opens at once one ended on `step` (DANGER.startMargin)
//   landing(hunt, depth)     { back, dead, next }: [shallowest, deepest] Depth a retreat and a death on Bold land on from there, and the next
//                            hunt's Depth
//   deathLoss(hunt)          the most Depths a death on Bold takes there
//   readingAt(facts, sel)    { own, read }: the party's own Depth, and the one its multipliers are read at
//   linesOf(risk)            { retreat, advance, tankRetreat, tankAdvance, ends }: the Risk's lines, percent of a hero's Health
//   entryBonus(hunt, short)  { xp, gold }: the entry bonus over the ground's plain pay, percent, `short` Levels under its lowest Level
//   judgesByKit(), readyPmOf(hunt)   whether this engine judges a hero under a ground's Level by gear and skill, and what a company starting there brings
//   kitExample(hunt)         a hero 5 Levels under the ground: { level, lo, hi, ok, low, pct }, or null where the ground starts too low to show it
//                            or this engine judges a low Level by Level alone (judgesByKit)
//
// Reading only: the server pays and moves a party by the same functions (src/core/hunt/danger.js, src/core/bands.js, src/core/drop-rate.js).
// Depth 1 is where a new party opens, Depth 20 the ground's top and each past it its own last step (Bold's), the rest the middle of the Depth. Pure, and kept per ground and party.
// ════════════════════════════════════════════════════════════════════════
import { DANGER, DANGER_GROUNDS, DEPTHS, CLIMB, HOLDER, POWER, RISKS, DEEP, DEPTH_LIMIT, SAFE_DEPTH, openStepOf, payRefOf } from '../data/danger.js';
import { HUNT_GROUNDS } from '../data/hunt-grounds.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { depthAt } from '../core/bands.js';
import * as BANDS from '../core/bands.js';   // read by name below: an older engine has no entryReadyPm
import { depthOf } from '../session/danger-sections.js';
import { DANGER_CURVE, groundDangerOf } from '../data/ground-danger.js';
import { MONSTERS } from '../data/monsters.js';
import { depthRarePm } from '../core/drop-rate.js';
import { dangerDial, wholePullPay, levelShareXp, levelShareAt, coinLevelRatio, refKillsOf, xpLeanOf } from '../core/hunt/danger.js';

/* @type any: the two halves of the low-Level rule are the engine's from v0.3.38 on */
const readyPm = /** @type {any} */ (BANDS).entryReadyPm, KIT = /** @type {any} */ (POWER);
const STEPS = new Map(), FACTORS = new Map();

/* the steps of each Depth, shallowest first, from the step a new party opens at */
function stepsOf(hunt) {
  if (!STEPS.has(hunt)) {
    const g = DANGER_GROUNDS[hunt], open = openStepOf(g), by = Array.from({ length: DEPTHS }, () => []);
    for (let s = open; s <= g.topStep; s++) by[depthAt(hunt, s) - 1].push(s);
    const at = by.map((l, i) => (i === 0 || !l.length ? open : i === DEPTHS - 1 ? g.topStep : l[l.length >> 1]));
    for (let d = DEPTHS + 1; d <= DEPTH_LIMIT.max; d++) { at.push(g.topStep + (d - DEPTHS) * DEEP.stepsPerDepth); by.push([at[d - 1]]); }
    STEPS.set(hunt, { open, by, at });
  }
  return STEPS.get(hunt);
}

/** The engine's step a Depth is read at. */
export const stepAt = (hunt, depth) => stepsOf(hunt).at[depth - 1];

/* how much harder a pack hits at each Depth for the ground's own danger (src/core/hunt/ground-danger.js harderBy), the mean over the monsters it is built of */
function hardOf(hunt, g) {
  const row = groundDangerOf(hunt), { from, at } = DANGER_CURVE;
  if (!row) return () => 1;
  const pack = g.pockets.flatMap((p) => p.pack || p.spawns), hit = (m) => row.hits[(MONSTERS[m.monster] || {}).role] || row.hits.all || 0;
  const mean = pack.reduce((a, m) => a + hit(m), 0) / pack.length / 1000;
  return (depth) => 1 + mean * Math.max(0, (depth - from) / (at - from));
}

export function factorsOf(hunt, levels) {
  const party = levels.filter((l) => Number.isInteger(l) && l >= 1).slice(0, 4).sort((a, b) => a - b), key = hunt + ':' + party.join();
  if (!party.length || !DANGER_GROUNDS[hunt]) return null;
  if (!FACTORS.has(key)) {
    const { at } = stepsOf(hunt), g = HUNT_GROUNDS[hunt], n = party.length;
    const dial = at.map((s) => dangerDial(g, s, n)), whole = at.map((s) => wholePullPay(g, s, n)), over = (v) => v.map((x) => x / v[0]), hard = hardOf(hunt, g);
    const sum = (f) => party.reduce((a, L) => a + f(L), 0);
    FACTORS.set(key, Object.freeze({
      health: over(dial.map((x) => x.hpPm * x.pull[0])),
      damage: over(dial.map((x, i) => x.dmgPm * x.pull[0] * hard(i + 1))),
      xp: over(at.map((s, i) => sum((L) => levelShareXp(L, s, g)) * whole[i])),
      gold: over(at.map((s, i) => sum((L) => coinLevelRatio(g, s, L)) * dial[i].coinPm)),
      loot: over(dial.map((x) => x.dropPm)),
      rare: over(at.map((s, i) => depthRarePm(hunt, s) * whole[i])),
    }));
  }
  return FACTORS.get(key);
}

/** The creatures a pull of `heroes` meets, `at` a Depth and from least to most (Depth 1, Depth 20), and the seconds a cleared pack stays away; null off the Depth scale. */
export function packsOf(hunt, heroes) {
  if (!DANGER_GROUNDS[hunt]) return null;
  const { at } = stepsOf(hunt), of = (s) => dangerDial(HUNT_GROUNDS[hunt], s, Math.max(1, Math.min(4, heroes))).pull[0], ends = [of(at[0]), of(at[DEPTHS - 1])], one = (/** @type {number} */ depth) => of(at[depth - 1]);
  return { at: one, min: Math.min(...ends), max: Math.max(...ends), respawnS: DANGER.respawnMs / 1000 };
}

const down = (hunt, s, by) => depthOf(hunt, Math.max(stepsOf(hunt).open, s - by)).depth;

/** @param {string} hunt @param {number} step @param {number} [of] how deep the next hunt may stand on its Risk (danger-sections.js depthsOn). */
export const startOf = (hunt, step, of = DEPTH_LIMIT.max) => down(hunt, Math.min(step, stepAt(hunt, of)), DANGER.startMargin);

export function landing(hunt, depth) {
  const steps = stepsOf(hunt).by[depth - 1], span = (by) => { const to = steps.map((s) => down(hunt, s, by)); return [Math.min(...to), Math.max(...to)]; };
  return { back: span(CLIMB.fallSteps), dead: span(CLIMB.deathSteps), next: startOf(hunt, stepsOf(hunt).at[depth - 1]) };
}

/** The most Depths a death takes on this ground, from any Depth a hero can die at (review 2026-12-30: it counted falls from Depths nobody dies at). */
export const deathLoss = (hunt) => Math.max(...stepsOf(hunt).by.slice(SAFE_DEPTH).map((_, i) => SAFE_DEPTH + i + 1 - landing(hunt, SAFE_DEPTH + i + 1).dead[0]));

/** The Depth the bar stands at and the one it reads: the party's own (Depth 1 on a first visit) until another is selected (owner 2026-12-22). */
export const readingAt = (f, sel) => { const own = f.live && f.last !== null ? f.last : f.start; return { own, read: sel || own }; };

export function entryBonus(hunt, short) {
  const row = DANGER_GROUNDS[hunt], g = HUNT_GROUNDS[hunt], at = payRefOf(row), L = row.entryLevel - short, pct = (r) => Math.max(0, Math.round((r - 1) * 100));
  return L < 1 ? null : { level: L, xp: pct(levelShareXp(L, at, g) / (levelShareAt(L, refKillsOf(g)) * xpLeanOf(g))), gold: pct(coinLevelRatio(g, at, L)) };
}

/** Does this engine judge a hero under a ground's Level by gear and skill (owner 2026-12-22)? Before it, the guide says nothing on it. */
export const judgesByKit = () => Number.isInteger(KIT.underKitSteps) && typeof readyPm === 'function';
export const readyPmOf = (hunt) => (typeof readyPm === 'function' ? readyPm(hunt) : null);

export function kitExample(hunt) {
  if (!judgesByKit()) return null;
  const row = DANGER_GROUNDS[hunt], h = HUNT_INDEX[hunt], ready = readyPm(hunt) / 1000;
  if (!(ready >= 15)) return null;
  const short = 5, ok = Math.ceil(ready - KIT.underKitFree), low = ok - 3;
  const steps = Math.min(short * POWER.underEntrySteps, Math.round((ready - KIT.underKitFree - low) * KIT.underKitSteps));
  return { level: row.entryLevel - short, lo: h.band[0], hi: h.band[1], ok, low, pct: Math.round((1 - (1 + DANGER.powerStep) ** -steps) * 100) };
}

/** A Risk's lines, percent of a hero's Health: { retreat, advance, tankRetreat, tankAdvance, ends }. The tank's are HOLDER.linePm of everybody's; Bold's last
    line is everybody's alike, and `ends` its own line read as a fight ends (null on the others). */
export function linesOf(risk) {
  const r = RISKS[risk], low = r.breakOff === false, tank = (pm) => pm * HOLDER.linePm / 10000;
  return { retreat: (low ? r.lastPm : r.fallPm) / 10, advance: r.cleanPm / 10, tankRetreat: low ? r.lastPm / 10 : tank(r.fallPm), tankAdvance: tank(r.cleanPm), ends: low ? r.fallPm / 10 : null };
}
