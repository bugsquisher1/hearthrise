#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/value-storm.mjs — EVERY KIND OF GOLD AND ITEM CHANGE AT ONCE, WITH RESENDS, RACES AND CUT CONNECTIONS, THEN THE BOOKS
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/value-storm.mjs [--mutate] [--only=<mutant>] [--seed=N] [--rounds=N]
//
// The race tests beside this one each hold two named presses to one named moment. This one plays them all together on PostgreSQL 17 with real
// connections and the shipped engine: Storage moves, gifts between heroes, Shop buys, sales, Market listings, buys, cancels and Wanted
// orders, Rares sold and listed, and a hunting party being saved. Every round a gate holds one kind of row until the presses are parked on
// it. Some presses are sent two or three times at once with one key, some lose their connection while they wait or after the work and
// before the commit, some lose only the answer. All of those are sent again with the same key, as the client does. Then it reads the books:
//   VS-1  nothing is negative: gold, bags, Storage, hunt bags, listings
//   VS-2  each account's gold moved by exactly the sum of its journal rows
//   VS-3  each account's items moved by exactly what its journal rows say, item by item, and what the Market moved neither grew nor shrank
//   VS-4  a key lands at most once: each verb has as many journal rows as it has keys that were answered ok
//   VS-5  a Rare is in one place: listed when it is held for the Market, held when it is listed, never worn while held, gone once it is sold
//   VS-6  a hunt's window is saved once, however many saves arrive for it, and the next one starts where it ended
//   VS-7  every key ends with an answer, no two presses deadlock, and no transaction is left open
//   VS-8  the Market makes no gold: what it took and paid across every account, with what orders hold, is its tax and its fees
// Every kind of press lands at least once: one that has not by the middle of the storm goes first in each round after it, with a Rare kept
// back for it, and a storm that still owes one plays on for a few more rounds.
// The per-minute counters are answered "allowed" here: a counter's row makes an account's presses queue, which would hide a missing lock.
// mutant-anchors: supabase/migrations/1130-keys-under-lock.sql supabase/migrations/2026-12-15-account-gold.sql supabase/migrations/2027-01-12-market-account.sql
// mutant-anchors: supabase/migrations/2027-03-21-scaled-hunts.sql supabase/migrations/1457-market-wanted.sql supabase/migrations/2027-04-27-tower-chest.sql
// mutant-anchors: supabase/migrations/1072-piece-verbs.sql
// ci-step: pg17 | Gold and items under resends, races and cut connections - the books balance (PostgreSQL 17)
// ci-run: node tests/value-storm.mjs
// ci-run: node tools/mutant-gate.mjs node tests/value-storm.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught by its own rule) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { fixture, UID } from './market-pieces-db.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { runVendorSellMany } from '../supabase/functions/hr-accrue/vendor-sell.js';
import { runShopBuy } from '../supabase/functions/hr-accrue/shop-buy.js';

