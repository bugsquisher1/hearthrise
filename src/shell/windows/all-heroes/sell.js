// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/sell.js — SELLING FROM THE ALL HEROES SCREEN: now to the Shop, or listed on the Market.
//
// The Shop buys from the hero that holds the thing, at the server's own prices (`shop.bids`, a Rare's `sell`). What is in Storage is withdrawn to a
// hero in town with room first, then sold by that hero: two of the server's intents, stopped at the first refusal.
// ════════════════════════════════════════════════════════════════════════
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { shopOf } from '../../../session/item-sections.js';
import { sellPiece, storePieces } from '../../../session/piece-intents.js';
import { moveStorageMany } from '../../../session/storage-intents.js';
import { sellPlan, storeSpent } from '../../bag-model.js';
import { runIntent } from '../../intent-words.js';
import { offerForSale, tradingShut } from '../market-door.js';
import { readSales } from './buyback.js';
import { hasRoom, heroesOf, isOut, lockedBy } from './state.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

const FAIL = Object.freeze({ ok: false, error: 'bad_intent' });
/** The hero that sells `x`: the one that holds it, else one in town with room, the viewed first. */
export function sellerOf(ctx, x) {
  if (x.cs) return x.cs;
  const all = heroesOf(ctx).sort((a, b) => Number(b === ctx.character) - Number(a === ctx.character));
  if (x.piece && !x.piece.stored) return ctx.character;
  return all.find((cs) => !isOut(cs) && (x.piece || hasRoom(cs, x.id))) || null;
}
/** What the Shop pays for one of it, or null: no price known. A stack's price is the same for every hero that was told one. */
export function priceOf(ctx, x) {
  if (x.piece) return x.piece.sell;
  for (const cs of x.cs ? [x.cs] : heroesOf(ctx)) { const s = shopOf(cs); if (s && s.bids.has(x.id)) return s.bids.get(x.id); }
  return null;
}
/** Why the Shop takes none of it now, or ''. */
export function sellOff(ctx, x) {
  if (x.kind === 'w') return t('allheroes.sell_worn');
  if (x.locked) return t('details.why_locked');
  const cs = sellerOf(ctx, x);
  if (!cs) return t('details.why_town');
  if (priceOf(ctx, x) === null) return x.kind === 's' ? '' : t('details.why_no_sale');
  return !x.piece && storeSpent(shopOf(cs), x.id) ? t('details.why_day') : '';
}
export const marketOff = (ctx, x) => (x.locked ? t('details.why_locked') : tradingShut(ctx.character) ? t('details.why_market') : x.kind === 'w' ? t('allheroes.why_worn_only') : x.kind === 's' || (x.piece && x.piece.stored) ? t('allheroes.sell_from_bag') : '');

const paidOf = (r, guess) => (r && Number.isSafeInteger(r.paid) ? r.paid : guess);

/** Sell `qty` of the one thing now. */
export function sellNow(ctx, sc, x, qty, repaint) {
  const cs = sellerOf(ctx, x);
  if (sc.pending || sellOff(ctx, x) || !cs) return;
  let paid = 0;
  sc.view = null; sc.undo = null;
  runIntent(sc, repaint, async () => {
    if (x.piece) {
      const out = x.piece.stored ? await storePieces(ctx.account, cs, [x.piece], false) : { ok: true };
      if (!out.ok) return out;
      paid = x.piece.sell;
      const s = await sellPiece(ctx.account, cs, x.piece);
      readSales(ctx, sc, repaint);
      return s;
    }
    if (x.kind === 's') { const out = await cs.moveStorage(x.id, qty, 'withdraw'); if (!out.ok) return out; }
    const r = await cs.edgeIntent('vendor_sell_many', { lines: [{ item: x.id, qty }] });
    paid = paidOf(r, 0);
    readSales(ctx, sc, repaint);
    return r;
  }, t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), cs);
}

/** The Market's Sell tab on it: the hero that holds it is the one shown. */
export function listIt(ctx, x) {
  const cs = x.cs || ctx.character;
  if (cs !== ctx.character && typeof ctx.goTo === 'function') ctx.goTo(cs.slot, null);
  offerForSale(Object.assign({}, ctx, { character: cs }), x.piece ? x.piece.id : x.id, x.piece ? 'pieces' : 'bag');
}

/* ── several at once ── */
/** The sale of the things picked: { total, n, plans, rares, stored, locked }. Locked ones stay; what has no price stays. */
export function salePlan(ctx, xs) {
  const plans = [], rares = xs.filter((x) => x.piece && x.kind === 'p' && x.piece.sell !== null), stored = xs.filter((x) => x.kind === 's' && !x.locked && priceOf(ctx, x) !== null);
  for (const cs of heroesOf(ctx)) {
    const mine = xs.filter((x) => x.kind === 'b' && x.cs === cs), shop = shopOf(cs);
    if (mine.length && shop) { const p = sellPlan(mine.map((x) => ({ id: x.id, qty: x.qty })), mine.map((x) => x.id), { locked: { has: (id) => lockedBy(cs, id) }, bids: shop.bids, store: shop.store }); if (p.lines.length) plans.push({ cs, ...p }); }
  }
  return { plans, rares, stored, n: plans.reduce((n, p) => n + p.lines.length, 0) + rares.length + stored.length, locked: xs.filter((x) => x.locked).length,
    total: plans.reduce((n, p) => n + p.total, 0) + rares.reduce((n, x) => n + x.piece.sell, 0) + stored.reduce((n, x) => n + priceOf(ctx, x) * x.qty, 0) };
}
export function sellAll(ctx, sc, xs, repaint) {
  const plan = salePlan(ctx, xs);
  if (sc.pending || !plan.n) return;
  let paid = 0;
  sc.view = null; sc.undo = null;
  runIntent(sc, repaint, async () => {
    let r = /** @type {any} */ (FAIL);
    for (const p of plan.plans) {
      r = await p.cs.edgeIntent('vendor_sell_many', { lines: p.lines });
      if (!r || !r.ok) return r || FAIL;
      paid += paidOf(r, 0);
    }
    if (plan.stored.length) {
      const cs = sellerOf(ctx, plan.stored[0]);
      if (!cs) return FAIL;
      r = await moveStorageMany(ctx.account, cs, plan.stored.map((x) => x.id), 'withdraw');
      if (!r.ok) return r;
      r = await cs.edgeIntent('vendor_sell_many', { lines: plan.stored.slice(0, 64).map((x) => ({ item: x.id, qty: x.qty })) });
      if (!r || !r.ok) return r || FAIL;
      paid += paidOf(r, 0);
    }
    for (const x of plan.rares) {
      const cs = sellerOf(ctx, x);
      if (x.piece.stored) { r = await storePieces(ctx.account, cs, [x.piece], false); if (!r.ok) return r; }
      r = await sellPiece(ctx.account, cs, x.piece);
      if (!r.ok) return r;
      paid += x.piece.sell;
    }
    sc.sel.clear();
    readSales(ctx, sc, repaint);
    return r;
  }, t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), ctx.character);
}
