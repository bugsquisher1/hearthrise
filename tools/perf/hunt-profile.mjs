#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/perf/hunt-profile.mjs — WHERE ONE HUNT'S SERVER TIME GOES (2026-12-22, the hunt cost overhaul).
//
//   node tools/perf/hunt-profile.mjs [--only krell4] [--rounds 2] [--json out.json] [--prof dir]
//
// A bench, never a guard: it plays the fixtures of tests/per-player-cost.mjs (the same heroes, grounds and doors) on a real PostgreSQL
// 17 (tools/pg-replay.mjs) through the shipped edge, each statement in the transaction shape index.ts sends it in, and splits the cost
// of a PARTY-HOUR into three buckets of CPU time:
//   engine   accrueHunt, the combat simulation (its own wall: it is synchronous)
//   edge     everything else this process does for the settle (reads parsed, proposals built, JSON)
//   db       the PostgreSQL backend's own run time (/proc/<pid>/schedstat, ns), split by statement
// and counts, for the same span: engine runs and simulated seconds, transactions, statements, round trips, bytes each way between the
// edge and the database, bytes answered to the browser, WAL bytes and row writes. Setup is committed and every settle is its own
// transaction, so row versions prune as in play. --prof writes a V8 CPU profile a fixture. Linux only. Never touches production.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { cpus } from 'node:os';
import { Session } from 'node:inspector/promises';
import { gzipSync } from 'node:zlib';
import { HARNESS } from '../../tests/hunt-sessions-settle.mjs';
import { FIXTURES } from '../../tests/per-player-cost.mjs';
import { SHIM_CRYPTO, SHIM_VAULT, SHIM_NET } from '../../tests/world-tick-token-shims.mjs';
import { bootPg } from '../pg-replay.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const { ROOT, loadEdge, pinDice, groundsOf, one, q } = HARNESS;
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const cpuMs = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
/** The backend's run time so far, ms (schedstat's first number, ns on the CPU). */
const backendMs = (pid) => Number(readFileSync(`/proc/${pid}/schedstat`, 'utf8').split(' ')[0]) / 1e6;
const POLL_MS = 16000; const WINDOW_MS = 100000;
const OFF_MS = Number(opt('off', 0));   // --off 37: watched polls off the swings' own instants, as real ones are, so the poll after a save meets the 15 s floor

