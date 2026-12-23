// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-stats.js — THE ATTACK NUMBERS' NAMES UNDER ?ui=iron, one name each wherever a piece is read: the Inventory's Combat rows
// (windows/inventory/iron-sums.js), the item tip and every swap's gains and losses (bag-model.js statLabel, windows/report-stage.js). Armor is
// Defense, as the Inventory and Item Details say it, but in a swap between two weights each keeps its weight's word: it gives one up for the other.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';

const NAMES = Object.freeze({ atkB: 'bag.iv_attack', strB: 'bag.iv_strength', rangeAtkB: 'bag.iv_ranged', rangeStrB: 'bag.iv_ranged_str', magicAtkB: 'bag.iv_magic', magicStrB: 'bag.iv_magic_str', defB: 'satchel.defense',
  critB: 'sheet.critical_chance', steadyPm: 'bag.iv_taken', hp: 'sheet.max_health', mana: 'sheet.max_mana', armor: 'bag.iv_armor', resist: 'bag.iv_resist' });

/** A piece's item Level as shown: the catalogue gives the starter helms, hoods and robes none, and gear at 0 would read as a step down (H33). */
export const shownLevel = (il) => il || 1;

/** The new interface's name for stat `k` (`vars`: its blanks), or null: today's word stands. */
export const ironStat = (k, vars) => (NAMES[k] && typeof document !== 'undefined' && uiIron(document) ? t(NAMES[k], vars) : null);
