// ============================================================
// src/core/hunt/spirit-blades.js — WHERE A HERO'S BLADES ARE (src/data/spirit-blades.js)
//
// A hero that holds Spirit Blades has `count` of them (`u.blades`, from its worn weapon at every boundary: combat-sim.js syncUnit). Each is
// HOME, circling the hero, or AWAY until an instant kept on the hero's persisted clocks (`cds`, '~b:0'..), so a hunt cut between two casts
// and a closed browser read the same blades. No draw, no clock of its own.
//
// PURE ESM, dual-runtime.
// ============================================================

import { SPIRIT_BLADES } from '../../data/spirit-blades.js';

const KEY = '~b:';
const until = (u, i) => (u.cds && Number.isInteger(u.cds[KEY + i]) ? u.cds[KEY + i] : 0);

/** How many of hero `u`'s blades circle it at `atMs` (0 for a hero that holds none). */
export function bladesHome(u, atMs) {
  if (!(u.blades > 0)) return 0;
  let n = 0;
  for (let i = 0; i < u.blades; i++) if (!(until(u, i) > atMs)) n++;
  return n;
}

/** How many are out at `atMs`. */
export const bladesAway = (u, atMs) => (u.blades > 0 ? u.blades - bladesHome(u, atMs) : 0);

/** What the blades at home take off the damage `u` takes, permille. */
export const bladeGuardPm = (u, atMs) => (u.blades > 0 ? bladesHome(u, atMs) * SPIRIT_BLADES.guardPm : 0);

/** `n` blades leave `u` until `atMs + ms`: those at home first, then (a Counter, cast with none to spare) the ones already out. */
export function sendBlades(u, n, atMs, ms) {
  if (!(u.blades > 0) || !(n > 0)) return;
  const order = [...Array(u.blades).keys()].sort((a, b) => Number(until(u, a) > atMs) - Number(until(u, b) > atMs) || a - b);
  u.cds = Object.assign({}, u.cds || {}, Object.fromEntries(order.slice(0, n).map((i) => [KEY + i, atMs + ms])));
}

/** Every blade away is home now. Answers how many came. */
export function callBlades(u, atMs) {
  const n = bladesAway(u, atMs);
  if (n) u.cds = Object.fromEntries(Object.entries(u.cds).filter(([k]) => !k.startsWith(KEY)));
  return n;
}
