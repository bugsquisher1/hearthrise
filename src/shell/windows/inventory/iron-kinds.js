// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-kinds.js — THE NEW INVENTORY'S TABS (?ui=iron): THE BAG'S KINDS IN FIVE GROUPS.
//
// The approved window has five tabs where the bag has nine kinds (bag-model.js kindOf). Every kind belongs to one group, so no stack is ever
// without a tab: drinks stand with food, ammo and runes with gear, keys and odds with materials. Junk has no tab (owner 2026-12-22: junk is
// gone from the game's drops); a stack a player still holds stands under Materials and the foot offers its sale (iron.js).
// The Rares' own tab is the Inventory's alone: rare-picks.js BAG_TABS (this file is on the town's load).
// PURE: ids in, ids out (tests/iron-inventory.mjs).
// ════════════════════════════════════════════════════════════════════════
import { kindOf } from '../../bag-model.js';
import { t } from '../../../render/player-text.js';

/* the group each kind stands in */
const GROUP = Object.freeze({ gear: 'gear', ammo: 'gear', food: 'food', drink: 'food', material: 'material', other: 'material', junk: 'material', rare: 'rare' });

/** The tabs, in order: [id, label]. */
export const IRON_CATS = Object.freeze([['all', t('shell.all')], ['gear', t('shell.gear')], ['food', t('shell.food')], ['material', t('shell.materials')], ['rare', t('shell.valuables')]]);

/** The group a remembered pick (a bag-model.js kind, or a group) opens on. Pure. */
export const groupOf = (cat) => GROUP[cat] || 'all';

/** Does item `id` stand under tab `group`? Pure. */
export const inGroup = (id, group) => group === 'all' || groupOf(kindOf(id)) === group;

/** How many stacks stand under each tab. Pure. */
export function groupCounts(items) {
  const n = { all: items.length, gear: 0, food: 0, material: 0, rare: 0 };
  for (const r of items) n[groupOf(kindOf(r.id))] += 1;
  return n;
}

/** The junk a player still holds, for the one press that sells it (a locked stack is never named). Pure. */
export const junkIds = (items, rules) => items.filter((r) => kindOf(r.id) === 'junk' && !(rules && rules.locked.has(r.id))).map((r) => r.id);

/** Under ?ui=iron (st.group) a slot's list, a cache's offers and Advanced view lie over the bag: a tab or a search shows the bag again. */
export function bagShows(st, setPref) {
  if (!st.group) return;
  st.sc.slot = null;
  st.sc.cache = null;
  if (st.prefs.advanced) setPref(st.cs, 'advanced', false);
}

/** A foot page pressed (This Hunt, Key Ring): it shows, and a second press shows the bag again. A slot's list, a cache's offers and Advanced view give
 *  way to it as to a tab (final walkthrough 2026-12-22 #10: with a slot's list open the two presses changed nothing on screen). The tab to show. */
export function pageShows(st, setPref, tab) {
  bagShows(st, setPref);
  return st.group && st.sc.tab === tab ? 'bag' : tab;
}
