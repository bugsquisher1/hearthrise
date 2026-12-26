// ============================================================================
// supabase/functions/hr-accrue/market.js — THE WEIGHHOUSE'S EDGE HALF (market
// build lane 2 of 5). Six verbs, each a transport for ONE engine-only RPC of
// supabase/migrations/2027-01-12-market-account.sql (lane 1, APPLIED; read its
// header first: the contract, the refusal taxonomy, the lock order).
//
//   market_list    { market: { source: 'bag'|'storage', item, qty, ask_each } }  -> hr_market_list
//   market_cancel  { market: { listing } }                                       -> hr_market_cancel
//   market_buy     { market: { listing, qty, max_each, deliver: 'storage'|'bag' } } -> hr_market_buy
//   market_browse  { market: { items?: [id ≤ 50], after?: id, limit?: 1..50 } } -> hr_market_browse
//   market_item    { market: { item } }                                         -> hr_market_item
//   market_mine    {}                                                           -> hr_market_mine
//
// SINGLE PIECES (lane/market-pieces, 1271-market-pieces.sql; read its header: the contract, the refusal
// taxonomy, the lock order). A Rare, Very Rare or Signature is ONE server row, listed as itself:
//   market_piece_list  { market: { piece, ask } }                                -> hr_market_piece_list
//   market_piece_buy   { market: { listing, max } }                              -> hr_market_piece_buy
//   market_pieces      { market: { slot?, rarity?, trait?, min_rank?, after?, limit?: 1..50 } } -> hr_market_pieces (1550)
//   (a piece listing is cancelled by market_cancel, and market_mine answers it in `pieces`)
// A piece is the ACCOUNT's, never a bag's: no piece verb settles or carries a version (gateOnly).
//
// WANTED ORDERS (lane/market-wanted-server, 1457-market-wanted.sql; read its header: the contract, the refusal
// taxonomy, the lock order). The buy side of the book: an order's gold waits with it until a seller comes.
//   market_want_place        { market: { item, qty, max_each } }                    -> hr_market_want_place
//   market_want_piece_place  { market: { slot, traits?: [≤ 3], min_rank?, rarity, max } } -> hr_market_want_piece_place
//   market_want_cancel       { market: { wanted } }                                 -> hr_market_want_cancel
//   market_wants             { market: { items?: [id ≤ 50] } }                      -> hr_market_wants (no items: everything wanted, 3160)
//   market_piece_wants       { market: { pieces: [uuid ≤ 50] } }                    -> hr_market_piece_wants
// An order's gold is the account's purse and its units land in Storage: no want verb settles or carries a version
// (gateOnly). max_each / max is the BUYER's ceiling and the RESTING price an arriving seller is paid; the server bounds
// it inside the item's (or the piece's) band under its own catalogue.
//
// ── WHY THIS FILE COMPUTES NOTHING ──────────────────────────────────────────
// Every rule, cap, price, fee, cut, floor, ceiling and the switch live in SQL,
// under the locks lane 1 takes. This module validates the SHAPE of what the
// player asked (refused BY NAME with lane 1's own shape codes, before any
// database work), spends the edge's rate token, settles the hero first when the
// verb touches its bag, forwards the bounded arguments field by field and hands
// back the RPC's answer verbatim. Edge decides WHAT SHOULD HAPPEN; Postgres
// decides WHETHER IT MAY — and for a trade between two accounts, Postgres decides
// everything else too.
//
// ── THE TWO PRICES THAT CROSS, AND WHY NEITHER IS TRUSTED ───────────────────
//   ask_each   the SELLER's price for their own goods (a declaration, like an
//              activity). hr_market_list bounds it between the shop's bid and
//              max(1,000, 100 x book) under its own catalogue; the buyer is
//              charged from the LOCKED listing row, never from any request.
//   max_each   the BUYER's ceiling: it can only REFUSE a buy (price_above_max),
//              never set what is paid, and it is in the intent name so a replay
//              cannot raise it.
// No qty, price, name, account or timestamp from a request reaches another
// player except as the bounded argument lane 1 re-checks.
//
// ── THE GATES ───────────────────────────────────────────────────────────────
//   · EVERY WRITE spends the registry's edge bucket (`shop`, intents.js) before
//     any database work: the cheap boolean gate for a Storage-only verb, the
//     gate + state read when the verb settles first. The RPC then spends its own
//     `market` counter (60/min, per account): defence in depth, never the
//     binding limit for an honest client.
//   · SETTLE FIRST ONLY ON THE BAG VERBS (threat model §4 #24): list from the
//     bag, buy into the bag. Storage is not an engine input, so list from
//     Storage, buy into Storage and cancel (its units go to Storage) never
//     settle and never carry a version (lane 1 checks p_version on the bag verbs
//     only). `collectsFirst` on the registry row is read by settleBeforeMutate.
//   · THE READS spend nothing here: the RPC's first statement is its own
//     `market_read` gate (hr_market_read_gate, 120/min per account).
//
// ── WHICH REFUSALS CARRY STATE ──────────────────────────────────────────────
// A market refusal wrote nothing (lane 1's protected block rolls back whole), so
// the client's last envelope is still the server's word. Only the codes that
// say "your view of your own bag, purse or Storage is stale" carry a FRESH
// envelope (MARKET_STATE_CODES), and every one of them is answered by lane 1
// after its `market` counter was spent (tests/market-edge.mjs E9 reads that off
// the SQL), so a refusal never buys a free hr_state_of read. Everything else —
// the switch, the shape, the catalogue facts — is answered bare.
//
// PURE ESM, Node + Deno, behind the injected one-statement `exec` seam. No `?v=`
// (not under src/**). SCALARS (and one text-cast array) only: no jsonb bind.
// ============================================================================

