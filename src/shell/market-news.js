// ════════════════════════════════════════════════════════════════════════
// src/shell/market-news.js — WHAT THE WEIGHHOUSE TELLS A PLAYER WHO HAS NOT OPENED IT (lane/boot-doors).
//
// PURE (no DOM). The rows the town reads with the window shut: the account's history, as the sale notices say it (market-watch.js), and
// an offer, as its arrival line says it (offer-watch.js). The window reads them too. Everything else it means is ./market-model.js,
// loaded with it on its first open.
//   historyRowOf(raw) · offersOf(raw) · noticesSince(history, seenAt) · noticeLines(rows, away)
// ════════════════════════════════════════════════════════════════════════
import { whole } from '../render/format.js';
import { itemNameFor } from './widgets/bits.js';
import { t } from '../render/player-text.js';

export const int = (v) => (Number.isSafeInteger(v) ? v : null);
export const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
export const whenMs = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };
export const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** One row of the account's 30-day market history (hr_market_mine). */
export function historyRowOf(raw) {
  if (!isObj(raw) || typeof raw.what !== 'string' || typeof raw.item_id !== 'string') return null;
  return { what: raw.what, item: raw.item_id, qty: Math.abs(int(raw.qty) || 0), gold: int(raw.gold) || 0, each: int(raw.each),
    fee: int(raw.fee), cut: int(raw.cut), deliver: typeof raw.deliver === 'string' ? raw.deliver : null,
    reason: typeof raw.reason === 'string' ? raw.reason : null, at: whenMs(raw.at), hero: int(raw.hero) };
}

/* One offer row of hr_offer_view (1092-market-reserved.sql): `who` names the server's field for the other player. */
function offerRowOf(raw, who) {
  if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.item_id !== 'string' || !count(raw.qty) || !count(raw.each)) return null;
  return { id: raw.id, item: raw.item_id, qty: raw.qty, each: raw.each, who: typeof raw[who] === 'string' ? raw[who] : '',
    expiresAt: whenMs(raw.expires_at) };
}
/** The Trade tab's two lists, as the server sent them: offers made to this account (`from` a player) and the ones it made
 *  (`to` a player), newest first, and how many are made to it in all. Null when the answer is no view. Pure. */
export function offersOf(raw) {
  if (!isObj(raw)) return null;
  const rows = (list, who) => (Array.isArray(list) ? list : []).map((r) => offerRowOf(r, who)).filter(Boolean);
  const forYou = rows(raw.for_you, 'from');
  return { forYou, forYouTotal: Math.max(count(raw.for_you_total), forYou.length), yours: rows(raw.yours, 'to'), locked: raw.locked === true };
}

/**
 * What a player has not been told: sold and returned rows newer than `seenAt` (ms), oldest first, with the newest time
 * to remember. Pure; the rows are the server's own history.
 */
export function noticesSince(history, seenAt) {
  const fresh = history.map(historyRowOf).filter((h) => h && h.at !== null && h.at > seenAt && (h.what === 'sold' || h.what === 'returned'));
  fresh.sort((a, b) => a.at - b.at);
  return { rows: fresh, newest: fresh.length ? fresh[fresh.length - 1].at : seenAt };
}

/** The notice for a batch of rows: one line per returned stack, and the sales as one line: the price and what the seller
    received, the Weighhouse's cut out of it (history's `gold`, the server's). */
export function noticeLines(rows, away) {
  const out = [];
  const sold = rows.filter((r) => r.what === 'sold');
  if (sold.length === 1 && !away) {
    const s = sold[0];
    out.push({ key: 'sold', at: s.at, item: s.item, text: t('shop.news_sold', { qty: whole(s.qty), item: itemNameFor(s.item, s.qty), price: whole((s.each || 0) * s.qty), got: whole(s.gold) }) });
  } else if (sold.length) {
    const gross = sold.reduce((n, s) => n + (s.each || 0) * s.qty, 0);
    const got = sold.reduce((n, s) => n + s.gold, 0);
    out.push({ key: 'sold', at: sold[sold.length - 1].at, item: null, text: t(away ? 'shop.news_sold_away' : 'shop.news_sold_lots', { count: sold.length, price: whole(gross), got: whole(got) }) });
  }
  for (const r of rows.filter((x) => x.what === 'returned')) {
    out.push({ key: 'back', at: r.at, item: r.item, text: t('shop.news_back', { qty: whole(r.qty), item: itemNameFor(r.item, r.qty) }) });
  }
  return out;
}
