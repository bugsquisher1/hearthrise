// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-sums.js — THE NEW INVENTORY'S FACTS BESIDE THE HERO (?ui=iron): COMBAT AND HERO.
//
// Combat is what the worn set adds: the catalogue rows of the pieces the server says are worn, summed as the Advanced view sums them
// (advanced.js). Hero is the server's Level and the worn set's Item Level, every slot by its weight: a Rare's own (`il`), else its base's
// (src/core/hunt/danger.js itemLevelOf), with the slot's seated Temper ranks as the item card counts them (../item-tip.js). Ammo is a supply
// and has none. Neutral numbers: green and red mean a comparison, and nothing is compared here (owner 2026-12-21 20:33Z).
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { TEMPER_STEPS } from '../../../data/temper.js';
import { GEAR_STEPS } from '../../../data/danger.js';
import { itemLevelOf } from '../../../core/hunt/danger.js';
import { temperStepsOf } from '../../../session/item-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { defenseOf, shownLevel, plusOf } from '../../iron-stats.js';
import { statTip } from '../../stat-names.js';
import { text } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';

const COMBAT = Object.freeze([['defB', t('satchel.defense')], ['atkB', t('bag.iv_attack')], ['strB', t('bag.iv_strength')], ['rangeAtkB', t('bag.iv_ranged')], ['magicAtkB', t('bag.iv_magic')]]);

/** The column's skeleton. */
export function sumsHtml() {
  const row = (label, key) => IK.row(label, '', { attrs: { 'data-sum': key, ...(statTip(key) ? { title: statTip(key) } : {}) } });
  return '<div class="iv-sums">' + IK.sec(t('bag.iv_combat')) + COMBAT.map(([k, l]) => row(l, k)).join('')
    + IK.sec(t('bag.iv_hero')) + row(t('bag.iv_level'), 'level') + row(t('item.item_level'), 'il') + '</div>';
}

/** What the worn set `eq` ({ slot: item id }) adds to one stat, its Rares' Defense as their cards say it (`pieces` { slot: Rare }). Pure. */
export const wornSum = (eq, key, pieces = {}) => Object.entries(eq || {}).reduce((s, [slot, id]) => s + (key === 'defB' ? defenseOf(id, pieces[slot]) : ITEMS[id] && Number.isFinite(ITEMS[id][key]) ? ITEMS[id][key] : 0), 0);

/** The hero's Item Level as the fight counts it (src/core/hunt/danger.js gearPartPm): each slot by its weight (GEAR_STEPS.slotPm; a two-handed weapon carries the
    shield's), an empty slot 0, so putting anything on never lowers it (gear check G6: a ring in an empty slot took 40 to 37). Never under 1; null with nothing
    worn. `pieces` { slot: Rare }, `temper` { slot: { rank, seated, itemLevel } }. Pure. */
export function wornItemLevel(eq, pieces = {}, temper = {}) {
  const W = GEAR_STEPS.slotPm, all = Object.entries(eq || {}).filter(([slot, id]) => W[slot] && ITEMS[id]).map(([slot, id]) => {
    const p = pieces[slot], tp = temper[slot];
    const il = shownLevel(tp && Number.isInteger(tp.itemLevel) ? tp.itemLevel : p && Number.isInteger(p.il) ? p.il : itemLevelOf(ITEMS[id])) + plusOf(id, p) + (tp && tp.seated ? tp.rank * TEMPER_STEPS.ilPerRank : 0);
    return il * (slot === 'weapon' && ITEMS[id].twoHanded ? GEAR_STEPS.twoHand.reduce((n, k) => n + W[k], 0) : W[slot]);
  });
  return all.length ? Math.max(1, Math.round(all.reduce((a, b) => a + b, 0) / 1000)) : null;
}

/* a signed total with the true minus */
const signed = (n) => (n > 0 ? '+' + whole(n) : n < 0 ? '−' + whole(-n) : '0');

/** Patch the column from the server's worn set and Level; a number the server has not sent reads as a dash. */
export function patchSums(root, st) {
  const box = root.querySelector('.iv-sums');
  const put = (key, v) => text(box.querySelector('[data-sum="' + key + '"] > b'), v);
  for (const [k] of COMBAT) put(k, signed(wornSum(st.eq, k, wornPiecesOf(st.cs) || {})));
  const lv = levelOf(st.cs), il = wornItemLevel(st.eq, wornPiecesOf(st.cs), temperStepsOf(st.cs) || {});
  put('level', lv ? whole(lv.level) : '–');
  put('il', il === null ? '–' : whole(il));
}
