#!/usr/bin/env node
// tests/market-wanted-db.mjs — WANTED ORDERS: THE BUY SIDE OF THE WEIGHHOUSE, ON THE SERVER'S WORD (1457-market-wanted.sql,
// lane/market-wanted-server, backend-architect, 2026-12-20; Market release 1; CLAUDE.md §1, §6).
//
//   node tests/market-wanted-db.mjs            the guard
//   node tests/market-wanted-db.mjs --mutate   the proof: each planted SQL defect turns its leg red (--mutant=<part of a name> for one)
//
// THE MEASURE: the replayed chain (PGlite). Every market verb goes in as `hr_engine`, the role the edge's market.js runs it as (no table
// privilege), so the grants are exercised, not assumed; Dispatch goes in as the CLIENT (`authenticated`, the JWT subject). Four accounts:
// S sells (heroes 0, 1), B and D buy, C is under the market's Level. Every expectation is read off the server's own catalogue and config,
// never typed. PGlite is one backend: the races (a buy beside an arriving order, two sellers into one order, a busy Storage, a fill beside
// a cancel) are tests/market-race.mjs W1-W4 on PostgreSQL 17.
//   MW-1  THE ORDER'S REFUSALS, each moving nothing: under the floor, over the ceiling, too large, not tradeable, a zero count, the market
//         off, an account under the Level, a purse that cannot hold it; the open-order cap and the day's posting cap (shared with
//         listings); no client role reaches a verb or a helper, and the engine reaches no table.
//   MW-2  AN ORDER RESTS: held = qty x max leaves the purse with the fee (burned), one market_want row; a replay moves nothing, the same
//         key for another order is intent_mismatch; mine lists it with the cap.
//   MW-3  A LISTING ARRIVES: it sells at once into the resting orders, the highest max first, at each ORDER's max; only the rest lists
//         (and pays a fee); the sellers' own orders and a reserved listing never fill; an order above the ask is not met.
//   MW-4  AN ORDER ARRIVES: it takes the cheapest listings of OTHER accounts at THEIR asks (never its max), never a reserved or its own;
//         nothing rests, so no fee; a listing above its max is left and the order rests.
//   MW-5  DISPATCH: a Sell stack meets the orders ABOVE the shop's bid first (to_players), the shop takes the rest; an order AT the bid
//         is left; the units leave the bag once.
//   MW-6  CANCEL: another account's is not_yours; the owner's brings held back (the fee kept), once; a replay moves nothing; then gone.
//   MW-7  EXPIRY: an expired order fills nothing and leaves the bids read; the sweep brings held back, journalled.
//   MW-8  THE DAY'S CAPS at a fill: a resting order whose buyer's day is spent is passed over; an arriving order passes over a listing
//         whose seller's day is spent.
//   MW-9  PIECES: a piece order rests; the seller's read sees it on its piece; a piece list sells into it at the order's max; an
//         arriving piece order buys a listed piece at the listing's ask.
//   MW-10 THE READS: the bids read and the item page show other accounts' orders, anonymous, never the caller's own.
//         With no item named (3131-wanted-list.sql) the bids read is everything other accounts want, the Rares by kind, dearest first; with one, no Rares.
//   MW-11 THE BOOKS: every open order holds exactly qty_left x max_each, and the gold of the run is conserved (purses + held + fees +
//         cuts + the shop's pay); an account's 30-day sums (1550) agree with its purse, and what it received with its sale receipts.
//   MW-12 EVERY SALE TELLS ITS SELLER ONCE (1803-market-sale-push.sql): over the whole run, and a plain purchase of a stack and of a Rare, one
//         private message a sale on the seller's own inbox, its row held in the seller's History, its gold the purse that sale's ledger row
//         names, its version rising, and a Wanted's sale saying whose press it was; no message names the buyer or the seller's account; a send that fails leaves the sale standing.
//   MW-13 WHAT HAPPENED WITHOUT A PRESS IS TOLD TOO (1804-market-word-push.sql): over the whole run, and a listing and a Rare whose time ran out, and a declined offer:
//         one private message for each resting order met (as many as orders released their escrow) and each thing an expiry or a declined offer brought back, none for
//         what an arriving order took itself; its row held in the owner's History, its gold the purse that ledger row names; no account in it.
//
// mutant-anchors: supabase/migrations/3131-wanted-list.sql supabase/migrations/1457-market-wanted.sql supabase/migrations/1803-market-sale-push.sql supabase/migrations/1804-market-word-push.sql
// ci-step: db-replay-14 | Market Wanted orders - an order rests, fills both ways, Dispatch sells into it, cancel and expiry refund (1457)
// ci-run: node tests/market-wanted-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-wanted-db.mjs --mutate
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';

export const UID = Object.freeze({
  S: '0000000a-0000-4000-a000-000000001390',
  B: '0000000b-0000-4000-a000-000000001390',
  C: '0000000c-0000-4000-a000-000000001390',
  D: '0000000d-0000-4000-a000-000000001390',
});
const { S, B, C, D } = UID;
export const ACCOUNTS = Object.values(UID);
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
/* an answer as a leg names it: the verdict and the market's own fields, never the envelope */
const ANSWER = ['ok', 'error', 'replayed', 'wanted', 'bought_now', 'sold_now', 'listed', 'cancelled', 'to_players', 'sold', 'wants', 'bids', 'limit', 'detail'];
const short = (v) => JSON.stringify(v && typeof v === 'object' ? Object.fromEntries(ANSWER.filter((k) => k in v).map((k) => [k, v[k]])) : v).slice(0, 240);

/* AS THE EDGE: the engine role, its verified subject passed as p_user */
async function engine(db, sql, params) {
  await db.exec('set role hr_engine');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); }
}
/* AS THE CLIENT: the JWT subject and the `authenticated` role, as PostgREST runs it */
async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const want = (db, u, item, qty, max, key = idem()) => engine(db,
  'select public.hr_market_want_place($1::uuid, 0, $2::uuid, $3, $4::bigint, $5::bigint)', [u, key, item, String(qty), String(max)]);
const wantPiece = (db, u, traits, rarity, max, key = idem()) => engine(db,
  "select public.hr_market_want_piece_place($1::uuid, 0, $2::uuid, 'body', $3::text[], 1, $4, $5::bigint)", [u, key, traits, rarity, String(max)]);
const cancelW = (db, u, wid, key = idem()) => engine(db, 'select public.hr_market_want_cancel($1::uuid, 0, $2::uuid, $3::uuid)', [u, key, wid]);
const list = (db, u, item, qty, ask, key = idem()) => engine(db,
  "select public.hr_market_list($1::uuid, 0, null, $2::uuid, 'storage', $3, $4::bigint, $5::bigint)", [u, key, item, String(qty), String(ask)]);
const cancelL = (db, u, listing) => engine(db, 'select public.hr_market_cancel($1::uuid, 0, $2::uuid, $3::uuid)', [u, idem(), listing]);
/* a reserved listing (an offer to one account) through the one body the offer verb runs (owner-only) */
const reserve = (db, u, item, qty, ask, to) => one(db,
  "select public.hr_market_place($1::uuid, 0, null, $2::uuid, 'storage', $3, $4::bigint, $5::bigint, $6::uuid)", [u, idem(), item, String(qty), String(ask), to]);
const wants = (db, u, items) => engine(db, 'select public.hr_market_wants($1::uuid, 0, $2::text[])', [u, items]);
const pieceWants = (db, u, ids) => engine(db, 'select public.hr_market_piece_wants($1::uuid, 0, $2::uuid[])', [u, ids]);
const mine = (db, u) => engine(db, 'select public.hr_market_mine($1::uuid, 0)', [u]);
const itemPage = (db, u, item) => engine(db, 'select public.hr_market_item($1::uuid, 0, $2)', [u, item]);
const pieceList = (db, u, piece, ask) => engine(db, 'select public.hr_market_piece_list($1::uuid, 0, $2::uuid, $3::uuid, $4::bigint)', [u, idem(), piece, String(ask)]);
const purse = async (db, u) => Number(await one(db, 'select public.hr_purse_of($1::uuid)', [u]));
const bank = async (db, u, item) => Number(await one(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [u, item]));
const bag = async (db, u, item) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)', [u, item]));
const order = (db, id) => one(db, 'select jsonb_build_object(\'left\', qty_left, \'held\', held, \'max\', max_each) from public.market_wanted where id = $1', [id]);
const ledgerN = (db, u, intent, gold) => one(db,
  "select count(*)::int from public.player_ledger where user_id = $1 and kind = 'trade' and intent = $2 and ($3::bigint is null or gold = $3::bigint)", [u, intent, gold == null ? null : String(gold)]);
