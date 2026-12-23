// ════════════════════════════════════════════════════════════════════════
// src/shell/market-news.js — WHAT THE WEIGHHOUSE TELLS A PLAYER WHO HAS NOT OPENED IT (lane/boot-doors).
//
// PURE (no DOM). The rows the town reads with the window shut: the account's history, as the sale notices say it (market-watch.js), and
// an offer, as its arrival line says it (offer-watch.js). The window reads them too. Everything else it means is ./market-model.js,
// loaded with it on its first open.
//   historyRowOf(raw) · offersOf(raw) · noticesSince(history, seenAt) · noticeLines(rows, away)
//   pieceFactsOf(raw) · pieceTitle(p)   a single piece a market row names (1271-market-pieces.sql), and its name with its rarity
// ════════════════════════════════════════════════════════════════════════
import { whole } from '../render/format.js';
import { itemNameFor } from './widgets/bits.js';
import { t } from '../render/player-text.js';
import { pieceName, standingWord } from './piece-words.js';
import { PIECE_RARITIES } from '../session/edge-intents.js';

export const int = (v) => (Number.isSafeInteger(v) ? v : null);
export const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
export const whenMs = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };
export const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const NAME = /^[a-z0-9_]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);

/** A single piece a market read names (1271-market-pieces.sql: a browse row's, one's own listing's, a History row's), or null: a base and a
    rarity the server holds, its Traits whole. Its `id` only where the read is the account's own (a buyer never reads one). The shape
    piece-words.js and item-standing.js read. */
export function pieceFactsOf(r) {
  if (!isObj(r) || typeof r.base !== 'string' || !NAME.test(r.base) || !PIECE_RARITIES.includes(r.rarity)) return null;
  const traits = (Array.isArray(r.traits) ? r.traits : []).filter((x) => isObj(x) && typeof x.id === 'string' && NAME.test(x.id) && Number.isSafeInteger(x.rank) && x.rank >= 1)
    .map((x) => Object.freeze({ id: x.id, rank: x.rank }));
  return Object.freeze({ base: r.base, slot: typeof r.slot === 'string' && NAME.test(r.slot) ? r.slot : '', rarity: r.rarity, traits: Object.freeze(traits),
    signature: typeof r.signature === 'string' && NAME.test(r.signature) ? r.signature : null, il: nat(r.il),
    ground: typeof r.ground === 'string' && NAME.test(r.ground) ? r.ground : null, depth: nat(r.depth),
    ...(typeof r.id === 'string' && UUID.test(r.id) ? { id: r.id } : {}) });
}

/** "Rare Iron Helm", "Signature Ashen Crown": a piece's name with its rarity. */
export const pieceTitle = (p) => (standingWord(p) + ' ' + pieceName(p)).trim();

/** One row of the account's 30-day market history (hr_market_mine); `piece` the single piece it moved, else null. `item` is null only on a
    Wanted for any Rare of a kind; `via` says how a purchase came about (1804-market-word-push.sql). */
export function historyRowOf(raw) {
  if (!isObj(raw) || typeof raw.what !== 'string') return null;
  const isWanted = raw.wanted !== undefined && raw.wanted !== null, item = typeof raw.item_id === 'string' ? raw.item_id : null;
  if (item === null && !isWanted) return null;
  return { what: raw.what, item, qty: Math.abs(int(raw.qty) || 0), gold: int(raw.gold) || 0, each: int(raw.each),
    fee: int(raw.fee), cut: int(raw.cut), deliver: typeof raw.deliver === 'string' ? raw.deliver : null,
    reason: typeof raw.reason === 'string' ? raw.reason : null, at: whenMs(raw.at), hero: int(raw.hero), piece: pieceFactsOf(raw.piece),
    isWanted, via: typeof raw.via === 'string' ? raw.via : null };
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
 * What a player has not been told: rows newer than `seenAt` (ms) that nobody pressed for, oldest first, with the newest time
 * to remember. A sale, what an expiry brought back, and a Wanted met by a listing or by Dispatch; a purchase the player pressed is
 * none. Pure; the rows are the server's own history.
 */
const MET = Object.freeze(['list', 'dispatch']);
const isNews = (h) => h.what === 'sold' || h.what === 'returned' || (h.what === 'bought' && MET.includes(h.via));
export function noticesSince(history, seenAt) {
  const fresh = history.map(historyRowOf).filter((h) => h && h.at !== null && h.at > seenAt && isNews(h));
  fresh.sort((a, b) => a.at - b.at);
  return { rows: fresh, newest: fresh.length ? fresh[fresh.length - 1].at : seenAt };
}

/* the item a batch is all of, or null: one stack or piece, or several stacks of one item */
const oneItem = (list) => (list.length === 1 || list.every((r) => !r.piece && r.item === list[0].item) ? list[0].item : null);

/** The notices for a batch of rows, one line a kind: the sales (the price and what the seller received, the Weighhouse's cut out of it:
    history's `gold`, the server's), what the account's Wanted bought, the goods an expiry sent home, and the gold an expired Wanted held. */
export function noticeLines(rows, away) {
  const out = [];
  const sold = rows.filter((r) => r.what === 'sold');
  if (sold.length === 1 && !away) {
    const s = sold[0];
    out.push({ key: 'sold', at: s.at, item: s.item, text: s.piece ? t('shop.news_sold_piece', { name: pieceTitle(s.piece), price: whole(s.each || 0), got: whole(s.gold) })
      : t('shop.news_sold', { qty: whole(s.qty), item: itemNameFor(s.item, s.qty), price: whole((s.each || 0) * s.qty), got: whole(s.gold) }) });
  } else if (sold.length) {
    const gross = sold.reduce((n, s) => n + (s.each || 0) * s.qty, 0);
    const got = sold.reduce((n, s) => n + s.gold, 0);
    out.push({ key: 'sold', at: sold[sold.length - 1].at, item: null, text: t(away ? 'shop.news_sold_away' : 'shop.news_sold_lots', { count: sold.length, price: whole(gross), got: whole(got) }) });
  }
  const add = (key, list, text) => { if (list.length) out.push({ key, at: list[list.length - 1].at, item: oneItem(list), text: text(list[0], list.length) }); };
  const sum = (list, of) => list.reduce((n, r) => n + of(r), 0), named = (r, qty) => ({ qty: whole(qty), item: itemNameFor(r.item, qty) });
  const bought = rows.filter((r) => r.what === 'bought'), back = rows.filter((r) => r.what === 'returned');
  const goods = back.filter((r) => !r.isWanted), held = back.filter((r) => r.isWanted);
  /* one order met twice in a moment is one purchase of both */
  const price = whole(sum(bought, (r) => Math.abs(r.gold)));
  add('bought', bought, (r, n) => (r.piece && n === 1 ? t('shop.news_bought_piece', { name: pieceTitle(r.piece), price })
    : oneItem(bought) ? t('shop.news_bought', { ...named(r, sum(bought, (x) => x.qty)), price }) : t('shop.news_bought_lots', { count: n, price })));
  add('back', goods, (r, n) => (n > 1 ? t('shop.news_back_lots', { count: n }) : r.piece ? t('shop.news_back_piece', { name: pieceTitle(r.piece) }) : t('shop.news_back', named(r, r.qty))));
  const gold = whole(sum(held, (r) => r.gold));
  add('want-back', held, (r, n) => (n === 1 && r.item ? t('shop.news_want_back', { ...named(r, r.qty), gold }) : t('shop.news_want_back_lots', { count: n, gold })));
  return out;
}
