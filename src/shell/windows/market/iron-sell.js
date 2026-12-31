// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-sell.js — SELL: A STACK OR A RARE, AND WHAT IT PAYS (?ui=iron; iron.js holds the frame).
//
// The stacks, the first price, the bounds and the lost answer are sell.js's and sell-pieces.js's own rules, and so are the presses (ms-*,
// mp-*): this file only draws them. A PRICE A PRESS FILLS IN IS NEVER ANOTHER PLAYER'S (Security market review change 5): the catalogue's, the
// one that matches the Shop and the account's own last one. Everyone else's prices stand in the book beside it, as numbers.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, attr, prop } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { kindWords } from '../../item-lore.js';
import { itemName } from '../../widgets/bits.js';
import { pieceName, nameWithTraits } from '../../piece-words.js';
import { marksOf, traitMark } from '../../trait-tip.js';
import { notListableWords } from '../../market-words.js';
import { bagOf, bankOf, goldOf, rulesOf as bagRulesOf, nameOf } from '../../../session/item-sections.js';
import { piecesOf } from '../../../session/piece-sections.js';
import { feeOf, netEachOf, netLotOf, evenListAsk } from '../../market-model.js';
import { pieceChips, lowestOther } from '../../market-pieces.js';
import { askDemand, demandOf, pieceDemandOf } from '../../market-demand.js';
import { viewOf, readItem, readNamed, readLow, stackPick, calming } from './state.js';
import { stacksOf, sellSuggested, lastAsk, setupHolding, fillPrice } from './sell.js';
import { lastPieceAsk, keptPieces, freeToSell } from './sell-pieces.js';
import { levelCell, pieceSmall, pieceKind, pieceColsHtml, patchPieceCols, partySec, originSec } from './iron-rares.js';
import { gp, whole0, shopBid, leafHtml, rowEl, cell, setRow, noneIn, well, field, press, dealHtml, patchDeal, patchWell, headHtml, patchHead, nameCard, marketHtml, patchMarket, weigh, gateRow, closedRow, lostRows, wantedAt } from './iron-parts.js';

/** Where Sell takes from now: the bag, Storage or the account's Rares (while the server sends them). */
export function sellSource(v) {
  const { cs, sc } = v, f = sc.sell, lit = !!piecesOf(cs);
  f.source = f.source === 'pieces' && !lit ? viewOf(cs).source : f.source || viewOf(cs).source;
  return f.source;
}
export const sellIndex = (cs) => [{ act: 'ms-from', attr: 'data-from', id: 'bag', l: t('market.s_bag') }, { act: 'ms-from', attr: 'data-from', id: 'storage', l: t('market.storage') },
  ...(piecesOf(cs) ? [{ act: 'ms-from', attr: 'data-from', id: 'pieces', l: t('bag.piece_strip'), gap: true }] : [])];

export const stacksLeaf = () => leafHtml('sell', [[t('market.mi_item')], [t('market.how_many'), 'r'], [t('market.mi_shop_pays'), 'r is-acct'], [t('market.mi_lowest'), 'r is-sub']], 'stacks', { pick: true, label: t('market.what_to_sell') });
export const ownRaresLeaf = () => leafHtml('sellp', [[t('market.mi_item')], [t('market.mi_level'), 'r'], [t('market.mi_shop_pays'), 'r is-acct'], [t('market.want_tip_k'), 'r is-sub']], 'own', { pick: true, cls: 'is-two', label: t('bag.piece_strip') });

/* WHAT ANOTHER PLAYER WANTS STANDS FIRST AND SAYS ITS PRICE (Tyler 2026-12-26: a seller saw a Wanted only after picking that very item). One read an
   opening and one after a press, for the bag, Storage and the Rares together (market-demand.js); a Wanted the Shop matches is not named. */
