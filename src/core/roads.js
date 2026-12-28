// ============================================================
// src/core/roads.js — THE TALENTS' RULES (owner approved 2026-12-23): the points a Level gives, what is legal to learn, what auto-spend
// takes, and what a build GRANTS its hero (src/data/roads.js holds every row and number).
//
// A BUILD is one hero's Hearth and its Roads on ONE weapon type, as the server hands it to the settle:
//   { weapon, steps: { road: 0..12 }, picks: { 'road.c1': Talent id }, both: ['road.c2', ...], bonus: { road: n }, hearth: { id: n },
//     favored: id | null, expertise: id | null, follow: road | null }
//   steps    how far the hero has walked each Road (STEPS, in order)
//   picks    the Talent taken at a pick of two; `both` lists the picks that keep both (from Level 300)
//   bonus    Bonus Ranks on a Road whose nine ranks are learned
//   hearth   ranks on each attribute; those past hearthMax are Bonus Ranks
//   expertise  the hero's one free bonus (Armor Expertise): buildOn gives a hero that chose none its weapon type's own
//   follow   auto-spend walks this Road (autoSpend): every new point is placed the moment it arrives, its Vow too (but ROAD_RULES.vowByHand)
// Every step, rank and Bonus Rank costs one point; a pick that keeps both costs none.
//
// A LEARNED TALENT STAYS LEARNED. A death that takes a Level takes no point back: the hero gains no new one until the Level returns.
//
// PURE ESM, dual-runtime (the edge imports it through combat-sim.js). No DOM, no clock, no Math.random.
// ============================================================

import { ALWAYS_ON, ROAD_RULES, STEPS, LIMITS, HEARTH, EFFECTS, FIRST_ROAD, roadOf, roadsOf, attributeOf, favoredOf, expertiseOf, expertiseFor, TYPE_READS } from '../data/roads.js';
import { TREE_SKILL_STEP } from '../data/abilities.js';

const R = ROAD_RULES;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const count = (v) => (Number.isInteger(v) && v > 0 ? v : 0);
const lv = (level) => Math.max(1, Math.floor(Number(level) || 1));
const over = (L, from, every) => Math.max(0, Math.floor((L - from) / every));
const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0);

/** The points a hero of Level `level` has had: `road` for each weapon type, `hearth` once for the hero. One a Level to 61, then a Road Point
    every tenth Level (60, 70 ... 200) and a Hearth Point between them (65, 75 ... 195), then each every fiftieth (250, 300 ... and 225, 275 ...). */
export function pointsAt(level) {
  const L = lv(level);
  return {
    road: Math.min(R.roadPoints, Math.floor(L / 2)) + over(Math.min(L, 200), 50, 10) + over(L, 200, 50),
    hearth: Math.min(R.hearthPoints, Math.max(0, Math.ceil(L / 2) - 1)) + over(Math.min(L, 199), 55, 10) + over(L, 175, 50),
  };
}
/** How many picks of two may keep both Talents at Level `level`. */
export const bothAt = (level) => (lv(level) < R.bothFrom ? 0 : Math.min(R.bothMax, 1 + over(lv(level), R.bothFrom, R.bothEvery)));
/** What `n` Bonus Ranks on one line are worth, in ranks: 1, 1.67, 2.14, 2.5 ... never bonusTop. */
export const bonusWorth = (n) => (n > 0 ? (R.bonusTop * n) / (n + R.bonusHalfway) : 0);
/** What `n` points on one attribute are worth, in ranks. */
export const hearthWorth = (n) => Math.min(n, R.hearthMax) + bonusWorth(n - R.hearthMax);

const FULL = STEPS.length, VOW = FULL - 1, RANKED = VOW;   // (RANKED steps in, every rank and both picks are learned)

/** A build as only what the rows know, whatever was handed in: the one shape every reader takes. */
export function cleanBuild(b) {
  const from = b && typeof b === 'object' ? b : {};
  const mine = roadsOf(from.weapon), steps = {}, picks = {}, bonus = {}, hearth = {}, both = [];
  for (const r of mine) {
    const n = Math.min(FULL, count(from.steps && from.steps[r.id]));
    if (!n) continue;
    steps[r.id] = n;
    for (const c of ['c1', 'c2']) {
      if (STEPS.indexOf(c) >= n) continue;
      const key = r.id + '.' + c, id = from.picks && from.picks[key];
      picks[key] = r[c].some((o) => o.id === id) ? id : r[c][0].id;
      if (Array.isArray(from.both) && from.both.includes(key)) both.push(key);
    }
    if (n >= RANKED && count(from.bonus && from.bonus[r.id])) bonus[r.id] = from.bonus[r.id];
  }
  for (const h of HEARTH) if (count(from.hearth && from.hearth[h.id])) hearth[h.id] = from.hearth[h.id];
  const follow = roadOf(from.follow);
  return { weapon: mine.length ? from.weapon : null, steps, picks, both, bonus, hearth,
    favored: favoredOf(from.favored) ? from.favored : null, expertise: expertiseOf(from.expertise) ? from.expertise : null, follow: follow && follow.weapon === from.weapon ? follow.id : null };
}

