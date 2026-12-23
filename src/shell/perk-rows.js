// ════════════════════════════════════════════════════════════════════════
// src/shell/perk-rows.js — WHAT A JEWELRY PERK DOES, AS LABEL AND VALUE ROWS (src/data/jewelry.js holds the sizes).
//
//   perkRows('surge', 67)   [['Chance per Ability', '6.7%'], ['Damage, Healing and Shields', '+50%']]
//
// One fact a row, under the perk's name, never a sentence in a value's place (CLAUDE.md §11; owner, 2026-12-23, on "6.7% of your spells,
// abilities and heals land half again as hard"). Each row says what the engine does with the number:
//   keen    combat.js: added to the critical chance          surge   abilities.js: that share of casts, times SURGE_MULT_PM
//   follow  damage.js: that share of basic attacks also hits one more monster          steady  combat.js: that share of the misses hits instead
//   focus   damage.js: that share of the maximum mana, each kill
// A perk the engine does not play (PERKS_PLAYED) has no row here until its hook lands: tests/perk-rows.mjs. Pure.
// ════════════════════════════════════════════════════════════════════════
import { SURGE_MULT_PM } from '../data/jewelry.js';
import { dec } from '../data/lang.js';
import { MINUS } from '../render/format.js';
import { t } from '../render/player-text.js';

const pct = (pm) => dec(Math.round(pm) / 10) + '%';
const ROWS = Object.freeze({
  keen: (pm) => [[t('sheet.critical_chance'), '+' + pct(pm)]],
  surge: (pm) => [[t('item.perk_per_ability'), pct(pm)], [t('item.perk_power'), '+' + pct(SURGE_MULT_PM - 1000)]],
  follow: (pm) => [[t('item.perk_per_attack'), pct(pm)], [t('item.perk_targets'), '+1']],
  steady: (pm) => [[t('item.perk_misses'), MINUS + pct(pm)]],
  focus: (pm) => [[t('item.perk_mana_kill'), t('item.perk_of_mana', { pct: pct(pm) })]],
});

/** A perk at a size, permille: [[label, value]], or [] for one the engine does not play. */
export const perkRows = (perk, pm) => (Object.prototype.hasOwnProperty.call(ROWS, perk) ? ROWS[perk](pm) : []);
