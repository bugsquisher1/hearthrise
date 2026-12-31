// ════════════════════════════════════════════════════════════════════════
// src/session/danger-sections.js — THE DANGER SCALE AS THE SERVER PROJECTS IT (the `danger` section; 1056-danger-scale.sql hr_danger_view).
//
//   dangerOf(cs)          { risk, limit, held: { hunt: step }, deepest: { hunt: step }, deaths: { hunt: { step, at } }, playing: null | { hunt, from, risk,
//                         start, step, cool, limit } }, or null when the server
//                         sent none. `risk` is the plan's stance (null: none, the tier path); `playing.from` the stance the open hunt froze,
//                         `playing.risk` the stance it stands at now (a death settles it one notch safer). `limit` the plan's Depth Limit and
//                         `playing.limit` the one the open hunt froze; `deepest` the deepest step ever held on a ground, `deaths` its last death.
//                         `party` { hunt: { open, held } }, in a party only: the step the whole party opens at there, and the step it last held
//                         with every seat there where that decides it, else null (1995-full-party-start.sql)
//   nextOpen(d, hunt)     { open, held } of the next hunt there with every seat, the server's; null outside a party
//   riskOn(cs, hunt)      whether a hero can die there, by the stance the server keeps for it: 'bold' once the plan's Depth Limit is past SAFE_DEPTH, else 'steady'
//                         (3600-one-depth-rule.sql); null off the scale or with no section
//   limitOn(cs, hunt)     the Depth Limit the next hunt there starts under, null as riskOn: the plan's, but SAFE_DEPTH on a ground this hero never hunted until
//                         the player sets one on its page (choseLimit; reviewed 2026-12-30: 50, set for one ground, went along to the next without a word)
//   onScale(hunt)         the ground plays the scale (src/data/danger.js DANGER_GROUNDS); everywhere else the tier path is unchanged
//   depthOf(hunt, step)   { depth, of }: the step as "Depth N of 20" on the ground's band (src/core/bands.js depthAt: cut evenly in absolute steps, 12-targets.md 3.1), never the raw step (Tyler 2026-11-22: "is it going
//                         to be easy for players to understand?"); null off the scale or for a step that is not a number
//   depthNow(playing)     the open hunt's { depth, of }: `of` is the Depth Limit it froze
//   depthsOn(risk, limit)  how many Depths a hunt may reach under that limit, held to SAFE_DEPTH on a stance that breaks a fight off
//   recordsOf(heroes, hunt)       { best, death }: the deepest Depth the party has held (the lowest of its own heroes' deepest) and its latest death { depth, at }
//   heldAtTop(d, hunt)    the server's held step on that ground is its band's top (12-targets.md 3.2: outgrown)
//   nextScaleGround(hunt) { hunt, name } of the next open ground on the scale (the lowest band start over this one's), or null
//
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6): nothing here is a gate the server trusts, and a missing section
// reads as unknown (null), never a default.
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS, RISKS, DEPTHS, DEFAULT_RISK, DEEP, DEPTH_LIMIT, SAFE_DEPTH, depthLimitOk } from '../data/danger.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { depthAt } from '../core/bands.js';
import { t } from '../data/player-text.js';

const ID = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const step = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const stance = (v) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(RISKS, v) ? v : null);
const SEEN = new WeakMap();

/** The stances, safest first (the picker's order). */
export const STANCE_IDS = Object.freeze(Object.keys(RISKS));

/** Does this ground play the Danger scale? */
export function onScale(hunt) {
  return typeof hunt === 'string' && Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, hunt);
}

/** A step as depth on its ground's band: { depth, of }, depth held to 1..of (a step under the floor reads Depth 1). The band is cut evenly in
    absolute steps (src/core/bands.js depthAt, lane/foundations-block: the one home the edge's drop-rate.js reads too). */
export function depthOf(hunt, s) {
  if (!onScale(hunt) || step(s) === null) return null;
  const depth = depthAt(hunt, s), past = s - DANGER_GROUNDS[hunt].topStep, half = DEEP.stepsPerDepth;
  if (depth === null) return null;
  /* past the ground's top a Depth is DEEP.stepsPerDepth steps, half up as depthAt cuts the ones before it */
  const deep = past > 0 ? Math.min(DEPTH_LIMIT.max, DEPTHS + Math.floor((2 * past + half) / (2 * half))) : depth;
  return { depth: deep, of: deep > DEPTHS ? DEPTH_LIMIT.max : DEPTHS };
}

/** The Depths a hunt on a scale ground may reach on `risk` under Depth Limit `limit` (src/core/hunt/danger.js deepestStep, read as a Depth; tests/danger-client.mjs
    holds the two as one). */
export const depthsOn = (risk, limit) => { const to = depthLimitOk(limit) ? limit : DEPTH_LIMIT.start; return stance(risk) && RISKS[risk].breakOff === false ? to : Math.min(to, SAFE_DEPTH); };

/** Where the open hunt stands: { depth, of }, or null. */
export function depthNow(playing) {
  const at = playing ? depthOf(playing.hunt, playing.step) : null;
  return at && { depth: at.depth, of: Math.max(at.depth, depthsOn(playing.risk, playing.limit)) };
}

/** THE PARTY'S RECORD ON A GROUND, over the heroes of this account that would go: the deepest held is the lowest of their deepest (null while one has none), the
    last death the latest of theirs. */
export function recordsOf(heroes, hunt) {
  const all = heroes.map((cs) => dangerOf(cs)).filter(Boolean);
  if (!all.length || !onScale(hunt)) return { best: null, death: null };
  const deep = all.map((d) => depthOf(hunt, d.deepest[hunt])), died = all.map((d) => d.deaths[hunt]).filter(Boolean).sort((a, b) => b.at - a.at)[0];
  return { best: deep.every(Boolean) ? Math.min(...deep.map((x) => x.depth)) : null, death: died ? { depth: depthOf(hunt, died.step).depth, at: died.at } : null };
}

