// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/carry-bits.js — WHAT THE TWO PAGES OF ONE PIECE SHARE: Carry over (carry.js) and a Signature's upgrade (upgrade.js).
// The item cards of the stage, a label and value of the foot, and where a press leaves the hand. Display only.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';

export const levelWords = (il) => (Number.isInteger(il) ? t('item.piece_item_level', { level: whole(il) }) : '');

/** One item of the stage: its icon, name, what it is, what it asks of the hero, and its tag (Destroyed, or where it lies). */
export const cardHtml = (kind, icon, name, small, tag, need = '') => '<div class="hw-co-card ' + kind + '"><span class="hw-ico">' + icon + '</span>'
  + (name ? '<b>' + esc(name) + '</b>' : '') + (small ? '<small>' + esc(small) + '</small>' : '') + (need ? '<small>' + esc(need) + '</small>' : '') + (tag ? '<small class="hw-co-tag">' + esc(tag) + '</small>' : '') + '</div>';

/* a price: what it takes, then what there is of it (a phone leaves that out until it falls short: carry.css) */
export const factHtml = (label, value, held, short) => '<div class="mf-fact' + (short ? ' is-short' : '') + '"><dt>' + esc(label) + '</dt><dd>' + esc(value) + ' <span class="hw-co-held">' + esc(held) + '</span></dd></div>';

/* where a press or the server's answer leaves the hand: the picked row, the button, or the slot line's own press once the page is shut */
export function handTo(page, sc, o) {
  const want = sc.carryHand;
  if (!want) return;
  const el = want !== 'press' ? page.querySelector('.hw-co-list [aria-checked="true"]') : page.querySelector('.hw-co-foot > button');
  if (!el || el.disabled || !el.getClientRects().length) { if (!o.waits) sc.carryHand = null; return; }
  sc.carryHand = null;
  el.focus({ preventScroll: want !== 'row' });   // 'top', 'back': the page opens at the item it uses up, and a repaint leaves it where it stands (week audit 108); an arrow key follows its row
  if (want === 'row') el.scrollIntoView({ block: 'nearest' });
}