import { INTENT_ERRORS, rateBucketFor, requiresKey, intentNameOf } from './intents.js';
import { gateAndRead } from './spend.js';
import { settleBeforeMutate } from './settle-first.js';
import { refusalBody } from './envelope.js';
import { decidedFirst } from './press-decided.js';

export const LIST_VERB = 'market_list';
export const CANCEL_VERB = 'market_cancel';
export const BUY_VERB = 'market_buy';
export const BROWSE_VERB = 'market_browse';
export const ITEM_VERB = 'market_item';
export const MINE_VERB = 'market_mine';
export const PIECE_LIST_VERB = 'market_piece_list';
export const PIECE_BUY_VERB = 'market_piece_buy';
export const PIECES_VERB = 'market_pieces';
export const WANT_PLACE_VERB = 'market_want_place';
export const WANT_PIECE_PLACE_VERB = 'market_want_piece_place';
export const WANT_CANCEL_VERB = 'market_want_cancel';
export const WANTS_VERB = 'market_wants';
export const PIECE_WANTS_VERB = 'market_piece_wants';
/* The want writes' keys are the RPC's own intent names: market_want:<item>:<qty>:<max_each>,
   market_want:piece:<slot>:<rarity>:<min_rank>:<traits sorted, '+'-joined, or '-'>:<max>, market_want_cancel:<wanted>. */
const WANT_KEY_VERB = 'market_want';
export const MARKET_WRITE_VERBS = Object.freeze([LIST_VERB, CANCEL_VERB, BUY_VERB, PIECE_LIST_VERB, PIECE_BUY_VERB,
  WANT_PLACE_VERB, WANT_PIECE_PLACE_VERB, WANT_CANCEL_VERB]);
export const MARKET_READ_VERBS = Object.freeze([BROWSE_VERB, ITEM_VERB, MINE_VERB, PIECES_VERB, WANTS_VERB, PIECE_WANTS_VERB]);

/* ── THE SIX STATEMENTS. One each, its own transaction, as `hr_engine`. The
   bind order IS lane 1's signature order; a guard reads these bytes. ─────── */
const LIST_SQL = `
  select public.hr_market_list($1::uuid, $2::int, $3::bigint, $4::uuid,
                               $5::text, $6::text, $7::bigint, $8::bigint) as res`;
const CANCEL_SQL = `
  select public.hr_market_cancel($1::uuid, $2::int, $3::uuid, $4::uuid) as res`;
