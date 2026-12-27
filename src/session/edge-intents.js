// ════════════════════════════════════════════════════════════════════════
// src/session/edge-intents.js — WHAT THE CLIENT MAY ASK THE ENGINE TO DO WITH ITEMS.
//
// PURE. The engine (supabase/functions/hr-accrue) already runs four item
// intents, each validated field by field in its request.js and priced from
// its own catalogue under the character lock:
//   equip             { equip: { <equip slot>: <item id> | null } }   wear / take off
//   vendor_sell_many  { lines: [{ item, qty }] }                       sell stacks to the shop
//   shop_buy          { offer, qty, shown }                            buy a server-priced offer
//   eat               { item }                                         eat one food now
//   sheet             {}                                               compute the character sheet
//   unlock_buy        { offer, shown }                                 a house tier or room rung (the
//                                                                      server prices, gates and debits it)
//   set_activity      { activity: { kind: 'idle' } }                  stop a training session; the engine collects before it
//                                                                      switches. No town run is left to start: no gathering
//                                                                      node (09 4.17), no fuel run (2026-12-05)
//   arena_fight       { arena: { mode, party, foe } }                 a practice fight, played and judged by the server
//   talent_test       { draft: { weapon, build, hearth, favored } }   the same practice fights with a planned build and with the learned one
//   gm_stop           { gm: { target, slot, reason } }                the Game Master stops a hero (gm-intents.js)
//   market_*          { market: { ... } }                             the Weighhouse (market lane 2): list,
//                                                                      cancel, buy and three reads, each with
//                                                                      the subfields MARKET_FIELDS names
// EDGE_INTENTS lists them with the ONLY fields each may carry. Every field is a
// NAME or a COUNT; no field is a price, a total or a balance, so a body built
// here can never tell the server what something costs — with ONE named
// exception: market_list's `ask_each`, the seller's own price for their own
// goods, which the server bounds between the shop's bid and its ceiling (the
// buyer is charged the server's listing row, never a number from a body;
// market_buy's `max_each` can only refuse; `shown`, the gold shown, too). edgeBody refuses an unknown verb or
// field rather than drop it, so a typo is loud, never silent. The piece verbs (1271-market-pieces.sql) are the market's
// too: market_piece_list's `ask` is the same seller's price for their own piece (bounded by the server's band), market_piece_buy's
// `max` can only refuse (the buyer pays the locked listing's ask). A Wanted (a buy order: market_want_place, market_want_piece_place) is
// the buyer's own price for what they want, the mirror of the seller's ask: `max_each` / `max` is what the server holds from the buyer's
// purse and what a seller who fills it is paid, bounded by the server's band like an ask.
// tests/client-intent-surface.mjs pins this table and MARKET_FIELDS (IS-5): a
// new verb or field is a reviewed edit there as well as here.
// ════════════════════════════════════════════════════════════════════════

import { refusalOf } from './refusal.js';

export const EDGE_INTENTS = Object.freeze({
  equip: Object.freeze(['equip']),
  vendor_sell_many: Object.freeze(['lines']),
  shop_buy: Object.freeze(['offer', 'qty', 'shown']),
  eat: Object.freeze(['item']),
  /* The character sheet: the slot and nothing else (hr-accrue character-sheet.js). */
  sheet: Object.freeze([]),
  /* Town work: a run of fuel into the Great Hearth by its recipe id (windows/inventory/bury.js); idle stops it. */
  set_activity: Object.freeze(['activity']),
  /* A property tier or a room rung of the account's house, by offer id only (hr_unlock_buy prices it). */
  unlock_buy: Object.freeze(['offer', 'shown']),
  /* The Weighhouse (hr-accrue market.js, 2027-01-12-market-account.sql): one `market` object each; mine carries none. */
  market_list: Object.freeze(['market']),
  market_cancel: Object.freeze(['market']),
  market_buy: Object.freeze(['market']),
  market_browse: Object.freeze(['market']),
  market_item: Object.freeze(['market']),
  market_mine: Object.freeze([]),
  /* Single pieces (hr-accrue market.js, 1271-market-pieces.sql): a Rare, Very Rare or Signature listed, bought and browsed as itself. */
  market_piece_list: Object.freeze(['market']),
  market_piece_buy: Object.freeze(['market']),
  market_pieces: Object.freeze(['market']),
  /* Wanted (buy orders): a Wanted for a stack or a piece, its cancel, and the two demand reads (other accounts' orders only). */
  market_want_place: Object.freeze(['market']),
  market_want_piece_place: Object.freeze(['market']),
  market_want_cancel: Object.freeze(['market']),
  market_wants: Object.freeze(['market']),
  market_piece_wants: Object.freeze(['market']),
  /* The Game Master's stop (hr-accrue gm-stop.js): which hero, and why. The server refuses it to everyone without the server-written row. */
  gm_stop: Object.freeze(['gm']),
  /* "Wear upgrades" at the company's Start (hr-accrue company-wear.js): the heroes going out, by slot; the server picks every piece. */
  company_wear: Object.freeze(['slots']),
  /* An arena practice fight (hr-accrue arena.js): a mode, four hero slots each with a weapon type and a target, and an opponent's id. A read here: nothing of a hero moves. */
  arena_fight: Object.freeze(['arena']),
  /* A talent build tried before its points are spent (hr-accrue talent-test.js): the build's rows by id. A read: nothing of a hero moves. */
  talent_test: Object.freeze(['draft']),
});

