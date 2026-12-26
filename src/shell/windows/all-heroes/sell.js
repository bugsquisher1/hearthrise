// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/sell.js — SELLING FROM THE ALL HEROES SCREEN: now to the Shop, or listed on the Market.
//
// The Shop buys from the hero that holds the thing, at the server's own prices (`shop.bids`, a Rare's `sell`). What is in Storage is withdrawn to a
// hero in town with room first, then sold by that hero: two of the server's intents, stopped at the first refusal.
// ════════════════════════════════════════════════════════════════════════
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { rulesOf, shopOf } from '../../../session/item-sections.js';
import { sellPiece, storePieces } from '../../../session/piece-intents.js';
import { moveStorageMany } from '../../../session/storage-intents.js';
import { sellPlan, storeSpent } from '../../bag-model.js';
import { runIntent } from '../../intent-words.js';
import { offerForSale, tradingShut } from '../market-door.js';
import { readSales } from './buyback.js';
import { hasRoom, heroesOf, lockedBy } from './state.js';
import { outHunting } from '../../training-words.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

const FAIL = Object.freeze({ ok: false, error: 'bad_intent' });
/** The hero that sells `x`: the one that holds it, else one in town with room, the viewed first. */
export function sellerOf(ctx, x) {
  if (x.cs) return x.cs;
  const all = heroesOf(ctx).sort((a, b) => Number(b === ctx.character) - Number(a === ctx.character));
  if (x.piece && !x.piece.stored) return ctx.character;
  return all.find((cs) => !outHunting(cs) && (x.piece || hasRoom(cs, x.id))) || null;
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

/* each answers { ok, gold }: what the Shop paid, or the refusal as it came */
async function vend(cs, lines) {
  const r = await cs.edgeIntent('vendor_sell_many', { lines });
  return r && r.ok ? { ok: true, gold: paidOf(r, 0) } : r || FAIL;
}
async function vendRare(ctx, cs, piece) {
  if (piece.stored) { const out = await storePieces(ctx.account, cs, [piece], false); if (!out.ok) return out; }
  const r = await sellPiece(ctx.account, cs, piece);
  return r && r.ok ? { ok: true, gold: piece.sell } : r || FAIL;
}
async function vendStored(ctx, cs, rows) {
  const out = await moveStorageMany(ctx.account, cs, rows.map((x) => x.id), 'withdraw');
  if (!out.ok) return out;
  return vend(cs, rows.slice(0, 64).map((x) => ({ item: x.id, qty: x.qty })));
}
async function vendPart(cs, id, qty) {
  const out = await cs.moveStorage(id, qty, 'withdraw');
  return out.ok ? vend(cs, [{ item: id, qty }]) : out;
}

/** Sell `qty` of the one thing now. */
export function sellOne(ctx, sc, x, qty, repaint) {
  const cs = sellerOf(ctx, x);
  if (sc.pending || sellOff(ctx, x) || !cs) return;
  let paid = 0;
  sc.view = null; sc.undo = null;
  const go = () => (x.piece ? vendRare(ctx, cs, x.piece) : x.kind === 's' ? vendPart(cs, x.id, qty) : vend(cs, [{ item: x.id, qty }]));
  runIntent(sc, repaint, async () => { const r = await go(); if (r.ok) paid = r.gold; readSales(ctx, sc, repaint); return r; },
    t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), cs);
}

/** The spare gear of one hero as the Gear tab lists it, at the server's prices: { lines, total }. */
export function spareSaleOf(cs, spare) {
  const shop = shopOf(cs), rules = rulesOf(cs);
  return !shop ? { lines: [], total: 0 } : sellPlan(spare.map((r) => ({ id: r.id, qty: r.qty })), spare.map((r) => r.id), { locked: rules ? rules.locked : new Set(), bids: shop.bids, store: shop.store });
}
/** What Sell All asked: this hero's sale at this price, so another sale is asked again. */
export const spareAsk = (cs, sale) => 'spare:' + cs.slot + ':' + sale.lines.length + ':' + sale.total;
/** Sell All under Spare Gear: asked first, then the lines it showed. */
export function sellSpare(ctx, sc, cs, sale, repaint) {
  if (sc.pending || !sale.lines.length || outHunting(cs)) return;
  if (sc.ask !== spareAsk(cs, sale)) { sc.ask = spareAsk(cs, sale); sc.msg = ''; repaint(); return; }
  let paid = 0;
  sc.ask = null; sc.view = null; sc.undo = null;
  runIntent(sc, repaint, async () => { const r = await vend(cs, sale.lines); if (r.ok) paid = r.gold; readSales(ctx, sc, repaint); return r; }, t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), cs);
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
  const plans = [], rares = xs.filter((x) => x.piece && x.kind === 'p' && !x.locked && x.piece.sell !== null), stored = xs.filter((x) => x.kind === 's' && !x.locked && priceOf(ctx, x) !== null);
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
  const from = plan.stored.length ? sellerOf(ctx, plan.stored[0]) : null;
  const go = plan.plans.map((p) => () => vend(p.cs, p.lines))
    .concat(plan.stored.length ? [() => (from ? vendStored(ctx, from, plan.stored) : Promise.resolve(FAIL))] : [], plan.rares.map((x) => () => vendRare(ctx, sellerOf(ctx, x), x.piece)));
  runIntent(sc, repaint, async () => {
    for (const f of go) { const r = await f(); if (!r.ok) { readSales(ctx, sc, repaint); return r; } paid += r.gold; }
    sc.sel.clear();
    readSales(ctx, sc, repaint);
    return { ok: true };
  }, t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), ctx.character);
}
