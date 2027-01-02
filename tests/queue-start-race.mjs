#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/queue-start-race.mjs — A QUEUED JOB STARTS WHILE THE PLAYER PRESSES START HUNT, ON REAL BACKENDS
//   (claude/project-thread-xag211, 2027-01-02; supabase/migrations/4114-queue-start-locks.sql).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/queue-start-race.mjs [--mutate [--only=<part of a name>]] [--rounds=N]
//
// PostgreSQL 17, real connections: PGlite has one backend, so it can't show a deadlock.
//   QS-HELD   the exact meeting, held open: the press has counted itself (its counter row locked), the queue's start runs to its end or parks.
//             Before 4114 it took the hero and parked on that row, and the press then waited for the hero: a deadlock, every time.
//   QS-AT-ONCE  200 rounds fired together, no gate: no press and no start ends in an error, the hero ends up hunting or at the job, never both.
//   QS-TWO    two heroes of one account wait, the higher slot first, and Carry On is pressed as the sweep runs (20 rounds).
//   QS-PARTY  a hero of each of two accounts waits, the two in one party, and the leader presses Start as the sweep runs (20 rounds).
//   QS-START  two heroes wait, and Start Job is pressed on the one the sweep comes to second (60 rounds): the sweep holds the account's Storage key by then.
//   QS-TRAIN  two players of one party, training set after the hunt, and the leader presses Start as that sweep runs (60 rounds, half with training refused).
//             In each the sweep holds one hero and comes to the next as the press holds that one: before 4114, a deadlock nearly every time.
//   QS-LATE   a start eleven minutes late meets a held Storage key: still pending after that sweep, started by the next.
//   QS-KEPT   a friend's kept Start and one of the player's own wait, and the player presses Start Job on the hero in the friend's party (40 rounds).
//   QS-PLAN   a friend's plan to join and the host's own plan to invite wait, and the host presses Leave Party (40 rounds).
//             Held open instead, the busy party is left and nothing else is; the next run starts it, and a third run starts nothing twice.
//   QS-GAP    the two training sweeps with 900 ms between heroes, the gap a deadlock needs to fall on the press and not on the sweep.
//   QS-BUSY   an account's press counter is held: that account waits for the next minute, the other one's hero starts.
//   QS-LIMIT  each of the five sweeps waits 200 ms at most on a lock.
//   QS-ORDER  every function of the chain, read: none locks a hero and then counts a press it had not counted or held first. Its rules are in
//             orderFaults() below; a caller counted first by every caller of its own is in COUNTED_BY, and that is checked too.
// mutant-anchors: supabase/migrations/4114-queue-start-locks.sql, supabase/migrations/4115-sweeps-give-way.sql
// ci-step: pg17 | Queued job start races Start Hunt - no deadlock, one lock order (PostgreSQL 17)
// ci-run: node tests/queue-start-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/queue-start-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';

const MUTATE = process.argv.includes('--mutate');
const ROUNDS = Number((process.argv.find((a) => a.startsWith('--rounds=')) || '').slice(9)) || 200;
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const js = (x) => JSON.stringify(x), idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
const U = '000000c0-0000-4000-a000-000041140001', M = '000000c0-0000-4000-a000-000041140002', JOB = 'grain_b0', GROUND = 'mill_cellar';
const START = 'public.hr_job_queue_start(uuid)';

/* hr_run_start locks a hero and only then reaches a counted start: both callers count `hunt` before they call it */
const COUNTED_BY = { hr_run_start: { bucket: 'hunt', callers: ['hr_catacomb_start', 'hr_tower_start'] } };

