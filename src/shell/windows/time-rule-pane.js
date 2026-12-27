// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/time-rule-pane.js — BOUGHT TOWN WORK AND THE "BUY DAILY" RULE (lane B1, supabase/migrations/1071-work-blocks.sql).
//
// Two pieces, every number the SERVER's (the `time_blocks` section, src/session/time-sections.js), every control off while a press is
// in flight and until the section says the server has the thing:
//   the work block  (the Work window, under its work-day line) the next 2 h of town work today as the server prices it: Buy opens a
//                   confirmation with that price; one press sends ONE hr_time_buy('work', price), refused if the price moved
//   the rule        (the Work window for town work, the Shop's Services for hunting) "Blocks to buy daily: Off 1 2 ..." up to the kind's cap: one
//                   press sends ONE hr_time_auto_set. Off by default; the server's sweep buys the blocks, never this window
// ════════════════════════════════════════════════════════════════════════
import { workBlockOf, timeRuleOf, freshWorkBlock } from '../../session/time-sections.js';
import { goldOf } from '../../session/item-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { setTimeRule } from '../../session/time-intents.js';
import { text, cls, prop, attr } from '../../render/paint.js';
import { whole, gold, hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { runIntent } from '../intent-words.js';
import { workAskWords, workQuoteWords } from '../widgets/work-time-buy.js';
import { t } from '../../render/player-text.js';

/* The most blocks any kind sells a day (src/data/time-blocks.js: work 4): the rule's buttons past a kind's own cap stay hidden. */
const MOST = 4;

/** The rule's line for `kind`: "Blocks to buy daily" and its Off / 1 / 2 ... buttons (hidden until the server sends the rule). */
export function timeRuleHtml(kind) {
  const segs = ['0'].concat(Array.from({ length: MOST }, (_, i) => String(i + 1)));
  return '<p class="hs-note hw-time-rule" data-kind="' + esc(kind) + '" hidden>' + esc(t('work.rule_label')) + ' <span class="hh-segs" role="group" aria-label="'
    + esc(t('work.rule_label')) + '">' + segs.map((n) => '<button type="button" class="hh-seg" data-hs-act="time-rule" data-kind="' + esc(kind) + '" data-n="' + n + '">'
      + esc(n === '0' ? t('work.rule_off') : n) + '</button>').join('') + '</span> <small class="hw-time-rule-note"></small></p>';
}

/** Patch a rule line in place: which count is on, which are offered (up to the kind's cap), and what it bought today. */
export function patchTimeRule(root, cs, sc, kind) {
  const line = root.querySelector('.hw-time-rule[data-kind="' + kind + '"]');
  if (!line) return;
  const r = timeRuleOf(cs, kind);
  attr(line, 'hidden', r ? null : '');
  if (!r) return;
  for (const b of line.querySelectorAll('.hh-seg')) {
    const n = Number(b.getAttribute('data-n'));
    attr(b, 'aria-pressed', String(n === r.upTo));
    attr(b, 'hidden', n > r.perDay ? '' : null);
    prop(b, 'disabled', sc.pending);
  }
  text(line.querySelector('.hw-time-rule-note'), r.upTo ? ruleNote(r, goldOf(cs)) : '');
}

/* WHAT THE RULE WAITS FOR (systems audit item 12: a player's rule bought nothing for days and no screen said why): it buys only while the purse
   holds the block's price and the server's reserve. Shown whenever the rule is on, with the shortfall said first when the purse is under it. */
function ruleNote(r, purse) {
  const done = r.boughtToday ? t('work.rule_bought', { n: whole(r.boughtToday) }) : '';
  if (r.reserve === null || r.price === null || r.boughtToday >= r.upTo) return done;
  const p = { need: gold(r.price + r.reserve), reserve: gold(r.reserve) };
  return [done, t(purse !== null && purse < r.price + r.reserve ? 'work.rule_short' : 'work.rule_needs', p)].filter(Boolean).join('. ');
}

/** The work block's skeleton (inside the Work window, under the work-day line). */
export function workBlocksPaneHtml() {
  return '<div class="hw-work-blocks" hidden><p class="hs-note hw-wblock-quote"></p>'
    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="wblock-ask"></button></div>'
    + '<div class="hw-confirm" role="alertdialog" aria-label="' + esc(t('work.block_confirm_label')) + '"><p class="hw-confirm-q"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="wblock-yes"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="wblock-no">' + esc(t('controls.cancel')) + '</button></div></div>'
    + timeRuleHtml('work') + '</div>';
}

/** Patch the work block in place (the Work window's patch). */
export function patchWorkBlocksPane(root, ctx, sc) {
  const cs = ctx.character;
  const pane = root.querySelector('.hw-work-blocks');
  if (!pane) return;
  const q = workBlockOf(cs);
  attr(pane, 'hidden', q ? null : '');
  if (!q) return;
  freshWorkBlock(cs);
  const purse = goldOf(cs);
  const quote = pane.querySelector('.hw-wblock-quote');
  const ask = pane.querySelector('[data-hs-act="wblock-ask"]');
  text(quote, workQuoteWords(q, purse, serverNowOf(cs)));
  text(ask, q.available ? t('work.block_buy', { hours: hoursWords(q.blockMs), price: gold(q.price) }) : t('work.block_buy_off'));
  const can = q.available && !sc.pending && (purse === null || purse >= q.price);
  /* the question is the one asked (armed-ask.js): another price takes it back */
  if (sc.wblockConfirm && (!can || workAskWords(q) !== sc.wblockConfirm)) sc.wblockConfirm = null;
  prop(ask, 'disabled', !can || !!sc.wblockConfirm);
  /* NO DEAD BUY (audit 2026-11-29 R-10): a block the server will not sell today shows its reason line alone, never a button that does nothing */
  attr(ask, 'hidden', q.available ? null : '');
  const cf = pane.querySelector('.hw-confirm');
  cls(cf, 'is-on', !!sc.wblockConfirm);
  cls(pane, 'is-asking', !!sc.wblockConfirm);   // iron-work.css: the question takes the pane's place
  const yes = pane.querySelector('[data-hs-act="wblock-yes"]');
  cls(yes, 'is-on', !!sc.wblockConfirm);
  if (sc.wblockConfirm) {
    text(cf.querySelector('.hw-confirm-q'), sc.wblockConfirm);
    text(yes, t('work.block_yes', { price: gold(q.price) }));
  }
  prop(yes, 'disabled', sc.pending);
  patchTimeRule(pane, cs, sc, 'work');
}

/** Ask the block's question at once, when it can be bought (the new Work window's one Buy: work-iron/body.js). */
export function askWorkBlock(cs, sc) {
  const q = workBlockOf(cs), purse = goldOf(cs);
  sc.wblockConfirm = q && q.available && (purse === null || purse >= q.price) ? workAskWords(q) : null;
}

/** That Buy's own words: what it gives and its price, or its plain name while there is none to buy. */
export function workBuyLabel(cs) {
  const q = workBlockOf(cs);
  return q && q.available ? t('work.block_buy', { hours: hoursWords(q.blockMs), price: gold(q.price) }) : t('work.block_buy_off');
}

/** A press on the work block or a rule line (the window routes its clicks here first); true when handled. */
export function actTimeRule(ctx, action, el, sc, repaint) {
  const cs = ctx.character;
  if (action === 'wblock-ask') { const q = workBlockOf(cs); if (q && q.available) { sc.wblockConfirm = workAskWords(q); sc.msg = ''; repaint(); } return true; }
  if (action === 'wblock-no') { sc.wblockConfirm = null; repaint(); return true; }
  if (action === 'wblock-yes') {
    const q = workBlockOf(cs);
    const was = sc.wblockConfirm;
    sc.wblockConfirm = null;
    if (!was || !q || !q.available || workAskWords(q) !== was) { repaint(); return true; }
    runIntent(sc, repaint, () => cs.buyTime('work', q.price), t('work.block_buying'), () => t('work.block_done'), cs);
    return true;
  }
  if (action === 'time-rule') {
    const kind = el.getAttribute('data-kind');
    const n = Number(el.getAttribute('data-n'));
    const r = timeRuleOf(cs, kind);
    if (!r || !Number.isInteger(n) || n < 0 || n > r.perDay || n === r.upTo) return true;
    runIntent(sc, repaint, () => setTimeRule(ctx.account, cs, kind, n), t('work.rule_setting'), () => (n ? t('work.rule_on', { n: whole(n) }) : t('work.rule_off_done')), cs);
    return true;
  }
  return false;
}