/** THE ROAD AUTO-SPEND WALKS on weapon type `weapon`, out of what the hero learned on it: the one the player chose (`follow`), else the one walked
    furthest, else the first offered. The server's twin is hr_talent_follow. */
export function followOf(weapon, mine) {
  const m = mine && typeof mine === 'object' ? mine : {}, chosen = roadOf(m.follow);
  if (chosen && chosen.weapon === weapon) return chosen.id;
  const first = FIRST_ROAD[weapon], walked = (id) => count(m.steps && m.steps[id]);
  return roadsOf(weapon).reduce((best, r) => (best === null || walked(r.id) > walked(best) || (walked(r.id) === walked(best) && r.id === first) ? r.id : best), null);
}

/** A hero's build on weapon type `weapon`, out of everything it has learned as the server holds it: { auto, weapons: { weapon: { steps, picks,
    both, bonus, follow } }, hearth, favored, expertise }. With `auto` on it follows a Road (followOf), with it off none. A weapon type with no Roads (or
    none learned) keeps the Hearth and the Favored Enemy. */
export const buildOn = (all, weapon) => {
  const mine = all && all.weapons && own(all.weapons, weapon) ? all.weapons[weapon] : {};
  return cleanBuild({ ...mine, weapon, hearth: all && all.hearth, favored: all && all.favored,
    expertise: all && expertiseOf(all.expertise) ? all.expertise : expertiseFor(weapon), follow: all && all.auto === true ? followOf(weapon, mine) : null });
};

export const spentRoad = (b) => sum(b.steps) + sum(b.bonus);
export const spentHearth = (b) => sum(b.hearth);
/* the ranks of the first thirty points: Bonus Ranks aside */
const plainHearth = (b) => Object.values(b.hearth).reduce((a, n) => a + Math.min(n, R.hearthMax), 0);
/* the Roads walked past `half` */
const deep = (b) => Object.keys(b.steps).filter((id) => b.steps[id] > R.half);
const vows = (b) => Object.keys(b.steps).filter((id) => b.steps[id] === FULL);

/** WHY THE NEXT STEP OF ROAD `id` CANNOT BE LEARNED at Level `level`, or null: { why, level? }. `why` is one of
    'done' | 'level' (needs `level`) | 'roads' (two are walked past the seventh step already) | 'points'. */
export function stepBlock(b, id, level) {
  const n = count(b.steps[id]), L = lv(level), far = deep(b);
  if (n >= FULL) return { why: 'done' };
  if (n >= R.half && !far.includes(id) && far.length) {
    if (far.length > 1) return { why: 'roads' };
    if (L < R.secondRoadLevel) return { why: 'level', level: R.secondRoadLevel };
  }
  if (n === VOW) {
    const need = vows(b).length ? R.secondVowLevel : R.vowLevel;
    if (L < need) return { why: 'level', level: need };
  }
  return spentRoad(b) < pointsAt(L).road ? null : { why: 'points' };
}
/** The same of one more Bonus Rank on Road `id` ('ranks': its nine ranks come first) and of one more rank on attribute `id` ('full': the
    thirty ranks are placed, so only a full attribute takes a point). */
export function bonusBlock(b, id, level) {
  if (count(b.steps[id]) < RANKED) return { why: 'ranks' };
  return spentRoad(b) < pointsAt(level).road ? null : { why: 'points' };
}
export function hearthBlock(b, id, level) {
  if (!attributeOf(id)) return { why: 'done' };
  if (count(b.hearth[id]) >= R.hearthMax ? false : plainHearth(b) >= R.hearthPoints) return { why: 'full' };
  return spentHearth(b) < pointsAt(level).hearth ? null : { why: 'points' };
}

