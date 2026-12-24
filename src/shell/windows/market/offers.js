// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/offers.js — TRADE: OFFERS BETWEEN PLAYERS, ON THE WEIGHHOUSE'S OWN BOOK.
//
// An offer is a listing from Storage that only the named player sees and can take (1092-market-reserved.sql; 13-market.md 2.10
// "list for a friend": one book, no second trade window). The tab holds three things, each the server's word:
//   Offers for you   each with Take (the market's own buy, into Storage, at the offer's price; it names the total and asks first, as Buy does)
//                    and Decline (back to its maker)
//   Your offers      each with Cancel (the market's own cancel, back to Storage)
//   Make an offer    a Storage stack, how many, the price each and a player's name, with the fee and the cut before the press
// Names are the server's (hr_offer_view). The typed name only asks the server who it is. Every press is off until the server has
// answered, and a lost answer keeps its key so the next press is the same request (market-gesture.js).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { itemIconHtml, itemName, itemNameFor } from '../../widgets/bits.js';
import { withNeed } from '../../gear-gate.js';
import { bankOf, goldOf } from '../../../session/item-sections.js';
import { sendOffer, declineOffer, OFFER_NAME_MAX } from '../../../session/offer-intents.js';
import { marketBuy, marketCancel } from '../../../session/market-intents.js';
import { marketKey, answerLost } from '../../../session/market-gesture.js';
import { feeOf, leftWords, goldWords } from '../../market-model.js';
import { refusalText } from '../../intent-words.js';
import { asksFirst, askStands, dropAsk } from '../../armed-ask.js';
import { readNamed, rereadAll, cancelKey, cancelAsks, cancelWord, holdGesture, dropGesture, offersView } from './state.js';
import { t } from '../../../render/player-text.js';
import { uiIron } from '../../../render/ui-skin.js';
import { mw } from './iron-words.js';

const field = (id, label, input) => '<div class="hw-mk-field"><label for="' + id + '">' + esc(label) + '</label>' + input + '</div>';

/** The Trade pane's skeleton. */
export function offersHtml() {
  return '<section class="hw-pane hw-mk-book hw-mk-offers" data-pane="offers">'
    + '<h3 class="hw-ledger-head is-on hw-mk-in-head">' + esc(t('shop.offer_in_head')) + '</h3><ul class="hw-ledger hw-mk-in"></ul>'
    + '<p class="hh-empty hw-mk-in-none"></p><p class="hw-cap hw-mk-in-more"></p>'
    + '<h3 class="hw-ledger-head is-on hw-mk-out-head">' + esc(t('shop.offer_out_head')) + '</h3><ul class="hw-ledger hw-mk-out"></ul>'
    + '<p class="hh-empty hw-mk-out-none"></p>'
    + '<h3 class="hw-ledger-head is-on">' + esc(t('shop.offer_make_head')) + '</h3>'
    + field('hw-mk-of-item', t('shop.offer_item'), '<select id="hw-mk-of-item" class="hh-select" data-hs-act="of-item"></select>')
    + field('hw-mk-of-qty', t('shop.offer_qty'), '<input id="hw-mk-of-qty" type="number" min="1" step="1" class="hh-num" data-hs-act="of-qty">')
    + field('hw-mk-of-ask', t('shop.offer_price'), '<input id="hw-mk-of-ask" type="number" min="1" step="1" class="hh-num" data-hs-act="of-ask">')
    + field('hw-mk-of-to', t('shop.offer_to'), '<input id="hw-mk-of-to" type="text" maxlength="' + OFFER_NAME_MAX + '" autocomplete="off" class="hh-num hw-mk-to" data-hs-act="of-to" placeholder="'
      + esc(t('shop.offer_to_hint')) + '">')
    + '<p class="hw-mk-terms hw-mk-of-terms"></p><p class="hw-why hw-mk-of-why"></p>'
    + '<div class="hw-mk-do"><button type="button" class="hw-primary is-on" data-hs-act="of-send"></button></div></section>';
}

