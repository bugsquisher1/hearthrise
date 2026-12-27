// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-wanted.js — BROWSE'S WANTED: EVERYTHING OTHER PLAYERS WANT (?ui=iron; iron.js holds the frame).
//
// One row a thing wanted, what this account holds first, then the dearest: the server's one read (state.js readWanted, 3160-wanted-list.sql), nobody
// named. The account's own Wanted stand under them, each with its Cancel. The picked one's market or terms stand beside it, and Sell opens the Sell
// tab on the goods that fill it: every price, bound and press of a sale stays iron-sell.js's.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, markup } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { kindWords } from '../../item-lore.js';
import { itemName } from '../../widgets/bits.js';
import { nameWithTraits, pieceName } from '../../piece-words.js';
import { slotWords } from '../../market-pieces.js';
import { critName, critShort, meetsCrit } from '../../market-wanted.js';
import { traitName } from '../../../render/source-names.js';
import { bagOf, bankOf } from '../../../session/item-sections.js';
import { readWanted, readItem, sellStack, calmDown } from './state.js';
import { freeToSell } from './sell-pieces.js';
import { slotGlyph } from './wanted.js';
import { pieceSmall } from './iron-rares.js';
import { marksOf, traitAttrs } from '../../trait-tip.js';
import { gp, shopBid, leftShort, leafHtml, rowEl, cell, setRow, noneIn, dealHtml, patchDeal, headHtml, patchHead, marketHtml, patchMarket, weigh, gateRow, rowsHtml } from './iron-parts.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);

export const wantedLeaf = () => leafHtml('wanted', [[t('market.mi_item')], [t('market.how_many'), 'r'], [t('market.price_each'), 'r is-acct']], 'wanted', { pick: true, cls: 'is-two', label: t('market.want_head') });

const heldIn = (list, id) => (list || []).reduce((n, r) => (r.id === id ? n + r.qty : n), 0);
/** What this account could hand over for a Wanted: { bag, storage, pieces, n }, the cheapest Rare first: Sell opens on it, never on the best one. */
function heldFor(cs, w) {
  if (w.crit) { const pieces = freeToSell(cs).filter((p) => meetsCrit(w.crit, p)).sort((a, b) => (a.sell || 0) - (b.sell || 0)); return { bag: 0, storage: 0, pieces, n: pieces.length }; }
  const bag = heldIn(bagOf(cs), w.item), storage = heldIn(bankOf(cs), w.item);
  return { bag, storage, pieces: [], n: bag + storage };
}
/* others' Wanted, what is held first, then the dearest (the server's order for the Rares); the account's own after them */
function listed(v) {
  const { cs, sc } = v, own = (sc.mine ? sc.mine.wanted : []).map((w) => ({ key: 'own:' + w.id, own: w.id, item: w.item, crit: w.crit, each: w.maxEach, top: w.qtyLeft, qty: w.qtyLeft, held: w.held, expiresAt: w.expiresAt }));
  const all = (sc.wanted.rows || []).map((w) => ({ w, n: heldFor(cs, w).n })).sort((a, b) => Number(b.n > 0) - Number(a.n > 0) || b.w.each - a.w.each);
  return all.map((x) => x.w).concat(own);
}
const pickedWant = (v) => { const list = listed(v); return list.find((w) => w.key === v.sc.wanted.pick) || null; };

export function patchWantedList(v) {
  const { cs, sc, root, ctx } = v, f = sc.wanted;
  if (f.rows === null) readWanted(ctx, cs, sc);
  const list = listed(v);
  if (f.rows !== null && !sc.pending && !list.some((w) => w.key === f.pick)) f.pick = list.length ? list[0].key : null;
  const w0 = pickedWant(v);
  if (w0 && w0.item && f.readFor !== w0.item) { f.readFor = w0.item; readItem(ctx, cs, sc, w0.item); }
  rows(root.querySelector('[data-l="wanted"]'), f.rows === null ? [] : list, {
    key: (w) => w.key,
    build: (w) => rowEl(ctx, 'wanted', w.item || w.crit.slot, Object.assign({ 'data-hs-act': 'mi-want', 'data-want': w.key }, w.item ? { 'data-item': w.item } : {}), [['n', 'r'], ['each', 'r g is-acct']], { two: true, rarity: w.crit ? w.crit.rarity : '', art: w.crit ? slotGlyph(ctx.glyphs, w.crit.slot) : '' }),
    patch: (li, w) => {
      const n = w.own ? 0 : heldFor(cs, w).n, small = [w.own ? t('shop.piece_yours') : n ? t('market.mi_owned', { n: whole(n) }) : '', w.crit ? critShort(w.crit) : ''];
      setRow(li, w.item ? itemName(w.item) : critName(w.crit), small.filter(Boolean).join(' · '), f.pick === w.key);
      text(cell(li, 'n'), whole(w.top)); text(cell(li, 'each'), gp(w.each));
    },
  });
  noneIn(root, 'wanted', f.rows === null ? t('market.mi_loading') : list.length ? '' : t('market.mi_nothing_listed'));
}

