// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron-sums.js — THE NEW INVENTORY'S FACTS BESIDE THE HERO (?ui=iron): COMBAT AND HERO.
//
// Combat is what the worn set adds: the catalogue rows of the pieces the server says are worn, summed as the Advanced view sums them
// (advanced.js). Hero is the server's Level and the mean item Level of the worn gear: a Rare's own (`il`), else its base's
// (src/core/hunt/danger.js itemLevelOf), with the slot's seated Temper ranks as the item card counts them (../item-tip.js). Ammo is a supply
// and has none. Neutral numbers: green and red mean a comparison, and nothing is compared here (owner 2026-12-21 20:33Z).
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { ITEMS } from '../../../data/items.js';
import { TEMPER_STEPS } from '../../../data/temper.js';
import { itemLevelOf } from '../../../core/hunt/danger.js';
import { temperStepsOf } from '../../../session/item-sections.js';
import { wornPiecesOf } from '../../../session/piece-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { shownLevel } from '../../iron-stats.js';
import { text } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';

const COMBAT = Object.freeze([['defB', t('satchel.defense')], ['atkB', t('bag.iv_attack')], ['strB', t('bag.iv_strength')], ['rangeAtkB', t('bag.iv_ranged')], ['magicAtkB', t('bag.iv_magic')]]);

/** The column's skeleton. */
export function sumsHtml() {
  const row = (label, key) => IK.row(label, '', { attrs: { 'data-sum': key } });
  return '<div class="iv-sums">' + IK.sec(t('bag.iv_combat')) + COMBAT.map(([k, l]) => row(l, k)).join('')
    + IK.sec(t('bag.iv_hero')) + row(t('bag.iv_level'), 'level') + row(t('item.item_level'), 'il') + '</div>';
}

/** What the worn set `eq` ({ slot: item id }) adds to one stat. Pure. */
export const wornSum = (eq, key) => Object.values(eq || {}).reduce((s, id) => s + (ITEMS[id] && Number.isFinite(ITEMS[id][key]) ? ITEMS[id][key] : 0), 0);

/** The worn gear's mean item Level, or null with nothing worn. `pieces` { slot: Rare }, `temper` { slot: { rank, seated, itemLevel } }. Pure. */
export function wornItemLevel(eq, pieces = {}, temper = {}) {
  const all = Object.entries(eq || {}).filter(([slot, id]) => slot !== 'ammo' && ITEMS[id]).map(([slot, id]) => {
    const p = pieces[slot], tp = temper[slot];
    return (tp && Number.isInteger(tp.itemLevel) ? tp.itemLevel : p && Number.isInteger(p.il) ? p.il : shownLevel(itemLevelOf(ITEMS[id]))) + (tp && tp.seated ? tp.rank * TEMPER_STEPS.ilPerRank : 0);
  });
  return all.length ? Math.round(all.reduce((a, b) => a + b, 0) / all.length) : null;
}

/* a signed total with the true minus */
const signed = (n) => (n > 0 ? '+' + whole(n) : n < 0 ? '−' + whole(-n) : '0');

/** Patch the column from the server's worn set and Level; a number the server has not sent reads as a dash. */
export function patchSums(root, st) {
  const box = root.querySelector('.iv-sums');
  const put = (key, v) => text(box.querySelector('[data-sum="' + key + '"] > b'), v);
  for (const [k] of COMBAT) put(k, signed(wornSum(st.eq, k)));
  const lv = levelOf(st.cs), il = wornItemLevel(st.eq, wornPiecesOf(st.cs), temperStepsOf(st.cs) || {});
  put('level', lv ? whole(lv.level) : '–');
  put('il', il === null ? '–' : whole(il));
}