/* The `market` object's subfields per verb (hr-accrue request.js readMarket); a browse's are all optional, and the Wanted read's (no item named: everything wanted). */
export const MARKET_FIELDS = Object.freeze({
  market_list: Object.freeze(['source', 'item', 'qty', 'ask_each']),
  market_cancel: Object.freeze(['listing']),
  market_buy: Object.freeze(['listing', 'qty', 'max_each', 'deliver']),
  market_browse: Object.freeze(['items', 'after', 'limit']),
  market_item: Object.freeze(['item']),
  market_piece_list: Object.freeze(['piece', 'ask']),
  market_piece_buy: Object.freeze(['listing', 'max']),
  market_pieces: Object.freeze(['slot', 'rarity', 'after', 'limit', 'trait', 'min_rank']),
  market_want_place: Object.freeze(['item', 'qty', 'max_each']),
  market_want_piece_place: Object.freeze(['slot', 'traits', 'min_rank', 'rarity', 'max']),
  market_want_cancel: Object.freeze(['wanted']),
  market_wants: Object.freeze(['items']),
  market_piece_wants: Object.freeze(['pieces']),
});
const MARKET_OPTIONAL = Object.freeze({ market_browse: true, market_pieces: true, market_wants: true });
/* The rarities a piece listing has (hr-accrue request.js PIECE_RARITIES, market_piece_listings.rarity's CHECK). */
export const PIECE_RARITIES = Object.freeze(['rare', 'very_rare', 'signature', 'mold', 'hearthforged']);

/* The engine's own bounds (request.js MAX_SELL_LINES, MAX_QTY, CATALOGUE_ID_RE, OFFER shape). */
export const EDGE_LIMITS = Object.freeze({ sellLines: 64, qty: 1000, marketQty: 100000000, marketPrice: 1000000000, marketItems: 50, shown: 1000000000000 });
const ID = /^[a-z0-9_]{1,64}$/;
const OFFER = /^[a-z0-9_]{1,40}(?:\.[a-z0-9_]{1,40}){1,3}$/;
const SLOT = /^[a-z0-9_]{1,32}$/;
const NODE = /^[a-z0-9_.]{1,40}$/;   // a Road, or its choice: 'vanguard.c1'
const qtyOk = (n) => Number.isInteger(n) && n >= 1 && n <= EDGE_LIMITS.qty;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/* the most Traits a piece Wanted names (any of them fills it) */
export const WANT_TRAITS = 3;
const whole = (n, max) => Number.isSafeInteger(n) && n >= 1 && n <= max;

/* Each market subfield's bound: the engine's own (request.js readMarket). */
const MARKET_SUB = Object.freeze({
  source: (v) => v === 'bag' || v === 'storage',
  deliver: (v) => v === 'storage' || v === 'bag',
  item: (v) => typeof v === 'string' && ID.test(v),
  after: (v) => typeof v === 'string' && ID.test(v),
  qty: (v) => whole(v, EDGE_LIMITS.marketQty),
  ask_each: (v) => whole(v, EDGE_LIMITS.marketPrice),
  max_each: (v) => whole(v, EDGE_LIMITS.marketPrice),
  limit: (v) => whole(v, EDGE_LIMITS.marketItems),
  listing: (v) => typeof v === 'string' && UUID.test(v),
  items: (v) => Array.isArray(v) && v.length <= EDGE_LIMITS.marketItems && v.every((x) => typeof x === 'string' && ID.test(x)),
  /* the piece verbs' (request.js readMarket): the piece's id, the seller's ask and the buyer's ceiling, the browse's slot and rarity */
  piece: (v) => typeof v === 'string' && UUID.test(v),
  ask: (v) => whole(v, EDGE_LIMITS.marketPrice),
  max: (v) => whole(v, EDGE_LIMITS.marketPrice),
  slot: (v) => typeof v === 'string' && SLOT.test(v),
  rarity: (v) => PIECE_RARITIES.includes(v),
  /* Wanted (buy orders): a piece Wanted's Traits (none to three, any of them) and its lowest rank, a Wanted's id, the pieces a demand read names */
  traits: (v) => Array.isArray(v) && v.length <= WANT_TRAITS && v.every((x) => typeof x === 'string' && ID.test(x)) && new Set(v).size === v.length,
  min_rank: (v) => Number.isInteger(v) && v >= 1 && v <= 5,
  trait: (v) => typeof v === 'string' && ID.test(v),
  wanted: (v) => typeof v === 'string' && UUID.test(v),
  pieces: (v) => Array.isArray(v) && v.length <= EDGE_LIMITS.marketItems && v.every((x) => typeof x === 'string' && UUID.test(x)),
});

