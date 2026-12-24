// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-offers.js — OFFERS: WHAT PLAYERS SENT YOU, WHAT YOU SENT, AND A NEW ONE (?ui=iron; iron.js holds the frame).
//
// The rows are the account's one view (state.js offersView); the presses are offers.js's (of-*). An offer comes from Storage and only the named
// player sees it. Its first price is the Shop's, the least the server takes: the market's own prices stand in the book beside it as numbers.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole, short } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { bankOf, goldOf } from '../../../session/item-sections.js';
import { OFFER_NAME_MAX } from '../../../session/offer-intents.js';
import { feeOf, netLotOf } from '../../market-model.js';
import { offersView, readNamed, readItem, cancelAsked } from './state.js';
import { listTerms } from './iron-sell.js';
import { takeAsked } from './offers.js';
import { gp, whole0, leftShort, leafHtml, rowEl, cell, setRow, noneIn, well, field, press, dealHtml, patchDeal, patchWell, headHtml, patchHead, marketHtml, patchMarket, weigh, gateRow, needRow, closedRow, lostRows, purseRows } from './iron-parts.js';

const heads = (first) => [[first], [t('market.how_many'), 'r'], [t('market.price_each'), 'r'], [t('market.mi_expires'), 'r'], [t('market.mi_total'), 'r is-acct']];
export const offersLeaf = () => leafHtml('offers', heads(t('market.mi_received')), 'in', { pick: true, cls: 'is-two is-in' }) + '<p class="mk-shown" hidden></p>' + leafHtml('offers', heads(t('market.mi_sent')), 'out', { pick: true, cls: 'is-two' });

const viewOfOffers = (v) => offersView(v.ctx.account) || { forYou: [], yours: [], forYouTotal: 0 };
/** The offer picked: { o, inn } or null (a new one is being made). */
export function pickedOffer(v) {
  const view = viewOfOffers(v), id = v.sc.iron.offer, inn = view.forYou.find((o) => o.id === id), out = inn ? null : view.yours.find((o) => o.id === id);
  return inn ? { o: inn, inn: true } : out ? { o: out, inn: false } : null;
}
export const offersMode = (v) => { const p = pickedOffer(v); return p ? (p.inn ? 'offin' : 'offout') : v.sc.iron.offer === 'new' ? 'offnew' : ''; };

export function patchOffersList(v) {
  const { sc, root, ctx } = v, read = offersView(ctx.account), view = viewOfOffers(v), now = Date.now();
  if (read && sc.iron.offer !== 'new' && !sc.pending && !pickedOffer(v)) sc.iron.offer = view.forYou.length ? view.forYou[0].id : view.yours.length ? view.yours[0].id : 'new';
  for (const [name, list, who] of [['in', view.forYou, 'market.mi_from'], ['out', view.yours, 'market.mi_to']]) {
    rows(root.querySelector('[data-l="' + name + '"]'), list, {
      key: (o) => o.id,
      build: (o) => rowEl(ctx, 'offers', o.item, { 'data-hs-act': 'mi-offer', 'data-listing': o.id, 'data-item': o.item }, [['n', 'r'], ['each', 'r g'], ['left', 'r'], ['tot', 'r g is-acct']], { two: true }),
      patch: (li, o) => {
        setRow(li, itemName(o.item), t(who, { name: o.who }), sc.iron.offer === o.id);
        text(cell(li, 'n'), whole(o.qty)); text(cell(li, 'each'), gp(o.each)); text(cell(li, 'left'), leftShort(o.expiresAt, now)); text(cell(li, 'tot'), gp(o.qty * o.each));
      },
    });
    noneIn(root, name, list.length ? '' : read ? t('market.never_yet') : t('market.mi_loading'));
  }
  const more = root.querySelector('.mk-shown'), cut = view.forYouTotal > view.forYou.length;
  prop(more, 'hidden', !cut); text(more, cut ? t('shop.offer_in_more', { shown: whole(view.forYou.length), total: whole(view.forYouTotal) }) : '');
}

