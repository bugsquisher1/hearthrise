// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-stamina.js — THE STAMINA ROW UNDER ?ui=iron: the label, a bar of the day's cap, the time left and the plus that buys
// more (stamina-buy.js, its one dialog). It stands in the Hunt Analyzer while the hero hunts and over the action bar in town, so a hero's
// Stamina is on one piece of the HUD at a time (owner 2026-12-21). Every value is the server's `stamina` section, drawn, never kept.
// Under it in town, THE WORK TIME ROW (owner 2026-12-24: "make work hours more visible on the UI when in town ... below it"): what the viewed
// hero has left of the day's town jobs, the Work window's own reading (trade-sections.js workDayAt), and its own plus (work-time-buy.js; owner 2026-12-27).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { staminaOf, serverNowOf } from '../../session/hunt-sections.js';
import { workDayAt } from '../../session/trade-sections.js';
import { text, attr, prop, style } from '../../render/paint.js';
import { shortTime, dayLeft } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { staminaPlusHtml, staminaBuyHtml, patchStaminaBuy } from './stamina-buy.js';
import { workPlusHtml, workBuyHtml, patchWorkBuy } from './work-time-buy.js';
export { actWorkBuy } from './work-time-buy.js';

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
  attr(row.querySelector('.ik-bar'), 'title', st && st.capMs ? t('ironhud.stamina_left') + ': ' + shortTime(st.shownMs) + ' / ' + shortTime(st.capMs) : null);
  patchStaminaBuy(el, ctx);
}

/** The Work Time row: the Stamina row's own parts, and the plus that buys more. */
export function workRowHtml() {
  return '<div class="hi-stam is-work" hidden><span>' + t('ironhud.work_time') + '</span>' + IK.bar('job', 0, '', 'thin') + '<b></b>' + workPlusHtml() + workBuyHtml() + '</div>';
}

/** Patch it from the viewed hero's envelope; hidden on a server with no work day. */
export function patchWorkRow(el, ctx) {
  const row = el.querySelector('.hi-stam.is-work'), srv = serverNowOf(ctx.character), now = Number.isFinite(srv) ? srv : Date.now(), day = workDayAt(ctx.character, now);
  prop(row, 'hidden', !day);
  patchWorkBuy(el, row, ctx);
  if (!day) return;
  text(row.querySelector(':scope > b'), shortTime(day.leftMs));
  style(row.querySelector('.ik-bar > i'), 'width', (day.capMs > 0 ? Math.min(1, day.leftMs / day.capMs) * 100 : 0).toFixed(1) + '%');
  attr(row, 'title', row.querySelector('.hb-buy.is-on') ? null : t('ironhud.work_time_tip', { left: shortTime(day.leftMs), cap: shortTime(day.capMs), reset: dayLeft(now) }));
}
