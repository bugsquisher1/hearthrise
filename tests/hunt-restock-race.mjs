#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-restock-race.mjs — A HUNT'S TOP-UP FROM STORAGE BESIDE THE ACCOUNT'S OTHER STORAGE WRITERS, ON REAL BACKENDS: THE RACES
//   PGLITE CAN'T RUN (Security review of S-81, 2026-12-06; supabase/migrations/1176-hunt-restock-storage.sql,
//   docs/design/redesign/13-security-list.md S-81).
//
//   node tests/hunt-restock-race.mjs                the proof; exit 0 = no unit taken twice or lost, no settle or start waited, no deadlock
//   node tests/hunt-restock-race.mjs --only=R1,R7   those races
//   node tests/hunt-restock-race.mjs --mutate       every planted defect must turn its race red
//
// WHY THIS IS NOT IN tests/hunt-restock-storage.mjs. PGlite is ONE backend: there a Withdraw runs before the settle began or after it
// committed, never between, so it can never show that the Storage key and the row locks admit ONLY those orders. This file replays the same
// chain on PostgreSQL 17 (tools/pg-replay.mjs, production's major version), one backend per actor, and pins each overlap open (a held
// transaction or a gate connection, the actor seen parked in pg_stat_activity), as tests/hunt-carry-race.mjs does, so each race plays the
// interleaving it names, every run. A client press goes as PostgREST sends it: one transaction, `authenticated`, the claim local.
//
// THE CONTRACT UNDER TEST (1176 §3 and its header's CONCURRENCY): the settle's restock never waits on a lock. It TRIES the account's Storage
// key (hr:depot, which every Storage writer takes) and takes each Storage row FOR UPDATE SKIP LOCKED; a busy key or row skips this top-up.
// Every debit is `qty - n` on a row it holds. So a writer holding the key makes the settle skip, a settle holding it makes the writer wait,
// and no unit is taken twice or lost either way. The start's top-up TRIES the same key. Two settles of one account queue on its purse
// (hr_purse_lock, before any restock), so two hunts of one account never top up from one stack at once.
//
//   R1  the settle holds the account's Storage (its top-up made, its transaction open); hero 1 Withdraws from the same stack: the Withdraw
//       waits on the Storage KEY (advisory), then lands on what the top-up left, or is refused with the true stack
//   R2  hero 1's Withdraw holds the Storage key and the stack (its transaction open); hero 0's settle runs: it finishes WITHOUT WAITING and
//       tops up nothing (the key is busy); after the Withdraw commits, the next settle tops up from what it left
//   R3  the same with a deposit that adds to the stack: the settle skips and never waits; the deposit lands whole
//   R4  the settle's top-up takes the LAST of a stack (its row deleted) while hero 1's deposit waits on the key: the deposit makes a new stack
//   R5  hero 0's and hero 1's hunts settle at once (two instances, one account, one stack): the second queues on the account's purse, then
//       tops up from what the first left; no unit is taken twice
//   R6  hero 2 presses Enter while hero 1's Withdraw holds the Storage key: the door's draw and top-up TRY the key, so it starts without
//       waiting and carries only its bag
//   R7  THE DEADLOCK WITNESS: a transaction that holds the account's Storage key and then asks for the hunt's instance row (Carry on's order:
//       hr_carry_on takes the key, then a door's hr_hunt_enter_for takes the party instance FOR UPDATE) beside the settle that already holds
//       that instance and reaches its restock: the settle skips the key and commits, the other then gets the row; no 40P01. A restock that
//       WAITED for the key would close the cycle (the mutant below deadlocks)
//   R8  the storm: every round both hunts settle and hero 2 deposits or Withdraws, all at once and unparked; the book after every round,
//       then both hunts Leave and everything comes home
//
// THE BOOK, after every race, for the account and the item: every hero's bag + Storage + every hunt bag's left + on their way + eaten = what
// the account held when the race began; Storage's change = the depot side of the depot_restock rows - the bank rows (hr_bank_move_stack
// journals the bag's delta: a Withdraw +n, a deposit -n); every depot_restock pair matched (one -n on side depot, one +n on side bag).
//
// mutant-anchors: supabase/migrations/1176-hunt-restock-storage.sql supabase/migrations/2821-hearth-stock-burn.sql
// ci-step: pg17 | Hunt restock from Storage races - a top-up beside a Withdraw, a deposit, a start and a second hunt (PostgreSQL 17)
// ci-run: node tests/hunt-restock-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-restock-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster. Env: HR_PG_PORT,
// HR_PG_DATA, HR_PG_BIN; HR_PG_TEMPLATE = an existing chain database to clone, 1176 applied over it, instead of the build of the whole chain.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const LANE_FILES = ['1176-hunt-restock-storage.sql', '2821-hearth-stock-burn.sql'];
const U = H.UIDS[0];
const FROM = Date.UTC(2026, 11, 1, 12, 0, 0);
const HUNT = 'mill_cellar';
const SHRIMP = 'cooked_shrimp';
const SKILLS = ['melee', 'ranged', 'magic', 'defense'];
const eat = (id) => ({ action: { type: 'consume', id }, conditions: [{ metric: 'self_hp_pct', op: 'lt', value: 99 }], join: 'and' });
const OPTIONS = { supply_source: 'mine', on_empty: 'switch', gold_floor: 0, slots: [eat(SHRIMP), eat('salted_shrimp')] };
/* Hero 0: a Level 10 on the fixture ground eating its own shrimp from a line of 20, so after one save its line is spent from and far
   under its low mark (151): any settle with shrimp in Storage tops it up. */
