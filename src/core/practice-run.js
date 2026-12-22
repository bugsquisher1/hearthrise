// ============================================================
// src/core/practice-run.js — TWO BUILDS, THE SAME FIGHTS: what a hero does a minute with each (the talent build test)
//
// Plays pairs of practice fights (src/core/hunt/practice.js) on the one combat engine: in a pair both builds meet the same pack with the same
// dice, so most of the luck of a fight falls out of the difference. Answers, for the hero and its company, a number a minute for each build
// with the spread that number carries, never more digits than the spread allows. Nothing here is a hunt: no session, no pay, no write.
//
// THE SPREAD is the 95% range of a mean over the fights played (Student's t over their own scatter). `clear` says the difference is
// larger than its own spread; a caller shows a difference that isn't as no difference.
//
// THE COST is bounded by the caller's clock: a pair starts only while the time already spent leaves room for one more. Fewer pairs give a
// wider spread, never a wrong one; under MIN_PAIRS there is no answer.
//
// PURE ESM, dual-runtime. No DOM, no clock of its own, no Math.random.
// ============================================================

import { COMBAT_BALANCE } from './combat.js';
import { simulateHuntInstance, fightItems } from './combat-sim.js';
import { memberSide } from './member.js';
import { tallyEvents } from './hunt/tally.js';
import { RISKS } from '../data/danger.js';

export const PRACTICE = Object.freeze({
  fightMs: 60000,      // one fight's measured time, from the first blow a hero lands
  walkMs: 60000,       // the longest walk to the pack before a fight is given up
  chunkMs: 2000,       // the walk is played in steps of this
  pairs: 5,            // the pairs a test plays with time to spare: a cold start finishes them too, so it answers as a warm one does
  minPairs: 3,         // under this many no spread can be stated
  floorOverPm: 10,     // a hero is held this far over its stance's fall line
  startMs: 1800000000000,   // every practice fight's clock starts here, so the same input is the same fight
});
/** What is measured, a minute: the hero's own, and its company's. */
export const PRACTICE_METRICS = Object.freeze(['damage', 'healing', 'taken', 'mana', 'party_damage', 'party_taken']);

/* a two-sided 95% Student's t by degrees of freedom (n - 1) */
const T95 = Object.freeze([0, 12.71, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262]);

const isBoss = (monsters, pocket) => pocket.spawns.some((s) => monsters[s.monster] && monsters[s.monster].boss);

/** The practice ground cut from `ground` for a company on stance `risk`: its route's first pocket with no boss. Null with none. */
export function practiceGround(ground, risk, monsters) {
  const stance = RISKS[risk];
  if (!ground || !stance || !Array.isArray(ground.pockets)) return null;
  const route = Array.isArray(ground.route) && ground.route.length ? ground.route : ground.pockets.map((_, i) => i);
  const at = route.find((i) => !isBoss(monsters, ground.pockets[i]));
  if (at === undefined) return null;
  /* (no outgrown exit: a hero past the ground's Levels still tests there) */
  return Object.freeze({ ...ground, endsAtLevel: null, route: Object.freeze([at]), practice: Object.freeze({ floorPm: stance.fallPm + PRACTICE.floorOverPm }) });
}

/**
 * ONE FIGHT: `members` (engine inputs with their `hero`) against the practice pack, measured for PRACTICE.fightMs from the first blow a hero
 * lands (`onEvents`, an observer of what the engine played). Answers { damage, healing, taken, mana, party_damage, party_taken } a minute for member `key`, or null when no fight started.
 */
