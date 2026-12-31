// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/sell.js — SELLING FROM THE ALL HEROES SCREEN: now to the Shop, or listed on the Market.
//
// The Shop buys from the hero that holds the thing, at the server's own prices (`shop.bids`, a Rare's `sell`). What is in Storage is withdrawn to a
// hero in town with room first, then sold by that hero: two of the server's intents, stopped at the first refusal.
// ════════════════════════════════════════════════════════════════════════
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { bagCapOf, bagOf, rulesOf, shopOf } from '../../../session/item-sections.js';
import { sellPiece, sellPieces, storePieces } from '../../../session/piece-intents.js';
import { salvageRares, salvages, yieldOf, MOST } from '../../../session/salvage.js';
import { busyWords, gotWords } from '../../salvage-words.js';
import { moveStorageMany } from '../../../session/storage-intents.js';
import { piecesOf } from '../../../session/piece-sections.js';
import { sellPlan, storeSpent } from '../../bag-model.js';
import { refusalText, runIntent } from '../../intent-words.js';
import { offerForSale, tradingShut } from '../market-door.js';
import { readSales } from './buyback.js';
import { hasRoom, heroesOf, lockedBy } from './state.js';
import { outHunting } from '../../training-words.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

/* the most lines one sale carries (hr_apply's vendor_sell_many) */
const SELL_LINES = 64;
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
  for (const cs of x.cs ? [x.cs] : heroesOf(ctx)) { const s = shopOf(cs); if (s && s.bids.has(x.id)) return s.bids.get(x.id); if (s && !x.cs && s.stored.has(x.id)) return s.stored.get(x.id); }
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
/* several Rares: the stored ones out in one ask, then all of them in one sale */
async function vendRares(ctx, cs, pieces) {
  const stored = pieces.filter((p) => p.stored);
  if (stored.length) { const out = await storePieces(ctx.account, cs, stored, false); if (!out.ok) return out; }
  const r = await sellPieces(ctx.account, cs, pieces);
  return r.ok ? { ok: true, gold: pieces.reduce((n, p) => n + p.sell, 0) } : r;
}
/* the hero in town that takes the most of `rows` at once, and what it takes: a stack it holds needs no space */
function takerOf(ctx, rows) {
  let best = null;
  for (const cs of heroesOf(ctx).filter((h) => !outHunting(h)).sort((a, b) => Number(b === ctx.character) - Number(a === ctx.character))) {
    const bag = bagOf(cs) || [], cap = bagCapOf(cs), held = new Set(bag.map((r) => r.id));
    let free = cap ? Math.max(0, cap - bag.length) : rows.length;
    const take = rows.filter((x) => held.has(x.id) || free-- > 0).slice(0, SELL_LINES);
    if (take.length && (!best || take.length > best.take.length)) best = { cs, take };
  }
  return best;
}
/* A bag with three spaces sells three stacks at a time until all are gone: the bags are nearly full just when Storage has to be emptied (week audit 132) */
async function vendStored(ctx, rows) {
  let left = rows.slice(), paid = 0;
  while (left.length) {
    const at = takerOf(ctx, left);
    if (!at) return { ok: false, error: 'bag_full' };
    const out = await moveStorageMany(ctx.account, at.cs, at.take.map((x) => x.id), 'withdraw');
    if (!out.ok) return out;
    const r = await vend(at.cs, at.take.map((x) => ({ item: x.id, qty: x.qty })));
    if (!r.ok) return r;
    paid += r.gold;
    left = left.filter((x) => !at.take.includes(x));
  }
  return { ok: true, gold: paid };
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

/** Storage's own Sell Spare Gear: the stacks nobody needs (gear-use.js storedSpare), the ones the Shop has a price for: { rows, n, total }. */
export function storedSale(ctx, spare) {
  const rows = spare.map((r) => ({ id: r.id, qty: r.qty, bid: priceOf(ctx, { id: r.id, cs: null }) })).filter((r) => r.bid !== null);
  return { rows, n: rows.reduce((n, r) => n + r.qty, 0), total: rows.reduce((n, r) => n + r.bid * r.qty, 0) };
}
/** Why it cannot be pressed now, or '': a sale goes through a hero in town with a free space. */
export const storedOff = (ctx, sale) => (!sale.rows.length || takerOf(ctx, sale.rows) ? '' : heroesOf(ctx).some((h) => !outHunting(h)) ? refusalText({ ok: false, error: 'bag_full' }, ctx.character) : t('details.why_town'));
export const storedAsk = (sale) => 'stored:' + sale.rows.length + ':' + sale.total;
export function sellStored(ctx, sc, sale, repaint) {
  if (sc.pending || !sale.rows.length || storedOff(ctx, sale)) return;
  if (sc.ask !== storedAsk(sale)) { sc.ask = storedAsk(sale); sc.msg = ''; repaint(); return; }
  let paid = 0;
  sc.ask = null; sc.view = null; sc.undo = null;
  runIntent(sc, repaint, async () => { const r = await vendStored(ctx, sale.rows); if (r.ok) paid = r.gold; readSales(ctx, sc, repaint); return r; }, t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), ctx.character);
}

