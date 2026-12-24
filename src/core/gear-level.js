// ════════════════════════════════════════════════════════════════════════
// src/core/gear-level.js — THE ITEM LEVELS A PIECE'S RARITY ADDS (owner 2026-12-23: "make rare pieces of gear not ONLY have a trait but
// also more stats. and very rare even more, and signature even more").
//
//   plusLevelsOf(id, it, rarity)   what a worn item adds over its tier: its piece's rarity (GEAR_STEPS.rarityLevels), or what the item row
//                                  carries by itself (GEAR_STEPS.ownLevels: a Tower weapon, a Catacombs piece, an item with a fixed Trait);
//                                  the larger, never both
//   plusLevelsOn(equipment, items, wornRarity, slot)   the same for what `equipment` holds in `slot`
//
// `wornRarity` is the server's map { equip slot: 'rare' | 'very_rare' | 'signature' } (hr_perks_of `wornRarity`), beside Temper's.
// STATS ONLY. The fight's gear part and both defenses read it (danger.js gearPartPm, amount.js defenseGearPm), and through heroSnapshot's
// `temperPm` so do the grounds off the Danger scale. The Level an item needs, its price and the tier a Temper rank is seated on read the
// tier alone (danger.js itemLevelOf).
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { GEAR_STEPS, fixedTraitsOf } from '../data/danger.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const BY_RARITY = GEAR_STEPS.rarityLevels, OWN = GEAR_STEPS.ownLevels;

/** The item Levels item `id` (its row `it`), worn as a piece of `rarity` (absent: a plain item), adds over its tier's. */
export function plusLevelsOf(id, it, rarity) {
  if (!it || !it.slot || it.slot === 'ammo') return 0;
  const row = it.towerKey ? OWN.tower : it.catacombTier ? OWN.catacombs : fixedTraitsOf(id).length ? OWN.fixedTrait : 0;
  return Math.max(row, own(BY_RARITY, rarity) ? BY_RARITY[rarity] : 0);
}

export function plusLevelsOn(equipment, items, wornRarity, slot) {
  const id = equipment ? equipment[slot] : null;
  return id && items ? plusLevelsOf(id, items[id], own(wornRarity, slot) ? wornRarity[slot] : null) : 0;
}
