// ════════════════════════════════════════════════════════════════════════
// src/data/master-pieces.js — THE LEVEL 30 STEP: THREE RINGS AND TWO PAIRS OF EARRINGS (2026-12-27).
//
// After the banded step at Level 20 the Shop sold no gear at all, so a party in its thirties held a pile of gold with nothing to spend it on.
// The Level 15 step again (journeyman-pieces.js), one tier up: the slots no monster fills, one perk a piece at its tier 3 size
// (jewelry.js JEWEL_PERKS), base stats equal to the plain tier 3 piece's. A perk counts once a hero, so a hero wears two of three rings and
// one of two earrings. Worn from Level 30 at item Level 40, sold in the Shop's armory (supply-basics.js SHOP_ARMORY) at three hours of wage.
// Nothing drops one. Base stats are the formula's (tools/gen-gear.mjs), never typed. PURE ESM, data only. items.js adds the rows.
// ════════════════════════════════════════════════════════════════════════
import { perkPm } from './jewelry.js';

export const MASTER = Object.freeze({ level: 30, iL: 40, tier: 3 });

/* id -> [its name, its slot, its perk, its book value (the plain tier 3 piece's), its line] */
const ROWS = Object.freeze({
  needle_ring: ['Needle Ring', 'ring', 'keen', 1000, 'A sailmaker\'s steel ring with a groove for the needle. It has pushed through worse than canvas'],
  millwheel_ring: ['Millwheel Ring', 'ring', 'follow', 1000, 'A bronze ring cut like a mill wheel. Turn it once and it keeps going'],
  floodgate_ring: ['Floodgate Ring', 'ring', 'surge', 1000, 'A blue stone held back by iron. Put it to your ear and you can hear the river'],
  plumb_drops: ['Plumb Drops', 'earrings', 'steady', 500, 'Two weights from a mason\'s plumb line. They hang straight even when the wearer doesn\'t'],
  cistern_drops: ['Cistern Drops', 'earrings', 'focus', 500, 'Drops of clear glass, always cold and always a little wet. Nobody in Havora has found the leak'],
});
const ICON = Object.freeze({ ring: '💍', earrings: '💎' });
export const MASTER_PIECES = Object.freeze(Object.keys(ROWS));
export const MASTER_DESC = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, r[4]])));
/** The rows. `jewelPerks` alone: no bench makes one, so none is a graded piece (jewelry.js JEWELRY_ITEMS). */
export const MASTER_ITEMS = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [n, slot, perk, v]]) => [id, Object.freeze({
  n, icon: ICON[slot], v, type: 'jewelry', slot, tier: MASTER.tier, rarity: 'uncommon', reqSkill: 'level', reqLv: MASTER.level, iL: MASTER.iL,
  jewelPerks: Object.freeze({ [perk]: perkPm(perk, MASTER.tier) }) })])));
