// ════════════════════════════════════════════════════════════════════════
// src/shell/market-wanted.js — WANTED, THE WEIGHHOUSE'S BUY ORDERS, AS THE SCREEN SAYS THEM (market release 1, 2026-12-20).
//
// PURE (no DOM). A player who wants something nobody is selling posts a Wanted: how many, and the most they pay each. The server holds
// that gold from the purse and fills the order from any listing at or under the price, the moment one is listed, even while the buyer
// is away; a seller who lists into it is paid the Wanted's price. Every number here is the server's answer (market_item `bids`,
// market_mine `wanted`, market_wants, the place / cancel / list answers); the sums shown BEFORE a press (the gold held, the fee) are
// the same rule the listing fee uses (market-model.js feeOf), and the server redoes them under its locks.
//
//   bidsOf(raw) · wantedOf(raw) · wantsOf(raw) · pieceWantsOf(raw)   the server's rows, read defensively
//   wantHold(rules, qty, each)            { held, fee }: what a Wanted holds from the purse and what it costs to post
//   bidsWords · nobodyWords · wantedLine · placedWords · canceledWords · soldNowWords · sellBidWords · demandWords · toPlayersWords
// ════════════════════════════════════════════════════════════════════════
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemNameFor } from './widgets/bits.js';
import { feeOf, goldWords, leftWords } from './market-model.js';
import { int, count, whenMs, isObj } from './market-news.js';
import { slotWords } from './market-pieces.js';
import { nameOf } from '../render/source-names.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID = /^[a-z0-9_]{1,64}$/;
const pos = (v) => (Number.isSafeInteger(v) && v >= 1 ? v : null);
const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
/* the rarities a piece Wanted may name (the server's) */
export const WANT_RARITIES = Object.freeze(['rare', 'very_rare']);

/** An item page's bids (market_item `bids`): { orders, qty, bestEach }, or null when nobody wants it. */
export function bidsOf(raw) {
  if (!isObj(raw) || !pos(raw.orders) || !pos(raw.best_each)) return null;
  return { orders: raw.orders, qty: count(raw.qty), bestEach: raw.best_each };
}

/** A piece Wanted's terms (`crit`): { slot, traits: [id], minRank, rarity }, or null. */
function critOf(raw) {
  if (!isObj(raw) || typeof raw.slot !== 'string' || !WANT_RARITIES.includes(raw.rarity)) return null;
  const traits = Array.isArray(raw.traits) ? raw.traits.filter((x) => typeof x === 'string' && ID.test(x)).slice(0, 3) : [];
  return { slot: raw.slot, traits, minRank: pos(raw.min_rank) || 1, rarity: raw.rarity };
}

/** One of this account's Wanted (market_mine `wanted`, or a place answer's `wanted`), or null. */
export function wantedOf(raw) {
  if (!isObj(raw) || typeof raw.id !== 'string' || !UUID.test(raw.id) || !pos(raw.max_each)) return null;
  const crit = raw.kind === 'piece' ? critOf(raw.crit) : null;
  if (raw.kind === 'piece' ? !crit : typeof raw.item_id !== 'string') return null;
  const wanted = pos(raw.qty_wanted) || 1;
  const left = count(raw.qty_left);
  return { id: raw.id, kind: crit ? 'piece' : 'item', item: crit ? null : raw.item_id, crit, qtyWanted: wanted, qtyLeft: Math.min(left, wanted),
    filled: count(raw.filled), spent: count(raw.spent), maxEach: raw.max_each, held: count(raw.held), fee: count(raw.fee),
    postedAt: whenMs(raw.posted_at), expiresAt: whenMs(raw.expires_at) };
}

/** A demand read (market_wants): Map(item -> { each, qty, orders }) of the items other accounts want. */
export function wantsOf(raw) {
  const out = new Map();
  const w = isObj(raw) && isObj(raw.wants) ? raw.wants : {};
  for (const [id, v] of Object.entries(w)) if (ID.test(id) && isObj(v) && pos(v.best_each) && pos(v.orders)) out.set(id, { each: v.best_each, qty: count(v.qty), orders: v.orders });
  return out;
}

/** A piece demand read (market_piece_wants): Map(piece -> { each, orders }) of the pieces another account's Wanted would take. */
export function pieceWantsOf(raw) {
  const out = new Map();
  const w = isObj(raw) && isObj(raw.wants) ? raw.wants : {};
  for (const [id, v] of Object.entries(w)) if (UUID.test(id) && isObj(v) && pos(v.best) && pos(v.orders)) out.set(id, { each: v.best, orders: v.orders });
  return out;
}

/** What a Wanted for `qty` at up to `each` holds from the purse, and the fee to post it (the listing fee's rule). */
export function wantHold(rules, qty, each) {
  if (!rules || !pos(qty) || !pos(each)) return null;
  return { held: qty * each, fee: feeOf(rules, qty, each) };
}

/** The item page's bids line: "2 players want this, up to 9,000 each." */
export function bidsWords(b) {
  if (!b) return '';
  return b.orders === 1 ? t('market.want_bids_one', { each: whole(b.bestEach) }) : t('market.want_bids', { n: whole(b.orders), each: whole(b.bestEach) });
}