const arg = (k, d) => (process.argv.find((a) => a.startsWith('--' + k + '=')) || '').slice(k.length + 3) || d;
const MUTATE = process.argv.includes('--mutate');
const ONLY = arg('only', '');
const SEED = Number(arg('seed', 1)), ROUNDS = Number(arg('rounds', 30)), LANES = 12;
const { S, B, D } = UID, TOWN = [S, B, D], HUNTERS = H.UIDS.slice(0, 2), ALL = [...TOWN, ...HUNTERS];
const GOOD = 'iron_bar', STUDS = { offer: 'supply.copper_studs', shown: 90 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x, (k, v) => (typeof v === 'bigint' ? String(v) : v));
const harness = (m) => Object.assign(new Error(m), { harness: true });
const idem = () => crypto.randomUUID();
/* the same storm for the same seed (the interleaving inside a round is still the machine's) */
function dice(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ── THE PLANTS: one body each, and the rule that must go red ── */
const MUTANTS = {
  key_forgotten: { rule: 'VS-4', why: 'a key already used reads as new, so a resend lands again',
    fn: 'public.hr_intent_replay(uuid,integer,uuid,text)', edits: [['  if p_uid is null or p_idem is null then return null; end if;\n', '  if true then return null; end if;\n']] },
  purse_from_a_stale_read: { rule: 'VS-2', why: 'the purse is written from a number read without its lock, so one of two changes is lost',
    fn: 'public.hr_purse_move(uuid,bigint,bigint)', edits: [['v := public.hr_purse_lock(p_user);', 'select w.gold into v from public.account_wallet w where w.user_id = p_user;'], ['set gold = w.gold + p_gold', 'set gold = v + p_gold']] },
  listing_unlocked: { rule: 'VS-3', why: 'two buyers read one listing without its row lock and both take it',
    fn: 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', edits: [['select * into v_row from public.market_listings where id = p_listing_id for update;', 'select * into v_row from public.market_listings where id = p_listing_id;']] },
  save_leaves_its_window_open: { rule: 'VS-6', why: 'a hunt save pays its heroes and leaves the window it paid for open',
    fn: 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', edits: [['world_swing = v_wsw,', 'world_swing = world_swing,']] },
  refund_not_journalled: { rule: 'VS-2', why: 'a cancelled Wanted order gives its gold back with no journal row',
    fn: 'public.hr_market_want_cancel(uuid,integer,uuid,uuid)', edits: [["v_w.item_id, null, v_w.held, 0, 0, 0, 0, v_purse,", "v_w.item_id, null, 0, 0, 0, 0, 0, null,"]] },
  withdraw_leaves_the_stack: { rule: 'VS-3', why: 'a withdrawal puts the goods in the bag and leaves them in Storage',
    fn: 'public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)', edits: [['set qty = qty - p_qty, updated_at = now()', 'set updated_at = now()']] },
  sold_rare_stays: { rule: 'VS-5', why: 'the store pays for a Rare and the Rare stays',
    fn: 'public.hr_piece_sell(integer,uuid,bigint,uuid)', edits: [['delete from public.trait_pieces where id = v_p.id;', 'perform 1;']] },
  buyer_pays_for_one: { rule: 'VS-8', why: 'the buyer pays for one of many and the seller is paid in full, and the journal agrees',
    fn: 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)', edits: [['hr_purse_move(v_uid, -v_gross, 0)', 'hr_purse_move(v_uid, -v_row.ask_each, 0)'], ['p_qty, -v_gross, 0, 0', 'p_qty, -v_row.ask_each, 0, 0']] },
  refund_doubled: { rule: 'VS-8', why: 'a cancelled Wanted order gives back twice what it held, and the journal agrees',
    fn: 'public.hr_market_want_cancel(uuid,integer,uuid,uuid)', edits: [['hr_purse_move(v_uid, v_w.held, 0)', 'hr_purse_move(v_uid, 2 * v_w.held, 0)'], ['v_w.item_id, null, v_w.held, 0, 0, 0, 0, v_purse,', 'v_w.item_id, null, 2 * v_w.held, 0, 0, 0, 0, v_purse,']] },
};

async function world(m) {
  const { db, name } = await bootPg({ log: (s) => console.log(s) });
  const conns = [], open = async () => { const c = await attachPg(name); conns.push(c); return c; };
  const w = { db, one: async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; }, rows: async (sql, p) => (await db.query(sql, p)).rows };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  try {
    const M = w.M = await H.loadEdge(H.ROOT);
    await fixture(db);
    w.from = Math.floor(Date.now() / 1000) * 1000 - 40 * 60000;
    const hero = { fromMs: w.from, level: 30, hp: 200, gold: 100000, inv: { cooked_shrimp: 400 }, bag: [{ item: 'cooked_shrimp', qty: 200 }] };
    await db.query('begin'); const h = await H.hunter(db, M, { fromMs: w.from, party: [hero, { ...hero, seat: 1 }] }); await db.query('commit');
    w.hunt = h;
    await db.exec("select set_config('request.jwt.claim.sub', '', false)");
    for (const u of TOWN) {
      await db.query("insert into public.account_bank as b (user_id, item_id, qty) values ($1, $2, 400) on conflict (user_id, item_id) do update set qty = 400", [u, GOOD]);
      await db.query('insert into public.player_inventory as b (user_id, slot, item_id, qty) values ($1, 0, $2, 400) on conflict (user_id, slot, item_id) do update set qty = 400', [u, GOOD]);
    }
    for (const f of await w.rows("select pg_get_functiondef(oid) d from pg_proc where proname = 'hr_rate_ok' and pronamespace = 'public'::regnamespace"))
      await db.exec(f.d.slice(0, f.d.indexOf('AS $')).replace(/LANGUAGE sql/i, 'LANGUAGE plpgsql') + 'AS $body$ begin return true; end $body$');
    if (m) await plant(db, m);
    w.open = open; w.gate = await open(); w.watch = await open(); w.lanes = []; for (let i = 0; i < LANES; i++) w.lanes.push(await open());
    w.ask = Number(await w.one('select floor_each from public.hr_market_items where item_id = $1', [GOOD])) + 1;
    w.rares = await w.rows(`select p.id, p.user_id u, b.floor_ask::bigint f from public.trait_pieces p cross join lateral public.hr_market_piece_band(p.rarity, p.item_level, p.traits) b
      where p.user_id = any($1::uuid[]) and p.worn_slot is null and p.escrow is null and p.session_id is null and p.rarity = 'rare' order by p.id`, [TOWN]);
    if (w.rares.length < 4) throw harness('only ' + w.rares.length + ' free Rares to play with');
    w.kept = { list: w.rares.pop(), sell: w.rares.pop() };   // for a press that has not landed by the middle of the storm
    return w;
  } catch (e) { await w.close(); throw e; }
}
async function plant(db, m) {
  let body = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [m.fn])).rows[0].d).split('\r').join('');
  for (const [find, repl] of m.edits) {
    if (body.split(find).length !== 2) throw harness('plant anchor not found once in ' + m.fn + ': ' + find.slice(0, 80));
    body = body.replace(find, () => repl);
  }
  await db.exec(body);
}

