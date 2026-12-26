// ════════════════════════════════════════════════════════════════════════
// src/shell/market-wanted.js — WANTED, THE WEIGHHOUSE'S BUY ORDERS, AS THE SCREEN SAYS THEM (market release 1, 2026-12-20).
//
// PURE (no DOM). A player who wants something nobody is selling posts a Wanted: how many, and the most they pay each. The server holds
// that gold from the purse and fills the order from any listing at or under the price, the moment one is listed, even while the buyer
// is away; a seller who lists into it is paid the Wanted's price. Every number here is the server's answer (market_item `bids`,
// market_mine `wanted`, market_wants, the place / cancel / list answers); the sums shown BEFORE a press (the gold held, the fee) are
// the same rule the listing fee uses (market-model.js feeOf), and the server redoes them under its locks.
//
//   bidsOf(raw) · wantedOf(raw)           the server's rows, read defensively (the demand reads' are ./market-demand.js's: the town reads them)
//   wantHold(rules, qty, each)            { held, fee }: what a Wanted holds from the purse and what it costs to post
//   bidsWords · nobodyWords · wantedLine · placedWords · canceledWords · soldNowWords · sellBidWords
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/market.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { mw } from './windows/market/iron-words.js';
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
/* ...and the ones the form offers: the rarities the grounds drop (src/data/drop-hours.js DROP_HOURS.rolls), so a Wanted never holds a player's gold
   for a piece nobody can bring (systems audit item 22). tests/market-wanted-window.mjs holds the two lists together. */
export const WANT_PICKS = Object.freeze(['rare', 'very_rare']);

/** An item page's bids (market_item `bids`): { orders, qty, bestEach, bestQty }, or null when nobody wants it. `bestQty` is how many are wanted at
    bestEach itself (1705); null when the server did not say. */
export function bidsOf(raw) {
  if (!isObj(raw) || !pos(raw.orders) || !pos(raw.best_each)) return null;
  return { orders: raw.orders, qty: count(raw.qty), bestEach: raw.best_each, bestQty: pos(raw.best_qty) };
}

/** A piece Wanted's terms (`crit`): { slot, traits: [id], minRank, rarity }, or null. */
export function critOf(raw) {
  if (!isObj(raw) || typeof raw.slot !== 'string' || !WANT_RARITIES.includes(raw.rarity)) return null;
  const traits = Array.isArray(raw.traits) ? raw.traits.filter((x) => typeof x === 'string' && ID.test(x)).slice(0, 3) : [];
  return { slot: raw.slot, traits, minRank: pos(raw.min_rank) || 1, rarity: raw.rarity };
}

/** Browse's shelf for what other players want (windows/market/iron-wanted.js), beside the kinds of goods and the Rares. */
export const WANTED_KIND = 'wanted';

/** Everything other accounts want (market_wants with no item named, 3131-wanted-list.sql): [{ key, item, crit, each, top, qty }], `top` how many are
    wanted at `each`, the highest price, and `qty` at every price. */
export function wantedListOf(raw) {
  const out = [], wants = isObj(raw) && isObj(raw.wants) ? raw.wants : {}, rares = isObj(raw) && Array.isArray(raw.rares) ? raw.rares : [];
  for (const [id, x] of Object.entries(wants)) { const b = ID.test(id) ? bidsOf(x) : null; if (b) out.push({ key: id, item: id, crit: null, each: b.bestEach, top: b.bestQty || b.qty, qty: b.qty }); }
  for (const x of rares) {
    const c = isObj(x) ? critOf(x.crit) : null;
    if (c && pos(x.best) && pos(x.orders)) out.push({ key: ['rare', c.slot, c.rarity, c.minRank, ...c.traits].join(':'), item: null, crit: c, each: x.best, top: 1, qty: x.orders });
  }
  return out;
}

/** Would this piece fill a Rare Wanted? The server's rule (1457-market-wanted.sql hr_market_piece_meets), for display: a listing asks the server. */
export function meetsCrit(c, p) {
  if (c.slot !== p.slot || !(p.rarity === c.rarity || (c.rarity === 'rare' && p.rarity === 'very_rare'))) return false;
  return c.traits.length ? p.traits.some((x) => c.traits.includes(x.id) && x.rank >= c.minRank) : Math.max(1, ...p.traits.map((x) => x.rank)) >= c.minRank;
}