/** Every reason build `b` is not one a hero of Level `level` could have learned step by step, as codes; empty = legal. The server refuses on
    the same rules (hr_talent_problem). */
export function buildProblems(b, level) {
  const out = [], L = lv(level), P = pointsAt(L), far = deep(b), sworn = vows(b);
  if (!b.weapon) out.push('weapon');
  if (spentRoad(b) > P.road) out.push('road_points');
  if (spentHearth(b) > P.hearth || plainHearth(b) > R.hearthPoints) out.push('hearth_points');
  if (far.length > 2 || (far.length === 2 && L < R.secondRoadLevel)) out.push('roads');
  if ((sworn.length && L < R.vowLevel) || (sworn.length > 1 && L < R.secondVowLevel)) out.push('vow_level');
  if (b.both.length > bothAt(L)) out.push('both');
  if (b.favored && L < R.favoredLevel) out.push('favored_level');
  return out;
}

/** The highest Level a build is judged at when none is named: a plan, a saved build, a share code (the server's c_plan_level). */
export const PLAN_LEVEL = 1000;
/** The Level build `b` could first be learned at. */
export function levelFor(b) {
  let lo = 1, hi = PLAN_LEVEL;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (buildProblems(b, mid).length) lo = mid + 1; else hi = mid; }
  return lo;
}

/** AUTO-SPEND: build `b` with every point Level `level` gives placed, a new build (`b` itself when nothing is placed). The followed Road first,
    its Vow from the Vow's Level, then the other two as far as the rules let each go (the seventh step; from Level 100 the first of them on to its
    last rank; never their Vows), then Bonus Ranks on the followed Road; the Hearth fills the Road's three attributes. A pick takes its own Road's
    `picks`. A Vow in ROAD_RULES.vowByHand is left to the player, and one point waits for it from the Vow's Level. What is learned already is never changed: a pick made by hand stays. */
export function autoSpend(b, level) {
  const main = roadOf(b.follow);
  if (!main || main.weapon !== b.weapon) return b;
  const L = lv(level), P = pointsAt(L), out = { ...b, steps: { ...b.steps }, picks: { ...b.picks }, bonus: { ...b.bonus }, hearth: { ...b.hearth } };
  let placed = 0;
  const byHand = R.vowByHand.includes(main.id), waits = () => (byHand && count(out.steps[main.id]) === VOW && L >= R.vowLevel ? 1 : 0);
  for (const r of [main, ...roadsOf(b.weapon).filter((x) => x !== main)]) {
    while (P.road - spentRoad(out) > (r === main ? 0 : waits()) && count(out.steps[r.id]) < (r === main && !byHand ? FULL : VOW) && !stepBlock(out, r.id, L)) {
      const n = count(out.steps[r.id]), kind = STEPS[n];
      if (kind === 'c1' || kind === 'c2') out.picks[r.id + '.' + kind] = r[kind][r.picks[kind === 'c1' ? 0 : 1]].id;
      out.steps[r.id] = n + 1;
      placed++;
    }
  }
  while (count(out.steps[main.id]) >= RANKED && P.road - spentRoad(out) > waits()) { out.bonus[main.id] = count(out.bonus[main.id]) + 1; placed++; }
  let left = P.hearth - spentHearth(out);
  for (const id of main.hearth) while (left > 0 && count(out.hearth[id]) < R.hearthMax && plainHearth(out) < R.hearthPoints) { out.hearth[id] = count(out.hearth[id]) + 1; left--; placed++; }
  for (let i = 0; left > 0; i++) {
    /* past the thirty: Bonus Ranks, one attribute after another over those that are full */
    const full = HEARTH.filter((h) => count(out.hearth[h.id]) >= R.hearthMax).sort((x, y) => out.hearth[x.id] - out.hearth[y.id]);
    if (!full.length) break;
    out.hearth[full[0].id]++; left--; placed++;
  }
  /* a pick may keep both of its Talents, free: the followed Road's first, then the others as they lie */
  out.both = b.both.slice();
  for (const r of [main, ...roadsOf(b.weapon).filter((x) => x !== main)]) for (const c of ['c1', 'c2']) {
    const key = r.id + '.' + c;
    if (out.both.length < bothAt(L) && own(out.picks, key) && !out.both.includes(key)) { out.both.push(key); placed++; }
  }
  return placed ? out : b;
}

const STANDING = new WeakMap();
/** THE BUILD THAT PLAYS at Level `level`: `b` with auto-spend's points placed (the server writes the same ones at the commit that credits the
    Level), `b` itself with no Road followed. Read once a build and Level: a settle asks every swing. */