const BUY_SQL = `
  select public.hr_market_buy($1::uuid, $2::int, $3::bigint, $4::uuid,
    $5::uuid, $6::bigint, $7::bigint, $8::text) as res`;
/* `$3::text::text[]`: the ids are CATALOGUE_ID_RE-shaped (no comma, brace, quote
   or space), joined into an array literal and bound as TEXT, so every driver
   passes it through untouched (the ::text::jsonb rule's reason, for an array). */
const BROWSE_SQL = `
  select public.hr_market_browse($1::uuid, $2::int, $3::text::text[], $4::text, $5::int) as res`;
const ITEM_SQL = `
  select public.hr_market_item($1::uuid, $2::int, $3::text) as res`;
const MINE_SQL = `
  select public.hr_market_mine($1::uuid, $2::int) as res`;
/* THE PIECE STATEMENTS (1271-market-pieces.sql): the bind order IS that file's signature order. */
const PIECE_LIST_SQL = `
  select public.hr_market_piece_list($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint) as res`;
const PIECE_BUY_SQL = `
  select public.hr_market_piece_buy($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint) as res`;
const PIECES_SQL = `
  select public.hr_market_pieces($1::uuid, $2::int, $3::text, $4::text, $5::text, $6::int, $7::text, $8::int) as res`;
/* THE WANT STATEMENTS (1457-market-wanted.sql): the bind order IS that file's signature order. The Traits and the
   piece ids travel as a TEXT array literal (catalogue-shaped ids and canonical uuids: no comma, brace, quote or space). */
const WANT_PLACE_SQL = `
  select public.hr_market_want_place($1::uuid, $2::int, $3::uuid, $4::text, $5::bigint, $6::bigint) as res`;
const WANT_PIECE_PLACE_SQL = `
  select public.hr_market_want_piece_place($1::uuid, $2::int, $3::uuid, $4::text, $5::text::text[], $6::int, $7::text, $8::bigint) as res`;
const WANT_CANCEL_SQL = `
  select public.hr_market_want_cancel($1::uuid, $2::int, $3::uuid, $4::uuid) as res`;
const WANTS_SQL = `
  select public.hr_market_wants($1::uuid, $2::int, $3::text::text[]) as res`;
const PIECE_WANTS_SQL = `
  select public.hr_market_piece_wants($1::uuid, $2::int, $3::text::uuid[]) as res`;
/* The Storage-only verbs' gate: the boolean alone, never the state read. */
const GATE_SQL = 'select public.hr_rate_gate($1::uuid, $2::int, $3::text) as allowed';

export const MARKET_SQL = Object.freeze({
  [LIST_VERB]: LIST_SQL, [CANCEL_VERB]: CANCEL_SQL, [BUY_VERB]: BUY_SQL,
  [BROWSE_VERB]: BROWSE_SQL, [ITEM_VERB]: ITEM_SQL, [MINE_VERB]: MINE_SQL, gate: GATE_SQL,
  [PIECE_LIST_VERB]: PIECE_LIST_SQL, [PIECE_BUY_VERB]: PIECE_BUY_SQL, [PIECES_VERB]: PIECES_SQL,
  [WANT_PLACE_VERB]: WANT_PLACE_SQL, [WANT_PIECE_PLACE_VERB]: WANT_PIECE_PLACE_SQL, [WANT_CANCEL_VERB]: WANT_CANCEL_SQL,
  [WANTS_VERB]: WANTS_SQL, [PIECE_WANTS_VERB]: PIECE_WANTS_SQL,
});

/** The refusals that carry a FRESH envelope: the player's view of their own bag, purse or Storage is stale. */
export const MARKET_STATE_CODES = Object.freeze([
  'version_conflict', 'insufficient_item', 'insufficient_gold', 'bag_full', 'bag_and_storage_full', 'storage_full', 'storage_no_room',
]);

