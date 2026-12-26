// ════════════════════════════════════════════════════════════════════════
// src/shell/market-demand.js — WHAT OTHER PLAYERS WANT, WHERE LOOT LANDS (market release 1, 2026-12-20).
//
// The bag and Storage tips say when another player's Wanted pays more than the shop: "A player wants this for 9,000. The shop pays 310."
// ONE batched read per window opening (market_wants for the stacks, market_piece_wants for the Rares, 50 ids a read), kept a minute for
// the hero, and never polled: a window marks its opening (demandOpened, in its skeleton) and its next paint asks for what it shows
// (askDemand). A hero under the Weighhouse's Level asks nothing (the server would refuse it), nor one whose market the server said is
// closed (windows/market-door.js tradingShut: the page's market watch or the window read the rules, or a read was refused market_closed;
// local-world smoke, set v0.3.36: every bag opening was a 409). A refused or lost read waits before the next opening asks again.
// The Market's own Sell list reads here too (windows/market/iron-sell.js): the window holds the account's own answer on who may trade and is read
// again after every press, so its openings are `again`: neither the minute, the hero's Level nor a past refusal holds them back.
// Display only: the tip prices nothing, and a sale is still the server's (the Sell sheet, a Dispatch).
//   demandOpened(cs, kind, again) · askDemand(cs, kind, ids, pieceIds) · demandOf(cs, id) · pieceDemandOf(cs, pid)
//   wantsOf(raw) · pieceWantsOf(raw)   the two reads' rows · demandWords(each) the tip's Wanted row · toPlayersWords(raw, bids) Dispatch's line
// The town reads this module (the tips, Dispatch loot), so it never imports the market window's own (market-model.js, market-wanted.js).
// ════════════════════════════════════════════════════════════════════════
import { marketWants, marketPieceWants } from '../session/market-intents.js';
import { levelOf } from '../session/character-sections.js';
import { benchLevelOf } from '../session/tutorial-sections.js';
import { marketOpenFor } from '../data/hunt-tutorial.js';
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemNameFor } from './widgets/bits.js';
import { count, isObj } from './market-news.js';
import { noteTrading, tradingShut } from './windows/market-door.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ID = /^[a-z0-9_]{1,64}$/;
const pos = (v) => (Number.isSafeInteger(v) && v >= 1 ? v : null);


const FRESH_MS = 60000;
const CHUNK = 50;
const CHUNKS = 4;
const REFUSED_WAIT_MS = 300000;

const OPENED = new WeakMap();   // cs -> Map(window opened since its last ask -> is it `again`)
const BOOKS = new WeakMap();    // cs -> { items, pieces, wait }

function bookOf(cs) {
  let b = BOOKS.get(cs);
  if (!b) { b = { items: new Map(), pieces: new Map(), wait: 0 }; BOOKS.set(cs, b); }
  return b;
}

/** A window that shows loot opened (its skeleton): its next paint may read what other players want. */
export function demandOpened(cs, kind, again = false) {
  if (!cs) return;
  let s = OPENED.get(cs);
  if (!s) { s = new Map(); OPENED.set(cs, s); }
  s.set(kind, again);
}

/* only a hero the Weighhouse is open to asks (the server's Level, mirrored; nothing read is nothing asked) */
function marketOpen(cs) {
  const lv = levelOf(cs);
  return marketOpenFor(lv ? lv.level : null, benchLevelOf(cs));
}

async function readAll(cs, book, map, ids, read, parse) {
  for (let i = 0; i < ids.length; i += CHUNK) {
    const part = ids.slice(i, i + CHUNK);
    const r = await read(part);
    if (!r || !r.ok) {
      book.wait = Date.now() + REFUSED_WAIT_MS;
      if (r && r.error === 'market_closed') noteTrading(cs, false);
      return;
    }
    const got = parse(r.body), at = Date.now();
    for (const id of part) map.set(id, { v: got.get(id) || null, at });
  }
}

/**
 * The paint after an opening: ONE read of what other players want for the stacks `ids` and the pieces `pieceIds` the window shows, only
 * those not read in the last minute. Nothing without an opening, so a repaint never asks. A Promise: true once something was read (the window
 * paints again), false at once when nothing is.
 */
export function askDemand(cs, kind, ids, pieceIds) {
  const s = cs ? OPENED.get(cs) : null;
  if (!s || !s.has(kind)) return Promise.resolve(false);
  const again = s.get(kind);
  s.delete(kind);
  const book = bookOf(cs), now = Date.now();
  if (tradingShut(cs) || (!again && (now < book.wait || !marketOpen(cs)))) return Promise.resolve(false);
  const stale = (map) => (list) => [...new Set(list || [])].filter((id) => { const e = map.get(id); return again || !e || now - e.at > FRESH_MS; }).slice(0, CHUNK * CHUNKS);
  const items = stale(book.items)(ids), pieces = stale(book.pieces)(pieceIds);
  const out = [];
  if (items.length) out.push(readAll(cs, book, book.items, items, (part) => marketWants(cs, part), wantsOf));
  if (pieces.length) out.push(readAll(cs, book, book.pieces, pieces, (part) => marketPieceWants(cs, part), pieceWantsOf));
  return Promise.all(out).then(() => out.length > 0);
}

/** The best Wanted another player holds for item `id` ({ each, qty, orders }), or null when none was read. */
export function demandOf(cs, id) {
  const e = cs ? bookOf(cs) : null;
  if (!e) return null;
  const x = e.items.get(id);
  return x ? x.v : null;
}

/** The best Wanted another player's order would pay for piece `pid` ({ each, orders }), or null. */
export function pieceDemandOf(cs, pid) {
  const x = cs ? bookOf(cs).pieces.get(pid) : null;
  return x ? x.v : null;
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

/** A bag or Storage tip's Wanted row value, "9,000 gp each" (label market.want_tip_k); the shop's price is the tip's own Sell Price row (CLAUDE.md §11 rows). */
export function demandWords(each) {
  return t('market.want_tip', { each: whole(each) });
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
