#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/market-race.mjs — THE WEIGHHOUSE AND THE STORE'S DAY PRESSED BY TWO AT ONCE, ON REAL BACKENDS: THE RACES PGLITE CAN'T RUN
//   (Security S-124, lane/sec-market-1217, 2026-12-17; S-118 C-5: until this file the market's concurrency was read, never run).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/market-race.mjs [--mutate] [--only=R1,R6]
//
// PostgreSQL 17, real connections, each press its own transaction in the role it arrives in: the market's verbs as `hr_engine` (the edge's
// market.js), the piece verbs as `authenticated` (PostgREST). A GATE connection holds the row the presses meet; each press starts once
// pg_stat_activity shows the one before it parked on a Lock, so the interleaving is the one named, every run. The four accounts and their
// pieces are tests/market-pieces-db.mjs's own fixture; every number expected is read from the server's band and config.
//   R1   two accounts buy one listed piece: one lands, the other is gone; one sale, the seller paid once
//   R2   two accounts buy one whole stack: one lands, the other is gone, no unit twice. R2p: 3 and 3 of 5: the second reads not_enough { 2 }
//   R3a  a buy, then the owner's cancel: the sale stands, the cancel is gone. R3b the cancel first: the piece is home, the buy is gone
//   R3p  3 of a stack of 5 bought, then the cancel: 2 come home, never 5
//   R4   the sweep runs while two buys of listings that have just expired are in flight: it waits on neither and returns nothing
//   R5   one piece pulled two ways by two heroes of its account: listed beside given, sold to the store, put on, each order. One lands.
//   R6   two buyers at once at the seller's proceeds cap for the day: one lands, the other is refused whole
//   R7   two heroes of one buyer at once at its spend cap: one lands, the other is refused whole
//   R8   two heroes of one seller list at once at its open-listings cap: one lands, the other is refused whole
//   R9   one key pressed twice at once: one sale, whatever the second is told, and the key asked again reads the first decision
//   R10  two accounts buy from each other at once: both land, no deadlock. R11 the seller's hero held by a long settle stalls no buyer
// THE STORE'S DAY FOR TOWN GOODS (1288-store-day-budget.sql, N-17), the edge's own sale (vendor-sell.js) as `hr_engine`:
//   R12  two heroes of one account each sell the whole day at once: one lands, the other is refused whole and told nothing is left
//   R13  the gate alone: two sales journalled at once by writers that hold no purse. One lands
//   R14  one hero's sale lands while another's Dispatch loot waits with the whole day planned: the goods stay, and it is told what is left
// WANTED ORDERS (1457-market-wanted.sql, lane/market-wanted-server), every press as `hr_engine`:
//   W1   a buy and an arriving order meet one listing: the buy lands, the order finds it gone and rests whole, its gold held
//   W2   two sellers list into one resting order: the first sells into it, the second lists; the order fills once, never twice
//   W3   a filler meets an order whose buyer's Storage is busy (a cancel holds it): it passes the order over and lists, never waits
//   W4   a fill and the buyer's cancel at once: the fill holds the buyer's Storage, so the cancel reads gone; the delete is the arbiter
// THE ACCIDENTAL SERIALIZER. Every market press of an account upserts its 'market' rate bucket and holds that row to commit, so two heroes of
//   one account already queue there. The contract is the purse locks (R7) and the account's Storage lock (R8): their controls take the
//   bucket out and must stay green, and the mutants take it out with the lock they remove. A sale queues the same way on 'apply' (R12).
// mutant-anchors: supabase/migrations/1271-market-pieces.sql supabase/migrations/1267-piece-give.sql supabase/migrations/1092-market-reserved.sql supabase/migrations/1123-market-key-first.sql
// mutant-anchors: supabase/migrations/1079-one-town-work-cut.sql supabase/migrations/1288-store-day-budget.sql
// mutant-anchors: supabase/migrations/1457-market-wanted.sql
// mutant-lists: CONTROLS
// ci-step: pg17 | Market and store races - two buyers, a cancel, the sweep, a give, the day caps, the store's day and Wanted orders at once (PostgreSQL 17)
// ci-run: node tests/market-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught, every control green) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';
import { runVendorSellMany } from '../supabase/functions/hr-accrue/vendor-sell.js';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const { S, B, D } = UID;
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x, (k, v) => (typeof v === 'bigint' ? String(v) : v));
const harness = (m) => Object.assign(new Error(m), { harness: true });