/** Which sheet stands beside the list: a Rare Wanted being written, goods, a Rare's terms, or none. */
export function wantedMode(v) {
  if (v.sc.wform.piece) return 'pwant';
  const w = v.sc.wanted.rows === null ? null : pickedWant(v);
  return w ? (w.item ? 'wgoods' : 'wrare') : '';
}
export const wantedGoodsHtml = () => headHtml() + marketHtml() + dealHtml();
export const wantedRareHtml = () => headHtml() + '<div class="mk-cols mk-piece"><div class="mk-scr" data-p="l"></div><div class="mk-scr" data-p="r"></div></div>' + dealHtml();

/* the deal: what it pays and what is held for it; the account's own has its gold held and its Cancel instead */
function patchWantDeal(v, w, have, bid) {
  const { sc, sheet } = v, price = [t('market.price_each'), gp(w.each), 'gold'], count = [t('market.how_many'), whole(w.top)];
  if (w.own) {
    patchDeal(sheet, { terms: [price, count, [t('market.mi_expires'), leftShort(w.expiresAt, Date.now())]], label: t('market.mi_gold_held'), amount: gp(w.held),
      go: { act: 'mw-cancel', data: { wanted: w.own }, label: t('market.mi_cancel_listing'), off: sc.pending } });
    return;
  }
  const n = Math.min(have.n, w.top), stop = gateRow(sc) || (n ? bid !== null && bid >= w.each ? [t('market.mi_shop_more'), gp(bid), 'warn'] : null : [t('market.mi_not_enough_items'), null, 'warn']);
  patchDeal(sheet, { terms: [price, count, w.qty > w.top ? [t('market.mi_total'), whole(w.qty)] : null, w.item ? [t('market.s_bag'), whole(have.bag)] : null, w.item ? [t('market.storage'), whole(have.storage)] : null, stop],
    label: t('market.mi_sale_price'), amount: gp(n * w.each), go: { act: 'mi-wsell', label: t('controls.sell'), off: v.off || !n, why: v.offWhy || (stop ? stop[0] : null) } });
}
export function patchWantedGoods(v) {
  const { cs, sc, sheet } = v, w = pickedWant(v), id = w.item, page = sc.page && sc.page.id === id ? sc.page : null, s = page ? page.item : sc.known.get(id) || null, have = heldFor(cs, w), n = w.own ? w.top : Math.min(have.n, w.top) || w.top;
  patchHead(sheet, nameWithTraits(id), kindWords(id));
  patchMarket(sheet, v, id, page, null);
  patchWantDeal(v, w, have, shopBid(cs, id, s));
  weigh(v, { id, name: itemName(id), qty: n, total: n * w.each, price: w.each, typical: s ? s.typical : null });
}
export function patchWantedRare(v) {
  const { cs, sheet } = v, w = pickedWant(v), c = w.crit, have = heldFor(cs, w);
  patchHead(sheet, critName(c), t('market.want_head'), c.rarity);
  markup(sheet.querySelector('[data-p="l"]'), IK.sec(t('market.mi_rare_wanted')) + rowsHtml([[t('market.want_slot'), slotWords(c.slot)], [t('market.want_rarity'), t('item.rarity_' + c.rarity)], [t('market.mi_min_rank'), c.minRank > 1 ? ROMAN[c.minRank] : t('market.mi_any_rank')]])
    + IK.sec(t(c.traits.length > 1 ? 'market.want_traits' : 'market.mi_traits')) + (c.traits.length ? c.traits.map((id) => IK.row(traitName(id) || id, '', { attrs: traitAttrs([{ id, rank: c.minRank }]) })).join('') : rowsHtml([[t('market.want_any_trait')]])));
  markup(sheet.querySelector('[data-p="r"]'), w.own ? '' : IK.sec(t('bag.piece_strip')) + (have.pieces.length ? have.pieces.map((p) => IK.row(pieceName(p), pieceSmall(p), { attrs: traitAttrs(marksOf(p)) })).join('') : rowsHtml([[t('market.mi_no_rares')]])));
  patchWantDeal(v, w, have, null);
  weigh(v, null);
}

/** The presses only this page has. True when one was taken. */
export function actWantedList(o, action, el) {
  const { ctx, cs, sc, repaint } = o, f = sc.wanted;
  if (action === 'mi-want') { f.pick = el.getAttribute('data-want'); sc.wform.piece = null; sc.msg = ''; repaint(); return true; }
  if (action !== 'mi-wsell') return false;
  const w = pickedWant(o), have = w && !w.own ? heldFor(cs, w) : null;
  if (!have || !have.n || sc.pending) return true;
  const source = w.crit ? 'pieces' : have.bag >= Math.min(w.top, have.storage) ? 'bag' : 'storage';   // the bag, unless Storage fills more of it
  sc.msg = '';
  calmDown(ctx, sc);
  sellStack(sc, w.crit ? have.pieces[0].id : w.item, source, w.crit ? undefined : { qty: Math.min(w.top, source === 'bag' ? have.bag : have.storage) });
  repaint();
  return true;
}