const whole0 = (raw) => { const n = Math.floor(Number(raw)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };

/* A refusal in the tab's own words where the server's code is an offer's, else the market's and the game's table. */
function said(r, cs) {
  if (r && r.error === 'too_many_offers') return t('shop.offer_too_many', { limit: whole((r.figures && r.figures.limit) || 0) });
  if (r && r.error === 'gone') return t('shop.offer_gone');
  return refusalText(r, cs);
}

/* TAKE ASKS FIRST (played 2026-12-23: one press paid the whole offer, and the row said only the price each; Buy asks). The question names this
   offer at this count and price, so one that moved is asked anew; a lost answer's retry was confirmed already. Under ?ui=iron the sheet beside it
   says what is left, live, while the hunt pays in: the question does not say it a second time, as it stood when asked. */
const takeKey = (o) => 'take:' + o.id + ':' + o.qty + ':' + o.each;
/** Is this offer's Take asked, its words still on the line? */
export const takeAsked = (sc, o) => askStands(sc, takeKey(o));
function takeAsks(sc, cs, o, sheet) {
  if (sc.offers.keys.has('take:' + o.id)) return false;
  const purse = sheet ? null : goldOf(cs), total = o.qty * o.each, words = { count: whole(o.qty), name: itemNameFor(o.item, o.qty), price: goldWords(total) };
  return asksFirst(sc, { key: takeKey(o), words: purse === null ? t('shop.market_buy_ask', words) : t('shop.market_buy_ask_left', { ...words, left: goldWords(Math.max(0, purse - total)) }) });
}

/* Why Offer is off, from the form and the server's summary of the stack (its floor, ceiling and listable rule); '' when it may go. */
function formWhy(f, have, s) {
  if (!f.item || !have) return t('shop.offer_pick');
  if (s && !s.listable) return t('shop.offer_not_tradeable');
  const qty = whole0(f.qty), ask = whole0(f.ask);
  if (!qty) return t('shop.offer_qty');
  if (qty > have.qty) return t('shop.offer_qty_max', { have: whole(have.qty) });
  if (!ask) return t('shop.offer_price');
  if (s && s.floor !== null && ask < s.floor) return t('shop.offer_min', { floor: whole(s.floor) });
  if (s && s.ceiling !== null && ask > s.ceiling) return t('shop.offer_max', { ceiling: whole(s.ceiling) });
  if (!f.to.trim()) return t('shop.offer_need_name');
  return '';
}

function patchRows(v, list, sel, mine) {
  const { sc, root, ctx, cs } = v;
  const purse = goldOf(cs);
  const now = Date.now();
  rows(root.querySelector(sel), list, {
    key: (o) => o.id,
    build: (o) => element(ctx.doc, '<li class="hw-line"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, o.item) + '</span><span class="hw-line-name"><b>'
      + esc(itemName(o.item)) + '</b><small></small></span>'
      + (mine ? '<button type="button" class="hh-tool" data-hs-act="of-cancel" data-listing="' + esc(o.id) + '">' + esc(t('controls.cancel')) + '</button>'
        : '<button type="button" class="hh-tool is-primary" data-hs-act="of-take" data-listing="' + esc(o.id) + '">' + esc(t('controls.take')) + '</button>'
          + '<button type="button" class="hh-tool" data-hs-act="of-decline" data-listing="' + esc(o.id) + '">' + esc(t('controls.decline')) + '</button>'
          + '<button type="button" class="hh-tool" data-hs-act="of-keep" hidden>' + esc(t('controls.cancel')) + '</button>')
      + '</li>'),
    patch: (li, o) => {
      const words = { name: o.who, qty: whole(o.qty), each: whole(o.each), left: leftWords(o.expiresAt, now) };
      if (mine) {
        text(li.querySelector('small'), withNeed(cs, o.item, t('shop.offer_out_row', words)));
        const cancel = li.querySelector('[data-hs-act="of-cancel"]');
        prop(cancel, 'disabled', sc.pending);
        text(cancel, cancelWord(sc, o.id));
        return;
      }
      const take = li.querySelector('[data-hs-act="of-take"]');
      /* a purse that cannot pay the offer: the offer's own line says how much it needs, and Take is off */
      const short = purse !== null && purse < o.qty * o.each ? t('shop.offer_take_short', { need: whole(o.qty * o.each) }) : '';
      text(li.querySelector('small'), withNeed(cs, o.item, short ? t('shop.offer_in_row_short', { ...words, need: whole(o.qty * o.each) }) : t('shop.offer_in_row', words)));
      prop(take, 'disabled', v.off || !!short);
      attr(take, 'data-off-why', v.offWhy || short || null);
      const asked = takeAsked(sc, o), decline = li.querySelector('[data-hs-act="of-decline"]');
      text(take, asked ? t('shop.market_buy_confirm', { count: whole(o.qty), price: goldWords(o.qty * o.each) }) : t('market.buy_for', { qty: whole(o.qty), total: goldWords(o.qty * o.each) }));
      prop(decline, 'disabled', sc.pending);
      prop(decline, 'hidden', asked);
      prop(li.querySelector('[data-hs-act="of-keep"]'), 'hidden', !asked);
    },
  });
}

/** Paint the Trade pane. */
export function patchOffers(v) {
  const { cs, sc, root, ctx } = v;
  const f = sc.offers;
  const view = offersView(ctx.account);
  const pane = root.querySelector('.hw-mk-offers');
  const forYou = view ? view.forYou : [], yours = view ? view.yours : [];
  patchRows(v, forYou, '.hw-mk-in', false);
  patchRows(v, yours, '.hw-mk-out', true);
  const inNone = pane.querySelector('.hw-mk-in-none'), outNone = pane.querySelector('.hw-mk-out-none');
  text(inNone, view && !forYou.length ? t('shop.offer_in_none') : '');
  cls(inNone, 'is-on', !!(view && !forYou.length));
  text(outNone, view && !yours.length ? t('shop.offer_out_none') : '');
  cls(outNone, 'is-on', !!(view && !yours.length));
  /* an empty list needs no head over it: its one line says it (Tyler 2026-12-19) */
  cls(pane.querySelector('.hw-mk-in-head'), 'is-on', !view || forYou.length > 0);
  cls(pane.querySelector('.hw-mk-out-head'), 'is-on', !view || yours.length > 0);
  text(pane.querySelector('.hw-mk-in-more'), view && view.forYouTotal > forYou.length
    ? t('shop.offer_in_more', { shown: whole(forYou.length), total: whole(view.forYouTotal) }) : '');

  /* THE FORM: Storage's stacks, each with the server's summary (floor, ceiling, listable) read like the Sell tab's. */
  const stored = (bankOf(cs) || []).slice().sort((a, b) => itemName(a.id).localeCompare(itemName(b.id)));
  if (stored.length) readNamed(ctx, cs, sc, stored.map((r) => r.id));
  if (f.item && !stored.some((r) => r.id === f.item)) { f.item = null; f.qty = ''; f.ask = ''; f.filled = null; }
  const g = f.gesture;
  const pick = pane.querySelector('[data-hs-act="of-item"]');
  const want = stored.map((r) => r.id + ':' + r.qty).join(',');   // a count that moved relabels its option
  if (pick.getAttribute('data-ids') !== want) {
    attr(pick, 'data-ids', want);
    pick.innerHTML = '<option value="">' + esc(stored.length ? t('shop.offer_pick') : t('shop.offer_storage_empty')) + '</option>'
      + stored.map((r) => '<option value="' + esc(r.id) + '">' + esc(itemName(r.id) + ' (' + whole(r.qty) + ')') + '</option>').join('');
  }
  prop(pick, 'value', g ? g.item : f.item || '');
  const have = f.item ? stored.find((r) => r.id === f.item) || null : null;
  const s = f.item ? sc.known.get(f.item) || null : null;
  /* The first price is the shop's floor, the least the book accepts (a gift is an offer at the floor). */
  if (f.item && f.filled !== f.item && s && s.floor !== null) { f.ask = String(s.floor); f.filled = f.item; }
  /* all of it, once an item: a box the player cleared stays clear (iron-offers.js, the same) */
  if (f.item && f.qty === '' && have && f.cleared !== f.item) { f.qty = String(have.qty); f.cleared = f.item; }
  for (const [sel, key] of [['of-qty', 'qty'], ['of-ask', 'ask'], ['of-to', 'to']]) {
    const el = pane.querySelector('[data-hs-act="' + sel + '"]');
    if (ctx.doc.activeElement !== el) prop(el, 'value', g ? String(g[key]) : f[key]);
    prop(el, 'disabled', v.off || !!g);
  }
  prop(pick, 'disabled', v.off || !!g);
  const why = g ? '' : formWhy(f, have, s);
  const qty = g ? g.qty : whole0(f.qty), ask = g ? g.ask : whole0(f.ask);
  const rules = sc.rules;
  const fee = rules && qty && ask ? feeOf(rules, qty, ask) : null;
  const purse = goldOf(cs);
  const short = fee !== null && purse !== null && purse < fee ? t('shop.offer_take_short', { need: whole(fee) }) : '';
  text(pane.querySelector('.hw-mk-of-terms'), rules && fee !== null && !why
    ? t('shop.offer_terms', { fee: whole(fee), cut: rules.cutBp / 100, days: Math.round(rules.ttlH / 24) }) : '');
  text(pane.querySelector('.hw-mk-of-why'), why || short || f.msg);
  const press = pane.querySelector('[data-hs-act="of-send"]');
  text(press, qty && ask ? t('shop.offer_press', { qty: whole(qty), each: whole(ask) }) : t('shop.offer_make_head'));
  prop(press, 'disabled', v.off || !!why || !!short);
  attr(press, 'data-off-why', v.offWhy || why || short || null);
}

/* ONE PRESS, ONE KEY: the offer. A lost answer keeps the gesture and the next press resends exactly it. */
async function runSend(o) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.offers;
  const g = f.gesture || holdGesture(f, { item: f.item, qty: whole0(f.qty), ask: whole0(f.ask), to: f.to.trim(), key: marketKey() });
  sc.pending = true;
  sc.msg = mw('shop.offer_sending');
  f.msg = '';
  repaint();
  let r;
  try { r = await sendOffer(ctx.account, cs, { item: g.item, qty: g.qty, askEach: g.ask, to: g.to, key: g.key }); } catch (e) { r = { ok: false, error: 'network' }; }
  const no = r.ok ? '' : said(r, cs);   // a refusal in the server's words (a lost answer says its own line below)
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('shop.offer_lost'); repaint(); return; }
  dropGesture(f);
  if (r.ok) {
    sc.msg = mw('shop.offer_sent', { qty: whole(g.qty), item: itemNameFor(g.item, g.qty), name: typeof r.body.to === 'string' ? r.body.to : g.to });
    f.item = null; f.qty = ''; f.ask = ''; f.to = ''; f.filled = null;
  } else sc.msg = no;
  repaint();
  await rereadAll(ctx, cs, sc);
}

