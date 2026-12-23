// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron/kinds.js — WHAT KIND OF THING AN ITEM IS, in the new Shop's words (?ui=iron): its line under the name, its item
// Level, and the group it stands in on the Sell tray. Pure, from the catalogue's own rows.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/stall.js';
import { ITEMS } from '../../../data/items.js';
import { itemLevelOf } from '../../../core/hunt/danger.js';
import { kindOf } from '../../bag-model.js';
import { kindWords } from '../../item-lore.js';
import { shownLevel, plusOf } from '../../iron-stats.js';
import { typeWords as gearWords } from '../inventory/item-facts.js';
import { t } from '../../../render/player-text.js';

/** The item Level a piece of gear shows, as Item Details says it, or null (ammunition, or not gear). */
export const levelOfItem = (id) => (ITEMS[id] && ITEMS[id].slot && ITEMS[id].slot !== 'ammo' ? shownLevel(itemLevelOf(ITEMS[id])) + plusOf(id) : null);

const GROUP = Object.freeze({ gear: 'gear', food: 'supply', drink: 'supply', ammo: 'supply', rare: 'valuable' });
/** The Sell tray's groups of stacks in order: [id, its head]. */
export const SELL_GROUPS = Object.freeze([['gear', 'town.gear'], ['supply', 'stall.g_supplies'], ['material', 'shell.materials'], ['valuable', 'shell.valuables'], ['seed', 'town.seeds']]);
/** The group a bag stack stands in. */
export const groupOf = (id) => ((ITEMS[id] || {}).seed ? 'seed' : GROUP[kindOf(id)] || 'material');

/** The line under a name: a piece of gear in Item Details' own words ("Two-Handed Hammer", "Heavy Body Armor"), a tool as one, anything else by its group. */
export function typeWords(id) {
  const it = ITEMS[id] || {};
  if (it.slot) return gearWords(id);
  return it.type === 'tool' ? kindWords(id).split(', ')[0] : t(SELL_GROUPS.find(([g]) => g === groupOf(id))[1]);
}

/** The line under a piece's name, with its item Level (`lv`), which never breaks across two lines: "Two-Handed Hammer · Item Level 20". */
export const typeLine = (id, lv) => typeWords(id) + (lv ? '\u00a0\u00b7 ' + (t('stall.item_level') + ' ' + lv).replace(/ /g, '\u00a0') : '');