/** Lane 1's SHAPE codes (and the edge's), answered 400. */
const SHAPE_CODES = new Set([
  INTENT_ERRORS.MISSING_INTENT_ID, INTENT_ERRORS.BAD_SOURCE, INTENT_ERRORS.BAD_DELIVER, INTENT_ERRORS.BAD_QTY,
  INTENT_ERRORS.BAD_PRICE, INTENT_ERRORS.BAD_REQUEST, 'bad_slot',
]);

/** The HTTP status of a market answer's code. Pure. */
export function marketStatus(error) {
  if (SHAPE_CODES.has(error)) return 400;
  if (error === INTENT_ERRORS.RATE_LIMITED) return 429;
  if (error === INTENT_ERRORS.CLOSED) return 403;
  return 409;
}

const shape = (verb, error, detail) => ({
  status: 400, body: { ok: false, verb, error, ...(detail ? { detail } : {}) },
});

/** The bag verbs' settle: gate + read, then settle-before-mutate (the registry decides whether it settles). */
async function settleFirst(o) {
  const { exec, user, slot, verb } = o;
  const read = await gateAndRead({ exec, user, slot, verb });
  if (read.refusal) return { refusal: read.refusal };
  const settled = await settleBeforeMutate({
    exec, user, slot, verb, env: read.env, nowMs: read.nowMs, capMs: read.capMs,
  });
  if (!settled.proceed) return { refusal: settled.refusal };
  return { version: settled.version, collected: settled.collected };
}

/** The Storage-only verbs' gate: one boolean, the registry's bucket. */
async function gateOnly(o) {
  const { exec, user, slot, verb } = o;
  const [row] = await exec(GATE_SQL, [user, slot, rateBucketFor(verb)]);
  if (!row || row.allowed !== true) {
    return { refusal: { status: 429, body: { ok: false, verb, error: INTENT_ERRORS.RATE_LIMITED } } };
  }
  return { version: null, collected: null };
}

/**
 * THE SHARED BODY OF A MARKET WRITE: the gate (and the settle on a bag verb),
 * ONE statement, the server's answer verbatim.
 */
async function runWrite(o) {
  /* `keyVerb`: the piece verbs' keys are the market's own names (market_list:piece:<piece>:<ask>,
     market_buy:<listing>:1:<max>:piece), so the decided read asks the RPC's player_intents row by its real name */
  return decidedFirst(o, { name: intentNameOf(o.keyVerb || o.verb, ...o.key), field: o.field }, (exec) => writeOnce({ ...o, exec }));
}

async function writeOnce(o) {
  const { exec, user, slot, verb, touchesBag, sql, args, field } = o;
  const pre = touchesBag ? await settleFirst({ exec, user, slot, verb }) : await gateOnly({ exec, user, slot, verb });
  if (pre.refusal) return pre.refusal;
  const collected = pre.collected;

  const [row] = await exec(sql, args(pre.version));
  const res = (row && row.res) || null;
  if (!res || res.ok !== true) {
    const { ok: _ok, ...fields } = (res && typeof res === 'object') ? res : {};
    const refusal = { ...fields, error: (res && res.error) || 'market_failed', stage: 'market', collected };
    const status = marketStatus(refusal.error);
    if (!MARKET_STATE_CODES.includes(refusal.error)) {
      return { status, body: { ok: false, verb, ...refusal } };
    }
    return { status, body: await refusalBody({ exec, user, slot, verb, refusal, fallback: null }) };
  }
  /* THE RECEIPT IS THE SERVER'S OWN OBJECT (`listed` / `cancelled` / `bought`), NULL ON A REPLAY:
     this invocation moved nothing, and the envelope carries the true balance either way. */
  return {
    status: 200,
    body: {
      ...res,
      ok: true,
      verb,
      receipt: (res.replayed === true || !res[field]) ? null : res[field],
      ...(res.replayed === true && res[field] ? { decided: res[field] } : {}),   // spend.js: the words of a press whose first answer was lost
      collected,
      ...(res.replayed === true ? { replayed: true } : {}),
    },
  };
}

/* ── THE SHAPE PREDICATES, exported so the guard drives them with hostile values. ── */
const has = (m, k) => !!m && Object.prototype.hasOwnProperty.call(m, k);