function askWanted(v) {
  const { cs, sc, ctx } = v;
  if (!sc.rules || sc.closed || sc.locked) return;
  askDemand(cs, 'market', (bagOf(cs) || []).concat(bankOf(cs) || []).map((r) => r.id), freeToSell(cs).map((p) => p.id)).then((read) => { if (read) ctx.refresh('market'); });
}
/** The best another player pays for a stack of `id`, or null: the picked item's own page, read last, before the list's read. */
export function wantedEach(v, id) {
  const { cs, sc } = v, page = sc.sell.pick === id && sc.page && sc.page.id === id ? sc.page : null, b = page ? page.bids : demandOf(cs, id), each = b ? (page ? b.bestEach : b.each) : null, bid = shopBid(cs, id, sc.known.get(id) || null);
  return each !== null && (bid === null || each > bid) ? each : null;
}
const wantedFirst = (list, each) => { const w = list.filter((x) => each(x) !== null); return w.length ? w.concat(list.filter((x) => each(x) === null)) : list; };
const rareWant = (cs, p) => { const w = pieceDemandOf(cs, p.id); return w ? w.each : null; };

export function patchStacks(v) {
  askWanted(v);
  const { cs, sc, root, ctx } = v, f = sc.sell, { shown: named, kept } = stacksOf(cs, sc, f.source), shown = wantedFirst(named, (r) => wantedEach(v, r.id)), all = shown.concat(kept);
  if (shown.length) readNamed(ctx, cs, sc, shown.map((r) => r.id));
  /* A STACK THAT WENT, LISTED OR NOT, HANDS ITS PLACE TO NO OTHER: the press stands under the pointer, and a second one listed the next stack
     whole (town review, Market 3). Nothing is picked then until the player picks. */
  if (!sc.pending && f.pick && all.length && !all.some((r) => r.id === f.pick)) { f.pick = null; f.rest = true; }
  /* the tab opens on the first stack the server would list, once it has said so; a stack picked from elsewhere (the bag's menu, List Again)
     reads its own page */
  if (!sc.pending && !f.pick && !f.rest) {
    const first = shown.find((r) => sc.known.has(r.id)) || (sc.closed ? shown[0] : null);
    f.pick = first ? first.id : null; f.qty = ''; f.ask = ''; f.filled = null;
  }
  if (f.pick && f.readFor !== f.pick) { f.readFor = f.pick; readItem(ctx, cs, sc, f.pick); }
  rows(root.querySelector('[data-l="stacks"]'), all, {
    key: (r) => r.id + (kept.includes(r) ? ':kept' : wantedEach(v, r.id) !== null ? ':want' : ''),
    build: (r) => { const no = kept.includes(r); return rowEl(ctx, 'sell', r.id, no ? { title: notListableWords((sc.known.get(r.id) || {}).why) } : { 'data-hs-act': 'ms-pick', 'data-item': r.id }, [['n', 'r'], ['shop', 'r g is-acct'], ['low', 'r g is-sub']], { plain: no, two: !no && wantedEach(v, r.id) !== null, wanted: true }); },
    patch: (li, r) => {
      const s = sc.known.get(r.id) || null, bid = shopBid(cs, r.id, s), no = !!s && !s.listable, want = no ? null : wantedEach(v, r.id);
      setRow(li, itemName(r.id), want === null ? '' : t('market.want_tip_k') + ' ' + gp(want), no ? undefined : f.pick === r.id, no);
      text(cell(li, 'n'), whole(r.qty)); text(cell(li, 'shop'), bid === null ? '–' : gp(bid));
      text(cell(li, 'low'), no ? t('market.mi_untradeable') : s && s.forSale && s.lowest !== null ? gp(s.lowest) : '–');
    },
  });
  noneIn(root, 'stacks', all.length ? '' : t('market.mi_no_goods'));
}

export function patchOwnRares(v) {
  askWanted(v);
  const { cs, sc, root, ctx } = v, f = sc.sell, free = wantedFirst(freeToSell(cs), (p) => rareWant(cs, p));
  if (!sc.pending && f.piece && free.length && !free.some((p) => p.id === f.piece)) { f.piece = null; f.rest = true; f.pask = ''; }
  if (!sc.pending && !f.piece && !f.rest) { f.piece = free.length ? free[0].id : null; f.pask = ''; }
  rows(root.querySelector('[data-l="own"]'), free, {
    key: (p) => p.id,
    build: (p) => rowEl(ctx, 'sellp', p, { 'data-hs-act': 'mp-pick', 'data-piece': p.id }, [['lv', 'r'], ['shop', 'r g is-acct'], ['want', 'r g is-sub']], { two: true, rarity: p.rarity }),
    patch: (li, p) => { attr(li, 'data-traits', traitMark(marksOf(p)) || null); setRow(li, pieceName(p), pieceSmall(p), f.piece === p.id); text(cell(li, 'lv'), levelCell(p)); text(cell(li, 'shop'), p.sell === null ? '–' : gp(p.sell)); const w = rareWant(cs, p); text(cell(li, 'want'), w === null ? '–' : gp(w)); },
  });
  noneIn(root, 'own', free.length ? '' : t('market.mi_no_rares'));
}
/** Over the list: what Rares holds back ("Worn: 2 · Listed: 1"). */
export const sellNote = (v) => (v.sc.sell.source === 'pieces' ? keptPieces(piecesOf(v.cs)) : '');

