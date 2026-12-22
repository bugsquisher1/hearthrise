// ════════════════════════════════════════════════════════════════════════
// src/data/journeyman-pieces.js — THE LEVEL 15 STEP: THREE RINGS AND TWO PAIRS OF EARRINGS (2026-12-22, fit-bar-v0.3.36.md C3).
//
// From Level 11 to 19 the Shop sold nothing a party did not already wear: Iron at 10, the banded step at 20, and every tested account
// carried its gold past both. Rings and earrings are the slots no monster fills, so a step here takes nothing from a drop. Each piece has
// one perk the engine already plays (jewelry.js JEWEL_PERKS, tier 2 sizes), so a hero wears two of three rings and one of two earrings and
// the pick is a real one: basic blows, packs or spells; fewer misses or more mana. A perk counts once a hero, never twice.
// Worn from Level 15 at item Level 25, sold in the Shop's armory (supply-basics.js SHOP_ARMORY) at its hours of wage. Nothing drops one.
// Base stats are the formula's (tools/gen-gear.mjs), never typed. PURE ESM, data only. items.js adds the rows.
// ════════════════════════════════════════════════════════════════════════
import { perkPm } from './jewelry.js';

export const JOURNEYMAN = Object.freeze({ level: 15, iL: 25, tier: 2 });

/* id -> [its name, its slot, its perk, its book value (the plain tier 2 piece's), its line] */
const ROWS = Object.freeze({
  flint_ring: ['Flint Ring', 'ring', 'keen', 260, 'A steel ring with a chip of flint set in the face. Knock it on stone and it throws a spark'],
  sickle_ring: ['Sickle Ring', 'ring', 'follow', 260, 'A ring cut from an old sickle blade. Harvesters in Havora make one when the blade wears out'],
  bellows_ring: ['Bellows Ring', 'ring', 'surge', 260, 'A brass ring from a smith\'s bellows. It stays warm for an hour after you take it off'],
  anvil_studs: ['Anvil Studs', 'earrings', 'steady', 130, 'Two iron studs shaped like anvils, given to an apprentice who can hit the same spot twice'],
  lantern_drops: ['Lantern Drops', 'earrings', 'focus', 130, 'Blue glass drops from a lantern maker\'s bench. They catch any light there is'],
});
const ICON = Object.freeze({ ring: '💍', earrings: '💎' });
export const JOURNEYMAN_PIECES = Object.freeze(Object.keys(ROWS));
export const JOURNEYMAN_DESC = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, r]) => [id, r[4]])));
/** The rows. `jewelPerks` alone: no bench makes one, so none is a graded piece (jewelry.js JEWELRY_ITEMS). */
export const JOURNEYMAN_ITEMS = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [n, slot, perk, v]]) => [id, Object.freeze({
  n, icon: ICON[slot], v, type: 'jewelry', slot, tier: JOURNEYMAN.tier, rarity: 'uncommon', reqSkill: 'level', reqLv: JOURNEYMAN.level, iL: JOURNEYMAN.iL,
  jewelPerks: Object.freeze({ [perk]: perkPm(perk, JOURNEYMAN.tier) }) })])));
