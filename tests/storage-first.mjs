#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/storage-first.mjs — STORAGE FIRST, THEN THE STORE: EVERY START TAKES THE HUNT'S WORTH OF THE BAR'S OWN FOOD AND DRINK FROM STORAGE
//   (lane/qa15-server, 2026-12-04; QA pass 15 item 1: 20,878 pressed Turnip Juice sat in Storage while the hunt bought 4,387 Thin Turnip
//   Juice; supabase/migrations/1127-storage-first.sql).
//
//   THE SHARE IS EVEN (1197-party-storage-draw.sql, the 12-11 QA: Brenna, whose last hunt ate nothing, got none of 292 at a party start):
//   every door draws the hero's SHARE, Storage split evenly among the account's heroes in town, each up to its claim (its hunt's worth,
//   never under the line's fill mark, less its bag: tests/party-storage-draw.mjs evenOracle and claimOracle). Each arm below says so.
//   SF1-RULE   the hunt's worth (hr_hunt_draw_target) on the replayed chain: a hero with no hunt on record takes the item's kit hour (the
//              server's hr_trade_recipes.out is src/core/trades.js setGoods) a stamina hour; one whose last hunt drank 300 an hour from the
//              store takes 300 an hour of its own juice; one that drank nothing takes none; a line dry a quarter in is measured over that
//              quarter; the consumable lane caps it; a store row is never drawn; of a bar's enabled own lines the first of each kind
//              claims the hunt's worth and a later one its fill mark (hr_hunt_draw_claim)
//   SF1-DOORS  ★ the doors on a hero made by the real verb, juice and food only in Storage: the client's Enter (hr_hunt_enter, its packFor
//              bag) carries exactly its share and Storage gives exactly that, one bank_withdraw row a line; a refused start moves
//              nothing; Hunt again (hr_hunt_restart) draws again; the Carry on card's storage lines are the two heroes' SHARE of a Storage
//              short of both, and are what the press withdraws and the hunts carry
//   SF1-SHARE  four heroes, one Storage of two and a half heroes' worth, one Carry on press: Storage is SPLIT evenly among the four
//              (the oracle), never in slot order; the card and the press agree, Storage ends at 0
//   THE SHARE (lane/qa16-server, QA pass 16 item 1: Ysolde pressed 146 Turnip Juice, the party start gave all 146 to the leader Brannoc and
//   she bought 4,387 Thin Turnip Juice; Carry on gave all 150 of Pellam's Cooked Shrimp to Brannoc; 1132-storage-share.sql):
//   SF2-SPLIT  the rule (hr_hunt_draw_split, Carry on's card's split of its lines) against an oracle written here: wants that fit are
//              taken whole; a short Storage splits in proportion, the units left over by the largest remainder, then the larger want, then
//              the lower slot; never past Storage
//   SF2-PARTY  ★ THE QA REPRO, a party start of three heroes made by the real verb: Brannoc drank 100 an hour, Ysolde 300, Pellam's bar
//              drinks nothing (its drink slot off, hr_action_set_put); 146 Turnip Juice in Storage. The Start gives Brannoc and Ysolde the
//              oracle's even shares of their claims and Pellam none, Storage ends at 0, one bank_withdraw row a hero; with Ysolde leading
//              (her seat first) every hero carries exactly the same; each on a millisecond clock (PGlite's) and a microsecond one
//              (PostgreSQL 17's: a door that read this transaction's seats on the raw clock gave all 146 to the first seat there)
//   SF2-CARRY  Carry on: Brannoc's last hunt carried 150 Cooked Shrimp (its line, the whole stack) and ate 10 an hour, Ysolde ate 30; Pellam's
//              150 in Storage are split evenly, never topped up to Brannoc's line; the card, the press and the hunts agree; the card's read
//              (hr_carry_on_plan) leaves no split on its transaction
//   SF2-BOTH   BOTH PATHS, the real settle: Brannoc and Ysolde play the bags the party start drew, a party of two whose untouched bars
//              drink (the engine's Mages: at Level 3 a melee or healer seat in a party drinks nothing), the hunt viewed (10 s windows)
//              and closed (10 min windows): Ysolde drinks her own juice and buys no Thin Turnip Juice while it lasts, the paths agree.
//              CONTROL: the start order's bags (all 146 to Brannoc) make Ysolde buy the store's
//   SF1-KEY    the door only TRIES the account's Storage key, never waits for it (a party start holds its seats' play locks before the door
//              and Carry on takes the key before them: a wait could deadlock the two; PGlite is one backend, so the live body is read)
//   SF1-BOTH   BOTH PATHS, the real settle (play-ground.mjs run): the hunt bag the Enter door packed, played by a lone Level 3 Mage on its
//              untouched bar at the Mill Cellar, the hunt viewed (10 s windows) and closed (10 min windows): it drinks its own juice, buys
//              no Thin Turnip Juice, and the two paths agree. CONTROL: the bag the door packed before 1127 (no juice) buys the store's
//
//   node tests/storage-first.mjs            the guard
//   node tests/storage-first.mjs --mutate   planted SQL bodies and readings must each turn their own arm red
// ci-step: in-page-9 | Storage first - every start takes the hunt's worth of the bar's own food and drink from Storage, both paths
// ci-run: node tests/storage-first.mjs
// ci-run: node tools/mutant-gate.mjs node tests/storage-first.mjs --mutate
// mutant-anchors: none — every mutant is a live SQL body on a booted replay or a planted reading, never a file
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { withReplayMicros } from './_pglite-clock.mjs';
import { loadPlay } from './hunt-core/fixtures/play-ground.mjs';
import { evenOracle, claimOracle, claimIn } from './party-storage-draw.mjs';
import { setGoods } from '../src/core/trades.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = '00000000-0000-4000-8000-0000011270a1';
const B = '00000000-0000-4000-8000-0000011270b1';
const P = '00000000-0000-4000-8000-0000011320a1';
const Q = '00000000-0000-4000-8000-0000011320b1';
const HUNT = 'millrace_sewer';
const KIT = setGoods('drink', 'turnip_juice');
const harness = (m) => Object.assign(new Error(m), { harness: true });

/* One query's first column. */
const one = async (db, q, v = []) => Object.values((await db.query(q, v)).rows[0] || {})[0];

/* A probe account with `n` heroes made by the real verb, signed in, idle, in a transaction the caller rolls back. */
async function account(db, uid, n) {
  await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'storage-first') on conflict do nothing`, [uid]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  for (let s = 0; s < n; s++) {
    const r = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!r || (r.ok !== true && r.created !== true)) throw harness('hr_create_character refused: ' + JSON.stringify(r));
  }
  await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1`, [uid]);
}
const store = (db, uid, rows) => db.query(`insert into public.account_bank (user_id, item_id, qty, updated_at)
  select $1, k, v::bigint, now() from jsonb_each_text($2::jsonb) x(k, v) where v::bigint > 0
  on conflict (user_id, item_id) do update set qty = excluded.qty`, [uid, JSON.stringify(rows)]);
/* but for the account's first seeds, which start there (3691-seeds-to-storage.sql) */
const storageOf = async (db, uid) => (await one(db, 'select coalesce(jsonb_object_agg(item_id, qty), \'{}\') from public.account_bank where user_id = $1 and not public.hr_is_seed(item_id)', [uid])) || {};
const huntBagOf = async (db, uid, slot) => (await one(db, `select coalesce(jsonb_object_agg(b.item_id, b.qty_loaded), '{}') from public.hunt_bag b
  join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and h.slot = $2 and h.ended_at is null`, [uid, slot])) || {};