const HERO = { fromMs: FROM, level: 10, hp: 20, gold: 100000, inv: { [SHRIMP]: 20 }, bag: [{ item: SHRIMP, qty: 20 }], options: OPTIONS };
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const js = (x) => JSON.stringify(x);
const harness = (m) => Object.assign(new Error(m), { harness: true });
const guard = (p) => p.then((v) => v, (e) => ({ threw: String(e && e.message).split('\n')[0], code: e && e.code }));
const ok = (r) => r && r.ok === true;

/* A --mutate defect, planted in every world built while it is set. */
let PLANT = null;

/* ── THE WORLD: a fresh database; hero 0 hunting; heroes 1 and 2 of the same account in town (or hero 1 hunting too); one connection an actor ── */
async function world(M, o = {}) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  const conns = [];
  const open = async (label) => {
    const c = await attachPg(name);
    c.label = label;
    c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p;
    conns.push(c);
    return c;
  };
  const w = { db, name, conns, problems: [], notes: [] };
  /* a chain template older than this lane's last edit: its file over the clone (its §0 accepts the images it replaces) */
  if (TEMPLATE) for (const f of LANE_FILES) await db.exec(readFileSync(join(H.ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n'));
  await H.pinDice(db);
  if (PLANT) await PLANT(db);
  w.gate = await open('gate'); w.gate2 = await open('gate2'); w.watch = await open('watch');
  w.A = await open('A'); w.B = await open('B'); w.S = await open('settle0'); w.T = await open('settle1');
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  w.pin = async (ms) => { for (const c of [db, ...conns]) await c.query(`select set_config('hr.test_now', $1, false)`, [new Date(ms).toISOString()]); };
  await w.pin(FROM);
  await db.query('begin');
  try {
    w.h = await H.hunter(db, M, HERO);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
    for (const s of [1, 2]) {
      const r = (await db.query('select public.hr_create_character($1) r', [s])).rows[0].r;
      if (!r || (r.ok !== true && r.created !== true)) throw harness(`hero ${s} refused: ${js(r)}`);
    }
    await db.query(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot in (1, 2)`, [U]);
    await db.query('delete from public.player_inventory where user_id = $1 and slot in (1, 2) and item_id = $2', [U, SHRIMP]);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 1, $2, 20), ($1, 2, $2, $3)', [U, SHRIMP, o.bag2 ?? 300]);
    if (o.second) w.sid1 = await secondHunter(db, M, 1);
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    await db.query('commit');
  } catch (e) { await db.query('rollback').catch(() => {}); await w.close(); throw e; }
  /* one save each: the hunts eat from their lines, so every line is spent from and under its low mark before Storage holds any shrimp */
  await settle(w, M, FROM + 10000, 0);
  if (o.second) await settle(w, M, FROM + 10000, 1);
  if (o.storage) await w.db.query('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, $3, now())', [U, SHRIMP, o.storage]);
  await w.db.exec('delete from public.hr_rate_counters');
  w.start = await account(w.db);
  w.mark = w.start.mark;
  return w;
}

/* Hero `slot` of the account hunting beside hero 0: Level 10, low on HP, eating its own shrimp, entered by the real door and set on the
   same clock as hero 0's hunt (its own instance). */
async function secondHunter(db, M, slot) {
  await db.query(`insert into public.player_skills (user_id, slot, skill_id, xp) select $1, $2, t.k, t.x from unnest($3::text[], $4::bigint[]) t(k, x)
                   on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [U, slot, SKILLS, SKILLS.map((k) => M.XP.skillXpForLevel(k, 10))]);
  await db.query('update public.player_state set level_xp = $3, hp = 20 where user_id = $1 and slot = $2', [U, slot, M.XP.charXpForLevel(10)]);
  const opt = (await db.query('select public.hr_action_set_options($1, 0, $2::jsonb, $3::uuid) r', [slot, js(OPTIONS), idem()])).rows[0].r;
  if (!ok(opt)) throw harness(`hero ${slot}'s options refused: ${js(opt)}`);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [U]);
  const e = (await db.query(`select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid) r`, [slot, HUNT, js([{ item: SHRIMP, qty: 20 }]), idem()])).rows[0].r;
  if (!ok(e)) throw harness(`hero ${slot}'s enter refused: ${js(e)}`);
  const sid = e.session.id;
  const t = `to_timestamp(${Math.floor(FROM / 1000)}::double precision)`;
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [sid]);
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = (select instance_id from public.hunt_sessions where id = $1)`, [sid]);
  return sid;
}

/* ── THE SETTLE: its read and proposal on the connection that commits it (hunt-settle.js's three pieces), the commit left to race ── */
async function proposal(w, M, toMs, slot = 0, c = slot ? w.T : w.S) {
  await w.pin(toMs);
  const exec = H.makeExec(c);
  const plan = await M.HS.readHuntSettle({ exec, user: U, slot, grounds: H.groundsOf(M), atMs: toMs }, 'tick');
  if (plan.answer) throw harness(`hero ${slot}'s read to +${toMs - FROM} answered ${js(plan.answer)}`);
  const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
  if (!p.out.accrued) throw harness(`hero ${slot}'s proposal answered ${js(p.out).slice(0, 200)}`);
  return { commit: (cc) => M.HS.commitHuntSettle(H.makeExec(cc), { ...p.commit, project: null }) };
}
async function settle(w, M, toMs, slot = 0) {
  const p = await proposal(w, M, toMs, slot);
  const res = await p.commit(slot ? w.T : w.S);
  if (!ok(res)) w.problems.push(`CONTROL: hero ${slot}'s settle to +${toMs - FROM} answered ${js(res).slice(0, 240)}`);
  return res;
}
/* A transaction left open after `fn` ran in it: its locks held until commit() */
async function held(c, fn) {
  await c.exec('begin');
  try { return { v: await fn(c), commit: () => c.exec('commit') }; } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}

/* ── THE CLIENT: one intent as PostgREST sends it (`authenticated`, the claim local), committed or held open ── */
async function clientOpen(c, sql, params) {
  await c.exec('begin');
  try {
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [U]);
    await c.exec('set local role authenticated');
    const r = await c.query(sql, params);
    return { v: Object.values(r.rows[0])[0], commit: () => c.exec('commit') };
  } catch (e) { await c.exec('rollback').catch(() => {}); throw e; }
}
const asClient = async (c, sql, params) => { const h = await clientOpen(c, sql, params); await h.commit(); return h.v; };
const BANK = 'select public.hr_bank_move($1::int, $2::text, $3::bigint, $4::text, $5::uuid) r';
const withdraw = (c, slot, qty) => asClient(c, BANK, [slot, SHRIMP, qty, 'withdraw', idem()]);
const deposit = (c, slot, qty) => asClient(c, BANK, [slot, SHRIMP, qty, 'deposit', idem()]);
const enter = (c, slot, qty) => asClient(c, 'select public.hr_hunt_enter($1::int, $2::text, $3::jsonb, 0, null, $4::uuid) r', [slot, HUNT, js([{ item: SHRIMP, qty }]), idem()]);
const leave = (c, slot) => asClient(c, 'select public.hr_hunt_leave($1::int, $2::uuid) r', [slot, idem()]);