/* the item page the sheet's book and chart read (state.js readItem keeps an answer only for what is being looked at) */
function look(v, id) {
  const { sc, ctx, cs } = v;
  sc.iron.look = id;
  if (sc.page && sc.page.id === id) return sc.page;
  readItem(ctx, cs, sc, id);
  return null;
}
const typicalOf = (sc, id, page) => { const s = page ? page.item : sc.known.get(id) || null; return s ? s.typical : null; };

export const offerHtml = () => headHtml() + marketHtml() + dealHtml();
export function patchOfferSheet(v) {
  const { cs, sc, sheet } = v, { o, inn } = pickedOffer(v), tot = o.qty * o.each, page = look(v, o.item), purse = goldOf(cs), short0 = purse !== null && purse < tot, now = Date.now();
  patchHead(sheet, itemName(o.item), t(inn ? 'market.mi_offer_from' : 'market.mi_offer_to', { name: o.who }));
  patchMarket(sheet, v, o.item, page, null);
  const facts = [[t('market.how_many'), whole(o.qty)], [t('market.price_each'), gp(o.each), 'gold'], [t('market.mi_expires'), leftShort(o.expiresAt, now)]], data = { listing: o.id };
  /* Accept asks first (offers.js of-take): the line under the sheet names the total, the press answers it, and Cancel stands where Decline was */
  const asked = inn && takeAsked(sc, o);
  const held = ['take', 'decline', 'cancel'].some((k) => sc.offers.keys.has(k + ':' + o.id)) && !sc.pending;
  if (inn) patchDeal(sheet, { terms: held ? lostRows(t('market.mi_offer')) : [...facts, needRow(cs, o.item), ...(closedRow(sc) ? [closedRow(sc)] : gateRow(sc) ? [gateRow(sc)] : purseRows(v.ctx, cs, tot))], label: t('market.mi_total_cost'), amount: gp(tot),
    back: asked ? { act: 'of-keep', data, label: t('controls.cancel') } : { act: 'of-decline', data, label: t('controls.decline'), off: sc.pending },
    go: { act: 'of-take', data, label: t(asked ? 'market.mi_confirm' : 'market.mi_accept'), sel: asked, off: v.off || short0, why: v.offWhy || (short0 ? t('market.need_more', { left: gp(tot - purse) }) : null) } });
  else {
    const asked = cancelAsked(sc, o.id), r = sc.rules, net = r ? netLotOf(r, o.qty, o.each) - feeOf(r, o.qty, o.each) : 0;
    patchDeal(sheet, { terms: held ? lostRows(t('market.mi_offer')) : [...facts, [t('market.ir_fee'), t('market.mi_no_refund')]], label: t('market.mi_net'), amount: gp(Math.max(0, net)),
      go: { act: 'of-cancel', data, label: t(asked ? 'market.mi_confirm_cancel' : 'market.mi_cancel_offer'), off: sc.pending, sel: asked } });
  }
  weigh(v, { id: o.item, name: itemName(o.item), qty: o.qty, total: tot, price: o.each, typical: typicalOf(sc, o.item, page) });
}

/* ── A NEW OFFER ── */
export const newOfferHtml = () => '<div class="mk-hd"><h3 class="mk-t">' + esc(t('market.mi_new_offer')) + '</h3><span class="mk-s">' + esc(t('market.mi_from_storage')) + '</span></div><div class="mk-socks" role="listbox" aria-label="' + esc(t('market.storage')) + '"></div>'
  + marketHtml() + dealHtml(field(t('market.mi_player_name'), well('of-to', { type: 'text', max: OFFER_NAME_MAX, label: t('market.mi_player_name'), cls: 'is-name' }))
    + field(t('market.how_many'), well('of-qty', { label: t('market.how_many') }) + press(t('market.all'), 'mi-offer-all') + '<span class="mk-fl is-end">' + esc(t('market.price_each')) + '</span>' + well('of-ask', { label: t('market.price_each') })));