/* ── THE PLANTS: { fn, edits: [[find, replacement], ...] } on the live bodies, every anchor found exactly once ── */
const PIECE_BUY = 'public.hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)';
const PIECE_LIST = 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)';
const STACK_BUY = 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)';
const BUCKET = ["if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then", 'if false then'];
const APPLY = 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)';
const STORE_GATE = 'public.hr_ledger_store_budget()';
const WANT_PLACE = 'public.hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)';
const WANT_CANCEL = 'public.hr_market_want_cancel(uuid,integer,uuid,uuid)';
const WANTED_TAKE = 'public.hr_market_wanted_take(uuid,text,bigint,bigint,boolean,bigint,integer)';
const APPLY_BUCKET = ["if not public.hr_rate_ok(v_uid, 'apply', 240, interval '1 minute') then", 'if false then'];
/* (a table: tests/mutant-anchors.mjs reads no one-line constant with a semicolon in it) */
const SQL = {
  purses: '    perform public.hr_purse_lock(least(v_uid, v_row.user_id));\n    perform public.hr_purse_lock(greatest(v_uid, v_row.user_id));\n',
  after_caps: '    v_bpurse := public.hr_purse_move(v_uid, -v_gross, 0);\n',
  storage_lock: "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n",
  sale_pays: 'v_new_gold := public.hr_purse_move(v_uid, v_n);',
  gate_lock: '  perform public.hr_purse_lock(new.user_id);\n',
  gate_read: '  v_used := public.hr_store_budget_used(new.user_id);\n',
};
const CONTROLS = {
  purses_alone_hold_the_spend_cap: { race: 'R7', why: 'with no rate bucket in the way, the purse locks alone hold a buyer to its day', plant: [{ fn: PIECE_BUY, edits: [BUCKET] }] },
  storage_lock_alone_holds_the_list_cap: { race: 'R8', why: 'with no rate bucket in the way, the account\'s Storage lock alone holds its open listings', plant: [{ fn: PIECE_LIST, edits: [BUCKET] }] },
  purse_alone_holds_the_store_day: { race: 'R12', why: 'with no rate bucket in the way, the purse alone holds two heroes to one day of the store', plant: [{ fn: APPLY, edits: [APPLY_BUCKET] }] },
};
/* the day read as the sale begins, before the purse it waits on: what the gate then judges by */
const DAY_READ_FIRST = [{ fn: APPLY, edits: [APPLY_BUCKET, [SQL.sale_pays, "perform set_config('hr.race_day', public.hr_store_budget_used(v_uid)::text, true); " + SQL.sale_pays]] },
  { fn: STORE_GATE, edits: [[SQL.gate_read, "  v_used := current_setting('hr.race_day')::bigint;\n"]] }];
const MUTANTS = {
  stack_listing_unlocked: { race: 'R2', why: 'the stack\'s listing read without its row lock: both buyers take the whole stack',
    plant: [{ fn: STACK_BUY, edits: [['select * into v_row from public.market_listings where id = p_listing_id for update;', 'select * into v_row from public.market_listings where id = p_listing_id;']] }] },
  proceeds_read_before_purses: { race: 'R6', why: 'the day caps read before the purses are locked: two buyers pass the seller\'s cap together',
    plant: [{ fn: PIECE_BUY, edits: [[SQL.purses, ''], [SQL.after_caps, SQL.purses + SQL.after_caps]] }] },
  spend_read_before_purses: { race: 'R7', why: 'the same with no bucket in the way: one buyer\'s two heroes pass its spend cap together',
    plant: [{ fn: PIECE_BUY, edits: [BUCKET, [SQL.purses, ''], [SQL.after_caps, SQL.purses + SQL.after_caps]] }] },
  list_without_storage_lock: { race: 'R8', why: 'no bucket and no Storage lock: both heroes count the open listings before either lands',
    plant: [{ fn: PIECE_LIST, edits: [BUCKET, [SQL.storage_lock, '']] }] },
  give_piece_unlocked: { race: 'R5lg', why: 'the give reads the piece without its row lock: a piece is given away after it was listed',
    plant: [{ fn: 'public.hr_piece_give(integer,uuid,uuid,integer,uuid)', edits: [['where id = p_piece and user_id = v_uid for update;', 'where id = p_piece and user_id = v_uid;']] }] },
  own_purse_first: { race: 'R10', why: 'each buyer locks its own purse first: two accounts buying from each other wait in a ring',
    plant: [{ fn: PIECE_BUY, edits: [[SQL.purses, '    perform public.hr_purse_lock(v_uid);\n    perform public.hr_purse_lock(v_row.user_id);\n']] }] },
  sweep_waits: { race: 'R4', why: 'the sweep waits on a listing a buy holds instead of passing it over',
    plant: [{ fn: 'public.hr_market_expire(integer,uuid)', edits: [['select * into v_prow from public.market_piece_listings where id = v_c.id for update skip locked;', 'select * into v_prow from public.market_piece_listings where id = v_c.id for update;']] }] },
  store_day_read_before_the_purse: { race: 'R12', why: 'the day read before the purse is held: two heroes of one account both sell the whole day', plant: DAY_READ_FIRST },
  gate_reads_the_day_before_its_lock: { race: 'R13', why: 'the gate reads the day, then takes its own lock: both rows pass on the same day',
    plant: [{ fn: STORE_GATE, edits: [[SQL.gate_lock, ''], [SQL.gate_read, SQL.gate_read + SQL.gate_lock]] }] },
  order_meets_listing_unlocked: { race: 'W1', why: 'an arriving order reads the listings it meets without their row locks: it buys a listing a buy is taking',
    plant: [{ fn: WANT_PLACE, edits: [['       order by l.ask_each, l.posted_at, l.id\n         for update\n    loop', '       order by l.ask_each, l.posted_at, l.id\n    loop']] }] },
  filler_waits_on_buyer_storage: { race: 'W3', why: 'a filler WAITS on the buyer\'s Storage lock instead of trying it: a filler and a cancel each hold what the other needs',
    plant: [{ fn: WANTED_TAKE, edits: [["elsif not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_w.user_id::text, 0)) then",
      "elsif not (select true from pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_w.user_id::text, 0))) then"]] }] },
  cancel_refunds_what_it_read: { race: 'W4', why: 'the cancel takes no Storage lock and refunds the order it READ, not the one its delete took: a fill and a cancel both pay out',
    plant: [{ fn: WANT_CANCEL, edits: [["  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));\n", ''],
      ["    delete from public.market_wanted where id = p_wanted and user_id = v_uid returning * into v_w;\n    if not found then perform public.hr_reject('gone'); end if;\n",
        "    select * into v_w from public.market_wanted where id = p_wanted and user_id = v_uid;\n    if not found then perform public.hr_reject('gone'); end if;\n    delete from public.market_wanted where id = p_wanted;\n"]] }] },
  dispatch_judged_by_the_day_it_planned: { race: 'R14', why: 'the same at Dispatch loot: it sells the whole day it planned on top of the other hero\'s sale', plant: DAY_READ_FIRST },
};

