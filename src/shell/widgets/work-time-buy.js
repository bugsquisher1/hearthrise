// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/work-time-buy.js — THE "+" BESIDE WORK TIME IN TOWN (Tyler 2026-12-27: "why is there no easy buy button for work time?").
//
// The Stamina row's own plus and panel (stamina-buy.js) for the row under it: the viewed hero's Work Time, what one more block gives and costs,
// how many it has bought today, and Buy. The panel IS the question, so Buy sends the ONE hr_time_buy at the price it names
// (CharacterSession.buyTime, the Work window's own path, ../windows/time-rule-pane.js); the server refuses quote_changed rather than charge
// another sum. A hero in town is told nothing by the server for hours, so opening reads the hero again, and Buy is off until that read lands.
// When it cannot be bought (the day's four bought, a day too short to use it, not enough gold) the panel says why in the Work window's words.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { workBlockOf } from '../../session/time-sections.js';
import { workDayAt } from '../../session/trade-sections.js';
import { goldOf } from '../../session/item-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { text, cls, attr, prop } from '../../render/paint.js';
import { whole, gold, hoursWords, dayLeft, shortTime } from '../../render/format.js';
import { refusalWords } from '../intent-words.js';
import { answerWithin } from '../bar-draft.js';
import { t } from '../../render/player-text.js';
import { tabRound } from '../window-focus.js';

const STATE = new WeakMap();   // the bar element -> { open, pending, msg, off, cs }
const stateOf = (el) => { let s = STATE.get(el); if (!s) { s = { open: false, pending: false, msg: '', off: null, cs: null }; STATE.set(el, s); } return s; };
const clockOf = (cs) => { const n = serverNowOf(cs); return Number.isFinite(n) ? n : Date.now(); };

/** The block's question, in the Work window and here: "Buy 2h more Work Time today for 14,930 gp?" */
export const workAskWords = (q) => t('work.block_ask', { hours: hoursWords(q.blockMs), price: gold(q.price) });

/** The line under it: how many of the day's blocks are bought, or why there is none to buy. */
export function workQuoteWords(q, purse, now) {
  const left = dayLeft(now);
  if (!q.available) return q.why === 'day_ending' ? t('work.block_day_ending', { hours: hoursWords(q.blockMs), left }) : t('work.block_used', { max: whole(q.perDay), left });
  return t(purse !== null && purse < q.price ? 'work.block_quote_short' : 'work.block_quote', { hours: hoursWords(q.blockMs), price: gold(q.price),
    n: whole(q.boughtToday), max: whole(q.perDay), short: gold(Math.max(0, q.price - (purse || 0))) });
}

const canBuy = (q, purse) => !!q && q.available && (purse === null || purse >= q.price);

export function workPlusHtml() {
  const label = t('work.block_buy_off');
  return '<button type="button" class="hb-stam-buy" data-hs-act="wtime-buy" aria-expanded="false" aria-label="' + label + '" title="' + label + '"><i></i></button>';
}

export function workBuyHtml() {
  return '<div class="hb-buy" role="dialog" aria-label="' + t('work.block_confirm_label') + '">'
    + '<div class="hb-buy-head"><b>' + t('ironhud.work_time') + '</b><span class="hb-buy-now"></span><button type="button" class="hh-tool" data-hs-act="wtime-close" aria-label="' + t('controls.close') + '">×</button></div>'
    + '<p class="hb-buy-quote"></p><p class="hb-buy-day"></p>'
    + '<div class="hb-buy-do"><button type="button" class="hh-tool is-primary hb-buy-go" data-hs-act="wtime-go"></button></div>'
    + '<p class="hh-intent-msg hb-buy-msg" role="status" aria-live="polite"></p></div>';
}

