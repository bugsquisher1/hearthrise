// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-stats.js — THE ATTACK NUMBERS' NAMES UNDER ?ui=iron, one name each wherever a piece is read: the Inventory's Combat rows
// (windows/inventory/iron-sums.js), the item tip and every swap's gains and losses (bag-model.js statLabel, windows/report-stage.js). Armor of
// every weight is Defense, as in Item Details; the weight itself stands in the kind line (weightWords).
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { plusLevelsOf } from '../core/gear-level.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { statsOfRow } from '../core/gear-stats.js';
import { t } from '../render/player-text.js';
import { whole, MINUS } from '../render/format.js';
import { uiIron } from '../render/ui-skin.js';

const NAMES = Object.freeze({ defB: 'satchel.defense', atkB: 'bag.iv_attack', strB: 'bag.iv_strength', rangeAtkB: 'bag.iv_ranged', rangeStrB: 'bag.iv_ranged_str', magicAtkB: 'bag.iv_magic', magicStrB: 'bag.iv_magic_str',
  critB: 'sheet.critical_chance', steadyPm: 'bag.iv_taken', hp: 'sheet.max_health', mana: 'sheet.max_mana', resist: 'bag.iv_resist' });

/** An armor's kind with its weight, "Heavy Armor" (`w`: core/upgrade-pick.js weightOf), or null: today's word stands. */
export const weightWords = (w) => (w !== 'none' && typeof document !== 'undefined' && uiIron(document) ? t('bag.iv_armor', { w: t('shop.def_' + w) }) : null);

/** A piece's item Level as shown: the catalogue gives the starter helms, hoods and robes none, and gear at 0 would read as a step down (H33). */
export const shownLevel = (il) => il || 1;

/** The item Levels `id` adds over its tier, worn as the piece `piece` or plain: a rarity's, or a Tower's or Catacombs piece's own (src/core/gear-level.js). Every
    item Level the interface says is the tier and these, as the fight counts it. */
export const plusOf = (id, piece = null) => plusLevelsOf(id, ITEMS[id], piece ? piece.rarity : null);

/** The Defense of `id` as the fight counts it, worn as the piece `piece` or plain: an armor piece's at its item Level with what the rarity adds, by the one stat formula
    (core/gear-stats.js), and one point over plain at least, as a Fine piece's. A Rare's card printed its plain base's, so it read as less armor than a Fine piece it beats (2026-12-25). Defense ALONE: a rarity
    moves no hit chance, critical chance or Strength (core/member.js), and a shield's Defense is its miss chance, which it doesn't move either. */
const MADE = new Map();
export function defenseOf(id, piece = null) {
  const it = ITEMS[id], own = it && Number.isFinite(it.defB) ? it.defB : 0, plus = it && it.armourClass ? plusOf(id, piece) : 0;
  if (!plus) return own;
  const key = id + '|' + plus;
  if (!MADE.has(key)) MADE.set(key, Math.max(own + 1, /** @type {any} */ (statsOfRow({ ...it, statsAs: id, levelsUp: plus }, undefined, ITEMS) || {}).defB || 0));
  return MADE.get(key);
}

/** A step in item Level as a swap says it, "+20". */
export const levelStep = (n) => (n > 0 ? '+' : MINUS) + whole(Math.abs(n));

/** The step in item Level a swap makes, as a line of ./bag-model.js compare, or [] where the two pieces' rarities add the same (gear check
    2026-12-23 G19): what a rarity or a Tower weapon's own row adds stands in no stat. `p`: compare's { piece, worn }. */
export function levelSwap(id, worn, p) {
  const plus = [plusOf(id, p.piece), worn ? plusOf(worn, p.worn) : 0], tier = (x, pc) => (pc && pc.il > 0 ? pc.il : itemLevelOf(ITEMS[x]));
  const d = plus[0] === plus[1] ? 0 : tier(id, p.piece) + plus[0] - (worn ? tier(worn, p.worn) + plus[1] : 0);
  return d ? [{ key: 'level', label: t('item.item_level'), delta: d, text: levelStep(d) }] : [];
}

/** The new interface's name for stat `k` (`vars`: its blanks), or null: today's word stands. */
export const ironStat = (k, vars) => (NAMES[k] && typeof document !== 'undefined' && uiIron(document) ? t(NAMES[k], vars) : null);