export function patchNewOffer(v) {
  const { cs, sc, ctx, sheet } = v, f = sc.offers, g = f.gesture, lost = !!g && !sc.pending, off = v.off || !!g, purse = goldOf(cs), r = sc.rules;
  const stored = (bankOf(cs) || []).slice().sort((a, b) => itemName(a.id).localeCompare(itemName(b.id)));
  if (stored.length) readNamed(ctx, cs, sc, stored.map((x) => x.id));
  const can = stored.filter((x) => { const s = sc.known.get(x.id); return !s || s.listable; });
  if (!g && f.item && !stored.some((x) => x.id === f.item)) f.item = null;
  if (!f.item && !sc.pending) { const first = can.find((x) => sc.known.has(x.id)); if (first) { f.item = first.id; f.cleared = null; f.qty = ''; f.ask = ''; f.filled = null; } }
  const id = g ? g.item : f.item, have = stored.find((x) => x.id === id) || null, page = id ? look(v, id) : null, s = id ? (page ? page.item : sc.known.get(id) || null) : null;
  if (id && f.filled !== id && s && s.floor !== null) { f.ask = String(s.floor); f.filled = id; }
  if (id && f.qty === '' && have && !(f.cleared === id)) { f.qty = String(have.qty); f.cleared = id; }
  rows(sheet.querySelector('.mk-socks'), can, {
    key: (x) => x.id,
    build: (x) => element(ctx.doc, '<button type="button" class="ik-sock" role="option" data-hs-act="mi-offer-item" data-item="' + esc(x.id) + '" aria-label="' + esc(itemName(x.id)) + '">' + itemIconHtml(ctx.glyphs, x.id) + '<span class="ik-q"></span></button>'),
    patch: (b, x) => { text(b.querySelector('.ik-q'), short(x.qty)); attr(b, 'aria-selected', String(x.id === id)); prop(b, 'disabled', off); },
  });
  for (const [act, k] of [['of-to', 'to'], ['of-qty', 'qty'], ['of-ask', 'ask']]) patchWell(sheet, ctx.doc, act, g ? g[k] : f[k], off);
  prop(sheet.querySelector('[data-hs-act="mi-offer-all"]'), 'disabled', off || !have);
  for (const sel of ['.mk-glance', '.mk-cols']) prop(sheet.querySelector(sel), 'hidden', !id);
  if (id) patchMarket(sheet, v, id, page, null);
  const qty = g ? g.qty : whole0(f.qty), ask = g ? g.ask : whole0(f.ask), tot = qty * ask, cut = r ? tot - netLotOf(r, qty, ask) : 0, fee = r && qty && ask ? feeOf(r, qty, ask) : 0;
  const why = !id ? [t(stored.length ? 'market.mi_no_goods_pick' : 'market.mi_storage_empty'), null] : s && !s.listable ? [t('market.mi_untradeable'), null, 'warn'] : !qty ? [t('market.mi_enter_qty'), null, 'warn'] : have && qty > have.qty ? [t('market.mi_not_enough_items'), t('market.mi_owned', { n: whole(have.qty) }), 'warn']
    : !ask ? [t('market.mi_enter_price'), null, 'warn'] : s && s.floor !== null && ask < s.floor ? [t('market.mi_min_price'), gp(s.floor), 'warn'] : s && s.ceiling !== null && ask > s.ceiling ? [t('market.mi_max_price'), gp(s.ceiling), 'warn']
    : !f.to.trim() ? [t('market.mi_enter_player'), null] : purse !== null && purse < fee ? [t('market.mi_not_enough'), t('market.mi_short', { gold: gp(fee - purse) }), 'warn'] : null;
  patchDeal(sheet, { terms: lost ? lostRows(t('market.mi_offer')) : listTerms(sc, tot, cut, fee, closedRow(sc) || gateRow(sc) || why), note: lost ? '' : t('market.mi_offer_note'), label: t('market.mi_net'), amount: gp(Math.max(0, tot - cut - fee)),
    back: lost ? { act: 'mi-offer-forget', label: t('controls.cancel') } : null, go: { act: 'of-send', label: lost ? t('controls.try_again') : t('market.mi_send_offer'), off: v.off || (!g && !!why), why: v.offWhy || (why ? why[0] : null) } });
  weigh(v, id ? { id, name: itemName(id), qty, total: tot, price: ask, typical: typicalOf(sc, id, page), quiet: !ask } : null);
}
