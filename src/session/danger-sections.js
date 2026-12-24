// ════════════════════════════════════════════════════════════════════════
// src/session/danger-sections.js — THE DANGER SCALE AS THE SERVER PROJECTS IT (the `danger` section; 1056-danger-scale.sql hr_danger_view).
//
//   dangerOf(cs)          { risk, held: { hunt: step }, playing: null | { hunt, from, risk, start, step, cool } }, or null when the server
//                         sent none. `risk` is the plan's stance (null: none, the tier path); `playing.from` the stance the open hunt froze,
//                         `playing.risk` the stance it stands at now (a death settles it one notch safer).
//                         `party` { hunt: { open, held } }, in a party only: the step the whole party opens at there, and the step it last held
//                         with every seat there where that decides it, else null (1995-full-party-start.sql)
//   nextOpen(d, hunt)     { open, held } of the next hunt there with every seat, the server's; null outside a party
//   riskOn(cs, hunt)      the Risk this hero plays on a scale ground (the server's plan; no pick = the default); null off the scale or with no section
//   onScale(hunt)         the ground plays the scale (src/data/danger.js DANGER_GROUNDS); everywhere else the tier path is unchanged
//   depthOf(hunt, step)   { depth, of }: the step as "Depth N of 20" on the ground's band (src/core/bands.js depthAt: cut evenly in absolute steps, 12-targets.md 3.1), never the raw step (Tyler 2026-11-22: "is it going
//                         to be easy for players to understand?"); null off the scale or for a step that is not a number
//   heldAtTop(d, hunt)    the server's held step on that ground is its band's top (12-targets.md 3.2: outgrown)
//   nextScaleGround(hunt) { hunt, name } of the next open ground on the scale (the lowest band start over this one's), or null
//
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6): nothing here is a gate the server trusts, and a missing section
// reads as unknown (null), never a default.
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS, RISKS, DEPTHS, DEFAULT_RISK } from '../data/danger.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { depthAt } from '../core/bands.js';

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
  const depth = depthAt(hunt, s);
  return depth === null ? null : { depth, of: DEPTHS };
}

/** THE TOP OF THE GROUND (12-targets.md 3.2; lane/r10-more-grounds): the hero's held step on `hunt` (the server's, `held`) stands at the
    band's top, depth 20. The engine climbs no step past it and pays no more there, so a company held there has outgrown the ground. */
export function heldAtTop(d, hunt) {
  return !!d && onScale(hunt) && step(d.held[hunt]) !== null && d.held[hunt] >= DANGER_GROUNDS[hunt].topStep;
}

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

/** The Risk this hero plays on a scale ground, the server's (no pick = the default), or null off the scale or before the section comes. */
export function riskOn(cs, hunt) {
  const d = onScale(hunt) ? dangerOf(cs) : null;
  return d ? d.risk || DEFAULT_RISK : null;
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
  const held = {};
  if (isObj(raw.held)) for (const [k, v] of Object.entries(raw.held)) if (ID.test(k) && step(v) !== null) held[k] = v;
  const party = {};
  if (isObj(raw.party)) for (const [k, v] of Object.entries(raw.party)) if (ID.test(k) && isObj(v) && step(v.open) !== null) party[k] = Object.freeze({ open: v.open, held: step(v.held) });
  const p = raw.playing;
  const playing = isObj(p) && ID.test(String(p.hunt)) && stance(p.from) && step(p.step) !== null
    ? Object.freeze({ hunt: p.hunt, from: p.from, risk: stance(p.risk) || p.from, start: step(p.start), step: p.step, cool: step(p.cool) || 0 })
    : null;
  const out = Object.freeze({ risk: stance(raw.risk), held: Object.freeze(held), party: Object.freeze(party), playing });
  SEEN.set(raw, out);
  return out;
}