/* ── A STACK'S SHEET ── */
export const sellHtml = () => headHtml() + marketHtml() + dealHtml(field(t('market.how_many'), well('ms-qty', { label: t('market.how_many') }) + press(t('market.all'), 'ms-share', { 'data-share': 'all' }) + press(t('market.half'), 'ms-share', { 'data-share': 'half' }))
  + field(t('market.price_each'), well('ms-ask', { label: t('market.price_each') }) + press('', 'ms-chip', { 'data-chip': 'suggested' }) + press('', 'ms-chip', { 'data-chip': 'last' })));
export function sellMode(v) {
  const f = v.sc.sell;
  return f.source === 'pieces' ? (freeToSell(v.cs).some((p) => p.id === f.piece) ? 'psell' : '') : stackPick(v.sc) ? 'sell' : '';
}

/* the terms every listing shares: the sale, the cut, the fee, then what stands in its way or how long it is listed */
function listTerms(sc, tot, cut, fee, warn) {
  const r = sc.rules;
  return [tot !== null && [t('market.mi_sale_price'), gp(tot), 'gold'], [t('market.mi_cut', { pct: r ? r.cutBp / 100 : 0 }), gp(cut), 'gold'], [t('market.ir_fee'), gp(fee) + '*', 'gold'],
    warn || [t('market.mi_duration'), t('market.mi_days', { count: Math.round((r ? r.ttlH : 0) / 24), n: whole(Math.round((r ? r.ttlH : 0) / 24)) })]];
}
export { listTerms };
/* What listing `qty` at `ask` pays. One Wanted at that price or better buys on arrival, at its own price and with no fee on what it takes
   (1457-market-wanted.sql hr_market_place); with several the server alone knows how far they reach, so the ask stands for all of it. */
export function saleOf(r, qty, ask, bids) {
  const best = bids && bids.orders === 1 ? bids.bestEach : 0, now = ask && ask <= best ? Math.min(qty, bids.qty) : 0, rest = qty - now;
  const tot = now * best + rest * ask, net = r ? (now ? netLotOf(r, now, best) : 0) + (rest ? netLotOf(r, rest, ask) : 0) : tot;
  return { tot, cut: tot - net, sold: now > 0 && !rest, fee: r && rest && ask ? feeOf(r, rest, ask) : 0 };
}
const patchChip = (sheet, chip, label, off) => { const b = sheet.querySelector('[data-chip="' + chip + '"]'); prop(b, 'hidden', !label); text(b, label || ''); prop(b, 'disabled', off); };