/* One statement in its own transaction, in the role it arrives in. cut: 'commit' = the connection dies after the work and before the
   commit; 'answer' = it commits and the answer is lost. */
async function tx(c, uid, sql, params, cut) {
  await c.exec('begin');
  try {
    if (uid) await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, js({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role ' + (uid ? 'authenticated' : 'hr_engine'));
    const { rows } = await c.query(sql, params);
    if (cut === 'commit') { await c.exec('reset role'); await c.query('select pg_terminate_backend(pg_backend_pid())'); }
    await c.exec('commit');
    if (cut === 'answer') throw new Error('answer lost');
    return rows;
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const first = (rows) => Object.values(rows[0])[0];
/* the engine's verbs: their own statements, a transaction each; the cut falls on the one that writes */
const engine = (c, cut) => async (sql, params) => tx(c, null, sql, params, /hr_apply\(/.test(sql) ? cut : null);

/* ── THE PRESSES: { verb, go(connection, key, cut) } ── */
const V = {
  bank: (u, slot, dir, qty) => ({ verb: 'bank_' + dir, go: async (c, k, cut) => first(await tx(c, u, 'select public.hr_bank_move($1::int, $2, $3::bigint, $4, $5::uuid)', [slot, GOOD, String(qty), dir, k], cut)) }),
  give: (u, slot, to, qty) => ({ verb: 'item_give', go: async (c, k, cut) => first(await tx(c, u, 'select public.hr_item_give($1::int, $2::int, $3, $4::bigint, $5::uuid)', [slot, to, GOOD, String(qty), k], cut)) }),
  shop: (u, slot, qty) => ({ verb: 'shop_buy', go: async (c, k, cut) => (await runShopBuy({ exec: engine(c, cut), user: u, slot, intentId: k, offer: STUDS.offer, qty, shown: STUDS.shown })).body }),
  sell: (u, slot, qty) => ({ verb: 'vendor_sell_many', go: async (c, k, cut) => (await runVendorSellMany({ exec: engine(c, cut), user: u, slot, intentId: k, lines: [{ item: GOOD, qty }] })).body }),
  list: (u, qty, ask) => ({ verb: 'market_list', go: async (c, k, cut) => first(await tx(c, null, "select public.hr_market_list($1::uuid, 0, null, $2::uuid, 'storage', $3, $4::bigint, $5::bigint)", [u, k, GOOD, String(qty), String(ask)], cut)) }),
  buy: (u, id, qty, ask) => ({ verb: 'market_buy', go: async (c, k, cut) => first(await tx(c, null, "select public.hr_market_buy($1::uuid, 0, null, $2::uuid, $3::uuid, $4::bigint, $5::bigint, 'storage')", [u, k, id, String(qty), String(ask)], cut)) }),
  cancel: (u, id) => ({ verb: 'market_cancel', go: async (c, k, cut) => first(await tx(c, null, 'select public.hr_market_cancel($1::uuid, 0, $2::uuid, $3::uuid)', [u, k, id], cut)) }),
  want: (u, qty, max) => ({ verb: 'market_want_place', go: async (c, k, cut) => first(await tx(c, null, 'select public.hr_market_want_place($1::uuid, 0, $2::uuid, $3, $4::bigint, $5::bigint)', [u, k, GOOD, String(qty), String(max)], cut)) }),
  unwant: (u, id) => ({ verb: 'market_want_cancel', go: async (c, k, cut) => first(await tx(c, null, 'select public.hr_market_want_cancel($1::uuid, 0, $2::uuid, $3::uuid)', [u, k, id], cut)) }),
  pieceList: (u, p) => ({ verb: 'piece_list', go: async (c, k, cut) => first(await tx(c, null, 'select public.hr_market_piece_list($1::uuid, 0, $2::uuid, $3::uuid, $4::bigint)', [u, k, p.id, String(p.f)], cut)) }),
  pieceSell: (u, p) => ({ verb: 'piece_sell', go: async (c, k, cut) => first(await tx(c, u, 'select public.hr_piece_sell(0, $1::uuid, $2::bigint, $3::uuid)', [p.id, String(p.f), k], cut)) }),
};
const KINDS = ['bank_deposit', 'bank_withdraw', 'item_give', 'shop_buy', 'vendor_sell_many', 'market_list', 'market_buy', 'market_cancel', 'market_want_place', 'market_want_cancel', 'piece_list', 'piece_sell'];
const GATES = {
  hero: ['select 1 from public.player_state where user_id = any($1::uuid[]) order by user_id, slot for update', [ALL]],
  purse: ['select 1 from public.account_wallet where user_id = any($1::uuid[]) order by user_id for update', [ALL]],
  storage: ["select pg_advisory_xact_lock(hashtextextended('hr:depot:' || u, 0)) from unnest($1::text[]) u", [ALL]],
  listing: ['select 1 from public.market_listings order by id for update', []],
  hunt: ['select 1 from public.hunt_instances order by id for update', []],
  none: null,
};

const HELD = `select u, item, sum(q)::bigint q from (
    select user_id u, item_id item, qty q from public.player_inventory union all select user_id, item_id, qty from public.account_bank union all select user_id, item_id, qty from public.player_key_ring
    union all select user_id, item_id, 1 from public.player_equipment union all select h.user_id, b.item_id, b.qty_left from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
    union all select user_id, item_id, qty from public.hunt_bag_pending) x where u = any($1::uuid[]) group by 1, 2`;
async function books(w) {
  const items = {}; for (const r of await w.rows(HELD, [ALL])) items[r.u + ' ' + r.item] = Number(r.q);
  const gold = {}; for (const r of await w.rows('select user_id u, gold from public.account_wallet where user_id = any($1::uuid[])', [ALL])) gold[r.u] = Number(r.gold);
  return { items, gold, rares: Number(await w.one('select count(*) from public.trait_pieces where user_id = any($1::uuid[])', [TOWN])), held: Number(await w.one('select coalesce(sum(held), 0) from public.market_wanted')),
    tax: Number(await w.one('select coalesce(sum(tax), 0) from public.market_sales')), listed: Number(await w.one('select coalesce(sum(qty), 0) from public.market_listings where item_id = $1', [GOOD])), mark: Number(await w.one('select coalesce(max(id), 0) from public.player_ledger')) };
}
/* What one journal row says its items did. Goods on the Market have left their owner in the journal, as an order's gold has. A moved stack is written on one side only (bank_*), and the store's supplies are eaten as bought. */
function said(l) {
  const out = {}, add = (k, n) => { out[k] = (out[k] || 0) + Number(n); }, m = l.meta || {};
  if (l.item_id && !/^(supply_buy|bank_)/.test(l.intent)) add(l.item_id, l.qty);
  for (const [k, n] of Object.entries((m.delta && m.delta.i) || {})) add(k, n);
  if (/^supply_own/.test(l.intent)) for (const [k, n] of Object.entries(m.items || {})) add(k, -n);
  return out;
}

async function storm(m, seed = SEED) {
  const w = await world(m), red = [], bad = (rule, msg) => red.push(rule + ' ' + msg);
  try {
    const rnd = dice(seed), pick = (a) => a[Math.floor(rnd() * a.length)], n = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const b0 = await books(w), keys = [], tally = { presses: 0, parked: 0, cut: 0, lost: 0, resent: 0, saves: 0, deadlocks: 0 };
    let world_ = await w.one('select world_swing from public.hunt_instances where id = (select instance_id from public.hunt_sessions where user_id = $1)', [HUNTERS[0]]);
    const flights = [];
    const send = (lane, p, key, cut) => {
      tally.presses++; if (cut) tally[cut === 'commit' ? 'cut' : 'lost']++;
      return on(lane, (c) => p.go(c, key, cut));
    };
    /* a lane whose connection died is replaced; the client library can lose the answer of a killed connection, so a lane that says nothing is dead too */
    const on = async (lane, fn) => {
      try { const r = await Promise.race([fn(w.lanes[lane]), sleep(20000).then(() => { throw new Error('no answer: the connection is gone'); })]); return r; }
      catch (e) {
        if (String(e.message) !== 'answer lost') { const old = w.lanes[lane]; w.lanes[lane] = await w.open(); Promise.resolve(old.close()).catch(() => {}); }
        if (e && e.code === '40P01') tally.deadlocks++;
        return { threw: String((e && e.message) || e).split('\n')[0], code: e && e.code };
      }
    };
    const decided = (r) => r && !r.threw && r.error !== 'intent_in_flight';
    const owed = () => KINDS.filter((v) => !keys.some((k) => k.p.verb === v && k.last && k.last.ok === true));
    for (let round = 0; round < ROUNDS || (round < ROUNDS + 12 && owed().length); round++) {
      const listings = await w.rows('select id, user_id u, qty, ask_each a from public.market_listings order by posted_at, id'), wanted = await w.rows('select id, user_id u from public.market_wanted order by id');
      const u = pick(TOWN), other = pick(TOWN.filter((x) => x !== u)), two = pick([S, B]), presses = [];
      const l = listings.length ? pick(listings) : null, x = wanted.length ? pick(wanted) : null, rare = w.rares.length ? pick(w.rares) : null;
      const menu = [() => V.bank(u, 0, pick(['deposit', 'withdraw']), n(1, 9)), () => V.bank(two, 1, 'withdraw', n(1, 9)), () => V.give(two, 0, 1, n(1, 9)), () => V.give(two, 1, 0, n(1, 9)),
        () => V.shop(u, 0, n(1, 9)), () => V.sell(u, 0, n(1, 9)), () => V.sell(other, 0, n(1, 9)), () => V.list(u, n(5, 20), w.ask + n(0, 1)), () => V.want(other, n(3, 15), w.ask + n(0, 1)),
        () => (x ? V.unwant(x.u, x.id) : V.want(u, n(3, 15), w.ask)), () => (l ? V.cancel(l.u, l.id) : V.list(other, n(5, 20), w.ask)),
        () => (rare ? (rnd() < 0.5 ? V.pieceList(rare.u, rare) : V.pieceSell(rare.u, rare)) : V.shop(other, 0, 2))];
      /* what has not landed yet goes first; a sale needs a listing and a cancelled order an open one, so without one it is made for the next round */
      const owe = { bank_deposit: () => V.bank(u, 0, 'deposit', 1), bank_withdraw: () => V.bank(u, 0, 'withdraw', 1), item_give: () => V.give(two, 0, 1, 1), shop_buy: () => V.shop(u, 0, 1), vendor_sell_many: () => V.sell(u, 0, 1),
        market_list: () => V.list(u, 5, w.ask), market_buy: () => (l ? V.buy(TOWN.find((t) => t !== l.u), l.id, Number(l.qty), Number(l.a)) : V.list(u, 5, w.ask)), market_cancel: () => (l ? V.cancel(l.u, l.id) : V.list(u, 5, w.ask)),
        market_want_place: () => V.want(u, 3, w.ask), market_want_cancel: () => (x ? V.unwant(x.u, x.id) : V.want(u, 3, w.ask - 1)), piece_list: () => V.pieceList(w.kept.list.u, w.kept.list), piece_sell: () => V.pieceSell(w.kept.sell.u, w.kept.sell) };
      if (round >= ROUNDS / 2) for (const v of owed()) presses.push(owe[v]());
      /* two buyers of one listing, when there is one: the whole stack each */
      if (l && rnd() < 0.3) presses.push(V.cancel(l.u, l.id));
      if (l && rnd() < 0.7) for (const b of TOWN.filter((t) => t !== l.u)) presses.push(V.buy(b, l.id, Number(l.qty), Number(l.a)));
      /* two heroes of one account spending the one purse, from two bags */
      if (round % 2) presses.push(V.shop(two, 0, n(1, 9)), V.shop(two, 1, n(1, 9)));
      while (presses.length < 7) presses.push(pick(menu)());
      const gate = GATES[Object.keys(GATES)[round % 6]];
      if (gate) { await w.gate.exec('begin'); await w.gate.query(gate[0], gate[1]); }
      const runs = [], sent = []; let lane = 2;   // lanes 0 and 1 are the hunt's two saves
      for (const p of presses) {
        if (lane >= LANES) break;
        const k = { key: idem(), p, answers: [] }; keys.push(k); sent.push(k);
        const copies = Math.min(LANES - lane, rnd() < 0.35 ? n(2, 3) : 1), cut = rnd() < 0.3 ? pick(['commit', 'answer']) : null;
        for (let i = 0; i < copies; i++) runs.push(send(lane++, p, k.key, i ? null : cut).then((r) => k.answers.push(r)));
      }
      /* THE HUNT: one read, two saves of what follows it (the page's and the scheduler's, five seconds apart) at once; every third round the
         first one's connection dies before its commit */
      let save = null; const to = w.from + (round + 1) * 30000, saves = [];
      const plan = await w.M.HS.readHuntSettle({ exec: H.makeExec(w.db), user: HUNTERS[0], slot: 0, grounds: H.groundsOf(w.M), atMs: to }, 'tick');
      const prop = plan.answer ? null : await w.M.HS.proposeHuntSettle(plan, plan.toMs, 0, undefined, undefined, undefined, Infinity);
      const late = prop && prop.out.accrued ? await w.M.HS.proposeHuntSettle(plan, plan.toMs - 6000, 0, undefined, undefined, undefined, Infinity) : null;
      if (prop && prop.out.accrued) {
        save = (i, cut) => on(i, (c) => w.M.HS.commitHuntSettle((sql, params) => tx(c, null, sql, params, cut), { ...(i && late.out.accrued ? late : prop).commit, project: null })).then((r) => (r && r.ok === true && r.replayed !== true ? { ...r, end: Number((i && late.out.accrued ? late : prop).commit.settle.world_swing) } : r));
        tally.saves++;
        runs.push(Promise.all([save(0, round % 3 === 2 ? 'commit' : null), save(1)]).then((r) => saves.push(...r)));
      }
      if (gate) {
        /* until nothing new parks, then two of the waiting ones lose their connection and the rest go on */
        let seen = -1; for (let i = 0; i < 40; i++) { await sleep(20); const k = Number(first((await w.watch.query("select count(*)::int from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'")).rows)); if (k === seen && i > 3) break; seen = k; }
        tally.parked += seen;
        if (round % 2) tally.cut += (await w.watch.query("select pg_terminate_backend(pid) from (select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' order by pid limit 2) q")).rows.length;
        await w.gate.exec('commit');
      }
      if (!(await Promise.race([Promise.all(runs).then(() => true), sleep(60000)]))) throw harness('round ' + round + ' never answered');
      /* sent again with the same key until it is decided, then once more: a late resend */
      await Promise.all(sent.map(async (k, j) => {
        for (let i = 0; i < 8 && (i === 0 || !decided(k.last)); i++) { k.last = await send(2 + j, k.p, k.key); tally.resent++; }
        k.answers.push(k.last);
      }));
      if (prop && prop.out.accrued) {
        const landed = saves.filter((r) => r && r.ok === true && r.replayed !== true).length;
        if (!landed) { const r = await save(0); if (r && r.ok === true) saves.push(r); }
        flights.push({ round, landed: saves.filter((r) => r && r.ok === true && r.replayed !== true).length, from: Number(prop.commit.worldSwingFrom), to: (saves.find((r) => r && r.end) || {}).end, said: saves.map((r) => (r && (r.ok === true ? (r.replayed ? 'already saved' : 'saved') : r.error || r.threw))) });
      }
    }

    /* ── THE BOOKS ── */
    const b1 = await books(w), led = await w.rows('select user_id u, intent, item_id, qty, gold, meta from public.player_ledger where id > $1 and user_id = any($2::uuid[]) order by id', [b0.mark, ALL]);
    for (const [t, c] of [['account_wallet', 'gold'], ['player_inventory', 'qty'], ['account_bank', 'qty'], ['hunt_bag', 'qty_left'], ['market_listings', 'qty'], ['market_wanted', 'held']]) {
      const k = Number(await w.one(`select count(*) from public.${t} where ${c} < 0`)); if (k) bad('VS-1', `${k} row(s) of ${t} are below zero`);
    }
    for (const u of ALL) { const moved = b1.gold[u] - b0.gold[u], rows = led.filter((l) => l.u === u).reduce((a, l) => a + Number(l.gold || 0), 0);
      if (moved !== rows) bad('VS-2', `an account's gold moved ${moved} and its journal says ${rows}`); }
    const say = {}; for (const l of led) for (const [k, q] of Object.entries(said(l))) say[l.u + ' ' + k] = (say[l.u + ' ' + k] || 0) + q;
    for (const k of new Set([...Object.keys(b0.items), ...Object.keys(b1.items), ...Object.keys(say)])) { const moved = (b1.items[k] || 0) - (b0.items[k] || 0);
      if (moved !== (say[k] || 0)) bad('VS-3', `an account's ${k.split(' ')[1]} moved ${moved} and its journal says ${say[k] || 0}`); }
    /* the good on its way through the Market: held and listed together it changes only by what the Market did not do */
    const good = (b) => b.listed + ALL.reduce((a, u) => a + (b.items[u + ' ' + GOOD] || 0), 0), others = led.filter((l) => !/^market_/.test(l.intent)).reduce((a, l) => a + (said(l)[GOOD] || 0), 0);
    if (good(b1) - good(b0) !== others) bad('VS-3', `${GOOD} held and listed together moved ${good(b1) - good(b0)}, and everything but the Market says ${others}`);
    const verbs = {}; for (const k of keys) { const v = verbs[k.p.verb] = verbs[k.p.verb] || { ok: 0, rows: 0 }; if (k.last && k.last.ok === true) v.ok++; }
    for (const l of led) { const v = verbs[rowVerb(l)]; if (v) v.rows++; }
    if (verbs.market_want_place) verbs.market_want_place.rows = new Set(led.filter((l) => /^market_(want|buy:want):/.test(l.intent)).map((l) => l.meta.wanted)).size;
    for (const [v, x] of Object.entries(verbs)) if (x.ok !== x.rows) bad('VS-4', `${v}: ${x.ok} keys were answered ok and the journal has ${x.rows}`);
    for (const k of keys) if (k.answers.some((r) => r && r.ok === true) && k.last.ok !== true) bad('VS-4', `${k.p.verb}: a key that landed was then answered ${k.last.error || k.last.threw}`);
    const stray = Number(await w.one(`select count(*) from public.trait_pieces p full join public.market_piece_listings l on l.piece_id = p.id
      where (p.escrow = 'market') is distinct from (l.id is not null) and (l.id is not null or p.escrow = 'market') or p.id is null or p.escrow is not null and p.worn_slot is not null`));
    if (stray) bad('VS-5', `${stray} Rare(s) are held for the Market and not on it, on it and not held, or worn while held`);
    /* a Rare the store bought is gone, and no other came or went */
    const sold = led.filter((l) => /^piece_sell:/.test(l.intent)).map((l) => l.intent.slice(11)), kept = Number(await w.one('select count(*) from public.trait_pieces where id::text = any($1::text[])', [sold]));
    if (kept) bad('VS-5', `${kept} Rare(s) the store paid for are still held`);
    if (b1.rares - b0.rares !== -sold.length) bad('VS-5', `the accounts' Rares moved ${b1.rares - b0.rares} and ${sold.length} were sold`);
    /* VS-8 THE MARKET MAKES NO GOLD: what it took and paid across every account, with what orders hold, is its tax and its fees */
    const mk = led.filter((l) => /^market_/.test(l.intent)), paid = mk.reduce((a, l) => a + Number(l.gold || 0), 0), fees = mk.reduce((a, l) => a + Number((l.meta && l.meta.fee) || 0), 0);
    if (paid + (b1.held - b0.held) + (b1.tax - b0.tax) + fees !== 0) bad('VS-8', `the Market's gold is off by ${paid + (b1.held - b0.held) + (b1.tax - b0.tax) + fees} (moved ${paid}, held ${b1.held - b0.held}, tax ${b1.tax - b0.tax}, fees ${fees})`);
    for (const f of flights) {
      if (f.landed !== 1) bad('VS-6', `round ${f.round}'s window was saved ${f.landed} times (${f.said.join(', ')})`);
      if (f.from !== Number(world_)) bad('VS-6', `round ${f.round}'s window starts at swing ${f.from}, the one before ended at ${world_}`);
      world_ = f.to;
    }
    if (flights.length < ROUNDS / 2) throw harness('only ' + flights.length + ' hunt windows were played');
    const open = keys.filter((k) => !decided(k.last)); if (open.length) bad('VS-7', `${open.length} key(s) have no answer, the first ${open[0].p.verb}: ${js(open[0].last).slice(0, 120)}`);
    if (tally.deadlocks) bad('VS-7', `${tally.deadlocks} press(es) ended in a deadlock`);
    const left = Number(await w.one("select count(*) from pg_stat_activity where datname = current_database() and state like 'idle in transaction%'")); if (left) bad('VS-7', `${left} transaction(s) are still open`);
    if (!red.length) for (const v of KINDS) if (!(verbs[v] || {}).ok) throw harness(v + ' never landed, so the storm did not test it: ' + js((keys.find((k) => k.p.verb === v) || { last: 'never pressed' }).last).slice(0, 200));
    return { red, note: `${tally.presses} presses of ${keys.length} keys (${tally.parked} waited on a gate, ${tally.cut} lost their connection, ${tally.lost} only their answer), ${flights.length} hunt windows, ${led.length} journal rows` };
  } finally { await w.close(); }
}
/* which verb a journal row belongs to: one row for each press that landed */
function rowVerb(l) {
  const v = String(l.intent).split(':')[0], piece = !!(l.meta && l.meta.piece);
  if (v === 'bank_give') return 'item_give';
  if (/^market_(want|buy:want):/.test(l.intent)) return null;   // orders are counted by their own id: one filled as it is placed writes only its buys
  if (v === 'market_list' && piece) return 'piece_list';
  return v;
}

async function main() {
  if (!MUTATE) {
    const { red, note } = await storm(null);
    for (const r of red.slice(0, 12)) console.error('✗ ' + r);
    console.log(red.length ? `value-storm: ${red.length} RED (seed ${SEED}; ${note})` : `value-storm: the books balance (seed ${SEED}; ${note})`);
    process.exit(red.length ? 1 : 0);
  }
  let escaped = 0;
  for (const [id, m] of Object.entries(MUTANTS)) {
    if (ONLY && ONLY !== id) continue;
    const { red } = await storm(m), hit = red.find((r) => r.startsWith(m.rule + ' '));
    if (hit) console.log(`✓ ${m.rule} goes red on ${id}: ${m.why} (${hit.slice(0, 150)})`); else { escaped++; console.error(`✗ ${m.rule} stayed green on ${id}: ${m.why} (${red.length} other red)`); }
  }
  console.log(escaped ? `value-storm --mutate: ${escaped} escaped` : 'value-storm --mutate: all caught');
  process.exit(escaped ? 1 : 0);
}
main().catch((e) => { console.error('value-storm: HARNESS ' + String((e && e.stack) || e).slice(0, 900)); process.exit(2); });