/** Every function that locks a hero, then counts a press it had neither counted nor held. `bodies`: name -> source. Pure. */
export function orderFaults(bodies) {
  const src = {}, ev = {}, names = new Set(Object.keys(bodies));
  for (const [n, b] of Object.entries(bodies)) src[n] = b.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [n, b] of Object.entries(src)) {
    const e = [];
    for (const m of b.matchAll(/public\.hr_rpc_(?:gate\(|hold\([^,()]+, )'([a-z_]+)'\)/g)) e.push({ at: m.index, count: m[1] });
    for (const m of b.matchAll(/public\.([a-z_0-9]+)\s*\(/g)) if (names.has(m[1]) && m[1] !== n) e.push({ at: m.index, call: m[1] });
    for (const m of b.matchAll(/from public\.player_state[^;]*?for update|update public\.player_state/g)) e.push({ at: m.index, hero: true });
    ev[n] = e.sort((x, y) => x.at - y.at);
  }
  /* what each function reaches, through its calls: a hero's lock, and the presses it counts */
  const locks = new Set(['hr_hunt_lock', ...Object.keys(ev).filter((n) => ev[n].some((e) => e.hero))]), counts = {};
  for (const n of names) counts[n] = new Set(ev[n].filter((e) => e.count).map((e) => e.count));
  for (let grew = true; grew;) {
    grew = false;
    for (const n of names) for (const e of ev[n]) if (e.call) {
      if (locks.has(e.call) && !locks.has(n)) { locks.add(n); grew = true; }
      for (const c of counts[e.call]) if (!counts[n].has(c)) { counts[n].add(c); grew = true; }
    }
  }
  const out = [];
  for (const n of names) {
    const had = new Set(); let hero = null;
    for (const e of ev[n]) {
      const now = e.count ? [e.count] : e.call ? [...counts[e.call]] : [];
      const late = hero ? now.filter((c) => !had.has(c)) : [];
      if (late.length) { out.push({ fn: n, hero, late }); break; }
      if (!hero) for (const c of now) had.add(c);
      if (!hero && (e.hero || (e.call && locks.has(e.call)))) hero = e.call || 'player_state';
    }
  }
  return out.filter((f) => {
    const x = COUNTED_BY[f.fn];
    if (!x || f.late.some((c) => c !== x.bucket)) return true;
    const callers = [...names].filter((n) => ev[n].some((e) => e.call === f.fn)).sort();
    return js(callers) !== js(x.callers) || callers.some((n) => { const i = ev[n].findIndex((e) => e.call === f.fn); return !ev[n].slice(0, i).some((e) => e.count === x.bucket); });
  });
}

async function world(plant) {
  const { db, name } = await bootPg({ log: (s) => console.log(s) });
  const conns = [], w = { db, name };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  try {
    if (plant && plant.sql) await db.exec(plant.sql);
    if (plant && plant.fn) {
      const def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [plant.fn])).rows[0].d).replace(/\r/g, '');
      if (def.split(plant.find).length !== 2) throw harness('mutant anchor not found once: ' + plant.find.slice(0, 80));
      await db.exec(def.replace(plant.find, () => plant.put));
    }
    for (const k of ['press', 'sweep', 'watch']) { w[k] = await attachPg(name); conns.push(w[k]); }
    w.pid = (await w.sweep.query('select pg_backend_pid() p')).rows[0].p;
    for (const [u, slot] of [[U, 0], [U, 1], [M, 0]]) {
      await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [u]);
      await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'queue-start-race') on conflict do nothing", [u]);
      await db.query('delete from public.hr_rate_counters where user_id = $1', [u]);
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
      const r = Object.values((await db.query('select public.hr_create_character($1)', [slot])).rows[0])[0];
      await db.query("select set_config('request.jwt.claim.sub', '', false)");
      if (!r || r.ok !== true) throw harness('hr_create_character ' + slot + ': ' + js(r));
    }
    return w;
  } catch (e) { await w.close(); throw e; }
}

/* one call as PostgREST sends it, its own transaction; `during` runs inside it, before the call */
async function client(c, sql, params, during, who = U) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [who, js({ sub: who, role: 'authenticated' })]);
    if (during) await during();
    await c.exec('set local role authenticated');
    const r = Object.values((await c.query(sql, params)).rows[0])[0];
    await c.exec('commit');
    return r;
  } catch (e) { await c.exec('rollback').catch(() => {}); return { threw: (e.code || '') + ' ' + String(e.message).split('\n')[0] }; }
}
const enter = (w, during) => client(w.press, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, null)", [GROUND, idem()], during);