const fresh = (db) => db.query('delete from public.hr_rate_counters');
const ok = (r) => !!r && r.ok === true;
/* every number and row a press could move, for "moved nothing" */
const snapshot = (db, items) => one(db, `select jsonb_build_object(
    'purses', (select jsonb_object_agg(u::text, public.hr_purse_of(u)) from unnest($1::uuid[]) u),
    'orders', (select jsonb_agg(jsonb_build_array(id, qty_left, held) order by id) from public.market_wanted),
    'listings', (select jsonb_agg(jsonb_build_array(id, qty) order by id) from public.market_listings),
    'bank', (select jsonb_agg(jsonb_build_array(user_id, item_id, qty) order by user_id, item_id) from public.account_bank
              where user_id = any($1::uuid[]) and item_id = any($2::text[])),
    'sales', (select count(*) from public.market_sales),
    'ledger', (select count(*) from public.player_ledger where user_id = any($1::uuid[]) and kind = 'trade'))`, [ACCOUNTS, items]);

export async function fixture(db) {
  await db.query('insert into auth.users (id) select unnest($1::uuid[]) on conflict (id) do nothing', [ACCOUNTS]);
  for (const [u, heroes] of [[S, 2], [B, 2], [C, 1], [D, 1]]) {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
    for (let s = 0; s < heroes; s++) {
      const r = await one(db, 'select public.hr_create_character($1)', [s]);
      if (!r || (r.ok !== true && r.created !== true)) throw new Error('HARNESS: hr_create_character(' + s + ') for ' + u + ' refused ' + short(r));
    }
    await db.query('select public.hr_purse_move($1::uuid, 1000000, 0)', [u]);
  }
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  /* the market's Level for S, B and D (hr_market_eligible); C stays a new account */
  await db.query('update public.player_state set level_xp = 100000000 where user_id = any($1::uuid[])', [[S, B, D]]);
  await db.query('update public.hr_market_config set enabled = true');
  await db.query("update public.hr_flags set enabled = true where key = 'trait_pieces'");
  /* two plain listable goods (no town good, sellable to the shop), each with room for a few prices inside its band */
  const pick = async (not) => (await db.query(`select m.item_id, m.floor_each::text f, m.ceiling_each::text c from public.hr_market_items m
      where m.listable and m.floor_each between 2 and 1000 and m.ceiling_each >= m.floor_each + 100 and m.item_id <> $1
        and not exists (select 1 from public.hr_trade_recipes t where t.face = m.item_id) and public.hr_loot_plan_refusal(m.item_id, 'sell') is null
      order by m.item_id limit 1`, [not])).rows[0];
  const x = await pick(''); const y = x && await pick(x.item_id);
  if (!x || !y) throw new Error('HARNESS: no two plain listable goods');
  const X = { id: x.item_id, f: Number(x.f), c: Number(x.c) }; const Y = { id: y.item_id, f: Number(y.f), c: Number(y.c) };
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 50), ($1, $3, 50), ($4, $2, 10)', [S, X.id, Y.id, B]);
  await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 5)', [D, X.id]);
  const cfg = await one(db, 'select to_jsonb(c) from public.hr_market_config c');
  /* the live transport's shape (absent from the replay): every message kept, in the order sent (MW-12) */
  await db.exec(`create schema if not exists realtime;
    create table if not exists realtime.messages (n bigserial primary key, topic text not null, event text, payload jsonb, private boolean);
    create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
      'insert into realtime.messages (topic, event, payload, private) values ($3, $2, $1, $4)';`);
  return { X, Y, cfg };
}
const cutOf = (cfg, gross) => Math.ceil(gross * Number(cfg.house_tax_bp) / 10000);
const feeOf = (cfg, held) => Math.max(Number(cfg.list_fee_min), Math.ceil(held * Number(cfg.list_fee_bp) / 10000));

/* ONE CASE: every leg, problems collected (a mutant is judged by the leg it reddens) */
async function tradeCase(boot) {
  const problems = [];
  const { db } = await boot();
  try { return await legs(db, problems); } catch (e) {
    if (/HARNESS/.test(String(e && e.message))) throw e;
    problems.push('THREW ' + String(e && e.message).slice(0, 200));
    return problems;
  }
}

