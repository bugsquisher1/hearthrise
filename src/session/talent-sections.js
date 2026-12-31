// ════════════════════════════════════════════════════════════════════════
// src/session/talent-sections.js — THE TALENTS: THE SERVER'S SECTION, READ SAFELY (supabase/migrations/1946-talent-roads.sql hr_talents_view).
//
// A reader, never an intent: the presses are src/session/talent-intents.js. The server holds what a hero has learned on EVERY weapon type, the
// Hearth and the Favored Enemy; src/core/roads.js holds the rules both sides read it by.
//   talentsOf(cs)               the section normalized, or null while the server sends none (the switch is off, or no hero)
//   buildOf(tl, weapon)         what the hero has learned on one weapon type with its Hearth (core/roads.js cleanBuild's shape)
//   pointsLeft(tl, weapon)      { road, hearth }: the points not spent yet, the Road Points on that weapon type
//   toPlace(cs)                 the points hero `cs`'s player has to place: none while Auto-Allocate follows a tree of the weapon in hand
//   leftOf(tl)                  how many the hero can spend as it stands: on the weapon in hand and in the Hearth
//   placedOf(tl)                where the points stand: { road id | 'hearth': points }
//   nextTalent(tl)              the choice or Vow the hero's Road comes to next: { name, level, now }, or null
//   buildsFrom(list)            the saved builds (hr_talent_builds' answer), normalized; useQuote(tl, b) what wearing one costs
// One parse an envelope: the section is replaced whole by each one.
// ════════════════════════════════════════════════════════════════════════
import { bothAt, buildOn, cleanBuild, pointsAt, spentHearth, spentRoad, grantsOf, standingBuild } from '../core/roads.js';
import { expertiseOf, FAVORED, FIRST_ROAD, ROAD_RULES, roadOf, STEPS } from '../data/roads.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const count = (v, or) => (Number.isInteger(v) && v >= 0 ? v : or);
const isWeapon = (w) => own(FIRST_ROAD, w);

/* THE NEXT RESET'S QUOTE (1063 hr_talent_reset_quote): { price, free ('level' | 'first' | 'premium' | null), paid (today's paid resets) }, or null when the server offers
   none today. The press sends the price back, only compared (quote_changed when it moved). */
const FREE_WHY = new Set(['level', 'first', 'premium', 'used', 'new']);
export const quoteFrom = (q) => (!isObj(q) || q.available !== true || !Number.isSafeInteger(q.price) || q.price < 0 ? null : { price: q.price, free: FREE_WHY.has(q.free) ? q.free : null, paid: count(q.paid_today, 0) });

function sectionOf(sec) {
  if (!isObj(sec) || sec.live !== true) return null;
  const level = Math.max(1, count(sec.level, 1)), P = isObj(sec.points) ? sec.points : {}, at = pointsAt(level);
  return {
    live: true, level, auto: sec.auto === true, asks: sec.asks === true, refunded: count(sec.refunded, 0),
    hand: isWeapon(sec.hand) ? sec.hand : null,
    points: { road: count(P.road, at.road), hearth: count(P.hearth, at.hearth), both: count(P.both, bothAt(level)) },
    weapons: isObj(sec.weapons) ? sec.weapons : {}, hearth: isObj(sec.hearth) ? sec.hearth : {},
    favored: FAVORED.some((f) => f.id === sec.favored) ? sec.favored : null, expertise: expertiseOf(sec.expertise) ? sec.expertise : null,
    made: isObj(sec.made) ? sec.made : {}, active: count(sec.active, null), builds: count(sec.builds, 0),
    reset: quoteFrom(sec.reset), on: new Map(),
  };
}