export function patchSellSheet(v) {
  const { cs, sc, ctx, sheet } = v, f = sc.sell, id = f.pick, have = ((f.source === 'storage' ? bankOf(cs) : bagOf(cs)) || []).find((r) => r.id === id) || { id, qty: 0 };
  const page = sc.page && sc.page.id === id ? sc.page : null, s = page ? page.item : sc.known.get(id) || null, bid = shopBid(cs, id, s), r = sc.rules, purse = goldOf(cs);
  patchHead(sheet, nameWithTraits(id), kindWords(id));
  nameCard(sheet, id);
  patchMarket(sheet, v, id, page, null);
  /* the first price is the catalogue's; what another player pays stands beside it as a row (the approved Market: Security change 5) */
  fillPrice(sc, id, s, null, bid, have.qty);
  const bids = page ? page.bids : null, bidEach = bids && (bid === null || bids.bestEach > bid) ? bids.bestEach : null;
  const g = sc.gesture && sc.gesture.kind === 'list' && sc.gesture.item === id ? sc.gesture : null, lost = !!g && !sc.pending, off = v.off || !!g;
  patchWell(sheet, ctx.doc, 'ms-qty', g ? g.qty : f.qty, off); patchWell(sheet, ctx.doc, 'ms-ask', g ? g.ask : f.ask, off);
  for (const b of sheet.querySelectorAll('[data-hs-act="ms-share"]')) prop(b, 'disabled', off);
  const sug = sellSuggested(sc, id, s, bid, whole0(f.qty)), mine = lastAsk(sc, id);
  patchChip(sheet, 'suggested', sug === null ? '' : t('market.suggested_2', { sug: whole(sug) }), off); patchChip(sheet, 'last', mine === null ? '' : t('market.mi_my_last', { n: whole(mine) }), off);
  const qty = g ? g.qty : whole0(f.qty), ask = g ? g.ask : whole0(f.ask), { tot, cut, fee, sold } = saleOf(r, qty, ask, bids), setup = setupHolding(cs, id);
  const why = s && !s.listable ? [t('market.mi_untradeable'), null, 'warn'] : (bagRulesOf(cs) || { locked: new Set() }).locked.has(id) ? [t('market.mi_locked'), null, 'warn']
    : !qty ? [t('market.mi_enter_qty'), null, 'warn'] : qty > have.qty ? [t('market.mi_not_enough_items'), t('market.mi_owned', { n: whole(have.qty) }), 'warn']
    : !ask ? [t('market.mi_enter_price'), null, 'warn'] : s && s.floor !== null && ask < s.floor ? [t('market.mi_min_price'), gp(s.floor), 'warn'] : s && s.ceiling !== null && ask > s.ceiling ? [t('market.mi_max_price'), gp(s.ceiling), 'warn']
    : purse !== null && purse < fee ? [t('market.mi_not_enough'), t('market.mi_short', { gold: gp(fee - purse) }), 'warn'] : null;
  const warn = closedRow(sc) || gateRow(sc) || why || (r && ask && qty && bid !== null && tot - cut - fee < qty * bid ? [t('market.mi_shop_more'), t('market.mi_match', { gold: gp(evenListAsk(r, qty, bid)) }), 'warn'] : null)
    || (setup ? [t('market.mi_in_loadout'), t('market.mi_named', { name: nameOf(cs) || t('market.hero'), value: setup }), 'warn'] : null) || (bidEach !== null ? [t('market.want_head'), wantedAt(bids, t('market.mi_each_at', { gold: gp(bidEach) })), 'gold'] : null);
  patchDeal(sheet, { terms: lost ? lostRows(t('market.mi_listing')) : listTerms(sc, tot, cut, fee, warn), note: lost ? '' : t('market.mi_fee_note'), label: t('market.mi_net'), amount: gp(Math.max(0, tot - cut - fee)),
    back: lost ? { act: 'ms-forget', label: t('controls.cancel') } : null,
    go: { act: 'ms-list', label: lost ? t('controls.try_again') : qty && ask ? t(sold ? 'market.mi_sell_for' : 'market.mi_list_for', { n: whole(qty), gold: gp(tot) }) : t('controls.list'), off: v.off || calming(sc) || !s || (!g && !!why), why: v.offWhy || (why ? why[0] : null) } });
  weigh(v, { id, name: itemName(id), qty, total: tot, price: ask, typical: s ? s.typical : null, quiet: !ask });
}

