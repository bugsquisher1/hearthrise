// ════════════════════════════════════════════════════════════════════════
// src/shell/market-model.js — WHAT THE WEIGHHOUSE'S ANSWERS MEAN ON SCREEN.
//
// PURE (no DOM). The market window's, loaded with it on its first open; what the town reads with the window shut (a history row,
// an offer, the sale notices) is ./market-news.js. Every number
// here is the server's (hr_market_browse / _item / _mine, 2027-01-12-market-account.sql):
// this file reads them defensively, groups and sorts them, and does the sums a player
// is shown BEFORE a press (fee, cut, the buy plan). The server redoes all of it under
// its locks: nothing here is spendable, and a listing's price is the locked row's.
//
//   rulesOf(raw) · summaryOf(raw) · asksOf(raw) · listingOf(raw)
//   feeOf / netEachOf / netLotOf / evenListAsk / shopMatch   the listing fee, what a sale pays, the ask that matches the shop
//   planBuy(asks, want)   cheapest first across other accounts' listings, never own ones
//   mostAffordable(asks, gold)   how many the purse covers, cheapest first
//   searchIds(query, n)   the catalogue rows a search covers, listed or not
//   browseRows(rows, o)   one category, one sort (the Inventory's kinds)
//   twinKeys(keyOf)       a list's keys, two equal trades told apart
//   priceSample(page)     the sales behind a price: how much a number can be trusted
//   rowWords · noneWords · ageWords · sellRowWords · listingWords · historyWords   the plain-English lines
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/market.js';
import { ITEMS } from '../data/items.js'; import { isShutItem } from '../session/open-jobs.js';
import { whole } from '../render/format.js';
import { kindOf } from './bag-model.js';
import { itemName, itemNameFor } from './widgets/bits.js';
import { int, count, whenMs, isObj, pieceTitle } from './market-news.js';
import { traitWords } from './piece-words.js';
import { t } from '../render/player-text.js';
import { fold } from '../data/lang.js';

/** n gold, as the design words it. */
export const goldWords = (n) => t('market.gold', { n: whole(n) });

export const MARKET_TABS = Object.freeze([['browse', t('market.browse')], ['sell', t('controls.sell')], ['offers', t('shop.offer_tab')], ['mine', t('market.my_listings')], ['history', t('market.history')]]);
export const MARKET_SORTS = Object.freeze([['price', t('market.lowest_price')], ['most', t('market.most_for_sale')], ['recent', t('market.recently_sold')], ['name', t('market.name')]]);
/* The quantities one press picks on an item page; `afford` and `all` read the server's asks. */
export const BUY_CHIPS = Object.freeze([[1, '1'], [10, '10'], [100, '100'], ['afford', t('controls.max_affordable')], ['all', t('market.all')]]);

/** The rules a client renders (hr_market_rules), or null when the server sent none: every control stays off. */
export function rulesOf(raw) {
  if (!isObj(raw) || int(raw.fee_bp) === null || int(raw.cut_bp) === null) return null;
  return { enabled: raw.enabled === true, feeBp: raw.fee_bp, feeMin: count(raw.fee_min), cutBp: raw.cut_bp, ttlH: count(raw.ttl_h),
    maxListings: count(raw.max_listings), maxListsPerDay: count(raw.max_lists_per_day), minLevel: int(raw.min_level), minSkillLevel: int(raw.min_skill_level) };
}

/** One item's summary (hr_market_item_summary). */
export function summaryOf(raw) {
  if (!isObj(raw) || typeof raw.item_id !== 'string') return null;
  return { id: raw.item_id, listable: raw.listable === true, why: typeof raw.why === 'string' ? raw.why : null,
    floor: int(raw.floor), ceiling: int(raw.ceiling), lowest: int(raw.lowest), forSale: count(raw.for_sale),
    lastEach: int(raw.last_each), lastAt: whenMs(raw.last_at), typical: int(raw.typical_7d), volume: count(raw.volume_7d) };
}

/** The asks of an item page, cheapest first as the server sent them: [{ each, qty, listings: [{ id, qty, mine }] }]. */
export function asksOf(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a) => isObj(a) && int(a.each) !== null).map((a) => ({ each: a.each, qty: count(a.qty),
    listings: (Array.isArray(a.listings) ? a.listings : []).filter((l) => isObj(l) && typeof l.id === 'string')
      .map((l) => ({ id: l.id, qty: count(l.qty), mine: l.mine === true })) }));
}

