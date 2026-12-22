// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-stamina.js — THE STAMINA ROW UNDER ?ui=iron: the label, a bar of the day's cap, the time left and the plus that buys
// more (stamina-buy.js, its one dialog). It stands in the Hunt Analyzer while the hero hunts and over the action bar in town, so a hero's
// Stamina is on one piece of the HUD at a time (owner 2026-12-21). Every value is the server's `stamina` section, drawn, never kept.
// ════════════════════════════════════════════════════════════════════════
import { staminaOf } from '../../session/hunt-sections.js';
import { text, attr, style } from '../../render/paint.js';
import { hoursWords } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { staminaPlusHtml, staminaBuyHtml, patchStaminaBuy } from './stamina-buy.js';

/** A length of time as the new HUD writes it: 9h 42m, 42m (format.js hoursWords, each number beside its unit). */
export const shortTime = (ms) => hoursWords(ms).replace(/(\d)\s(?=[^\d\s])/g, '$1');

/** The row and the dialog its plus opens. */
export function staminaRowHtml() {
  return '<div class="hi-stam" data-coach-hook="stamina"><span>' + t('hud.stam_head') + '</span>' + IK.bar('xp', 0, '', 'thin') + '<b></b>' + staminaPlusHtml() + staminaBuyHtml() + '</div>';
}

/** The share of the day's cap a hero has left, 0 to 1 (0 with nothing read). Pure. */
export const staminaShare = (st) => (st && Number.isFinite(st.shownMs) && st.capMs > 0 ? Math.max(0, Math.min(1, st.shownMs / st.capMs)) : 0);

/** Patch the row under `el` (the widget) from the viewed hero's envelope. */
export function patchStaminaRow(el, ctx) {
  const row = el.querySelector('.hi-stam'), st = staminaOf(ctx.character);
  text(row.querySelector('b'), st ? shortTime(st.shownMs) : '–');
  style(row.querySelector('.ik-bar > i'), 'width', (staminaShare(st) * 100).toFixed(1) + '%');
  attr(row.querySelector('.ik-bar'), 'title', st && st.capMs ? t('hud.ir_stamina_left') + ': ' + shortTime(st.shownMs) + ' / ' + shortTime(st.capMs) : null);
  patchStaminaBuy(el, ctx);
}
