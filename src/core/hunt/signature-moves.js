// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/signature-moves.js — THE SIGNATURES THAT CHANGE A MOVE ITSELF: the Chain Scythe's, the Javelin's and the Grimoire's
// (src/data/signatures.js #56 to #62; Tyler, 2026-12-25: "i kind of like all 6"). A rule that is no reaction, read off the worn Signature:
//
//   follows   (Hobb's Come-Along) `move` swings by itself `ms` after a cast of `of` landed, for its hit alone (plainOf: no status, no cooldown cut): no mana, no lane, no rune, and its own cooldown neither read nor
//             started. The wait is a clock on the wearer's cooldowns ('~f:<id>'), persisted with them, so a settle cut between the two keeps the swing.
//   skewers   (The Old Splinter) `of`'s moves fly on through every enemy in a line `len` tiles long: the row is that line wherever it is read
//             (talent-rows.js shapeNow), so the bar counts and aims the shape the cast lands.
//   also      (Next of Kin, The Hag's Long List) a cast of `of` lands as well `to` the nearest other enemy within `r` tiles of its target, one without the
//             curse before one that has it, or to every enemy the wearer has cursed (an Affliction of its own).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ════════════════════════════════════════════════════════════════════════
import { isMove } from '../../data/abilities.js';
import { SIGNATURES } from '../../data/signatures.js';
import { STATUSES } from '../../data/statuses.js';
import { cheb, dist2 } from './grid.js';

const sigOf = (u) => (u && typeof u.signature === 'string' && Object.prototype.hasOwnProperty.call(SIGNATURES, u.signature) ? SIGNATURES[u.signature] : null);
const clockKey = (u) => '~f:' + u.signature;
const holds = (m, ok) => Array.isArray(m.statuses) && m.statuses.some((s) => s.left > 0 && ok(s));

/** Hero `u`'s cast of `row` has landed at `atMs`: the move its Signature sends after it is on its way. */
export function sendAfter(u, row, atMs) {
  const f = (sigOf(u) || {}).follows;
  if (f && isMove(row.id, f.of)) u.cds = Object.assign({}, u.cds || {}, { [clockKey(u)]: atMs + f.ms });
}
/** What follows on hero `u` at `atMs` ({ move, pm: its share of the move's own strength }), taken off its clock, or null. */
export function followDue(u, atMs) {
  const f = (sigOf(u) || {}).follows, at = f && u.cds ? u.cds[clockKey(u)] : undefined;
  if (!Number.isInteger(at) || at > atMs) return null;
  u.cds = Object.assign({}, u.cds);
  delete u.cds[clockKey(u)];
  return f;
}

const PLAIN = new WeakMap();
/** Ability row `row` as a Signature sends it: its hit alone, no status left and no cooldown cut. */
export function plainOf(row) {
  if (!PLAIN.has(row)) { const { status, hastens, ...hit } = row; PLAIN.set(row, Object.freeze(hit)); }
  return PLAIN.get(row);
}
/** How long status `id` laid by hero `u` runs, `ms` by itself: a pull's mark as long as the Signature keeps it. */
export function keptFor(u, id, ms) {
  const k = (sigOf(u) || {}).keeps;
  return k && k.status === id ? Math.max(k.ms, ms) : ms;
}

const LONG = new WeakMap();
/** Ability row `row` as hero `u`'s Signature makes it fly: a line through all it passes, or the row itself. `skewers` on it names the ms its flight takes on screen. */
export function skewered(u, row) {
  const s = (sigOf(u) || {}).skewers;
  if (!s || !row || !s.of.includes(row.id)) return row;
  let long = LONG.get(row);
  if (!long) LONG.set(row, (long = Object.freeze({ ...row, target: 'line', len: s.len, maxHits: s.len, skewers: s.ms })));
  return long;
}

/** Who else hero `u`'s cast of `row` on `t` lands on, of the enemies in the fight (`foes`), in the order it reaches them. */
export function alsoOn(u, row, t, foes) {
  const a = (sigOf(u) || {}).also;
  if (!a || !a.of.includes(row.id)) return [];
  const others = foes.filter((m) => m !== t && m.alive === true).sort((x, y) => (dist2(x, t) - dist2(y, t)) || (x.id - y.id));
  if (a.to === 'cursed') return others.filter((m) => holds(m, (s) => s.src === u.id && STATUSES[s.s] && STATUSES[s.s].affliction === true));
  const near = others.filter((m) => cheb(m, t) <= a.r), next = near.find((m) => !holds(m, (s) => s.s === row.status)) || near[0];
  return next ? [next] : [];
}