/* the hero home from a finished job, one more job waiting behind it: what the minute's sweep finds */
async function waiting(w) {
  const q = (s, p = [U]) => w.db.query(s, p);
  await q('delete from public.trade_job_queue where user_id = $1'); await q('delete from public.trade_job_next where user_id = $1');
  await q('delete from public.hunt_sessions where user_id = $1'); await q('delete from public.trade_jobs where user_id = $1');
  await q("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1");
  await q('delete from public.hr_rate_counters where user_id = $1');
  const a = await client(w.press, 'select public.hr_trade_order_start(0, $1, 1000, 0, $2::uuid)', [JOB, idem()]);
  const b = await client(w.press, 'select public.hr_job_queue_add(0, $1, 1000, $2::uuid)', [JOB, idem()]);
  if (!a || a.ok !== true || !b || b.ok !== true) throw harness('the queue was not set: ' + js([a && (a.error || a.threw), b && (b.error || b.threw)]));
  await q("update public.trade_jobs set started_at = started_at - interval '5 hours', ends_at = ends_at - interval '5 hours' where user_id = $1");
  await q('select public.hr_trade_jobs_sweep(50)', []);
  const n = (await q("select job_id from public.trade_job_next where user_id = $1 and state = 'pending'")).rows;
  if (n.length !== 1) throw harness('no queued job waits: ' + js(n));
  /* the sweep that lands a job may leave this minute's presses counted */
  await q('delete from public.hr_rate_counters where user_id = $1');
  return n[0].job_id;
}
/* several heroes wait at once: [account, slot, hours since its job ended], the longest first in the sweep */
async function several(w, heroes) {
  const q = (s, p = [[U, M]]) => w.db.query(s, p);
  for (const t of ['trade_job_queue', 'trade_job_next', 'hunt_sessions', 'trade_jobs', 'hunt_party_members', 'hr_rate_counters']) await q('delete from public.' + t + ' where user_id = any($1::uuid[])');
  await q('delete from public.hunt_parties where leader_user = any($1::uuid[])');
  await q("update public.player_state set active_kind = 'idle', active_id = null where user_id = any($1::uuid[])");
  for (const [u, slot, h] of heroes) {
    const a = await client(w.press, 'select public.hr_trade_order_start($1, $2, 1000, 0, $3::uuid)', [slot, JOB, idem()], null, u);
    const b = await client(w.press, 'select public.hr_job_queue_add($1, $2, 1000, $3::uuid)', [slot, JOB, idem()], null, u);
    if (!a || a.ok !== true || !b || b.ok !== true) throw harness('the queue of slot ' + slot + ' was not set: ' + js([a && (a.error || a.threw), b && (b.error || b.threw)]));
    await q("update public.trade_jobs set started_at = started_at - $3 * interval '1 hour', ends_at = ends_at - $3 * interval '1 hour' where user_id = $1 and slot = $2 and settled_at is null", [u, slot, h]);
  }
  await q('select public.hr_trade_jobs_sweep(50)', []);
  const n = (await q("select count(*)::int n from public.trade_job_next where user_id = any($1::uuid[]) and state = 'pending'")).rows[0].n;
  if (n !== heroes.length) throw harness(n + ' of ' + heroes.length + ' queued jobs wait');
  await q('delete from public.hr_rate_counters where user_id = any($1::uuid[])');
}
/* the minute's sweep as cron sends it: one transaction. It swallows its own errors, so a start it lost is read from the rows */
const sweep = async (w, verb = 'hr_job_queue_sweep(200)') => { try { return { n: Object.values((await w.sweep.query('select public.' + verb)).rows[0])[0] }; } catch (e) { return { threw: (e.code || '') + ' ' + String(e.message).split('\n')[0] }; } };
const twice = async (w) => (await w.db.query(`select count(*)::int n from (select user_id, slot from (select user_id, slot from public.trade_jobs where user_id = any($1::uuid[]) and settled_at is null
  union all select user_id, slot from public.hunt_sessions where user_id = any($1::uuid[]) and ended_at is null) x group by 1, 2 having count(*) > 1) y`, [[U, M]])).rows[0].n;