/** One of this account's own listings (hr_market_mine). */
export function listingOf(raw) {
  if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.item_id !== 'string') return null;
  return { id: raw.id, item: raw.item_id, qty: count(raw.qty), listed: count(raw.qty_listed), each: count(raw.ask_each), fee: count(raw.fee),
    source: raw.source === 'storage' ? 'storage' : 'bag', hero: int(raw.listed_by), expiresAt: whenMs(raw.expires_at), received: count(raw.received),
    /* an offer reserved for one player (1092-market-reserved.sql): the server's name for them, else null */
    for: typeof raw.for === 'string' && raw.for ? raw.for : null };
}

/**
 * A list key that tells twins apart: one press can fill two equal lots at one instant (hr_market_want_place), and rows() draws a repeated key once.
 * The first keeps `keyOf`, the next gets ':1' and so on. One call a paint. Counted per key, not by place in the list, so a new trade re-keys nothing else.
 */
export function twinKeys(keyOf) {
  const seen = new Map();
  return (x) => { const k = keyOf(x), n = seen.get(k) || 0; seen.set(k, n + 1); return n ? k + ':' + n : k; };
}

/** The listing fee for `qty` at `ask`: the server's percent of the whole ask, rounded up, never under its minimum. */
export function feeOf(rules, qty, ask) {
  return Math.max(rules.feeMin, Math.ceil(qty * ask * rules.feeBp / 10000));
}

/** What one sold unit pays the seller: the ask less the Weighhouse's cut, rounded up as the server rounds it. */
export function netEachOf(rules, ask) {
  return ask - Math.ceil(ask * rules.cutBp / 10000);
}

/** What one sale of `qty` pays the seller: the cut comes off that sale's whole price (hr_market_buy), so one buyer
    taking 10 at 35 pays 336, not ten times the 33 a single unit nets. */
export function netLotOf(rules, qty, ask) {
  const total = qty * ask;
  return total - Math.ceil(total * rules.cutBp / 10000);
}

/** The cheapest ask at which listing `qty` leaves the seller at least what the store pays for them (`each`), the cut and the listing fee both
 *  paid (town review T77: a Match Shop that left the fee out paid 6,957 gp against the Shop's 7,031). Starts just under the exact answer. */
export function evenListAsk(rules, qty, each) {
  const taken = rules.cutBp + rules.feeBp;
  if (taken >= 10000 || !(qty > 0)) return Math.max(1, each);
  let ask = Math.max(1, Math.floor(each * 10000 / (10000 - taken)) - 1);
  while (netLotOf(rules, qty, ask) - feeOf(rules, qty, ask) < qty * each) ask++;
  return ask;
}

/** What to ask to match the Shop's `each` when listing `qty` at `ask` would leave the seller less than the Shop pays, else null. One Wanted that
    takes them all pays its own price and no fee (iron-sell.js saleOf); with several the server alone knows how far they reach. */
export function shopMatch(rules, qty, ask, each, bids) {
  const met = !!bids && bids.orders === 1 && ask <= bids.bestEach && qty <= bids.qty;
  const left = met ? netLotOf(rules, qty, bids.bestEach) : netLotOf(rules, qty, ask) - feeOf(rules, qty, ask);
  return left < qty * each ? evenListAsk(rules, qty, each) : null;
}

/**
 * THE BUY PLAN: `want` units, cheapest first across other accounts' listings, as the lines one press sends in order.
 * Own listings never fill it (the server refuses them `own_listing`). A line's `each` becomes its `max_each`, so a
 * press can never pay above what the player was shown.
 * @returns {{ lines: {listing:string, qty:number, each:number}[], qty:number, total:number, available:number }}
 */
export function planBuy(asks, want) {
  const lines = [];
  let left = Math.max(0, Math.floor(want) || 0), qty = 0, total = 0, available = 0;
  for (const a of asks) {
    for (const l of a.listings) {
      if (l.mine) continue;
      available += l.qty;
      const take = Math.min(left, l.qty);
      if (take <= 0) continue;
      lines.push({ listing: l.id, qty: take, each: a.each });
      left -= take;
      qty += take;
      total += take * a.each;
    }
  }
  return { lines, qty, total, available };
}

/** How many a purse covers, cheapest first. */
export function mostAffordable(asks, purse) {
  let left = count(purse), n = 0;
  for (const a of asks) {
    const others = a.listings.filter((l) => !l.mine).reduce((s, l) => s + l.qty, 0);
    if (a.each <= 0 || !others) continue;
    const take = Math.min(others, Math.floor(left / a.each));
    n += take;
    left -= take * a.each;
    if (take < others) break;
  }
  return n;
}