/** The page of an item nobody sells: its headline and its next step. */
export const nobodyWords = (id) => ({ head: t('market.want_nobody_head', { name: itemNameFor(id, 2) }), body: t('market.want_nobody_body') });

/* "6 days left", sentence-cased; a Wanted past its time is on its way back to the purse */
function timeLeft(at, now) {
  if (Number.isFinite(at) && at <= now) return t('market.want_ending');
  const w = leftWords(at, now);
  return w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
}

/** The piece a Wanted names: "a Rare Helmet with Last File or Worrier, rank II or better". */
export function critWords(c) {
  const traits = c.traits.map((id) => nameOf(id) || id);
  return t('market.want_piece_what', { rarity: t('item.rarity_' + c.rarity), slot: slotWords(c.slot) })
    + (traits.length ? t('market.want_piece_with', { traits: traits.join(t('market.want_or')) }) : '')
    + (c.minRank > 1 && ROMAN[c.minRank] ? t('market.want_piece_rank', { rank: ROMAN[c.minRank] }) : '');
}

/** My listings' line for one Wanted: "Buying 3 of 5 Longbows, up to 9,000 each. 6 days left." */
export function wantedLine(w, now) {
  const time = timeLeft(w.expiresAt, now);
  if (w.kind === 'piece') return t('market.want_mine_piece', { what: critWords(w.crit), each: whole(w.maxEach), time });
  return t('market.want_mine_line', { left: whole(w.qtyLeft), qty: whole(w.qtyWanted), item: itemNameFor(w.item, w.qtyWanted), each: whole(w.maxEach), time });
}

/** The line after a Wanted is posted, from the server's answer: what filled at once, and what waits with its gold held. */
export function placedWords(w) {
  if (!w) return t('market.want_up_plain');
  const got = w.qtyWanted - w.qtyLeft;
  if (got > 0 && w.qtyLeft === 0) return w.kind === 'piece' ? t('market.want_filled_piece', { spent: goldWords(w.spent) })
    : t('market.want_filled_all', { n: whole(got), item: itemNameFor(w.item, got), spent: goldWords(w.spent) });
  if (got > 0) return t('market.want_filled_some', { n: whole(got), spent: goldWords(w.spent), count: w.qtyLeft, left: whole(w.qtyLeft), held: goldWords(w.held) });
  return t('market.want_up', { held: goldWords(w.held) });
}

/** The line after a Wanted is taken down: the gold the server gave back. */
export function canceledWords(c) {
  return isObj(c) && pos(c.refunded) ? t('market.want_canceled', { gold: goldWords(c.refunded) }) : t('market.want_canceled_plain');
}

/** The line after a listing that sold to Wanted orders on arrival (`sold_now`): "Sold 2 to players for 18,000." and what still waits. */
export function soldNowWords(s, listed, each) {
  if (!isObj(s) || !pos(s.qty)) return '';
  const sold = t('market.want_sold_now', { n: whole(s.qty), gold: whole(count(s.gross)) });
  const rest = pos(listed) && listed > s.qty ? listed - s.qty : 0;
  return rest ? sold + ' ' + t('market.want_sold_rest', { count: rest, n: whole(rest), each: whole(each) }) : sold;
}

/** The Sell sheet's headline for a stack with bids: "A player wants this for 9,000 each. The shop pays 310." */
export function sellBidWords(b, bid) {
  if (!b) return '';
  return bid === null || bid === undefined ? t('market.want_sell_head_noshop', { each: whole(b.bestEach) }) : t('market.want_sell_head', { each: whole(b.bestEach), bid: whole(bid) });
}

/** A bag or Storage tip's demand line: "A player wants this for 9,000. The shop pays 310." */
export function demandWords(each, bid) {
  return bid === null || bid === undefined ? t('market.want_tip_noshop', { each: whole(each) }) : t('market.want_tip', { each: whole(each), bid: whole(bid) });
}

/**
 * Dispatch loot's line for the units its Sell plan sold to Wanted orders before the shop (hr_loot_dispatch `to_players`): "Sold 12 Gray
 * Dewclaws to players for 1,400", and "The shop would have paid 96" only when `bids` (the shop's bids as the press saw them) makes that
 * exact for the one item sold. [] when nothing went to players.
 */
export function toPlayersWords(raw, bids) {
  const rows = isObj(raw) ? Object.entries(raw).filter(([id, v]) => ID.test(id) && isObj(v) && pos(v.qty)) : [];
  if (!rows.length) return [];
  const g = rows.reduce((s, [, v]) => s + count(v.gold), 0);
  if (rows.length > 1) return [t('market.want_to_players_many', { count: rows.length, n: whole(rows.length), gold: gold(g) })];
  const [id, v] = rows[0];
  const out = [t('market.want_to_players', { n: whole(v.qty), item: itemNameFor(id, v.qty), gold: gold(g) })];
  const bid = bids && typeof bids.get === 'function' && bids.has(id) ? bids.get(id) : null;
  if (Number.isSafeInteger(bid) && bid >= 0) out.push(t('market.want_shop_would', { gold: gold(bid * v.qty) }));
  return out;
}