const party = async (w) => {
  const pid = idem();
  await w.db.query('insert into public.hunt_parties (id, leader_user, leader_slot, hunt_id, max_size) values ($1, $2, 0, $3, 4)', [pid, U, GROUND]);
  await w.db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, 0), ($1, $3, 0, 1)', [pid, U, M]);
};
/* two players' heroes in one party, each owed a training start: after a hunt, or after a job. `level`: training open to them, or refused */
const untrained = async (w, level, job) => {
  await several(w, []);
  await w.db.query('delete from public.trade_job_then where user_id = any($1::uuid[])', [[U, M]]);
  await w.db.query('update public.hr_training_rules set min_level = $1', [level]);
  await w.db.query('insert into public.account_wallet (user_id, gold) values ($1, 50000000), ($2, 50000000) on conflict (user_id) do update set gold = 50000000', [U, M]);
  for (const [k, u] of [M, U].entries()) {
    if (job) { await w.db.query("insert into public.trade_job_then (job_id, user_id, slot, skill, ended_at) values ($1, $2, 0, 'melee', now() - $3 * interval '1 second')", [idem(), u, 2 - k]); continue; }
    const r = await client(w.press, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, null)", [GROUND, idem()], null, u);
    if (!r || r.ok !== true) throw harness('no hunt to end: ' + js(r && (r.error || r.threw)));
    await w.db.query(`update public.hunt_sessions set ended_at = now() - $2 * interval '1 second', end_reason = 'stamina', after_choice = (select choice from public.hr_hunt_after_choices where runs = 'training' order by 1 limit 1),
      after_skill = 'melee', after_done = '{"state":"pending"}' where id = $1`, [r.session.id, 2 - k]);
    await w.db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 0", [u]);
  }
  await party(w);
  await w.db.query('delete from public.hr_rate_counters where user_id = any($1::uuid[])', [[U, M]]);
};
/* U's two heroes fell, each in a hunt of its own, and both are due back, the second hero first: Carry On takes them the other way round */
const fallen = async (w) => {
  await several(w, []);
  for (const slot of [0, 1]) {
    const r = await client(w.press, "select public.hr_hunt_enter($2, $1, '[]'::jsonb, 0, null, $3::uuid, null)", [GROUND, slot, idem()]);
    if (!r || r.ok !== true) throw harness('no hunt to fall in: ' + js(r && (r.error || r.threw)));
    await w.db.query(`update public.hunt_sessions set ended_at = now() - $2 * interval '1 second', end_reason = 'died',
      after_done = jsonb_build_object('state', 'back', 'at', now() - $2 * interval '1 second', 'hunt', $3::text, 'limit', 1, 'from', 1, 'hours', 8) where id = $1`, [r.session.id, 1 + slot, GROUND]);
    await w.db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = $2", [U, slot]);
  }
  await w.db.query('delete from public.hr_rate_counters where user_id = $1', [U]);
};
const partyOf = async (w, heroes) => {
  const pid = idem();
  await w.db.query('insert into public.hunt_parties (id, leader_user, leader_slot, hunt_id, max_size) values ($1, $2, $3, $4, 4)', [pid, ...heroes[0], GROUND]);
  for (const [i, [u, slot]] of heroes.entries()) await w.db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, $3, $4)', [pid, u, slot, i]);
  return pid;
};
/* M leads U's first hero, U's second hero leads itself: a Start of each was kept, M's first in line */
const kept = async (w) => {
  await several(w, []);
  await w.db.query('delete from public.hunt_start_kept'); await w.db.query('delete from public.party_notices where user_id = any($1::uuid[])', [[U, M]]);
  await partyOf(w, [[M, 0], [U, 0]]); await partyOf(w, [[U, 1]]);
  for (const [u, slot, told, toldSlot, s] of [[M, 0, U, 0, 2], [U, 1, U, 1, 1]]) {
    await w.db.query(`insert into public.hunt_start_kept (user_id, slot, hunt_id, risk, pressed_at, due_at, tries) values ($1, $2, $3,
      coalesce(public.hr_party_hunt_risk(public.hr_hunt_party_of($1, $2)), public.hr_hero_risk_for($1, $2, $3)), now() - interval '20 seconds', now() - $4 * interval '1 second', 0)`, [u, slot, GROUND, s]);
    await w.db.query("insert into public.party_notices (user_id, slot, kind, actor_user, actor_slot, hunt_id, risk) select $1, $2, 'ground_warn', $3, $4, $5, risk from public.hunt_start_kept where user_id = $3 and slot = $4", [told, toldSlot, u, slot, GROUND]);
  }
};
/* M is to join U's party, and U's second hero is to invite M */
const plans = async (w) => {
  await several(w, []);
  await w.db.query('delete from public.hunt_leave_plans'); await w.db.query('delete from public.hunt_party_invites');
  const pid = await partyOf(w, [[U, 0]]), inv = idem();
  await w.db.query('insert into public.hunt_party_invites (id, party_id, from_user, from_slot, to_user, to_slot) values ($1, $2, $3, 0, $4, 0)', [inv, pid, U, M]);
  for (const [u, slot, kind, args, s] of [[M, 0, 'join', { invite: inv, bring: [] }, 9], [U, 1, 'invite', { user: M, slot: 0 }, 5]])
    await w.db.query(`insert into public.hunt_leave_plans (id, user_id, slot, kind, args, slots, waits, state, idem, created_at)
      values (gen_random_uuid(), $1, $2, $3, $4::jsonb, array[$2::int], '{}', 'waiting', gen_random_uuid(), now() - $5 * interval '1 second')`, [u, slot, kind, js(args), s]);
};
const MEETINGS = [
  { id: 'QS-TWO', set: (w) => several(w, [[U, 1, 6], [U, 0, 5]]), press: (w) => client(w.press, 'select public.hr_carry_on(null, 0, $1::uuid, null)', [idem()]), what: 'Carry On' },
  { id: 'QS-PARTY', set: async (w) => {
    await several(w, [[M, 0, 7], [U, 0, 5]]);
    await party(w);
  }, press: (w) => client(w.press, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [GROUND, idem()]), what: 'the leader\'s Start' },
  { id: 'QS-START', rounds: 60, set: (w) => several(w, [[U, 1, 6], [U, 0, 5]]), press: (w) => client(w.press, 'select public.hr_trade_order_start(0, $1, 1000, 0, $2::uuid)', [JOB, idem()]), what: 'Start Job' },
  { id: 'QS-TRAIN', rounds: 60, verb: 'hr_hunt_after_sweep(50)', set: (w, i) => untrained(w, i % 2 ? 1 : 50), press: (w) => client(w.press, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [GROUND, idem()]), what: 'the leader\'s Start' },
  { id: 'QS-KEPT', rounds: 40, verb: 'hr_start_kept_sweep(20)', set: kept, press: (w) => client(w.press, 'select public.hr_trade_order_start(0, $1, 1000, 0, $2::uuid)', [JOB, idem()]), what: 'Start Job' },
  { id: 'QS-PLAN', rounds: 40, verb: 'hr_leave_then_sweep(50)', set: plans, press: (w) => client(w.press, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]), what: 'Leave Party' },
];
const ROW = "insert into public.hr_rate_counters (user_id, bucket, window_start, n) values ($1, 'rpc:hunt', now(), 0) on conflict (user_id, bucket) do nothing";
/* one sweep, 900 ms slower after each start: many heroes' starts stand between two of these */
const slowed = async (w, sig, run) => {
  const def = String((await w.db.query('select pg_get_functiondef($1::regprocedure) d', [sig])).rows[0].d).replace(/\r/g, ''), at = '\n    end;\n  end loop;';
  if (!def.includes(at)) throw harness('no loop to slow in ' + sig);
  await w.db.exec(def.replaceAll(at, () => '\n    end;\n    perform pg_sleep(0.9);\n  end loop;'));
  try { return await run(); } finally { await w.db.exec(def); }
};
/* `lock` held by another connection while one sweep runs; then two more runs, free. What `read` says after each */
const givesWay = async (w, verb, lock, params, read, first) => {
  if (first) await w.db.query(first, params);
  await w.press.exec('begin'); await w.press.query(lock, params);
  /* a sweep without its limit would wait for this test for ever */
  await w.sweep.exec("set statement_timeout = '8s'");
  const runs = [await sweep(w, verb)], saw = [await read()];
  await w.press.exec('rollback');
  for (let i = 0; i < 2; i++) { runs.push(await sweep(w, verb)); saw.push(await read()); }
  await w.sweep.exec('reset statement_timeout');
  return runs.some((x) => x.threw) ? [js(runs)] : saw.map(js);
};
const begin = async (w, job) => { try { return { done: Object.values((await w.sweep.query('select public.hr_job_queue_start($1)', [job])).rows[0])[0] }; } catch (e) { return { threw: (e.code || '') + ' ' + String(e.message).split('\n')[0] }; } };
const busy = async (w) => (await w.db.query(`select (select count(*)::int from public.trade_jobs where user_id = $1 and settled_at is null) jobs,
  (select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null) hunts`, [U])).rows[0];

