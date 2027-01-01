// ════════════════════════════════════════════════════════════════════════
// src/session/find-worth.js — IS A DROP WORTH THE PLAYER'S EYES? (Tyler 2027-01-01: "it's really hard to pay attention to what's going on".)
// One answer for the ground, the loot feed, the alerts and the Hunt Report, so they never disagree. A FIND is:
//   up      gear one of the account's own heroes would put on now (src/shell/gear-use.js, the green arrow's own rule)
//   cache   a sealed cache
//   named   an item that only ever drops as a Rare and is no gear (Rook's Whistle)
//   and every Seal, which the ground and the report already tell by its rarity.
// Everything else is OTHER LOOT: it is kept, sold and counted as ever, and told as one number.
// The shell knows the heroes' gear, and the hunt may not read the shell, so the shell hands its rule in (judgeWith). Display only: nothing
// here is read by an intent, a price or a gate.
//
// FOR REVIEW ONLY, until the owner picks: ?loot=finds | sorted | chest shows one of the three ways (kept for the tab); none is today's.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { cacheGroundOf } from '../data/ground-caches.js';
import { isRareItem, isRareRow } from '../core/rare-items.js';

export const LOOT_LOOKS = Object.freeze(['finds', 'sorted', 'chest']);
let look = null;
/** The way loot is shown: one of LOOT_LOOKS, or '' for today's. */
export function lootLook() {
  if (look !== null) return look;
  try {
    const asked = new URLSearchParams(window.location.search).get('loot'), kept = window.sessionStorage.getItem('hr-loot-look');
    look = LOOT_LOOKS.includes(asked) ? asked : asked === null && LOOT_LOOKS.includes(kept) ? kept : '';
    window.sessionStorage.setItem('hr-loot-look', look);
  } catch (e) { look = ''; }
  return look;
}

let judge = null;
/** The shell's rule: (item id) -> the hero it is an upgrade for ({ slot, name }), or null. */
export const judgeWith = (fn) => { judge = fn; };

let EVERYDAY = null;
function everyday(id) {
  if (!EVERYDAY) { EVERYDAY = new Set(); for (const m of Object.values(MONSTERS)) for (const d of (m && m.drops) || []) if (d && !isRareRow(d)) EVERYDAY.add(d.id); }
  return EVERYDAY.has(id);
}
const worn = (id) => { const it = ITEMS[id]; return !!it && !!it.slot && it.slot !== 'ammo'; };

/** What makes item `id` a find: { kind: 'up' | 'cache' | 'named', hero }, or null for other loot. */
export function worthOf(id) {
  if (cacheGroundOf(id)) return { kind: 'cache', hero: null };
  if (worn(id)) { const hero = judge ? judge(id) : null; return hero ? { kind: 'up', hero } : null; }
  return isRareItem(id) && !everyday(id) ? { kind: 'named', hero: null } : null;
}
/** Gear, or a material: the two kinds of other loot. */
export const isGearLoot = worn;
