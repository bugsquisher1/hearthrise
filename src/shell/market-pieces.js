// ════════════════════════════════════════════════════════════════════════
// src/shell/market-pieces.js — A SINGLE PIECE ON THE WEIGHHOUSE, AS THE WINDOW SAYS IT (lane/market-pieces-client, 2026-12-15;
// 13-market.md 2.3, supabase/migrations/1271-market-pieces.sql).
//
// PURE (no DOM). A Rare, Very Rare or Signature is ONE server row, listed and bought as itself: the market's piece reads hand it back as
// { base, slot, rarity, il, traits: [{ id, rank }], signature, ground, depth }, the shape src/shell/piece-words.js and item-standing.js
// read. Every number here is the server's: the ask, the store's price (the piece's `sell`, the band's floor), a ceiling only once the
// server has said it (price_above_cap). Nothing here prices a piece; the sums are the stacks' own (market-model.js feeOf, netEachOf).
//
//   piecesPageOf(body)          a browse page: { rows: [listing], next } (market_pieces)
//   pieceListingOf(raw)         one open listing: { id, ask, expiresAt, mine, piece }
//   minePieceOf(raw)            one of this account's: { id, ask, fee, hero, expiresAt, piece } (market_mine `pieces`)
//   (pieceFactsOf and pieceTitle, the piece a read names and its name, are market-news.js's: History reads them with the window shut)
//   slotPicks() · rarityPicks()  the Rares view's two filters, from the catalogue's own slots and the server's rarities
//   pieceLines(p, suits) · pieceLeftWords(l, now)   a row's small lines, and its time left
//   pieceAskStep(held, row)     Buy asks once at the shown price, then buys (the house confirm)
//   pieceSheet(o) · pieceChips(rules, piece, last) · lowestOther(rows, piece)   the Sell sheet: its why, terms, warning and press for one
//                               piece at one price; the chips no other account can steer; the cheapest other listing, printed only
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { EQUIP_SLOTS, EQUIP_SLOT_META, expandItemSlot } from '../data/gathering.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { REFUSAL_WORDS } from '../data/refusal-words.js';
import { kindOf } from './bag-model.js';
import { traitWords, whereWords, levelWords } from './piece-words.js';
import { PIECE_RARITIES } from '../session/edge-intents.js';
import { feeOf, netEachOf, evenListAsk, shopMatch, goldWords, leftWords } from './market-model.js';
import { isObj, whenMs, pieceFactsOf } from './market-news.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const pos = (v) => (Number.isSafeInteger(v) && v >= 1 ? v : null);

/** One open piece listing (hr_market_pieces ROW), or null. `mine`: this account's own. */
export function pieceListingOf(raw) {
  if (!isObj(raw) || typeof raw.listing_id !== 'string' || !UUID.test(raw.listing_id) || pos(raw.ask) === null) return null;
  const piece = pieceFactsOf(raw.piece);
  return piece ? { id: raw.listing_id, ask: raw.ask, expiresAt: whenMs(raw.expires_at), mine: raw.mine === true, piece } : null;
}

/** A browse page as the server sent it: its rows, cheapest first, and the cursor of the next page (null: the last). */
export function piecesPageOf(body) {
  const rows = (isObj(body) && Array.isArray(body.pieces) ? body.pieces : []).map(pieceListingOf).filter(Boolean);
  return { rows, next: isObj(body) && typeof body.next === 'string' && /^[0-9]{1,10}_[0-9a-f]{32}$/.test(body.next) ? body.next : null };
}

/** One of this account's own piece listings (hr_market_mine `pieces`), or null. */
export function minePieceOf(raw) {
  if (!isObj(raw) || typeof raw.id !== 'string' || !UUID.test(raw.id) || pos(raw.ask) === null) return null;
  const piece = pieceFactsOf(raw.piece);
  return piece ? { id: raw.id, ask: raw.ask, fee: nat(raw.fee), hero: Number.isInteger(raw.listed_by) ? raw.listed_by : null, expiresAt: whenMs(raw.expires_at), piece } : null;
}

/* the catalogue's own gear slots, in the paper doll's order (src/data/gathering.js EQUIP_SLOTS), made once */
let SLOTS = null;
const dollAt = (slot) => { const i = EQUIP_SLOTS.indexOf(expandItemSlot(slot)[0]); return i < 0 ? EQUIP_SLOTS.length : i; };
/** A slot's word: the doll's label, a numbered pair's without its number (a ring). */
export function slotWords(slot) {
  const meta = EQUIP_SLOT_META[slot] || EQUIP_SLOT_META[expandItemSlot(slot)[0]];
  return meta ? meta.label.replace(/\s+\d+$/, '') : slot;
}
/** The Rares view's slot filter: [value, label], every slot a piece of gear goes in, then nothing picked first. */
export function slotPicks() {
  if (!SLOTS) SLOTS = [...new Set(Object.keys(ITEMS).filter((id) => ITEMS[id].slot && kindOf(id) === 'gear').map((id) => ITEMS[id].slot))].sort((a, b) => dollAt(a) - dollAt(b));
  return [['', t('shop.piece_all_slots')], ...SLOTS.map((s) => [s, slotWords(s)])];
}
/** The Rares view's rarity filter: [value, label], the server's; a mold and a Hearthforged only once the Great Hearth forges (`forging`). */
export const rarityPicks = (forging = false) => [['', t('shop.piece_all_rarities')], ...PIECE_RARITIES.filter((r) => forging || (r !== 'mold' && r !== 'hearthforged')).map((r) => [r, t('item.rarity_' + r)])];