/** THE TOP OF THE GROUND (12-targets.md 3.2; lane/r10-more-grounds): the hero's held step on `hunt` (the server's, `held`) stands at the
    band's top, depth 20. The engine climbs no step past it and pays no more there, so a company held there has outgrown the ground. */
export function heldAtTop(d, hunt) {
  return !!d && onScale(hunt) && step(d.held[hunt]) !== null && d.held[hunt] >= DANGER_GROUNDS[hunt].topStep;
}

/** The Depth Limit of a hunt, for a "Depth Limit" row: its number, or the side of SAFE_DEPTH it is on where the server tells only the stance (another player's
    hunt). `plays`: { risk, limit? }. '' with none told. */
export const limitWord = (plays) => (!plays || !plays.risk ? '' : Number.isInteger(plays.limit) ? String(plays.limit) : t(plays.risk === 'bold' ? 'hunts.limit_over' : 'hunts.limit_upto', { n: SAFE_DEPTH }));

/** "Past Depth 25" for a hunt that may go where a hero can die, else ''. */
export const pastWord = (risk) => (risk === 'bold' ? t('hunts.past_depth', { n: SAFE_DEPTH }) : '');

/** THE NEXT SCALE GROUND after `hunt`: of the OPEN grounds the scale opens on (hunts.js, not staged), the one whose band starts at the lowest
    Level over this one's start. Derived, never a typed chain, so a ground added to DANGER_GROUNDS joins the road by itself. Null at the end. */
export function nextScaleGround(hunt) {
  const from = onScale(hunt) && HUNT_INDEX[hunt] ? HUNT_INDEX[hunt].band[0] : null;
  if (from === null) return null;
  let best = null;
  for (const id of Object.keys(DANGER_GROUNDS)) {
    const h = HUNT_INDEX[id];
    if (!h || h.staged === true || !Array.isArray(h.band) || !(h.band[0] > from)) continue;
    if (!best || h.band[0] < best.band[0] || (h.band[0] === best.band[0] && id < best.id)) best = h;
  }
  return best ? { hunt: best.id, name: best.name } : null;
}

/** The `danger` section, bounded; null when the server sent none. */
export function dangerOf(cs) {
  const raw = cs && typeof cs.read === 'function' ? cs.read('danger') : undefined;
  return parseDanger(raw);
}

/** The stance this hero plays on a scale ground, the server's (none = the default), or null off the scale or before the section comes. */
export function riskOn(cs, hunt) {
  const d = onScale(hunt) ? dangerOf(cs) : null;
  return d ? (heldSafe(cs, d, hunt) ? DEFAULT_RISK : d.risk || DEFAULT_RISK) : null;
}

/* a deep limit is a choice made for one ground: a ground with no record of this hero starts at SAFE_DEPTH */
const CHOSEN = new WeakMap();
const heldSafe = (cs, d, hunt) => d.limit > SAFE_DEPTH && CHOSEN.get(cs) !== hunt && !(d.playing && d.playing.hunt === hunt)
  && ![d.held, d.deepest, d.deaths].some((o) => Object.hasOwn(o, hunt));
/** The player set the Depth Limit on `hunt`'s own page: it stands there as set. */
export const choseLimit = (cs, hunt) => { if (cs && hunt) CHOSEN.set(cs, hunt); };

/** The Depth Limit this hero's next hunt on a scale ground starts under, or null off the scale or before the section comes. */
export function limitOn(cs, hunt) {
  const d = onScale(hunt) ? dangerOf(cs) : null;
  return d ? (heldSafe(cs, d, hunt) ? SAFE_DEPTH : d.limit) : null;
}

/** Where the whole party opens on `hunt` the next time: { open, held }, or null outside a party, on a ground the hero never held a step on and while every
    seat hunts there. */
export function nextOpen(d, hunt) {
  return d && Object.hasOwn(d.party, hunt) ? d.party[hunt] : null;
}

/** The same read over a raw section object. */
export function parseDanger(raw) {
  if (!isObj(raw)) return null;
  const had = SEEN.get(raw);
  if (had) return had;
  const steps = (o) => Object.freeze(Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([k, v]) => ID.test(k) && step(v) !== null)));
  const deaths = Object.fromEntries(Object.entries(isObj(raw.deaths) ? raw.deaths : {}).filter(([k, v]) => ID.test(k) && Array.isArray(v) && step(v[0]) !== null && step(v[1]) !== null)
    .map(([k, v]) => [k, Object.freeze({ step: v[0], at: v[1] })]));
  const limit = (v) => (depthLimitOk(v) ? v : DEPTH_LIMIT.start);
  const party = {};
  if (isObj(raw.party)) for (const [k, v] of Object.entries(raw.party)) if (ID.test(k) && isObj(v) && step(v.open) !== null) party[k] = Object.freeze({ open: v.open, held: step(v.held) });
  const p = raw.playing;
  const playing = isObj(p) && ID.test(String(p.hunt)) && stance(p.from) && step(p.step) !== null
    ? Object.freeze({ hunt: p.hunt, from: p.from, risk: stance(p.risk) || p.from, start: step(p.start), step: p.step, cool: step(p.cool) || 0, limit: limit(p.limit) })
    : null;
  const out = Object.freeze({ risk: stance(raw.risk), limit: limit(raw.limit), held: steps(raw.held), deepest: steps(raw.deepest), deaths: Object.freeze(deaths), party: Object.freeze(party), playing });
  SEEN.set(raw, out);
  return out;
}
