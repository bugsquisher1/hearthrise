// ============================================================
// src/core/arena/party.js — THE PARTY A PLAYER BRINGS TO THE ARENA, AND WHAT EACH HERO DID THERE
//
//   readParty(v)     what a request may carry as a party, built afresh, or null: four of the account's heroes by slot, each with a weapon
//                    type and whom it goes for, and the party they go for together. The page sends it, the server reads it with this.
//   arenaTally(f)    a fight's (./fight.js) five numbers a hero, over all its lives: { damage, healing, taken, kills, deaths }, in the order of its heroes
//
// PURE ESM, dual-runtime.
// ============================================================
import { ARENA_AFTER, ARENA_HEROES, ARENA_KITS, ARENA_TARGETS } from '../../data/arena.js';

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const MAX_SLOT = 5;

export function readParty(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.heroes) || v.heroes.length !== ARENA_HEROES || !ARENA_AFTER.includes(v.after)) return null;
  const heroes = [];
  for (const h of v.heroes) {
    if (!h || !Number.isInteger(h.slot) || h.slot < 0 || h.slot > MAX_SLOT || heroes.some((o) => o.slot === h.slot) || !own(ARENA_KITS, h.weapon) || !own(ARENA_TARGETS, h.target)) return null;
    heroes.push({ slot: h.slot, weapon: h.weapon, target: h.target });
  }
  return { heroes, after: v.after };
}

export function arenaTally(fight) {
  const sum = fight.heroes.map(() => ({ damage: 0, healing: 0, taken: 0, kills: 0, deaths: 0 }));
  const by = new Map((fight.lives || fight.heroes.map((h, hero) => ({ id: h.id, hero }))).map((l) => [l.id, sum[l.hero]]));
  for (const e of fight.events) {
    const from = by.get(e.u), to = by.get(e.t);
    if (e.type === 'dmg') { if (from) from.damage += e.amount; if (to) to.taken += e.amount; } else if (e.type === 'heal') { if (from) from.healing += e.amount; } else if (e.type === 'kill') { if (from) from.kills++; if (to) to.deaths++; }
  }
  return sum;
}