/** One of this account's Wanted (market_mine `wanted`), or null. */
export function wantedOf(raw) {
  if (!isObj(raw) || typeof raw.id !== 'string' || !UUID.test(raw.id) || !pos(raw.max_each)) return null;
  const crit = raw.kind === 'piece' ? critOf(raw.crit) : null;
  if (raw.kind === 'piece' ? !crit : typeof raw.item_id !== 'string') return null;
  const wanted = pos(raw.qty_wanted) || 1;
  const left = count(raw.qty_left);
  return { id: raw.id, kind: crit ? 'piece' : 'item', item: crit ? null : raw.item_id, crit, qtyWanted: wanted, qtyLeft: Math.min(left, wanted),
    maxEach: raw.max_each, held: count(raw.held), fee: count(raw.fee),
    postedAt: whenMs(raw.posted_at), expiresAt: whenMs(raw.expires_at) };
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

/** The piece a Wanted names: "a Rare Helmet with <Trait> or <Trait> at rank II or better" (its Traits by name, any of them). */
export function critWords(c) {
  const traits = c.traits.map((id) => nameOf(id) || id);
  return t('market.want_piece_what', { rarity: t('item.rarity_' + c.rarity), slot: slotWords(c.slot) })
    + (traits.length ? t('market.want_piece_with', { traits: traits.join(t('market.want_or')) }) : '')
    + (c.minRank > 1 && ROMAN[c.minRank] ? t('market.want_piece_rank', { rank: ROMAN[c.minRank] }) : '');
}

/** Its name in a list: "Rare Helmet". */
export const critName = (c) => t('market.mi_piece_kind', { rarity: t('item.rarity_' + c.rarity), slot: slotWords(c.slot) });

/** The same in a column's small line: "Venom II, Keen II", or "Any Trait" ("Any Trait III" when it asks for that rank). */
export const critShort = (c) => (c.traits.length ? c.traits.map((id) => (nameOf(id) || id) + (c.minRank > 1 && ROMAN[c.minRank] ? ' ' + ROMAN[c.minRank] : '')).join(', ') : t('market.want_any_trait') + (c.minRank > 1 && ROMAN[c.minRank] ? ' ' + ROMAN[c.minRank] : ''));

/** My listings' line for one Wanted: "Buying 3 of 5 Longbows, up to 9,000 each. 6 days left." */
export function wantedLine(w, now) {
  const time = timeLeft(w.expiresAt, now);
  if (w.kind === 'piece') return t('market.want_mine_piece', { what: critWords(w.crit), each: whole(w.maxEach), time });
  return t('market.want_mine_line', { left: whole(w.qtyLeft), qty: whole(w.qtyWanted), item: itemNameFor(w.item, w.qtyWanted), each: whole(w.maxEach), time });
}

/** The line after a Wanted is posted, from the server's answer: `boughtNow` { qty, gross } is what filled at once, `wanted` what waits with its
    gold held (1457-market-wanted.sql: a Wanted that filled whole never rested, so its id is null). */
export function placedWords(r) {
  const w = r && isObj(r.wanted) ? r.wanted : null, now = r && isObj(r.boughtNow) ? r.boughtNow : null;
  if (!w) return mw('market.want_up_plain');
  const got = now ? count(now.qty) : 0, left = count(w.qty_left), held = goldWords(count(w.held)), spent = goldWords(now ? count(now.gross) : 0);
  if (!got) return mw('market.want_up', { held });
  if (left) return mw('market.want_filled_some', { n: whole(got), spent, count: left, left: whole(left), held });
  return w.kind === 'piece' ? mw('market.want_filled_piece', { spent }) : mw('market.want_filled_all', { n: whole(got), item: itemNameFor(w.item_id, got), spent });
}

/** The line after a Wanted is taken down: the gold the server gave back. */
export function canceledWords(c) {
  return isObj(c) && pos(c.refunded) ? mw('market.want_canceled', { gold: goldWords(c.refunded) }) : mw('market.want_canceled_plain');
}

/** The line after a listing that sold to Wanted orders on arrival (`sold_now`): "Sold 2 to players for 18,000." and what still waits. */
export function soldNowWords(s, listed, each, item) {
  if (!isObj(s) || !pos(s.qty)) return '';
  const gross = count(s.gross), sold = mw('market.want_sold_now', { n: whole(s.qty), item: itemNameFor(item, s.qty), gold: whole(gross), price: goldWords(gross), net: goldWords(pos(s.net) ? s.net : gross) });
  const rest = pos(listed) && listed > s.qty ? listed - s.qty : 0;
  return rest ? sold + ' ' + mw('market.want_sold_rest', { count: rest, n: whole(rest), each: whole(each), price: goldWords(each) }) : sold;
}

/** The Sell sheet's headline for a stack with bids: "A player wants this for 9,000 each. The shop pays 310." */
export function sellBidWords(b, bid) {
  if (!b) return '';
  return bid === null || bid === undefined ? t('market.want_sell_head_noshop', { each: whole(b.bestEach) }) : t('market.want_sell_head', { each: whole(b.bestEach), bid: whole(bid) });
}