/** The Market's Sell tab on it: the hero that holds it is the one shown. */
export function listIt(ctx, x) {
  const cs = x.cs || ctx.character;
  if (cs !== ctx.character && typeof ctx.goTo === 'function') ctx.goTo(cs.slot, null);
  offerForSale(Object.assign({}, ctx, { character: cs }), x.piece ? x.piece.id : x.id, x.piece ? 'pieces' : 'bag');
}

/* ── several at once ── */
/** The sale of the things picked: { total, n, plans, rares, stored, locked, unsold }. Locked ones stay; so does what has no price (`unsold`, and the page says how many), and the cheapest Rares over the day's sales left. */
export function salePlan(ctx, xs) {
  const plans = [], sec = piecesOf(ctx.character), rares = xs.filter((x) => x.piece && x.kind === 'p' && !x.locked && x.piece.sell !== null).sort((a, b) => b.piece.sell - a.piece.sell).slice(0, sec ? sec.sellLeft : 0), stored = xs.filter((x) => x.kind === 's' && !x.locked && priceOf(ctx, x) !== null);
  for (const cs of heroesOf(ctx)) {
    const mine = xs.filter((x) => x.kind === 'b' && x.cs === cs), shop = shopOf(cs);
    if (mine.length && shop) { const p = sellPlan(mine.map((x) => ({ id: x.id, qty: x.qty })), mine.map((x) => x.id), { locked: { has: (id) => lockedBy(cs, id) }, bids: shop.bids, store: shop.store }); if (p.lines.length) plans.push({ cs, ...p }); }
  }
  return { plans, rares, stored, n: plans.reduce((n, p) => n + p.lines.length, 0) + rares.length + stored.length, locked: xs.filter((x) => x.locked).length, unsold: xs.filter((x) => x.kind !== 'w' && !x.locked && priceOf(ctx, x) === null).length,
    total: plans.reduce((n, p) => n + p.total, 0) + rares.reduce((n, x) => n + x.piece.sell, 0) + stored.reduce((n, x) => n + priceOf(ctx, x) * x.qty, 0) };
}
/* a stored Rare leaves Storage by a hero in town */
const rareSeller = (ctx, rares) => { const x = rares.find((r) => r.piece.stored); return (x && sellerOf(ctx, x)) || ctx.character; };
export function sellAll(ctx, sc, xs, repaint) {
  const plan = salePlan(ctx, xs);
  if (sc.pending || !plan.n) return;
  let paid = 0;
  sc.view = null; sc.undo = null;
  const go = plan.plans.map((p) => () => vend(p.cs, p.lines))
    .concat(plan.stored.length ? [() => vendStored(ctx, plan.stored)] : [], plan.rares.length ? [() => vendRares(ctx, rareSeller(ctx, plan.rares), plan.rares.map((x) => x.piece))] : []);
  runIntent(sc, repaint, async () => {
    for (const f of go) { const r = await f(); if (!r.ok) { readSales(ctx, sc, repaint); return r; } paid += r.gold; }
    sc.sel.clear();
    readSales(ctx, sc, repaint);
    return { ok: true };
  }, t('bag.selling'), () => t('allheroes.sold', { gold: gold(paid) }), ctx.character);
}

/** The unlocked Rares of `xs` that salvage, as many as one press takes; none while anything else is picked with them. */
export const salvageList = (ctx, xs) => (xs.length && xs.every((x) => x.piece && x.kind === 'p' && salvages(ctx.character, x.piece)) ? xs.filter((x) => !x.locked).slice(0, MOST) : []);
/** Why none of them can be salvaged now, or '': locked, or in Storage with no hero in town to take it out. */
export const salvageOff = (ctx, xs) => (xs.every((x) => x.locked) ? t('details.why_locked') : xs.some((x) => x.piece.stored) && outHunting(rareSeller(ctx, xs)) ? t('details.why_town') : '');

/** Salvage them for their parts: those in Storage come out first, in one ask, then all of them go in one. */
export function salvageAll(ctx, sc, xs, repaint) {
  const list = salvageList(ctx, xs), cs = list.length ? rareSeller(ctx, list) : null, pieces = list.map((x) => x.piece), stored = pieces.filter((p) => p.stored);
  if (sc.pending || !cs || salvageOff(ctx, list)) return;
  const got = yieldOf(cs, pieces);
  sc.view = null; sc.undo = null;
  runIntent(sc, repaint, async () => {
    if (stored.length) { const out = await storePieces(ctx.account, cs, stored, false); if (!out.ok) return out; }
    const r = await salvageRares(ctx.account, cs, pieces);
    if (r.ok) sc.sel.clear();
    return r;
  }, busyWords(), () => gotWords(got, cs), cs);
}