/**
 * A row's two small lines: its Traits with rank (a Signature's rule is its name), then its item Level and where it was found, and who of
 * the account it suits (`suits`: a name, or ''). { traits, found }
 */
export function pieceLines(p, suits) {
  /* where it was found alone, the Level beside the Traits (a piece with no server Level still reads its base's: pieceLevel) */
  const where = whereWords(p);
  const il = p ? levelWords(p) : '';
  return { traits: [traitWords(p), il].filter(Boolean).join(' · '),
    found: [where ? t('shop.piece_found', { where }) : '', suits ? t('bag.piece_suits', { name: suits }) : ''].filter(Boolean).join(' · ') };
}

/** How long a piece listing has left: "6 days left"; past its time, on its way back (the sweep's). */
export const pieceLeftWords = (l, now) => (Number.isFinite(l.expiresAt) && l.expiresAt <= now ? t('shop.piece_returning') : leftWords(l.expiresAt, now));

/**
 * BUY ASKS ONCE (the house confirm, audit 2026-11-29b B-10): the first press holds { listing, ask } it showed; a press of the SAME listing at
 * the SAME ask buys. A row whose ask moved (a re-read) is a new question. 'ask' | 'go'. Pure.
 */
export function pieceAskStep(held, row) {
  return held && row && held.listing === row.id && held.ask === row.ask ? 'go' : 'ask';
}

/**
 * THE SELL SHEET FOR ONE PIECE (the stacks' sheet, a count of one): `rules` the server's, `piece` the section's row (its `sell` is the store's
 * price, the band's floor), `ask` the price typed (0: none), `ceiling` the server's ceiling once it said it (null before), `purse` the
 * account's gold (null: unread). { why, terms, under, press, fee }: `why` stops the press, `terms` is the fee, the cut, the net and the time.
 */
export function pieceSheet({ rules, piece, ask, ceiling, purse }) {
  const floor = piece && Number.isSafeInteger(piece.sell) ? piece.sell : null;
  const why = !piece ? '' : piece.locked ? REFUSAL_WORDS.item_locked : floor === null ? t('shop.offer_not_tradeable')
    : !ask ? t('shop.set_price')
    : ask < floor ? t('shop.piece_min', { floor: whole(floor) })
    : ceiling !== null && ceiling !== undefined && ask > ceiling ? t('shop.piece_max', { ceiling: whole(ceiling) })
    : '';
  const fee = rules && ask ? feeOf(rules, 1, ask) : null;
  const short = !why && fee !== null && purse !== null && purse !== undefined && purse < fee ? t('shop.piece_fee_short', { fee: goldWords(fee) }) : '';
  const terms = rules && fee !== null && !why
    ? [t('shop.terms_fee', { fee: goldWords(fee) }), t('shop.terms_cut', { cut: rules.cutBp / 100 }), t('shop.terms_net', { net: whole(netEachOf(rules, ask)) }),
      t('shop.piece_terms_time', { days: Math.round(rules.ttlH / 24) })].join('\n')
    : '';
  /* a sale that nets less than the store pays is the seller's call, and the sheet says so (the stacks' warning) */
  const match = rules && ask && floor !== null ? shopMatch(rules, 1, ask, floor, null) : null;
  const under = match !== null ? t('shop.piece_under', { ask: whole(match) }) : '';
  return { why: why || short, terms, under, fee, press: ask ? t('shop.piece_list_for', { price: whole(ask) }) : t('controls.list') };
}

/** The chips a seller may press, from what no other account can steer: the ask that matches the store (the server's price, its cut
    and the listing fee) and this piece's own last ask (the account's History). [{ chip, label, ask }] */
export function pieceChips(rules, piece, last) {
  const out = [];
  if (rules && piece && Number.isSafeInteger(piece.sell)) { const a = evenListAsk(rules, 1, piece.sell); out.push({ chip: 'match', label: t('shop.piece_match', { ask: whole(a) }), ask: a }); }
  if (Number.isSafeInteger(last) && last > 0) out.push({ chip: 'last', label: t('shop.piece_last', { ask: whole(last) }), ask: last });
  return out;
}

/** The cheapest ask of ANOTHER account's listing among `rows` (a number another account can steer: printed, never a chip), or null. */
export function lowestOther(rows, piece) {
  const same = (rows || []).filter((r) => !r.mine && r.piece.slot === piece.slot && r.piece.rarity === piece.rarity);
  return same.length ? Math.min(...same.map((r) => r.ask)) : null;
}
