#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/queue-start-race.mjs — A QUEUED JOB STARTS WHILE THE PLAYER PRESSES START HUNT, ON REAL BACKENDS
//   (claude/project-thread-xag211, 2027-01-02; supabase/migrations/4114-queue-start-locks.sql).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/queue-start-race.mjs [--mutate] [--rounds=N]
//
// PostgreSQL 17, real connections: PGlite has one backend, so it can't show a deadlock.
//   QS-HELD   the exact meeting, held open: the press has counted itself (its counter row locked), the queue's start runs to its end or parks.
//             Before 4114 it took the hero and parked on that row, and the press then waited for the hero: a deadlock, every time.
//   QS-AT-ONCE  200 rounds fired together, no gate: no press and no start ends in an error, the hero ends up hunting or at the job, never both.
//   QS-ORDER  every function of the chain, read: none locks a hero and then counts a press it had not counted or held first. Its rules are in
//             orderFaults() below; a caller counted first by every caller of its own is in COUNTED_BY, and that is checked too.
// mutant-anchors: supabase/migrations/4114-queue-start-locks.sql
// ci-step: pg17 | Queued job start races Start Hunt - no deadlock, one lock order (PostgreSQL 17)
// ci-run: node tests/queue-start-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/queue-start-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';

const MUTATE = process.argv.includes('--mutate');
const ROUNDS = Number((process.argv.find((a) => a.startsWith('--rounds=')) || '').slice(9)) || 200;
const js = (x) => JSON.stringify(x), idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
const U = '000000c0-0000-4000-a000-000041140001', JOB = 'grain_b0', GROUND = 'mill_cellar';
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
    if (plant) {
      const def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [plant.fn])).rows[0].d).replace(/\r/g, '');
      if (def.split(plant.find).length !== 2) throw harness('mutant anchor not found once: ' + plant.find.slice(0, 80));
      await db.exec(def.replace(plant.find, () => plant.put));
    }
    for (const k of ['press', 'sweep', 'watch']) { w[k] = await attachPg(name); conns.push(w[k]); }
    w.pid = (await w.sweep.query('select pg_backend_pid() p')).rows[0].p;
    await db.query('insert into auth.users (id) values ($1) on conflict do nothing', [U]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'queue-start-race') on conflict do nothing", [U]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [U]);
    const r = Object.values((await db.query('select public.hr_create_character(0)')).rows[0])[0];
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    if (!r || r.ok !== true) throw harness('hr_create_character: ' + js(r));
    return w;
  } catch (e) { await w.close(); throw e; }
}

/* one call as PostgREST sends it, its own transaction; `during` runs inside it, before the call */
async function client(c, sql, params, during) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [U, js({ sub: U, role: 'authenticated' })]);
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
  return { out, won };
}

const DOOR = 'public.hr_trade_job_begin(v_t.slot, q.recipe, null, v_n, ', OLD = 'public.hr_trade_order_start(v_t.slot, q.recipe, v_n, ';
const MUTANTS = [
  { name: 'QS-HELD the queue starts through the door that counts a press', want: /^QS-HELD .*40P01/, fn: START, find: DOOR, put: OLD },
  { name: 'QS-ORDER the same, read', want: /^QS-ORDER hr_job_queue_start /, fn: START, find: DOOR, put: OLD },
  { name: 'QS-ORDER Keep Going counts after its heroes', want: /^QS-ORDER hr_keep_going_press .*hunt/, fn: 'public.hr_keep_going_press(uuid)', find: "  perform public.hr_rpc_hold(p_uid, 'hunt');\n", put: '' },
  { name: 'QS-ORDER Carry On counts its loot press after its heroes', want: /^QS-ORDER hr_carry_on .*bank_move/, fn: 'public.hr_carry_on(integer[],bigint,uuid,jsonb)', find: "  perform public.hr_rpc_hold(v_uid, 'bank_move');\n", put: '' },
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
  for (const m of MUTANTS) {
    const w = await world(m);
    try {
      const { out } = await rules(w, 4), hit = out.find((f) => m.want.test(f));
      if (!hit) escaped++;
      console.log((hit ? '  ✓ caught ' : '  ✗ ESCAPED ') + m.name + (hit ? ': ' + hit.slice(0, 150) : ' (' + js(out.slice(0, 2)) + ')'));
    } finally { await w.close(); }
  }
  console.log(escaped ? 'queue-start-race --mutate: ' + escaped + ' escaped' : 'queue-start-race --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
  return escaped ? 1 : 0;
}

main().then((c) => process.exit(c), (e) => { console.log('  ✗ HARNESS: ' + (e && e.stack || e)); process.exit(2); });