let TRADEABLE = null;
/* Every catalogue row a player might search for: tradeable and worth something. The server still answers `listable`. */
function tradeableIds() {
  if (!TRADEABLE) TRADEABLE = Object.keys(ITEMS).filter((id) => !ITEMS[id].bop && Number(ITEMS[id].v) > 0 && !ITEMS[id].premium && !isShutItem(id));
  return TRADEABLE;
}

/** A search over the catalogue's names (listed or not), at most `max` ids: the names that start with it first. `events`: the account has the world
    boss (his section is in the envelope), so his rewards are searched too. */
export function searchIds(query, max, events) {
  const q = fold(query).trim();
  if (q.length < 2) return [];
  const hits = tradeableIds().filter((id) => events || !ITEMS[id].event).map((id) => [id, fold(itemName(id))]).filter(([, n]) => n.includes(q));
  hits.sort((a, b) => (b[1].startsWith(q) - a[1].startsWith(q)) || a[1].localeCompare(b[1]));
  return hits.slice(0, max).map(([id]) => id);
}

/** One bag category (`all` for every kind), one sort. The rows are the server's summaries. */
export function browseRows(list, o) {
  const cat = (o && o.cat) || 'all', sort = (o && o.sort) || 'price';
  const shown = list.filter((r) => cat === 'all' || kindOf(r.id) === cat);
  const by = {
    price: (a, b) => (a.lowest === null) - (b.lowest === null) || a.lowest - b.lowest,
    most: (a, b) => b.forSale - a.forSale,
    recent: (a, b) => (b.lastAt || 0) - (a.lastAt || 0),
    name: () => 0,
  }[sort] || (() => 0);
  return shown.slice().sort((a, b) => by(a, b) || itemName(a.id).localeCompare(itemName(b.id)));
}

/**
 * THE SALES BEHIND A PRICE (Security market review change 5, threat model #10): a pair of accounts can print a price
 * with one sale, so a number from market history is shown WITH its sample and is never a one-press chip until the
 * server's read carries the sample rules. { sales7d, line } from an item page's daily rows.
 */
export function priceSample(page) {
  const now = page && Number.isFinite(page.at) ? page.at : Date.now();
  const days = page && Array.isArray(page.history) ? page.history : [];
  const week = days.filter((d) => isObj(d) && whenMs(d.day) !== null && now - whenMs(d.day) < 7.5 * 86400000);
  const sales7d = week.reduce((s, d) => s + count(d.trades), 0);
  return { sales7d, line: sales7d === 1 ? t('market.t_1_sale_this_week') : t('market.sales_this_week', { sales7d: whole(sales7d) }) };
}

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;

/** "just now", "12 min ago", "2 h ago", "3 days ago". */
export function ageWords(at, now) {
  if (!Number.isFinite(at)) return '';
  const d = Math.max(0, now - at);
  if (d < MIN) return t('market.just_now');
  if (d < HOUR) return t('market.min_ago', { d: Math.floor(d / MIN) });
  if (d < DAY) return t('market.h_ago', { d: Math.floor(d / HOUR) });
  const n = Math.floor(d / DAY);
  return t('market.days_ago', { count: n, n });
}

/* "7 days left" (a listing made a moment ago, as the sheet promised it), "3 h left", "under an hour left". */
export function leftWords(at, now) {
  if (!Number.isFinite(at)) return '';
  const d = at - now;
  if (d <= 0) return t('market.returning_to_storage');
  if (d < HOUR) return t('market.under_an_hour_left');
  if (d < 2 * DAY) return t('market.h_left', { d: Math.ceil(d / HOUR) });
  return t('market.days_left', { d: Math.round(d / DAY) });
}

/** A Browse row's line: "From 13 each, 320 for sale. Last sold for 13, 2 h ago". */
export function rowWords(s, now) {
  if (!s.forSale) return noneWords(s, now);
  const last = s.lastEach !== null ? t('market.last_sold_for', { lastEach: whole(s.lastEach), lastAt: ageWords(s.lastAt, now) }) : '';
  return t('market.from_each_for_sale', { lowest: whole(s.lowest), forSale: whole(s.forSale), last });
}

/** "No sellers · Last sold 2 days ago for 12 each": two labels, with the dot every label row uses between them (QA 2026-12-17). */
export function noneWords(s, now) {
  return t('market.no_sellers', { ageWords: s.lastEach !== null ? ' · ' + t('market.last_sold_for_each', { lastAt: ageWords(s.lastAt, now), lastEach: whole(s.lastEach) }) : '' });
}

