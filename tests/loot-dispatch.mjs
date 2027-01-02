#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/loot-dispatch.mjs — THE LOOT PLAN AND DISPATCH LOOT, PLAYED ON THE REPLAYED CHAIN.
//
//   node tests/loot-dispatch.mjs            the guard
//   node tests/loot-dispatch.mjs --mutate   every planted defect must turn its arm RED
//
// Tyler 2026-10-25: the On pickup choice became a destination plan per item (Keep in
// bag / Deposit in storage / Sell) run by "Dispatch loot" in town; nothing moves at
// pickup but "Don't pick up". supabase/migrations/2027-01-23-loot-dispatch.sql.
//   LD-PLAY    a real hunt (the edge's settle, tick door) picks up loot with three
//              items planned deposit / sell / keep and a fourth sell-but-LOCKED: the
//              pickups stay in the bag exactly as a no-plan hunt's (NOTHING SELLS AT
//              PICKUP); Dispatch mid-hunt is refused `hunting` and moves nothing; the
//              hero leaves (the real leave, settled); Dispatch then moves the deposit
//              stack whole to the account's Storage (bag - = Storage +), sells the
//              sell stack at the catalogue bid (= the edge's vendorPriceOf, the price
//              vendor_sell charges), the purse moves by exactly that, keep and locked
//              stay; one bank row and one vendor_sell_many row (gold_kind vendor_sale,
//              gold_in stamped); ONE version step; the answer is the server's numbers
//   LD-REPLAY  the same key answers the same words and moves nothing; a refused key
//              stays free (nothing_to_dispatch, then the same key dispatches)
//   LD-FULL    Storage with room for ONE new kind: a kind already there always fits,
//              the first new kind (item order) takes the room, the next stays in the
//              bag and is reported storage_full; a press that can move nothing is
//              refused storage_full and moves no version
//   LD-SETTER  the four plans; a start-kit item takes no SELL plan (start_kit: no minting
//              from the kit), an unpriced item no sell plan (item_not_sellable); anon
//              cannot dispatch
//   LD-KIT     a start-kit item MAY be planned Deposit in storage (Coordinator 2026-10-25:
//              Storage takes it anyway): Dispatch stores the whole stack, no gold moves
//   LD-COPY    one hero takes another's plan (2027-04-24-loot-plan-copy.sql, audit 2026-11-15 F11): a copy lands (the source's plans, the
//              destination's own plan back to keep, its lock kept) and answers the destination's section; a source slot that holds only
//              ANOTHER account's hero is refused no_source and writes nothing; the same key again answers the same and writes nothing
//   LD-IDEM    a second apply of the file, and of 2027-04-24-loot-plan-copy.sql, is byte-identical (bodies, schema, baseline rows)
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-7, step "Loot plan and Dispatch loot — no pickup sale, deposit and sell in town"):
//  THE LOOT PLAN AND DISPATCH LOOT (Tyler 2026-10-25, 2027-01-23-loot-dispatch.sql): a
//  real hunt with deposit / sell / keep / sell-but-locked plans picks up loot and SELLS
//  NOTHING at pickup; Dispatch mid-hunt is refused; after the real leave it moves the
//  deposit stack whole to Storage, sells the sell stack at the catalogue bid (= the edge's
//  vendorPriceOf), one bank row and one vendor_sell_many row, one version step; a replay
//  moves nothing; Storage room by kind; the setter's refusals; a byte-identical re-apply.
//  --mutate plants seven defects, each red on its arm.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, inventory, ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { goldOf } from './_gold.mjs';

const MUTATE = process.argv.includes('--mutate');
const FILE = '2027-01-23-loot-dispatch.sql';
const COPY = 'public.hr_loot_plan_copy(integer,integer,uuid)', PICKUP = 'public.hr_hunt_loot_rules(uuid,integer,uuid,uuid,jsonb,timestamptz)';
const STORE_FILE = '1288-store-day-budget.sql';   // restated hr_loot_dispatch (N-17), the image 1457 (renumbered from 1390) was written against
const CACHE_FILE = '1438-ground-caches.sql';      // restated hr_loot_rule_set (the caches' open plans) after 1130
const DISPATCH = 'public.hr_loot_dispatch(integer,uuid)';   // planted in its live body (1457-market-wanted.sql, spliced by 2730-training-in-town.sql)
const DISPATCH_FILE = '1457-market-wanted.sql';    // restates hr_loot_dispatch last (Wanted orders: the players first): its mutants are planted there
const MIG = join(ROOT, 'supabase', 'migrations', FILE);
const idem = () => crypto.randomUUID();

async function asAuth(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally { await db.exec('reset role'); }
}

async function harness() {
  const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
  const M = await H.loadEdge(ROOT);
  const CAT = await import(pathToFileURL(join(ROOT, 'supabase', 'functions', 'hr-accrue', 'catalogue.js')).href);
  const { ITEMS } = await import(pathToFileURL(join(ROOT, 'src', 'data', 'items.js')).href);
  return { H, M, bid: (id) => CAT.vendorPriceOf(ITEMS, id) };
}

