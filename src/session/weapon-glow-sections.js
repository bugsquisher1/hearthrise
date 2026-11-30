// ════════════════════════════════════════════════════════════════════════
// src/session/weapon-glow-sections.js — A HERO'S WEAPON GLOW, READ SAFELY (lane/gl3-glow-client; 12-targets 9.5a, 11-build-audit GL-3).
//
// PURE. Reads the `weapon_glow` section (1101-weapon-glow.sql hr_weapon_glow_view, one a hero) and answers in the shape the Character
// window's Glow row draws, or null when the server sent none (the row then stays hidden and nothing can be bought):
//   { owned: [tier ids, buying order], shown: tier | null, count, level, available, why, next: { tier, price } | null }
// Every number is the server's: the price is its quote at this hero's Level, `available` and `why` its own gate. Nothing is filled in;
// a malformed field reads as unknown, which turns Buy off. A tier is a short word (the server's own check), never drawn as text.
// ════════════════════════════════════════════════════════════════════════
import { glowKeyOf } from '../data/outfits.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const WHY = Object.freeze(['glows_complete', 'catalogue_missing']);

/** `weapon_glow` as the Glow row draws it, or null with no section. */
export function weaponGlowOf(cs) {
  const w = cs && typeof cs.read === 'function' ? cs.read('weapon_glow') : null;
  if (!isObj(w) || !Array.isArray(w.owned)) return null;
  const owned = w.owned.map(glowKeyOf).filter(Boolean);
  if (owned.length !== w.owned.length) return null;
  const n = isObj(w.next) ? w.next : null;
  const next = n && glowKeyOf(n.tier) && !owned.includes(n.tier) && count(n.price) ? { tier: n.tier, price: n.price } : null;
  const shown = glowKeyOf(w.shown);
  return {
    owned, shown: shown && owned.includes(shown) ? shown : null, count: count(w.count), level: count(w.level),
    available: w.available === true && !!next, why: WHY.includes(w.why) ? w.why : null, next,
  };
}
