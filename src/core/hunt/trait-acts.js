// ============================================================
// src/core/hunt/trait-acts.js — A TRAIT THAT DOES SOMETHING (systems, feat/traits-eight, 2026-12-24): the Traits whose rule is no percent
// on a blow. A row of src/data/traits.js with `does` names one of these; `amounts` is what each rank is worth, in the act's own unit.
//
//   wide       an area ability's outer ring: monsters 1 tile past its shape take `amount`% of its hit. Damage only: no status, no push, no
//              mana, no leech of the move's own (abilities.js effect). A row's maxHits counts its own shape alone
//   linger     the bleeds, burns and poisons the hero lays last `amount`% longer (status.js applyStatus, `lg` on the stack); the last,
//              cut-short tick lands its share, so the damage grows by the same percent the time does
//   give_back  a heal or a shield the hero casts on another hero heals the caster for `amount`% of what landed (heal-rules.js giveBack)
//   overheal   what a hero's heal on the wearer has past full health becomes a shield, up to `amount`% of its max health
//   crust      `amount`% of the damage the hero's own blows deal becomes a shield on it, up to `capPct`% of its max health
//   repeat     every `amount`-th basic shot that lands looses another at the same target, on ammo of its own (damage.js spareShot)
//
// THE TRIGGER RULES (the Trait audit, approved 2026-12-24). Only what a hero does itself sets one off: a basic attack, an ability, a heal or a
// shield it casts. What an act does sets off nothing: its blow carries `act`, and the seams that would answer a blow (a reaction, a leech,
// a crust, a count) read it. A status tick never leeches and never builds a crust. AN ACT'S SHIELD (shieldBy null, shields.js growShield)
// never stands in for a cast one: it grows only on a hero with no cast shield, and a cast shield lands over it.
//
// Counts and remainders are on the hero's cooldowns ('~n:<act>'), persisted with them, so a viewed and a closed hunt act on the same blow.
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { covers } from './shapes.js';

const NO_ACT = Object.freeze({ id: null, n: 0, cap: 0 });

/** Hero `u`'s worn act `does`: { id (the Trait), n (its rank's amount), cap }, or one of nothing (n 0). The boundary writes them (trait-rules.js syncTraits). */
export const actOf = (u, does) => (u && u.traitRules && u.traitRules.acts && u.traitRules.acts[does]) || NO_ACT;

/** Is (x, y) one tile past placed shape `s`: outside it, beside a tile it covers. */
export function justPast(s, x, y) {
  if (covers(s, x, y)) return false;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && covers(s, x + dx, y + dy)) return true;
  return false;
}

/* the statuses `linger` stretches: what a hero lays that hurts over time. An Echo is one late hit, not a burn */
const LINGERS = Object.freeze(['bleed', 'poison', 'burning', 'pot_fire', 'burning_ground']);
/** How long hero `src`'s stack of `row` runs when its plain time is `ms`. */
export function lastsFor(src, row, ms) {
  const { n } = LINGERS.includes(row.id) ? actOf(src, 'linger') : NO_ACT;
  return n ? ms + Math.floor((ms * n) / 100) : ms;
}

/** COUNT ONE on act `key` of hero `u`, never past `every`; answers whether the count stands there. */
export function countTo(u, key, every) {
  const k = '~n:' + key, was = u.cds && Number.isInteger(u.cds[k]) ? u.cds[k] : 0, n = Math.min(every, was + 1);
  if (n !== was) u.cds = Object.assign({}, u.cds || {}, { [k]: n });
  return n >= every;
}
/** Act `key`'s count back to 0. */
export const countOff = (u, key) => { u.cds = Object.assign({}, u.cds || {}, { ['~n:' + key]: 0 }); };

/** `n` percent of `amount` for hero `u`, whole, its thousandths kept on act `key` for the next time. */
export function shareOf(u, key, amount, n) {
  const k = '~n:' + key, was = u.cds && Number.isInteger(u.cds[k]) ? u.cds[k] : 0, all = Math.floor(amount * n * 10) + was;
  u.cds = Object.assign({}, u.cds || {}, { [k]: all % 1000 });
  return Math.floor(all / 1000);
}