async function world(m) {
  const { db, name } = await bootPg({ log: (s) => console.log(s) });
  for (const { fn, edits } of m ? m.plant : []) {
    let body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).split(String.fromCharCode(13)).join('');
    for (const [find, repl] of edits) {
      if (body.split(find).length !== 2) throw harness('mutant anchor not found once in ' + fn + ': ' + find.slice(0, 90));
      body = body.replace(find, () => repl);
    }
    await db.exec(body);
  }
  const w = { db, conns: [] };
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; w.conns.push(c); return c; };
  w.gate = await open(); w.watch = await open(); w.X = await open(); w.Y = await open(); w.Z = await open();
  w.close = async () => { for (const c of w.conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  Object.assign(w, await fixture(db));
  w.one = async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
  w.cfg = async (set) => { await db.exec('update public.hr_market_config set ' + set); };
  /* the store's price for the fixture's Rares, its fee and its cut, as the server reckons them */
  const b = (await db.query(`select b.floor_ask::bigint f, floor(b.floor_ask * c.house_tax_bp::numeric / 10000)::bigint cut
      from public.trait_pieces p cross join public.hr_market_config c cross join lateral public.hr_market_piece_band(p.rarity, p.item_level, p.traits) b where p.id = $1`, [w.P.dear])).rows[0];
  w.ask = Number(b.f); w.net = w.ask - Number(b.cut);
  await db.query('insert into public.friend_links (user_lo, user_hi) values ($1, $2)', [S, D]);   // S may give D its seat's piece (P.cheap)
  return w;
}

/* One press in its own transaction, in the role it arrives in: uid null = the edge's hr_engine, its subject an argument. */
const press = async (c, uid, sql, params) => Object.values((await inTx(c, uid, sql, params))[0])[0];
async function inTx(c, uid, sql, params) {
  await c.exec('begin');
  try {
    if (uid) await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role ' + (uid ? 'authenticated' : 'hr_engine'));
    const { rows } = await c.query(sql, params);
    await c.exec('commit');
    return rows;
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const list = (c, u, slot, piece, ask, key = idem()) => press(c, null, 'select public.hr_market_piece_list($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint)', [u, slot, key, piece, String(ask)]);
const buy = (c, u, slot, listing, max, key = idem()) => press(c, null, 'select public.hr_market_piece_buy($1::uuid, $2::int, $3::uuid, $4::uuid, $5::bigint)', [u, slot, key, listing, String(max)]);
const cancel = (c, u, slot, listing) => press(c, null, 'select public.hr_market_cancel($1::uuid, $2::int, $3::uuid, $4::uuid)', [u, slot, idem(), listing]);
const stackBuy = (c, u, listing, qty, max) => press(c, null, "select public.hr_market_buy($1::uuid, 0, null, $2::uuid, $3::uuid, $4::bigint, $5::bigint, 'storage')", [u, idem(), listing, String(qty), String(max)]);
const give = (c, piece) => press(c, S, 'select public.hr_piece_give(1, $1::uuid, $2::uuid, 0, $3::uuid)', [piece, D, idem()]);
const sell = (c, piece, gold) => press(c, S, 'select public.hr_piece_sell(1, $1::uuid, $2::bigint, $3::uuid)', [piece, String(gold), idem()]);
const wear = (c, piece) => press(c, S, "select public.hr_piece_wear(1, $1::uuid, 'body', $2::uuid)", [piece, idem()]);
/* a sale to the store as the edge makes it: its own statements, a transaction each */
const toStore = async (c, slot, lines) => (await runVendorSellMany({ exec: (text, params) => inTx(c, null, text, params), user: S, slot, intentId: idem(), lines })).body;
const wantPlace = (c, u, item, qty, max) => press(c, null, 'select public.hr_market_want_place($1::uuid, 0, $2::uuid, $3, $4::bigint, $5::bigint)', [u, idem(), item, String(qty), String(max)]);
const wantCancel = (c, u, wid) => press(c, null, 'select public.hr_market_want_cancel($1::uuid, 0, $2::uuid, $3::uuid)', [u, idem(), wid]);
const stackList = (c, u, item, qty, ask) => press(c, null, "select public.hr_market_list($1::uuid, 0, null, $2::uuid, 'storage', $3, $4::bigint, $5::bigint)", [u, idem(), item, String(qty), String(ask)]);
const said = (r) => (r && r.threw ? 'threw ' + r.threw : r && r.ok === true ? 'ok' + (r.replayed ? ' replayed' : '') : r && r.error);

async function listed(w, u, piece, slot = 0) {
  const r = await list(w.X, u, slot, piece, w.ask);
  if (!r || r.ok !== true) throw harness('the list answered ' + js(r).slice(0, 200));
  return r.listed.listing_id;
}
/* five of one good of S's Storage on the Weighhouse, at the store's price */
async function stackListed(w) {
  const it = (await w.db.query('select item_id, floor_each::bigint f from public.hr_market_items where listable and floor_each >= 100 order by floor_each, item_id limit 1')).rows[0];
  await w.db.query('insert into public.account_bank as b (user_id, item_id, qty) values ($1, $2, 5) on conflict (user_id, item_id) do update set qty = 5', [S, it.item_id]);
  const r = await press(w.X, null, "select public.hr_market_list($1::uuid, 0, null, $2::uuid, 'storage', $3, 5, $4::bigint)", [S, idem(), it.item_id, String(it.f)]);
  if (!r || r.ok !== true) throw harness('the stack list answered ' + js(r).slice(0, 200));
  return { id: r.listed.listing_id, item: it.item_id, each: Number(it.f) };
}

/* five of one good in S's and B's Storage, at its floor; and D's resting order for `qty` of it at that price, its gold held */
async function goods(w) {
  const it = (await w.db.query('select item_id, floor_each::bigint f from public.hr_market_items where listable and floor_each >= 100 order by floor_each, item_id limit 1')).rows[0];
  for (const u of [S, B]) await w.db.query('insert into public.account_bank as b (user_id, item_id, qty) values ($1, $2, 5) on conflict (user_id, item_id) do update set qty = 5', [u, it.item_id]);
  return { item: it.item_id, each: Number(it.f) };
}
async function ordered(w, g, qty) {
  const r = await wantPlace(w.X, D, g.item, qty, g.each);
  if (!r || r.ok !== true || !r.wanted || !r.wanted.id) throw harness('the order answered ' + js(r).slice(0, 200));
  return r.wanted.id;
}
const netOf = (w, gross) => gross - Math.floor(gross * w.bp / 10000);

/* until pg_stat_activity shows this press parked on a lock (true), or it answered first (false) */
async function parked(w, c, promise, ms = 15000) {
  let done = false;
  promise.then(() => { done = true; }, () => { done = true; });
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (done) return false;
    const r = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (r && r.t === 'Lock') return true;
    await sleep(25);
  }
  throw harness('a press neither parked nor answered within ' + ms + ' ms');
}
/* THE RACE: the gate takes what the presses meet, each press starts once the one before it is parked, `during` runs while they wait, the
   gate lets go. Answers each press's own answer ({ threw } for one that raised) and whether every press parked. */
async function race(w, hold, presses, during) {
  await w.db.query('delete from public.hr_rate_counters');
  await w.gate.exec('begin');
  for (const [sql, p] of hold) await w.gate.query(sql, p);
  const runs = []; const at = [];
  for (const [c, f] of presses) {
    const p = f(c).catch((e) => ({ threw: String(e && e.message).slice(0, 160) }));
    runs.push(p); at.push(await parked(w, c, p));
  }
  const mid = during ? await during() : null;
  await w.gate.exec('commit');
  const r = await Promise.race([Promise.all(runs), sleep(30000).then(() => null)]);
  if (!r) return { r: [{ threw: 'never answered' }], open: at.every(Boolean), mid };
  return { r, open: at.every(Boolean), mid };
}
const LISTING = 'select 1 from public.market_piece_listings where id = $1 for update';
const ORDER = 'select 1 from public.market_wanted where id = $1 for update';
const DEPOT = "select pg_advisory_xact_lock(hashtextextended('hr:depot:' || $1::text, 0))";
const STACK = 'select 1 from public.market_listings where id = $1 for update';
const PIECE = 'select 1 from public.trait_pieces where id = $1 for update';
const PURSE = 'select public.hr_purse_lock($1::uuid)';

/* THE WORLD'S BOOKS: three purses, the piece (owner:held:worn), the pieces listed and sold, and the good in S's, B's and D's Storage. */
const books = async (w, piece, item) => ({
  S: Number(await w.one('select public.hr_purse_of($1::uuid)', [S])), B: Number(await w.one('select public.hr_purse_of($1::uuid)', [B])), D: Number(await w.one('select public.hr_purse_of($1::uuid)', [D])),
  piece: piece ? await w.one("select case user_id when $2 then 'S' when $3 then 'B' when $4 then 'D' end || ':' || coalesce(escrow, 'free') || ':' || coalesce(worn_slot::text, '-') from public.trait_pieces where id = $1", [piece, S, B, D]) : undefined,
  listings: Number(await w.one('select count(*) from public.market_piece_listings')), sales: Number(await w.one('select count(*) from public.market_piece_sales')),
  stack: item ? js(await Promise.all([S, B, D].map((u) => w.one('select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)::int', [u, item])))) : undefined,
  left: item ? Number(await w.one('select coalesce(sum(qty), 0) from public.market_listings where item_id = $1', [item])) : undefined,
});
const moved = (a, b) => ({ S: b.S - a.S, B: b.B - a.B, D: b.D - a.D });
/* say what is wrong: the answers wanted, the gold each purse moved, the books after */
function judge(out, what, got, open, want, b0, b1, gold, after = {}) {
  if (!open) out.push(what + ': the race never opened');
  if (js(got.map(said)) !== js(want)) out.push(what + ': the two answered ' + js(got.map(said)) + ', wanted ' + js(want));
  if (gold && js(moved(b0, b1)) !== js({ S: 0, B: 0, D: 0, ...gold })) out.push(what + ': the purses moved ' + js(moved(b0, b1)) + ', wanted ' + js(gold));
  for (const [k, v] of Object.entries(after)) if (js(b1[k]) !== js(v)) out.push(what + ': ' + k + ' reads ' + js(b1[k]) + ', wanted ' + js(v));
  return out;
}

/* THE STORE'S DAY in both of S's bags: lines of two goods a town job makes, worth exactly what the store pays for them in a day */
async function storeDay(w) {
  const limit = Number(await w.one('select public.hr_store_budget_of($1::uuid)', [S]));
  const goods = (await w.db.query('select distinct r.face as item, v.unit::int as unit from public.hr_trade_recipes r join public.hr_hunt_vendor_value v on v.item_id = r.face where v.unit > 0 order by 2 desc, 1')).rows;
  const dear = goods.find((g) => /_bar$/.test(g.item)), one = goods.find((g) => g.unit === 1);
  if (!dear || !one || !(limit > 1000 && limit % dear.unit && limit / dear.unit < 1000)) throw harness('no two lines make a day of ' + limit + ' from ' + js([dear, one]));
  for (const slot of [0, 1]) for (const g of [dear, one]) await carry(w, slot, g.item, 1000);
  return { limit, one: one.item, lines: [{ item: dear.item, qty: Math.floor(limit / dear.unit) }, { item: one.item, qty: limit % dear.unit }] };
}
const carry = (w, slot, item, qty) => w.db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)
  on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [S, slot, item, qty]);