/* what may come of one meeting: no error, and one of the two has the hero */
async function judge(w, press, start, id) {
  const out = [], b = await busy(w);
  if (press.threw) out.push(id + ' Start Hunt came back as an error: ' + press.threw);
  if (start.threw) out.push(id + ' the queued job\'s start raised: ' + start.threw);
  if (!press.threw && !start.threw && b.jobs + b.hunts !== 1) out.push(id + ' the hero is at ' + b.jobs + ' job(s) and ' + b.hunts + ' hunt(s): press ' + js(press.error || press.ok) + ', start ' + js(start.done));
  return out;
}

async function rules(w, rounds) {
  const out = [];
  const bodies = Object.fromEntries((await w.db.query(`select p.proname n, string_agg(p.prosrc, E'\\n') b from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' group by 1`)).rows.map((r) => [r.n, r.b]));
  if (Object.keys(bodies).length < 1000) throw harness('read ' + Object.keys(bodies).length + ' functions');
  for (const f of orderFaults(bodies)) out.push('QS-ORDER ' + f.fn + ' locks a hero (' + f.hero + '), then counts ' + f.late.join(', '));

  /* the press has counted itself and not yet reached the hero; the queue's start runs until it ends or parks */
  const job = await waiting(w); let start;
  const press = await enter(w, async () => {
    await w.press.query("insert into public.hr_rate_counters as rc (user_id, bucket, window_start, n) values ($1, 'rpc:hunt', now(), 1) on conflict (user_id, bucket) do update set n = rc.n + 1", [U]);
    start = begin(w, job); let over = false; start.then(() => { over = true; });
    for (let i = 0; i < 400 && !over; i++) {
      const s = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [w.pid])).rows[0];
      if (s && s.t === 'Lock') break;
      await sleep(25);
    }
  });
  out.push(...await judge(w, press, await start, 'QS-HELD'));

  let bad = 0, first = null, won = { hunt: 0, job: 0 };
  for (let i = 0; i < rounds; i++) {
    const j = await waiting(w), pair = i % 2 ? [enter(w), begin(w, j)] : [begin(w, j), enter(w)], r = await Promise.all(pair);
    const faults = await judge(w, r[i % 2 ? 0 : 1], r[i % 2 ? 1 : 0], 'QS-AT-ONCE');
    if (faults.length) { bad++; first = first || faults[0]; }
    const b = await busy(w); if (b.hunts) won.hunt++; else if (b.jobs) won.job++;
  }
  if (bad) out.push(first + ' (' + bad + ' of ' + rounds + ' rounds)');
  for (const m of MEETINGS) {
    let lost = 0, one = null;
    for (let i = 0; i < Math.min(m.rounds || 20, rounds * 5); i++) {
      await m.set(w, i);
      const [s, p] = await Promise.all([sweep(w, m.verb), sleep(m.rounds ? i % 20 : 0).then(() => m.press(w))]), dup = await twice(w);
      const f = p.threw ? m.what + ' came back as an error: ' + p.threw : s.threw ? 'the sweep raised: ' + s.threw : dup ? dup + ' hero(es) at two things at once' : null;
      if (f) { lost++; one = one || f; }
    }
    if (lost) out.push(m.id + ' ' + one + ' (' + lost + ' rounds)');
  }
  /* late (after an outage every start is) and the account's Storage key held: the sweep gives way, and the start is still owed */
  await several(w, [[U, 0, 5]]);
  await w.db.query("update public.trade_job_next set ended_at = now() - interval '11 minutes' where user_id = $1", [U]);
  const late = async () => (await w.db.query('select state, done from public.trade_job_next where user_id = $1', [U])).rows[0];
  await w.press.exec('begin');
  await w.press.query("select pg_advisory_xact_lock(hashtextextended('hr:depot:' || $1, 0))", [U]);
  /* a sweep without its limit would wait for this test for ever */
  await w.sweep.exec("set statement_timeout = '8s'");
  const held = await sweep(w), owed = await late();
  await w.sweep.exec('reset statement_timeout');
  await w.press.exec('rollback');
  const free = await sweep(w), went = await late();
  if (held.threw || held.n !== 0 || owed.state !== 'pending') out.push('QS-LATE a late start that met a held Storage key reads ' + js(owed) + ', the sweep ' + js(held));
  else if (free.threw || went.state !== 'started') out.push('QS-LATE the next minute left the late start at ' + js(went) + ', the sweep ' + js(free));
  for (const [what, sig, verb, job] of [['after a hunt', 'public.hr_hunt_after_sweep(integer)', 'hr_hunt_after_sweep(50)', false], ['after a job', 'public.hr_job_then_sweep(integer, uuid)', 'hr_job_then_sweep(50)', true]]) {
    let lost = 0, one = null;
    await slowed(w, sig, async () => {
      for (let i = 0; i < 4; i++) {
        await untrained(w, 1, job);
        const [s, p] = await Promise.all([sweep(w, verb), sleep(40).then(() => client(w.press, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [GROUND, idem()]))]), dup = await twice(w);
        const f = p.threw ? 'the leader\'s Start came back as an error: ' + p.threw : s.threw ? 'the sweep raised: ' + s.threw : dup ? dup + ' hero(es) at two things at once' : s.n !== 2 ? 'the sweep started ' + s.n + ' of 2' : null;
        if (f) { lost++; one = one || f; }
      }
    });
    if (lost) out.push('QS-GAP ' + what + ', ' + one + ' (' + lost + ' of 4 rounds)');
    /* U's counter held: M's hero starts, U's waits, and goes the next minute */
    await untrained(w, 1, job);
    const saw = await givesWay(w, verb, "select 1 from public.hr_rate_counters where user_id = $1 and bucket = 'rpc:hunt' for update", [U], async () =>
      (await w.db.query('select (select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null) m, (select count(*)::int from public.hunt_sessions where user_id = $2 and ended_at is null) u', [M, U])).rows[0], ROW);
    if (js(saw) !== js(['{"m":1,"u":0}', '{"m":1,"u":1}', '{"m":1,"u":1}'])) out.push('QS-BUSY ' + what + ', a held counter: heroes training after each run ' + saw.join(' '));
  }
  let fell = 0, why = null;
  await slowed(w, 'public.hr_hunt_after_sweep(integer)', async () => {
    for (let i = 0; i < 4; i++) {
      await fallen(w);
      const [s, p] = await Promise.all([sweep(w, 'hr_hunt_after_sweep(50)'), sleep(40).then(() => client(w.press, 'select public.hr_carry_on(null, 0, $1::uuid, null)', [idem()]))]), dup = await twice(w);
      const f = p.threw ? 'Carry On came back as an error: ' + p.threw : s.threw ? 'the sweep raised: ' + s.threw : dup ? dup + ' hero(es) at two things at once' : s.n !== 2 ? 'the sweep brought ' + s.n + ' of 2 back' : null;
      if (f) { fell++; why = why || f; }
    }
  });
  if (fell) out.push('QS-GAP after a death, ' + why + ' (' + fell + ' of 4 rounds)');
  await fallen(w);
  const back = await givesWay(w, 'hr_hunt_after_sweep(50)', "select 1 from public.hr_rate_counters where user_id = $1 and bucket = 'rpc:hunt' for update", [U], async () =>
    (await w.db.query('select count(*)::int out from public.hunt_sessions where user_id = $1 and ended_at is null', [U])).rows[0], ROW);
  if (js(back) !== js(['{"out":0}', '{"out":2}', '{"out":2}'])) out.push('QS-BUSY after a death, a held counter: heroes out after each run ' + back.join(' '));
  /* U's first hero held: M's party waits, U's other hero goes; then M's party, once. Six heroes' worth of rows would be a hunt started twice */
  await kept(w);
  const starts = await givesWay(w, 'hr_start_kept_sweep(20)', 'select public.hr_hunt_lock($1, 0)', [U], async () => (await w.db.query(`select (select count(*)::int from public.hunt_start_kept) kept,
    (select count(*)::int from public.hunt_sessions where user_id = any($1::uuid[])) hunts, (select count(distinct (user_id, slot))::int from public.hunt_sessions where user_id = any($1::uuid[]) and ended_at is null) out`, [[U, M]])).rows[0]);
  if (js(starts) !== js(['{"kept":1,"hunts":1,"out":1}', '{"kept":0,"hunts":3,"out":3}', '{"kept":0,"hunts":3,"out":3}'])) out.push('QS-KEPT a held hero: after each run ' + starts.join(' '));
  await plans(w);
  const joins = await givesWay(w, 'hr_leave_then_sweep(50)', 'select public.hr_hunt_lock($1, 0)', [M], async () => (await w.db.query(`select (select string_agg(state, ',' order by kind desc) from public.hunt_leave_plans) plans,
    (select count(*)::int from public.hunt_party_members where user_id = $1) seats`, [M])).rows[0]);
  if (!/"join|waiting/.test(joins[0] || '') || !/"seats":0/.test(joins[0]) || !/"plans":"done,/.test(joins[1] || '') || !/"seats":1/.test(joins[1]) || joins[2] !== joins[1]) out.push('QS-PLAN a held hero: after each run ' + joins.join(' '));
  /* the five sweeps hold many heroes: none waits without a limit */
  const lim = (await w.db.query("select proname n from pg_proc where pronamespace = 'public'::regnamespace and proname = any($1) and proconfig @> array['lock_timeout=200ms'] order by 1", [['hr_job_queue_sweep', 'hr_hunt_after_sweep', 'hr_job_then_sweep', 'hr_start_kept_sweep', 'hr_leave_then_sweep']])).rows;
  if (lim.length !== 5) out.push('QS-LIMIT a sweep waits without a limit: only ' + js(lim.map((x) => x.n)) + ' has one');
  return { out, won };
}

