// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/who-gains.js — A MASTERWORK AGAINST WHAT THE HEROES WEAR, before its order is paid for (Tyler 2026-12-27: "know when it's
// worth to increase base items"). One row a hero who can wear it: what is worn, what the swap changes, and Item Details' own verdict or Compare
// (../../made-better.js, the row's words ../inventory/iron-item.js rowHtml). A worn Rare that the piece beats only with its Traits carried over says so.
// Pure markup; nothing is sent from here.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import '../../../data/text/late/stall.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { madeFits } from '../../made-better.js';
import { pairBtn } from '../../pair-view.js';
import { rowHtml } from '../inventory/iron-item.js';
import { wornName } from '../inventory/item-facts.js';

const TONE = Object.freeze({ best: 'up', upgrade: 'up', downgrade: 'down' });

function fitHtml({ row, carry, idle }, id) {
  const on = row.copy, side = row.verdict === 'tradeoff', word = on ? t('details.verdict_worn') : side ? '' : t('details.verdict_' + row.verdict);
  const notes = (carry ? '<b class="is-gain">' + esc(t('work.made_carry')) + '</b>' : '') + (idle ? '<b class="is-loss">' + esc(t('item.temper') + ' ' + t('item.temper_unseated', idle)) + '</b>' : '');
  return '<li><b class="wk-fit-n">' + esc(row.hero.name) + '</b><span class="wk-fit-w">' + esc(row.worn ? wornName(row.worn) : t('details.empty_slot')) + '</span>'
    + '<span class="wk-fit-v">' + (word ? '<em class="is-' + (TONE[row.verdict] || 'even') + '">' + esc(word) + '</em>' : '') + (on ? '' : pairBtn({ slot: row.hero.slot, eq: row.slot, x: id }, 'is-link')) + '</span>'
    + (on ? '' : '<span class="wk-fit-d">' + rowHtml(row, 4, 9) + notes + '</span>') + '</li>';
}

/** The comparison under a Masterwork's order. `heroes`: the account's open heroes. */
export function gainsHtml(heroes, id) {
  const fits = madeFits(heroes, id), none = !fits.length ? 'work.made_nobody' : fits.some((f) => f.up || f.carry) ? '' : 'work.made_none';
  return '<div class="wk-fits-h">' + IK.sec(t('details.compare')) + (none ? '<span class="wk-fits-none">' + esc(t(none)) + '</span>' : '') + '</div>'
    + (fits.length ? '<ul>' + fits.map((f) => fitHtml(f, id)).join('') + '</ul>' : '');
}