const bagOf = async (H, db, uid) => (await H.one(db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.player_inventory where user_id = $1 and slot = 0", [uid])) || {};
const bankOf = async (H, db, uid) => (await H.one(db, "select coalesce(jsonb_object_agg(item_id, qty), '{}') from public.account_bank where user_id = $1", [uid])) || {};
const purse = async (db, uid) => Number(await goldOf((sql, p) => db.query(sql, p).then((r) => r.rows), uid, 0));
const version = async (H, db, uid) => Number(await H.one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [uid]));
const n = (o, k) => Number((o || {})[k] || 0);

/* A real hunt: run A with no plan to read the pickups, roll back, plan IN TOWN, enter the same hunt again (the same pinned dice), run B;
   then the hero is still hunting. LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 E-2): the commit reads the loot plan and the
   member read a lock, so both are set before Enter (mid-hunt they answer hunt_open). */
async function huntWithPlans(db, ctx) {
  const { H, M } = ctx;
  const uid = H.UIDS[0];
  const seq = (await db.query('select last_value::text as v, is_called as c from public.hr_test_uuid_seq')).rows[0];
  await db.query('savepoint ld_a');
  const h0 = await H.hunter(db, M, { ...H.STRONG, minutesAgo: 14 });
  const cuts = H.ticksOf(90000, 12 * 60000)(h0.from);
  const go = async () => { for (const t of cuts) await H.settleTo(db, M, t); return bagOf(H, db, uid); };
  const A = await go();
  const loot = (await H.one(db, 'select loot from public.hunt_session_tally where session_id = $1', [h0.sid])) || {};
  await db.query('rollback to savepoint ld_a');
  const priced = [];
  for (const k of Object.keys(loot).sort()) {
    if (Number(loot[k]) >= 1 && await H.one(db, 'select unit from public.hr_hunt_vendor_value where item_id = $1 and unit > 0', [k]) != null
        && !(await H.one(db, "select public.hr_loot_plan_refusal($1, 'sell')", [k]))) priced.push(k);
  }
  if (priced.length < 4) return { control: `the hunt picked up ${priced.length} priced kinds outside the start kit (need 4): ${JSON.stringify(loot)}` };
  const [depIt, sellIt, keepIt, lockIt] = priced;
  const say = async (sql, params) => { const r = await asAuth(db, uid, sql, params); if (!r || r.ok !== true) throw new Error(sql.slice(14, 40) + ' refused ' + JSON.stringify(r)); };
  /* the same hunt again: the dice are the instance's (pinned by the uuid sequence), so the sequence goes back to where the first began */
  await db.query('select setval($1::regclass, $2::bigint, $3::boolean)', ['public.hr_test_uuid_seq', seq.v, seq.c]);
  const h = await H.hunter(db, M, { ...H.STRONG, minutesAgo: 14, beforeEnter: async () => {
    await db.query('delete from public.hr_rate_counters');
    await say("select public.hr_loot_rule_set(0, $1, 'deposit', $2::uuid)", [depIt, idem()]);
    await say("select public.hr_loot_rule_set(0, $1, 'sell', $2::uuid)", [sellIt, idem()]);
    await say("select public.hr_loot_rule_set(0, $1, 'sell', $2::uuid)", [lockIt, idem()]);
    await say('select public.hr_item_lock(0, $1, true, $2::uuid)', [lockIt, idem()]);
  } });
  if (h.sid !== h0.sid) return { control: `the second Enter is another hunt (${h.sid} vs ${h0.sid}): the dice are not the same` };
  const B = await go();
  return { uid, h, A, B, depIt, sellIt, keepIt, lockIt, last: cuts.at(-1) };
}

/* The real leave: pending, then the next settle ends it `left` (its leave_at put a minute back: one transaction, one now()). */
async function leave(db, { H, M }, run) {
  const r = await asAuth(db, run.uid, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
  if (!r || r.ok !== true) throw new Error('leave refused ' + JSON.stringify(r));
  await db.query("update public.hunt_sessions set leave_at = leave_at - interval '60 seconds' where id = $1 and leave_at is not null", [run.h.sid]);
  const nowMs = Number(await H.one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
  for (const at of [...H.ticksOf(30000, 4 * 60000)(run.last).filter((x) => x < nowMs), nowMs]) {
    const s = await H.settleTo(db, M, at, { raw: true });
    if (s.skipped === 'no_hunt') break;
  }
  return H.one(db, 'select end_reason from public.hunt_sessions where id = $1', [run.h.sid]);
}

const dispatch = (db, uid, key) => asAuth(db, uid, 'select public.hr_loot_dispatch(0, $1::uuid)', [key]);

const ARMS = {
  'LD-PLAY': async (db, ctx) => {
    const { H } = ctx;
    const p = [];
    const run = await huntWithPlans(db, ctx);
    if (run.control) return ['CONTROL: ' + run.control];
    const { uid, A, B, depIt, sellIt, keepIt, lockIt } = run;
    /* NOTHING SELLS AT PICKUP: every planned stack is in the bag exactly as the no-plan run left it. */
    for (const k of [depIt, sellIt, keepIt, lockIt]) if (n(B, k) !== n(A, k)) p.push(`${k}: the pickup left ${n(B, k)} in the bag with its plan, ${n(A, k)} with none`);
    if (await H.one(db, "select count(*)::int from public.player_ledger where user_id = $1 and (intent = 'loot_sell' or intent like 'vendor\\_sell%')", [uid])) p.push('a pickup sold something');
    /* MID-HUNT: refused `hunting`, nothing moved. */
    await db.query('delete from public.hr_rate_counters');
    const mid = await dispatch(db, uid, idem());
    if (!mid || mid.error !== 'hunting') p.push('Dispatch on a hunting hero answered ' + JSON.stringify(mid));
    if (JSON.stringify(await bagOf(H, db, uid)) !== JSON.stringify(B)) p.push('Dispatch on a hunting hero moved the bag');
    const ended = await leave(db, ctx, run);
    if (ended !== 'left') return [...p, 'CONTROL: the leave did not end the hunt (' + ended + ')'];
    /* IN TOWN: the press. */
    const bag0 = await bagOf(H, db, uid), bank0 = await bankOf(H, db, uid), gold0 = await purse(db, uid), v0 = await version(H, db, uid);
    const lid = Number(await H.one(db, 'select coalesce(max(id), 0) from public.player_ledger'));
    const unit = Number(await H.one(db, 'select unit from public.hr_hunt_vendor_value where item_id = $1', [sellIt]));
    if (unit !== ctx.bid(sellIt)) p.push(`${sellIt}: the SQL bid ${unit} is not the edge's vendorPriceOf ${ctx.bid(sellIt)} (vendor_sell's price)`);
    const a = await dispatch(db, uid, idem());
    if (!a || a.ok !== true) return [...p, 'Dispatch in town answered ' + JSON.stringify(a)];
    const bag1 = await bagOf(H, db, uid), bank1 = await bankOf(H, db, uid), gold1 = await purse(db, uid);
    if (n(bag1, depIt) !== 0 || n(bank1, depIt) !== n(bank0, depIt) + n(bag0, depIt)) p.push(`${depIt}: bag ${n(bag0, depIt)} -> ${n(bag1, depIt)}, Storage ${n(bank0, depIt)} -> ${n(bank1, depIt)} (not moved whole)`);
    if (n(bag1, sellIt) !== 0 || n(bank1, sellIt) !== n(bank0, sellIt)) p.push(`${sellIt}: not sold whole (bag ${n(bag1, sellIt)})`);
    if (gold1 - gold0 !== n(bag0, sellIt) * unit) p.push(`the purse moved ${gold1 - gold0}, want ${n(bag0, sellIt)} x ${unit}`);
    for (const k of [keepIt, lockIt]) if (n(bag1, k) !== n(bag0, k)) p.push(`${k}: a ${k === lockIt ? 'LOCKED' : 'keep'} stack moved ${n(bag0, k)} -> ${n(bag1, k)}`);
    if (n(a.stored && a.stored.items, depIt) !== n(bag0, depIt) || n(a.sold, 'gold') !== gold1 - gold0 || n(a.sold, 'stacks') !== 1 || n(a.kept, 'locked') !== 1) {
      p.push('the answer is not the server\'s numbers: ' + JSON.stringify(a));
    }
    const rows = await H.q(db, 'select kind, intent, qty, gold, gold_in, gold_kind, meta from public.player_ledger where user_id = $1 and id > $2 and (kind in (\'bank\', \'shop\') or coalesce(gold, 0) <> 0) order by id', [uid, lid]);
    const dep = rows.filter((r) => r.kind === 'bank'), sale = rows.filter((r) => r.kind === 'shop');
    if (rows.length !== 2 || dep.length !== 1 || Number(dep[0].qty) !== -n(bag0, depIt) || dep[0].intent !== 'loot_dispatch:deposit'
        || sale.length !== 1 || !/^vendor_sell_many:1:/.test(sale[0].intent) || Number(sale[0].gold) !== gold1 - gold0
        || Number(sale[0].gold_in) !== Number(sale[0].gold) || sale[0].gold_kind !== 'vendor_sale') {
      p.push('the journal is not one bank row and one vendor_sell_many row: ' + JSON.stringify(rows).slice(0, 400));
    }
    if (await version(H, db, uid) !== v0 + 1 || Number(a.version) !== v0 + 1) p.push(`the version moved ${(await version(H, db, uid)) - v0} steps`);
    return p;
  },

  'LD-REPLAY': async (db, ctx) => {
    const { H } = ctx;
    const p = [];
    const run = await huntWithPlans(db, ctx);
    if (run.control) return ['CONTROL: ' + run.control];
    if (await leave(db, ctx, run) !== 'left') return ['CONTROL: the leave did not end the hunt'];
    const { uid, keepIt } = run;
    await db.query('delete from public.hr_rate_counters');
    const key = idem();
    const a = await dispatch(db, uid, key);
    if (!a || a.ok !== true) return ['CONTROL: the first press answered ' + JSON.stringify(a)];
    const bag = await bagOf(H, db, uid), bank = await bankOf(H, db, uid), gold = await purse(db, uid);
    const lid = Number(await H.one(db, 'select coalesce(max(id), 0) from public.player_ledger'));
    const b = await dispatch(db, uid, key);
    if (JSON.stringify(b) !== JSON.stringify(a)) p.push('a replay answered ' + JSON.stringify(b).slice(0, 200) + ', not the first press\'s words');
    if (JSON.stringify(await bagOf(H, db, uid)) !== JSON.stringify(bag) || JSON.stringify(await bankOf(H, db, uid)) !== JSON.stringify(bank)
        || await purse(db, uid) !== gold || Number(await H.one(db, 'select count(*)::int from public.player_ledger where user_id = $1 and id > $2', [uid, lid]))) {
      p.push('a replay moved something');
    }
    /* A refusal never consumes its key. */
    const k2 = idem();
    const c = await dispatch(db, uid, k2);
    if (!c || c.error !== 'nothing_to_dispatch') p.push('an empty plan answered ' + JSON.stringify(c));
    await asAuth(db, uid, "select public.hr_loot_rule_set(0, $1, 'deposit', $2::uuid)", [keepIt, idem()]);
    const d = await dispatch(db, uid, k2);
    if (!d || d.ok !== true || n(d.stored && d.stored.items, keepIt) !== n(bag, keepIt)) p.push('the refused key did not stay free: ' + JSON.stringify(d));
    return p;
  },

  'LD-FULL': async (db, ctx) => {
    const { H } = ctx;
    const p = [];
    const run = await huntWithPlans(db, ctx);
    if (run.control) return ['CONTROL: ' + run.control];
    if (await leave(db, ctx, run) !== 'left') return ['CONTROL: the leave did not end the hunt'];
    const { uid, depIt, sellIt, keepIt, lockIt } = run;
    await db.query('delete from public.hr_rate_counters');
    /* The deposit stack's kind is put in Storage first (one unit), so it is an OLD kind; keep and sell become NEW
       deposit kinds; Storage gets room for exactly one more kind. */
    await db.query("insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 1) on conflict (user_id, item_id) do update set qty = 1", [uid, depIt]);
    for (const k of [sellIt, keepIt]) await asAuth(db, uid, "select public.hr_loot_rule_set(0, $1, 'deposit', $2::uuid)", [k, idem()]);
    await db.query('update public.hr_depot_config set base_stacks = public.hr_storage_room_used($1) + 1 where only_row', [uid]);
    const [first, second] = [sellIt, keepIt].sort();
    const bag0 = await bagOf(H, db, uid);
    const a = await dispatch(db, uid, idem());
    const bag1 = await bagOf(H, db, uid), bank1 = await bankOf(H, db, uid);
    if (!a || a.ok !== true) return ['a press with room for one new kind answered ' + JSON.stringify(a)];
    if (n(bag1, depIt) !== 0 || n(bank1, depIt) !== 1 + n(bag0, depIt)) p.push(`${depIt}: a kind already in Storage did not fit (bag ${n(bag1, depIt)})`);
    if (n(bag1, first) !== 0 || n(bank1, first) !== n(bag0, first)) p.push(`${first}: the first new kind (item order) did not take the room`);
    if (n(bag1, second) !== n(bag0, second) || n(bank1, second) !== 0) p.push(`${second}: a new kind past the cap moved`);
    if (n(a.unplaced && a.unplaced.items, second) !== n(bag0, second) || a.unplaced.why !== 'storage_full') p.push('the answer does not report what did not fit: ' + JSON.stringify(a.unplaced));
    if (n(bag1, lockIt) !== n(bag0, lockIt)) p.push('a locked stack moved');
    const v0 = await version(H, db, uid);
    const b = await dispatch(db, uid, idem());
    if (!b || b.error !== 'storage_full' || await version(H, db, uid) !== v0) p.push('a press that could move nothing answered ' + JSON.stringify(b));
    return p;
  },

  'LD-SETTER': async (db, ctx) => {
    const { H } = ctx;
    const p = [];
    const uid = H.UIDS[1];
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'loot-dispatch') on conflict (user_id) do nothing", [uid]);
    await asAuth(db, uid, 'select public.hr_create_character(0)');
    await db.query('delete from public.hr_rate_counters');
    const priced = await H.one(db, "select v.item_id from public.hr_hunt_vendor_value v where v.unit > 0 and public.hr_loot_plan_refusal(v.item_id, 'sell') is null order by 1 limit 1");
    const unpriced = await H.one(db, "select i.item_id from public.hr_items i where not exists (select 1 from public.hr_hunt_vendor_value v where v.item_id = i.item_id) and not exists (select 1 from public.hr_start_inventory s where s.item_id = i.item_id) and not exists (select 1 from public.hr_start_equipment s where s.item_id = i.item_id) order by 1 limit 1");
    for (const rule of ['deposit', 'sell', 'ignore', 'keep']) {
      const r = await asAuth(db, uid, 'select public.hr_loot_rule_set(0, $1, $2, $3::uuid)', [priced, rule, idem()]);
      const held = r && r.bag_rules && r.bag_rules.loot ? r.bag_rules.loot[priced] : undefined;
      if (!r || r.ok !== true || (rule === 'keep' ? held !== undefined : held !== rule)) p.push(`the ${rule} plan answered ${JSON.stringify(r)}`);
    }
    /* the starting kit is never SOLD by a plan (no minting from the kit); its deposit is LD-KIT's */
    const ks = await asAuth(db, uid, "select public.hr_loot_rule_set(0, 'cooked_shrimp', 'sell', $1::uuid)", [idem()]);
    if (!ks || ks.error !== 'start_kit') p.push('a start-kit sell plan answered ' + JSON.stringify(ks));
    const s = await asAuth(db, uid, "select public.hr_loot_rule_set(0, $1, 'sell', $2::uuid)", [unpriced, idem()]);
    if (!s || s.error !== 'item_not_sellable') p.push('an unpriced sell plan answered ' + JSON.stringify(s));
    const anon = await H.one(db, "select has_function_privilege('anon', 'public.hr_loot_dispatch(integer,uuid)', 'execute')");
    if (anon) p.push('anon can execute hr_loot_dispatch');
    return p;
  },

  'LD-KIT': async (db, ctx) => {
    const { H } = ctx;
    const p = [];
    const uid = H.UIDS[1];
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'loot-dispatch') on conflict (user_id) do nothing", [uid]);
    await asAuth(db, uid, 'select public.hr_create_character(0)');
    await db.query('delete from public.hr_rate_counters');
    /* a fresh hero in town with its kit in the bag: Cooked Shrimp planned Deposit in storage */
    const bag0 = await bagOf(H, db, uid), gold0 = await purse(db, uid);
    if (!n(bag0, 'cooked_shrimp')) return ['CONTROL: the new hero holds no Cooked Shrimp: ' + JSON.stringify(bag0)];
    const r = await asAuth(db, uid, "select public.hr_loot_rule_set(0, 'cooked_shrimp', 'deposit', $1::uuid)", [idem()]);
    if (!r || r.ok !== true || r.bag_rules.loot.cooked_shrimp !== 'deposit') return ['a start-kit deposit plan answered ' + JSON.stringify(r)];
    const a = await dispatch(db, uid, idem());
    const bag1 = await bagOf(H, db, uid), bank1 = await bankOf(H, db, uid);
    if (!a || a.ok !== true || n(a.stored && a.stored.items, 'cooked_shrimp') !== n(bag0, 'cooked_shrimp')) p.push('Dispatch of a start-kit deposit answered ' + JSON.stringify(a));
    if (n(bag1, 'cooked_shrimp') !== 0 || n(bank1, 'cooked_shrimp') !== n(bag0, 'cooked_shrimp')) p.push(`cooked_shrimp: bag ${n(bag1, 'cooked_shrimp')}, Storage ${n(bank1, 'cooked_shrimp')} (want all ${n(bag0, 'cooked_shrimp')} stored)`);
    if (await purse(db, uid) !== gold0) p.push('a start-kit deposit moved gold');
    return p;
  },

  'LD-COPY': async (db, ctx) => {
    const { H } = ctx;
    const p = [];
    const [me, other] = [H.UIDS[1], H.UIDS[2] || '000000c0-0000-4000-a000-00000c0b1e02'];
    for (const u of [me, other]) {
      await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
      await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'loot-dispatch') on conflict (user_id) do nothing", [u]);
    }
    const items = (await db.query('select item_id from public.hr_items order by item_id limit 3')).rows.map((r) => r.item_id);
    const [dep, ign, own] = items;
    const fresh = () => db.query('delete from public.hr_rate_counters');
    const plan = async (u, slot) => (await H.one(db, "select coalesce(jsonb_object_agg(item_id, loot_rule), '{}') from public.player_item_rules where user_id = $1 and slot = $2 and loot_rule <> 'keep'", [u, slot])) || {};
    /* slot 1 owned as a purchase owns it (hr_buy_hero_slot's flag row, hr_hero_slots_of clause 2; it needs the slot-0 hero); the arm rolls back */
    const ownSlot1 = (u) => db.query("insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at) values ($1, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing", [u]);
    const copy = (u, slot, from, key) => asAuth(db, u, 'select public.hr_loot_plan_copy($1, $2, $3::uuid)', [slot, from, key]);
    /* the other account: heroes in slots 0 and 1, a plan on slot 1; the caller: slot 0 only */
    await asAuth(db, other, 'select public.hr_create_character(0)');
    await ownSlot1(other);
    await asAuth(db, other, 'select public.hr_create_character(1)');
    await asAuth(db, other, "select public.hr_loot_rule_set(1, $1, 'deposit', $2::uuid)", [dep, idem()]);
    await asAuth(db, me, 'select public.hr_create_character(0)');
    await ownSlot1(me);
    await fresh();
    const foreign = await copy(me, 0, 1, idem());
    if (!foreign || foreign.error !== 'no_source') p.push('a source slot holding only another account\'s hero answered ' + JSON.stringify(foreign));
    if (Object.keys(await plan(me, 0)).length) p.push('the refused copy wrote the other account\'s plan onto the caller: ' + JSON.stringify(await plan(me, 0)));
    /* a copy lands */
    const made = await asAuth(db, me, 'select public.hr_create_character(1)');
    if (!made || made.ok !== true) return p.concat('CONTROL: the caller\'s second hero was refused: ' + JSON.stringify(made));
    await fresh();
    await asAuth(db, me, "select public.hr_loot_rule_set(0, $1, 'deposit', $2::uuid)", [dep, idem()]);
    await asAuth(db, me, "select public.hr_loot_rule_set(0, $1, 'ignore', $2::uuid)", [ign, idem()]);
    await asAuth(db, me, "select public.hr_loot_rule_set(1, $1, 'deposit', $2::uuid)", [own, idem()]);
    await asAuth(db, me, 'select public.hr_item_lock(1, $1, true, $2::uuid)', [own, idem()]).catch(() => null);
    /* two heroes that differ, as they could before 4031-account-item-rules.sql made one set of an account's rules: every verb writes both now */
    await db.query('delete from public.player_item_rules where user_id = $1 and ((slot = 1 and item_id in ($2, $3)) or (slot = 0 and item_id = $4))', [me, dep, ign, own]);
    await fresh();
    const key = idem();
    const landed = await copy(me, 1, 0, key);
    const want = JSON.stringify({ [dep]: 'deposit', [ign]: 'ignore' });
    const sorted = (o) => JSON.stringify(Object.fromEntries(Object.entries(o || {}).sort(([a], [b]) => (a < b ? -1 : 1))));
    if (!landed || landed.ok !== true || landed.changed !== 3 || landed.from !== 0) p.push('the copy answered ' + JSON.stringify(landed));
    if (sorted(await plan(me, 1)) !== sorted(JSON.parse(want))) p.push('after the copy the destination plans ' + sorted(await plan(me, 1)) + ', want ' + want);
    if (landed && landed.bag_rules && sorted(landed.bag_rules.loot) !== sorted(JSON.parse(want))) p.push('the answer\'s section reads ' + JSON.stringify(landed.bag_rules.loot));
    if (sorted(await plan(other, 1)) !== sorted({ [dep]: 'deposit' })) p.push('the other account\'s plan moved: ' + sorted(await plan(other, 1)));
    /* the same key again, the source moved since: the same answer, nothing written */
    await db.query("insert into public.player_item_rules (user_id, slot, item_id, loot_rule) values ($1, 0, $2, 'ignore') on conflict (user_id, slot, item_id) do update set loot_rule = 'ignore'", [me, own]);
    await fresh();
    const again = await copy(me, 1, 0, key);
    if (JSON.stringify(again) !== JSON.stringify(landed)) p.push('the same key answered anew: ' + JSON.stringify(again));
    if (sorted(await plan(me, 1)) !== sorted(JSON.parse(want))) p.push('the same key wrote again: ' + sorted(await plan(me, 1)));
    return p;
  },

  'LD-IDEM': async (db) => {
    const bodies = async () => JSON.stringify((await db.query(`select p.oid::regprocedure::text as f, md5(p.prosrc) as h, coalesce(p.proacl::text, '') as acl
      from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1`)).rows);
    const rows = async () => JSON.stringify((await db.query('select proname, identity_args, grantee, note from public.hr_client_rpc_baseline order by 1, 2, 3')).rows);
    const before = JSON.stringify([await inventory(db), await bodies(), await rows()]);
    /* this file and 2027-04-24-loot-plan-copy.sql (F11), each applied again: nothing moves (each one's self-check runs again and rolls back).
       1130-lever-sweep.sql (Security 2026-12-04 E-2) moved the verb on after them (it answers hunt_open in a hunt): this file's §0 accepts only
       its own image, so that goes back first (this file's own text, inside the arm's rolled-back transaction), and 1130 is laid again after
       the two, as a retry of the staged tail does. */
    const own = readFileSync(MIG, 'utf8').replace(/\r\n/g, '\n');
    const head = own.indexOf('create or replace function public.hr_loot_rule_set(p_slot int, p_item text, p_rule text, p_idem uuid)');
    if (head < 0) return ['HARNESS: ' + FILE + ' no longer restates hr_loot_rule_set'];
    try {
      await db.exec(own.slice(head, own.indexOf('end $$;', head) + 'end $$;'.length));
      for (const m of [MIG, join(ROOT, 'supabase', 'migrations', '2027-04-24-loot-plan-copy.sql')]) {
        await db.exec(readFileSync(m, 'utf8').replace(/\r\n/g, '\n'));
      }
      /* 1186-keep-going.sql moved hr_company_line_set on after 1130, whose §0 accepts only its pre or post image: put 1130's own body
         back first (inside the rolled-back transaction), then lay 1130 and 1186 again, as a retry of the staged tail does. */
      const sweep = readFileSync(join(ROOT, 'supabase', 'migrations', '1130-lever-sweep.sql'), 'utf8').replace(/\r\n/g, '\n');
      const cl = sweep.indexOf('create or replace function public.hr_company_line_set(p_line text, p_value text, p_idem uuid)');
      if (cl < 0) return ['HARNESS: 1130-lever-sweep.sql no longer restates hr_company_line_set'];
      await db.exec(sweep.slice(cl, sweep.indexOf('end $fn$;', cl) + 'end $fn$;'.length));
      /* 1360-talents-one-route.sql restated hr_talent_auto_set and hr_talent_spend_plan whole after 1130, whose §0 accepts only its pre or post
         image: the bodies 1130 was written against (1073's and 1130's own pre images) go back first, then 1130, and 1360 again after it. */
      const plans = readFileSync(join(ROOT, 'supabase', 'migrations', '1073-talents-plan-server.sql'), 'utf8').replace(/\r\n/g, '\n');
      for (const fn of ['public.hr_talent_auto_set(', 'public.hr_talent_spend_plan(']) {
        const at = plans.indexOf('create or replace function ' + fn);
        if (at < 0) return ['HARNESS: 1073-talents-plan-server.sql no longer restates ' + fn];
        await db.exec(plans.slice(at, plans.indexOf('end $fn$;', at) + 'end $fn$;'.length));
      }
      /* 1366-talents-in-hunt.sql restated the two presses after them again: 1130's pre image of hr_talent_spend (1064's) and 1360's own
         hr_talent_build_save go back first, and 1366 is laid last. 1491-talent-reset-in-hunt.sql restated hr_talent_reset whole after 1130 the
         same way: 1130's pre image of it (1064's) goes back first, and 1491 is laid after 1366. 1531-own-party-stamina.sql restated
         hr_hunt_party_view whole after 1130 too: 1130's pre image (1093-party-rule.sql's, written in capitals) goes back, and 1531 is laid last. */
      const mig = (f) => readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n');
      /* one body as file `f` writes it (its create statement alone, any case), or null when the file no longer restates it */
      const bodyIn = (f, fn) => {
        const text = mig(f), at = text.toLowerCase().indexOf('create or replace function ' + fn), tag = at < 0 ? null : /\bas (\$\w*\$)/i.exec(text.slice(at));
        return tag ? text.slice(at, text.indexOf(tag[1], at + tag.index + tag[0].length) + tag[1].length) + ';' : null;
      };
      for (const [f, fn] of [['1064-roads-sample.sql', 'public.hr_talent_spend('], ['1064-roads-sample.sql', 'public.hr_talent_reset('], ['1360-talents-one-route.sql', 'public.hr_talent_build_save('],
        ['1093-party-rule.sql', 'public.hr_hunt_party_view(']]) {
        const body = bodyIn(f, fn);
        if (!body) return ['HARNESS: ' + f + ' no longer restates ' + fn];
        await db.exec(body);
      }
      await db.exec(sweep);
      await db.exec(mig('1360-talents-one-route.sql'));
      await db.exec(mig('1366-talents-in-hunt.sql'));
      await db.exec(mig('1491-talent-reset-in-hunt.sql'));
      await db.exec(mig('1531-own-party-stamina.sql'));
      /* 1587-friends-stay-grouped.sql moved the seat clock inside 1531's view, so it is laid after it */
      await db.exec(mig('1587-friends-stay-grouped.sql'));
      /* 1706-party-invite-cancel.sql added the invitations inside 1587's view, so it is laid after it */
      await db.exec(mig('1706-party-invite-cancel.sql'));
      /* 1911-party-hunt-risk.sql added the running hunt's Risk inside 1706's view, so it is laid after it */
      await db.exec(mig('1911-party-hunt-risk.sql'));
      /* 1219-one-hunt-road-pick.sql dropped the road's party columns (one kind of hunt), which 1186's self-check reads: its columns go back first
         (inside the rolled-back transaction), then 1186, and 1219 again after it, as a retry of the staged tail does. */
      /* 1575-stamina-to-work.sql patched hr_hunt_resume and three after-hunt bodies after 1186, whose §0 accepts only its own images: 1575's one
         patch loop runs backwards first (its own list, was and now changed over), and 1575 is laid again after 1186. */
      const work = mig('1575-stamina-to-work.sql');
      const loop = /do \$mig\$[\s\S]*?end \$mig\$;/g, patch = (work.match(loop) || []).find((d) => d.includes('t(n, fn, was, now_) order by n loop'));
      if (!patch) return ['HARNESS: 1575-stamina-to-work.sql no longer patches by one list'];
      /* 1795-party-stamina-to-work.sql wrote hr_hunt_resume whole on 1575's image, so 1575's loop finds none of its own text there: 1575's image goes
         back first (1186's body and 1575's patch, whose other bodies are already patched and skipped), and 1795 is laid again after 1681 */
      const resume = bodyIn('1186-keep-going.sql', 'public.hr_hunt_resume(');
      if (!resume) return ['HARNESS: 1186-keep-going.sql no longer restates hr_hunt_resume'];
      await db.exec(resume);
      await db.exec(patch);
      await db.exec(patch.replace('t(n, fn, was, now_) order by n loop', 't(n, fn, now_, was) order by n desc loop').replace(/^\s*continue when strpos.*$/m, ''));
      await db.exec('alter table public.hr_road_grounds add column if not exists party boolean not null default false, add column if not exists solo_from integer');
      /* 1638-early-levels-keep-going-catalogue.generated.sql moved the early grounds' Levels (the Sewer first), and 1186's and 1239's self-checks
         read the road as it stood (1334's rows): those go back first, and 1638 is laid after 1239. */
      await db.exec(`update public.hr_road_grounds set ord = -1 where hunt_id = 'meadowbrook_thicket';
        update public.hr_road_grounds set ord = 2, band_hi = 19 where hunt_id = 'millrace_sewer';
        update public.hr_road_grounds set ord = 1, band_lo = 5, band_hi = 15 where hunt_id = 'meadowbrook_thicket';
        update public.hr_road_grounds set band_lo = 10 where hunt_id = 'wickstead'`);
      /* 1912-party-told-before-bold.sql gave hr_carry_on one more argument, and 1186's precondition and self-check name it under the three it had: it stands
         under those while 1186 is laid (its own body, naming no Risk), then it is itself again, and 1912, laid last, gives it back its grant. */
      const press = (await db.query("select pg_get_functiondef('public.hr_carry_on(integer[],bigint,uuid,jsonb)'::regprocedure) as d")).rows[0].d;
      const before1912 = press.replace(', p_risks jsonb DEFAULT NULL::jsonb)', ')').replaceAll('p_risks', 'null::jsonb');
      if (before1912.includes('p_risks') || before1912 === press) return ['HARNESS: hr_carry_on no longer takes p_risks as 1912 wrote it'];
      await db.exec('drop function public.hr_carry_on(integer[],bigint,uuid,jsonb)');
      await db.exec(before1912);
      await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', '1186-keep-going.sql'), 'utf8').replace(/\r\n/g, '\n'));
      await db.exec('drop function public.hr_carry_on(integer[],bigint,uuid)');
      await db.exec(press);
      await db.exec(work);
      /* 1645-work-amounts.sql patched the trade's after-hunt body after 1575, and 1681-work-switch-marker.sql the jobs view after 1645;
         1689-work-row-each.sql restated its quotes and 1693-tool-fittings.sql patched the job bodies after them all, and 1800-tools-wear-from.sql the job's close after it;
         1795-party-stamina-to-work.sql restated hr_hunt_resume after 1575, and 1801-world-boss-after.sql after it */
      for (const f of ['1645-work-amounts.sql', '1681-work-switch-marker.sql', '1689-work-row-each.sql', '1693-tool-fittings.sql', '1800-tools-wear-from.sql', '1795-party-stamina-to-work.sql', '1801-world-boss-after.sql']) await db.exec(mig(f));
      await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', '1219-one-hunt-road-pick.sql'), 'utf8').replace(/\r\n/g, '\n'));
      /* 1239-road-pick-never-down.sql restated hr_road_pick after 1219 (lane/ladder-10-30): laying 1219 again puts 1219's pick back, so
         1239 is laid after it, as a retry of the staged tail does (without it the arm reads 1219's older pick as "a body moved"). */
      await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', '1239-road-pick-never-down.sql'), 'utf8').replace(/\r\n/g, '\n'));
      await db.exec(mig('1638-early-levels-keep-going-catalogue.generated.sql'));
      /* 1288-store-day-budget.sql restated hr_loot_dispatch (the store's day for town goods, N-17): this file laid again puts the older Dispatch
         back, so 1288 is laid after it. */
      await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', STORE_FILE), 'utf8').replace(/\r\n/g, '\n'));
      /* 1438-ground-caches.sql restated hr_loot_rule_set (the open plans) and hr_loot_plan_refusal after 1130: laying 1130 again puts 1130's
         setter back, so 1438 is laid after it (its §0 takes 1130's image as its pre), as a retry of the staged tail does. */
      await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', CACHE_FILE), 'utf8').replace(/\r\n/g, '\n'));
      /* 1457-market-wanted.sql restated hr_loot_dispatch after 1288 (Sell meets the Wanted orders first): laying 1288 again puts 1288's Dispatch
         back, so 1457 is laid after it, as a retry of the staged tail does. */
      /* 1550-market-trait-filter.sql restated hr_assert_grant_hygiene and hr_market_mine after 1457 and grew hr_market_pieces to eight
         arguments: laying 1457 again puts its hygiene back, whose engine allowlist names the six-argument browse, so the engine's execute on
         the eight-argument one goes back to 1550's pre state first (inside the rolled-back transaction), and 1550 is laid after 1457, as a
         retry of the staged tail does. 1511-rare-sealed.sql restated hr_market_piece_wants after 1457: its body alone goes back after 1457
         (the whole file would lay hr_trait_pieces_view, which 1512 and 1540 moved on again). */
      await db.exec(`do $x$ begin if exists (select 1 from pg_roles where rolname = 'hr_engine')
        and to_regprocedure('public.hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)') is not null then
        revoke execute on function public.hr_market_pieces(uuid, integer, text, text, text, integer, text, integer) from hr_engine; end if;
        /* and 1565's read, which 1457's allowlist does not name (1550's does) */
        if exists (select 1 from pg_roles where rolname = 'hr_engine') and to_regprocedure('public.hr_talent_test_read(uuid,integer,jsonb)') is not null then
        revoke execute on function public.hr_talent_test_read(uuid, integer, jsonb) from hr_engine; end if;
        /* and 1618's two doors, which neither allowlist names (1618's own does, laid after 1550) */
        if exists (select 1 from pg_roles where rolname = 'hr_engine') and to_regprocedure('public.hr_hunt_look(uuid,integer,text,bigint)') is not null then
        revoke execute on function public.hr_hunt_look(uuid, integer, text, bigint), public.hr_hunt_look_put(uuid, bigint, text, text, bigint, jsonb, jsonb, text) from hr_engine; end if; end $x$;`);
      await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', DISPATCH_FILE), 'utf8').replace(/\r\n/g, '\n'));
      const wants = bodyIn('1511-rare-sealed.sql', 'public.hr_market_piece_wants(');
      if (!wants) return ['HARNESS: 1511-rare-sealed.sql no longer restates hr_market_piece_wants'];
      await db.exec(wants);
      await db.exec(mig('1550-market-trait-filter.sql'));
      await db.exec(mig('1618-hunt-look-ahead.sql'));
      /* 1705-wanted-top-quantity.sql edits the item page and the Wanted read after 1618 */
      await db.exec(mig('1705-wanted-top-quantity.sql'));
      /* 1804-market-word-push.sql edited 1550's hr_market_mine, so it is laid after it */
      await db.exec(mig('1804-market-word-push.sql'));
      /* and 1565-talent-test.sql, whose engine grant was taken back above */
      await db.exec(mig('1565-talent-test.sql'));
      await db.exec(mig('1912-party-told-before-bold.sql'));
      /* 1913-party-fall-together.sql edited 1911's hr_hunt_party_view, so it is laid after them */
      await db.exec(mig('1913-party-fall-together.sql'));
    } catch (e) { return ['the second apply RAISED: ' + String(e.message).split('\n')[0]]; }
    const after = JSON.stringify([await inventory(db), await bodies(), await rows()]);
    if (before === after) return [];
    /* name the first thing that moved: the schema, a body (with its grants) or a baseline row */
    const rowsOf = (part) => { const v = typeof part === 'string' && /^[[{]/.test(part) ? JSON.parse(part) : part;
      return (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.entries(v) : [v]).map((r) => JSON.stringify(r)); };
    const [b, a] = [JSON.parse(before), JSON.parse(after)].map((x) => x.map(rowsOf));
    const moved = ['the schema', 'a body', 'a baseline row'].map((what, i) => [what, b[i].filter((r) => !a[i].includes(r)), a[i].filter((r) => !b[i].includes(r))])
      .find(([, was, now]) => was.length || now.length);
    return ['a second apply moved ' + (moved ? moved[0] + ': was ' + String(moved[1][0]).slice(0, 160) + ', now ' + String(moved[2][0]).slice(0, 160) : 'the schema, a body or a baseline row')];
  },
};

/* Each mutant, planted in the body the chain runs (this file's, or the later one `file` names), that file's self-check turned off. */
const MUTANTS = [
  /* F11 (2027-04-24-loot-plan-copy.sql): planted in the live bodies, 4031-account-item-rules.sql the last to write them (a chain replayed over a planted older
     author stops at its md5 pin) */
  { arm: 'LD-COPY', fn: COPY, why: 'the source is read across accounts',
    pairs: [['  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_from) then', '  if not exists (select 1 from public.player_state where slot = p_from) then'],
      ["             where r.user_id = v_uid and r.slot = p_from and r.loot_rule <> 'keep') s", "             where r.slot = p_from and r.loot_rule <> 'keep' and r.user_id = (select ps.user_id from public.player_state ps where ps.slot = p_from order by ps.user_id = v_uid desc limit 1)) s"]] },
  { arm: 'LD-COPY', fn: COPY, why: 'a decided key copies again',
    find: '  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n  if not public.hr_rpc_gate', repl: '  if not public.hr_rpc_gate' },
  { arm: 'LD-COPY', fn: COPY, why: 'the copy writes nothing',
    find: '    perform public.hr_item_rule_put(v_uid, p_slot, v_row.item_id, v_row.locked, v_row.want, v_row.restock);\n', repl: '' },
  { arm: 'LD-FULL', fn: DISPATCH, why: 'a deposit ignores the Storage room',
    find: '      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then', repl: '      if false and not public.hr_storage_room_fits(v_uid, v_row.item_id) then' },
  { arm: 'LD-PLAY', fn: DISPATCH, why: 'the sale pays twice the catalogue bid',
    find: '      v_gold   := v_gold + v_q * v_row.unit;', repl: '      v_gold   := v_gold + 2 * v_q * v_row.unit;' },
  { arm: 'LD-PLAY', fn: DISPATCH, why: 'a hunting hero is dispatched',
    find: '  if public.hr_hunt_away(v_s.hunt_id) then', repl: '  if false then' },
  { arm: 'LD-PLAY', fn: DISPATCH, why: 'a locked stack is dispatched',
    find: '    if v_row.locked then v_locked := v_locked + 1; continue; end if;', repl: '    if false then v_locked := v_locked + 1; continue; end if;' },
  { arm: 'LD-PLAY', fn: PICKUP, why: 'a sell plan sells at pickup again',
    find: "       and r.loot_rule = 'ignore' and not r.locked", repl: "       and r.loot_rule in ('ignore', 'sell') and not r.locked" },
  /* Both key checks out (one backend cannot race two presses, so either check alone still answers the replay here). */
  { arm: 'LD-REPLAY', fn: DISPATCH, why: 'a decided key runs again',
    pairs: [['  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n  -- SETTLE', '  v_r := null;\n  -- SETTLE'],
      ['  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);\n  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;\n  -- A hero', '  v_r := null;\n  -- A hero']] },
  /* hr_loot_plan_refusal's last author is 1438-ground-caches.sql (the open plans), so its two mutants are planted there */
  { arm: 'LD-SETTER', file: CACHE_FILE, why: 'the setter takes a start-kit sell plan',
    find: "    when p_plan = 'sell' and (exists (select 1 from public.hr_start_inventory k where k.item_id = p_item)", repl: "    when false and (exists (select 1 from public.hr_start_inventory k where k.item_id = p_item)" },
  { arm: 'LD-KIT', file: CACHE_FILE, why: 'a start-kit deposit is refused again',
    find: "    when p_plan = 'sell' and (exists (select 1 from public.hr_start_inventory k where k.item_id = p_item)", repl: "    when p_plan in ('sell', 'deposit') and (exists (select 1 from public.hr_start_inventory k where k.item_id = p_item)" },
];

function selfCheckOff(file = FILE) {
  const src = readFileSync(join(ROOT, 'supabase', 'migrations', file), 'utf8').replace(/\r\n/g, '\n');
  const m = src.match(/\n(-- (?:── )?§\d+ SELF-CHECK[^\n]*(?:\n--[^\n]*)*)\n(do \$(\w*)\$)/);
  if (!m) throw new Error('no self-check heading in ' + file);
  return [m[1] + '\n' + m[2], m[1] + '\ncreate or replace function pg_temp.ld_selfcheck_off() returns void language plpgsql as $' + m[3] + '$'];
}

/* LD-IDEM lays the older files again as a retry of the tail would. The Talents of today (1809, 1810) dropped the tables and the presses those files
   write, so it runs on the chain as it stood before them; what 1810 itself moves is its own guard's (tests/talent-roads.mjs, tests/schema-drift.mjs). */
const BEFORE = Object.freeze({ 'LD-IDEM': '1939-weapon-abilities-purse-plan-cache.sql' });

async function runArms(db, ctx, only) {
  const out = [];
  for (const [name, fn] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    await db.query('begin');
    let problems;
    try { problems = await fn(db, ctx); } catch (e) { problems = ['HARNESS: ' + String(e.message).slice(0, 400)]; }
    finally { await db.query('rollback'); }
    out.push({ name, problems });
  }
  return out;
}

async function main() {
  const ctx = await harness();
  if (!MUTATE) {
    let db;
    try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(1); }
    await ctx.H.pinDice(db);
    const res = await runArms(db, ctx, Object.keys(ARMS).filter((name) => !BEFORE[name]));
    await db.close().catch(() => {});
    for (const [name, upTo] of Object.entries(BEFORE)) {
      const old = (await bootReplay({ upTo })).db;
      res.push(...await runArms(old, ctx, [name]));
      await old.close().catch(() => {});
    }
    let bad = 0;
    for (const r of res) {
      if (r.problems.length) { bad++; for (const x of r.problems) console.error(`✗ ${r.name}: ${x}`); }
      else console.log(`✓ ${r.name}`);
    }
    console.log(bad ? `loot-dispatch: ${bad} of ${res.length} arms red` : `loot-dispatch: green — ${res.length} arms`);
    process.exit(bad ? 1 : 0);
  }
  let missed = 0;
  /* hr_loot_dispatch is planted in the live body: 1457 writes it last whole and 2730-training-in-town.sql splices it at a pinned md5, so a
     chain replayed over a planted 1457 stops at that pin */
  let live = null;
  for (const mu of MUTANTS) {
    let db;
    if (mu.fn) {
      if (!live) { live = (await bootReplay()).db; await ctx.H.pinDice(live); }
      const was = (await live.query('select pg_get_functiondef($1::regprocedure) as d', [mu.fn])).rows[0].d.replace(/\r/g, '');
      const edits = mu.pairs || [[mu.find, mu.repl]];
      if (edits.some(([find]) => was.split(find).length !== 2)) { console.error(`✗ HARNESS ${mu.arm} (${mu.why}): ${mu.fn} does not hold the anchor exactly once`); missed++; continue; }
      await live.exec(edits.reduce((d, [find, repl]) => d.replace(find, () => repl), was));
      const [r] = await runArms(live, ctx, [mu.arm]);
      await live.exec(was);
      const real = r.problems.filter((x) => !x.startsWith('HARNESS') && !x.startsWith('CONTROL'));
      if (real.length) console.log(`✓ ${mu.arm} catches: ${mu.why} — ${real[0].slice(0, 140)}`);
      else { console.error(`✗ ${mu.arm} MISSED: ${mu.why}${r.problems.length ? ' (' + r.problems[0].slice(0, 200) + ')' : ''}`); missed++; }
      continue;
    }
    try { ({ db } = await bootReplay({ patches: new Map([[mu.file || FILE, [selfCheckOff(mu.file), ...(mu.pairs || [[mu.find, mu.repl]])]]]),
      /* The arms play a real hunt on today's engine: a chain cut here holds an older world shape (2027-02-11-no-fight's
         catalogue moved it), so every settle answers world_shape_pending and the hunt picks up nothing. */
      fullChain: 'the arms play a hunt on the engine of today, which needs the catalogue and world shape of the files after this one' })); }
    catch (e) { console.error(`✗ HARNESS ${mu.arm} (${mu.why}): the patched chain would not boot: ${String(e.message).split('\n').slice(0, 2).join(' ')}`); missed++; continue; }
    await ctx.H.pinDice(db);
    const [r] = await runArms(db, ctx, [mu.arm]);
    const real = r.problems.filter((x) => !x.startsWith('HARNESS') && !x.startsWith('CONTROL'));
    if (real.length) console.log(`✓ ${mu.arm} catches: ${mu.why} — ${real[0].slice(0, 140)}`);
    else { console.error(`✗ ${mu.arm} MISSED: ${mu.why}${r.problems.length ? ' (' + r.problems[0].slice(0, 200) + ')' : ''}`); missed++; }
    await db.close().catch(() => {});
  }
  console.log(missed ? `loot-dispatch --mutate: ${missed} of ${MUTANTS.length} MISSED` : `loot-dispatch --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