/** LIST. The units leave the bag or Storage and become the escrow. */
export async function runMarketList(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(LIST_VERB) && !intentId) return shape(LIST_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m) return shape(LIST_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'market' });
  if (!m.source) return shape(LIST_VERB, INTENT_ERRORS.BAD_SOURCE);
  if (!m.qty) return shape(LIST_VERB, INTENT_ERRORS.BAD_QTY);
  if (!m.ask_each) return shape(LIST_VERB, INTENT_ERRORS.BAD_PRICE);
  if (!m.item) return shape(LIST_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'item' });
  return runWrite({
    exec, user, slot, verb: LIST_VERB, touchesBag: m.source === 'bag', sql: LIST_SQL, field: 'listed',
    intentId, key: [m.source, m.item, m.qty, m.ask_each],
    args: (version) => [user, slot, version, intentId, m.source, m.item, m.qty, m.ask_each],
  });
}

/** CANCEL. Any hero of the account; the units go to Storage. No settle, no version. */
export async function runMarketCancel(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(CANCEL_VERB) && !intentId) return shape(CANCEL_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.listing) return shape(CANCEL_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'listing' });
  return runWrite({
    exec, user, slot, verb: CANCEL_VERB, touchesBag: false, sql: CANCEL_SQL, field: 'cancelled',
    intentId, key: [m.listing],
    args: () => [user, slot, intentId, m.listing],
  });
}

/**
 * BUY. The whole trade in one transaction, priced from the locked listing row.
 * ⚠ THE ARGUMENT LIST IS THE SECURITY BOUNDARY: which listing, how many, the
 *   buyer's ceiling, where the goods go. No price the buyer pays is in it.
 */
export async function runMarketBuy(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(BUY_VERB) && !intentId) return shape(BUY_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.listing) return shape(BUY_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'listing' });
  if (!m.qty) return shape(BUY_VERB, INTENT_ERRORS.BAD_QTY);
  if (!m.max_each) return shape(BUY_VERB, INTENT_ERRORS.BAD_PRICE);
  if (!m.deliver) return shape(BUY_VERB, INTENT_ERRORS.BAD_DELIVER);
  return runWrite({
    exec, user, slot, verb: BUY_VERB, touchesBag: m.deliver === 'bag', sql: BUY_SQL, field: 'bought',
    intentId, key: [m.listing, m.qty, m.max_each, m.deliver],
    args: (version) => [user, slot, version, intentId, m.listing, m.qty, m.max_each, m.deliver],
  });
}

/** A READ: one statement (the RPC gates itself), the answer verbatim. */
async function runRead(o) {
  const { exec, verb, sql, args } = o;
  const [row] = await exec(sql, args);
  const res = (row && row.res) || null;
  if (!res || res.ok !== true) {
    const { ok: _ok, ...fields } = (res && typeof res === 'object') ? res : {};
    const error = (res && res.error) || 'market_failed';
    return { status: marketStatus(error), body: { ok: false, verb, ...fields, error } };
  }
  return { status: 200, body: { ...res, ok: true, verb } };
}

/** BROWSE: the named items (≤ 50), or the items for sale now, a page at a time. */
export async function runMarketBrowse(o) {
  const { exec, user, slot } = o;
  const m = o.market || Object.create(null);
  /* An ABSENT subfield is `undefined` (request.js); a present unreadable one is `null`. */
  if (m.items === null || m.after === null || m.limit === null) {
    return shape(BROWSE_VERB, INTENT_ERRORS.BAD_REQUEST,
      { field: m.items === null ? 'items' : m.after === null ? 'after' : 'limit' });
  }
  const items = has(m, 'items') && Array.isArray(m.items) ? `{${m.items.join(',')}}` : null;
  return runRead({
    exec, verb: BROWSE_VERB, sql: BROWSE_SQL,
    args: [user, slot, items, has(m, 'after') && m.after !== undefined ? m.after : null,
      has(m, 'limit') && m.limit !== undefined ? m.limit : null],
  });
}