/* ── A RARE'S SHEET ── */
export const sellRareHtml = () => headHtml() + pieceColsHtml() + dealHtml(field(t('shop.piece_price'), well('mp-ask', { label: t('shop.piece_price') }) + press('', 'mp-chip', { 'data-chip': 'match' }) + press('', 'mp-chip', { 'data-chip': 'last' })));
export function patchSellRare(v) {
  const { cs, sc, ctx, sheet } = v, f = sc.sell, free = freeToSell(cs), p = free.find((x) => x.id === f.piece), r = sc.rules, purse = goldOf(cs), last = lastPieceAsk(sc, p.id);
  readLow(ctx, cs, sc, p);
  const chips = pieceChips(r, p, last), chip = (c) => chips.find((x) => x.chip === c);
  /* the first price: this piece's own last one, else the one that matches the Shop. Once: a field the player cleared stays clear. */
  if (f.pfor !== p.id && chips.length) { f.pfor = p.id; if (f.pask === '') f.pask = String((chip('last') || chip('match') || chips[0]).ask); }
  const g = sc.gesture && sc.gesture.kind === 'plist' && sc.gesture.piece === p.id ? sc.gesture : null, lost = !!g && !sc.pending, off = v.off || !!g;
  patchWell(sheet, ctx.doc, 'mp-ask', g ? g.ask : f.pask, off);
  patchChip(sheet, 'match', chip('match') ? t('market.mi_match_shop', { n: whole(chip('match').ask) }) : '', off); patchChip(sheet, 'last', chip('last') ? t('market.mi_my_last', { n: whole(chip('last').ask) }) : '', off);
  const low = f.low && f.low.key === p.slot + '|' + p.rarity ? lowestOther(f.low.rows, p) : undefined, top = f.ceil.has(p.id) ? f.ceil.get(p.id) : null, best = rareWant(cs, p);
  patchHead(sheet, pieceName(p), pieceKind(p), p.rarity);
  nameCard(sheet, null);
  patchPieceCols(sheet, p, [[t('market.mi_market'), [[t('market.mi_lowest_like', { kind: pieceKind(p) }), low === undefined ? t('market.mi_loading') : low === null ? t('market.mi_nothing_listed') : gp(low), typeof low === 'number' ? 'gold' : ''],
    [t('market.mi_shop_pays'), p.sell === null ? t('market.never_yet') : gp(p.sell), p.sell === null ? '' : 'gold'], best !== null ? [t('market.want_head'), gp(best), 'gold'] : null, top !== null ? [t('market.mi_max_price'), gp(top), 'gold'] : null]], partySec(v, p), originSec(p)], cs);
  /* a Wanted at this price or over takes the Rare at once, at its own price and with no fee, as a stack's does (saleOf) */
  const ask = g ? g.ask : whole0(f.pask), sold = best !== null && ask > 0 && ask <= best, pays = sold ? best : ask, cut = r ? pays - netEachOf(r, pays) : 0, fee = r && ask && !sold ? feeOf(r, 1, ask) : 0;
  const shut = !!p.locked && !g, why = p.locked ? [t('market.mi_locked'), null, 'warn'] : p.sell === null ? [t('market.mi_untradeable'), null, 'warn'] : !ask ? [t('market.mi_enter_price'), null, 'warn'] : ask < p.sell ? [t('market.mi_min_price'), gp(p.sell), 'warn'] : top !== null && ask > top ? [t('market.mi_max_price'), gp(top), 'warn']
    : purse !== null && purse < fee ? [t('market.mi_not_enough'), t('market.mi_short', { gold: gp(fee - purse) }), 'warn'] : null;
  const warn = closedRow(sc) || gateRow(sc) || why || (r && pays - cut - fee < p.sell ? [t('market.mi_shop_more'), t('market.mi_match', { gold: gp(evenListAsk(r, 1, p.sell)) }), 'warn'] : null);
  patchDeal(sheet, { terms: lost ? lostRows(t('market.mi_listing')) : listTerms(sc, null, cut, fee, warn), note: lost ? '' : t('market.mi_fee_note_rare'), label: t('market.mi_net'), amount: gp(Math.max(0, pays - cut - fee)),
    back: lost ? { act: 'mp-forget', label: t('controls.cancel') } : null, go: shut ? { act: 'mp-unlock', label: t('controls.unlock'), off: v.off || calming(sc), why: v.offWhy || null } : { act: 'mp-list', label: lost ? t('controls.try_again') : ask ? t(sold ? 'shop.piece_sell_for' : 'market.mi_list_one', { gold: gp(pays) }) : t('controls.list'), off: v.off || calming(sc) || (!g && !!why), why: v.offWhy || (why ? why[0] : null) } });
  weigh(v, { id: p.signature || p.base, icon: p, name: pieceName(p), qty: 1, one: true, total: pays, price: pays, typical: null });
}