const DOOR = 'public.hr_trade_job_begin(v_t.slot, q.recipe, null, v_n, ', OLD = 'public.hr_trade_order_start(v_t.slot, q.recipe, v_n, ';
const MUTANTS = [
  { name: 'QS-HELD the queue starts through the door that counts a press', want: /^QS-HELD .*40P01/, fn: START, find: DOOR, put: OLD },
  { name: 'QS-ORDER the same, read', want: /^QS-ORDER hr_job_queue_start /, fn: START, find: DOOR, put: OLD },
  { name: 'QS-ORDER Keep Going counts after its heroes', want: /^QS-ORDER hr_keep_going_press .*hunt/, fn: 'public.hr_keep_going_press(uuid)', find: "  perform public.hr_rpc_hold(p_uid, 'hunt');\n", put: '' },
  { name: 'QS-ORDER Carry On counts its loot press after its heroes', want: /^QS-ORDER hr_carry_on .*bank_move/, fn: 'public.hr_carry_on(integer[],bigint,uuid,jsonb)', find: "  perform public.hr_rpc_hold(v_uid, 'bank_move');\n", put: '' },
  { name: 'QS-TWO, QS-PARTY the start waits for its hero', want: /^QS-(TWO|PARTY) .*40P01/, also: /^QS-PARTY .*40P01/, fn: START, find: 'if not pg_try_advisory_xact_lock(hashtextextended(v_t.user_id::text || \':\' || v_t.slot::text, 0)) then return null; end if;\n  perform 1 from public.player_state where user_id = v_t.user_id and slot = v_t.slot for update skip locked;\n  if not found', put: 'perform public.hr_hunt_lock(v_t.user_id, v_t.slot);\n  if false',
    sql: 'alter function public.hr_job_queue_sweep(integer, uuid) reset lock_timeout' },
  { name: 'QS-TRAIN the training sweep holds no counter first and waits for as long as it takes', want: /^QS-TRAIN .*40P01/, sql: 'alter function public.hr_hunt_after_sweep(integer) reset lock_timeout',
    fn: 'public.hr_hunt_after_sweep(integer)', find: 'perform public.hr_rpc_hold(v_u, \'hunt\'), public.hr_rpc_hold(v_u, \'bank_move\');', put: 'null;' },
  { name: 'QS-LATE a busy key gives a late start up', want: /^QS-LATE .*failed/, fn: 'public.hr_job_queue_sweep(integer,uuid)', find: "      continue when sqlstate in ('55P03', '40P01');\n", put: '' },
  { name: 'QS-LIMIT a training sweep waits for as long as it takes', want: /^QS-LIMIT /, sql: 'alter function public.hr_job_then_sweep(integer, uuid) reset lock_timeout' },
  { name: 'QS-GAP the sweep after a hunt holds no counter first', want: /^QS-GAP after a hunt.*40P01/, fn: 'public.hr_hunt_after_sweep(integer)', find: 'perform public.hr_rpc_hold(v_u, \'hunt\'), public.hr_rpc_hold(v_u, \'bank_move\');', put: 'null;' },
  { name: 'QS-GAP the sweep after a job holds no counter first', want: /^QS-GAP after a job.*40P01/, fn: 'public.hr_job_then_sweep(integer, uuid)', find: 'perform public.hr_rpc_hold(v_u, \'hunt\'), public.hr_rpc_hold(v_u, \'bank_move\');', put: 'null;' },
  { name: 'QS-GAP heroes coming back are not held', want: /^QS-GAP after a death.*40P01/, fn: 'public.hr_hunt_after_sweep(integer)', find: "(b.after_done->>'state') = 'back' and b.ended_at is not null and b.instance_id in", put: "false and b.instance_id in" },
  { name: 'QS-BUSY heroes coming back start for a held account', want: /^QS-BUSY after a death/, fn: 'public.hr_hunt_after_sweep(integer)', find: 'b.user_id = any (v_busy)', put: 'false' },
  { name: 'QS-BUSY one held counter ends the sweep after a hunt', want: /^QS-BUSY after a hunt/, fn: 'public.hr_hunt_after_sweep(integer)', find: 'exception when lock_not_available or deadlock_detected then v_busy := v_busy || v_u; end;', put: 'end;' },
  { name: 'QS-BUSY one held counter ends the sweep after a job', want: /^QS-BUSY after a job/, fn: 'public.hr_job_then_sweep(integer, uuid)', find: 'exception when lock_not_available or deadlock_detected then v_busy := v_busy || v_u; end;', put: 'end;' },
  { name: 'QS-KEPT the kept Starts wait for as long as it takes', want: /^QS-KEPT .*40P01/, sql: 'alter function public.hr_start_kept_sweep(integer) reset lock_timeout' },
  { name: 'QS-KEPT a kept Start that met a held hero is dropped', want: /^QS-KEPT a held hero/, fn: 'public.hr_start_kept_sweep(integer)', find: '      update public.hunt_start_kept k set due_at = now() + case', put: '      delete from public.hunt_start_kept k where k.user_id = v_k.user_id and k.slot = v_k.slot; continue;\n      update public.hunt_start_kept k set due_at = now() + case' },
  { name: 'QS-PLAN the leave plans wait for as long as it takes', want: /^QS-PLAN .*40P01/, sql: 'alter function public.hr_leave_then_sweep(integer) reset lock_timeout' },
  { name: 'QS-PLAN a plan that met a held hero is dropped', want: /^QS-PLAN a held hero/, fn: 'public.hr_leave_then_sweep(integer)', find: 'set tried_at = now()\n', put: "set tried_at = now(), state = 'dropped', why = 'busy', done_at = now()\n" },
  { name: 'QS-AT-ONCE the hero\'s lock is dropped from the start', want: /^QS-/, fn: START, find: "else jsonb_build_object('ok', false, 'error', 'not_open') end;", put: "else jsonb_build_object('ok', false, 'error', 'not_open') end; raise exception 'planted';" },
];