const target = (db, uid, slot, item, ms) => one(db, 'select public.hr_hunt_draw_target($1, $2, $3, $4)::int', [uid, slot, item, ms]);
const free = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
const closeAll = async (db, uid) => {
  await db.query(`select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [uid]);
  await db.query(`update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = $1 and ended_at is not null`, [uid]);
};

/** THE SHARE'S ORACLE (1132-storage-share.sql's rule, written again here): `wants` { slot: { item: n } }, `stock` { item: n } ->
    { slot: { item: share } } for every slot. Wants that fit are taken whole; else floor(S x want / total) each and the units left over
    one each by the largest remainder, then the larger want, then the lower slot. */
export function splitOracle(wants, stock) {
  const out = Object.fromEntries(Object.keys(wants).map((s) => [s, {}]));
  const items = [...new Set(Object.values(wants).flatMap((w) => Object.keys(w || {})))];
  for (const item of items) {
    const rows = Object.entries(wants).map(([s, w]) => ({ s, w: Math.floor(Number((w || {})[item]) || 0) })).filter((r) => r.w >= 1);
    const S = Math.max(0, Math.floor(Number(stock[item]) || 0)), T = rows.reduce((a, r) => a + r.w, 0);
    if (T <= S) { for (const r of rows) out[r.s][item] = r.w; continue; }
    for (const r of rows) { r.base = Math.floor((S * r.w) / T); r.rem = (S * r.w) % T; }
    let spare = S - rows.reduce((a, r) => a + r.base, 0);
    for (const r of [...rows].sort((a, b) => b.rem - a.rem || b.w - a.w || Number(a.s) - Number(b.s))) {
      if (r.rem > 0 && spare > 0) { r.base += 1; spare -= 1; }
    }
    for (const r of rows) if (r.base > 0) out[r.s][item] = r.base;
  }
  return out;
}
/* What the server's Carry on card asks for a hero (hr_hunt_draw_wants: since 1197 the hero's share, the number its door draws). */
const wantsOf = (db, uid, slot) => one(db, `select public.hr_hunt_draw_wants($1, $2, public.hr_stamina_of($1, $2, now()),
  coalesce((select jsonb_object_agg(item_id, least(qty, 100000)) from public.player_inventory where user_id = $1 and slot = $2 and qty > 0), '{}'))`, [uid, slot]);
/* Each hero's claim inputs for `item` (its hunt's worth, the fill mark, its bag), by slot, as the server holds them, and the even shares
   of `stock` they make (1197-party-storage-draw.sql's rule, the oracle tests/party-storage-draw.mjs writes). */
async function insOf(db, uid, slots, item) {
  const out = {};
  for (const s of slots) out[s] = await claimIn(db, uid, s, item);
  return out;
}
const evenShares = (ins, stock) => evenOracle(Object.fromEntries(Object.entries(ins || {}).map(([s, x]) => [s, claimOracle(x)])), stock);
const claimsOf = (ins) => Object.fromEntries(Object.entries(ins || {}).map(([s, x]) => [s, claimOracle(x)]));

/** THE READINGS, all on one replay in one rolled-back transaction. */
export async function readings(db) {
  const out = { rule: {}, doors: {}, share: {} };
  out.door = String(await one(db, `select replace(pg_get_functiondef('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure), chr(13), '')`));
  await db.exec('begin');
  try {
    await account(db, A, 2);
    const ms = Number(await one(db, 'select public.hr_stamina_of($1, 0, now())', [A]));
    /* SF1-RULE */
    const r = out.rule;
    r.ms = ms;
    r.kitHour = await target(db, A, 0, 'turnip_juice', 3600000);
    r.kitDay = await target(db, A, 0, 'turnip_juice', ms);
    r.store = await target(db, A, 0, 'thin_turnip_juice', 3600000);
    /* the bar's own lines (hr_hunt_draw_claim, 1197; 1127's hr_hunt_draw_items before it): a store row, a second food, a slot off */
    r.items = await one(db, `select public.hr_hunt_draw_claim($1, 0, $2::jsonb, array['salted_shrimp', 'cooked_shrimp', 'cooked_trout', 'carrot_juice', 'turnip_juice'])`, [A, JSON.stringify([
      { id: 'a', action: { type: 'consume', id: 'salted_shrimp' }, conditions: [] }, { id: 'b', action: { type: 'consume', id: 'cooked_shrimp' }, conditions: [] },
      { id: 'c', action: { type: 'consume', id: 'cooked_trout' }, conditions: [] }, { id: 'd', enabled: false, action: { type: 'consume', id: 'carrot_juice' }, conditions: [] },
      null, { id: 'e', action: { type: 'consume', id: 'turnip_juice' }, conditions: [] }])]);
    r.itemsIn = { cooked_shrimp: await claimIn(db, A, 0, 'cooked_shrimp'), cooked_trout: await claimIn(db, A, 0, 'cooked_trout'), turnip_juice: await claimIn(db, A, 0, 'turnip_juice') };
    await free(db, A);
    const e1 = await one(db, `select public.hr_hunt_enter(1, $1, '[]'::jsonb, 0, null, gen_random_uuid())`, [HUNT]);
    if (!e1 || e1.ok !== true) throw harness('hero 1 enter refused: ' + JSON.stringify(e1));
    const s1 = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [A]);
    await closeAll(db, A);
    await db.query(`update public.hunt_session_tally set paid_ms = 3600000, supplies = '{"cooked_shrimp": 40}', bought = '{"thin_turnip_juice": 300}' where session_id = $1`, [s1]);
    r.store300 = await target(db, A, 1, 'turnip_juice', 7200000);
    r.store300food = await target(db, A, 1, 'cooked_shrimp', 3600000);
    /* a hero that drank 3,000 an hour wants more in ten hours than the lane lets any hunt spend */
    await db.query(`update public.hunt_session_tally set bought = '{"thin_turnip_juice": 3000}' where session_id = $1`, [s1]);
    r.lane = await target(db, A, 1, 'turnip_juice', 36000000);
    r.laneMs = Number(await one(db, `select ms from public.hr_hunt_lanes where lane = 'consumable' and active`));
    await db.query(`update public.hunt_session_tally set bought = '{}' where session_id = $1`, [s1]);
    r.none = await target(db, A, 1, 'turnip_juice', 3600000);
    await db.query(`update public.hunt_session_tally set supplies = '{"turnip_juice": 50}' where session_id = $1`, [s1]);
    await db.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      select $1, $2, 1, 'slot_dry', hunt_from + interval '15 minutes', '{"item": "turnip_juice"}' from public.hunt_sessions where id = $1`, [s1, A]);
    r.dry = await target(db, A, 1, 'turnip_juice', 3600000);
    await db.query('delete from public.hunt_sessions where user_id = $1 and slot = 1', [A]);

    /* SF1-DOORS: the client's Enter, juice and food only in Storage */
    const d = out.doors;
    await store(db, A, { turnip_juice: 20878, cooked_shrimp: 500 });
    d.held = await one(db, `select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and slot = 0
      and item_id in ('turnip_juice', 'cooked_shrimp')`, [A]);
    d.want = { turnip_juice: await target(db, A, 0, 'turnip_juice', ms), cooked_shrimp: await target(db, A, 0, 'cooked_shrimp', ms) };
    /* both heroes are in town: each door's share is of the two (1197) */
    d.ins = { turnip_juice: await insOf(db, A, [0, 1], 'turnip_juice'), cooked_shrimp: await insOf(db, A, [0, 1], 'cooked_shrimp') };
    await free(db, A);
    d.enter = await one(db, `select public.hr_hunt_enter(0, $1, public.hr_hunt_saved_bag($2, 0), 0, null, gen_random_uuid())`, [HUNT, A]);
    d.bag = await huntBagOf(db, A, 0);
    d.storage = await storageOf(db, A);
    d.ledger = (await db.query(`select item_id, qty from public.player_ledger where user_id = $1 and slot = 0 and intent = 'bank_withdraw' order by item_id`, [A])).rows
      .map((x) => [x.item_id, Number(x.qty)]);
    /* a refused start (hours out of range) moves nothing */
    await closeAll(db, A);
    const before = await storageOf(db, A);
    await free(db, A);
    d.refused = await one(db, `select public.hr_hunt_enter(1, $1, '[]'::jsonb, 0, 999, gen_random_uuid())`, [HUNT]);
    d.refusedMoved = JSON.stringify(await storageOf(db, A)) !== JSON.stringify(before);
    /* Hunt again: the bag came home whole; Storage tops it up again only past what it holds now */
    await db.query(`delete from public.player_inventory where user_id = $1 and item_id in ('turnip_juice', 'cooked_shrimp')`, [A]);
    await store(db, A, { turnip_juice: 20878, cooked_shrimp: 500 });
    const last = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 order by entered_at desc, id limit 1', [A]);
    d.againIns = await insOf(db, A, [0, 1], 'turnip_juice');
    await free(db, A);
    d.again = await one(db, 'select public.hr_hunt_restart(0, $1, gen_random_uuid())', [last]);
    d.againBag = await huntBagOf(db, A, 0);
    /* Carry on: the card's lines are the press's and the hunt's */
    await closeAll(db, A);
    await db.query(`delete from public.player_inventory where user_id = $1 and item_id in ('turnip_juice', 'cooked_shrimp')`, [A]);
    await db.query('delete from public.account_bank where user_id = $1', [A]);
    await store(db, A, { turnip_juice: d.want.turnip_juice + 7 });
    await db.query(`insert into public.hero_plans (user_id, slot, hunt_id, updated_at) values ($1, 1, $2, now())
      on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = excluded.updated_at`, [A, HUNT]);
    d.planWants = { 0: await wantsOf(db, A, 0), 1: await wantsOf(db, A, 1) };
    d.planIns = await insOf(db, A, [0, 1], 'turnip_juice');
    d.planStock = { turnip_juice: d.want.turnip_juice + 7 };
    d.plan = await one(db, 'select public.hr_carry_on_plan_of($1, array[0, 1])', [A]);
    await free(db, A);
    d.press = await one(db, 'select public.hr_carry_on(array[0, 1], $1, gen_random_uuid()) - \'envelopes\'', [Number(d.plan.gold)]);
    d.pressBags = [await huntBagOf(db, A, 0), await huntBagOf(db, A, 1)];
    d.pressStorage = await storageOf(db, A);
  } finally { await db.exec('rollback'); }

  /* SF1-SHARE: four heroes, one Storage, one press */
  await db.exec('begin');
  try {
    await account(db, B, 4);
    const ms = Number(await one(db, 'select public.hr_stamina_of($1, 0, now())', [B]));
    const w = await target(db, B, 0, 'turnip_juice', ms);
    const s = out.share;
    s.worth = w;
    s.stock = Math.floor(w * 2.5);
    await store(db, B, { turnip_juice: s.stock });
    for (let slot = 0; slot < 4; slot++) {
      await db.query(`insert into public.hero_plans (user_id, slot, hunt_id, updated_at) values ($1, $2, $3, now())
        on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = excluded.updated_at`, [B, slot, HUNT]);
    }
    s.wants = {};
    for (let slot = 0; slot < 4; slot++) s.wants[slot] = await wantsOf(db, B, slot);
    s.ins = await insOf(db, B, [0, 1, 2, 3], 'turnip_juice');
    s.plan = await one(db, 'select public.hr_carry_on_plan_of($1, null)', [B]);
    await free(db, B);
    s.press = await one(db, 'select public.hr_carry_on(null, $1, gen_random_uuid()) - \'envelopes\'', [Number(s.plan.gold)]);
    s.bags = [];
    for (let slot = 0; slot < 4; slot++) s.bags.push(await huntBagOf(db, B, slot));
    s.storage = await storageOf(db, B);
  } finally { await db.exec('rollback'); }
  return out;
}

/* THE CLOCK (lane/set-reds-1206a; GitHub run 47459296289: the §4 QA repro of 1132 gave all 146 to the first seat on PostgreSQL 17 and on
   every UTC midnight replay arm, green here). hunt_sessions keeps whole milliseconds (hr_hunt_clock_ms cuts entered_at as it is written);
   PostgreSQL 17 serves now() to the microsecond; every replay here does too since lane/us-clock-replay (tests/_pglite-clock.mjs).
   On a microsecond clock a seat this transaction entered reads entered_at before now(), so a door that told "this transaction's"
   seats apart on the raw clock took the party for one already hunting and drew its hero's whole want. Every party start here runs on
   both clocks: `ms` (every reading on its millisecond, PGlite's own before that lane) and `us` (every reading 437 µs into its
   millisecond, PostgreSQL 17's case); the reading carries now()'s microseconds so a clock that never reached the database is a
   harness red. */
const CLOCKS = { ms: 0, us: 437 };
const onClock = (clock, fn) => withReplayMicros(CLOCKS[clock], fn);

/* Each hero's last hunt, an hour long, spent `per[slot]` of the kind `use` names ({ bought: id } a store row, { own: id } its own item),
   home and an hour back: hr_hunt_draw_target reads that hunt as the hero's use. */
async function lastHunts(db, uid, per, use) {
  for (let slot = 0; slot < per.length; slot++) {
    await free(db, uid);
    const e = await one(db, `select public.hr_hunt_enter($1, $2, public.hr_hunt_saved_bag($3, $1), 0, null, gen_random_uuid())`, [slot, HUNT, uid]);
    if (!e || e.ok !== true) throw harness('hero ' + slot + ' enter refused: ' + JSON.stringify(e));
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [uid, slot]);
    await closeAll(db, uid);
    await db.query(`update public.hunt_session_tally set paid_ms = 3600000, supplies = $2::jsonb, bought = $3::jsonb where session_id = $1`,
      [sid, JSON.stringify(use.own ? { [use.own]: per[slot] } : {}), JSON.stringify(use.bought ? { [use.bought]: per[slot] } : {})]);
  }
}
/* A hero whose bar drinks nothing: its own bar saved with the drink slot off (hr_action_set_options, the Setup in use). */
async function noDrink(db, uid, slot) {
  /* the juice's place shows only while the account holds Turnip Juice (1180-starter-bar-usable.sql), so the hero holds one while its bar is
     read and saved: the saved bar keeps the drink slot, turned OFF, the case the draw must skip (a bar saved with that place empty names no
     drink at all, and the "drink slot turned off still draws" mutant had nothing to draw: lane/release-batch-1206) */
  await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'turnip_juice', 1)
    on conflict (user_id, slot, item_id) do update set qty = public.player_inventory.qty + 1`, [uid, slot]);
  const slots = (await one(db, 'select public.hr_hunt_settings_view($1, $2)->\'slots\'', [uid, slot])) || [];
  /* the bar as the hero would save it: the projection's own keys off (hr_hunt_slot_check takes only these) */
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  const saved = slots.map((s) => (s && typeof s === 'object' ? { ...pick(s, ['id', 'conditions', 'join', 'enabled', 'ignore']),
    action: pick(s.action || {}, ['type', 'id', 'store', 'own', 'onEmpty']) } : s));
  const off = saved.map((s) => (s && s.action && s.action.type === 'consume' && s.action.id === 'turnip_juice' ? { ...s, enabled: false } : s));
  if (JSON.stringify(off) === JSON.stringify(saved)) throw harness('hero ' + slot + '\'s bar names no Turnip Juice to turn off: ' + JSON.stringify(slots).slice(0, 300));
  await free(db, uid);
  const r = await one(db, 'select public.hr_action_set_options($1, public.hr_hunt_active_set($2, $1), $3::jsonb, gen_random_uuid())', [slot, uid, JSON.stringify({ slots: off })]);
  if (!r || r.ok !== true) throw harness('hr_action_set_options refused: ' + JSON.stringify(r));
  await db.query(`delete from public.player_inventory where user_id = $1 and slot = $2 and item_id = 'turnip_juice' and qty = 1`, [uid, slot]);
  await db.query(`update public.player_inventory set qty = qty - 1 where user_id = $1 and slot = $2 and item_id = 'turnip_juice' and qty > 1`, [uid, slot]);
}

/** SF2's READINGS: the rule on fixed wants, the QA's party start in both seat orders, and Carry on's food; each its own rolled-back
    transaction. */
export async function shareReadings(db) {
  const out = { split: [], party: [], carry: {} };
  /* SF2-SPLIT: the server's split of fixed wants over Storage the probe sets */
  const cases = [
    [{ 0: { turnip_juice: 100, cooked_shrimp: 40 }, 1: { turnip_juice: 300 }, 2: {} }, { turnip_juice: 146, cooked_shrimp: 1000 }],
    [{ 2: { turnip_juice: 70 }, 0: { turnip_juice: 70 }, 1: { turnip_juice: 70 } }, { turnip_juice: 146 }],
    [{ 0: { turnip_juice: 1 }, 3: { turnip_juice: 5 } }, { turnip_juice: 4 }],
    [{ 0: { turnip_juice: 7 }, 1: { turnip_juice: 9 } }, {}],
    [{ 0: { turnip_juice: 50 }, 1: { turnip_juice: 96 } }, { turnip_juice: 146 }],
  ];
  await db.exec('begin');
  try {
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [P]);
    for (const [wants, stock] of cases) {
      await db.query('delete from public.account_bank where user_id = $1', [P]);
      await store(db, P, stock);
      out.split.push({ wants, stock, got: await one(db, `select public.hr_hunt_draw_split($1, $2::jsonb, '{}'::jsonb)`, [P, JSON.stringify(wants)]) });
    }
  } finally { await db.exec('rollback'); }

  /* SF2-PARTY: Brannoc (0) 100 an hour from the store, Ysolde (1) 300, Pellam (2) a bar that drinks nothing; once with Brannoc leading
     (seat order 0, 1, 2) and once with Ysolde leading (1, 0, 2), each on both clocks (CLOCKS) */
  for (const clock of Object.keys(CLOCKS)) for (const lead of [0, 1]) await onClock(clock, async () => {
    await db.exec('begin');
    try {
      const usOfNow = Number(await one(db, 'select (extract(microseconds from now())::bigint % 1000)::int'));
      await account(db, P, 3);
      await db.query(`delete from public.player_inventory where user_id = $1 and item_id = 'turnip_juice'`, [P]);
      await lastHunts(db, P, [100, 300, 50], { bought: 'thin_turnip_juice' });
      await noDrink(db, P, 2);
      const order = lead === 0 ? [0, 1, 2] : [1, 0, 2];
      for (const s of order.slice(1)) {
        await free(db, P);
        const r = await one(db, 'select public.hr_hunt_party_invite_own($1, $2, gen_random_uuid())', [order[0], s]);
        if (!r || r.ok !== true) throw harness('the own invite refused: ' + JSON.stringify(r));
      }
      await store(db, P, { turnip_juice: 146 });
      const wants = { 0: await wantsOf(db, P, 0), 1: await wantsOf(db, P, 1), 2: await wantsOf(db, P, 2) };
      const ins = await insOf(db, P, [0, 1], 'turnip_juice');
      await free(db, P);
      const start = await one(db, 'select public.hr_hunt_party_start($1, $2, gen_random_uuid())', [order[0], HUNT]);
      const seats = (await db.query(`select h.slot, h.seat from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null order by h.seat`, [P])).rows.map((x) => x.slot);
      const bags = [await huntBagOf(db, P, 0), await huntBagOf(db, P, 1), await huntBagOf(db, P, 2)];
      const ledger = (await db.query(`select slot, qty from public.player_ledger where user_id = $1 and intent = 'bank_withdraw' and item_id = 'turnip_juice' order by slot`, [P])).rows
        .map((x) => [x.slot, Number(x.qty)]);
      out.party.push({ clock, usOfNow, lead, seats, wants, ins, start: start && { ok: start.ok, error: start.error, entered: start.entered }, bags,
        storage: await storageOf(db, P), ledger });
    } finally { await db.exec('rollback'); }
  });

  /* SF2-CARRY: Brannoc (0) went out on 150 Cooked Shrimp (his line: the whole stack) and ate 10 an hour, Ysolde (1) ate 30; Pellam's 150
     wait in Storage, the bags hold none */
  const c = out.carry;
  await db.exec('begin');
  try {
    await account(db, Q, 2);
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'cooked_shrimp', 150)
      on conflict (user_id, slot, item_id) do update set qty = 150`, [Q]);
    await lastHunts(db, Q, [10, 30], { own: 'cooked_shrimp' });
    c.line = Number(await one(db, `select b.qty_loaded from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
      where h.user_id = $1 and h.slot = 0 and b.item_id = 'cooked_shrimp' order by h.entered_at desc limit 1`, [Q]));
    await db.query(`delete from public.player_inventory where user_id = $1 and item_id = 'cooked_shrimp'`, [Q]);
    await store(db, Q, { cooked_shrimp: 150 });
    c.wants = { 0: await wantsOf(db, Q, 0), 1: await wantsOf(db, Q, 1) };
    c.ins = await insOf(db, Q, [0, 1], 'cooked_shrimp');
    c.plan = await one(db, 'select public.hr_carry_on_plan_of($1, array[0, 1])', [Q]);
    await free(db, Q);
    c.press = await one(db, 'select public.hr_carry_on(array[0, 1], $1, gen_random_uuid()) - \'envelopes\'', [Number(c.plan.gold)]);
    c.bags = [await huntBagOf(db, Q, 0), await huntBagOf(db, Q, 1)];
    c.storage = await storageOf(db, Q);
    /* the card's READ leaves no split on its transaction (only a press decides): home again, two heroes the card would send */
    await closeAll(db, Q);
    await free(db, Q);
    c.read = await one(db, 'select public.hr_carry_on_plan(array[0, 1])');
    c.after = JSON.parse((await one(db, `select coalesce(nullif(current_setting('hr.depot_share', true), ''), '{}')`)) || '{}');
  } finally { await db.exec('rollback'); }
  return out;
}

const juiceOf = (lines) => ((lines || []).find((l) => l && l.item === 'turnip_juice') || { qty: 0 }).qty;

export function ruleRed(r) {
  const out = [];
  if (KIT < 2) out.push(`SF1-RULE CONTROL: the drink kit reads ${KIT}`);
  if (r.kitHour !== KIT) out.push(`SF1-RULE a hero with no hunt on record takes ${r.kitHour} Turnip Juice an hour, the kit (setGoods) is ${KIT}`);
  if (r.kitDay !== Math.ceil((KIT * r.ms) / 3600000)) out.push(`SF1-RULE a hero with no hunt takes ${r.kitDay} for its ${r.ms} ms of stamina, want ${Math.ceil((KIT * r.ms) / 3600000)}`);
  if (r.store !== 0) out.push(`SF1-RULE a store row is drawn: ${r.store}`);
  /* the first own line of each kind claims its hunt's worth, a later one its fill mark; a store row and a slot off claim nothing */
  const fill = Math.floor(600000 / r.laneMs) + 1;
  const wantItems = { cooked_shrimp: claimOracle(r.itemsIn.cooked_shrimp), cooked_trout: claimOracle({ ...r.itemsIn.cooked_trout, target: 0 }),
    turnip_juice: claimOracle(r.itemsIn.turnip_juice) };
  const gotItems = Object.fromEntries(Object.keys(r.items || {}).sort().map((k) => [k, Number(r.items[k])]));
  if (JSON.stringify(gotItems) !== JSON.stringify(wantItems) || !(r.itemsIn.cooked_trout.fill === fill) || !(wantItems.cooked_trout > 0)) {
    out.push('SF1-RULE the bar\'s own lines claim ' + JSON.stringify(r.items) + ', want ' + JSON.stringify(wantItems));
  }
  if (r.store300 !== 600) out.push(`SF1-RULE a hero whose last hunt bought 300 Thin Turnip Juice an hour takes ${r.store300} of its own for two hours, want 600`);
  if (r.store300food !== 40) out.push(`SF1-RULE ...and ${r.store300food} food for an hour after eating 40 an hour, want 40`);
  const lane = Math.floor(36000000 / r.laneMs) + 1;
  if (!(lane < 30000) || r.lane !== lane) out.push(`SF1-RULE ten hours at 3,000 an hour take ${r.lane}, want the lane's ${lane}`);
  if (r.none !== 0) out.push(`SF1-RULE a hero that drank nothing last hunt takes ${r.none} juice`);
  if (r.dry !== 200) out.push(`SF1-RULE a line dry a quarter in (50 drunk) takes ${r.dry} an hour, want 200`);
  return out;
}

export function doorsRed(d) {
  const out = [];
  const STOCK = { turnip_juice: 20878, cooked_shrimp: 500 };
  /* hero 0's share of each (1197): both heroes are in town and claim; the 500 food is short of the two, the juice is not */
  const want = (id) => (evenShares((d.ins || {})[id], STOCK[id])[0] || 0);
  if (!d.enter || d.enter.ok !== true) return ['SF1-DOORS harness: the Enter was refused ' + JSON.stringify(d.enter)];
  if (!(want('turnip_juice') > 0)) out.push('SF1-DOORS CONTROL: the hunt\'s worth of juice is ' + want('turnip_juice'));
  const foodClaims = claimsOf((d.ins || {}).cooked_shrimp);
  if (!(foodClaims[0] + foodClaims[1] > 500 && want('cooked_shrimp') < foodClaims[0])) out.push('SF1-DOORS CONTROL: the food claims ' + JSON.stringify(foodClaims) + ' leave 500 unshort');
  for (const id of ['turnip_juice', 'cooked_shrimp']) {
    const carried = ((d.held || {})[id] || 0) + want(id);
    if ((d.bag[id] || 0) !== carried) out.push(`SF1-DOORS Enter: the hunt carries ${d.bag[id] || 0} ${id}, want ${carried} (the bag's ${(d.held || {})[id] || 0} + Storage's ${want(id)})`);
    if ((d.storage[id] || 0) !== (id === 'turnip_juice' ? 20878 : 500) - want(id)) out.push(`SF1-DOORS Enter: Storage keeps ${d.storage[id] || 0} ${id}`);
  }
  const led = JSON.stringify(d.ledger), wantLed = JSON.stringify(['cooked_shrimp', 'turnip_juice'].filter((id) => want(id) > 0).map((id) => [id, want(id)]));
  if (led !== wantLed) out.push(`SF1-DOORS Enter: the journal reads ${led}, want one bank_withdraw a line ${wantLed}`);
  if (!d.refused || d.refused.ok === true || d.refusedMoved) out.push('SF1-DOORS a refused start answered ' + JSON.stringify(d.refused) + (d.refusedMoved ? ' and moved Storage' : ''));
  const again = evenShares(d.againIns, 20878)[0] || 0;
  if (!d.again || d.again.ok !== true || (d.againBag.turnip_juice || 0) !== again) {
    out.push(`SF1-DOORS Hunt Again carries ${JSON.stringify(d.againBag)} (answered ${JSON.stringify(d.again && d.again.error)}), want its share ${again} juice`);
  }
  /* the card: Storage (hero 0's worth + 7) short of both heroes' claims is SPLIT evenly between them (1197), not hero 0's worth and the 7 left */
  const card = (d.plan && d.plan.heroes) || [];
  const even = evenShares(d.planIns, (d.planStock || {}).turnip_juice);
  const wantCard = [0, 1].map((s) => even[s] || 0);
  const planClaims = claimsOf(d.planIns);
  if (!(planClaims[0] + planClaims[1] > (d.planStock || {}).turnip_juice) || wantCard[0] >= d.want.turnip_juice) out.push('SF1-DOORS CONTROL: the plan\'s claims ' + JSON.stringify(planClaims) + ' leave Storage unshort');
  if ([0, 1].some((s) => juiceOf([{ item: 'turnip_juice', qty: ((d.planWants || {})[s] || {}).turnip_juice || 0 }]) !== wantCard[s])) {
    out.push('SF1-DOORS the card\'s ask (hr_hunt_draw_wants) reads ' + JSON.stringify(d.planWants) + ', want each hero\'s share ' + JSON.stringify(wantCard));
  }
  if (juiceOf(card[0] && card[0].storage) !== wantCard[0] || juiceOf(card[1] && card[1].storage) !== wantCard[1]) {
    out.push('SF1-DOORS the Carry on card reads ' + JSON.stringify(card.map((h) => h.storage)) + ', want the split ' + JSON.stringify(wantCard));
  }
  const press = (d.press && d.press.heroes) || [];
  if (!d.press || d.press.ok !== true || d.press.went !== 2 || [0, 1].some((i) => JSON.stringify(press[i] && press[i].storage) !== JSON.stringify(card[i] && card[i].storage))) {
    out.push('SF1-DOORS the press took ' + JSON.stringify(press.map((h) => h.storage || h.why)) + ', the card said ' + JSON.stringify(card.map((h) => h.storage)));
  }
  if (JSON.stringify(d.pressBags.map((b) => b.turnip_juice || 0)) !== JSON.stringify(wantCard) || Object.keys(d.pressStorage).length) {
    out.push('SF1-DOORS the press\'s hunts carry ' + JSON.stringify(d.pressBags) + ', Storage holds ' + JSON.stringify(d.pressStorage));
  }
  return out;
}

/** SF1-KEY: the door only TRIES the account's Storage key. A party start holds its seats' play locks before the door and hr_carry_on takes
    the key before them, so a door that waited for the key could deadlock the two (PGlite is one backend: the wait cannot be played here,
    so the body is read). */
export function keyRed(door) {
  const tried = (door.match(/pg_try_advisory_xact_lock\(hashtextextended\('hr:depot:'/g) || []).length;
  const waited = (door.match(/(?<!try_)pg_advisory_xact_lock\(hashtextextended\('hr:depot:'/g) || []).length;
  return tried === 1 && waited === 0 ? [] : [`SF1-KEY the door tries the Storage key ${tried} time(s) and waits for it ${waited} time(s), want tried once and never waited`];
}

export function shareRed(s) {
  const out = [];
  /* 1197: Storage split evenly among the four, each up to its claim (the oracle), never each its worth in slot order ([w, w, rest, 0]) */
  const even = evenShares(s.ins, s.stock);
  const want = [0, 1, 2, 3].map((slot) => even[slot] || 0);
  if (JSON.stringify(want) === JSON.stringify([s.worth, s.worth, s.stock - 2 * s.worth, 0])) out.push('SF1-SHARE CONTROL: the oracle shares in slot order');
  if ([0, 1, 2, 3].some((slot) => (((s.wants || {})[slot] || {}).turnip_juice || 0) !== want[slot])) out.push(`SF1-SHARE the card's asks read ${JSON.stringify(s.wants)}, want ${JSON.stringify(want)}`);
  const card = (s.plan && s.plan.heroes) || [];
  const press = (s.press && s.press.heroes) || [];
  if (!(s.worth > 0)) out.push('SF1-SHARE CONTROL: a hero\'s worth is ' + s.worth);
  if (JSON.stringify(card.map((h) => juiceOf(h.storage))) !== JSON.stringify(want)) out.push(`SF1-SHARE the card shares ${JSON.stringify(card.map((h) => juiceOf(h.storage)))}, want ${JSON.stringify(want)}`);
  if (!s.press || s.press.ok !== true || s.press.went !== 4 || JSON.stringify(press.map((h) => juiceOf(h.storage))) !== JSON.stringify(want)) {
    out.push('SF1-SHARE the press took ' + JSON.stringify(press.map((h) => juiceOf(h.storage) || h.why)));
  }
  if (JSON.stringify(s.bags.map((b) => b.turnip_juice || 0)) !== JSON.stringify(want) || Object.keys(s.storage).length) {
    out.push('SF1-SHARE the hunts carry ' + JSON.stringify(s.bags.map((b) => b.turnip_juice || 0)) + ', Storage holds ' + JSON.stringify(s.storage));
  }
  return out;
}

const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const norm = (o) => Object.fromEntries(Object.keys(o || {}).sort().map((k) => [k, Object.fromEntries(Object.keys(o[k] || {}).sort().map((i) => [i, Number(o[k][i])]))]));

export function splitRed(x) {
  const out = [];
  for (const c of x.split) {
    const want = splitOracle(c.wants, c.stock);
    if (!sameJson(norm(c.got), norm(want))) out.push(`SF2-SPLIT wants ${JSON.stringify(c.wants)} over ${JSON.stringify(c.stock)} split ${JSON.stringify(c.got)}, want ${JSON.stringify(want)}`);
    for (const item of Object.keys(c.stock)) {
      const sum = Object.values(c.got || {}).reduce((a, m) => a + Number((m || {})[item] || 0), 0);
      if (sum > c.stock[item]) out.push(`SF2-SPLIT ${item}: ${sum} handed out of ${c.stock[item]}`);
    }
  }
  return out;
}

export function partyRed(x) {
  const out = [];
  const rows = x.party;
  if (rows.length !== 2 * Object.keys(CLOCKS).length) return ['SF2-PARTY harness: ' + rows.length + ' readings'];
  for (const r of rows) {
    const who = `${r.lead === 0 ? 'Brannoc leading' : 'Ysolde leading'}, the ${r.clock} clock`;
    if (r.usOfNow !== CLOCKS[r.clock]) out.push(`SF2-PARTY harness (${who}): now() sits ${r.usOfNow} µs into its millisecond, want ${CLOCKS[r.clock]}`);
    if (!r.start || r.start.ok !== true || r.start.entered !== 3) { out.push(`SF2-PARTY ${who}: the Start answered ${JSON.stringify(r.start)}`); continue; }
    if (r.seats[0] !== r.lead) out.push(`SF2-PARTY harness (${who}): the first seat is hero ${r.seats[0]}`);
    const w = (s) => ((r.wants[s] || {}).turnip_juice || 0);
    const t = (s) => ((r.ins || {})[s] || {}).target || 0;
    /* CONTROLS: each of the two drinkers alone would take all 146 (the QA's start order), Ysolde's hunt is worth three times Brannoc's */
    if (!(t(0) >= 146 && t(1) >= 146 && Math.abs(t(1) - 3 * t(0)) <= 2)) out.push(`SF2-PARTY CONTROL (${who}): the hunts' worth read ${JSON.stringify(r.ins)}`);
    if (w(2) !== 0) out.push(`SF2-PARTY ${who}: Pellam's bar drinks nothing and claims ${w(2)} Turnip Juice`);
    const even = evenShares(r.ins, 146);
    const want = [0, 1, 2].map((s) => even[s] || 0);
    if ([0, 1].some((s) => w(s) !== want[s])) out.push(`SF2-PARTY ${who}: the town shares read ${JSON.stringify(r.wants)}, want ${JSON.stringify(want)}`);
    const got = r.bags.map((b) => b.turnip_juice || 0);
    if (!sameJson(got, want)) out.push(`SF2-PARTY ${who}: the hunts carry ${JSON.stringify(got)} Turnip Juice (Brannoc, Ysolde, Pellam), want the even shares of their claims ${JSON.stringify(want)}, never all 146 to the first seat`);
    if (Object.keys(r.storage).length) out.push(`SF2-PARTY ${who}: Storage keeps ${JSON.stringify(r.storage)}`);
    if (!sameJson(r.ledger, [0, 1, 2].filter((s) => want[s] > 0).map((s) => [s, want[s]]))) out.push(`SF2-PARTY ${who}: the journal reads ${JSON.stringify(r.ledger)}, want one bank_withdraw a hero`);
  }
  const juice = (r) => JSON.stringify((r.bags || []).map((b) => b.turnip_juice || 0));
  for (const r of rows.slice(1)) {
    if (juice(r) !== juice(rows[0])) {
      out.push(`SF2-PARTY the seat order or the clock moved the shares: Brannoc leading on the ${rows[0].clock} clock ${juice(rows[0])}, `
        + `${r.lead === 0 ? 'Brannoc' : 'Ysolde'} leading on the ${r.clock} clock ${juice(r)}`);
    }
  }
  return out;
}

export function carryRed(c) {
  const out = [];
  const t = (s) => ((c.ins || {})[s] || {}).target || 0;
  const claims = claimsOf(c.ins);
  if (!(c.line >= 150) || !(t(0) > 0) || !(t(1) > 0) || claims[0] + claims[1] <= 150 || Math.abs(t(1) - 3 * t(0)) > 2) {
    out.push(`SF2-CARRY CONTROL: Brannoc's last line ${c.line}, the claims ${JSON.stringify(c.ins)}`);
  }
  const even = evenShares(c.ins, 150);
  const want = [0, 1].map((s) => (even[s] ? [{ item: 'cooked_shrimp', qty: even[s] }] : []));
  const lines = (ls) => (ls || []).map((l) => ({ item: l.item, qty: Number(l.qty) }));
  const card = ((c.plan && c.plan.heroes) || []).map((h) => lines(h.storage));
  if (!sameJson(card, want)) out.push(`SF2-CARRY the card's Storage lines read ${JSON.stringify(card)}, want each one's even share of Pellam's 150 ${JSON.stringify(want)} (never topped up to Brannoc's line of ${c.line})`);
  const press = ((c.press && c.press.heroes) || []).map((h) => lines(h.storage));
  if (!c.press || c.press.ok !== true || c.press.went !== 2 || !sameJson(press, want)) out.push('SF2-CARRY the press took ' + JSON.stringify(c.press && (c.press.heroes || c.press)));
  const bags = c.bags.map((b) => b.cooked_shrimp || 0), wantBags = want.map((l) => (l[0] ? l[0].qty : 0));
  if (!sameJson(bags, wantBags) || Object.keys(c.storage).length) out.push(`SF2-CARRY the hunts carry ${JSON.stringify(bags)} Cooked Shrimp, want ${JSON.stringify(wantBags)}; Storage keeps ${JSON.stringify(c.storage)}`);
  if (!c.read || c.read.ok !== true || ((c.read.go | 0) !== 2)) out.push('SF2-CARRY harness: the card\'s read answered ' + JSON.stringify(c.read && { ok: c.read.ok, go: c.read.go }));
  if (Object.prototype.hasOwnProperty.call(c.after || {}, Q)) out.push('SF2-CARRY the card\'s read left a split on its transaction: ' + JSON.stringify(c.after));
  return out;
}

/** SF2-BOTH's reading: Brannoc and Ysolde as two Level 3 Mages at the Cellar on their untouched bars (seats that drink; a melee or healer
    seat in a party drinks nothing at Level 3) play the juice the party start drew (seat 0 and 1), by path; the control plays the start
    order's bags (all 146 to Brannoc). Juice drunk and bought, per seat. */
export async function playParty(share) {
  const { run } = await loadPlay(ROOT);
  const play = (b, windowMs) => {
    const uses = [{}, {}], buys = [{}, {}];
    const add = (to, from) => { for (const [id, n] of Object.entries(from || {})) if (/juice/.test(id)) to[id] = (to[id] || 0) + n; };
    run(HUNT, 3, ['mage', 'mage'], { spanMs: 20 * 60000, windowMs, secret: '42', bar: () => [], holdLevel: true,
      bag: (role, seat) => (b[seat] ? { turnip_juice: { loaded: b[seat] } } : {}),
      onWindow: (w, members) => {
        for (const m of w.members || []) {
          const seat = members.findIndex((x) => x.key === m.key);
          if (seat >= 0) { add(uses[seat], m.hunt && m.hunt.uses); add(buys[seat], m.hunt && m.hunt.buys); }
        }
      } });
    return { uses, buys };
  };
  return { share, viewed: play(share, 10000), closed: play(share, 600000), control: play([share[0] + share[1], 0], 600000) };
}
export function partyBothRed(p) {
  const out = [];
  /* Each path on its own: this fixture's 10 min cut walks other kills than its 10 s cut (a lone Mage at the Cellar: 462 and 456 kills in
     20 min, 26 and 25 juice in 30), so the two are held to the same RULE here, each hero on its own share; SF1-BOTH keeps its 20 min
     equality where the two cuts agree. */
  for (const k of ['viewed', 'closed']) {
    for (const [seat, who] of [[0, 'Brannoc'], [1, 'Ysolde']]) {
      const drank = p[k].uses[seat].turnip_juice || 0, bought = p[k].buys[seat].thin_turnip_juice || 0;
      if (!(drank > 0)) out.push(`SF2-BOTH the hunt ${k}: ${who} never drank the ${p.share[seat]} juice the start drew for him or her (${JSON.stringify(p[k])})`);
      if (drank > p.share[seat]) out.push(`SF2-BOTH the hunt ${k}: ${who} drank ${drank} of a share of ${p.share[seat]}`);
      if (bought && drank < p.share[seat]) out.push(`SF2-BOTH the hunt ${k}: ${who} bought ${bought} Thin Turnip Juice with ${p.share[seat] - drank} of the share left`);
    }
  }
  if (!((p.control.buys[1].thin_turnip_juice || 0) > 0) || p.control.uses[1].turnip_juice) out.push('SF2-BOTH CONTROL: with none of her own Ysolde drank ' + JSON.stringify(p.control));
  return out;
}

/** SF1-BOTH's reading: what a lone Level 3 Mage on its untouched bar drank from its hunt bag and bought, in 20 minutes, by path. */
export async function playBoth(bag) {
  const { run } = await loadPlay(ROOT);
  const play = (b, windowMs) => {
    const uses = {}, buys = {};
    const add = (to, from) => { for (const [id, n] of Object.entries(from || {})) if (/juice/.test(id)) to[id] = (to[id] || 0) + n; };
    /* (no holdLevel: it starts every window again at the first Level, so a 10 s cut and a 10 min one are two hunts, play-ground.mjs
       "compare cuts with neither"; they matched by chance until lane/engine-movement, 2026-12-06, read 19 against 16) */
    run(HUNT, 3, ['mage'], { spanMs: 20 * 60000, windowMs, secret: '42', bar: () => [], bag: () => JSON.parse(JSON.stringify(b)),
      onWindow: (w) => { for (const m of w.members || []) { add(uses, m.hunt && m.hunt.uses); add(buys, m.hunt && m.hunt.buys); } } });
    return { uses, buys };
  };
  const hunt = Object.fromEntries(Object.entries(bag).map(([id, n]) => [id, { loaded: n }]));
  const old = Object.fromEntries(Object.entries(hunt).filter(([id]) => id !== 'turnip_juice'));
  return { viewed: play(hunt, 10000), closed: play(hunt, 600000), control: play(old, 600000) };
}
export function bothRed(p) {
  const out = [];
  for (const k of ['viewed', 'closed']) {
    if (!(p[k].uses.turnip_juice > 0)) out.push(`SF1-BOTH the hunt ${k}: the juice Storage gave was never drunk (${JSON.stringify(p[k])})`);
    if (p[k].buys.thin_turnip_juice) out.push(`SF1-BOTH the hunt ${k}: it bought ${p[k].buys.thin_turnip_juice} Thin Turnip Juice with Storage's juice in its bag`);
  }
  if (JSON.stringify(p.viewed) !== JSON.stringify(p.closed)) out.push(`SF1-BOTH the paths part: viewed ${JSON.stringify(p.viewed)}, closed ${JSON.stringify(p.closed)}`);
  if (!(p.control.buys.thin_turnip_juice > 0) || p.control.uses.turnip_juice) out.push('SF1-BOTH CONTROL: the old door\'s bag (no juice) drank ' + JSON.stringify(p.control));
  return out;
}

const sqlSwap = async (db, sig, from, to) => {
  const def = Object.values((await db.query('select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\')', [sig])).rows[0])[0];
  if (def.split(from).length !== 2) throw harness(`mutant anchor held ${def.split(from).length - 1} times in ${sig}`);
  await db.exec(def.replace(from, to));
  return () => db.exec(def);
};

async function guard() {
  const { db } = await bootReplay({});
  const x = await readings(db);
  const y = await shareReadings(db);
  const lead = y.party[0] || { bags: [] };
  const pp = await playParty([0, 1].map((s) => ((lead.bags[s] || {}).turnip_juice || 0)));
  const red = [...ruleRed(x.rule), ...doorsRed(x.doors), ...shareRed(x.share), ...keyRed(x.door), ...bothRed(await playBoth(x.doors.bag)),
    ...splitRed(y), ...partyRed(y), ...carryRed(y.carry), ...partyBothRed(pp)];
  for (const r of red) console.error('✗ ' + r);
  if (!red.length) {
    console.log(`✓ storage first: SF1-RULE (kit ${KIT} an hour, measured, dry, lane), SF1-DOORS (Enter carried ${x.doors.bag.turnip_juice} juice + `
      + `${x.doors.bag.cooked_shrimp} food, refused, Hunt Again, Carry on), SF1-SHARE (${x.share.stock} juice for four, split evenly), SF1-KEY, SF1-BOTH (viewed and closed); `
      + `SF2-SPLIT (${y.split.length} cases), SF2-PARTY (146 juice: Brannoc ${pp.share[0]}, Ysolde ${pp.share[1]}, Pellam 0, either seat first), `
      + `SF2-CARRY (150 shrimp split evenly), SF2-BOTH (Ysolde drank ${pp.viewed.uses[1].turnip_juice} of her own viewed, ${pp.closed.uses[1].turnip_juice} closed, no store juice)`);
  }
  return red.length ? 1 : 0;
}

async function mutate() {
  const { db } = await bootReplay({});
  const misses = [];
  const want = (name, red, arm) => { const ok = red.some((r) => r.startsWith(arm)); console.log((ok ? '  ✓ caught: ' : '  ✗ MISSED: ') + name); if (!ok) misses.push(name); };
  const all = async () => {
    const x = await readings(db), y = await shareReadings(db);
    return [...ruleRed(x.rule), ...doorsRed(x.doors), ...shareRed(x.share), ...keyRed(x.door), ...splitRed(y), ...partyRed(y), ...carryRed(y.carry)];
  };
  const x0 = await readings(db);
  const y0 = await shareReadings(db);
  const clean = await all();
  if (clean.length) { console.error('HARNESS: the control is red: ' + clean[0]); return 2; }
  const DRAW = 'public.hr_hunt_storage_draw(uuid,integer,jsonb,integer)', PLAN = 'public.hr_carry_on_plan_of(uuid,integer[])', SPLIT = 'public.hr_hunt_draw_split(uuid,jsonb,jsonb)';
  const SHARE = 'public.hr_hunt_draw_share(uuid,integer,jsonb)', CLAIM = 'public.hr_hunt_draw_claim(uuid,integer,jsonb,text[])';
  for (const [name, sig, from, to, arm, also] of [
    ['the door draws nothing (the old door)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
      '      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->\'bag\';\n', '', 'SF1-DOORS'],
    ['the door draws before the predicate (a refused start moves Storage)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
      '  perform public.hr_play_lock_for(v_uid);\n', '  perform public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours);\n  perform public.hr_play_lock_for(v_uid);\n', 'SF1-DOORS'],
    ['the door waits for the Storage key (a party start and a Carry on could deadlock)', 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)',
      'if pg_try_advisory_xact_lock(hashtextextended(\'hr:depot:\' || v_uid::text, 0)) then',
      'perform pg_advisory_xact_lock(hashtextextended(\'hr:depot:\' || v_uid::text, 0));\n    if true then', 'SF1-KEY'],
    ['a hero with no hunt takes nothing (no kit)', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'where r.face = p_item and k.line = \'meal\'), 0);',
      'where r.face = p_item and k.line = \'meal\' and false), 0);', 'SF1-RULE'],
    ['the store\'s uses are not counted', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'join public.hr_hunt_basic_supplies q on q.basic_id = b.key and q.kind = v_kind',
      'join public.hr_hunt_basic_supplies q on q.basic_id = b.key and q.kind = v_kind and false', 'SF1-RULE'],
    ['a dry line is measured over the whole hunt', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'if v_own * v_den > v_num * v_dms then', 'if false then', 'SF1-RULE'],
    ['no lane cap', 'public.hr_hunt_draw_target(uuid,integer,text,bigint)', 'then p_hours_ms / v_lane + 1 else 0 end', 'then 100000 else 0 end', 'SF1-RULE'],
    ['the draw takes all of Storage, past its share', DRAW, 'v_take := least(v_e.qty, ', 'v_take := least(100000, ', 'SF1-DOORS'],
    ['the card leaves the bar\'s draw out', PLAN, '        v_w := v_w || jsonb_build_object(v_item, v_bw->v_item); v_order := v_order || v_item;\n', '        null;\n', 'SF1-DOORS'],
    /* THE SHARE, each rule back to the bug one at a time (1132's split by want, made even by 1197-party-storage-draw.sql) */
    ['the press is the door\'s hero alone: start order (QA 16: all 146 to the leader)', SHARE,
      '              where ps.user_id = p_uid and ps.slot <> p_slot\n', '              where false\n', 'SF2-PARTY'],
    /* (was "this transaction's seats told apart on the raw clock": 1132 told the Start's own seats from a party already out by
       entered_at, and on PostgreSQL 17's microsecond clock gave all 146 to the first seat, run 47459296289. 1197 reads no clock: a seat
       the Start sent holds an open session and claims no more, which this plants back; the two clocks below stay) */
    ['a seat the Start already sent still claims (the first seats hold Storage back from the next)', SHARE,
      '                and not exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = ps.slot and h.ended_at is null)\n', '', 'SF2-PARTY'],
    /* (1132's "a later door splits Storage's leftover, not the kept split" and "the card's split is not the press's" are gone from here:
       since 1197 no door keeps a split, and a Carry on door that drew its share again would find its bag holding it and Storage holding
       what no claim reaches, so for food and drink both plant nothing a reading can see. The card's mark still keeps a Carry on door
       from topping its ammo up past the card: tests/hunt-restock-storage.mjs RS-DOOR holds it through the real press) */
    ['Carry on tops food up to the last hunt\'s line (QA 16: all of Pellam\'s shrimp to Brannoc)', PLAN,
      '        continue when v_b.meal or v_b.stored <= 0;\n', '        continue when v_b.stored <= 0;\n', 'SF2-CARRY'],
    ['the card\'s read leaves its split on the transaction', 'public.hr_carry_on_plan(integer[])',
      '  if jsonb_typeof(v_g) = \'object\' then perform set_config(\'hr.depot_share\', (v_g - v_uid::text)::text, true); end if;\n', '', 'SF2-CARRY'],
    ['every hero takes its whole want (Storage first come)', SPLIT, 'case when t.total <= t.stock then t.want else floor(t.stock * t.want / t.total) end as base',
      't.want as base', 'SF2-SPLIT'],
    ['the units left over stay in Storage', SPLIT, '(r.base + case when r.rem > 0 and r.rk <= r.spare then 1 else 0 end)::bigint', 'r.base::bigint', 'SF2-SPLIT'],
    ['the units left over go to the higher slot', SPLIT, 'order by b.rem desc, b.want desc, b.slot::int)', 'order by b.rem desc, b.want desc, b.slot::int desc)', 'SF2-SPLIT'],
    ['a drink slot turned off still draws (the healer\'s drink to a bar that drinks none)', CLAIM,
      'and coalesce(s.e->>\'enabled\', \'true\') <> \'false\') x', 'and true) x', 'SF2-PARTY'],
    ['the Shop\'s drink slot draws the drink a slot switched off keeps (1670-own-version-first.sql)', CLAIM,
      "and not v_bar @> jsonb_build_array(jsonb_build_object('action', jsonb_build_object('id', w.partner), 'enabled', false))", '', 'SF2-PARTY'],
    ['a later line of a kind claims the hunt\'s worth, not its fill mark (two food lines take two hunts\' worth)', CLAIM,
      'row_number() over (partition by q.kind order by s.n) = 1 as first', 'true as first', 'SF1-RULE'],
  ]) {
    if (also) {
      /* ITS CONTROL: the layer switched off alone keeps the arm green, so the red below is the mutant's, not the switch's */
      const ctl = [];
      try {
        for (const [s, f, t] of also) ctl.push(await sqlSwap(db, s, f, t));
        const red = (await all()).filter((r) => r.startsWith(arm));
        if (red.length) { console.log('  ✗ MISSED (its control is red): ' + name + ': ' + red[0]); misses.push(name); continue; }
      } finally { for (const b of ctl.reverse()) await b(); }
    }
    const back = await sqlSwap(db, sig, from, to);
    const backs = [];
    try {
      for (const [s, f, t] of also || []) backs.push(await sqlSwap(db, s, f, t));
      want(name, await all(), arm);
    } finally { for (const b of backs.reverse()) await b(); await back(); }
  }
  /* SF1-BOTH and SF2-BOTH: the readings planted */
  const p = await playBoth(x0.doors.bag);
  if (bothRed(p).length) { console.error('HARNESS: SF1-BOTH control is red: ' + bothRed(p)[0]); return 2; }
  want('the closed hunt runs the old door\'s bag', bothRed({ ...p, closed: p.control }), 'SF1-BOTH');
  want('the viewed hunt never drinks', bothRed({ ...p, viewed: { uses: {}, buys: p.viewed.buys } }), 'SF1-BOTH');
  want('the control drinks juice it was never given', bothRed({ ...p, control: p.viewed }), 'SF1-BOTH');
  const pp = await playParty([0, 1].map((s) => ((y0.party[0].bags[s] || {}).turnip_juice || 0)));
  if (partyBothRed(pp).length) { console.error('HARNESS: SF2-BOTH control is red: ' + partyBothRed(pp)[0]); return 2; }
  want('the closed party hunt runs the start order\'s bags', partyBothRed({ ...pp, closed: pp.control }), 'SF2-BOTH');
  want('Ysolde never drinks her share while viewed', partyBothRed({ ...pp, viewed: { uses: [pp.viewed.uses[0], {}], buys: pp.viewed.buys } }), 'SF2-BOTH');
  want('the control gives Ysolde juice', partyBothRed({ ...pp, control: pp.viewed }), 'SF2-BOTH');
  console.log(misses.length ? misses.length + ' MISSED' : 'every mutant caught');
  return misses.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code = 2;
  try { code = await (process.argv.includes('--mutate') ? mutate() : guard()); } catch (e) { console.error('storage-first: HARNESS: ' + (e && e.stack || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