const carried = (w, slot, items) => w.one('select jsonb_agg(qty order by item_id) from public.player_inventory where user_id = $1 and slot = $2 and item_id = any($3::text[])', [S, slot, items]);
/* what the journal says S sold the store, and how much of it counts against the day */
const sold = (w) => w.one("select jsonb_build_array(count(*), sum(gold), sum((meta ->> 'town_gold')::bigint)) from public.player_ledger where user_id = $1 and intent like 'vendor\\_sell%'", [S]);

/* R5's two pulls on one piece: the list by hero 0, the other verb by hero 1 of the same account, in the order named. */
const PULLS = {
  R5lg: ['cheap', 'list', give, 'piece_escrowed', { piece: 'S:market:-', listings: 1 }],
  R5gl: ['cheap', give, 'list', 'unknown_piece', { piece: 'D:free:-', listings: 0 }],
  R5ls: ['dear', 'list', sell, 'piece_escrowed', { piece: 'S:market:-', listings: 1 }],
  R5sl: ['dear', sell, 'list', 'unknown_piece', { piece: null, listings: 0 }],
  R5lw: ['dear', 'list', wear, 'piece_escrowed', { piece: 'S:market:-', listings: 1 }],
  R5wl: ['dear', wear, 'list', 'piece_worn', { piece: 'S:free:1', listings: 0 }],
};
const pull = (id) => async (w) => {
  const [name, first, second, refusal, after] = PULLS[id];
  const piece = w.P[name]; const b0 = await books(w, piece);
  const fee = Number(await w.one('select greatest(list_fee_min, ceil($1::numeric * list_fee_bp / 10000))::bigint from public.hr_market_config', [w.ask]));
  const go = (f) => (c) => (f === 'list' ? list(c, S, 0, piece, w.ask) : f(c, piece, w.ask));
  const { r, open } = await race(w, [[PIECE, [piece]]], [[w.X, go(first)], [w.Y, go(second)]]);
  return judge([], id, r, open, ['ok', refusal], b0, await books(w, piece), { S: first === 'list' ? -fee : first === sell ? w.ask : 0 }, after);
};