/** ONE ITEM'S PAGE: asks by price, the 30-day line, the last sales. */
export async function runMarketItem(o) {
  const { exec, user, slot } = o;
  const m = o.market || null;
  if (!m || !m.item) return shape(ITEM_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'item' });
  return runRead({ exec, verb: ITEM_VERB, sql: ITEM_SQL, args: [user, slot, m.item] });
}

/**
 * PIECE LIST: one free Rare, Very Rare or Signature of the account, at the seller's ask (the ONE price that
 * crosses, bounded by the server's band under its lock). No settle, no version: a piece is the account's.
 */
export async function runMarketPieceList(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(PIECE_LIST_VERB) && !intentId) return shape(PIECE_LIST_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.piece) return shape(PIECE_LIST_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'piece' });
  if (!m.ask) return shape(PIECE_LIST_VERB, INTENT_ERRORS.BAD_PRICE);
  return runWrite({
    exec, user, slot, verb: PIECE_LIST_VERB, touchesBag: false, sql: PIECE_LIST_SQL, field: 'listed',
    intentId, keyVerb: LIST_VERB, key: ['piece', m.piece, m.ask],
    args: () => [user, slot, intentId, m.piece, m.ask],
  });
}

/**
 * PIECE BUY: one listed piece of another account, priced from the LOCKED listing row.
 * ⚠ THE ARGUMENT LIST IS THE SECURITY BOUNDARY: which listing and the buyer's ceiling. No price the buyer
 *   pays is in it; `max` only refuses (price_above_max).
 */
export async function runMarketPieceBuy(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(PIECE_BUY_VERB) && !intentId) return shape(PIECE_BUY_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.listing) return shape(PIECE_BUY_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'listing' });
  if (!m.max) return shape(PIECE_BUY_VERB, INTENT_ERRORS.BAD_PRICE);
  return runWrite({
    exec, user, slot, verb: PIECE_BUY_VERB, touchesBag: false, sql: PIECE_BUY_SQL, field: 'bought',
    intentId, keyVerb: BUY_VERB, key: [m.listing, 1, m.max, 'piece'],
    args: () => [user, slot, intentId, m.listing, m.max],
  });
}

/** PIECES: the open piece listings by slot, rarity, Trait and its lowest rank, cheapest first, a page at a time (the cursor is the `next` before). */
export async function runMarketPieces(o) {
  const { exec, user, slot } = o;
  const m = o.market || Object.create(null);
  /* An ABSENT subfield is `undefined` (request.js); a present unreadable one is `null`. */
  for (const f of ['slot', 'rarity', 'after', 'limit', 'trait', 'min_rank']) {
    if (m[f] === null) return shape(PIECES_VERB, INTENT_ERRORS.BAD_REQUEST, { field: f });
  }
  const opt = (f) => (has(m, f) && m[f] !== undefined ? m[f] : null);
  return runRead({
    exec, verb: PIECES_VERB, sql: PIECES_SQL,
    args: [user, slot, opt('slot'), opt('rarity'), opt('after'), opt('limit'), opt('trait'), opt('min_rank')],
  });
}

/** MINE: the account's own listings, 30 days of its own history, today's caps (works with the switch off). */
export async function runMarketMine(o) {
  const { exec, user, slot } = o;
  return runRead({ exec, verb: MINE_VERB, sql: MINE_SQL, args: [user, slot] });
}

/** The array literal a TEXT bind carries for a `text[]` / `uuid[]` parameter (the values were shape-checked by request.js). */
const arrayLiteral = (a) => `{${a.join(',')}}`;

/**
 * WANT AN ITEM: how many, and the most the buyer pays for each. It fills at once from the cheapest listings of other
 * accounts that ask that or less (at their asks); the rest rests with its gold held. ⚠ THE ARGUMENT LIST IS THE SECURITY
 * BOUNDARY: which item, how many, the ceiling. No seller and no price a seller is paid is in it.
 */