async function legs(db, problems) {
  const bad = (m) => problems.push(m);
  const { X, Y, cfg } = await fixture(db);
  const ITEMS = [X.id, Y.id];
  const m1 = X.f + 5; const m2 = X.f + 3; const a1 = X.f + 6; const a2 = X.f + 7; const ym = Y.f + 4;
  const net = (g) => g - cutOf(cfg, g);
  /* the run's gold: every purse, what open orders hold, and what the run burned or paid in from outside */
  const goldIn = async () => {
    const r = (await db.query(`select
        (select coalesce(sum(public.hr_purse_of(u)), 0) from unnest($1::uuid[]) u)::text p,
        (select coalesce(sum(held), 0) from public.market_wanted)::text h,
        (select coalesce(sum(-gold), 0) from public.player_ledger where kind = 'trade' and (intent like 'market\\_list:%'))::text lf,
        (select coalesce(sum((meta->>'fee')::bigint), 0) from public.player_ledger where kind = 'trade' and intent like 'market\\_want:%')::text wf,
        (select coalesce(sum(tax), 0) from public.market_sales)::text t1,
        (select coalesce(sum(tax), 0) from public.market_piece_sales)::text t2`, [ACCOUNTS])).rows[0];
    return Number(r.p) + Number(r.h) + Number(r.lf) + Number(r.wf) + Number(r.t1) + Number(r.t2);
  };
  const g0 = await goldIn();
  const purses0 = {};
  for (const u of ACCOUNTS) purses0[u] = await purse(db, u);
  let shopPaid = 0;

  /* MW-1 THE ORDER'S REFUSALS */
  await fresh(db);
  let before = await snapshot(db, ITEMS);
  const want1 = (label, got, code, extra) => {
    if (!got || got.ok !== false || got.error !== code || (extra && !extra(got))) bad(`MW-1 ${label}: want ${code}, got ${short(got)}`);
  };
  want1('under the floor', await want(db, B, X.id, 10, X.f - 1), 'price_below_shop', (r) => Number(r.detail && r.detail.floor) === X.f);
  want1('over the ceiling', await want(db, B, X.id, 10, X.c + 1), 'price_above_cap', (r) => Number(r.detail && r.detail.ceiling) === X.c);
  want1('too large', await want(db, B, X.id, Number(cfg.max_qty), X.c), 'order_too_large');
  want1('not tradeable', await want(db, B, 'no_such_item_here', 1, 10), 'not_tradeable');
  want1('a zero count', await want(db, B, X.id, 0, m1), 'bad_qty');
  await db.query('update public.hr_market_config set enabled = false');
  want1('the market closed', await want(db, B, X.id, 1, m1), 'market_closed');
  await db.query('update public.hr_market_config set enabled = true');
  want1('an account under the market\'s Level', await want(db, C, X.id, 1, m1), 'market_locked');
  const dGold = await purse(db, D);
  await db.query('select public.hr_purse_move($1::uuid, $2::bigint, 0)', [D, String(-dGold)]);
  want1('a purse that cannot hold it', await want(db, D, X.id, 1, m1), 'insufficient_gold');
  await db.query('select public.hr_purse_move($1::uuid, $2::bigint, 0)', [D, String(dGold)]);
  if (JSON.stringify(before) !== JSON.stringify(await snapshot(db, ITEMS))) bad('MW-1 a refused order moved something');
  for (const role of ['authenticated', 'anon']) {
    for (const sig of ['hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)', 'hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
      'hr_market_want_cancel(uuid,integer,uuid,uuid)', 'hr_market_wants(uuid,integer,text[])', 'hr_market_piece_wants(uuid,integer,uuid[])',
      'hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)', 'hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)',
      'hr_market_piece_fill(uuid,integer,uuid,integer,uuid,bigint,uuid,uuid,text)']) {
      if (await one(db, 'select has_function_privilege($1, $2, \'execute\')', [role, 'public.' + sig])) bad(`MW-1 the client role ${role} can execute ${sig}`);
    }
  }
  for (const sig of ['hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)', 'hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)']) {
    if (await one(db, 'select has_function_privilege(\'hr_engine\', $1, \'execute\')', ['public.' + sig])) bad(`MW-1 the engine can execute the helper ${sig}`);
  }
  if (await one(db, "select has_table_privilege('hr_engine', 'public.market_wanted', 'select, insert, update, delete')")) bad('MW-1 the engine reaches market_wanted directly');
  if (await one(db, "select has_table_privilege('authenticated', 'public.market_wanted', 'select')")) bad('MW-1 a client reads market_wanted');
  /* the open-order cap, then the day's posting cap (listings and orders, one count) */
  await fresh(db);
  await db.query('update public.hr_market_config set max_wanted = 1');
  const capped = await want(db, B, X.id, 1, m1);
  if (!ok(capped)) bad('MW-1 the first order under a cap of one refused ' + short(capped));
  want1('too_many_wanted', await want(db, B, X.id, 1, m1), 'too_many_wanted', (r) => Number(r.limit) === 1);   // a protected-block refusal spreads its detail (hr_reject)
  await db.query('update public.hr_market_config set max_wanted = $1', [cfg.max_wanted]);
  if (ok(capped)) await cancelW(db, B, capped.wanted.id);
  const posted = Number(await one(db, `select count(*) from public.player_ledger where user_id = $1 and gold <> 0 and kind = 'trade'
      and at >= public.hr_utc_day_start(now()) and (intent like 'market\\_list:%' or intent like 'market\\_want:%')`, [B]));
  if (posted !== 1) bad(`MW-1 the order is not counted with the day's postings (${posted})`);
  await db.query('update public.hr_market_config set max_lists_per_day = $1', [posted]);
  want1('the day\'s postings', await want(db, B, X.id, 1, m1), 'list_daily_cap');
  await db.query('update public.hr_market_config set max_lists_per_day = $1', [cfg.max_lists_per_day]);

  /* MW-2 AN ORDER RESTS */
  await fresh(db);
  const b2 = await purse(db, B);
  const key2 = idem();
  const r2 = await want(db, B, X.id, 4, m1, key2);
  const wB = ok(r2) && r2.wanted ? r2.wanted.id : null;
  if (!wB || r2.wanted.qty_left !== 4 || Number(r2.wanted.held) !== 4 * m1 || Number(r2.wanted.fee) !== feeOf(cfg, 4 * m1) || r2.bought_now) {
    bad('MW-2 the order did not rest whole: ' + short(r2)); return problems;
  }
  if (await purse(db, B) !== b2 - 4 * m1 - feeOf(cfg, 4 * m1)) bad(`MW-2 the order took ${b2 - await purse(db, B)}, want held + fee ${4 * m1 + feeOf(cfg, 4 * m1)}`);
  if (await ledgerN(db, B, `market_want:${X.id}:4:${m1}`, -(4 * m1 + feeOf(cfg, 4 * m1))) !== 1) bad('MW-2 the journal holds no market_want row for the order');
  before = await snapshot(db, ITEMS);
  const again2 = await want(db, B, X.id, 4, m1, key2);
  if (!again2 || again2.replayed !== true || JSON.stringify(before) !== JSON.stringify(await snapshot(db, ITEMS))) bad('MW-2 a replayed order moved something: ' + short(again2));
  const other2 = await want(db, B, X.id, 3, m1, key2);
  if (!other2 || other2.error !== 'intent_mismatch') bad('MW-2 the same key for another order answered ' + short(other2));
  const mine2 = await mine(db, B);
  const row2 = ok(mine2) && Array.isArray(mine2.wanted) ? mine2.wanted.find((w) => w.id === wB) : null;
  if (!row2 || Number(row2.qty_left) !== 4 || Number(mine2.max_wanted) !== Number(cfg.max_wanted)) bad('MW-2 mine does not show the order: ' + short(mine2 && { wanted: mine2.wanted, max_wanted: mine2.max_wanted }));

  /* MW-3 A LISTING ARRIVES */
  await fresh(db);
  const r3d = await want(db, D, X.id, 2, m2);
  const wD = ok(r3d) ? r3d.wanted.id : null;
  if (!wD) { bad('MW-3 D\'s order refused ' + short(r3d)); return problems; }
  const p3 = { S: await purse(db, S), B: await purse(db, B), D: await purse(db, D) };
  const k3 = { S: await bank(db, S, X.id), B: await bank(db, B, X.id), D: await bank(db, D, X.id) };
  const r3 = await list(db, S, X.id, 5, X.f);
  const gross3 = 4 * m1 + m2; const cut3 = cutOf(cfg, 4 * m1) + cutOf(cfg, m2);
  if (!ok(r3) || !r3.sold_now || Number(r3.sold_now.qty) !== 5 || Number(r3.sold_now.gross) !== gross3 || Number(r3.sold_now.cut) !== cut3
      || !r3.listed || r3.listed.listing_id !== null || Number(r3.listed.fee) !== 0) bad('MW-3 the list did not sell whole into the two orders: ' + short(r3));
  if (await purse(db, S) !== p3.S + gross3 - cut3) bad(`MW-3 the seller was paid ${await purse(db, S) - p3.S}, want ${gross3 - cut3} (each order's max, less the cut)`);
  if (await purse(db, B) !== p3.B || await purse(db, D) !== p3.D) bad('MW-3 the buyers\' purses moved at a resting fill (their gold was held when they ordered)');
  if (await bank(db, B, X.id) !== k3.B + 4 || await bank(db, D, X.id) !== k3.D + 1 || await bank(db, S, X.id) !== k3.S - 5) bad('MW-3 the units did not go the highest order first (B 4 at m1, then D 1 at m2)');
  if (await order(db, wB) !== null) bad('MW-3 the filled order still rests');
  const oD = await order(db, wD);
  if (!oD || oD.left !== 1 || Number(oD.held) !== m2) bad('MW-3 the part-filled order reads ' + JSON.stringify(oD));
  if (await ledgerN(db, B, `market_want_fill:${wB}:4`, 4 * m1) !== 1 || await ledgerN(db, B, `market_buy:want:${wB}:4`, -4 * m1) !== 1) bad('MW-3 the buyer\'s two journal rows are missing');
  const sales3 = Number(await one(db, 'select count(*) from public.market_sales where wanted_id = any($1::uuid[]) and listing_id is not null and seller_user_id = $2', [[wB, wD], S]));
  if (sales3 !== 2) bad(`MW-3 ${sales3} receipts name the orders, want 2`);
  /* an ask above the order is not met */
  const r3a = await list(db, S, X.id, 1, m2 + 1);
  if (!ok(r3a) || r3a.sold_now || !r3a.listed.listing_id) bad('MW-3 a listing above the order\'s max sold into it: ' + short(r3a));
  else await cancelL(db, S, r3a.listed.listing_id);
  /* a seller's own order never fills: B orders 2 at m1 and lists 2 at the floor: D's last unit sells, B's own order waits */
  const r3b = await want(db, B, X.id, 2, m1);
  const wB2 = ok(r3b) ? r3b.wanted.id : null;
  const r3c = await list(db, B, X.id, 2, X.f);
  const o3 = wB2 && await order(db, wB2);
  if (!wB2 || !ok(r3c) || !r3c.sold_now || Number(r3c.sold_now.qty) !== 1 || !o3 || o3.left !== 2 || await order(db, wD) !== null) {
    bad('MW-3 a seller\'s own order filled (or the other did not): ' + short(r3c) + ' ' + JSON.stringify(o3));
  }
  if (ok(r3c) && r3c.listed.listing_id) await cancelL(db, B, r3c.listed.listing_id);
  /* a reserved listing (an offer to one account) never fills an order */
  const r3r = await reserve(db, S, X.id, 2, X.f, D);
  const o3r = wB2 && await order(db, wB2);
  if (!ok(r3r) || r3r.sold_now || !o3r || o3r.left !== 2) bad('MW-3 a reserved listing filled a resting order: ' + short(r3r));
  if (ok(r3r) && r3r.listed.listing_id) await cancelL(db, S, r3r.listed.listing_id);

  /* MW-4 AN ORDER ARRIVES: S's 3 at a1 (and a reserved 1 at a1 before it), D's 1 at a1, B's own 1 at a1, S's 2 at a2 */
  await fresh(db);
  const r4r = await reserve(db, S, X.id, 1, a1, C);
  const L4 = {};
  for (const [k, u, q, ask] of [['s1', S, 3, a1], ['d1', D, 1, a1], ['b1', B, 1, a1], ['s2', S, 2, a2]]) {
    const r = await list(db, u, X.id, q, ask);
    if (!ok(r) || !r.listed.listing_id || r.sold_now) { bad(`MW-4 the ${k} listing refused or sold ${short(r)}`); return problems; }
    L4[k] = r.listed.listing_id;
  }
  const p4 = { S: await purse(db, S), B: await purse(db, B), D: await purse(db, D) };
  const kB4 = await bank(db, B, X.id);
  const r4 = await want(db, B, X.id, 5, a2);
  const gross4 = 4 * a1 + a2;
  if (!ok(r4) || r4.wanted.id !== null || Number(r4.wanted.fee) !== 0 || !r4.bought_now || Number(r4.bought_now.qty) !== 5
      || Number(r4.bought_now.gross) !== gross4 || Number(r4.bought_now.fills) !== 3) bad('MW-4 the order did not take the book at its asks: ' + short(r4));
  if (await purse(db, B) !== p4.B - gross4) bad(`MW-4 the buyer paid ${p4.B - await purse(db, B)}, want ${gross4} (the listings' asks, never its max)`);
  if (await purse(db, S) !== p4.S + net(3 * a1) + net(a2) || await purse(db, D) !== p4.D + net(a1)) bad('MW-4 the sellers were not paid their asks less the cut');
  if (await bank(db, B, X.id) !== kB4 + 5) bad('MW-4 the units did not reach the buyer\'s Storage');
  const left4 = async (id) => Number(await one(db, 'select coalesce((select qty from public.market_listings where id = $1), 0)', [id]));
  if (await left4(L4.s1) !== 0 || await left4(L4.d1) !== 0 || await left4(L4.s2) !== 1 || await left4(L4.b1) !== 1
      || !ok(r4r) || await left4(r4r.listed.listing_id) !== 1) bad('MW-4 the book after the order is not: S a1 gone, D a1 gone, S a2 one left, B\'s own and the reserved untouched');
  if (Number(await one(db, "select count(*) from public.player_ledger where user_id = $1 and intent like 'market\\_buy:want:%' and meta->>'listing' = any($2::text[])",
    [B, [L4.s1, L4.d1, L4.s2]])) !== 3) bad('MW-4 the buyer\'s journal does not hold one market_buy:want row a listing');
  /* a listing above its max is left: the rest rests */
  const r4b = await want(db, B, X.id, 1, a1);
  if (!ok(r4b) || !r4b.wanted.id || r4b.bought_now) bad('MW-4 an order under every open ask did not rest: ' + short(r4b));
  if (ok(r4b) && r4b.wanted.id) await cancelW(db, B, r4b.wanted.id);
  for (const [u, id] of [[S, L4.s2], [B, L4.b1], [S, ok(r4r) ? r4r.listed.listing_id : null]]) if (id) await cancelL(db, u, id);

  /* MW-5 DISPATCH: B's 3 at ym (above the bid) takes first, D's 2 at the bid is left, the shop takes the rest */
  await fresh(db);
  const r5b = await want(db, B, Y.id, 3, ym);
  const r5d = await want(db, D, Y.id, 2, Y.f);
  const wY = ok(r5b) ? r5b.wanted.id : null; const wYD = ok(r5d) ? r5d.wanted.id : null;
  if (!wY || !wYD) { bad('MW-5 the orders refused ' + short(r5b) + ' ' + short(r5d)); return problems; }
  await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 5) on conflict (user_id, slot, item_id) do update set qty = 5', [S, Y.id]);
  const plan = await asClient(db, S, "select public.hr_loot_rule_set(0, $1, 'sell', $2::uuid)", [Y.id, idem()]);
  if (!ok(plan)) { bad('MW-5 HARNESS the sell plan was refused ' + short(plan)); return problems; }
  const s5 = await purse(db, S); const kB5 = await bank(db, B, Y.id);
  const r5 = await asClient(db, S, 'select public.hr_loot_dispatch(0, $1::uuid)', [idem()]);
  const to = r5 && r5.to_players && r5.to_players[Y.id];
  if (!ok(r5) || !to || Number(to.qty) !== 3 || Number(to.gold) !== net(3 * ym) || !r5.sold || Number(r5.sold.units) !== 2 || Number(r5.sold.gold) !== 2 * Y.f) {
    bad('MW-5 Dispatch did not sell to the order above the bid first, then the shop: ' + short(r5 && { to_players: r5.to_players, sold: r5.sold, error: r5.error }));
  }
  shopPaid += ok(r5) && r5.sold ? Number(r5.sold.gold) : 0;
  if (await purse(db, S) !== s5 + net(3 * ym) + 2 * Y.f) bad(`MW-5 the seller's purse moved ${await purse(db, S) - s5}, want ${net(3 * ym) + 2 * Y.f}`);
  if (await bag(db, S, Y.id) !== 0) bad(`MW-5 ${await bag(db, S, Y.id)} sold units are still in the bag`);
  if (await bank(db, B, Y.id) !== kB5 + 3 || await order(db, wY) !== null) bad('MW-5 the order above the bid was not filled into Storage');
  const oYD = await order(db, wYD);
  if (!oYD || oYD.left !== 2) bad('MW-5 the order AT the shop\'s bid was filled: ' + JSON.stringify(oYD));
  if (await ledgerN(db, S, `market_sold:want:${wY}:3`, net(3 * ym)) !== 1) bad('MW-5 the seller\'s journal holds no market_sold:want row');

  /* MW-6 CANCEL */
  await fresh(db);
  before = await snapshot(db, ITEMS);
  const r6x = await cancelW(db, S, wB2);
  if (!r6x || r6x.error !== 'not_yours' || JSON.stringify(before) !== JSON.stringify(await snapshot(db, ITEMS))) bad('MW-6 another account\'s cancel answered ' + short(r6x));
  const b6 = await purse(db, B); const key6 = idem();
  const r6 = await cancelW(db, B, wB2, key6);
  if (!ok(r6) || Number(r6.cancelled && r6.cancelled.refunded) !== 2 * m1 || await purse(db, B) !== b6 + 2 * m1 || await order(db, wB2) !== null) {
    bad(`MW-6 the owner's cancel answered ${short(r6)} and refunded ${await purse(db, B) - b6}, want ${2 * m1}`);
  }
  if (await ledgerN(db, B, `market_want_cancel:${wB2}`, 2 * m1) !== 1) bad('MW-6 the journal holds no market_want_cancel row');
  const r6r = await cancelW(db, B, wB2, key6);
  if (!r6r || r6r.replayed !== true || await purse(db, B) !== b6 + 2 * m1) bad('MW-6 a replayed cancel answered ' + short(r6r));
  const r6g = await cancelW(db, B, wB2);
  if (!r6g || r6g.error !== 'gone') bad('MW-6 a second cancel answered ' + short(r6g));

  /* MW-7 EXPIRY: D's order at the bid runs out */
  await fresh(db);
  await db.query("update public.market_wanted set expires_at = now() - interval '1 second' where id = $1", [wYD]);
  const r7 = await list(db, S, Y.id, 2, Y.f);
  if (!ok(r7) || r7.sold_now || (await order(db, wYD) || {}).left !== 2) bad('MW-7 an expired order was filled: ' + short(r7));
  if (ok(r7) && r7.listed.listing_id) await cancelL(db, S, r7.listed.listing_id);
  const w7 = await wants(db, S, [Y.id]);
  if (!ok(w7) || (w7.wants && w7.wants[Y.id])) bad('MW-7 an expired order is still a bid: ' + short(w7));
  const d7 = await purse(db, D);
  const n7 = Number(await one(db, 'select public.hr_market_expire(200, null)'));
  if (!(n7 >= 1) || await order(db, wYD) !== null || await purse(db, D) !== d7 + 2 * Y.f) bad(`MW-7 the sweep returned ${n7} and refunded ${await purse(db, D) - d7}, want ${2 * Y.f}`);
  if (await ledgerN(db, D, `market_want_expire:${wYD}`, 2 * Y.f) !== 1) bad('MW-7 the journal holds no market_want_expire row');

  /* MW-8 THE DAY'S CAPS AT A FILL */
  await fresh(db);
  const r8 = await want(db, B, X.id, 2, m1);
  const w8 = ok(r8) ? r8.wanted.id : null;
  const spent = Number(await one(db, `select coalesce(sum(-gold), 0) from public.player_ledger where user_id = $1 and gold <> 0 and kind = 'trade'
      and at >= public.hr_utc_day_start(now()) and intent like 'market\\_buy:%'`, [B]));
  await db.query('update public.hr_market_config set max_spend_per_day = $1', [spent + m1 - 1]);
  const r8a = await list(db, S, X.id, 1, X.f);
  if (!w8 || !ok(r8a) || r8a.sold_now || (await order(db, w8) || {}).left !== 2) bad('MW-8 the buyer\'s day: a resting order over it was filled ' + short(r8a));
  await db.query('update public.hr_market_config set max_spend_per_day = $1', [cfg.max_spend_per_day]);
  if (ok(r8a) && r8a.listed.listing_id) await cancelL(db, S, r8a.listed.listing_id);
  if (w8) await cancelW(db, B, w8);
  const r8b = await list(db, S, X.id, 1, a1);
  const got = Number(await one(db, `select coalesce(sum(gold), 0) from public.player_ledger where user_id = $1 and gold <> 0 and kind = 'trade'
      and at >= public.hr_utc_day_start(now()) and intent like 'market\\_sold:%'`, [S]));
  await db.query('update public.hr_market_config set max_proceeds_per_day = $1', [got + net(a1) - 1]);
  const r8c = await want(db, D, X.id, 1, a1);
  if (!ok(r8b) || !ok(r8c) || r8c.bought_now || !r8c.wanted.id || await one(db, 'select qty from public.market_listings where id = $1', [r8b.listed.listing_id]) !== 1) {
    bad('MW-8 the seller\'s day: an arriving order took a listing over it ' + short(r8c));
  }
  await db.query('update public.hr_market_config set max_proceeds_per_day = $1', [cfg.max_proceeds_per_day]);
  if (ok(r8c) && r8c.wanted.id) await cancelW(db, D, r8c.wanted.id);
  if (ok(r8b)) await cancelL(db, S, r8b.listed.listing_id);

  /* MW-9 PIECES */
  await fresh(db);
  const base = await one(db, "select min(item_id) from public.hr_item_slots where equip_slot = 'body'");
  const R1 = [{ id: 'first_rank', rank: 1 }];
  let unit = 0;
  const plant = async (u) => one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step,
       depth, instance_id, kill_unit, at_ms) values ($1, 0, $2, 'body', 60, 'rare', $3::jsonb, null, 'mill_cellar', 0, 3, $4, $5, $6) returning id`,
    [u, base, JSON.stringify(R1), idem(), ++unit, Date.now() - 60000]);
  const F = Number(await one(db, "select floor_ask from public.hr_market_piece_band('rare', 60, $1::jsonb)", [JSON.stringify(R1)]));
  const P1 = await plant(S); const P2 = await plant(S);
  const b9 = await purse(db, B);
  const r9 = await wantPiece(db, B, ['first_rank'], 'rare', F + 10);
  const wP = ok(r9) ? r9.wanted.id : null;
  if (!wP || await purse(db, B) !== b9 - (F + 10) - feeOf(cfg, F + 10)) bad('MW-9 the piece order did not rest with its max held: ' + short(r9));
  const pw = await pieceWants(db, S, [P1]);
  if (!ok(pw) || !pw.wants || !pw.wants[P1] || Number(pw.wants[P1].best) !== F + 10 || pw.wants[P1].orders !== 1) bad('MW-9 the seller\'s read does not see the order on its piece: ' + short(pw));
  const s9 = await purse(db, S);
  const r9l = await pieceList(db, S, P1, F);
  if (!ok(r9l) || !r9l.sold_now || Number(r9l.sold_now.gross) !== F + 10 || r9l.listed.listing_id !== null) bad('MW-9 the piece list did not sell into the order at its max: ' + short(r9l));
  if (await purse(db, S) !== s9 + net(F + 10)) bad(`MW-9 the piece seller was paid ${await purse(db, S) - s9}, want ${net(F + 10)}`);
  const own9 = await one(db, "select user_id::text || ':' || coalesce(escrow, 'free') from public.trait_pieces where id = $1", [P1]);
  if (own9 !== B + ':free' || (wP && await order(db, wP) !== null)) bad(`MW-9 the piece reads ${own9} and the order ${wP && JSON.stringify(await order(db, wP))}`);
  const r9p = await pieceList(db, S, P2, F + 20);
  if (!ok(r9p) || !r9p.listed.listing_id || r9p.sold_now) { bad('MW-9 the second piece did not list: ' + short(r9p)); }
  const d9 = await purse(db, D); const s9b = await purse(db, S);
  const r9d = await wantPiece(db, D, [], 'rare', F + 30);
  if (!ok(r9d) || r9d.wanted.id !== null || !r9d.bought_now || Number(r9d.bought_now.gross) !== F + 20) bad('MW-9 an arriving piece order did not buy the listing at its ask: ' + short(r9d));
  if (await purse(db, D) !== d9 - (F + 20) || await purse(db, S) !== s9b + net(F + 20)) bad('MW-9 the arriving piece order moved the wrong gold');
  if (await one(db, 'select user_id::text from public.trait_pieces where id = $1', [P2]) !== D) bad('MW-9 the listed piece did not reach the arriving order');

  /* MW-10 THE READS: S's 2 at m1 and D's 3 at m2 are the open bids for X */
  await fresh(db);
  const r10a = await want(db, B, X.id, 2, m1); const r10b = await want(db, D, X.id, 3, m2);
  const w10 = await wants(db, S, [X.id, Y.id]);
  const bx = w10 && w10.wants && w10.wants[X.id];
  if (!ok(w10) || !bx || Number(bx.best_each) !== m1 || Number(bx.best_qty) !== 2 || Number(bx.qty) !== 5 || bx.orders !== 2) bad('MW-10 the bids read for another account reads ' + short(w10));
  if (ok(w10) && (JSON.stringify(w10).match(UUID_RE) || []).length) bad('MW-10 the bids read names an id: ' + short(w10));
  const w10b = await wants(db, B, [X.id]);
  const bb = w10b && w10b.wants && w10b.wants[X.id];
  if (!bb || Number(bb.best_each) !== m2 || Number(bb.best_qty) !== 3 || Number(bb.qty) !== 3 || bb.orders !== 1) bad('MW-10 the bids read shows the caller its own order: ' + short(w10b));
  const page = await itemPage(db, S, X.id);
  if (!ok(page) || !page.bids || Number(page.bids.best_each) !== m1 || Number(page.bids.best_qty) !== 2 || Number(page.bids.qty) !== 5 || page.bids.orders !== 2) bad('MW-10 the item page\'s bids read ' + short(page && page.bids));
  /* ...and with no item named: everything others want (3131). B and D want one kind of Rare, its Traits named in either order; S wants a dearer one */
  const V = Number(await one(db, "select floor_ask from public.hr_market_piece_band('very_rare', 60, $1::jsonb)", [JSON.stringify(R1)]));
  const r10c = await wantPiece(db, B, ['first_rank', 'brimful'], 'rare', F + 20), r10d = await wantPiece(db, D, ['brimful', 'first_rank'], 'rare', F + 40), r10e = await wantPiece(db, D, [], 'very_rare', V + 60000), r10s = await wantPiece(db, S, [], 'rare', F + 90);
  if (![r10c, r10d, r10e, r10s].every(ok)) bad('MW-10 the Rares\' orders answered ' + [r10c, r10d, r10e, r10s].map(short));
  const all10 = await wants(db, S, null), rares10 = all10 && all10.rares, kinds10 = JSON.stringify(rares10 && rares10.map((x) => [x.crit.rarity, x.crit.slot, x.crit.min_rank, x.crit.traits.join('+'), Number(x.best), x.orders]));
  if (!ok(all10) || JSON.stringify(all10.wants) !== JSON.stringify({ [X.id]: bx })) bad('MW-10 the whole read\'s items read ' + short(all10));
  if (kinds10 !== JSON.stringify([['very_rare', 'body', 1, '', V + 60000, 1], ['rare', 'body', 1, 'brimful+first_rank', F + 40, 2]])) bad('MW-10 the whole read\'s Rares read ' + kinds10);
  if (ok(all10) && ((JSON.stringify(all10).match(UUID_RE) || []).length || Object.keys(all10).sort().join() !== 'ok,rares,wants')) bad('MW-10 the whole read names more than prices: ' + JSON.stringify(all10).slice(0, 300));
  if (w10 && 'rares' in w10) bad('MW-10 the bids read of one item carries the Rares');
  for (const [u, r] of [[B, r10a], [D, r10b], [B, r10c], [D, r10d], [D, r10e], [S, r10s]]) if (ok(r) && r.wanted.id) await cancelW(db, u, r.wanted.id);

  /* MW-11 THE BOOKS */
  const odd = Number(await one(db, 'select count(*) from public.market_wanted where held <> qty_left * max_each'));
  if (odd) bad(`MW-11 ${odd} open order(s) hold other than qty_left x max_each`);
  const g1 = await goldIn();
  if (g1 !== g0 + shopPaid) bad(`MW-11 the run's gold moved ${g1 - g0 - shopPaid} beyond the shop's pay (${shopPaid})`);
  /* the 30-day sums (1550-market-trait-filter.sql) against the purses, which never read them: what an account is down is what it spent, less
     what sales paid, and what its open orders still hold */
  for (const [who, u] of Object.entries(UID)) {
    const t = (await mine(db, u)).totals;
    const heldNow = Number(await one(db, 'select coalesce(sum(held), 0) from public.market_wanted where user_id = $1', [u]));
    const down = purses0[u] - await purse(db, u) + (u === S ? shopPaid : 0);
    if (!t || Number(t.spent) - Number(t.received) !== down - heldNow) bad(`MW-11 ${who}'s 30-day sums read ${JSON.stringify(t)}, the purse is down ${down} with ${heldNow} held`);
    /* and each sum on its own: received is what the sale receipts paid the account, so one error in both cannot cancel out */
    const paid = Number(await one(db, `select (select coalesce(sum(gold_net), 0) from public.market_sales where seller_user_id = $1)
      + (select coalesce(sum(gold_net), 0) from public.market_piece_sales where seller_user_id = $1)`, [u]));
    if (!t || Number(t.received) !== paid) bad(`MW-11 ${who}'s 30-day sums say ${t && t.received} received, the sale receipts ${paid}`);
  }

  /* MW-12 EVERY SALE TELLS ITS SELLER ONCE: the run's sales, then the two plain purchases no leg above makes */
  await fresh(db);
  const buy = (u, listing, qty, max) => engine(db, "select public.hr_market_buy($1::uuid, 0, null, $2::uuid, $3::uuid, $4::bigint, $5::bigint, 'storage')", [u, idem(), listing, String(qty), String(max)]);
  const l12 = await list(db, S, X.id, 2, X.f + 9);
  const b12 = ok(l12) && l12.listed.listing_id ? await buy(B, l12.listed.listing_id, 2, X.f + 9) : l12;
  if (!ok(b12)) bad('MW-12 a plain purchase answered ' + short(b12));
  const free = await one(db, "select id from public.trait_pieces where user_id = $1 and escrow is null and session_id is null and rarity = 'rare' limit 1", [B]);
  const band = await one(db, "select floor_ask::text from public.trait_pieces p, public.hr_market_piece_band(p.rarity, p.item_level, p.traits) where p.id = $1", [free]);
  const p12 = await pieceList(db, B, free, Number(band));
  const pb12 = ok(p12) && p12.listed.listing_id ? await engine(db, 'select public.hr_market_piece_buy($1::uuid, 0, $2::uuid, $3::uuid, $4::bigint)', [D, idem(), p12.listed.listing_id, String(band)]) : p12;
  if (!ok(pb12)) bad('MW-12 a plain purchase of a Rare answered ' + short(pb12));
  /* ...and a listing and a Rare whose time runs out (MW-13) */
  await fresh(db);
  const x13 = await list(db, S, X.id, 2, X.f + 9);
  const y13 = await pieceList(db, D, await one(db, "select id from public.trait_pieces where user_id = $1 and escrow is null and session_id is null and rarity = 'rare' limit 1", [D]), Number(band));
  await db.exec('update public.market_listings set expires_at = posted_at; update public.market_piece_listings set expires_at = posted_at;');
  const back13 = Number(await one(db, 'select public.hr_market_expire(200)'));
  if (!ok(x13) || !ok(y13) || back13 < 2) bad('MW-13 the sweep brought back ' + back13 + ' after ' + short(x13) + ' and ' + short(y13));
  /* ...and an offer to one player that the player declines */
  await fresh(db);
  const o13 = await one(db, "select public.hr_market_place($1::uuid, 0, null, $2::uuid, 'storage', $3, 2, $4::bigint, $5::uuid)", [S, idem(), X.id, String(X.f + 9), B]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [B]);
  const d13 = ok(o13) ? await one(db, 'select public.hr_offer_decline(0, $1::uuid, $2::uuid)', [idem(), o13.listed.listing_id]) : o13;
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  if (!ok(d13)) bad('MW-13 a declined offer answered ' + short(d13));
  await fresh(db);
  const all = (await db.query("select n, topic, payload, private from realtime.messages where event = 'market' order by n")).rows;
  const told = all.filter((m) => m.payload.row.what === 'sold'), words = all.filter((m) => m.payload.row.what !== 'sold');
  const sales = (await db.query(`select seller_user_id::text s, 'item' k, count(*)::int n from public.market_sales group by 1
    union all select seller_user_id::text, 'piece', count(*)::int from public.market_piece_sales group by 1`)).rows;
  if (!sales.some((x) => x.k === 'piece') || sales.reduce((n, x) => n + x.n, 0) < 10) bad('MW-12 the run sold too little to prove it: ' + JSON.stringify(sales));
  /* History writes Dispatch's units as they left the bag, below zero; the page reads either as a count (market-news.js historyRowOf) */
  for (const [who, u] of Object.entries(UID)) {
    const mineTold = told.filter((m) => m.topic === 'chat:inbox:' + u), sold = sales.filter((x) => x.s === u).reduce((n, x) => n + x.n, 0);
    if (mineTold.length !== sold) { bad(`MW-12 ${who} made ${sold} sales and was told of ${mineTold.length}`); continue; }
    if (!sold) continue;
    const lost = Number(await one(db, `select count(*) from realtime.messages m where m.event = 'market' and m.payload->'row'->>'what' = 'sold' and m.topic = $1 and not exists (
        select 1 from jsonb_array_elements($2::jsonb) h where h || jsonb_build_object('qty', abs((h->>'qty')::bigint)) @> (m.payload->'row'))`, ['chat:inbox:' + u, JSON.stringify((await mine(db, u)).history)]));
    if (lost) bad(`MW-12 ${lost} of ${who}'s ${sold} messages say a row its History does not hold`);
    /* a Wanted's sale says whose press it was: the page does not say a player's own again (market-news.js) */
    const via = (rows, of) => ['list', 'dispatch', 'want'].map((v) => rows.filter((x) => of(x) === v).length).join();
    const pressed = (await db.query("select meta->>'via' via from public.player_ledger where user_id = $1::uuid and kind = 'trade' and intent like 'market\\_sold:%'", [u])).rows;
    if (via(mineTold, (m) => m.payload.row.via) !== via(pressed, (r) => r.via)) bad(`MW-12 ${who}'s sales to a Wanted were pressed by a listing, a Dispatch and a buyer ${via(pressed, (r) => r.via)} times, and the messages say ${via(mineTold, (m) => m.payload.row.via)}`);
    const gold = Number(await one(db, `select count(*) from realtime.messages m where m.event = 'market' and m.payload->'row'->>'what' = 'sold' and m.topic = $1 and not exists (
        select 1 from public.player_ledger l where l.user_id = $2::uuid and l.kind = 'trade' and l.intent like 'market\\_sold:%' and l.purse = (m.payload->>'gold')::bigint
          and l.gold = (m.payload->'row'->>'gold')::bigint and l.at = (m.payload->'row'->>'at')::timestamptz)`, ['chat:inbox:' + u, u]));
    if (gold) bad(`MW-12 ${gold} of ${who}'s messages say a purse no sale of it left`);
    if (mineTold.some((m, i) => i && !(m.payload.gold_v > mineTold[i - 1].payload.gold_v))) bad(`MW-12 ${who}'s purse version does not rise from one message to the next`);
  }
  if (told.some((m) => m.private !== true || ACCOUNTS.some((u) => JSON.stringify(m.payload).includes(u)))) bad('MW-12 a message is public, or names an account');
  /* MW-13 WHAT HAPPENED WITHOUT A PRESS IS TOLD TOO: the escrow a resting order releases counts the fills nobody pressed */
  const quiet = (await db.query(`select user_id::text u, split_part(intent, ':', 1) k, count(*)::int n from public.player_ledger
    where kind = 'trade' and split_part(intent, ':', 1) in ('market_want_fill', 'market_expire', 'market_want_expire', 'market_declined') group by 1, 2`)).rows;
  const how = (u, ...k) => quiet.filter((x) => (!u || x.u === u) && k.includes(x.k)).reduce((n, x) => n + x.n, 0);
  if (how(null, 'market_want_fill') < 5 || how(null, 'market_expire') < 2 || !how(null, 'market_want_expire') || !how(null, 'market_declined') || !words.some((m) => m.payload.row.piece && m.payload.row.what === 'bought')
    || !words.some((m) => m.payload.row.via === 'dispatch') || !words.some((m) => m.payload.row.piece && m.payload.row.what === 'returned')) bad('MW-13 the run held too little to prove it: ' + JSON.stringify(quiet));
  for (const [who, u] of Object.entries(UID)) {
    const heard = words.filter((m) => m.topic === 'chat:inbox:' + u), want = [how(u, 'market_want_fill'), how(u, 'market_expire', 'market_want_expire'), how(u, 'market_declined')];
    const got = ['bought', 'returned', 'declined'].map((w) => heard.filter((m) => m.payload.row.what === w).length);
    if (got.join() !== want.join()) { bad(`MW-13 ${who} had ${want[0]} resting fills ${want[1]} things brought back and ${want[2]} offers declined, and was told of ${got.join(' and ')}`); continue; }
    if (!heard.length) continue;
    const lost = Number(await one(db, `select count(*) from realtime.messages m where m.event = 'market' and m.payload->'row'->>'what' <> 'sold' and m.topic = $1 and not exists (
        select 1 from jsonb_array_elements($2::jsonb) h where h @> (m.payload->'row'))`, ['chat:inbox:' + u, JSON.stringify((await mine(db, u)).history)]));
    if (lost) bad(`MW-13 ${lost} of ${who}'s ${heard.length} messages say a row its History does not hold`);
    const gold = Number(await one(db, `select count(*) from realtime.messages m where m.event = 'market' and m.payload->'row'->>'what' <> 'sold' and m.topic = $1 and not exists (
        select 1 from public.player_ledger l where l.user_id = $2::uuid and l.kind = 'trade' and l.at = (m.payload->'row'->>'at')::timestamptz
          and l.gold = (m.payload->'row'->>'gold')::bigint and (l.purse is null or l.purse = (m.payload->>'gold')::bigint))`, ['chat:inbox:' + u, u]));
    if (gold) bad(`MW-13 ${gold} of ${who}'s messages say a purse their ledger row does not`);
  }
  if (words.some((m) => m.private !== true || ACCOUNTS.some((u) => JSON.stringify(m.payload).includes(u)) || (m.payload.row.piece && m.payload.row.piece.id))) bad('MW-13 a message is public, or names an account or a piece');
  await db.exec(`create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as
    'begin raise exception ''the transport is down''; end'`);
  const ld = await list(db, S, X.id, 1, X.f + 9), g12 = await purse(db, S);
  const bd = ok(ld) && ld.listed.listing_id ? await buy(B, ld.listed.listing_id, 1, X.f + 9).catch((e) => ({ ok: false, error: String(e && e.message) })) : ld;
  if (!ok(bd) || await purse(db, S) !== g12 + net(X.f + 9)) bad('MW-12 with the transport down a purchase answered ' + short(bd));
  await list(db, S, X.id, 1, X.f + 9);
  await db.exec('update public.market_listings set expires_at = posted_at');
  await one(db, 'select public.hr_market_expire(200)');
  if (Number(await one(db, 'select count(*) from public.market_listings'))) bad('MW-13 with the transport down the sweep left goods on the market');
  return problems;
}