export function standingBuild(b, level) {
  if (!b || !b.follow) return b;
  let at = STANDING.get(b);
  if (!at) STANDING.set(b, (at = new Map()));
  const L = lv(level);
  if (!at.has(L)) at.set(L, autoSpend(cleanBuild(b), L));
  return at.get(L);
}

/** Every effect build `b` gives, each { k, bp, type?, from } with `from` naming its row ('road:<id>', 'talent:<id>', 'vow:<id>', 'hearth:<id>', 'expertise:<id>'),
    whole and before any limit: what the window lists and grantsOf adds up. */
export function effectsOf(b) {
  const out = [], put = (list, n, from) => { for (const e of list) out.push({ k: e.k, bp: e.bp * n, ...(e.type ? { type: e.type } : {}), from }); };
  for (const r of roadsOf(b.weapon)) {
    const n = count(b.steps[r.id]);
    let ranks = 0;
    for (let i = 0; i < n; i++) {
      const s = STEPS[i];
      if (s === 'rank') { ranks++; continue; }
      if (s === 'vow') { put(r.vow.fx, 1, 'vow:' + r.vow.id); put(r.vow.cost, 1, 'vow:' + r.vow.id); continue; }
      const key = r.id + '.' + s;
      for (const o of r[s]) if (b.both.includes(key) || o.id === b.picks[key]) put(o.fx, 1, 'talent:' + o.id);
    }
    ranks += n >= RANKED ? bonusWorth(count(b.bonus[r.id])) : 0;
    if (ranks) put(r.rank, ranks, 'road:' + r.id);
    if (n >= TREE_SKILL_STEP && own(ALWAYS_ON, r.id)) put(ALWAYS_ON[r.id].fx, 1, 'always:' + ALWAYS_ON[r.id].id);
  }
  for (const h of HEARTH) if (count(b.hearth[h.id])) put([h.fx], hearthWorth(b.hearth[h.id]), 'hearth:' + h.id);
  const x = expertiseOf(b.expertise);
  if (x) put([x.fx], 1, 'expertise:' + x.id);
  return out;
}

/** A hero's own share of kind `k`, held to its limit (LIMITS). Only `taken` is reachable today: a club hero far
    past Level 300 on two whole Roads, every pick keeping both, with Defense as its Armor Expertise (37%). */
export const heldAt = (k, bp) => (own(LIMITS, k) && EFFECTS[k] && EFFECTS[k].to === 'self' ? Math.max(-LIMITS[k], bp) : bp);
const NO_GRANT = Object.freeze({ self: Object.freeze({}), types: null, roles: null, rolesBp: 0, allies: Object.freeze({}), foes: 0, walked: null });
const GRANTS = new WeakMap();
/** WHAT BUILD `b` GRANTS a hero, in whole hundredths of a percent, each kind added up and held to its own limit:
    { self: { effect: bp }, types: { ability type: bp } | null, roles: the Favored Enemy's | null, rolesBp, allies: { effect: bp }, foes: bp,
    walked: the Road steps learned, null with no Roads for the weapon in hand }.
    Read once a build (an object the caller never changes). */
export function grantsOf(b) {
  if (!b || typeof b !== 'object') return NO_GRANT;
  const hit = GRANTS.get(b);
  if (hit) return hit;
  const c = cleanBuild(b), self = {}, types = {}, allies = {};
  let foes = 0;
  const add = (o, k, bp) => { o[k] = (o[k] || 0) + bp; };
  for (const e of effectsOf(c)) {
    const row = EFFECTS[e.k];
    if (e.k === 'type') { for (const t of TYPE_READS[e.type]) add(types, t, e.bp); continue; }
    if (row.to === 'foes') { foes += e.bp; continue; }
    add(row.to === 'allies' ? allies : self, e.k, e.bp);
  }
  const whole = (o) => { for (const k of Object.keys(o)) { o[k] = heldAt(k, Math.round(o[k])); if (!o[k]) delete o[k]; } return Object.freeze(o); };
  const fav = favoredOf(c.favored);
  whole(types);
  const g = Object.freeze({ self: whole(self), types: Object.keys(types).length ? types : null, roles: fav ? fav.roles : null, rolesBp: fav ? fav.bp : 0,
    allies: whole(allies), foes: Math.round(foes), walked: c.weapon ? sum(c.steps) : null });
  GRANTS.set(b, g);
  return g;
}