/** What a statement is, for the split. */
function labelOf(text) {
  for (const [re, l] of [[/hr_hunt_look_put/, 'look_put'], [/hr_hunt_look/, 'look'], [/hr_hunt_apply_instance/, 'commit'], [/hr_hunt_instance_read/, 'hunt_read'], [/hr_rate_gate/, 'rate_gate'], [/hr_accrue_read/, 'accrue_read'],
    [/hr_bestiary_of/, 'bestiary'], [/hr_trophy_of/, 'trophy'], [/hr_hunt_open_of/, 'open_of'], [/hr_collection_of/, 'collection'], [/hr_seed\(/, 'seed_perks'],
    [/hr_state_of/, 'envelope'], [/lease/, 'lease'], [/hr_tick/, 'tick_misc']]) if (re.test(text)) return l;
  return 'other';
}

/** One fixture on its own fresh database. `door`: closed | watched. */
export async function profile(name, { rounds = 1, profDir = null } = {}) {
  const f = FIXTURES[name];
  const { db } = await bootPg({});
  const M = await loadEdge(ROOT);
  try {
    await pinDice(db);
    await db.exec(SHIM_CRYPTO + SHIM_VAULT + SHIM_NET);
    await db.query('begin');
    const fx = await f.build(db, M);
    await db.query('commit');
    const watched = f.door === 'watched';
    const step = watched ? POLL_MS : Number(opt('save', WINDOW_MS / 1000)) * 1000;   // --save N: a closed hunt saved every N seconds
    const warm = watched ? 6 : 2;
    const n = warm + rounds * (watched ? 24 : 12);
    const behind = Math.ceil(((n + 3) * step) / 1000);
    const t = `date_trunc('second', now() - make_interval(secs => ${behind}))`;
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [fx.sids]);
    await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [fx.sids]);
    await db.query(`update public.hr_tick_config set enabled = true, flush_seconds = ${watched ? 90 : step / 1000}, cadence_seconds = 10, batch_limit = 200, lease_ms = 30000, shards = 1,
      fold_windows = 1, catchup_windows = 1, edge_url = 'https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue' where id`);
    /* the poll cadence outruns the wall clock here: no gate may answer for a bench's hurry */
    await db.exec('analyze');
    const start = Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = $1', [fx.sids[0]]));
    const paid = async () => Number(await one(db, 'select sum(extract(epoch from settled_to) * 1000)::bigint from public.hunt_sessions where id = any ($1::uuid[])', [fx.sids]));
    const pid = Number(await one(db, 'select pg_backend_pid()'));
    const tables = async () => { await db.query('select pg_stat_force_next_flush()'); return new Map((await q(db, `select relname as t, (n_tup_ins + n_tup_upd + n_tup_del)::bigint as n, n_tup_hot_upd::bigint as hot from pg_stat_user_tables where schemaname = 'public'`)).map((r) => [r.t, [Number(r.n), Number(r.hot)]])); };
    const rows = async () => [...(await tables()).values()].reduce((n, [r]) => n + r, 0);
    const lsn = async () => String(await one(db, 'select pg_current_wal_insert_lsn()::text'));
    const S = { tx: 0, stmts: 0, trips: 0, up: 0, down: 0, answer: 0, answerGz: 0, db: 0, js: 0, engine: 0, runs: 0, simS: 0, by: {}, saves: 0, confirms: 0, polls: 0 };
    let on = false; const sized = []; let lastLook = null; let lookTo = 0;
    /* ONE POOLED TRANSACTION as index.ts sends it: BEGIN, the role, the marker (player), its statements, COMMIT. Its database time is
       the backend's; this process's own time inside is the driver's, counted in the edge. */
    const txOf = async (list, marker) => {
      await db.exec('begin'); await db.exec('set local role hr_engine');
      if (marker) await db.query(`select set_config('hr.frame_self', $1, true)`, [marker]);
      const out = [];
      for (const [text, params, save] of list) {
        const b0 = backendMs(pid);
        if (save) await db.exec('savepoint s');
        const r = (await db.query(text, params)).rows;
        if (save) await db.exec('release savepoint s');
        out.push(r);
        if (on) { const l = labelOf(text) === 'look' ? 'look_' + r[0].look.look : labelOf(text); const c = S.by[l] || (S.by[l] = { n: 0, ms: 0, down: 0 }); c.n += 1; c.ms += backendMs(pid) - b0; sized.push([l, params, r]); S.stmts += 1; S.trips += save ? 3 : 1; }
        if (/hr_hunt_look\(/.test(text)) lastLook = r[0].look.look;
        if (/hr_hunt_look_put/.test(text)) lookTo = Date.parse(JSON.parse(params[6]).settle.to);
      }
      await db.exec('commit');
      if (on) { S.tx += 1; S.trips += marker ? 4 : 3; }
      return out;
    };
    const execOf = (marker) => async (text, params) => (await txOf([[text, params]], marker))[0];
    const [u, s] = fx.heroes[0]; const marker = `${u}:${s}`;
    let held = null;
    /* THE ASK as index.ts sends it. Before 2026-12-22 (--before) every ask ran the town's read and the seed read first; now a hunter's own ask
       (`have` or `confirm`) goes straight to its hunt, on the rate gate's bucket. The gate's own count is cleared: a bench outruns the clock. */
    const before = argv.includes('--before');
    const hello = async (o) => {
      const exec = execOf(marker);
      const ask = { exec, user: u, slot: s, mode: 'settle', project: true, live: true, grounds: groundsOf(M), ...(held === null ? {} : { have: held }), ...o };
      if (!before && (held !== null || o.confirm)) {
        await db.query('delete from public.hr_rate_counters where user_id = $1', [u]);
        return M.HS.settleHunt({ ...ask, bucket: 'accrue', look: !argv.includes('--no-look') });
      }
      await txOf([[`select public.hr_rate_gate($1::uuid, $2::int, 'accrue'::text) as allowed`, [u, s]],
        ['select public.hr_accrue_read($1::uuid, $2::int) as state, public.hr_accrue_cap_ms($1::uuid, $2::int) as cap_ms, now() as now', [u, s], true],
        ['select monster_id, kills from public.hr_bestiary_of($1::uuid, $2::int)', [u, s], true],
        ['select monster_id, stage from public.hr_trophy_of($1::uuid, $2::int)', [u, s], true],
        ['select public.hr_hunt_open_of($1::uuid, $2::int) as session', [u, s], true],
        ['select count(*)::int as n from public.hr_collection_of($1::uuid, $2::int)', [u, s], true]], marker);
      await exec(`select (public.hr_seed($1::uuid, $2::int, $3) & 4294967295)::bigint as seed, public.hr_seed($1::uuid, $2::int, $4)::text as salt,
        public.hr_perks_of($1::uuid, $2::int) as perks`, [u, s, 'accrue:x', 'intent:accrue:x']);
      return M.HS.settleHunt({ ...ask, bucket: null });
    };
    /* --funcs: PostgreSQL's own clock on every function the span ran (slows the backend, so never read with the three buckets) */
    const funcs = argv.includes('--funcs');
    if (funcs) await db.query(`set track_functions = 'all'`);
    /* --stmts: every statement inside every function (pg_stat_statements, planning apart), as costly as --funcs */
    const stmts = argv.includes('--stmts');
    if (stmts) await db.exec(`create extension if not exists pg_stat_statements with schema public; set pg_stat_statements.track = 'all'; set pg_stat_statements.track_planning = on`);
    const fnOf = async () => { await db.query('select pg_stat_force_next_flush()'); return new Map((await q(db, `select funcname as f, sum(calls)::int as c, sum(self_time) as s, sum(total_time) as t from pg_stat_user_functions group by 1`)).map((r) => [r.f, r])); };
    let fn0 = null;
    let last = start; let saved = start; let p0; let r0; let t0; let w0; let session = null;
    for (let k = 1; k <= n; k++) {
      if (k === warm + 1) { p0 = await paid(); r0 = await rows(); t0 = await tables(); w0 = await lsn(); on = true; if (funcs) fn0 = await fnOf(); if (stmts) await db.query('select public.pg_stat_statements_reset()');
        if (profDir) { session = new Session(); session.connect(); await session.post('Profiler.enable'); await session.post('Profiler.setSamplingInterval', { interval: 200 }); await session.post('Profiler.start'); } }
      const at = start + k * step + (watched ? OFF_MS : 0);
      const budget = M.HS.engineBudget(1e9);
      const c0 = cpuMs(); const b0 = backendMs(pid);
      let body = null; let ended = false;
      if (watched) {
        const early = argv.includes('--no-early') ? 0 : Math.floor((k * 3) / 5) - Math.floor(((k - 1) * 3) / 5);
        for (let i = 0; i < early; i++) { const e = await hello({ minWindowMs: 1e15, budget, ...(held === null ? {} : { have: held }) }); if (on) { S.polls += 1; S.answer += JSON.stringify(e.body).length; } }
        lookTo = 0; lastLook = null;
        const v = await hello({ atMs: at, confirm: true, budget });
        const floored = v.reason === 'below_min_span' && !!v.body.hunt_live;
        if (!floored && v.outcome !== 'paid' && v.outcome !== 'confirmed') throw new Error(`${name} poll ${k}: ${v.outcome}/${v.reason}`);
        if (v.body.state && Number.isSafeInteger(v.body.version)) held = v.body.version;
        if (on && floored) S.polls += 1;
        else if (on) { S.polls += 1; S[v.outcome === 'paid' ? 'saves' : 'confirms'] += 1; S.simS += lookTo ? (lookTo - saved) / 1000 : lastLook === 'check' || lastLook === 'paid' ? 0 : (at - saved) / 1000; }
        if (v.outcome === 'paid') saved = Date.parse(v.body.session ? v.body.session.settled_to : '') || at;
        lookTo = 0; lastLook = null;
        body = v.body; ended = !!v.body.hunt_ended;
      } else {
        await db.query(`update public.hunt_tick_lease set lease_until = now() - interval '1 second' where session_id = any ($1::uuid[])`, [fx.sids]);
        await db.query('delete from net.http_request_queue');
        await one(db, 'select public.hr_tick_cron_run()');
        const bodies = (await q(db, `select convert_from(body, 'UTF8') as b from net.http_request_queue order by id`)).map((r) => JSON.parse(r.b))
          .filter((b) => (b.hunts || []).some((h) => fx.sids.includes(h.session_id)));
        if (!bodies.length) throw new Error(`${name}: no tick body at window ${k}`);
        for (const b of bodies) { const h = (await M.TK.runTick({ exec: execOf(null), atMs: at, body: b, grounds: groundsOf(M) })).body;
          if (!(h.hunts && h.hunts.settled)) throw new Error(`${name} window ${k}: ${JSON.stringify(h.hunts)}`);
          budget.spentMs += h.hunts.engine_ms || 0; budget.runs += 1; ended = !!h.hunts.ended; }
        if (on) { S.saves += 1; S.simS += step / 1000; }
      }
      if (on) { const d = backendMs(pid) - b0; S.db += d; S.js += cpuMs() - c0; S.engine += budget.spentMs; S.runs += budget.runs;
        if (body) { const t1 = JSON.stringify(body); S.answer += t1.length; S.answerGz += gzipSync(t1).length; }
        for (const [l, params, r] of sized.splice(0)) { const down = JSON.stringify(r).length; S.up += JSON.stringify(params).length; S.down += down; S.by[l].down += down; } }
      last = at;
      if (ended) break;
    }
    if (session) { const { profile: pr } = await session.post('Profiler.stop'); mkdirSync(profDir, { recursive: true }); writeFileSync(`${profDir}/${name}.cpuprofile`, JSON.stringify(pr)); session.disconnect(); }
    if (watched && saved < last) await M.HS.settleHunt({ exec: HARNESS.makeExec(db), user: u, slot: s, mode: 'settle', bucket: null, grounds: groundsOf(M), atMs: last });
    const stTop = stmts ? (await q(db, `select calls::int as c, total_exec_time as e, total_plan_time as p, plans::int as pl, rows::int as n, shared_blks_hit::int as b, left(regexp_replace(query, '\\s+', ' ', 'g'), 400) as t
      from public.pg_stat_statements where dbid = (select oid from pg_database where datname = current_database()) order by total_exec_time + total_plan_time desc limit 160`))
      .map((r) => ({ calls: Math.round(r.c / S.saves * 10) / 10, exec_ms: Math.round(r.e / S.saves * 100) / 100, plan_ms: Math.round(r.p / S.saves * 100) / 100, plans: Math.round(r.pl / S.saves * 10) / 10, blocks: Math.round(r.b / S.saves), text: r.t })) : undefined;
    let fnTop;
    if (funcs) { const z = await fnOf(); fnTop = [...z.values()].map((r) => { const a = fn0.get(r.f) || { c: 0, s: 0, t: 0 }; return { fn: r.f, calls: r.c - a.c, self_ms: r.s - a.s, total_ms: r.t - a.t }; }).filter((r) => r.calls > 0).sort((a, b) => b.self_ms - a.self_ms).slice(0, 60).map((r) => ({ fn: r.fn, calls_a_save: Math.round((r.calls / S.saves) * 10) / 10, self_ms_a_save: Math.round((r.self_ms / S.saves) * 100) / 100, total_ms_a_save: Math.round((r.total_ms / S.saves) * 100) / 100 })); }
    const heroH = ((await paid()) - p0) / 3600000; const partyH = heroH / fx.heroes.length;
    const wal = Number(await one(db, 'select pg_wal_lsn_diff(pg_current_wal_insert_lsn(), $1::pg_lsn)', [w0]));
    const R = (x, d = 1) => Math.round((x / partyH) * 10 ** d) / 10 ** d;
    const edge = S.js - S.engine;
    /* the rows written a save, table by table: [all, of them updates that touched no index] */
    const tableRows = Object.fromEntries([...(await tables())].map(([t, [n, hot]]) => [t, [n - (t0.get(t) || [0, 0])[0], hot - (t0.get(t) || [0, 0])[1]].map((x) => Math.round((x / S.saves) * 10) / 10)])
      .filter(([, v]) => v[0] > 0).sort((x, y) => y[1][0] - x[1][0]));
    return { fixture: name, heroes: fx.heroes.length, party_hours: Math.round(partyH * 1000) / 1000, per_party_hour: {
      engine_cpu_ms: R(S.engine, 0), edge_other_cpu_ms: R(edge, 0), db_cpu_ms: R(S.db, 0), total_cpu_ms: R(S.js + S.db, 0),
      engine_runs: R(S.runs), simulated_s: R(S.simS, 0), saves: R(S.saves), confirms: R(S.confirms), browser_asks: R(S.polls),
      transactions: R(S.tx), statements: R(S.stmts), round_trips: R(S.trips), row_writes: R((await rows()) - r0, 0), wal_kb: R(wal / 1024, 0),
      db_to_edge_kb: R(S.down / 1024, 0), edge_to_db_kb: R(S.up / 1024, 0), answer_kb: R(S.answer / 1024, 0), polls_gzip_kb: R(S.answerGz / 1024, 0) },
      rows_by_table: tableRows, ...(fnTop ? { functions: fnTop } : {}), ...(stTop ? { inner_statements: stTop } : {}),
      db_by_statement: Object.fromEntries(Object.entries(S.by).sort((a, b) => b[1].ms - a[1].ms).map(([l, c]) => [l, { a_party_hour: R(c.n), ms_each: Math.round((c.ms / c.n) * 100) / 100, cpu_ms_a_party_hour: R(c.ms, 0), kb_each: Math.round(c.down / c.n / 102.4) / 10 }])) };
  } finally { await db.close(); }
}

async function main() {
  const only = opt('only', null); const out = [];
  for (const name of Object.keys(FIXTURES).filter((x) => FIXTURES[x].door !== 'roster' && (!only || only.split(',').some((o) => x.includes(o))))) {
    const r = await profile(name, { rounds: Number(opt('rounds', 1)), profDir: opt('prof', null) });
    out.push(r); console.log(JSON.stringify(r, null, 1));
  }
  if (opt('json', null)) writeFileSync(opt('json'), JSON.stringify({ at: new Date().toISOString(), cpu: cpus()[0].model, node: process.version, results: out }, null, 1));
}
if (isMain(import.meta.url)) main().then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(1); });