/** Patch the plus and its panel in the Work Time row (`row`) of the bar `el`. */
export function patchWorkBuy(el, row, ctx) {
  const s = stateOf(el), cs = ctx.character, box = row.querySelector('.hb-buy'), plus = row.querySelector('.hb-stam-buy');
  const q = workBlockOf(cs);
  prop(plus, 'hidden', !q);
  /* the hero on screen changed under it, or its server sells none: closed */
  if (s.open && (!q || row.hidden || s.cs !== cs)) close(ctx, el, row);
  cls(box, 'is-on', s.open);
  attr(plus, 'aria-expanded', String(s.open));
  if (!s.open) return;
  const now = clockOf(cs), day = workDayAt(cs, now), purse = goldOf(cs), go = box.querySelector('.hb-buy-go');
  text(box.querySelector('.hb-buy-now'), day ? t('hud.stam_now', { left: shortTime(day.leftMs), cap: shortTime(day.capMs) }) : '');
  text(box.querySelector('.hb-buy-quote'), s.reading ? t('controls.loading') : q.available ? workAskWords(q) : '');
  text(box.querySelector('.hb-buy-day'), s.reading ? '' : workQuoteWords(q, purse, now));
  text(go, q.available ? t('work.block_yes', { price: gold(q.price) }) : t('work.block_buy_off'));
  prop(go, 'hidden', !q.available);
  prop(go, 'disabled', s.reading || s.pending || !canBuy(q, purse));
  text(box.querySelector('.hb-buy-msg'), s.msg);
  const at = row.getBoundingClientRect(), p = plus.getBoundingClientRect();
  box.style.left = Math.round(Math.max(0, Math.min(at.width - box.offsetWidth, p.left - at.left + p.width / 2 - box.offsetWidth / 2))) + 'px';
}

function close(ctx, el, row) {
  const s = stateOf(el);
  if (row.querySelector('.hb-buy').contains(ctx.doc.activeElement)) row.querySelector('.hb-stam-buy').focus({ preventScroll: true });
  if (s.off) s.off();
  Object.assign(s, { open: false, off: null, msg: '', cs: null });
}

/* `key`: a key opened it, so the focus goes in, Tab goes round inside, and closing gives it back to the plus (stamina-buy.js) */
function open(ctx, el, row, repaint, key) {
  const s = stateOf(el), cs = ctx.character, doc = ctx.doc, box = row.querySelector('.hb-buy'), plus = row.querySelector('.hb-stam-buy');
  const shut = () => { close(ctx, el, row); repaint(); };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); }
    else if (e.key === 'Tab' && (key || box.contains(doc.activeElement)) && tabRound(box, e)) e.stopPropagation();
  };
  const onDown = (e) => { if (!box.contains(e.target) && !plus.contains(e.target)) shut(); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  Object.assign(s, { open: true, msg: '', cs, reading: true, off: () => { doc.removeEventListener('keydown', onKey, true); doc.removeEventListener('pointerdown', onDown, true); } });
  repaint();
  if (key) box.querySelector('[data-hs-act="wtime-close"]').focus({ preventScroll: true });
  answerWithin(() => cs.load()).then(() => {
    if (s.cs !== cs) return;
    s.reading = false;
    repaint();
    const go = box.querySelector('.hb-buy-go');
    if (key && s.open && !go.disabled && !go.hidden) go.focus({ preventScroll: true });
  });
}

/** The row's wtime-* presses; true when handled. */
export function actWorkBuy(ctx, el, action, ev, repaint) {
  if (ev.type !== 'click') return;
  const s = stateOf(el), row = el.querySelector('.hi-stam.is-work');
  if (action === 'wtime-close' || (action === 'wtime-buy' && s.open)) { close(ctx, el, row); repaint(); return; }
  if (action === 'wtime-buy') { open(ctx, el, row, repaint, ev.isTrusted && !ev.detail); return; }
  const cs = ctx.character, q = workBlockOf(cs);
  if (action !== 'wtime-go' || s.reading || s.pending || !canBuy(q, goldOf(cs))) return;
  s.pending = true;
  s.msg = t('work.block_buying');
  repaint();
  /* gold: the line waits for what the server did, however long (press-keys.js bounds it) */
  cs.buyTime('work', q.price).then((r) => {
    s.pending = false;
    if (s.cs === cs) s.msg = r.ok ? t('work.block_done') : refusalWords(r.error);
    repaint();
  });
}