async function main() {
  if (!MUTATE) {
    const w = await world();
    try {
      const { out, won } = await rules(w, ROUNDS);
      for (const f of out) console.log('  ✗ ' + f);
      console.log(out.length ? 'queue-start-race: ' + out.length + ' rule(s) RED' : 'queue-start-race: ' + ROUNDS + ' rounds at once, the hunt won ' + won.hunt + ' and the queued job ' + won.job + ', no error and never both; every function counts a press before it locks a hero');
      return out.length ? 1 : 0;
    } finally { await w.close(); }
  }
  let escaped = 0;
  for (const m of MUTANTS.filter((x) => x.name.includes(ONLY))) {
    const w = await world(m);
    try {
      const { out } = await rules(w, 4), hit = (!m.also || out.some((f) => m.also.test(f))) && out.find((f) => m.want.test(f));
      if (!hit) escaped++;
      console.log((hit ? '  ✓ caught ' : '  ✗ ESCAPED ') + m.name + (hit ? ': ' + hit.slice(0, 150) : ' (' + js(out.slice(0, 2)) + ')'));
    } finally { await w.close(); }
  }
  console.log(escaped ? 'queue-start-race --mutate: ' + escaped + ' escaped' : 'queue-start-race --mutate: ' + 'every mutant caught' + (ONLY ? ' (--only=' + ONLY + ')' : ' (' + MUTANTS.length + ')'));
  return escaped ? 1 : 0;
}

main().then((c) => process.exit(c), (e) => { console.log('  ✗ HARNESS: ' + (e && e.stack || e)); process.exit(2); });