export function practiceFight(o) {
  const { members, key, ground, grid, monsters, seed } = o;
  const tickMs = COMBAT_BALANCE.tickMs;
  const items = fightItems(o.items, ground, members);
  const sides = members.slice().sort((a, b) => (a.key < b.key ? -1 : 1)).map((m) => memberSide(m, { items, monsters }));
  const ctx = { tickMs, seed, ground, grid, monsters, items };
  let world = null, at = PRACTICE.startMs, from = null, kinds = {};
  /** @type {any} */ let last = null;
  const events = [];
  const play = (toMs) => {
    const r = simulateHuntInstance({ world, worldSwing: 0, nextSwingAtMs: at, members: sides.map((s) => s.member) }, { ...ctx, toMs });
    world = r.world; at = r.nextSwingAtMs; kinds = Object.assign(kinds, r.kinds); last = r;
    if (o.onEvents) o.onEvents(r.events);
    return r.events;
  };
  const standing = () => sides.every((s) => !s.hs.endedReason);
  while (from === null && at < PRACTICE.startMs + PRACTICE.walkMs) {
    const evs = play(at + PRACTICE.chunkMs);
    if (!standing()) return null;
    const heroIds = new Set(sides.map((s) => s.member.unitId));
    const first = evs.find((e) => e.type === 'dmg' && heroIds.has(e.u));
    if (first) { from = first.atMs; for (const e of evs) if (e.atMs >= from) events.push(e); }
  }
  if (from === null) return null;
  const until = from + PRACTICE.fightMs;
  for (const e of play(until)) events.push(e);
  if (!standing()) return null;
  const heroes = sides.map((s) => last.members[s.mi.key].unitIdEver);
  const t = tallyEvents(events.filter((e) => e.atMs < until), { heroes, kinds, sustain: true }).heroes;
  const me = t[last.members[key].unitIdEver];
  const all = Object.values(t);
  const perMin = (n) => (n * 60000) / PRACTICE.fightMs;
  return { damage: perMin(me.dealt.total), healing: perMin(me.healed.total), taken: perMin(me.taken.total), mana: perMin(me.sustain.mana.spent),
    party_damage: perMin(all.reduce((a, h) => a + h.dealt.total, 0)), party_taken: perMin(all.reduce((a, h) => a + h.taken.total, 0)) };
}

/** The mean of `xs` and the 95% half-range of that mean. */
export function meanSpread(xs) {
  const n = xs.length, mean = xs.reduce((a, b) => a + b, 0) / n;
  if (n < 2) return { mean, spread: Infinity };
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { mean, spread: (T95[Math.min(n - 1, T95.length - 1)] * sd) / Math.sqrt(n) };
}
/* no digit finer than the spread's own first digit; the spread itself rounds up to it, so it is never understated */
const gridFor = (spread) => (spread > 0 ? Math.max(1, 10 ** Math.floor(Math.log10(spread))) : 1);
const roundTo = (v, g) => Math.round(v / g) * g + 0;

/** One metric over the pairs played ([current, preview] a minute each), as the test answers it. */
export function compareMetric(pairs) {
  const a = meanSpread(pairs.map((p) => p[0])), b = meanSpread(pairs.map((p) => p[1])), d = meanSpread(pairs.map((p) => p[1] - p[0]));
  const said = (x) => { const g = gridFor(x.spread); return { value: roundTo(x.mean, g), spread: Math.ceil(x.spread / g) * g }; };
  const change = said(d);
  return { current: said(a), preview: said(b), change, clear: Math.abs(change.value) > change.spread };
}

/**
 * THE TEST. `lineup(which)` builds the company's fresh engine inputs with the hero on build `which` (0 current, 1 preview); `seedOf(i)` the
 * seeder of pair i, the same for both; `clock()` in ms, `budgetMs` the time it may spend and `mostMs` the most it may take to reach minPairs.
 * Answers { ok: true, pairs, seconds, metrics } or { ok: false, why: 'no_fight' | 'too_slow' }.
 */
export function practiceTest(o) {
  const t0 = o.clock();
  const spent = () => o.clock() - t0;
  const want = Math.min(PRACTICE.pairs, T95.length);
  const got = [];
  while (got.length < want) {
    if (got.length > 0 && spent() * (1 + 1 / got.length) > (got.length < PRACTICE.minPairs ? o.mostMs : o.budgetMs)) break;
    const seed = o.seedOf(got.length);
    const pair = [0, 1].map((which) => practiceFight({ ...o, members: o.lineup(which), seed }));
    if (pair.some((r) => r === null)) return { ok: false, why: 'no_fight' };
    got.push(pair);
  }
  if (got.length < PRACTICE.minPairs) return { ok: false, why: 'too_slow' };
  return { ok: true, pairs: got.length, seconds: PRACTICE.fightMs / 1000,
    metrics: Object.fromEntries(PRACTICE_METRICS.map((k) => [k, compareMetric(got.map((p) => [p[0][k], p[1][k]]))])) };
}