const FIELD = Object.freeze({
  equip(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const keys = Object.keys(v);
    if (!keys.length || keys.length > 15) return null;
    const out = {};
    for (const k of keys) {
      if (!SLOT.test(k) || !(v[k] === null || ID.test(v[k]))) return null;
      out[k] = v[k];
    }
    return out;
  },
  lines(v) {
    if (!Array.isArray(v) || !v.length || v.length > EDGE_LIMITS.sellLines) return null;
    const seen = new Set();
    const out = [];
    for (const l of v) {
      if (!l || !ID.test(l.item) || !qtyOk(l.qty) || seen.has(l.item)) return null;
      seen.add(l.item);
      out.push({ item: l.item, qty: l.qty });
    }
    return out;
  },
  offer: (v) => (typeof v === 'string' && v.length <= 64 && OFFER.test(v) ? v : null),
  qty: (v) => (qtyOk(v) ? v : null),
  /* the gold shown: refused quote_changed unless it is the charge (request.js readShown) */
  shown: (v) => (Number.isSafeInteger(v) && v >= 0 && v <= EDGE_LIMITS.shown ? v : null),
  /* The verb's own subfields only (MARKET_FIELDS); a missing one is refused unless the verb's are optional. */
  market(v, verb) {
    const allowed = Object.prototype.hasOwnProperty.call(MARKET_FIELDS, verb) ? MARKET_FIELDS[verb] : null;
    if (!allowed || !v || typeof v !== 'object' || Array.isArray(v)) return null;
    if (Object.keys(v).some((k) => !allowed.includes(k))) return null;
    const out = {};
    for (const k of allowed) {
      if (v[k] === undefined) { if (MARKET_OPTIONAL[verb]) continue; return null; }
      if (!MARKET_SUB[k](v[k])) return null;
      out[k] = Array.isArray(v[k]) ? v[k].slice() : v[k];
    }
    return out;
  },
  item: (v) => (typeof v === 'string' && ID.test(v) ? v : null),
  /* 1 to 6 distinct hero slots (hr-accrue request.js readSlots): selectors of the account's own heroes, sorted. */
  slots(v) {
    if (!Array.isArray(v) || !v.length || v.length > 6 || !v.every((s) => Number.isInteger(s) && s >= 0 && s <= 5) || new Set(v).size !== v.length) return null;
    return v.slice().sort((a, b) => a - b);
  },
  /* { mode, party: { heroes: [{ slot, weapon, target, job } x 4], after }, foe }: names and slots; the server knows which are real (src/core/arena/party.js) */
  arena(v) {
    const p = v && v.party, word = (x) => typeof x === 'string' && SLOT.test(x);
    if (!p || !word(v.mode) || !word(p.after) || !Array.isArray(p.heroes) || p.heroes.length !== 4 || !(v.foe === null || word(v.foe) || UUID.test(v.foe))) return null;
    if (!p.heroes.every((h) => h && Number.isInteger(h.slot) && h.slot >= 0 && h.slot <= 5 && word(h.weapon) && word(h.target) && (h.job === undefined || word(h.job)))) return null;
    return { mode: v.mode, party: { heroes: p.heroes.map((h) => ({ slot: h.slot, weapon: h.weapon, target: h.target, ...(h.job ? { job: h.job } : {}) })), after: p.after }, foe: v.foe };
  },
  /* { weapon, build: { steps, picks, both, bonus }, hearth, favored }: rows and counts by id; the server judges it against the hero's own Level */
  draft(v) {
    const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), word = (x) => typeof x === 'string' && SLOT.test(x), node = (x) => typeof x === 'string' && NODE.test(x), rank = (n) => Number.isInteger(n) && n >= 0 && n <= 4000;
    const rows = (o, ok) => (obj(o) && Object.keys(o).length <= 12 && Object.entries(o).every(([k, x]) => node(k) && ok(x)) ? { ...o } : null), b = v && v.build;
    if (!obj(v) || !word(v.weapon) || !obj(b) || !(v.favored === null || word(v.favored)) || !Array.isArray(b.both) || b.both.length > 12 || !b.both.every(node)) return null;
    const build = { steps: rows(b.steps, rank), picks: rows(b.picks, word), both: b.both.slice(), bonus: rows(b.bonus, rank) }, hearth = rows(v.hearth, rank);
    return build.steps && build.picks && build.bonus && hearth ? { weapon: v.weapon, build, hearth, favored: v.favored } : null;
  },
  gm(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v) || typeof v.target !== 'string' || !UUID.test(v.target)
        || !Number.isInteger(v.slot) || typeof v.reason !== 'string') return null;
    return { target: v.target, slot: v.slot, reason: v.reason.slice(0, 200) };
  },
  /* The one declaration the client makes is stop. Never `gather` (no node is town work), never `combat` (a hunt is hr_hunt_enter's),
     never `training`, and never `artisan`: the Great Hearth's fuel runs, the last artisan rows, retired with the old Inner Flame skill
     (lane/cloud-retire-flame-skill, 2026-12-05). */
  activity(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    return v.kind === 'idle' && (v.id === undefined || v.id === null) ? { kind: 'idle' } : null;
  },
});

