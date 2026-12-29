// ============================================================
// src/core/hunt/two-parties.js — TWO PARTIES IN ONE HUNT (Tyler 2026-12-29: "exploring versions of the same grounds with 2 parties")
//
// Two players bring up to four heroes each to one instance. It stands while more than PARTY.accountMax heroes of two or more accounts are
// in the world; every rule here answers exactly what the one-party rule does otherwise, so a hunt of four draws and pays to the bit as before.
//
//   THE PULL     grows with the heroes past four as it does up to four (danger.js formulaBasePull, pullMaxFor).
//   THE PAY      a kill is split between the PARTIES by the damage each has dealt lately, then evenly inside a party (partsOf): a stronger
//                party that hunts with a weaker one keeps what it earns. Level XP, coin and every drop roll read the one split.
//   THE HOLD     each party's own tank holds, half the pull each (targeting.js holdersOf).
//
// `dealt` is a hero's damage to monsters, halved at every pull (rewards walk, hunt-rewards.js), so a party that joins halfway counts as it
// fights within a few pulls. `acct` is the account in the member's key (combat-sim.js syncUnit), never persisted.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { PARTY } from '../../data/party.js';
import { isHero } from './sides.js';

export const PERSISTED = Object.freeze({ unit: Object.freeze([['dealt', 'int']]), world: Object.freeze([]), pack: Object.freeze([]) });

/** The account of a member key `user:slot`, '' for a key of any other shape. */
export const acctOf = (key) => { const m = /^(.+):\d+$/.exec(String(key)); return m ? m[1] : ''; };

/** Two parties hunt in `world` now. */
export function twoParties(world) {
  const units = (world && world.units) || [];
  let n = 0, first = '', two = false;
  for (const u of units) {
    if (!isHero(u)) continue;
    n++;
    if (!u.acct) continue;
    if (!first) first = u.acct; else if (u.acct !== first) two = true;
  }
  return two && n > PARTY.accountMax;
}

/** One event of the swing while two parties hunt, in order (hunt-rewards.js): a pull halves every hero's `dealt`, a blow on a monster adds to it. */
export function noteDealt(ev, u, toMonster, world) {
  if (!twoParties(world)) return;   // one party writes nothing, so its saved world is the one it was
  if (ev.type === 'pull') { for (const x of world.units) if (isHero(x) && x.dealt > 0) x.dealt = Math.floor(x.dealt / 2); return; }
  if (ev.type === 'dmg' && toMonster && isHero(u) && ev.amount > 0) u.dealt = (u.dealt || 0) + Math.floor(ev.amount);
}

/**
 * EACH HERO'S PART OF A KILL, by unit id, summing to 1, over `heroes` (the living heroes it pays), or null with one party (the even split).
 * A party that has dealt nothing yet (it just walked in, or the world is fresh) counts as its share of the heroes.
 */
export function partsOf(world, heroes) {
  if (!twoParties(world)) return null;
  const by = new Map();
  for (const h of heroes) { const p = by.get(h.acct || '') || { n: 0, dealt: 0 }; p.n++; by.set(h.acct || '', p); }
  if (by.size < 2) return null;
  /* (a fallen hero's blows still count for its party) */
  for (const u of world.units) { const p = isHero(u) ? by.get(u.acct || '') : null; if (p) p.dealt += u.dealt || 0; }
  const all = [...by.values()], known = all.every((p) => p.dealt > 0), sum = all.reduce((a, p) => a + p.dealt, 0);
  return Object.fromEntries(heroes.map((h) => {
    const p = by.get(h.acct || '');
    return [h.id, known ? p.dealt / sum / p.n : 1 / heroes.length];
  }));
}

/** `total` whole coins over `parts` (each of `ids`' share), whole and summing to it: `turn` moves the rounding from kill to kill. */
export function splitParts(total, ids, parts, turn) {
  const off = ((((turn * 61) % 97) + 97) % 97) / 97;
  let cum = 0, paid = 0;
  return ids.map((id, i) => {
    cum += parts[id];
    const upto = i === ids.length - 1 ? total : Math.min(total, Math.floor(cum * total + off));
    const n = Math.max(0, upto - paid);
    paid += n;
    return n;
  });
}