/* ── WAITS, SEEN IN pg_stat_activity ── */
/* The actor's backend is parked on a real lock; the evidence is what Postgres says, not a sleep. */
async function parked(w, c, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const r = (await w.watch.query('select wait_event_type t, wait_event e, pg_blocking_pids(pid) b from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (r && r.t === 'Lock') return { event: r.e, by: r.b, note: `${c.label} (pid ${c.pid}) waits on ${r.e}, blocked by ${js(r.b)}` };
    if (Date.now() - t0 > ms) { w.problems.push(`CONTROL: ${c.label} never parked on a lock (last ${js(r)})`); return null; }
    await sleep(5);
  }
}
/* `run` (an actor's guarded promise) must finish while `holders` keep their transactions open: a wait on any of them is the defect. */
async function finishesAlone(w, c, run, holders, label, ms = 20000) {
  let done = false;
  run.then(() => { done = true; });
  const t0 = Date.now();
  while (!done) {
    const r = (await w.watch.query('select wait_event_type t, wait_event e, pg_blocking_pids(pid) b from pg_stat_activity where pid = $1', [c.pid])).rows[0];
    if (!done && r && r.t === 'Lock' && (r.b || []).some((p) => holders.includes(p))) {
      w.problems.push(`${label}: WAITED on a ${r.e} lock held by ${js(r.b)} (the account's Storage holder): it must try the key and skip, never wait`);
      return false;
    }
    if (Date.now() - t0 > ms) { w.problems.push(`${label}: did not finish in ${ms} ms while the account's Storage was held`); return false; }
    await sleep(5);
  }
  return true;
}

/* ── THE BOOK ── */
async function account(db) {
  const r = (await db.query(`select
      coalesce((select sum(qty) from public.player_inventory where user_id = $1 and item_id = $2), 0)::bigint inv,
      coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)::bigint bank,
      coalesce((select sum(b.qty_left) from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and b.item_id = $2), 0)::bigint left_,
      coalesce((select sum(p.qty) from public.hunt_bag_pending p where p.user_id = $1 and p.item_id = $2), 0)::bigint pending,
      coalesce((select sum((l.meta->'items'->>$2)::bigint) from public.player_ledger l where l.user_id = $1 and l.intent = 'supply_own'), 0)::bigint eaten,
      (select coalesce(max(id), 0) from public.player_ledger)::bigint mark`, [U, SHRIMP])).rows[0];
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)]));
}
async function journal(db, mark) {
  const r = (await db.query(`select
      coalesce(sum(qty) filter (where intent = 'depot_restock' and meta->>'side' = 'depot'), 0)::bigint dep,
      coalesce(sum(qty) filter (where intent = 'depot_restock' and meta->>'side' = 'bag'), 0)::bigint depbag,
      count(*) filter (where intent = 'depot_restock' and meta->>'side' = 'depot')::int dep_rows,
      count(*) filter (where intent = 'depot_restock' and meta->>'side' = 'bag')::int depbag_rows,
      coalesce(sum(qty) filter (where kind = 'bank'), 0)::bigint bank_rows
    from public.player_ledger where user_id = $1 and item_id = $2 and id > $3`, [U, SHRIMP, mark])).rows[0];
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)]));
}
const total = (b) => b.inv + b.bank + b.left_ + b.pending + b.eaten;
/* What every race must leave: the account's units where they were or eaten, Storage's every move journalled once, every pair matched. */
async function audit(w, label) {
  const b = await account(w.db);
  const j = await journal(w.db, w.mark);
  if (total(b) !== total(w.start)) {
    w.problems.push(`${label}: UNITS: bags ${b.inv} + Storage ${b.bank} + hunt bags ${b.left_} + on their way ${b.pending} + eaten ${b.eaten} = ${total(b)} <> the ${total(w.start)} the account began with ${js(b)}`);
  }
  if (b.bank - w.start.bank !== j.dep - j.bank_rows) {
    w.problems.push(`${label}: JOURNAL: Storage moved ${b.bank - w.start.bank}, its journal says ${j.dep - j.bank_rows} (depot_restock ${j.dep}, bank rows ${j.bank_rows})`);
  }
  if (j.dep + j.depbag !== 0 || j.dep_rows !== j.depbag_rows) w.problems.push(`${label}: PAIRS: depot_restock rows are not matched pairs ${js(j)}`);
  return { ...b, ...j };
}