/**
 * The engine request for one item intent, or null when the verb or a field is
 * not on EDGE_INTENTS or a value is out of the engine's bounds.
 * @param {number} slot
 * @param {string} verb
 * @param {object} fields
 * @param {string} intentId  the idempotency key (a uuid)
 */
export function edgeBody(slot, verb, fields, intentId) {
  const allowed = Object.prototype.hasOwnProperty.call(EDGE_INTENTS, verb) ? EDGE_INTENTS[verb] : null;
  if (!allowed || !fields || typeof fields !== 'object') return null;
  const body = { slot, verb, intentId };
  for (const k of Object.keys(fields)) if (!allowed.includes(k)) return null;
  for (const k of allowed) {
    const v = FIELD[k](fields[k], verb);
    if (v === null) return null;
    body[k] = v;
  }
  return body;
}

/* A Wanted's answer beside the envelope (market_want_*: `wanted`, `bought_now` for what filled as it was placed, `cancelled`) and a listing that filled Wanted orders on arrival
   (market_list / market_piece_list `sold_now`), on the answer or its receipt (a replay's `decided`); null when it carries none. */
const MARKET_SAID = Object.freeze([['wanted', 'wanted'], ['bought_now', 'boughtNow'], ['cancelled', 'canceled'], ['sold_now', 'soldNow']]);
function marketSaid(body, receipt) {
  let out = null;
  for (const [k, as] of MARKET_SAID) {
    const v = body && body[k] && typeof body[k] === 'object' ? body[k] : receipt && receipt[k] && typeof receipt[k] === 'object' ? receipt[k] : null;
    if (v) (out = out || {})[as] = v;
  }
  return out;
}

/**
 * An intent's answer with `paid`: the gold THIS intent moved, the server's receipt (spend.js; a replay's `decided`: what its key moved). The
 * purse moves with every hero's hunt and any window settled first, so its difference is not what the shop paid
 * (blind playtest 2026-10-31: "Sell for 10,000", "The shop paid 10,012").
 * @param ask   (send) => the session's tracked answer
 * @param send  () => the engine's raw answer
 */
export async function withReceipt(ask, send) {
  let paid = null;
  let receipt = null;
  let replayed = false;
  let said = null;
  let stored = null;
  const r = await ask(async () => {
    const ans = await send();
    replayed = !!(ans && ans.body && ans.body.replayed === true);
    receipt = ans && ans.body && (replayed ? ans.body.decided : ans.body.receipt);
    if (!receipt || typeof receipt !== 'object') receipt = null;
    if (receipt && Number.isSafeInteger(receipt.gold)) paid = receipt.gold;
    said = marketSaid(ans && ans.body, receipt);
    /* what the bag had no space for: { item: qty } (2346-shop-to-storage.sql; a replay leaves it out) */
    stored = ans && ans.body && ans.body.stored && typeof ans.body.stored === 'object' ? ans.body.stored : null;
    return ans;
  });
  if (!r || !r.ok) return r;
  /* `receipt`: the market's own object (listed, bought, cancelled); the envelope says the balance either way. */
  return Object.assign({}, r, paid !== null ? { paid } : null, receipt ? { receipt } : null, replayed ? { replayed } : null, stored ? { stored } : null, said);
}

/**
 * A READ through the engine (the market's browse / item / mine): the server's answer as it stands, or its refusal.
 * Nothing is applied: a read carries no envelope and changes nothing on screen by itself.
 * @param {{ ok:boolean, body:any, error?:string }} ans
 */
export function edgeRead(ans) {
  return ans && ans.ok && ans.body && ans.body.ok === true ? { ok: true, body: ans.body } : refusalOf(ans || {});
}