const PARSED = new WeakMap();
/** Hero `cs`'s Talents as the server holds them, or null. */
export function talentsOf(cs) {
  const sec = cs && typeof cs.read === 'function' ? cs.read('talents') : null;
  if (!isObj(sec)) return null;
  if (!PARSED.has(sec)) PARSED.set(sec, sectionOf(sec));
  return PARSED.get(sec);
}
/** What is learned on weapon type `weapon` (none: the Hearth alone), as the rules read it. */
export function buildOf(tl, weapon) {
  if (!tl.on.has(weapon)) tl.on.set(weapon, buildOn(tl, weapon));
  return tl.on.get(weapon);
}
/** The Critical Chance hero `cs`'s Talents add with the weapon in its hand at `level`, in percent (the fight adds it to its gear's, src/core/hunt/amount.js critChancePm). */
export function talentCritPct(cs, level) {
  const tl = talentsOf(cs);
  return tl ? (grantsOf(standingBuild(buildOf(tl, tl.hand), level)).self.crit || 0) / 100 : 0;
}
export function pointsLeft(tl, weapon) {
  const b = buildOf(tl, weapon);
  return { road: isWeapon(weapon) ? Math.max(0, tl.points.road - spentRoad(b)) : 0, hearth: Math.max(0, tl.points.hearth - spentHearth(b)) };
}
export const leftOf = (tl) => { const l = pointsLeft(tl, tl.hand); return l.road + l.hearth; };
export function toPlace(cs) {
  const tl = talentsOf(cs);
  return !tl || !tl.hand || (tl.auto && buildOf(tl, tl.hand).follow) ? 0 : leftOf(tl);
}
/** Every point spent, on every weapon type and in the Hearth: what a reset gives back. */
export const spentAll = (tl) => Object.keys(tl.weapons).filter(isWeapon).reduce((n, w) => n + spentRoad(buildOf(tl, w)), spentHearth(buildOf(tl, null)));

/** What wearing saved build `b` costs now, as the server prices it (1946 hr_talent_use_quote): free when the server says it is finished (`used`), under the
    free Levels, and for the first few of each weapon type, else a reset; null when no reset is offered today. */
export function useQuote(tl, b) {
  if (b.used) return { price: 0, free: 'used' };
  if (tl.reset && tl.reset.free === 'level') return tl.reset;
  return newLeft(tl, b.weapon) > 0 ? { price: 0, free: 'new' } : tl.reset;
}
/** How many new builds of `weapon` are still free. */
export const newLeft = (tl, weapon) => Math.max(0, ROAD_RULES.newBuildsFree - count(tl.made[weapon], 0));

/** The saved builds, each { id, name, weapon, used (free to go back to now), learned (worn before), unspent (points it would leave), active, build }. */
export function buildsFrom(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((b) => isObj(b) && Number.isInteger(b.id) && isWeapon(b.weapon)).map((b) => ({ id: b.id, name: typeof b.name === 'string' && b.name ? b.name : null, weapon: b.weapon, used: b.used === true, learned: b.learned === true, unspent: count(b.unspent, 0), active: b.active === true,
    build: cleanBuild({ ...(isObj(b.build) ? b.build : {}), weapon: b.weapon, hearth: b.hearth }) }));
}

/** Where every point stands: { road id: points, hearth: points }, on every weapon type. */
export function placedOf(tl) {
  const out = { hearth: spentHearth(buildOf(tl, null)) };
  for (const w of Object.keys(tl.weapons).filter(isWeapon)) { const b = buildOf(tl, w); for (const id of Object.keys(b.steps)) out[id] = b.steps[id] + (b.bonus[id] || 0); }
  return out;
}
/* the Road a hero is on: the one it follows, else the one it has walked furthest, else the first it is offered */
const roadOn = (b, hand) => b.follow || Object.keys(b.steps).sort((x, y) => b.steps[y] - b.steps[x])[0] || FIRST_ROAD[hand];
/** That Road and how far it is walked, { id, at }, or null with no weapon that has one. */
export function roadNow(tl) { const b = tl.hand ? buildOf(tl, tl.hand) : null, id = b && roadOn(b, tl.hand); return id && roadOf(id) ? { id, at: b.steps[id] || 0 } : null; }
/** What the hero's Road comes to next that is a choice or its Vow: { name, level (the Level its points are enough at), now }, or null. */
export function nextTalent(tl) {
  if (!tl.hand) return null;
  const b = buildOf(tl, tl.hand), id = roadOn(b, tl.hand), r = roadOf(id), at = b.steps[id] || 0, k = STEPS.findIndex((kind, i) => i >= at && kind !== 'rank');
  if (k < 0) return null;
  const vow = STEPS[k] === 'vow', need = spentRoad(b) + k + 1 - at, o = vow ? null : r[STEPS[k]];
  let level = Math.max(tl.level, vow ? ROAD_RULES.vowLevel : 1);
  while (pointsAt(level).road < need) level++;
  return { name: vow ? r.vow.n : o[r.picks[STEPS[k] === 'c1' ? 0 : 1]].n, level, now: level <= tl.level };
}
