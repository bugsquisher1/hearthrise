// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-stats.js — THE ATTACK NUMBERS' NAMES UNDER ?ui=iron, one name each wherever a piece is read: the Inventory's Combat rows
// (windows/inventory/iron-sums.js), the item tip and every swap's gains and losses (bag-model.js statLabel). Armor is Defense, as the Inventory
// and Item Details say it, but in a swap between two weights each keeps its weight's word: it gives one up for the other.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';

const NAMES = Object.freeze({ atkB: 'bag.iv_attack', strB: 'bag.iv_strength', rangeAtkB: 'bag.iv_ranged', magicAtkB: 'bag.iv_magic', defB: 'satchel.defense' });

/** The new interface's name for stat `k`, or null: today's word stands. */
export const ironStat = (k) => (NAMES[k] && typeof document !== 'undefined' && uiIron(document) ? t(NAMES[k]) : null);