/* ── THE RACES ── */
const RACES = {
  async R1(M) {
    const w = await world(M, { storage: 500 });
    const p = await proposal(w, M, FROM + 20000);
    const hs = await held(w.S, (c) => p.commit(c));
    if (!ok(hs.v)) w.problems.push(`CONTROL: the held settle answered ${js(hs.v).slice(0, 240)}`);
    const topped = Number((await w.S.query(`select coalesce(-sum(qty), 0)::bigint n from public.player_ledger where user_id = $1 and intent = 'depot_restock' and meta->>'side' = 'depot' and id > $2`, [U, w.mark])).rows[0].n);
    if (!(topped > 0)) w.problems.push('CONTROL: the held settle topped up nothing, so nothing held the stack');
    const wd = guard(withdraw(w.A, 1, 250));
    const pk = await parked(w, w.A);
    if (pk) w.notes.push(pk.note);
    if (pk && pk.event !== 'advisory') w.problems.push(`R1: the Withdraw waited on ${pk.event}, not on the account's Storage key: the settle held Storage rows without the key`);
    await hs.commit();
    const a = await wd;
    const n = await audit(w, 'R1');
    const left = 500 - topped;
    if (left >= 250 ? !(ok(a) && n.bank === left - 250) : !(a && a.error === 'insufficient_bank' && Number(a.have) === left)) {
      w.problems.push(`R1: the Withdraw of 250 after a top-up of ${topped} from 500 answered ${js(a).slice(0, 200)} with Storage at ${n.bank}: it did not read what the top-up left`);
    }
    w.notes.push(`top-up ${topped}; Withdraw ${ok(a) ? 'landed' : a && a.error}; book ${js(n)}`);
    return w;
  },
  R2: (M) => heldWriter(M, 'R2', (c) => clientOpen(c, BANK, [1, SHRIMP, 50, 'withdraw', idem()]), -50),
  R3: (M) => heldWriter(M, 'R3', (c) => clientOpen(c, BANK, [1, SHRIMP, 15, 'deposit', idem()]), 15),
  async R4(M) {
    const w = await world(M, { storage: 100 });
    const p = await proposal(w, M, FROM + 20000);
    const hs = await held(w.S, (c) => p.commit(c));
    const gone = Number((await w.S.query('select count(*)::int n from public.account_bank where user_id = $1 and item_id = $2', [U, SHRIMP])).rows[0].n) === 0;
    if (!gone) w.problems.push('CONTROL: the held settle\'s top-up did not take the last of the stack (its row is still there)');
    const dp = guard(deposit(w.A, 1, 15));
    const pk = await parked(w, w.A);
    if (pk) w.notes.push(pk.note);
    await hs.commit();
    const d = await dp;
    const n = await audit(w, 'R4');
    if (!ok(d) || n.bank !== 15) w.problems.push(`R4: a deposit of 15 after the top-up took the last 100 answered ${js(d).slice(0, 200)} with Storage at ${n.bank}, want a new stack of 15`);
    w.notes.push(`deposit ${ok(d) ? 'landed' : d && d.error}; book ${js(n)}`);
    return w;
  },
  async R5(M) {
    const w = await world(M, { storage: 500, second: true });
    const p0 = await proposal(w, M, FROM + 20000, 0);
    const p1 = await proposal(w, M, FROM + 20000, 1);
    const hs = await held(w.S, (c) => p0.commit(c));
    if (!ok(hs.v)) w.problems.push(`CONTROL: hero 0's held settle answered ${js(hs.v).slice(0, 240)}`);
    const run1 = guard(p1.commit(w.T));
    const pk = await parked(w, w.T);
    if (pk) w.notes.push(pk.note);
    await hs.commit();
    const r1 = await run1;
    if (!ok(r1)) w.problems.push(`R5: hero 1's settle answered ${js(r1).slice(0, 240)}`);
    const n = await audit(w, 'R5');
    const rows = (await w.db.query(`select s.slot, -sum(l.qty)::bigint n from public.player_ledger l join public.hunt_sessions s on s.user_id = l.user_id and s.slot = l.slot and s.ended_at is null
      where l.user_id = $1 and l.intent = 'depot_restock' and l.meta->>'side' = 'depot' and l.id > $2 group by s.slot order by s.slot`, [U, w.mark])).rows;
    const by = Object.fromEntries(rows.map((r) => [r.slot, Number(r.n)]));
    if (!(by[0] > 0) || !(by[1] > 0)) w.problems.push(`R5: CONTROL: both hunts were low with 500 in Storage, but the top-ups were ${js(by)}`);
    if ((by[0] || 0) + (by[1] || 0) + n.bank !== 500) w.problems.push(`R5: the two top-ups ${js(by)} and Storage's ${n.bank} do not make the 500 it held: a unit was taken twice or lost`);
    w.notes.push(`top-ups ${js(by)}, Storage ${n.bank}; book ${js(n)}`);
    return w;
  },
  async R6(M) {
    const w = await world(M, { storage: 500 });
    const hw = await clientOpen(w.A, BANK, [1, SHRIMP, 50, 'withdraw', idem()]);
    if (!ok(hw.v)) w.problems.push(`CONTROL: the held Withdraw answered ${js(hw.v).slice(0, 200)}`);
    const run = guard(enter(w.B, 2, 20));
    await finishesAlone(w, w.B, run, [w.A.pid], 'R6: hero 2\'s Enter');
    await hw.commit();
    const e = await run;
    if (!ok(e)) w.problems.push(`R6: hero 2's Enter answered ${js(e).slice(0, 240)}`);
    const n = await audit(w, 'R6');
    const carried = Number((await w.db.query(`select coalesce(sum(b.qty_loaded), 0)::bigint n from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
      where h.user_id = $1 and h.slot = 2 and h.ended_at is null and b.item_id = $2`, [U, SHRIMP])).rows[0].n);
    if (ok(e) && (carried !== 20 || n.bank !== 450)) w.problems.push(`R6: a start beside a held Withdraw set out with ${carried} shrimp and left Storage at ${n.bank}: want its bag's 20 and the Withdraw's 450 (the key was busy)`);
    w.notes.push(`Enter ${ok(e) ? 'landed' : e && (e.error || e.threw)}, carried ${carried}; book ${js(n)}`);
    return w;
  },
  async R7(M) {
    const w = await world(M, { storage: 500 });
    const inst = (await w.db.query('select instance_id i from public.hunt_sessions where id = $1', [w.h.sid])).rows[0].i;
    const p = await proposal(w, M, FROM + 20000);
    /* gate2 holds hero 0's character lock: the settle takes its instance (step 1) and parks on the hero (step 4) */
    await w.gate2.exec('begin');
    await w.gate2.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [U + ':0']);
    await w.gate2.query('select 1 from public.player_state where user_id = $1 and slot = 0 for update', [U]);
    const run = guard(p.commit(w.S));
    const ps = await parked(w, w.S);
    if (ps) w.notes.push(ps.note);
    /* the gate: the account's Storage key, then the instance row the settle holds (Carry on's order) */
    await w.gate.exec('begin');
    await w.gate.query(`select pg_advisory_xact_lock(hashtextextended('hr:depot:' || $1::text, 0))`, [U]);
    const want = guard(w.gate.query('select 1 as one from public.hunt_instances where id = $1 for update', [inst]));
    const pg = await parked(w, w.gate);
    if (pg) w.notes.push(pg.note);
    await w.gate2.exec('commit');
    const [res, got] = await Promise.all([run, want]);
    const dead = [res, got].find((x) => x && x.code === '40P01');
    if (dead) w.problems.push(`R7: DEADLOCK (40P01): ${dead.threw}: the restock waited on the Storage key while holding the instance`);
    else {
      if (!ok(res)) w.problems.push(`R7: the settle answered ${js(res).slice(0, 240)}`);
      if (!got || got.threw) w.problems.push(`R7: the Storage-key holder never got the instance row: ${js(got).slice(0, 200)}`);
    }
    await w.gate.exec(got && got.threw ? 'rollback' : 'commit').catch(() => {});
    if (!dead) {
      const skipped = await journal(w.db, w.mark);
      if (skipped.dep_rows) w.problems.push(`R7: the settle topped up ${-skipped.dep} while the key was held: it took Storage without the key`);
      /* the control: with the key free the next settle tops the same line up, so the restock above reached its key */
      await settle(w, M, FROM + 30000);
      const after = await journal(w.db, w.mark);
      if (!(after.dep_rows > 0)) w.problems.push('R7: CONTROL: the next settle topped up nothing either, so the race never reached the key');
    }
    await audit(w, 'R7');
    w.notes.push(`settle ${ok(res) ? 'ok' : js(res).slice(0, 80)}; key holder ${got && got.threw ? got.code : 'got the row'}`);
    return w;
  },
  async R8(M) {
    const w = await world(M, { storage: 60, second: true });
    const ROUNDS = 10;
    let moves = 0;
    for (let i = 1; i <= ROUNDS; i++) {
      const at = FROM + 10000 + i * 20000;
      const p0 = await proposal(w, M, at, 0);
      const p1 = await proposal(w, M, at, 1);
      const [r0, r1, bank] = await Promise.all([guard(p0.commit(w.S)), guard(p1.commit(w.T)),
        guard(i % 2 ? deposit(w.A, 2, 25) : withdraw(w.B, 2, 10))]);
      if (!ok(r0) || !ok(r1)) w.problems.push(`R8 round ${i}: the settles answered ${js([r0, r1]).slice(0, 300)}`);
      if (bank && bank.threw) w.problems.push(`R8 round ${i}: a Storage move threw ${bank.threw} (${bank.code})`);
      if (ok(bank)) moves++;
      await audit(w, `R8 round ${i}`);
      await w.db.exec('delete from public.hr_rate_counters');
    }
    const mid = await journal(w.db, w.mark);
    if (!(mid.dep_rows >= 3)) w.problems.push(`R8: CONTROL: only ${mid.dep_rows} top-ups in ${ROUNDS} rounds: the storm raced too few`);
    /* the deposits (odd rounds) always have stock; a Withdraw (even rounds) may honestly find Storage emptied by a top-up */
    if (!(moves >= Math.floor(ROUNDS / 2))) w.problems.push(`R8: CONTROL: only ${moves} of ${ROUNDS} Storage moves landed`);
    /* home: both hunts Leave; everything carried and not eaten comes home, and the book still holds */
    const end = FROM + 10000 + (ROUNDS + 1) * 20000;
    await settle(w, M, end, 0); await settle(w, M, end, 1);
    await w.pin(end);
    for (const s of [0, 1]) { const lv = await leave(w.A, s); if (!ok(lv)) w.problems.push(`R8: hero ${s}'s Leave answered ${js(lv).slice(0, 200)}`); }
    for (const s of [0, 1]) {
      for (let t = end + 20000; t <= end + 200000; t += 20000) {
        const open = (await w.db.query('select count(*)::int n from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [U, s])).rows[0].n;
        if (!open) break;
        await settle(w, M, t, s);
      }
    }
    const n = await audit(w, 'R8 at home');
    if (n.left_ !== 0 || n.pending !== 0) w.problems.push(`R8: ${n.left_ + n.pending} units still in ended hunts ${js(n)}`);
    w.notes.push(`${ROUNDS} rounds: ${mid.dep_rows} top-ups, ${moves} Storage moves; at home ${js(n)}`);
    return w;
  },
  /* R9 AUTO-BURN'S HELD STOCK (2821-hearth-stock-burn.sql): a Withdraw of Bones by the hero in town holds the account's Storage while the settle that would burn them runs: the
     settle never waits and burns nothing; the next one burns down to the kept number, every Bone in one place or on the fire */
  async R9(M) {
    const w = await world(M, { storage: 0 });
    await w.S.query("insert into public.account_bank (user_id, item_id, qty) values ($1, 'bones', 500)", [U]);
    await w.S.query(`insert into public.company_flame (user_id, height_mpts, stoke) values ($1, 0, public.hr_flame_stoke_clamp('{"keep": "full", "stock_keep": 100}'))
      on conflict (user_id) do update set height_mpts = 0, stoke = excluded.stoke`, [U]);
    const bones = async () => (await w.S.query(`select coalesce((select qty from public.account_bank where user_id = $1 and item_id = 'bones'), 0)::int as bank,
      coalesce((select sum(qty) from public.player_inventory where user_id = $1 and item_id = 'bones'), 0)::int as bags,
      coalesce((select -sum(qty) from public.player_ledger where user_id = $1 and intent = 'flame_burn:stock'), 0)::int as burned`, [U])).rows[0];
    const p = await proposal(w, M, FROM + 20000);
    const hw = await clientOpen(w.A, BANK, [2, 'bones', 50, 'withdraw', idem()]);
    if (!ok(hw.v)) w.problems.push(`CONTROL: the held Withdraw answered ${js(hw.v).slice(0, 200)}`);
    const run = guard(p.commit(w.S));
    await finishesAlone(w, w.S, run, [w.A.pid], 'R9 a Withdraw of Bones: the settle');
    await hw.commit();
    const res = await run;
    if (!ok(res)) w.problems.push(`R9: the settle answered ${js(res).slice(0, 240)}`);
    const a = await bones();
    if (a.burned) w.problems.push(`R9: the settle burned ${a.burned} Bones while a Withdraw held Storage`);
    await settle(w, M, FROM + 30000);
    const b = await bones();
    if (b.burned < 400 || b.bank + b.bags !== 100 || a.bank + a.bags < 500) w.problems.push(`R9 UNITS: ${js(a)} then ${js(b)}, want all but 100 burned`);
    w.notes.push(`${js(a)} then ${js(b)}`);
    return w;
  },
};

/* A WRITER HOLDS THE ACCOUNT'S STORAGE (its key and the stack, transaction open) WHILE HERO 0'S SETTLE RUNS: the settle must finish without
   waiting and top up nothing; after the writer commits, the next settle tops up from what the writer left. */
async function heldWriter(M, label, open, delta) {
  const w = await world(M, { storage: 500 });
  const p = await proposal(w, M, FROM + 20000);
  const hw = await open(w.A);
  if (!ok(hw.v)) w.problems.push(`CONTROL: the held writer answered ${js(hw.v).slice(0, 200)}`);
  const run = guard(p.commit(w.S));
  await finishesAlone(w, w.S, run, [w.A.pid], `${label}: the settle`);
  await hw.commit();
  const res = await run;
  if (!ok(res)) w.problems.push(`${label}: the settle answered ${js(res).slice(0, 240)}`);
  const n = await audit(w, label);
  if (n.dep_rows) w.problems.push(`${label}: the settle topped up ${-n.dep} while a writer held the account's Storage key`);
  /* the control: with the key free the next settle tops up from what the writer left */
  await settle(w, M, FROM + 30000);
  const n2 = await audit(w, `${label} (the next settle)`);
  if (!(n2.dep_rows > 0) || n2.bank !== 500 + delta + n2.dep) {
    w.problems.push(`${label}: CONTROL: the next settle's top-up was ${-n2.dep} with Storage at ${n2.bank}, want a top-up from the ${500 + delta} the writer left`);
  }
  w.notes.push(`writer ${ok(hw.v) ? 'landed' : 'refused'}; settle skipped; next top-up ${-n2.dep}; book ${js(n2)}`);
  return w;
}

/* ── MUTANTS: a defect planted in the live body each race then runs on. Each must go red, on a named problem. ── */
const REST = 'public.hr_hunt_depot_restock(uuid)';
const TOP = 'public.hr_hunt_depot_topup(uuid,integer,uuid,jsonb,jsonb)';
const KEY_TRY = "  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_s.user_id::text, 0)) then return 0; end if;\n";
const KEY_WAIT = "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_s.user_id::text, 0));\n";
const ROW_SKIP = '     where a.user_id = v_s.user_id and a.item_id = v_r.item_id and a.qty > 0 for update skip locked;\n';
const DEBIT = '      update public.account_bank set qty = qty - v_n, updated_at = now() where user_id = v_s.user_id and item_id = v_r.item_id;\n';
const TOP_TRY = "  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_uid::text, 0)) then return v_bag; end if;\n";
const plant = (fn, edits) => async (db) => {
  let def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [fn])).rows[0].d).split(String.fromCharCode(13)).join('');
  for (const [find, to] of edits) {
    if (def.split(find).length !== 2) throw harness(`mutant anchor not found exactly once in ${fn}: ${find.slice(0, 70)}`);
    def = def.replace(find, () => to);
  }
  await db.exec(def);
};
const MUTANTS = [
  { name: 'the restock WAITS for the account\'s Storage key', races: ['R2', 'R7'], want: /WAITED|DEADLOCK/, plant: plant(REST, [[KEY_TRY, KEY_WAIT]]) },
  { name: 'no Storage key, and the row WAITED for (FOR UPDATE without SKIP LOCKED)', races: ['R2'], want: /WAITED/,
    plant: plant(REST, [[KEY_TRY, ''], [ROW_SKIP, ROW_SKIP.replace(' skip locked', '')]]) },
  { name: 'no key, no row lock, the stack written back whole from a stale read (a lost update: the Withdraw\'s units minted again)', races: ['R2'], want: /UNITS/,
    plant: plant(REST, [[KEY_TRY, ''], [ROW_SKIP, ROW_SKIP.replace(' for update skip locked', '')], [DEBIT, DEBIT.replace('qty = qty - v_n', 'qty = v_stock - v_n')]]) },
  { name: 'the held-stock burn WAITS for the account\'s Storage key', races: ['R9'], want: /WAITED/,
    plant: plant('public.hr_flame_stock_burn(uuid,jsonb)', [["  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then return 0; end if;\n",
      "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));\n"]]) },
  { name: 'the start\'s top-up WAITS for the account\'s Storage key', races: ['R6'], want: /WAITED/,
    plant: plant(TOP, [[TOP_TRY, "  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_uid::text, 0));\n"]]) },
];

