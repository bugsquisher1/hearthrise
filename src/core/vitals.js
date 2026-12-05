// ============================================================
// src/core/vitals.js — MAX HP, MAX MANA AND THE REGEN RATE, from Level and armour
// weight (docs/design/CORE_MODEL.md §3, §5; Tyler 2026-10-14/19).
//
//   maxHp   = floor((hpBase + hpPerLevel x (L-1)) x (1000 + heavyPm) / 1000)
//   maxMana = floor((manaBase + manaPerLevel x (L-1)) x (1000 + lightPm) / 1000)
//   heavyPm = floor(heavyHpPermille x heavy slots / ARMOUR_SLOTS)   (light alike)
//   regen   = REGEN_BASE_PM, 1000: the base HP and mana regen rates, resting and in fight, as they
//             stand (core-model.js VITALS.inFightRegenPermillePerS, hunt-tuning.js oocRegenPermillePerS,
//             abilities.js manaRegenPctPerMin). THE OLD INNER FLAME SKILL'S REGEN IS RETIRED
//             (02-architecture.md 2b: "It gives no regeneration. Health and mana return come from Level,
//             gear and supplies. The flame has one job"; 21 section 1.8 step 5; lane/cloud-company-flame):
//             its Level lifted this up to x2 and no hero's skill row is read for it any more. The field
//             stays the one place a hero's own regen multiplier enters the fight (a Signature's aura rides
//             it, abilities.js regenMana), so a gear or Level source is one line here, not a new path
//
// DERIVED, NEVER STORED: the server computes the same integers in hr_vitals_of
// (parity: tests/core-curves.mjs). Integer arithmetic in one order, so the
// browser, the edge and Postgres cannot disagree by a rounding.
//
// PURE ESM. No DOM, no window, no timers, no Math.random.
// ============================================================

import { VITALS, ARMOUR_WEIGHT, ARMOUR_SLOTS } from '../data/core-model.js';
import { charLevelFromXp } from './xp.js';
import { isShield } from '../data/shields.js';

const int = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/** How many worn pieces of each armour weight `equipment` holds: { heavy, medium, light }.
    Every worn item counts by its own armourClass (only armour carries one), so the server's
    hr_vitals_of counts the same rows (hr_items.armour_weight); the share's denominator is
    ARMOUR_SLOTS.length, the armour slots a full set fills. */
export function armourWeights(equipment, items) {
  const out = { heavy: 0, medium: 0, light: 0 };
  for (const id of Object.values(equipment || {})) {
    const it = id && items ? items[id] : null;
    const w = it && it.slot ? ARMOUR_WEIGHT[it.armourClass] : null;
    if (w) out[w] += 1;
  }
  return out;
}

/** Does `equipment` wear any armour piece? (Defense trains only then.) A worn SHIELD counts (Tyler 2026-10-23,
    SHIELDS: it is armour for Defense XP), though it adds no armour weight (max HP and mana read ARMOUR_SLOTS only). */
export function wearsArmour(equipment, items) {
  if (holdsShield(equipment, items)) return true;
  for (const slot of ARMOUR_SLOTS) {
    const id = equipment && equipment[slot];
    const it = id && items ? items[id] : null;
    if (it && (ARMOUR_WEIGHT[it.armourClass] || int(it.defB) > 0)) return true;
  }
  return false;
}

/** Does `equipment` hold a shield in its off-hand (src/data/shields.js isShield)? A blow it turns aside is a BLOCK:
    Defense trains COMBAT_XP.blockMult times over (src/core/hunt-rewards.js, Tyler 2026-10-18). */
export function holdsShield(equipment, items) {
  const id = equipment && equipment.shield;
  return isShield(id && items ? items[id] : null);
}

/** Max HP at Level `level` wearing `heavy` heavy armour slots. */
export function maxHpFor(level, heavy) {
  const L = Math.max(1, int(level));
  const pm = Math.floor((VITALS.heavyHpPermille * int(heavy)) / ARMOUR_SLOTS.length);
  return Math.floor(((VITALS.hpBase + VITALS.hpPerLevel * (L - 1)) * (1000 + pm)) / 1000);
}

/** Max mana at Level `level` wearing `light` light armour slots. */
export function maxManaFor(level, light) {
  const L = Math.max(1, int(level));
  const pm = Math.floor((VITALS.lightManaPermille * int(light)) / ARMOUR_SLOTS.length);
  return Math.floor(((VITALS.manaBase + VITALS.manaPerLevel * (L - 1)) * (1000 + pm)) / 1000);
}

/** A hero's regen rate, permille of the base rates: 1000 for every hero (the header; the server's hr_vitals_of answers the same). */
export const REGEN_BASE_PM = 1000;

/**
 * Every vital of a character: { level, maxHp, maxMana, regenPm }.
 * @param {{ levelXp?: number, equipment?: object, items?: object }} c
 */
export function vitalsOf(c) {
  const level = charLevelFromXp(c && c.levelXp);
  const w = armourWeights(c && c.equipment, c && c.items);
  return { level, maxHp: maxHpFor(level, w.heavy), maxMana: maxManaFor(level, w.light), regenPm: REGEN_BASE_PM };
}