/* A row's press (Take, Decline, Cancel): one key per row until a definite answer. */
async function runRow(o, kind, id) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.offers;
  const view = offersView(ctx.account);
  const list = view ? (kind === 'cancel' ? view.yours : view.forYou) : [];
  const row = list.find((x) => x.id === id);
  if (!row) return;
  if (!f.keys.has(kind + ':' + id)) f.keys.set(kind + ':' + id, kind === 'cancel' ? cancelKey(sc, id) : marketKey());
  const key = f.keys.get(kind + ':' + id);
  sc.pending = true;
  repaint();
  let r;
  try {
    r = kind === 'take' ? await marketBuy(ctx.account, cs, { listing: id, qty: row.qty, maxEach: row.each, deliver: 'storage', key })
      : kind === 'decline' ? await declineOffer(ctx.account, cs, id, key)
        : await marketCancel(ctx.account, cs, id, key);
  } catch (e) { r = { ok: false, error: 'network' }; }
  const no = r.ok ? '' : said(r, cs);   // a refusal in the server's words (a lost answer says its own line below)
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('shop.offer_lost'); repaint(); return; }
  f.keys.delete(kind + ':' + id);
  if (kind === 'cancel') sc.cancels.delete(id);
  if (r.ok && kind === 'take') sc.iron.kick = 3;
  const words = { qty: whole(row.qty), item: itemNameFor(row.item, row.qty), name: row.who };
  sc.msg = !r.ok ? no : mw(kind === 'take' ? 'shop.offer_taken' : kind === 'decline' ? 'shop.offer_declined' : 'shop.offer_cancelled', words);
  repaint();
  await rereadAll(ctx, cs, sc);
}