async function runOne(M, name) {
  const t0 = Date.now();
  let w;
  try { w = await RACES[name](M); }
  catch (e) { return { name, harness: !!(e && e.harness), problems: [`HARNESS: ${String(e && e.stack || e).slice(0, 600)}`], notes: [], ms: Date.now() - t0 }; }
  const res = { name, problems: w.problems, notes: w.notes.filter(Boolean), ms: Date.now() - t0 };
  await w.close();
  return res;
}

async function main() {
  const M = await H.loadEdge(H.ROOT);
  const { db, name: probe } = await bootPg({ template: TEMPLATE, log: (m) => console.log(m) });
  console.log(`hunt-restock-race on ${String((await db.query('select version() v')).rows[0].v).split(',')[0]} (clones of ${probe.slice(0, 4)}…)`);
  await db.close();
  if (MUTATE) {
    let bad = 0;
    for (const m of MUTANTS) {
      for (const name of m.races) {
        PLANT = m.plant;
        const res = await runOne(M, name);
        PLANT = null;
        const hit = res.problems.find((p) => m.want.test(p));
        if (hit) console.log(`✓ ${name} goes red on: ${m.name}  (${hit.slice(0, 160)})`);
        else { bad++; console.error(`✗ ${name} stayed green on: ${m.name}  ${js(res.problems).slice(0, 400)}`); }
      }
    }
    console.log(bad ? `hunt-restock-race --mutate: ${bad} mutant run(s) survived` : `hunt-restock-race --mutate: all ${MUTANTS.length} mutants killed`);
    process.exit(bad ? 1 : 0);
  }
  let red = 0; let total = 0; let harnessRed = 0;
  for (const name of Object.keys(RACES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    total++;
    const res = await runOne(M, name);
    const line = `${name} (${(res.ms / 1000).toFixed(1)} s)`;
    if (res.problems.length) { red++; if (res.harness) harnessRed++; console.error(`✗ ${line}`); for (const p of res.problems) console.error(`    ${p}`); }
    else console.log(`✓ ${line}`);
    for (const n of res.notes) console.log(`    ${n}`);
  }
  console.log(red ? `hunt-restock-race: ${red} of ${total} races red` : `hunt-restock-race: all ${total} races green, no unit taken twice or lost, nothing waited`);
  process.exit(red ? (harnessRed === red ? 2 : 1) : 0);
}

main().catch((e) => { console.error(`HARNESS: ${e && e.stack || e}`); process.exit(2); });