const RACES = {
  R1: async (w) => {
    const id = await listed(w, S, w.P.dear); const b0 = await books(w, w.P.dear);
    const { r, open } = await race(w, [[LISTING, [id]]], [[w.X, (c) => buy(c, B, 0, id, w.ask)], [w.Y, (c) => buy(c, D, 0, id, w.ask)]]);
    return judge([], 'R1', r, open, ['ok', 'gone'], b0, await books(w, w.P.dear), { S: w.net, B: -w.ask }, { piece: 'B:free:-', listings: 0, sales: 1 });
  },
  R2: async (w) => {
    const l = await stackListed(w); const b0 = await books(w, null, l.item);
    const { r, open } = await race(w, [[STACK, [l.id]]], [[w.X, (c) => stackBuy(c, B, l.id, 5, l.each)], [w.Y, (c) => stackBuy(c, D, l.id, 5, l.each)]]);
    const b1 = await books(w, null, l.item);
    const out = judge([], 'R2', r, open, ['ok', 'gone'], b0, b1, null, { stack: js([0, 5, 0]), left: 0 });
    if (b1.D !== b0.D || b1.B - b0.B !== -5 * l.each) out.push('R2: the buyers paid ' + js(moved(b0, b1)));
    return out;
  },
  R2p: async (w) => {
    const l = await stackListed(w);
    const { r, open } = await race(w, [[STACK, [l.id]]], [[w.X, (c) => stackBuy(c, B, l.id, 3, l.each)], [w.Y, (c) => stackBuy(c, D, l.id, 3, l.each)]]);
    const out = judge([], 'R2p', r, open, ['ok', 'not_enough'], {}, await books(w, null, l.item), null, { stack: js([0, 3, 0]), left: 2 });
    if (!r[1].detail || Number(r[1].detail.available) !== 2) out.push('R2p: the second was told ' + js(r[1].detail) + ' are left, 2 are');
    return out;
  },
  R3a: async (w) => {
    const id = await listed(w, S, w.P.dear); const b0 = await books(w, w.P.dear);
    const { r, open } = await race(w, [[LISTING, [id]]], [[w.X, (c) => buy(c, B, 0, id, w.ask)], [w.Y, (c) => cancel(c, S, 0, id)]]);
    return judge([], 'R3a', r, open, ['ok', 'gone'], b0, await books(w, w.P.dear), { S: w.net, B: -w.ask }, { piece: 'B:free:-', listings: 0, sales: 1 });
  },
  R3b: async (w) => {
    const id = await listed(w, S, w.P.dear); const b0 = await books(w, w.P.dear);
    const { r, open } = await race(w, [[LISTING, [id]]], [[w.X, (c) => cancel(c, S, 0, id)], [w.Y, (c) => buy(c, B, 0, id, w.ask)]]);
    return judge([], 'R3b', r, open, ['ok', 'gone'], b0, await books(w, w.P.dear), {}, { piece: 'S:free:-', listings: 0, sales: 0 });
  },
  R3p: async (w) => {
    const l = await stackListed(w);
    const { r, open } = await race(w, [[STACK, [l.id]]], [[w.X, (c) => stackBuy(c, B, l.id, 3, l.each)], [w.Y, (c) => cancel(c, S, 0, l.id)]]);
    return judge([], 'R3p', r, open, ['ok', 'ok'], {}, await books(w, null, l.item), null, { stack: js([2, 3, 0]), left: 0 });
  },
  R4: async (w) => {
    const id = await listed(w, S, w.P.dear); const l = await stackListed(w); const b0 = await books(w, w.P.dear, l.item);
    for (const [t, x] of [['market_piece_listings', id], ['market_listings', l.id]]) await w.db.query(`update public.${t} set expires_at = clock_timestamp() + interval '4 seconds' where id = $1`, [x]);
    const sweep = (c) => press2(c, 'select public.hr_market_expire(200, null)::int');
    const { r, open, mid } = await race(w, [[PURSE, [S]]], [[w.X, (c) => buy(c, B, 0, id, w.ask)], [w.Y, (c) => stackBuy(c, D, l.id, 5, l.each)]], async () => {
      while (await w.one('select clock_timestamp() <= max(e) from (select expires_at e from public.market_piece_listings union all select expires_at from public.market_listings) q')) await sleep(100);
      const p = sweep(w.Z).catch((e) => 'threw ' + e.message);
      const stuck = await parked(w, w.Z, p);
      return { stuck, p };
    });
    const swept = await mid.p;
    const out = judge([], 'R4', r, open, ['ok', 'ok'], b0, await books(w, w.P.dear, l.item), { S: w.net + 5 * l.each - Math.floor(5 * l.each * w.bp / 10000), B: -w.ask, D: -5 * l.each },
      { piece: 'B:free:-', listings: 0, sales: 1, stack: js([0, 0, 5]), left: 0 });
    if (mid.stuck) out.push('R4: the sweep waited on a buy in flight');
    if (swept !== 0) out.push('R4: the sweep beside two buys returned ' + js(swept) + ', wanted 0');
    return out;
  },
  ...Object.fromEntries(Object.keys(PULLS).map((id) => [id, pull(id)])),
  R6: async (w) => {
    const a = await listed(w, S, w.P.dear); const b = await listed(w, S, w.P.late); const b0 = await books(w, w.P.late);
    await w.cfg('max_proceeds_per_day = ' + (2 * w.net - 1));
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => buy(c, B, 0, a, w.ask)], [w.Y, (c) => buy(c, D, 0, b, w.ask)]]);
    return judge([], 'R6', r, open, ['ok', 'market_proceeds_daily_cap'], b0, await books(w, w.P.late), { S: w.net, B: -w.ask }, { piece: 'S:market:-', listings: 1, sales: 1 });
  },
  R7: async (w) => {
    const a = await listed(w, S, w.P.dear); const b = await listed(w, S, w.P.late); const b0 = await books(w, w.P.late);
    await w.cfg('max_spend_per_day = ' + (2 * w.ask - 1));
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => buy(c, B, 0, a, w.ask)], [w.Y, (c) => buy(c, B, 1, b, w.ask)]]);
    return judge([], 'R7', r, open, ['ok', 'market_spend_daily_cap'], b0, await books(w, w.P.late), { S: w.net, B: -w.ask }, { piece: 'S:market:-', listings: 1, sales: 1 });
  },
  R8: async (w) => {
    await w.cfg('max_listings = 1');
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => list(c, S, 0, w.P.dear, w.ask)], [w.Y, (c) => list(c, S, 1, w.P.late, w.ask)]]);
    return judge([], 'R8', r, open, ['ok', 'too_many_listings'], {}, await books(w, w.P.late), null, { piece: 'S:free:-', listings: 1 });
  },
  R9: async (w) => {
    const id = await listed(w, S, w.P.dear); const key = idem(); const b0 = await books(w, w.P.dear);
    const { r, open } = await race(w, [[LISTING, [id]]], [[w.X, (c) => buy(c, B, 0, id, w.ask, key)], [w.Y, (c) => buy(c, B, 0, id, w.ask, key)]]);
    const out = judge([], 'R9', [r[0]], open, ['ok'], b0, await books(w, w.P.dear), { S: w.net, B: -w.ask }, { piece: 'B:free:-', listings: 0, sales: 1 });
    if (!['ok replayed', 'intent_in_flight', 'gone'].includes(said(r[1]))) out.push('R9: the second press of one key answered ' + js(r[1]).slice(0, 200));
    const again = await buy(w.X, B, 0, id, w.ask, key);
    if (said(again) !== 'ok replayed' || !again.bought || again.bought.piece !== w.P.dear) out.push('R9: one key asked again answered ' + js(again).slice(0, 200));
    if (js(moved(b0, await books(w, w.P.dear))) !== js({ S: w.net, B: -w.ask, D: 0 })) out.push('R9: the ask-again moved gold');
    return out;
  },
  R10: async (w) => {
    const mine = await listed(w, S, w.P.dear); const theirs = await listed(w, B, w.P.bs); const b0 = await books(w, w.P.dear);
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => buy(c, S, 1, theirs, w.ask)], [w.Y, (c) => buy(c, B, 1, mine, w.ask)]]);
    return judge([], 'R10', r, open, ['ok', 'ok'], b0, await books(w, w.P.dear), { S: w.net - w.ask, B: w.net - w.ask }, { piece: 'B:free:-', listings: 0, sales: 2 });
  },
  R11: async (w) => {
    const id = await listed(w, S, w.P.dear); const b0 = await books(w, w.P.dear);
    const { r, open } = await race(w, [['select public.hr_hunt_lock($1::uuid, 0)', [S]]], [[w.X, (c) => buy(c, B, 0, id, w.ask)]]);
    const out = judge([], 'R11', r, true, ['ok'], b0, await books(w, w.P.dear), { S: w.net, B: -w.ask }, { piece: 'B:free:-', sales: 1 });
    if (open) out.push('R11: the buy waited on the seller\'s hero');
    return out;
  },
  W1: async (w) => {
    const l = await stackListed(w); const b0 = await books(w, null, l.item);
    const { r, open } = await race(w, [[STACK, [l.id]]], [[w.X, (c) => stackBuy(c, B, l.id, 5, l.each)], [w.Y, (c) => wantPlace(c, D, l.item, 5, l.each)]]);
    const b1 = await books(w, null, l.item);
    const out = judge([], 'W1', r, open, ['ok', 'ok'], b0, b1, null, { stack: js([0, 5, 0]), left: 0 });
    const o = r[1] && r[1].wanted;
    if (!o || !o.id || Number(o.qty_left) !== 5 || r[1].bought_now) out.push('W1: the order that met a bought listing answered ' + js(r[1]).slice(0, 200));
    const fee = o ? Number(o.fee) : NaN;
    if (js(moved(b0, b1)) !== js({ S: netOf(w, 5 * l.each), B: -5 * l.each, D: -(5 * l.each + fee) })) out.push('W1: the purses moved ' + js(moved(b0, b1)));
    return out;
  },
  W2: async (w) => {
    const g = await goods(w); const wid = await ordered(w, g, 3); const b0 = await books(w, null, g.item);
    const { r, open } = await race(w, [[ORDER, [wid]]], [[w.X, (c) => stackList(c, S, g.item, 3, g.each)], [w.Y, (c) => stackList(c, B, g.item, 3, g.each)]]);
    const b1 = await books(w, null, g.item);
    const out = judge([], 'W2', r, open, ['ok', 'ok'], b0, b1, null, { stack: js([2, 2, 3]), left: 3 });
    if (!r[0].sold_now || Number(r[0].sold_now.qty) !== 3 || !r[0].listed || r[0].listed.listing_id !== null) out.push('W2: the first seller answered ' + js(r[0]).slice(0, 200));
    if (r[1].sold_now || !r[1].listed || Number(r[1].listed.qty) !== 3) out.push('W2: the second seller answered ' + js(r[1]).slice(0, 200));
    const fee = r[1] && r[1].listed ? Number(r[1].listed.fee) : NaN;
    if (js(moved(b0, b1)) !== js({ S: netOf(w, 3 * g.each), B: -fee, D: 0 })) out.push('W2: the purses moved ' + js(moved(b0, b1)));
    if (Number(await w.one('select count(*) from public.market_wanted where id = $1', [wid])) !== 0) out.push('W2: the filled order still rests');
    return out;
  },
  W3: async (w) => {
    const g = await goods(w); const wid = await ordered(w, g, 3); const b0 = await books(w, null, g.item);
    const { r, open } = await race(w, [[DEPOT, [D]], [PURSE, [S]]], [[w.X, (c) => stackList(c, S, g.item, 3, g.each)], [w.Y, (c) => wantCancel(c, D, wid)]]);
    const b1 = await books(w, null, g.item);
    const out = judge([], 'W3', r, open, ['ok', 'ok'], b0, b1, null, { stack: js([2, 5, 0]), left: 3 });
    if (r[0].sold_now) out.push('W3: the seller waited out the buyer\'s Storage and filled: ' + js(r[0].sold_now));
    if (!r[1].cancelled || Number(r[1].cancelled.refunded) !== 3 * g.each) out.push('W3: the cancel answered ' + js(r[1]).slice(0, 200));
    const fee = r[0] && r[0].listed ? Number(r[0].listed.fee) : NaN;
    if (js(moved(b0, b1)) !== js({ S: -fee, B: 0, D: 3 * g.each })) out.push('W3: the purses moved ' + js(moved(b0, b1)));
    return out;
  },
  W4: async (w) => {
    const g = await goods(w); const wid = await ordered(w, g, 3); const b0 = await books(w, null, g.item);
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => stackList(c, S, g.item, 3, g.each)], [w.Y, (c) => wantCancel(c, D, wid)]]);
    const out = judge([], 'W4', r, open, ['ok', 'gone'], b0, await books(w, null, g.item), { S: netOf(w, 3 * g.each) }, { stack: js([2, 5, 3]), left: 0 });
    if (!r[0].sold_now || Number(r[0].sold_now.qty) !== 3) out.push('W4: the seller answered ' + js(r[0]).slice(0, 200));
    return out;
  },
  R12: async (w) => {
    const { limit, lines } = await storeDay(w); const items = lines.map((l) => l.item); const b0 = await books(w); const bag = await carried(w, 1, items);
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => toStore(c, 0, lines)], [w.Y, (c) => toStore(c, 1, lines)]]);
    const out = judge([], 'R12', r, open, ['ok', 'store_budget'], b0, await books(w), { S: limit });
    if (js(await sold(w)) !== js([1, limit, limit])) out.push('R12: the journal holds ' + js(await sold(w)) + ', wanted one sale of ' + limit);
    if (!r[1].detail || r[1].detail.left !== 0 || js(await carried(w, 1, items)) !== js(bag)) out.push('R12: the refused hero was told ' + js(r[1].detail) + ' and holds ' + js(await carried(w, 1, items)) + ' of ' + js(bag));
    return out;
  },
  R13: async (w) => {
    const limit = Number(await w.one('select public.hr_store_budget_of($1::uuid)', [S]));
    const row = (slot) => (c) => press2(c, `insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values ('${S}', ${slot}, 'shop', 'vendor_sell_many:1:race', ${limit}, '{"lines": {}}') returning '{"ok": true}'::jsonb`);
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, row(0)], [w.Y, row(1)]]);
    const out = judge([], 'R13', r, open, ['ok', 'threw store_budget'], {}, {}, null);
    if (js(await sold(w)) !== js([1, limit, limit])) out.push('R13: the journal holds ' + js(await sold(w)) + ', wanted one sale of ' + limit);
    return out;
  },
  R14: async (w) => {
    const { limit, one, lines } = await storeDay(w); const items = lines.map((l) => l.item); const part = 700;
    await carry(w, 1, 'rat_tail', 3);
    for (const [item, rule] of [...items.map((i) => [i, 'sell']), ['rat_tail', 'deposit']]) {
      const p = await press(w.X, S, 'select public.hr_loot_rule_set(1, $1, $2, $3::uuid)', [item, rule, idem()]);
      if (!p || p.ok !== true) throw harness('the plan for ' + item + ' answered ' + js(p));
    }
    const b0 = await books(w); const bag = await carried(w, 1, items);
    const { r, open } = await race(w, [[PURSE, [S]]], [[w.X, (c) => toStore(c, 0, [{ item: one, qty: part }])], [w.Y, (c) => press(c, S, 'select public.hr_loot_dispatch(1, $1::uuid)', [idem()])]]);
    const out = judge([], 'R14', r, open, ['ok', 'ok'], b0, await books(w), { S: part }); const d = r[1];
    const told = d.ok === true ? [d.stored.stacks, d.sold.stacks, d.sell_refused, d.store_left] : d;
    if (js(told) !== js([1, 0, 'store_budget', limit - part])) out.push('R14: Dispatch answered ' + js(told) + ', wanted ' + js([1, 0, 'store_budget', limit - part]));
    if (js(await carried(w, 1, items)) !== js(bag)) out.push('R14: the refused goods read ' + js(await carried(w, 1, items)) + ' of ' + js(bag));
    return out;
  },
};
/* as the owner, in its own transaction: the cron's sweep, a journal row written bare */
async function press2(c, sql) {
  await c.exec('begin');
  try { const r = Object.values((await c.query(sql)).rows[0])[0]; await c.exec('commit'); return r; } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}

