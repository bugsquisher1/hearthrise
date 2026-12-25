// ════════════════════════════════════════════════════════════════════════
// src/shell/action-tests.js — WHICH CONDITIONS FIT AN ACTION, so Configure Action never offers one that can't happen there.
//
//   testsFor      the tests the window lists for the action: "Targets Hit" only for what can hit more than one, "Target Is Weak to This" only for
//                 what strikes, "Target Resists Party Attacks" only for what takes resistances away
//   subjectsFor   whose or what a test may name: "This Item" only where the slot spends one, "on Healed Ally" only for a heal or a ward
//   topOf         the most a count can read there: an ability that hits 3 at most is never set to wait for 4
// What a slot already holds is always listed, so a saved condition is never shown as another one. Display only: the server and the engine take them all.
// PURE. No DOM, no clock.
// ════════════════════════════════════════════════════════════════════════
import { offeredMetrics } from '../data/condition-metrics.js';
import { ABILITIES } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { areaTopOf, strikes } from '../core/hunt/conditions.js';

const rowOf = (a) => (a && a.type === 'ability' ? ABILITIES[a.id] || null : null);
/* does the slot spend an item of its own: a food, a drink, one named ammo, a spell's rune? */
const spends = (a) => a.type === 'consume' || (a.type === 'attack_with_item' && a.id !== 'loaded') || !!(rowOf(a) && rowOf(a).rune);
const FITS = Object.freeze({
  enemies_in_aoe: (a) => areaTopOf({ action: a }, null) > 1,
  target_weak: strikes,
  target_resists: strikes,
  target_resists_party: (a) => { const st = rowOf(a) && STATUSES[rowOf(a).status]; return !!st && st.bares === true; },
});
const SUBJECT_FITS = Object.freeze({
  item_qty: (a, k) => k !== 'item' || spends(a),
  effect_missing: (a, k) => k !== 'ally' || ['ally', 'party'].includes((rowOf(a) || {}).target),
});

/** Can condition test `id` ever tell anything on action `a`? (No action picked yet: any.) */
export const fitsAction = (id, a) => !a || !a.id || !FITS[id] || FITS[id](a);
/** The tests action `a` offers, with `now`, the one its line holds. */
export const testsFor = (a, now) => offeredMetrics().filter((m) => m.id === now || fitsAction(m.id, a));
/** The subjects test `m` offers on action `a`, with `now`, the one its line holds. */
export const subjectsFor = (m, a, now) => Object.keys(m.subject || {}).filter((k) => k === now || !a || !a.id || !SUBJECT_FITS[m.id] || SUBJECT_FITS[m.id](a, k));
/** The range of test `m` on action `a`: a count of targets hit ends at the most it can hit. */
export const rangeFor = (m, a) => (m.id === 'enemies_in_aoe' && a && a.id ? [m.range[0], Math.min(m.range[1], areaTopOf({ action: a }, null))] : m.range);

/** The conditions of `conds` that still say something on action `a`, a count of targets hit brought down to the most `a` can hit. */
export function fitConditions(conds, a) {
  return conds.filter((c) => fitsAction(c.metric, a) && !(c.subject && SUBJECT_FITS[c.metric] && !SUBJECT_FITS[c.metric](a, c.subject)))
    .map((c) => (c.metric === 'enemies_in_aoe' && c.value > areaTopOf({ action: a }, null) ? { ...c, value: areaTopOf({ action: a }, null) } : c));
}