export async function runMarketWantPlace(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(WANT_PLACE_VERB) && !intentId) return shape(WANT_PLACE_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.item) return shape(WANT_PLACE_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'item' });
  if (!m.qty) return shape(WANT_PLACE_VERB, INTENT_ERRORS.BAD_QTY);
  if (!m.max_each) return shape(WANT_PLACE_VERB, INTENT_ERRORS.BAD_PRICE);
  return runWrite({
    exec, user, slot, verb: WANT_PLACE_VERB, touchesBag: false, sql: WANT_PLACE_SQL, field: 'wanted',
    intentId, keyVerb: WANT_KEY_VERB, key: [m.item, m.qty, m.max_each],
    args: () => [user, slot, intentId, m.item, m.qty, m.max_each],
  });
}

/**
 * WANT A PIECE: its equip slot, a rarity ('rare' takes a Rare or a Very Rare), up to three Traits (any one of them) at a
 * least rank, and the most the buyer pays. The server bounds every field against its piece catalogue.
 */
export async function runMarketWantPiecePlace(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(WANT_PIECE_PLACE_VERB) && !intentId) return shape(WANT_PIECE_PLACE_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.slot) return shape(WANT_PIECE_PLACE_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'slot' });
  if (!m.rarity) return shape(WANT_PIECE_PLACE_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'rarity' });
  /* An ABSENT optional subfield is `undefined` (request.js); a present unreadable one is `null`. */
  if (m.traits === null) return shape(WANT_PIECE_PLACE_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'traits' });
  if (m.min_rank === null) return shape(WANT_PIECE_PLACE_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'min_rank' });
  if (!m.max) return shape(WANT_PIECE_PLACE_VERB, INTENT_ERRORS.BAD_PRICE);
  const traits = has(m, 'traits') && Array.isArray(m.traits) ? m.traits.slice().sort() : [];
  const rank = has(m, 'min_rank') && m.min_rank !== undefined ? m.min_rank : 1;
  return runWrite({
    exec, user, slot, verb: WANT_PIECE_PLACE_VERB, touchesBag: false, sql: WANT_PIECE_PLACE_SQL, field: 'wanted',
    intentId, keyVerb: WANT_KEY_VERB, key: ['piece', m.slot, m.rarity, rank, traits.length ? traits.join('+') : '-', m.max],
    args: () => [user, slot, intentId, m.slot, arrayLiteral(traits), rank, m.rarity, m.max],
  });
}

/** CANCEL AN ORDER: any hero of the account; its held gold comes back to the purse (the fee stays burned). */
export async function runMarketWantCancel(o) {
  const { exec, user, slot, intentId } = o;
  const m = o.market || null;
  if (requiresKey(WANT_CANCEL_VERB) && !intentId) return shape(WANT_CANCEL_VERB, INTENT_ERRORS.MISSING_INTENT_ID);
  if (!m || !m.wanted) return shape(WANT_CANCEL_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'wanted' });
  return runWrite({
    exec, user, slot, verb: WANT_CANCEL_VERB, touchesBag: false, sql: WANT_CANCEL_SQL, field: 'cancelled',
    intentId, key: [m.wanted],
    args: () => [user, slot, intentId, m.wanted],
  });
}

/** WANTS: other accounts' open orders for the named items (≤ 50), or for everything and every kind of Rare when none is named
    (3160-wanted-list.sql): the best price, the units, the count. Anonymous. */
export async function runMarketWants(o) {
  const { exec, user, slot } = o;
  const m = o.market || null;
  if (!m || m.items === null) return shape(WANTS_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'items' });
  return runRead({ exec, verb: WANTS_VERB, sql: WANTS_SQL, args: [user, slot, m.items ? arrayLiteral(m.items) : null] });
}

/** PIECE WANTS: which of the caller's OWN pieces (≤ 50) another account's piece order would take now, and its best max. */
export async function runMarketPieceWants(o) {
  const { exec, user, slot } = o;
  const m = o.market || null;
  if (!m || !Array.isArray(m.pieces)) return shape(PIECE_WANTS_VERB, INTENT_ERRORS.BAD_REQUEST, { field: 'pieces' });
  return runRead({ exec, verb: PIECE_WANTS_VERB, sql: PIECE_WANTS_SQL, args: [user, slot, arrayLiteral(m.pieces)] });
}