async function runRace(id, m) {
  const w = await world(m);
  try { w.bp = Number(await w.one('select house_tax_bp from public.hr_market_config')); return await RACES[id](w); }
  catch (e) { if (e.harness) throw e; return [id + ' threw: ' + String(e && e.stack || e).slice(0, 500)]; } finally { await w.close(); }
}

async function main() {
  const wanted = (id) => !ONLY.length || ONLY.includes(id);
  if (!MUTATE) {
    let red = 0; const ids = Object.keys(RACES).filter(wanted);
    for (const id of ids) {
      const p = await runRace(id, null);
      if (p.length) { red++; for (const m of p) console.error('✗ ' + m); } else console.log('✓ ' + id);
    }
    console.log(red ? `market-race: ${red} of ${ids.length} race(s) red` : `market-race: all ${ids.length} races green, one press lands and nothing is made or lost`);
    process.exit(red || !ids.length ? 1 : 0);
  }
  let missed = 0;
  for (const [id, m] of Object.entries(CONTROLS).filter(([k]) => wanted(k))) {
    const p = await runRace(m.race, m);
    if (p.length) { console.error(`✗ the control ${id} went RED: ${p.join('; ').slice(0, 300)}`); missed++; } else console.log(`✓ control ${id}: ${m.why}`);
  }
  for (const [id, m] of Object.entries(MUTANTS).filter(([k]) => wanted(k))) {
    const p = await runRace(m.race, m);
    if (p.length) console.log(`✓ ${m.race} goes red on ${id}: ${m.why} (${p[0].slice(0, 160)})`);
    else { console.error(`✗ ${m.race} stayed GREEN on ${id}: ${m.why}`); missed++; }
  }
  console.log(missed ? `market-race --mutate: ${missed} survived or red` : `market-race --mutate: all ${Object.keys(MUTANTS).filter(wanted).length} caught, ${Object.keys(CONTROLS).filter(wanted).length} controls green`);
  process.exit(missed ? 1 : 0);
}

main().catch((e) => { console.error('market-race: HARNESS ' + String(e && e.message || e).slice(0, 800)); process.exit(2); });