/** The Sell tab's line for one stack: what the shop pays and what the market says, side by side. A closed Weighhouse
    (`closed`) reads no prices: the line over the list says it is paused, once, and its rows say the shop's price alone. */
export function sellRowWords(s, bid, qty, closed) {
  /* a stack the shop won't buy says nothing of the shop: "The shop does not buy this." stood on five rows in a column (the picked stack's facts say it once) */
  const shop = bid === undefined || bid === null ? '' : ' ' + t('market.the_shop_pays', { bid: whole(bid) }) + '.';
  if (closed === true && !s) return '×' + whole(qty) + (shop ? '.' + shop : '');
  const market = !s ? t('market.reading_the_market') : s.forSale ? t('market.market_from', { lowest: whole(s.lowest) }) : t('market.no_one_is_selling_these');
  return '×' + whole(qty) + '.' + shop + ' ' + market;
}

/** My listings' line: "2 of 3 left, 240 each, 6 days left, received 230". */
export function listingWords(l, now) {
  const rest = t('market.of_left_each', { qty: whole(l.qty), listed: whole(l.listed), each: whole(l.each), expiresAt: leftWords(l.expiresAt, now), whole: l.received ? t('market.received', { received: whole(l.received) }) : '' });
  return l.for ? t('shop.offer_listing', { name: l.for, rest }) : rest;
}

/* A single piece's History line (1271-market-pieces.sql): its name and Traits, its one price, back to the account's Rares. */
function pieceHistory(h) {
  const tr = traitWords(h.piece);
  const name = pieceTitle(h.piece) + (tr ? ' · ' + tr : '');
  const lines = {
    sold: () => t('shop.hist_piece_sold', { name, price: goldWords(h.each || 0), got: goldWords(h.gold) }),
    bought: () => t('shop.hist_piece_bought', { name, price: goldWords(Math.abs(h.gold)) }),
    listed: () => t('shop.hist_piece_listed', { name, price: whole(h.each || 0), fee: goldWords(Math.abs(h.gold)) }),
    cancelled: () => t('shop.hist_piece_cancelled', { name }),
    returned: () => t('shop.hist_piece_returned', { name }),
  };
  return Object.prototype.hasOwnProperty.call(lines, h.what) ? lines[h.what]() : name;
}

/** What sold in the days the server gave, and at what price: one price where every sale had the same, else the lowest to `top`. */
export function soldWords(days, top) {
  const low = Math.min(...days.map((d) => Number(d.low) || 0));
  const many = { count: days.length, sold: whole(days.reduce((n, d) => n + (Number(d.qty) || 0), 0)), days: whole(days.length) };
  return low === top ? t('market.sold_on_days_at_each', { ...many, each: whole(top) }) : t('market.sold_on_days_from_to_each', { ...many, math: whole(low), top: whole(top) });
}

/** History's line for one row, in the design's words; `rare` names what a Wanted for any Rare of a kind asked for (it has no item). */
export function historyWords(h, now, rare = '') {
  const when = ageWords(h.at, now);
  if (h.piece) return { line: pieceHistory(h), when };
  /* a Wanted taken down or run out gives back the gold it held; no goods moved */
  if (h.isWanted && h.what === 'returned') return { line: t('shop.news_want_back', { qty: whole(h.qty), item: rare || itemNameFor(h.item, h.qty), gold: whole(h.gold) }), when };
  if (h.isWanted && h.what === 'cancelled') return { line: t('market.want_canceled', { gold: goldWords(h.gold) }), when };
  const n = rare || whole(h.qty) + ' ' + itemNameFor(h.item, h.qty);
  const lines = {
    sold: t('market.sold_for_received', { n, each: goldWords((h.each || 0) * h.qty), gold: goldWords(h.gold) }),
    bought: t('market.bought_for', { n, math: goldWords(Math.abs(h.gold)) }),
    listed: t('market.listed_at_each_fee', { n, each: whole(h.each || 0), math: goldWords(Math.abs(h.gold)) }),
    wanted: t('market.want_posted', { n, held: goldWords(Math.abs(h.gold) - (h.fee || 0)), fee: goldWords(h.fee || 0) }),
    cancelled: t('market.canceled_returned_to_storage', { n }),
    returned: t('market.unsold_returned_to_storage', { n }),
    declined: t('shop.offer_history_declined', { what: n }),
  };
  return { line: lines[h.what] || n, when };
}
