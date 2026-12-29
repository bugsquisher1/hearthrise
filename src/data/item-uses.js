// ════════════════════════════════════════════════════════════════════════
// src/data/item-uses.js — WHAT A THING IS FOR, IN TWO OR THREE WORDS.
//
// The one label helper behind "Next at level 3: Bronze Axe (woodcutting tool),
// Bronze Pickaxe (mining tool)" (Tyler 10-18: "and 1 more" hid that the unlock
// was a tool, not a weapon). Everything is derived from the item's own row in
// src/data/items.js, so a new item is labelled the day it is added:
//   ammo       the last word of its name and the weapon that shoots it
//                                          "arrows for bows", "bolts for crossbows"
//   weapon     its weapon family:          "sword", "bow", "wand", "staff" (a magic
//              weapon by its discipline, hunt-roles.js roleWeaponOf)
//   spellbook  an off-hand with a magic discipline: "spellbook"
//   worn gear  its slot:                   "helmet", "body armor", "ring"
//   food       what it heals:              "food, heals 8"
//   anything else with a source or use     "material"
// A gathering node or crop is not an item: nodeUse(skill) names its kind.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { ITEMS } from './items.js';
import { roleWeaponOf } from './hunt-roles.js';
import { isShield } from './shields.js';
import { loc, say } from './lang.js';

/* The ammo noun (the last word of the item's id) and what fires it. */
const AMMO_USE = loc(Object.freeze({ arrows: 'arrows for bows', bolts: 'bolts for crossbows', rune: 'rune for staves', whetstone: 'whetstone for blades' }));
/* items.js weaponType → the weapon in words. */
const WEAPON_WORD = loc(Object.freeze({ sword: 'sword', hammer: 'hammer', axe: 'hatchets', ranged: 'bow', wand: 'wand', staff: 'staff',
  crossbow: 'crossbow', javelin: 'javelin', scythe: 'scythe', grimoire: 'grimoire', spirit_blades: 'spirit blades', neutral: 'weapon' }));
/* items.js slot → the worn piece in words. */
const SLOT_WORD = loc(Object.freeze({ helmet: 'helmet', body: 'body armor', pants: 'leg armor', boots: 'boots', gloves: 'gloves',
  cape: 'cape', shield: 'offhand', necklace: 'amulet', earrings: 'earrings', ring: 'ring', ring1: 'ring', ring2: 'ring', belt: 'belt' }));
/* A gathering skill's nodes, by kind. */
const NODE_WORD = loc(Object.freeze({ woodcutting: 'tree to chop', mining: 'rock to mine', fishing: 'fishing spot', farming: 'crop to grow' }));

/** What item `id` is for, in a few words, or '' when its row says nothing useful. */
export function itemUse(id) {
  const it = ITEMS[id];
  if (!it) return '';
  if (it.type === 'ammo' || it.slot === 'ammo') {
    return AMMO_USE[id.slice(id.lastIndexOf('_') + 1)] || say('ammo');
  }
  if (it.type === 'weapon') return WEAPON_WORD[roleWeaponOf(it)] || say('weapon');
  /* Tyler 2026-10-19: a Mage holds a wand and a spellbook; the book is an off-hand with a discipline. */
  if (it.slot === 'shield' && it.discipline) return say('spellbook');
  /* Tyler 2026-10-23: the shield makes the tank (src/data/shields.js) */
  if (isShield(it)) return say('shield');
  if (it.slot) return SLOT_WORD[it.slot] || say('gear');
  /* a super-rare outfit's bundle (src/data/chests.js CHEST_OUTFITS): used once, the hero wears it for good */
  if (it.type === 'outfit_bundle') return say('outfit');
  if (Number(it.heals) > 0) return say('food, heals {n}', { n: it.heals });
  return say('material');
}

/** What a gathering skill's node is: "tree to chop", or ''. */
export function nodeUse(skill) {
  return NODE_WORD[skill] || '';
}