/* --mutate: a SQL defect planted in a replayed function body, after the chain installed it */
const WANT = 'public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)';
const WANTP = 'public.hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)';
const WCANCEL = 'public.hr_market_want_cancel(uuid,integer,uuid,uuid)';
const TAKE = 'public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)';
const SETTLE = 'public.hr_market_wanted_settle(uuid,integer,jsonb,uuid,text)';
const PLACE = 'public.hr_market_place(uuid,integer,bigint,uuid,text,text,bigint,bigint,uuid)';
const PLIST = 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)';
const EXPIRE = 'public.hr_market_expire(integer,uuid)';
const PAGE = 'public.hr_market_item(uuid,integer,text)';
const WANTS = 'public.hr_market_wants(uuid,integer,text[])';
const DISPATCH = 'public.hr_loot_dispatch(integer,uuid)';
const MINE = 'public.hr_market_mine(uuid,integer)';
const TELL = 'public.hr_market_sale_tell()', WORD = 'public.hr_market_word_tell()';
const MUTANTS = [
  { name: 'a Rare sold tells nobody (1803)', want: /^MW-12 \w+ made/,
    plant: [[TELL, "    if tg_table_name = 'market_piece_sales' then\n", "    if tg_table_name = 'market_piece_sales' then return null;\n"]] },
  { name: 'a sale\'s message says the price of the lot as the price of one (1803)', want: /^MW-12 .*History does not hold/,
    plant: [[TELL, 'new.gold_gross / new.qty', 'new.gold_gross']] },
  { name: 'a sale\'s message carries the purse before it (1803)', want: /^MW-12 .*a purse no sale/,
    plant: [[TELL, 'select w.gold, w.version', 'select w.gold - new.gold_net, w.version']] },
  { name: 'a sale\'s message names the buyer (1803)', want: /^MW-12 a message is public, or names an account/,
    plant: [[TELL, "'cut', new.tax);", "'cut', new.tax, 'buyer', new.buyer_user_id);"]] },
  { name: 'a send that fails fails the sale (1803)', want: /^MW-12 with the transport down/,
    plant: [[TELL, "    raise warning 'hr_market_sale_tell: a sale was not told to its seller (%)', sqlerrm;\n", '    raise;\n']] },
  { name: 'a sale does not say it was the seller\'s own press (1803)', want: /^MW-12 \w+'s sales to a Wanted were pressed/,
    plant: [[TELL, "l.meta->>'via' is not null", 'false']] },
  { name: 'a declined offer tells nobody (1804)', want: /^MW-13 \w+ had/, trigger: [" or new.intent like 'market\\_declined:%'", ''] },
  { name: 'a Wanted met by Dispatch tells nobody (1804)', want: /^MW-13 (\w+ had|the run held)/, trigger: ["in ('list', 'dispatch')", "in ('list')"] },
  { name: 'a player is told of what an arriving order took itself (1804)', want: /^MW-13 \w+ had/, trigger: [" and new.meta->>'via' in ('list', 'dispatch')", ''] },
  { name: 'a Wanted that expires tells nobody (1804)', want: /^MW-13 \w+ had/, trigger: [" or new.intent like 'market\\_want\\_expire:%'", ''] },
  { name: 'History does not say how a purchase came about (1804)', want: /^MW-13 .*History does not hold/, plant: [[MINE, ", 'via', h.meta->'via')", ')']] },
  { name: 'a filled Wanted\'s message names its piece (1804)', want: /^MW-13 a message is public/, plant: [[WORD, "(new.meta->'piece') - 'id'", "new.meta->'piece'"]] },
  { name: 'a send that fails keeps the goods on the market (1804)', want: /^MW-13 with the transport down/,
    plant: [[WORD, "    raise warning 'hr_market_word_tell: a Market row was not told to its account (%)', sqlerrm;\n", '    raise;\n']] },
  { name: 'the 30-day sums are wrong by the same gold on both sides', want: /^MW-11 .*sale receipts/,
    plant: [[MINE, "greatest(0, coalesce((meta->>'fee')::bigint, 0)) else 0 end", "greatest(0, coalesce((meta->>'fee')::bigint, 0)) when intent like 'market\\_sold:%' then 1 else 0 end"],
      [MINE, 'then greatest(0, gold) else 0 end', 'then 1 + gold else 0 end']] },
  { name: 'the 30-day sums call a Wanted\'s held gold spent', want: /^MW-11 .*30-day sums/,
    plant: [[MINE, "greatest(0, coalesce((meta->>'fee')::bigint, 0)) else 0 end", 'greatest(0, -gold) else 0 end']] },
  { name: 'the 30-day sums forget the posting fee', want: /^MW-11 .*30-day sums/,
    plant: [[MINE, "greatest(0, coalesce((meta->>'fee')::bigint, 0)) else 0 end", '0 else 0 end']] },
  { name: 'the buyer is not charged at a resting fill', want: /^MW-3 the buyers' purses/,
    plant: [[SETTLE, '    v_purse := public.hr_purse_move(v_w.user_id, -v_gross, 0);\n', '    v_purse := public.hr_purse_move(v_w.user_id, 0, 0);\n']] },
  { name: 'a resting fill pays the seller the ask, not the order\'s max', want: /^MW-3 the (list did not sell|seller was paid)/,
    plant: [[PLACE, "v_take := public.hr_market_wanted_take(v_uid, p_item_id, p_qty, p_ask_each, false, v_rule.ceiling_each, c_max_fills);\n      v_set := public.hr_market_wanted_settle(v_uid, v_slot, v_take -> 'plan', v_id, 'list');",
      "v_take := public.hr_market_wanted_take(v_uid, p_item_id, p_qty, p_ask_each, false, v_rule.ceiling_each, c_max_fills);\n      v_set := public.hr_market_wanted_settle(v_uid, v_slot, (select jsonb_agg(e || jsonb_build_object('each', p_ask_each)) from jsonb_array_elements(v_take -> 'plan') e), v_id, 'list');"],
    [SETTLE, '      v_gross := v_q * v_w.max_each;', "      v_gross := v_q * (v_e ->> 'each')::bigint;"]] },
  { name: 'an arriving order pays its max, not the ask', want: /^MW-4 the (order did not take|buyer paid)/,
    plant: [[WANT, '        v_gross := v_q * v_row.ask_each;\n', '        v_gross := v_q * p_max_each;\n']] },
  { name: 'a seller fills its own order', want: /^MW-3 a seller's own order/,
    plant: [[TAKE, 'w.user_id <> p_seller and ', ''], [SETTLE, ' or v_w.user_id = p_seller\n', '\n']] },
  { name: 'an arriving order takes its own listing', want: /^MW-4 the (order did not take|book after|buyer paid)/,
    plant: [[WANT, ' and l.user_id <> v_uid and l.expires_at > now()', ' and l.expires_at > now()']] },
  { name: 'an arriving order takes a reserved listing', want: /^MW-4 the (order did not take|book after|buyer paid)/,
    plant: [[WANT, 'l.reserved_for is null and ', '']] },
  { name: 'a reserved listing fills a resting order', want: /^MW-3 a reserved listing/,
    plant: [[PLACE, 'v_may_fill := p_for is null and exists', 'v_may_fill := exists']] },
  { name: 'Dispatch sells into an order at the shop\'s bid', want: /^MW-5 (Dispatch did not|the seller's purse|the order AT)/,
    plant: [[TAKE, '(w.max_each > p_min_each or (not p_above and w.max_each = p_min_each))', '(w.max_each >= p_min_each)']] },
  { name: 'Dispatch keeps the players\' units in the bag', want: /^MW-5 .*(still in the bag|Dispatch did not)/,
    plant: [[DISPATCH, '        delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_row.item_id and qty = v_row.qty;\n        if not found then\n          update public.player_inventory set qty = qty - v_row.qty where user_id = v_uid and slot = p_slot and item_id = v_row.item_id;\n        end if;\n', '']] },
  { name: 'the cancel refunds nothing', want: /^MW-6 the owner's cancel/,
    plant: [[WCANCEL, '    v_purse := public.hr_purse_move(v_uid, v_w.held, 0);\n', '    v_purse := public.hr_purse_move(v_uid, 0, 0);\n']] },
  { name: 'the sweep refunds nothing', want: /^MW-7 the sweep/,
    plant: [[EXPIRE, '      v_purse := public.hr_purse_move(v_w.user_id, v_w.held, 0);\n', '      v_purse := public.hr_purse_move(v_w.user_id, 0, 0);\n']] },
  { name: 'an expired order still fills', want: /^MW-7 an expired order was filled/,
    plant: [[TAKE, ' and w.expires_at > now()\n', '\n'], [PLACE, 'w.user_id <> v_uid and w.expires_at > now()\n', 'w.user_id <> v_uid\n']] },
  { name: 'a resting fill crosses the buyer\'s day', want: /^MW-8 the buyer's day/,
    plant: [[TAKE, '      v_q := least(v_left, v_w.qty_left, greatest(0, floor(v_s / v_w.max_each))::bigint);\n', '      v_q := least(v_left, v_w.qty_left);\n'],
      [SETTLE, 'if v_used + v_gross > v_cfg.max_spend_per_day or v_recv', 'if v_recv']] },
  { name: 'an arriving order crosses the seller\'s day', want: /^MW-8 the seller's day/,
    plant: [[WANT, '      if v_cfg.house_tax_bp < 10000 then\n        v_q := least(v_q, greatest(0, floor(v_r * 10000 / (v_l.ask_each::numeric * (10000 - v_cfg.house_tax_bp))))::bigint);\n      end if;\n', ''],
      [WANT, '        continue when v_got + v_net > v_cfg.max_proceeds_per_day;\n', '']] },
  { name: 'the open-order cap is not kept', want: /^MW-1 too_many_wanted/,
    plant: [[WANT, "      if v_open >= v_cfg.max_wanted then perform public.hr_reject('too_many_wanted'", "      if false then perform public.hr_reject('too_many_wanted'"]] },
  { name: 'an order is not a posting of the day', want: /^MW-1 (the order is not counted|the day's postings)/,
    plant: [[WANT, "(intent like 'market\\_list:%' or intent like 'market\\_want:%');\n      if v_today >= v_cfg.max_lists_per_day", "intent like 'market\\_list:%';\n      if v_today >= v_cfg.max_lists_per_day"]] },
  { name: 'an order rests with no gold held', want: /^MW-2 the order took/,
    plant: [[WANT, '      v_purse := public.hr_purse_move(v_uid, -(v_held + v_fee), 0);\n', '      v_purse := public.hr_purse_move(v_uid, -v_fee, 0);\n']] },
  { name: 'the bids read names the buyer', want: /^MW-10 the bids read names/,
    plant: [[WANTS, "jsonb_build_object('best_each', x.best, 'best_qty', x.best_qty, 'qty', x.qty, 'orders', x.n)", "jsonb_build_object('best_each', x.best, 'best_qty', x.best_qty, 'qty', x.qty, 'orders', x.n, 'who', x.who)"],
      [WANTS, 'count(*) as n,\n', 'count(*) as n, min(w.user_id::text) as who,\n']] },
  { name: 'the bids read shows the caller its own orders', want: /^MW-10 the bids read shows the caller/,
    plant: [[WANTS, ' and y.user_id <> v_uid) w\n', ') w\n']] },
  { name: 'the quantity at the highest price counts every price (1705)', want: /^MW-10 the bids read for another/,
    plant: [[WANTS, 'sum(w.qty_left) filter (where w.top) as best_qty', 'sum(w.qty_left) as best_qty']] },
  { name: 'the whole read shows the caller its own Rare (3131)', want: /^MW-10 the whole read's Rares/,
    plant: [[WANTS, " and w.user_id <> v_uid\n             group by w.crit", "\n             group by w.crit"]] },
  { name: 'the whole read names a Rare\'s order (3131)', want: /^MW-10 the whole read (names more|'s Rares)/,
    plant: [[WANTS, "'orders', x.n) order by x.best", "'orders', x.n, 'id', x.id) order by x.best"], [WANTS, 'max(w.max_each) as best, count(*) as n\n              from', 'max(w.max_each) as best, count(*) as n, min(w.id::text) as id\n              from']] },
  { name: 'the whole read lists each Rare order by itself (3131)', want: /^MW-10 the whole read's Rares/,
    plant: [[WANTS, 'group by w.crit', 'group by w.crit, w.id']] },
  { name: 'the item page counts every price (1705)', want: /^MW-10 the item page/,
    plant: [[PAGE, 'sum(w.qty_left) filter (where w.top)', 'sum(w.qty_left)']] },
  { name: 'a piece list pays its ask, not the order\'s max', want: /^MW-9 the piece (list did not sell|seller was paid)/,
    plant: [[PLIST, "v_p.id, v_w.max_each, null, v_w.id, 'list');", "v_p.id, p_ask, null, v_w.id, 'list');"]] },
  { name: 'an arriving piece order pays its max, not the ask', want: /^MW-9 an arriving piece order/,
    plant: [[WANTP, "v_p.id, v_l.ask, v_l.id, v_wid, 'want');", "v_p.id, p_max, v_l.id, v_wid, 'want');"]] },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const pick = (process.argv.find((x) => x.startsWith('--mutant=')) || '').slice(9);
    const chosen = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    /* THE FLOOR FIRST (tests/mutation-proof.mjs's contract): a mutant planted into a red tree proves nothing */
    let floor;
    try { floor = await tradeCase(() => bootReplay()); } catch (e) { floor = ['THREW ' + String(e && e.message).slice(0, 200)]; }
    await closeReplays();
    if (floor.length) { console.log('  HARNESS the clean baseline is red: ' + floor[0]); process.exitCode = 2; return; }
    console.log('  ok      the clean baseline is green');
    for (const m of chosen) {
      const boot = async () => {
        const b = await bootReplay();
        const defs = new Map();
        for (const [fn, find, repl] of m.plant || []) {
          const def = defs.get(fn) ?? (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replace(/\r/g, '');
          if (def.split(find).length !== 2) throw new Error('HARNESS: ' + fn + ' does not hold exactly one ' + JSON.stringify(find.slice(0, 70)));
          defs.set(fn, def.replace(find, () => repl));
        }
        for (const def of defs.values()) await b.db.exec(def);
        if (m.trigger) {
          const made = (readFileSync(new URL('../supabase/migrations/1804-market-word-push.sql', import.meta.url), 'utf8').match(/create trigger trg_market_word_tell[\s\S]*?;/) || [''])[0];
          if (made.split(m.trigger[0]).length !== 2) throw new Error('HARNESS: the trigger does not hold exactly one ' + m.trigger[0]);
          await b.db.exec('drop trigger trg_market_word_tell on public.player_ledger; ' + made.replace(m.trigger[0], () => m.trigger[1]));
        }
        return b;
      };
      let got = [];
      try { got = await tradeCase(boot); } catch (e) { got = [(/HARNESS/.test(String(e && e.message)) ? '' : 'THREW ') + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got.find((p) => /HARNESS/.test(p))); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got.find((p) => m.want.test(p)) || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'market-wanted-db --mutate: ' + escaped + ' ESCAPED' : 'market-wanted-db --mutate: ' + chosen.length + '/' + chosen.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  let problems;
  try { problems = await tradeCase(() => bootReplay()); }
  finally { await closeReplays(); }
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'market-wanted-db: ' + problems.length + ' FAILED'
    : 'market-wanted-db: green (an order rests with its gold held, a listing sells into it at its max, an order takes the book at the asks, '
      + 'Dispatch sells above the bid first, cancel and expiry refund once, the day\'s caps pass over a fill, pieces both ways, anonymous bids, the books balance, every sale tells its seller once, a Wanted met and goods brought back tell their owner)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