/** The Trade tab's presses. True when one was handled. */
export function actOffers(o, action, ev, el) {
  const { sc, repaint } = o;
  const f = sc.offers;
  if (action === 'of-qty' && ev.type === 'input') { f.qty = el.value.slice(0, 12); repaint(); return false; }
  if (action === 'of-ask' && ev.type === 'input') { f.ask = el.value.slice(0, 12); f.filled = f.item; repaint(); return false; }
  if (action === 'of-to' && ev.type === 'input') { f.to = el.value.slice(0, OFFER_NAME_MAX); repaint(); return false; }
  if (action === 'of-item' && (ev.type === 'change' || ev.type === 'input')) {
    f.item = el.value || null; f.qty = ''; f.ask = ''; f.filled = null; f.cleared = null; f.msg = '';
    repaint();
    return true;
  }
  if (ev.type !== 'click') return false;
  if (action === 'of-send') { if (!sc.pending && !el.disabled && f.item) runSend(o); return true; }
  const id = el.getAttribute('data-listing');
  if (action === 'of-take') {
    if (sc.pending || el.disabled || !id) return true;
    const view = offersView(o.ctx.account), row = view ? view.forYou.find((x) => x.id === id) : null;
    if (row && takeAsks(sc, o.cs, row, uiIron(o.ctx.doc))) repaint(); else runRow(o, 'take', id);
    return true;
  }
  if (action === 'of-keep') { dropAsk(sc); repaint(); return true; }
  if (action === 'of-decline') { if (!sc.pending && !el.disabled && id) runRow(o, 'decline', id); return true; }
  if (action === 'of-cancel') {
    if (sc.pending || el.disabled || !id) return true;
    const row = sc.mine ? sc.mine.listings.find((x) => x.id === id) : null;
    if (cancelAsks(sc, id, 'storage', row ? row.fee : null)) repaint(); else runRow(o, 'cancel', id);
    return true;
  }
  return false;
}

