#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-tick-shards.mjs — THE WORLD TICK'S HUNT SETTLES, PACKED BY LOAD
// (supabase/migrations/2026-11-04-hunt-tick-shards.sql + hr-accrue tick.js
// HUNT_BODY_BUDGET_MS + accrual.js accrueHunt's world bound).
//
//   node tests/hunt-tick-shards.mjs            the guard (26 hunts: 3 bodies)
//   node tests/hunt-tick-shards.mjs --outage   OUTAGE + CATCH-UP alone (their own CI step; --mutate --outage: their
//                                              mutants and 2027-02-04-tick-span.sql's §5 bites)
//   node tests/hunt-tick-shards.mjs --only=A,B these arms (HR_SPAN_REPORT=1: per-arm seconds, OUTAGE's numbers)
//   node tests/hunt-tick-shards.mjs --load     the synthetic load: 100 hunts,
//                                              measured (one body of 100 vs the
//                                              packed bodies), and the fire must
//                                              fit the cadence
//   node tests/hunt-tick-shards.mjs --mutate   every planted defect must go RED (with --only=A,B: those arms' mutants alone)
//
// On the real replayed chain (PGlite, the edge as hr_engine; pg_net / Vault /
// pgcrypto stubbed by tests/world-tick-token-shims.mjs):
//
//   PACK   ★ one cron fire over N due hunts queues ceil(N / hunt_body_max) hunt
//            bodies; no body over hunt_body_max sessions; the bodies are
//            pairwise DISJOINT and cover every due session; each body names its
//            own holder and its sessions are leased to it
//   LEASE  ★ a second fire before any settle queues NO hunt body (no hunt is
//            handed to two bodies while a lease lives)
//   SETTLE ★ every body, driven through the shipped runTick, settles every one
//            of its hunts: one stamped accrue row a session, each clock moved
//            (no hunt settled twice, none dropped)
//   IDLE     (2027-04-08-idle-clock.sql) the clock asks first: with nothing owed a fire answers empty and writes its
//            log row alone (no shard cursor, no config cursor, no lease); a mid-pass cursor is still cleared; a
//            session 60 s behind is not leased; one owed 91 s is leased to its body and posted within one fire
//   FANOUT   (2027-02-03-tick-capacity.sql) the bodies a fire queues are
//            hr_tick_config.hunt_bodies_max, not a literal 16: at one hunt a body
//            and two bodies a fire, two of three due hunts ride and one waits;
//            the chain carries its dials (16 instances / 12 heroes a body, 54 bodies: 1077)
//   DIALS    (1077-tick-dials.sql) at the chain's OWN dials (12 heroes a body, 54 bodies a fire) a body
//            of four-hero parties is three fours: four due fours ride 12 + 4, each whole; at one body
//            a fire the three most behind ride and the fourth waits unleased (the 54 x 12 ceiling, 163
//            fours, is 1077's own self-check); the file's §3 bites are proved by --mutate
//   SPREAD-CHECK  1573's own self-check passes on a database with hunters whose leases are spent (a second apply on live)
//   BRAKE    (3970-hunt-send-brake.sql) while most saves are late the tick sends one party a call, no more than have room, the fewest misses
//            first; it doubles as they land; one bad party, a deferred hunt and the dial at 0 brake nothing
//   ROUNDS   (1700-tick-rounds.sql) one switch sets the copies, the calls a round and the job's schedule; between two whole runs the tick runs the
//            hunts' half alone, and a quiet round writes nothing
//   POOLS    (1640-tick-save-pools.sql) hunt bodies are numbered and sent most behind first, and dealt over the copies of the engine
//            hr_tick_config.save_pools names; the town's body stays on edge_url.
//   SPREAD   (1573-tick-spread.sql) a fire packs tighter only as its calls fill: six due fours ride a
//            call each at 54 calls, four bodies at 8, two bodies of three fours at 4
//   BUDGET   a body past its time budget STARTS no settle: every selector is
//            `deferred`, nothing is written
//   WORLD  ★ a window whose world would encode past the bound is REFUSED by the
//            engine (world_too_large) and never committed: the instance clock,
//            swing and world are unmoved and no ledger row is written; the same
//            window under the real bound pays (control)
//   (lane/c-tick-span, 2027-02-04-tick-span.sql + hunt-settle.js HUNT_SETTLE_SPAN_MS /
//    HUNT_ENGINE_BUDGET_MS: a body's engine CPU is bounded whatever the backlog)
//   RECLAIM ★ a session whose settle LANDED is re-offered at the very next fire (its
//            lease records the clock it was taken at, and the clock moved); a
//            deferred one (nothing landed) is not while its body may run, and is
//            once its body gave the lease back (1004-tick-pack-heroes.sql)
//   FOLD  ★ the 3-minute dial (fold_windows 2, 1619): a closed hunt waits its 3 minutes and ONE save covers them
//            (HUNT_SETTLE_SPAN_MS reaches that far); turned off again, a hunt already 3 minutes behind is due at the
//            next fire and one save catches it up
//   PACK-HEROES ★ (1004-tick-pack-heroes.sql) a body is cut by heroes too, an instance
//            never split; the fan-out counts heroes; the old dial is the control
//   FUSE  ★ a body carries its selectors MOST BEHIND FIRST (aged against md5, so
//            md5 order would be the reverse) and starts no settle once its engine
//            budget is spent: on a 600 ms-a-run clock and a 1 s budget two of
//            three settle, the least behind is deferred (cpu_budget) and writes
//            nothing; the summary carries what the runs measured
//   WORKER ★ (2026-12-22) three parties' calls served at once by ONE worker at 600 ms a run: two save, the third is deferred
//            (cpu_worker), its lease back, taken at the next fire; a run is cut at the room left; a player's own ask runs; a
//            worker that was never retired serves again; three parties 10 min behind in one worker drain, no fire past its room; index.ts keeps the meter
//   LADDER   a settle's degrade steps and its retry run no engine past the budget
//            (world_too_large: 2 runs, not 4; session_moved: no retry), each with
//            its control under an unspent budget
//   CATCH-UP ★ after a 10-min outage a hero's mid-hunt verb (a settings edit; an engine verb's settle-before-
//            mutate) is never left failing: refused only `settle_first` (the "catching up" words) until the
//            player's own settle — the hunt re-read, a verb's collect, what the client's catch-up runs — takes
//            slice after slice within ITS OWN budget, then it lands, within 3 rounds. BOTH PATHS: browser
//            closed (two tick fires, then the player returns) and hunt viewed (the player's own settles alone).
//            The caught-up answer: hunt_behind_ms under the 20 s slack, hunt_slices > 1, one timeline from
//            the first slice's start, the envelope current, its engine under EDGE_CPU_MS; the rows both paths
//            write are the same
//   OUTAGE ★ THE BUG (lane/c-settle-cost): a 30-min tick outage under a FULL body
//            (4 four-hero parties on the real Millrace Sewer) drains through the
//            real cron (hr_tick_cron_run: the reclaim, the order, the fan-out) and
//            the shipped runTick within 2 x ceil(30 min / (span - cadence)) fires,
//            every body's measured engine time under EDGE_CPU_MS with its largest
//            run inside the headroom beside HUNT_ENGINE_BUDGET_MS — BOTH PATHS:
//            the browser closed (the tick alone) and the hunt viewed (two heroes'
//            own settles between fires, each request under EDGE_CPU_MS too). No
//            time lost or doubled (each session's journalled window ms sum to its
//            clock's move), tally = ledger, and both paths write the rows the same
//            hunt writes in the pre-fix 15-min windows (the cut moves nothing)
//   LOAD   (--load) 100 hunts: the packed fire's slowest body (the fire's wall
//            time — bodies are concurrent edge invocations) vs the same 100 in
//            one body; the packed fire must fit the 10 s cadence and its
//            slowest body pg_net's 9 s timeout
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-8, step "Hunt tick shards — packed bodies, leases, budget, world bound"):
//  THE WORLD TICK'S HUNT SETTLES, PACKED BY LOAD (2026-11-04-hunt-tick-shards.sql,
//  tick.js HUNT_BODY_BUDGET_MS, accrual.js accrueHunt's world bound): one fire
//  over 26 due hunts queues 3 bodies of <= hunt_body_max, disjoint, each
//  leased to its own holder; a second fire re-posts none; every body settles
//  every hunt once through the shipped runTick; a body past its budget starts
//  nothing; an oversized world is refused, never committed. --load is the
//  100-hunt measurement (local, not a gate). Measured 2026-10-21 locally:
//  plain 12 s, --mutate (11 mutants) 61 s. + lane/c-tick-span (2026-10-28):
//  RECLAIM (a landed settle's lease ends at the next fire), FUSE (a body runs most
//  behind first and starts nothing past its engine budget), LADDER (no degrade or
//  retry past it, a player's catch-up stops at it), SPAN-IDEM; 11 mutants more. OUTAGE,
//  CATCH-UP and the 2027-02-04 §5 bites run in db-replay-3.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-3, step "Hunt tick span — a 30-min outage drains, every body under the edge's CPU"):
//  A TICK OUTAGE DRAINS (lane/c-tick-span, 2027-02-04-tick-span.sql + hunt-settle.js
//  HUNT_SETTLE_SPAN_MS / HUNT_ENGINE_BUDGET_MS). tests/hunt-tick-shards.mjs OUTAGE, its
//  own step HERE because it replays a 30-min outage of a full body (4 four-hero parties on
//  the real Millrace Sewer) twice through the real cron and the shipped runTick: db-replay-8,
//  which runs the rest of that file, measured 22.1 of its 30 min. It must drain within
//  2 x ceil(30 min / (span - cadence)) fires with every body's engine CPU under the edge's
//  2 s, both paths (browser closed; two heroes viewing), no time lost or doubled, tally =
//  ledger, and both paths write the rows the pre-fix 15-min windows write. CATCH-UP: after a
//  10-min outage a mid-hunt verb is refused only settle_first until the player's own settle
//  catches the hunt up slice by slice within its budget, then it lands (both paths, <= 3
//  rounds). --mutate --outage plants THE BUG (the 15-min span), a one-slice player door, and
//  2027-02-04-tick-span.sql's four §5 bites. MEASURED 2026-10-28 locally on a busy box:
//  plain ~4.5 min, mutants ~6 min (the §5 replays); this job's fast runs were 8.5 min of 21.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { SHIM_CRYPTO, SHIM_VAULT, SHIM_NET } from './world-tick-token-shims.mjs';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { isMain } from './_is-main.mjs';

const { ROOT, UIDS, STRONG, loadEdge, pinDice, hunter, character, one, q, inTx, makeExec, groundsOf, snapshot, canon, firstDiff } = HARNESS;
const UID0 = UIDS[0];
const MUTATE = process.argv.includes('--mutate');
const LOAD = process.argv.includes('--load');
/* --outage: the tick-span step alone — OUTAGE and CATCH-UP (real 4-hero parties on the real ground, ~4-5 min), and with
   --mutate their mutants and 2027-02-04-tick-span.sql's §5 bites (a replay of their own) — so CI runs it as its own step
   beside the rest of this file's (db-replay-3 vs db-replay-8, which measured 22.1 of its 30 min before this lane). */
const OUTAGE_ONLY = process.argv.includes('--outage');
const SPAN_STEP = new Set(['OUTAGE', 'CATCH-UP']);
const inScope = (arm) => SPAN_STEP.has(arm) === OUTAGE_ONLY;
const FN = join('supabase', 'functions', 'hr-accrue');
const MIG = '2026-11-04-hunt-tick-shards.sql';
const N_GUARD = 26;
const N_LOAD = 100;
const CADENCE_MS = 10000;
const PGNET_TIMEOUT_MS = CADENCE_MS - 1000;
const uidOf = (i) => '00000000-0000-4000-8000-0000001a' + String(i).padStart(4, '0');
const idem = () => crypto.randomUUID();

/* N due hunters on the fixture ground, each its own character and solo instance,
   settled 100 s ago (past the 90 s flush: due, the steady-state window). */
async function hunters(db, M, n) {
  const first = await hunter(db, M, STRONG);
  const sids = [first.sid];
  for (let i = 1; i < n; i++) {
    const uid = uidOf(i);
    await character(db, M, uid, STRONG);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
    const e = await one(db, `select public.hr_hunt_enter(0, 'mill_cellar', $1::jsonb, 0, null, $2::uuid)`,
      [JSON.stringify(STRONG.bag), idem()]);
    if (!e || e.ok !== true) throw new Error('enter refused: ' + JSON.stringify(e));
    sids.push(e.session.id);
  }
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  const t = "date_trunc('second', now() - interval '100 seconds')";
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t},
                    next_swing_at = ${t} where id = any ($1::uuid[])`, [sids]);
  await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t}
                    from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [sids]);
  return sids;
}

async function armCron(db) {
  await db.exec(SHIM_CRYPTO + SHIM_VAULT + SHIM_NET);
  await db.query(`update public.hr_tick_config set enabled = true, flush_seconds = 90, cadence_seconds = 10, batch_limit = 200,
                    lease_ms = 30000, shards = 1, fold_windows = 1, catchup_windows = 1, hunt_body_max = 12,
                    edge_url = 'https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue' where id`);
  await db.query('delete from net.http_request_queue');
}
/* `queued`: calls of earlier fires pg_net still holds */
async function fire(db, queued = 0) {
  await db.query('delete from net.http_request_queue');
  if (queued) await db.query(`insert into net.http_request_queue (method, url, headers, body, timeout_milliseconds)
    select 'POST', c.edge_url || '-s1', '{}'::jsonb, convert_to('{"queued": true}', 'UTF8'), 9000 from public.hr_tick_config c, generate_series(1, $1::int)`, [queued]);
  const out = await one(db, 'select public.hr_tick_cron_run()');
  const bodies = (await q(db, `select convert_from(body, 'UTF8') as b from net.http_request_queue order by id`))
    .map((r) => JSON.parse(r.b)).filter((b) => Array.isArray(b.hunts) && b.hunts.length);
  return { out, bodies };
}
const stampedOf = (db, sids) => q(db, `select session_id, count(*)::int as n from public.player_ledger
  where session_id = any ($1::uuid[]) and kind = 'combat' and intent = 'accrue' group by session_id`, [sids]);

/* PACK + LEASE + SETTLE over n hunts; answers the problems and the measurements. */
async function packAndSettle(db, M, n, o = {}) {
  const problems = [];
  const sids = await hunters(db, M, n);
  await armCron(db);
  /* the instance dial's own packing: the spread (1573-tick-spread.sql, arm SPREAD) switched off */
  await db.query('update public.hr_tick_config set hunt_body_spread = 64 where id');
  const per = Number(await one(db, 'select hunt_body_max from public.hr_tick_config where id'));
  const exec = makeExec(db);
  const meas = {};

  if (o.before) {
    /* THE OLD SHAPE, MEASURED: every due hunt in ONE body (what the 2026-10-22
       driver posted), settled serially by the same runTick, then rolled back. */
    await db.query('savepoint before_shards');
    const sel = await q(db, `select user_id, slot, id as session_id from public.hunt_sessions where id = any ($1::uuid[]) order by settled_to, id`, [sids]);
    const t0 = Date.now();
    const r = (await M.TK.runTick({ exec, grounds: groundsOf(M), huntBudgetMs: 3600000, engineBudgetMs: 1e9,
      body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts: sel } })).body;
    meas.oneBodyMs = Date.now() - t0;
    meas.oneBodySettled = r.hunts ? r.hunts.settled : 0;
    await db.query('rollback to savepoint before_shards');
  }

  const f1 = await fire(db);
  const want = Math.ceil(n / per);
  if (f1.bodies.length !== want) problems.push(`PACK: ${n} due hunts at ${per} a body queued ${f1.bodies.length} hunt bodies, expected ${want}`);
  const seen = new Map();
  for (const b of f1.bodies) {
    if (b.hunts.length > per) problems.push(`PACK: body ${b.hunt_body} carries ${b.hunts.length} hunts, over ${per}`);
    for (const h of b.hunts) {
      if (seen.has(h.session_id)) problems.push(`PACK: session ${h.session_id} rides bodies ${seen.get(h.session_id)} and ${b.hunt_body}`);
      seen.set(h.session_id, b.hunt_body);
    }
    const lease = await q(db, `select holder, count(*)::int as n from public.hunt_tick_lease where session_id = any ($1::uuid[])
                                 and lease_until > now() group by holder`, [b.hunts.map((h) => h.session_id)]);
    if (lease.length !== 1 || lease[0].holder !== b.holder || lease[0].n !== b.hunts.length) {
      problems.push(`PACK: body ${b.hunt_body}'s sessions are not all leased to its holder ${b.holder}: ${JSON.stringify(lease)}`);
    }
  }
  if (new Set(f1.bodies.map((b) => b.holder)).size !== f1.bodies.length) problems.push('PACK: two bodies share a lease holder');
  const missing = sids.filter((s) => !seen.has(s));
  if (missing.length) problems.push(`PACK: ${missing.length} due hunt(s) rode no body`);

  const f2 = await fire(db);
  if (f2.bodies.length) problems.push(`LEASE: a second fire re-posted ${f2.bodies.reduce((a, b) => a + b.hunts.length, 0)} leased hunt(s)`);

  const from = Object.fromEntries((await q(db, `select id, settled_to from public.hunt_sessions where id = any ($1::uuid[])`, [sids]))
    .map((r) => [r.id, new Date(r.settled_to).getTime()]));
  const bodyMs = [];
  for (const b of f1.bodies) {
    const t0 = Date.now();
    /* PACK measures the packing, the leases and one settle a hunt, not the engine budget (FUSE / OUTAGE do): a body
       of hunt_body_max instances on a loaded box may legitimately defer its tail. */
    const r = (await M.TK.runTick({ exec, grounds: groundsOf(M), engineBudgetMs: 1e9, body: b })).body;
    bodyMs.push(Date.now() - t0);
    if (!r.hunts || r.hunts.settled !== b.hunts.length) {
      problems.push(`SETTLE: body ${b.hunt_body} settled ${r.hunts && r.hunts.settled} of ${b.hunts.length}: ${JSON.stringify(r.hunts)}`);
    }
  }
  const stamped = await stampedOf(db, sids);
  const once = stamped.filter((r) => r.n === 1).length;
  if (once !== n || stamped.length !== n) problems.push(`SETTLE: ${once} of ${n} hunts wrote exactly one stamped accrue row (${stamped.length} wrote any)`);
  const moved = (await q(db, `select id, settled_to from public.hunt_sessions where id = any ($1::uuid[])`, [sids]))
    .filter((r) => new Date(r.settled_to).getTime() > from[r.id]).length;
  if (moved !== n) problems.push(`SETTLE: ${moved} of ${n} session clocks moved`);
  meas.bodies = f1.bodies.length;
  meas.perBody = f1.bodies.map((b) => b.hunts.length);
  meas.bodyMs = bodyMs;
  meas.maxBodyMs = Math.max(...bodyMs);
  meas.sumBodyMs = bodyMs.reduce((a, b) => a + b, 0);
  return { problems, meas };
}

const ARMS = {
  /* The file re-applies (the Coordinator's retry, a rebuild) byte-identically: its §0 admits its own
     body, the dial and its CHECK are not doubled, and the installed definitions and ACLs do not move.
     MEASURED AT ITS OWN POSITION (a replay up to this file), not at the chain head: a later file
     (2027-01-01-server-perf.sql) restates hr_hunt_roster, whose image this file's §0 pins, and a re-apply
     of THIS file after it is refused by design (it would put the dead last_seen_at predicate back). */
  IDEM: async () => {
    const { bootReplay } = await import('./schema-replay.mjs');
    const { db } = await bootReplay({ upTo: MIG });
    const problems = [];
    const look = async () => JSON.stringify(await q(db, `
      select p.oid::regprocedure::text as fn, md5(pg_get_functiondef(p.oid)) as def, p.proacl::text as acl
        from pg_proc p where p.oid in ('public.hr_tick_cron_run()'::regprocedure, 'public.hr_hunt_roster_sharded(text,integer,integer)'::regprocedure)
      union all
      select 'ck', pg_get_constraintdef(c.oid), count(*) over ()::text from pg_constraint c where c.conname = 'hr_tick_config_hunt_body_max_ck'
      order by 1`));
    const before = await look();
    try { await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', MIG), 'utf8')); } catch (e) { return [`the second apply raised: ${String(e.message).slice(0, 300)}`]; }
    if (await look() !== before) problems.push('the second apply moved a definition, an ACL or the CHECK');
    return problems;
  },
  'PACK-LEASE-SETTLE': async (db, M) => inTx(db, async () => (await packAndSettle(db, M, N_GUARD)).problems),

  /* FANOUT (2027-02-03-tick-capacity.sql): the bodies a fire may queue are hr_tick_config.hunt_bodies_max (was the
     literal 16 in hr_hunt_roster_sharded): at one hunt a body, two bodies a fire take two of three due hunts and the
     third waits; three bodies take all three. The chain's dials are 1077-tick-dials.sql's (16 instances / 12 heroes a body, 54 bodies). */
  FANOUT: async (db, M) => inTx(db, async () => {
    const problems = [];
    const cfg = (await q(db, 'select hunt_body_max, hunt_body_heroes, hunt_bodies_max, hunt_body_spread from public.hr_tick_config where id'))[0];
    /* 1004-tick-pack-heroes.sql: 16 instances a body (was 4); 1077-tick-dials.sql: 12 heroes a body (three fours, was 16) and
       54 bodies a fire (was 32) */
    if (!cfg || cfg.hunt_body_max !== 16 || cfg.hunt_body_heroes !== 12 || cfg.hunt_bodies_max !== 54 || cfg.hunt_body_spread !== 4) problems.push(`the chain's dials are ${JSON.stringify(cfg)}, not 16 instances / 12 heroes a body, 54 bodies, 4 heroes a body while calls are free`);
    const sids = await hunters(db, M, 3);
    await armCron(db);
    await db.query('update public.hr_tick_config set hunt_body_max = 1, hunt_bodies_max = 2 where id');
    await db.query('savepoint fanout');
    const two = await fire(db);
    const taken = two.bodies.flatMap((b) => b.hunts.map((h) => h.session_id)).filter((s) => sids.includes(s));
    if (two.bodies.length !== 2 || taken.length !== 2) problems.push(`at 2 bodies a fire the cron queued ${two.bodies.length} bodies carrying ${taken.length} of 3 due hunts`);
    await db.query('rollback to savepoint fanout');
    await db.query('update public.hr_tick_config set hunt_bodies_max = 3 where id');
    const three = await fire(db);
    if (three.bodies.length !== 3) problems.push(`at 3 bodies a fire the cron queued ${three.bodies.length} bodies for 3 due hunts`);
    return problems;
  }),

  /* PACK-HEROES (1004-tick-pack-heroes.sql; the 11-19 server audit row 6): a body is cut by HEROES as well as instances, an
     instance never split. Two four-hero parties (the most behind) and ten lone hunts: at 8 heroes a body every body carries
     at most 8 + 3 heroes and each party whole, and every due session rides once; at the chain's 16 / 16 the 18 heroes ride 2
     bodies (at the old 4 instances a body, 12 instances took 3); and the fan-out counts heroes: one body a fire of 4 heroes
     takes the most behind party alone and leases nothing else. */
  'PACK-HEROES': async (db, M) => inTx(db, async () => {
    const problems = [];
    const solo = await hunters(db, M, 10);
    const fx = await outageParties(db, M, 2, 4, OUTAGE_HUNT);
    const party = fx.flatMap((p) => p.sids);
    const t = "date_trunc('second', now() - interval '200 seconds')";
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [party]);
    await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [party]);
    const all = [...solo, ...party];
    await armCron(db);
    const instOf = Object.fromEntries((await q(db, 'select id, instance_id from public.hunt_sessions where id = any ($1::uuid[])', [all])).map((r) => [r.id, r.instance_id]));
    const shape = (f) => f.bodies.map((b) => b.hunts.map((h) => h.session_id).filter((s) => all.includes(s)));
    const check = (f, cap, label) => {
      const bodies = shape(f);
      const rode = bodies.flat();
      if (rode.length !== all.length || new Set(rode).size !== all.length) problems.push(`${label}: ${rode.length} rides for ${all.length} due sessions (each once)`);
      for (const b of bodies) if (b.length > cap + 3) problems.push(`${label}: a body carries ${b.length} heroes, over ${cap} + 3`);
      for (const p of fx) if (new Set(bodies.map((b, i) => (p.sids.some((s) => b.includes(s)) ? i : -1)).filter((i) => i >= 0)).size !== 1) problems.push(`${label}: a party rode more than one body`);
      if (new Set(Object.values(instOf)).size !== 12) problems.push('CONTROL: the fixture is not 12 instances');
      return bodies;
    };
    /* the heroes dial's own packing: the spread (1573-tick-spread.sql, arm SPREAD) switched off */
    await db.query('update public.hr_tick_config set hunt_body_spread = 64 where id');
    await db.query('savepoint pack_heroes');
    await db.query('update public.hr_tick_config set hunt_body_max = 16, hunt_body_heroes = 8 where id');
    check(await fire(db), 8, 'at 8 heroes a body');
    await db.query('rollback to savepoint pack_heroes');
    await db.query('update public.hr_tick_config set hunt_body_max = 16, hunt_body_heroes = 16 where id');
    const dflt = check(await fire(db), 16, 'at 16 / 16');
    if (dflt.length > 2) problems.push(`at 16 instances / 16 heroes a body the 18 heroes rode ${dflt.length} bodies, not at most 2`);
    await db.query('rollback to savepoint pack_heroes');
    /* CONTROL: the old dial (4 instances a body, heroes uncapped) takes the 12 instances in 3 bodies */
    await db.query('update public.hr_tick_config set hunt_body_max = 4, hunt_body_heroes = 64 where id');
    const old = shape(await fire(db));
    if (old.length !== 3) problems.push(`CONTROL: at the old 4 instances a body the 12 instances rode ${old.length} bodies, not 3`);
    await db.query('rollback to savepoint pack_heroes');
    await db.query('update public.hr_tick_config set hunt_body_max = 16, hunt_body_heroes = 4, hunt_bodies_max = 1 where id');
    const one4 = await fire(db);
    const took = shape(one4).flat();
    const first = fx.find((p) => p.sids.includes(took[0]));
    if (one4.bodies.length !== 1 || took.length !== 4 || !first || !took.every((s) => first.sids.includes(s))) problems.push(`one body a fire of 4 heroes took ${took.length} session(s) in ${one4.bodies.length} bod(ies), not one most-behind party whole`);
    const leased = Number(await one(db, 'select count(*) from public.hunt_tick_lease where session_id = any ($1::uuid[]) and lease_until > now()', [all]));
    if (leased !== 4) problems.push(`the 4-hero fan-out leased ${leased} sessions, not the 4 it posted`);
    return problems;
  }),

  /* DIALS (1077-tick-dials.sql, lane/tick-dials): AT THE CHAIN'S OWN DIALS a body of four-hero parties is THREE fours (a body of
     four fours read p95 952-1,096 reference ms against the 800 ms engine budget; three read about 0.73 of it), and the fan-out is
     cut in heroes: four due fours ride two bodies, 12 heroes and 4, each party whole; at one body a fire the fire takes the three
     most behind and the fourth waits unleased. The chain's 54 bodies x 12 heroes (1,620 fours a settle window) is 1077's own
     self-check (163 fours), too heavy to build here. */
  DIALS: async (db, M) => inTx(db, async () => {
    /* 1573-tick-spread.sql: first as the chain runs it, quiet (a call each), then packed (the spread switched off) */
    const problems = [];
    const fx = await outageParties(db, M, 4, 4, OUTAGE_HUNT);
    const all = fx.flatMap((p) => p.sids);
    /* the fourth party the least behind: 200 s behind for the first three, 190 s for the fourth (all past the 90 s flush) */
    for (const [k, p] of fx.entries()) {
      const t = `date_trunc('second', now() - interval '${k === 3 ? 190 : 200} seconds')`;
      await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [p.sids]);
      await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [p.sids]);
    }
    await db.exec(SHIM_CRYPTO + SHIM_VAULT + SHIM_NET);
    /* the cron's switch, the flush and the queue's URL only: every packing dial is the chain's */
    await db.query(`update public.hr_tick_config set enabled = true, flush_seconds = 90, cadence_seconds = 10, fold_windows = 1, catchup_windows = 1,
                      edge_url = 'https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue' where id`);
    const cfg = (await q(db, 'select hunt_body_heroes, hunt_bodies_max from public.hr_tick_config where id'))[0];
    const shape = (f) => f.bodies.map((b) => b.hunts.map((h) => h.session_id).filter((s) => all.includes(s))).filter((b) => b.length);
    const whole = (bodies, label) => {
      for (const p of fx) if (new Set(bodies.map((b, i) => (p.sids.some((s) => b.includes(s)) ? i : -1)).filter((i) => i >= 0)).size > 1) problems.push(`${label}: a party rode more than one body`);
    };
    await db.query('savepoint dials');
    const quiet = shape(await fire(db));
    if (quiet.map((b) => b.length).join() !== '4,4,4,4') problems.push(`with calls free four due fours rode bodies of ${quiet.map((b) => b.length).join(', ') || 'none'}, not a call each`);
    whole(quiet, 'with calls free');
    await db.query('rollback to savepoint dials');
    await db.query('update public.hr_tick_config set hunt_body_spread = 64 where id');
    await db.query('savepoint dials_packed');
    const both = shape(await fire(db));
    const sizes = both.map((b) => b.length).sort((a, b) => a - b);
    if (sizes.join() !== '4,12') problems.push(`at the chain's ${cfg.hunt_body_heroes} heroes a body four due fours rode bodies of ${sizes.join(', ') || 'none'}, not 12 and 4 (three fours a body)`);
    whole(both, 'at the chain\'s dials');
    await db.query('rollback to savepoint dials_packed');
    await db.query('update public.hr_tick_config set hunt_body_spread = default, hunt_bodies_max = 1 where id');
    const one1 = shape(await fire(db));
    const took = one1.flat();
    if (one1.length !== 1 || took.length !== 12 || took.some((s) => fx[3].sids.includes(s))) problems.push(`one body a fire at the chain's heroes took ${took.length} session(s) in ${one1.length} bod(ies), not the three most behind fours`);
    whole(one1, 'one body a fire');
    const leased = Number(await one(db, 'select count(*) from public.hunt_tick_lease where session_id = any ($1::uuid[]) and lease_until > now()', [fx[3].sids]));
    if (leased) problems.push(`the four past the fire's 12 heroes was leased (${leased} sessions)`);
    return problems;
  }),

  /* SPREAD (1573-tick-spread.sql): a fire packs tighter only as its calls fill. Six due fours: a call each at the chain's 54
     calls; at 8 calls (half is 4, so 6 heroes a body) four bodies; at 4 calls two bodies of three fours, the heroes dial's own
     packing; every party whole, each session once, every body number one the cron may post. */
  SPREAD: async (db, M) => inTx(db, async () => {
    const problems = [];
    const fx = await outageParties(db, M, 6, 4, OUTAGE_HUNT);
    const all = fx.flatMap((p) => p.sids);
    const t = "date_trunc('second', now() - interval '200 seconds')";
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [all]);
    await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [all]);
    await armCron(db);
    await db.query('savepoint spread');
    for (const [bodies, want] of [[54, '4,4,4,4,4,4'], [8, '4,4,8,8'], [4, '12,12']]) {
      await db.query('update public.hr_tick_config set hunt_body_max = 16, hunt_body_heroes = 12, hunt_body_spread = 4, hunt_bodies_max = $1 where id', [bodies]);
      const f = await fire(db);
      const rode = f.bodies.map((b) => b.hunts.map((h) => h.session_id).filter((s) => all.includes(s)));
      const sizes = rode.map((b) => b.length).sort((a, b) => a - b).join();
      if (sizes !== want) problems.push(`at ${bodies} calls a fire six fours rode bodies of ${sizes || 'none'}, not ${want}`);
      if (new Set(rode.flat()).size !== 24) problems.push(`at ${bodies} calls a fire ${new Set(rode.flat()).size} of 24 sessions rode`);
      if (f.bodies.some((b) => b.hunt_body >= bodies)) problems.push(`at ${bodies} calls a fire a body is numbered past the cap`);
      for (const p of fx) if (rode.filter((b) => p.sids.some((s) => b.includes(s))).length !== 1) problems.push(`at ${bodies} calls a fire a party rode more than one body`);
      await db.query('rollback to savepoint spread');
    }
    return problems;
  }),

  /* SPREAD-CHECK (1573-tick-spread.sql §3): the file's own self-check on a LIVE database: two fours are hunting, due, each under a
     lease its hunt has already moved past (a settle landed since). They must not ride the check's bodies, so a second apply passes
     (2026-12-22, production: "six fours rode bodies of 4,8,12, want 12,12"). */
  'SPREAD-CHECK': async (db, M) => inTx(db, async () => {
    const all = (await outageParties(db, M, 2, 4, OUTAGE_HUNT)).flatMap((p) => p.sids);
    const t = "date_trunc('second', now() - interval '200 seconds')";
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '10 minutes', hunt_from = ${t} - interval '9 minutes', settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [all]);
    await db.query(`insert into public.hunt_tick_lease (session_id, holder, lease_until, settled_to)
      select x, 'live', now() + interval '20 seconds', ${t} - interval '90 seconds' from unnest($1::uuid[]) x
      on conflict (session_id) do update set holder = excluded.holder, lease_until = excluded.lease_until, settled_to = excluded.settled_to`, [all]);
    const src = readFileSync(join(ROOT, 'supabase', 'migrations', '1573-tick-spread.sql'), 'utf8').replace(/\r\n/g, '\n');
    let sql = src.slice(src.indexOf('do $chk$'));
    if (checkPatch) {
      if (sql.split(checkPatch[0]).length !== 2) throw new Error('SPREAD-CHECK: the mutant\'s anchor is not in §3 exactly once');
      sql = sql.replace(checkPatch[0], () => checkPatch[1]);
    }
    try { await db.exec(sql); return []; } catch (e) { return [`1573's §3 refuses on a database with hunters: ${String(e.message).slice(0, 200)}`]; }
  }),

  /* POOLS (1640-tick-save-pools.sql): the host hands every call to a function name to its one live worker, so a fire's saves are dealt over
     copies of the engine. Seven lone hunts, each its own body, at mixed distances behind, beside one town body: the hunt bodies are numbered,
     queued and leased most behind first; with the dial off every body goes to edge_url; at 3 the hunts go to -s1, -s2, -s3 in turn and the
     town's stays; and a body of several parties is numbered by the furthest behind of them. */
  POOLS: async (db, M) => inTx(db, async () => {
    const problems = [];
    const behind = [300, 900, 200, 700, 500, 1100, 400];
    const sids = await aged(db, M, behind.map((s) => s * 1000));
    await armCron(db);
    await db.query('update public.hr_tick_config set hunt_body_spread = 1, hunt_body_heroes = 12, hunt_bodies_max = 54 where id');
    await db.query('create or replace function public.hr_tick_owed(p_channels text[], p_flush_seconds integer) returns table(gather boolean, hunts boolean) language sql as $f$ select true, true $f$');
    await db.query(`create or replace function public.hr_tick_roster(p_kinds text[], p_shard integer default 0, p_limit integer default 200, p_holder text default null, p_lease_ms integer default 30000,
        p_after_accrued timestamptz default null, p_after_user uuid default null, p_after_slot integer default null)
      returns table(user_id uuid, slot integer, shard integer, active_kind text, active_id text, active_since timestamptz, accrued_to timestamptz, shadow_accrued_to timestamptz, version bigint, seed bigint, state jsonb)
      language sql as $f$ select '${UID0}'::uuid, 0, 0, 'woodcutting', 'x', now(), now(), now(), 1::bigint, 1::bigint, null::jsonb $f$`);
    const [base] = await q(db, 'select edge_url as u from public.hr_tick_config where id');
    const order = sids.map((s, i) => [behind[i], s]).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
    await db.query('savepoint pools');
    for (const pools of [0, 3]) {
      await db.query('update public.hr_tick_config set save_pools = $1 where id', [pools]);
      await fire(db);
      const sent = (await q(db, `select url, convert_from(body, 'UTF8') as b from net.http_request_queue order by id`)).map((r) => ({ url: r.url, b: JSON.parse(r.b) }));
      const town = sent.filter((s) => (s.b.roster || []).length), hunts = sent.filter((s) => (s.b.hunts || []).length);
      if (town.length !== 1 || hunts.length !== 7) problems.push(`CONTROL at ${pools} pools: ${town.length} town and ${hunts.length} hunt bodies, not 1 and 7`);
      if (town.some((s) => s.url !== base.u)) problems.push(`at ${pools} pools the town's body went to ${town[0].url}`);
      const got = hunts.flatMap((s) => s.b.hunts.map((h) => h.session_id));
      if (got.join() !== order.join()) problems.push(`at ${pools} pools the hunts were not sent most behind first (${got.map((s) => behind[sids.indexOf(s)]).join()} s behind)`);
      hunts.forEach((s, i) => { const want = base.u + (pools ? '-s' + (i % pools + 1) : ''); if (s.url !== want || s.b.hunt_body !== i) problems.push(`at ${pools} pools hunt body ${i} (numbered ${s.b.hunt_body}) went to ${s.url}, not ${want}`); });
      const held = await q(db, 'select session_id, holder from public.hunt_tick_lease where session_id = any ($1::uuid[])', [sids]);
      for (const s of hunts) for (const h of s.b.hunts) if ((held.find((l) => l.session_id === h.session_id) || {}).holder !== s.b.holder) problems.push(`at ${pools} pools a hunt is leased to another body's holder`);
      await db.query('rollback to savepoint pools');
    }
    /* three hunts a body: a body's number is its furthest-behind hunt's place */
    await db.query('update public.hr_tick_config set hunt_body_spread = 3 where id');
    const lead = (await fire(db)).bodies.map((b) => Math.max(...b.hunts.map((h) => behind[sids.indexOf(h.session_id)])));
    if (lead.length !== 3 || lead.join() !== [...lead].sort((x, y) => y - x).join()) problems.push(`bodies of three were sent with their furthest behind at ${lead.join()} s`);
    /* seven due and eight calls a fire: a fire keeps to half of them (two hunts a call), and spreads to a call each once there are seven copies */
    for (const [pools, want] of [[0, 4], [6, 4], [7, 7]]) {
      await db.query('rollback to savepoint pools');
      await db.query('update public.hr_tick_config set hunt_body_spread = 1, hunt_bodies_max = 8, save_pools = $1 where id', [pools]);
      const n = (await fire(db)).bodies.length;
      if (n !== want) problems.push(`at 8 calls a fire and ${pools} copies seven hunts rode ${n} calls, not ${want}`);
    }
    return problems;
  }),

  /* ROUNDS (1700-tick-rounds.sql): the host gives a function name one worker at a time and a worker's CPU covers 2 to 4 saves, so the tick can start
     a round of saves every few seconds. Off (as it lands) every run is the whole tick. The switch moves the three dials and the cron job together, or
     nothing. On, the run after a whole one is a round: due hunts are leased, sent and logged, and it counts nobody online, asks no town roster, leaves
     the town's cursor and logs nothing when nothing is due. Past the cadence, or after a whole run that did not finish, the next run is whole. */
  ROUNDS: async (db, M) => inTx(db, async () => {
    const problems = [];
    const sids = await aged(db, M, [400000, 300000, 200000]);
    await armCron(db);
    await db.exec(`create or replace function cron.alter_job(job_id bigint, schedule text default null) returns void language sql as $f$ update cron.job j set schedule = $2 where j.jobid = $1 $f$;
      create temp table asked (what text) on commit drop; grant all on asked to public;
      create or replace function public.hr_players_online_refresh() returns void language sql as $f$ insert into asked values ('online') $f$;
      create or replace function public.hr_tick_owed(p_channels text[], p_flush_seconds integer) returns table(gather boolean, hunts boolean) language sql as $f$ select true, true $f$;
      create or replace function public.hr_tick_roster(p_kinds text[], p_shard integer default 0, p_limit integer default 200, p_holder text default null, p_lease_ms integer default 30000,
          p_after_accrued timestamptz default null, p_after_user uuid default null, p_after_slot integer default null)
        returns table(user_id uuid, slot integer, shard integer, active_kind text, active_id text, active_since timestamptz, accrued_to timestamptz, shadow_accrued_to timestamptz, version bigint, seed bigint, state jsonb)
        language plpgsql as $f$ begin insert into asked values ('town'); return; end $f$;`);
    const dials = async () => (await q(db, `select save_pools as n, save_every_s as s, hunt_bodies_max as b, (select string_agg(jobname || '=' || schedule, ' ' order by jobname desc) from cron.job where jobname in ('hr-tick-run', 'hr-leave-then')) as cron from public.hr_tick_config where id`))
      .map((d) => `${d.n} copies, ${d.s} s, ${d.b} calls, ${d.cron}`)[0];
    const rounds = (n, sec) => one(db, 'select public.hr_tick_rounds($1::int, $2::int)', [n, sec]);
    const free = () => db.query('delete from public.hunt_tick_lease');
    /* one run `after` seconds past the last one: what it asked, sent and logged (the log's clock is the transaction's, so it is set by hand) */
    const run = async (after, queued = 0) => {
      await db.query('delete from asked');
      await db.query(`update public.hr_tick_cron_log set at = at - make_interval(secs => $1)`, [after]);
      const was = Number(await one(db, 'select coalesce(max(id), 0) from public.hr_tick_cron_log'));
      const f = await fire(db, queued);
      const logged = await q(db, 'select id, outcome, detail from public.hr_tick_cron_log where id > $1 order by id', [was]);
      await db.query('update public.hr_tick_cron_log set at = clock_timestamp() where id > $1', [was]);
      const asked = (await q(db, 'select what from asked order by what')).map((r) => r.what).join('+');
      return `${asked || 'nothing'} asked, ${f.bodies.flatMap((b) => b.hunts).length} hunts sent, logged ${logged.map((l) => l.outcome + (l.detail && l.detail.full ? ' full' : '') + (l.detail && l.detail.round ? ' round' : '') + (l.detail && l.detail.busy ? ' busy' : '')).join() || 'nothing'}`;
    };
    const say = (what, got, want) => { if (got !== want) problems.push(`${what}: ${got}; expected ${want}`); };

    say('as it lands', await dials(), '0 copies, 0 s, 54 calls, hr-tick-run=10 seconds hr-leave-then=10 seconds');
    say('off, a run', await run(0), 'online+town asked, 3 hunts sent, logged posted');
    await free();
    say('off, a run 2 s later', await run(2), 'online+town asked, 3 hunts sent, logged posted');

    await rounds(4, 2);
    say('the switch at 4 copies and 2 s', await dials(), '4 copies, 2 s, 8 calls, hr-tick-run=2 seconds hr-leave-then=10 seconds');
    await free();
    say('on, the first run', await run(2), 'online+town asked, 3 hunts sent, logged posted full');
    say('on, a round with nothing due', await run(2), 'nothing asked, 0 hunts sent, logged nothing');
    await free();
    await db.query(`insert into public.hr_tick_shard_cursor (shard, cursor_at, updated_at) values (0, now(), now()) on conflict (shard) do update set cursor_at = excluded.cursor_at`);
    say('on, a round with three due', await run(2), 'nothing asked, 3 hunts sent, logged posted round');
    if (!(await one(db, 'select cursor_at is not null from public.hr_tick_shard_cursor where shard = 0'))) problems.push('a round cleared the town\'s cursor');
    /* the copy the first call rides is drawn each round, so the same hunt never keeps meeting the same copy; a round still spreads over all of them */
    await db.query('update public.hr_tick_config set hunt_body_spread = 1 where id');
    const copies = new Set();
    for (let i = 0; i < 12; i++) {
      await free(); await run(0);
      const sent = (await db.query("select substring(url from 'hr-accrue-s([0-9]+)$')::int as k from net.http_request_queue order by id")).rows.map((r) => Number(r.k));
      copies.add(sent[0]);
      if (sent.length !== 3 || new Set(sent).size !== 3 || sent.some((k) => !(k >= 1 && k <= 4))) { problems.push(`a round of ${sent.length} calls went to copies ${sent.join()}`); break; }
    }
    if (copies.size < 2) problems.push('12 rounds all sent the hunt furthest behind to the same one of 4 copies');
    /* pg_net waits for a batch's slowest call: one round out and one waiting is all a fire adds to (8 calls a round here) */
    await free();
    say('on, a round while pg_net holds 9 calls', await run(1, 9), 'nothing asked, 0 hunts sent, logged nothing');
    say('on, a round while it holds 8', await run(0, 8), 'nothing asked, 3 hunts sent, logged posted round');
    await free();
    await db.query('update public.hr_tick_cron_log set detail = null');
    say('on, a whole run while it holds 9', await run(1, 9), 'online+town asked, 0 hunts sent, logged empty full busy');
    await db.query('update public.hr_tick_cron_log set detail = null');
    say('on, the whole run after', await run(1), 'online+town asked, 3 hunts sent, logged posted full');
    say('on, 10 s after the whole run', await run(10), 'online+town asked, 0 hunts sent, logged empty full');
    say('on, the round after that', await run(2), 'nothing asked, 0 hunts sent, logged nothing');
    await db.query('update public.hr_tick_cron_log set detail = null');
    say('on, after a whole run that did not finish', await run(2), 'online+town asked, 0 hunts sent, logged empty full');

    await rounds(3, 0);
    say('copies without rounds', await dials(), '3 copies, 0 s, 54 calls, hr-tick-run=10 seconds hr-leave-then=10 seconds');
    await rounds(0, 0);
    say('off again', await dials(), '0 copies, 0 s, 54 calls, hr-tick-run=10 seconds hr-leave-then=10 seconds');
    say('off again, a run 2 s later', await run(2), 'online+town asked, 0 hunts sent, logged empty');
    for (const [n, sec] of [[0, 2], [33, 2], [2, 1], [2, 6]]) {
      await db.query('savepoint refused');
      let took = true; try { await rounds(n, sec); } catch { took = false; }
      await db.query('rollback to savepoint refused');
      if (took) problems.push(`the switch took ${n} copies every ${sec} s`);
    }
    await db.query('savepoint nojob'); await db.query(`delete from cron.job where jobname = 'hr-tick-run'`);
    let took = true; try { await rounds(2, 2); } catch { took = false; }
    await db.query('rollback to savepoint nojob');
    if (took) problems.push('the switch moved the dials with no tick job to move');
    if (sids.length !== 3) problems.push('fixture: three hunts');
    return problems;
  }),

  /* BRAKE (3970-hunt-send-brake.sql): six due solo hunts whose saves never land. A clock that moved is a save that landed. While most are late the tick
     sends one party a call: nothing over what is out, then one, then twice what landed since; the party tried longest ago first, so one that always
     fails never holds the rest. Landed again, or switched off, it sends as before. A deferred hunt is no miss. */
  BRAKE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const sids = await hunters(db, M, 6);
    await armCron(db);
    await db.query('update public.hr_tick_config set hunt_bodies_max = 16, hunt_body_spread = 64, hunt_body_max = 3 where id');
    const say = (what, got, want) => { if (String(got) !== String(want)) problems.push(`BRAKE: ${what}: ${got}; expected ${want}`); };
    const pass = (sec) => db.query('update public.hunt_tick_lease set lease_until = lease_until - make_interval(secs => $1)', [sec]);
    const land = (ids) => db.query(`update public.hunt_sessions set settled_to = settled_to + interval '1 second' where id = any ($1::uuid[])`, [ids]);
    const calls = async () => (await fire(db)).bodies.map((b) => b.hunts.map((h) => h.session_id));
    const said = () => one(db, `select coalesce((detail->>'brake')::boolean, false) from public.hr_tick_cron_log order by id desc limit 1`);

    say('healthy, the calls and hunts of a fire', JSON.stringify((await calls()).map((c) => c.length)), '[3,3]');
    await pass(31);
    const first = (await calls());
    say('all six late, the calls', JSON.stringify(first.map((c) => c.length)), '[1]');
    say('all six late, the log says so', await said(), true);
    say('while the one is out', (await calls()).length, 0);
    await pass(31);
    const second = await calls();
    say('the one missed too, the calls', second.length, 1);
    if (second[0] && first[0] && second[0][0] === first[0][0]) problems.push('BRAKE: the party that just missed is tried again before the five that wait');
    say('its misses in a row', await one(db, 'select max(misses) from public.hunt_tick_lease'), 1);
    await land(second[0] || []); await pass(3);
    const third = await calls();
    say('one landed, the calls', third.length, 2);
    await land([third[0][0]]); await pass(3);
    say('a second landed and one is out, the calls', (await calls()).length, 3);
    await land(sids); await pass(3);
    say('all landed, the calls and hunts', JSON.stringify((await calls()).map((c) => c.length)), '[3,3]');
    say('all landed, the log', await said(), false);

    await pass(31);
    await db.query('update public.hr_tick_config set brake_late_s = 0 where id');
    say('late but switched off, the hunts', (await calls()).flat().length, 6);
    await db.query('update public.hr_tick_config set brake_late_s = 20 where id');
    say('given back, the leases freed', Number(await one(db, 'select public.hr_hunt_lease_free(0, $1::uuid[])', [sids])) + Number(await one(db, 'select public.hr_hunt_lease_free(1, $1::uuid[])', [sids])), 6);
    await pass(31);
    say('given back is no miss, the hunts', (await calls()).flat().length, 6);
    await land(sids.slice(1)); await pass(21);
    say('one of six late', await one(db, 'select hr_ops.hr_tick_hunt_room(16, 30000)'), null);
    /* the room alone, over leases written by hand: [call, seconds since it was sent, landed, misses] a hunt */
    const room = async (rows) => {
      await db.query('delete from public.hunt_tick_lease');
      for (const [i, [call, ago, landed, misses]] of rows.entries()) await db.query(`insert into public.hunt_tick_lease (session_id, holder, lease_until, settled_to, misses)
        select h.id, 't:h' || $2::int, now() + make_interval(secs => 30 - $3::int), h.settled_to - make_interval(secs => $4::int), $5::int from public.hunt_sessions h where h.id = $1::uuid`, [sids[i], call, ago, landed ? 1 : 0, misses || 0]);
      return one(db, 'select hr_ops.hr_tick_hunt_room(16, 30000)');
    };
    say('one lost call of four hunts brakes nothing', await room([[0, 25, false], [0, 25, false], [0, 25, false], [0, 25, false]]), null);
    say('two lost calls', await room([[0, 25, false], [1, 25, false]]), 0);
    say('two lost calls whose leases are over', await room([[0, 35, false], [1, 35, false]]), 1);
    say('two sent again after a miss are late at once', await room([[0, 3, false, 1], [1, 3, false, 1], [2, 35, true]]), 0);
    say('a landing older than the last miss is no room', await room([[0, 31, false], [1, 32, false], [2, 38, true]]), 1);
    say('a landing after it is', await room([[0, 32, false], [1, 32, false], [2, 31, true]]), 2);
    say('landings over 40 s old say nothing', await room([[0, 35, false], [1, 35, false], [2, 45, true], [3, 45, true], [4, 45, true]]), 1);
    /* four hunts, two of them never land: the two that do are taken first however long ago they were tried */
    await room([[0, 35, false, 3], [1, 40, false, 3], [2, 33, true, 1], [3, 32, false]]);
    await db.query('delete from public.hunt_tick_lease where session_id = any ($1::uuid[])', [sids.slice(4)]);
    await db.query('update public.hunt_sessions set settled_to = now() where id = any ($1::uuid[])', [sids.slice(4)]);
    const order = (await calls()).flat();
    if (!order.length || order.some((id) => id === sids[0] || id === sids[1])) problems.push(`BRAKE: a hunt that keeps missing goes before one that does not (sent ${order.map((id) => sids.indexOf(id))})`);
    return problems;
  }),

  /* IDLE (2027-04-08-idle-clock.sql, lane/r-commit-cost): the clock asks first whether anything is owed. With nothing open
     a fire answers `empty` and writes its log row and nothing else (the shard cursor and the retired config cursor are not
     rewritten); a session 60 s behind is not leased and nothing is posted; one owed a flush (91 s behind) is leased to its
     body's holder and posted WITHIN ONE FIRE; and a cursor left mid-pass is still cleared on an idle fire. */
  IDLE: async (db, M) => inTx(db, async () => {
    const problems = [];
    await armCron(db);
    const open = Number(await one(db, 'select count(*)::int from public.hunt_sessions where ended_at is null'));
    if (open) problems.push(`fixture: ${open} open session(s) before the idle fire`);
    await db.query(`insert into public.hr_tick_shard_cursor (shard, cursor_at, cursor_user, cursor_slot, updated_at)
                      values (0, null, null, null, now()) on conflict (shard) do update set cursor_at = null, cursor_user = null, cursor_slot = null`);
    const rows = async () => JSON.stringify(await q(db, `select (select ctid::text from public.hr_tick_config where id) as cfg,
        (select coalesce(jsonb_agg(ctid::text order by shard), '[]') from public.hr_tick_shard_cursor) as cur,
        (select count(*)::int from public.hunt_tick_lease) as leases`));
    const logs = async () => Number(await one(db, 'select count(*)::int from public.hr_tick_cron_log'));
    const w0 = await rows(), l0 = await logs();
    const f0 = await fire(db);
    if (!f0.out || f0.out.outcome !== 'empty' || f0.bodies.length) problems.push(`with nothing owed the fire answered ${JSON.stringify(f0.out)} and queued ${f0.bodies.length} hunt bodies`);
    if (await rows() !== w0) problems.push(`an idle fire rewrote the config row, a shard cursor or a lease: ${w0} -> ${await rows()}`);
    if (await logs() !== l0 + 1) problems.push(`an idle fire logged ${(await logs()) - l0} rows, not its one`);
    /* a cursor left mid-pass (a full roster last fire) is cleared by an idle fire, as an empty roster cleared it */
    await db.query(`update public.hr_tick_shard_cursor set cursor_at = now() - interval '1 hour', cursor_user = $1, cursor_slot = 0 where shard = 0`, [UID0]);
    await fire(db);
    if (Number(await one(db, 'select count(*)::int from public.hr_tick_shard_cursor where cursor_at is not null or cursor_user is not null')) !== 0) {
      problems.push('an idle fire left a mid-pass shard cursor set');
    }
    const [sid] = await hunters(db, M, 1);
    await db.query(`update public.hunt_sessions set settled_to = now() - interval '60 seconds' where id = $1`, [sid]);
    const f1 = await fire(db);
    if (f1.bodies.length || Number(await one(db, 'select count(*)::int from public.hunt_tick_lease where session_id = $1', [sid]))) {
      problems.push(`a session 60 s behind was posted (${f1.bodies.length} bodies) or leased`);
    }
    await db.query(`update public.hunt_sessions set settled_to = now() - interval '91 seconds' where id = $1`, [sid]);
    const f2 = await fire(db);
    const body = f2.bodies.find((b) => b.hunts.some((h) => h.session_id === sid));
    const lease = await q(db, 'select holder from public.hunt_tick_lease where session_id = $1 and lease_until > now()', [sid]);
    if (!body || f2.out.outcome !== 'posted' || lease.length !== 1 || lease[0].holder !== body.holder) {
      problems.push(`a session owed 91 s was not leased and posted within one fire: ${JSON.stringify({ out: f2.out && f2.out.outcome, bodies: f2.bodies.length, lease })}`);
    }
    return problems;
  }),

  BUDGET: async (db, M) => inTx(db, async () => {
    const problems = [];
    const sids = await hunters(db, M, 3);
    await db.query('update public.hr_tick_config set enabled = true where id');
    const exec = makeExec(db);
    const sel = await q(db, 'select user_id, slot, id as session_id from public.hunt_sessions where id = any ($1::uuid[])', [sids]);
    const r = (await M.TK.runTick({ exec, grounds: groundsOf(M), huntBudgetMs: 0,
      body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts: sel } })).body;
    if (!r.hunts || r.hunts.deferred !== 3 || r.hunts.settled !== 0) problems.push(`a body past its budget did not defer all 3: ${JSON.stringify(r.hunts)}`);
    if ((await stampedOf(db, sids)).length) problems.push('a deferred hunt wrote a ledger row');
    const r2 = (await M.TK.runTick({ exec, grounds: groundsOf(M),
      body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts: sel } })).body;
    if (!r2.hunts || r2.hunts.settled !== 3 || 'deferred' in r2.hunts) problems.push(`CONTROL: inside the budget the body did not settle all 3: ${JSON.stringify(r2.hunts)}`);
    return problems;
  }),

  WORLD: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid, inst } = await hunter(db, M, STRONG);
    const exec = makeExec(db);
    const look = () => one(db, `select jsonb_build_object('to', i.settled_to, 'swing', i.world_swing, 'world', md5(coalesce(i.world, '')),
        'rows', (select count(*) from public.player_ledger l where l.session_id = $2)) from public.hunt_instances i where i.id = $1`, [inst, sid]);
    const before = JSON.stringify(await look());
    await db.query('savepoint world_bound');
    const r = await M.HS.settleHunt({ exec, user: UID0, slot: 0, mode: 'tick', session: sid,
      grounds: groundsOf(M), worldMaxBytes: 64 });
    if (r.outcome !== 'refused' || r.reason !== 'world_too_large') problems.push(`a 64-byte bound answered ${r.outcome}/${r.reason}, not refused world_too_large`);
    if (JSON.stringify(await look()) !== before) problems.push('a refused oversized world moved the instance or wrote a ledger row');
    await db.query('rollback to savepoint world_bound');
    const ok = await M.HS.settleHunt({ exec, user: UID0, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M) });
    if (ok.outcome !== 'paid') problems.push(`CONTROL: under the real bound the same window answered ${ok.outcome}/${ok.reason}`);
    return problems;
  }),
};

/* ── lane/c-tick-span ─────────────────────────────────────────────────────── */
const SPAN_MIG = '2027-02-04-tick-span.sql';
const msOf = (t) => new Date(t).getTime();
/* n due solo hunters on the fixture ground, `behindMs[i]` behind the database's now (sessions and instances). */
async function aged(db, M, behindMs) {
  const sids = await hunters(db, M, behindMs.length);
  for (let i = 0; i < sids.length; i++) {
    const t = `date_trunc('second', now() - make_interval(secs => ${behindMs[i] / 1000}))`;
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [sids[i]]);
    await db.query(`update public.hunt_instances i set settled_to = ${t}, next_swing_at = ${t} from public.hunt_sessions h
                      where h.instance_id = i.id and h.id = $1`, [sids[i]]);
  }
  return sids;
}
const clockOf = async (db, sids) => Object.fromEntries((await q(db, 'select id, settled_to from public.hunt_sessions where id = any ($1::uuid[])', [sids]))
  .map((r) => [r.id, msOf(r.settled_to)]));
/* A fake engine timer: every run measures `per` ms (proposeHuntSettle reads it twice a run). */
const fakeClock = (per) => { let t = 0; return () => (t += per); };
/* THE CPU CLOCK (OUTAGE): what the edge's limit counts is CPU, and accrueHunt is synchronous, so this process's CPU
   across one run is that run's CPU. A wall clock would also count the moments the OS gave the CPU to another
   process (a loaded box measured a 2-min slice at 4 s of wall); the edge's own timer is performance.now, which only
   over-counts (a safe fuse). */
const cpuClock = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; };
/* The arms run the edge on one body of up to 4 instances of up to 16 heroes: a FULL body is four four-hero parties, heavier than
   the chain's own (12 heroes, three fours since 1077-tick-dials.sql), so OUTAGE's CPU bound is measured on the stress shape. */
async function armSpan(db) {
  await armCron(db);
  await db.query('update public.hr_tick_config set hunt_body_max = 4, hunt_body_heroes = 16, hunt_bodies_max = 32, hunt_body_spread = 64 where id');
}

/* THE OUTAGE FIXTURE: `n` parties of `size` on a REAL ground (the chain's catalogue, no fixture row), every
   hero Level 20 with 300 shrimp packed and a full purse (tools/settle-cost.mjs's kit, the heaviest common load). */
const OUTAGE_KIT = { level: 20, inv: { cooked_shrimp: 400 }, bag: [{ item: 'cooked_shrimp', qty: 300 }], gold: 200000 };
const PARTY_WORDS = ['Alder', 'Birch', 'Cedar', 'Dogwood', 'Elm', 'Fir'];
async function outageParties(db, M, n, size, hunt) {
  const asUser = (uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  const out = [];
  for (let k = 0; k < n; k++) {
    const uids = Array.from({ length: size }, (_, i) => uidOf(300 + k * 10 + i));
    for (const uid of uids) await character(db, M, uid, OUTAGE_KIT);
    if (size > 1) {
      for (let i = 1; i < size; i++) {
        await asUser(uids[i]);
        const nm = await one(db, 'select public.hr_character_name_set(0, $1, $2::uuid)', [`${PARTY_WORDS[k]}hero ${'ABCDEF'[i]}`, idem()]);
        if (!nm || nm.ok !== true) throw new Error('name refused: ' + JSON.stringify(nm));
      }
      await asUser(uids[0]);
      const inv = await one(db, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [`${PARTY_WORDS[k]}hero B`, idem()]);
      if (!inv || inv.ok !== true) throw new Error('invite refused: ' + JSON.stringify(inv));
      const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [uids[0]]);
      await db.query('update public.hunt_parties set hunt_id = $2 where id = $1', [party, hunt]);
      /* No party finder (1059-no-party-finder.sql): the rest are invited by account, and each accepts. */
      for (let i = 1; i < size; i++) {
        if (i > 1) {
          await asUser(uids[0]);
          const more = await one(db, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [uids[i], idem()]);
          if (!more || more.ok !== true) throw new Error('invite refused: ' + JSON.stringify(more));
        }
        await asUser(uids[i]);
        const inviteId = await one(db, 'select id from public.hunt_party_invites where to_user = $1::uuid and to_slot = 0 and party_id = $2::uuid', [uids[i], party]);
        const j = await one(db, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inviteId, idem()]);
        if (!j || j.ok !== true) throw new Error('accept refused: ' + JSON.stringify(j));
      }
    }
    const sids = [];
    for (const uid of uids) {
      await asUser(uid);
      const e = await one(db, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, JSON.stringify(OUTAGE_KIT.bag), idem()]);
      if (!e || e.ok !== true) throw new Error('enter refused: ' + JSON.stringify(e));
      sids.push(e.session.id);
    }
    const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [sids[0]]);
    out.push({ uids, sids, inst });
  }
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  return out;
}
const OUTAGE_MS = 30 * 60000;
/* The optimization review's 4-hero engine p95 per simulated second (hunt-settle.js WHY 2 MIN), the rate the span is sized on. */
const P95_ENGINE_MS_PER_SIM_S = 6.2;
const OUTAGE_HUNT = 'millrace_sewer';
/* One path of the outage, from the savepoint the fixture stands at: fires every 10 s of SIMULATED time c_k (the
   database clock is the transaction's, frozen, so every simulated instant sits in its past and the edge settles to
   it through runTick's atMs seam; a lease's 30 s is three fires, lapsed here by hand since the frozen clock never
   reaches it), until every instance owes less than a cadence; then fires at the common end instant E until every
   instance stands there. `viewed`: the leaders of parties 0 and 2 also settle their own hunt (the player's door,
   mode settle + project + live, a fresh budget a request) 3.3 s before each fire. */
async function outagePath(db, M, fx, o) {
  const problems = [];
  const exec = makeExec(db);
  const span = M.HS.HUNT_SETTLE_SPAN_MS;
  const nMax = 2 * Math.ceil(OUTAGE_MS / (span - CADENCE_MS));
  const nowMs = Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
  const c = (k) => nowMs - 100000 - (nMax + 1 - k) * CADENCE_MS;     // c(nMax + 1) = the end instant E, 100 s in the past
  const E = c(nMax + 1);
  const allSids = fx.flatMap((p) => p.sids);
  const insts = fx.map((p) => p.inst);
  const instClock = async () => (await q(db, 'select id, settled_to from public.hunt_instances where id = any ($1::uuid[])', [insts]))
    .map((r) => msOf(r.settled_to));
  if (o.viewed) {
    await db.query(`insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now()), ($2, 0, now())
                      on conflict (user_id, slot) do update set seen_at = excluded.seen_at`, [fx[0].uids[0], fx[2].uids[0]]);
  }
  const leasedAt = new Map();
  const bodies = [];
  const players = [];
  let drained = null;
  const fireAt = async (k, atMs) => {
    for (const [sid, at] of leasedAt) {
      if (k - at >= 3) { await db.query('update public.hunt_tick_lease set lease_until = now() - interval \'1 second\' where session_id = $1', [sid]); leasedAt.delete(sid); }
    }
    if (o.viewed) {
      for (const lead of [fx[0].uids[0], fx[2].uids[0]]) {
        const budget = M.HS.engineBudget(undefined, cpuClock);
        const v = await M.HS.settleHunt({ exec, user: lead, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: atMs - 3333, budget });
        players.push({ k, outcome: v.outcome, reason: v.reason, ms: budget.spentMs, runs: budget.runs });
      }
    }
    const f = await fire(db);
    for (const b of f.bodies) {
      for (const h of b.hunts) leasedAt.set(h.session_id, k);
      const r = (await M.TK.runTick({ exec, atMs, body: b, engineClock: cpuClock })).body.hunts || {};
      bodies.push({ k, n: b.hunts.length, ...r });
    }
  };
  for (let k = 1; k <= nMax; k++) {
    await fireAt(k, c(k));
    const owed = (await instClock()).map((t) => c(k) - t);
    if (owed.every((x) => x < CADENCE_MS)) { drained = k; break; }
  }
  if (drained === null) problems.push(`${o.label}: the 30-min backlog of a full body did not drain in ${nMax} fires (still owed: ${(await instClock()).map((t) => Math.round((c(nMax) - t) / 1000) + ' s').join(', ')})`);
  for (let k = 0; k < 4 && (await instClock()).some((t) => E - t >= 2000); k++) await fireAt(1000 + k, E);
  const left = (await instClock()).map((t) => E - t);
  /* a settle ends on a swing boundary: at most one swing (2 s) either side of the instant it was asked for */
  if (left.some((x) => !(Math.abs(x) < 2000))) problems.push(`${o.label}: after the drain the instances stand ${left.join(', ')} ms short of the end instant`);

  /* EVERY BODY UNDER THE EDGE'S CPU: its measured engine time, and its largest run inside the headroom the budget leaves. */
  const B = M.HS.HUNT_ENGINE_BUDGET_MS;
  const worst = bodies.reduce((a, b) => ((b.engine_ms || 0) > (a.engine_ms || 0) ? b : a), {});
  const maxRun = Math.max(0, ...bodies.map((b) => b.engine_max_ms || 0));
  for (const b of bodies) {
    if (!((b.engine_ms || 0) < M.HS.EDGE_CPU_MS)) { problems.push(`${o.label}: fire ${b.k}'s body ran ${b.engine_ms} ms of engine, over the edge's ${M.HS.EDGE_CPU_MS} ms CPU`); break; }
  }
  if (!(maxRun + B < M.HS.EDGE_CPU_MS)) problems.push(`${o.label}: a body's largest engine run took ${maxRun} ms; beside the ${B} ms budget it can pass the edge's ${M.HS.EDGE_CPU_MS} ms`);
  if (!bodies.some((b) => (b.settled || 0) >= 4)) problems.push(`CONTROL ${o.label}: no fire settled the whole body (${JSON.stringify(bodies.slice(0, 2))})`);
  for (const pl of players) {
    if (!(pl.ms < M.HS.EDGE_CPU_MS)) { problems.push(`${o.label}: a player's own settle ran ${Math.round(pl.ms)} ms of engine (${pl.runs} runs), over ${M.HS.EDGE_CPU_MS} ms`); break; }
  }
  if (o.viewed && !players.some((pl) => pl.outcome === 'paid')) problems.push(`CONTROL ${o.label}: no player settle landed (${JSON.stringify(players.slice(0, 3))})`);

  /* NO LOST OR DOUBLED TIME; TALLY = LEDGER. */
  let maxWindowMs = 0;
  for (const sid of allSids) {
    const [r] = await q(db, `select floor(extract(epoch from h.settled_to) * 1000)::bigint as to_ms,
        (select coalesce(sum((l.meta->>'ms')::bigint), 0) from public.player_ledger l where l.session_id = h.id and l.kind = 'combat' and l.intent = 'accrue') as ms,
        (select coalesce(max((l.meta->>'ms')::bigint), 0) from public.player_ledger l where l.session_id = h.id and l.kind = 'combat' and l.intent = 'accrue') as max_ms,
        (select coalesce(sum(case when jsonb_typeof(l.meta->'kills') = 'number' then (l.meta->>'kills')::int else 0 end), 0) from public.player_ledger l where l.session_id = h.id) as lkills,
        (select coalesce(sum(case when l.kind <> 'hunt' then l.gold else 0 end), 0) from public.player_ledger l where l.session_id = h.id) as lcoins,
        t.kills as tkills, t.coins as tcoins
      from public.hunt_sessions h left join public.hunt_session_tally t on t.session_id = h.id where h.id = $1`, [sid]);
    maxWindowMs = Math.max(maxWindowMs, Number(r.max_ms));
    if (Number(r.ms) !== Number(r.to_ms) - o.t0) { problems.push(`${o.label}: session ${sid.slice(-4)} journalled ${r.ms} ms of hunt for a clock that moved ${Number(r.to_ms) - o.t0} ms (time lost or doubled)`); break; }
    if (Number(r.tkills) !== Number(r.lkills) || Number(r.tcoins) !== Number(r.lcoins)) { problems.push(`${o.label}: session ${sid.slice(-4)} tally ${r.tkills}/${r.tcoins} != ledger ${r.lkills}/${r.lcoins}`); break; }
  }
  /* EVERY RUN SIZED FOR THE EDGE, ON ANY BOX (lane/a-v0263-reds2): the CPU checks above read this process's clock, and
     a fast runner ran a pre-fix 15-min 4-hero window in under the ~1.2 s of headroom (run 40789905806: the mutant
     survived). The largest window the drain actually journalled, priced at the 4-hero p95 the span is sized on
     (hunt-settle.js WHY 3 MIN: 6.2 ms of engine per simulated second), must fit beside the budget under the limit:
     3 min = 1116 ms + 800 < 2000; 15 min = 5580 ms. Deterministic: the ledger's window ms, not a timer. */
  if (!(maxWindowMs > 0)) problems.push(`CONTROL ${o.label}: no combat window was journalled`);
  else if (!((maxWindowMs / 1000) * P95_ENGINE_MS_PER_SIM_S + B < M.HS.EDGE_CPU_MS)) {
    problems.push(`${o.label}: a run settled a ${Math.round(maxWindowMs / 1000)} s window; at the 4-hero p95 (${P95_ENGINE_MS_PER_SIM_S} ms/s) that is ${Math.round((maxWindowMs / 1000) * P95_ENGINE_MS_PER_SIM_S)} ms beside the ${B} ms budget, over the edge's ${M.HS.EDGE_CPU_MS} ms`);
  }
  const snaps = [];
  for (const p of fx) for (let i = 0; i < p.sids.length; i++) snaps.push(await snapshot(db, p.sids[i], p.uids[i]));
  return { problems, snaps, E, drained, nMax, fires: bodies.length, worst, maxRun, players: players.length,
    deferred: bodies.reduce((a, b) => a + (b.deferred || 0), 0) };
}
/* The same backlog settled in the PRE-FIX 15-min windows, through hunt-settle.js's pieces (the proposal's window is the
   caller's: readHuntSettle's cap bounds only the plan it offers). */
async function outageReference(db, M, fx, E) {
  const exec = makeExec(db);
  for (const p of fx) {
    for (let k = 0; k < 8; k++) {
      const plan = await M.HS.readHuntSettle({ exec, user: p.uids[0], slot: 0, atMs: E }, 'tick');
      if (plan.answer) break;
      const pr = await M.HS.proposeHuntSettle(plan, Math.min(E, plan.fromMs + 15 * 60000), 0);
      if (!pr.out.accrued) break;
      const res = await M.HS.commitHuntSettle(exec, { ...pr.commit, project: null });
      if (!res || res.ok !== true) throw new Error('reference window refused: ' + JSON.stringify(res).slice(0, 300));
    }
  }
  const snaps = [];
  for (const p of fx) for (let i = 0; i < p.sids.length; i++) snaps.push(await snapshot(db, p.sids[i], p.uids[i]));
  return snaps;
}

const SPAN_ARMS = {
  /* The file re-applies at its own position byte-identically: §0 admits its own body, the column is not doubled. */
  'SPAN-IDEM': async () => {
    const { bootReplay } = await import('./schema-replay.mjs');
    const { db } = await bootReplay({ upTo: SPAN_MIG });
    const look = async () => JSON.stringify(await q(db, `
      select p.oid::regprocedure::text as fn, md5(pg_get_functiondef(p.oid)) as def, p.proacl::text as acl
        from pg_proc p where p.oid = 'public.hr_hunt_roster_sharded(text,integer,integer)'::regprocedure
      union all
      select 'col', c.data_type || ':' || c.is_nullable, count(*) over ()::text from information_schema.columns c
       where c.table_schema = 'public' and c.table_name = 'hunt_tick_lease'
      order by 1, 2`));
    const before = await look();
    try { await db.exec(readFileSync(join(ROOT, 'supabase', 'migrations', SPAN_MIG), 'utf8')); } catch (e) { return [`the second apply raised: ${String(e.message).slice(0, 300)}`]; }
    return (await look()) === before ? [] : ['the second apply moved the roster, its ACL or the lease columns'];
  },

  RECLAIM: async (db, M) => inTx(db, async () => {
    const problems = [];
    const sids = await aged(db, M, [20 * 60000, 20 * 60000 + 1000]);
    await armSpan(db);
    const exec = makeExec(db);
    const leases = () => q(db, 'select l.session_id, l.settled_to = h.settled_to as rec from public.hunt_tick_lease l join public.hunt_sessions h on h.id = l.session_id where l.session_id = any ($1::uuid[])', [sids]);
    const posted = (f) => f.bodies.flatMap((b) => b.hunts.map((h) => h.session_id)).filter((x) => sids.includes(x)).sort();
    const f1 = await fire(db);
    if (posted(f1).length !== 2) return [`CONTROL: the first fire posted ${posted(f1).length} of the 2 due hunts`];
    if ((await leases()).filter((l) => l.rec).length !== 2) problems.push('the leases do not record the clocks they were taken at');
    if (posted(await fire(db)).length) problems.push('CONTROL: a second fire before any settle re-posted a leased hunt');
    const c0 = await clockOf(db, sids);
    for (const b of f1.bodies) await M.TK.runTick({ exec, grounds: groundsOf(M), body: b });
    const c1 = await clockOf(db, sids);
    if (!sids.every((x) => c1[x] - c0[x] >= M.HS.HUNT_SETTLE_SPAN_MS - 2000)) return [...problems, `CONTROL: the body did not settle a slice of each (${JSON.stringify(sids.map((x) => c1[x] - c0[x]))} ms)`];
    /* the settles LANDED: both are re-offered at the very next fire, under leases that record the moved clocks */
    const f3 = await fire(db);
    if (posted(f3).join() !== [...sids].sort().join()) problems.push(`after the body's settles landed the next fire re-posted ${posted(f3).length} of 2 (a landed settle's lease must end)`);
    if ((await leases()).filter((l) => l.rec).length !== 2) problems.push('a re-offered lease does not record the moved clock');
    /* a body that settles nothing (its engine budget spent at once): nothing landed, and (1004-tick-pack-heroes.sql) the body
       gives its deferred selectors' leases back, so the very next fire re-offers them (was: 30 s, three fires) */
    if (posted(await fire(db)).length) problems.push('CONTROL: a fire before the body ran re-posted a leased hunt');
    for (const b of f3.bodies) {
      const r = (await M.TK.runTick({ exec, grounds: groundsOf(M), engineBudgetMs: 0, body: b })).body.hunts || {};
      if (r.settled !== 0 || r.deferred !== b.hunts.length) problems.push(`CONTROL: a spent budget's body answered ${JSON.stringify(r)}`);
      if (r.freed !== b.hunts.length) problems.push(`the body gave back ${r.freed} of its ${b.hunts.length} deferred leases`);
    }
    if (posted(await fire(db)).join() !== [...sids].sort().join()) problems.push('a deferred hunt (its lease given back by its body) was not re-offered at the next fire');
    return problems;
  }),

  FOLD: async (db, M) => inTx(db, async () => {
    const problems = [];
    const [long, short] = await aged(db, M, [185000, 100000]);
    await armSpan(db);
    const exec = makeExec(db);
    const dial = (n) => db.query('update public.hr_tick_config set fold_windows = $1::int, catchup_windows = greatest(catchup_windows, $1::int) where id', [n]);
    const posted = (f) => f.bodies.flatMap((b) => b.hunts.map((h) => h.session_id)).filter((x) => x === long || x === short).sort();
    const c0 = await clockOf(db, [long, short]);
    /* the dial on: the hunt 185 s behind is due and one save takes it to the last few seconds; the one 100 s behind waits */
    await db.query('savepoint fold');
    await dial(2);
    const f = await fire(db);
    if (posted(f).join() !== long) problems.push(`with 3-minute saves on, a fire offered ${JSON.stringify(posted(f))}, not only the hunt 185 s behind`);
    for (const b of f.bodies) await M.TK.runTick({ exec, grounds: groundsOf(M), body: b, swingClock: () => 0 });
    const c1 = await clockOf(db, [long, short]);
    if (!(c1[long] - c0[long] >= 178000 && c1[long] - c0[long] <= 180000)) problems.push(`one save of a hunt 185 s behind covered ${c1[long] - c0[long]} ms, not its whole 3 minutes`);
    if (c1[short] !== c0[short]) problems.push('a hunt 100 s behind was saved before its 3 minutes');
    if (posted(await fire(db)).length) problems.push('the saved hunt was offered again at the next fire: every hunt would take two saves');
    /* turned off with both unsaved: both are due at the next fire, and one save each catches them up */
    await db.query('rollback to savepoint fold');
    await dial(2); await dial(1);
    const g = await fire(db);
    if (posted(g).join() !== [long, short].sort().join()) problems.push(`turned off again, a fire offered ${posted(g).length} of the 2 hunts past 90 s`);
    for (const b of g.bodies) await M.TK.runTick({ exec, grounds: groundsOf(M), body: b, swingClock: () => 0 });
    const c2 = await clockOf(db, [long, short]);
    if (!(c2[long] - c0[long] >= 178000 && c2[short] - c0[short] >= 98000)) problems.push(`turned off again, one save each covered ${c2[long] - c0[long]} and ${c2[short] - c0[short]} ms`);
    return problems;
  }),

  FUSE: async (db, M) => inTx(db, async () => {
    const problems = [];
    /* three due hunts aged AGAINST md5: the instance first in md5 order is the least behind */
    const sids = await hunters(db, M, 3);
    const md5Order = (await q(db, 'select id from public.hunt_sessions where id = any ($1::uuid[]) order by md5(instance_id::text), instance_id', [sids])).map((r) => r.id);
    const t = (m) => `date_trunc('second', now() - make_interval(mins => ${m}))`;
    for (let i = 0; i < 3; i++) {
      await db.query(`update public.hunt_sessions set entered_at = ${t(11 + i)}, hunt_from = ${t(10 + i)}, settled_to = ${t(10 + i)}, next_swing_at = ${t(10 + i)} where id = $1`, [md5Order[i]]);
      await db.query(`update public.hunt_instances i set settled_to = ${t(10 + i)}, next_swing_at = ${t(10 + i)} from public.hunt_sessions h where h.instance_id = i.id and h.id = $1`, [md5Order[i]]);
    }
    const oldestFirst = [md5Order[2], md5Order[1], md5Order[0]];
    await armSpan(db);
    const f = await fire(db);
    const body = f.bodies[0];
    const order = body ? body.hunts.map((h) => h.session_id).filter((x) => sids.includes(x)) : [];
    if (f.bodies.length !== 1 || order.join() !== oldestFirst.join()) problems.push(`the body carries the hunts ${order.map((x) => md5Order.indexOf(x)).join(',')} (md5 rank); want the most behind first: 2,1,0`);
    if (!body) return problems;
    const c0 = await clockOf(db, sids);
    const r = (await M.TK.runTick({ exec: makeExec(db), grounds: groundsOf(M), body, engineBudgetMs: 1000, engineClock: fakeClock(600) })).body.hunts || {};
    if (r.settled !== 2 || r.deferred !== 1 || (r.reasons || {}).cpu_budget !== 1) problems.push(`at 600 ms a run and a 1 s budget the body answered ${JSON.stringify(r)}; want 2 settled, 1 deferred cpu_budget`);
    if (r.engine_ms !== 1200 || r.engine_max_ms !== 600) problems.push(`the summary reports engine_ms ${r.engine_ms} / max ${r.engine_max_ms}, not what its runs measured (1200 / 600)`);
    const c1 = await clockOf(db, sids);
    if (c1[md5Order[0]] !== c0[md5Order[0]]) problems.push('the deferred (least behind) hunt moved');
    if (!(c1[md5Order[2]] > c0[md5Order[2]] && c1[md5Order[1]] > c0[md5Order[1]])) problems.push('the two most behind were not the ones settled');
    if ((await stampedOf(db, [md5Order[0]])).length) problems.push('the deferred hunt wrote a ledger row');
    const r2 = (await M.TK.runTick({ exec: makeExec(db), grounds: groundsOf(M), body: { ...body, hunts: body.hunts.filter((h) => h.session_id === md5Order[0]) } })).body.hunts || {};
    if (r2.settled !== 1) problems.push(`CONTROL: under the shipped budget the deferred hunt answered ${JSON.stringify(r2)}`);
    return problems;
  }),

  /* SEVERAL SAVES IN ONE WORKER (hunt-settle.js THE WHOLE WORKER'S CPU): three parties' calls served at once by one worker, 600 ms of engine each */
  WORKER: async (db, M, root = ROOT) => inTx(db, async () => {
    const problems = [];
    const sids = await hunters(db, M, 3);
    await armSpan(db);
    await db.query('update public.hr_tick_config set hunt_body_max = 1 where id');
    const f = await fire(db);
    if (f.bodies.length !== 3) return [`CONTROL: ${f.bodies.length} bodies for 3 due hunts, want one each`];
    const at = { ms: 0 };
    const worker = () => M.HS.workerMeter(() => at.ms);
    const serve = (b, w, more = {}) => M.TK.runTick({ exec: makeExec(db), grounds: groundsOf(M), body: b, engineClock: fakeClock(600), worker: w, ...more }).then((r) => r.body.hunts || {});
    const sum = (rs) => rs.reduce((a, r) => ({ settled: a.settled + r.settled, deferred: a.deferred + (r.deferred || 0), freed: a.freed + (r.freed || 0),
      room: a.room + ((r.reasons || {}).cpu_worker || 0), ms: a.ms + (r.engine_ms || 0) }), { settled: 0, deferred: 0, freed: 0, room: 0, ms: 0 });
    await db.query('savepoint worker');
    const apart = sum(await Promise.all(f.bodies.map((b) => serve(b, worker()))));
    if (apart.settled !== 3 || apart.ms !== 1800) problems.push(`CONTROL: three calls in three workers answered ${JSON.stringify(apart)}`);
    await db.query('rollback to savepoint worker');
    const c0 = await clockOf(db, sids);
    const w = worker();
    const rs = await Promise.all(f.bodies.map((b) => serve(b, w)));
    const got = sum(rs);
    if (got.settled !== 2 || got.deferred !== 1 || got.room !== 1 || got.ms !== 1200) problems.push(`three calls in one worker answered ${JSON.stringify(got)}; want 2 saved, 1 deferred cpu_worker, 1200 ms`);
    if (got.freed !== 1) problems.push(`the deferred hunt's lease was not given back (${got.freed})`);
    if (!(w.cpuMs <= M.HS.WORKER_SAFE_MS)) problems.push(`the worker was let run to ${w.cpuMs} ms, past ${M.HS.WORKER_SAFE_MS}`);
    const c1 = await clockOf(db, sids);
    const left = sids.filter((s) => c1[s] === c0[s]);
    if (left.length !== 1) problems.push(`${left.length} hunts did not move, want the deferred one alone`);
    /* the next fire takes it at once, in another worker */
    const f2 = await fire(db);
    const again = f2.bodies.filter((b) => b.hunts.some((h) => h.session_id === left[0]));
    if (again.length !== 1) problems.push('the deferred hunt was not offered at the very next fire');
    else {
      const late = f.bodies[rs.findIndex((r) => r.deferred)];
      await db.query('savepoint late');
      at.ms = 1000;
      if ((await serve(late, w)).settled !== 0) problems.push('a full worker ran another save a second later');
      const player = await M.HS.settleHunt({ exec: makeExec(db), user: again[0].hunts[0].user_id, slot: again[0].hunts[0].slot, mode: 'settle', bucket: null, project: true, live: true,
        grounds: groundsOf(M), budget: M.HS.engineBudget(undefined, fakeClock(600), undefined, w) });
      if (player.outcome !== 'paid') problems.push(`a player's own ask in a full worker answered ${player.outcome}/${player.reason}`);
      await db.query('rollback to savepoint late');
      /* the page's 16 s poll waits for a worker with room, and is answered its hero's version alone: nothing runs, nothing is written */
      const poll = (wk) => { const budget = M.HS.engineBudget(undefined, fakeClock(600), undefined, wk);
        return M.HS.settleHunt({ exec: makeExec(db), user: again[0].hunts[0].user_id, slot: again[0].hunts[0].slot, mode: 'settle', bucket: null, project: true, live: true, poll: true, grounds: groundsOf(M), budget })
          .then((v) => ({ v, runs: budget.runs })); };
      const p0 = (await clockOf(db, left))[left[0]];
      const page = await poll(w);
      const b = page.v.body || {};
      const ver = Number((await db.query('select version from public.player_state where user_id = $1 and slot = $2', [again[0].hunts[0].user_id, again[0].hunts[0].slot])).rows[0].version);
      if (page.v.reason !== 'cpu_worker' || page.v.status !== 200 || page.runs !== 0 || b.ok !== true || b.version !== ver) {
        problems.push(`a page's poll in a full worker answered ${page.v.outcome}/${page.v.reason} at version ${b.version} (the hero's is ${ver}) after ${page.runs} runs`);
      }
      if (b.state || b.hunt) problems.push('a page\'s poll in a full worker was sent the whole character, which the page drops');
      if ((await clockOf(db, left))[left[0]] !== p0) problems.push('a page\'s poll in a full worker moved its hunt');
      if ((await poll(worker())).v.outcome !== 'paid') problems.push('CONTROL: the same poll in a fresh worker did not save');
      await db.query('rollback to savepoint late');
      at.ms = M.HS.WORKER_RELEASE_MS;
      if ((await serve(again[0], w)).settled !== 1) problems.push(`a worker still handed work ${M.HS.WORKER_RELEASE_MS} ms after it was full refuses it`);
      await db.query('rollback to savepoint late');
      /* a call that was already running releases nothing, however long it runs */
      const busy = worker(); at.ms = 0; const running = M.HS.engineBudget(undefined, fakeClock(600), undefined, busy);
      busy.cpuMs = M.HS.WORKER_SAFE_MS;
      if (!M.HS.workerFull(running)) problems.push('CONTROL: a worker at its line is not full');
      at.ms = 10 * M.HS.WORKER_RELEASE_MS;
      if (!M.HS.workerFull(running) || busy.cpuMs !== M.HS.WORKER_SAFE_MS) problems.push('a call already running let a full worker run on');
      /* the cut: 420 ms of room, a clock that reads 30 ms more at each swing */
      const tight = worker(); tight.cpuMs = M.HS.WORKER_SAFE_MS - M.HS.WORKER_RUN_MS - 420;
      let t = 0; let swings = 0;
      const from = (await clockOf(db, left))[left[0]];
      const cut = await serve(again[0], tight, { swingClock: () => { swings += 1; return (t += 30); } });
      const moved = (await clockOf(db, left))[left[0]] - from;
      if (cut.settled !== 1 || !(moved > 0) || swings > 420 / 30 + 2) problems.push(`with 420 ms of room a run read its clock ${swings} times and saved ${moved} ms (${JSON.stringify(cut)})`);
    }
    await db.query('rollback to savepoint worker');
    /* A RELEASED WORKER IS NOT FRESH: the host hands a worker work until about 1 s of CPU, so one really at 950 ms gets three more calls and stays
       under the edge's 2 s (the v0.3.38 safety review: 11 saves stopped at 2,166 ms) */
    const back = worker(); back.cpuMs = M.HS.WORKER_SAFE_MS; back.fullAt = 0; at.ms = M.HS.WORKER_RELEASE_MS;
    const more = sum(await Promise.all(f.bodies.map((b) => serve(b, back))));
    const real = 950 + more.ms + 80 * more.settled;
    if (!(more.settled >= 1) || !(real < M.HS.WORKER_SAFE_MS)) problems.push(`a released worker really at 950 ms was let run to ${real} ms (${JSON.stringify(more)})`);
    /* SEVERAL PARTIES ALREADY BEHIND, one worker (live 20:40:22 and again 20:40:52 UTC): each 10 min owed, a clock that reads 20 ms more
       at each swing, so a whole catch-up slice wants 1.2 s and three of them 3.6 s. No fire passes the worker's room by more than the swing
       each run was on and its closing read, every fire moves somebody, and the three drain. */
    await db.query('rollback to savepoint worker');
    const t10 = "date_trunc('second', now() - interval '10 minutes')";
    await db.query(`update public.hunt_sessions set entered_at = ${t10} - interval '1 minute', hunt_from = ${t10}, settled_to = ${t10}, next_swing_at = ${t10} where id = any ($1::uuid[])`, [sids]);
    await db.query(`update public.hunt_instances i set settled_to = ${t10}, next_swing_at = ${t10} from public.hunt_sessions h where h.instance_id = i.id and h.id = any ($1::uuid[])`, [sids]);
    await db.query('delete from public.hunt_tick_lease');
    const nowMs = Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
    const owed = async () => Object.values(await clockOf(db, sids)).map((c) => nowMs - Number(c));
    let fires = 0; let shared = 0;
    for (; fires < 30 && Math.max(...await owed()) >= 100000; fires++) {
      const fb = await fire(db);
      const one3 = worker(); let c = 0; const read = () => (c += 20);
      const was = await owed();
      const r = sum(await Promise.all(fb.bodies.map((b) => serve(b, one3, { engineClock: read, swingClock: read }))));
      if (fb.bodies.length === 3 && r.deferred) shared += 1;
      if (one3.cpuMs > M.HS.WORKER_SAFE_MS + 60) { problems.push(`fire ${fires}: three parties behind ran one worker to ${one3.cpuMs} ms`); break; }
      if (!(await owed()).some((x, i) => x < was[i])) { problems.push(`fire ${fires}: nobody behind moved (${JSON.stringify(r)})`); break; }
      await db.query('delete from public.hunt_tick_lease');
    }
    if (!shared) problems.push('CONTROL: no fire had three parties behind share a worker and defer one');
    if (Math.max(...await owed()) >= 100000) problems.push(`three parties 10 min behind had not caught up in ${fires} fires`);
    if (process.env.HR_SPAN_REPORT) console.log(`WORKER: three parties 10 min behind in one worker caught up in ${fires} fires, ${shared} of them deferring`);
    /* the wiring: index.ts keeps one meter, and a budget made without one counts on it */
    const src = readFileSync(join(root, FN, 'index.ts'), 'utf8').replace(/\r\n/g, '\n');
    if (!/^countWorkerCpu\(\);$/m.test(src) || src.search(/^countWorkerCpu\(\);$/m) > src.search(/^Deno\.serve\(/m)) problems.push('index.ts does not start the worker meter before it serves');
    if (M.HS.engineBudget().worker !== null) problems.push('CONTROL: a bench that asked for no meter has one');
    return problems;
  }),

  LADDER: async (db, M) => inTx(db, async () => {
    const problems = [];
    const { sid } = await hunter(db, M, STRONG);
    const exec = makeExec(db);
    /* THE DEGRADE LADDER: a 64-byte world bound refuses every window, so each step halves it (1 + 3 runs) */
    await db.query('savepoint ladder');
    const spent = M.HS.engineBudget(1000, fakeClock(600));
    const a = await M.HS.settleHunt({ exec, user: UID0, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M), worldMaxBytes: 64, budget: spent });
    if (a.outcome !== 'refused' || a.reason !== 'world_too_large' || spent.runs !== 2) problems.push(`a ladder on a 600 ms-a-run clock and a 1 s budget answered ${a.outcome}/${a.reason} after ${spent.runs} engine run(s); want refused world_too_large after 2`);
    await db.query('rollback to savepoint ladder');
    const wide = M.HS.engineBudget(1e9, fakeClock(600));
    const b = await M.HS.settleHunt({ exec, user: UID0, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M), worldMaxBytes: 64, budget: wide });
    if (b.outcome !== 'refused' || wide.runs !== 1 + M.HS.HUNT_MAX_DEGRADE) problems.push(`CONTROL: an unspent budget's ladder answered ${b.outcome} after ${wide.runs} runs (want ${1 + M.HS.HUNT_MAX_DEGRADE})`);
    await db.query('rollback to savepoint ladder');
    /* THE RETRY: another settler moves the instance between this settle's read and its commit (session_moved) */
    const racing = () => {
      let raced = false;
      return async (sql, prm) => {
        if (!raced && String(sql).includes('hr_hunt_apply_instance(')) {
          raced = true;
          const plan = await M.HS.readHuntSettle({ exec, user: UID0, slot: 0, grounds: groundsOf(M) }, 'tick');
          /* attempt 1: another key (the same derived key would answer the stale commit `replayed`, not session_moved) */
          const pr = await M.HS.proposeHuntSettle(plan, plan.fromMs + 30000, 1);
          await M.HS.commitHuntSettle(exec, { ...pr.commit, project: null });
        }
        return exec(sql, prm);
      };
    };
    const one1 = M.HS.engineBudget(1000, fakeClock(1200));
    const c = await M.HS.settleHunt({ exec: racing(), user: UID0, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M), budget: one1 });
    if (c.outcome !== 'refused' || c.reason !== 'session_moved' || one1.runs !== 1) problems.push(`a raced settle past its budget answered ${c.outcome}/${c.reason} after ${one1.runs} run(s); want refused session_moved, no retry`);
    await db.query('rollback to savepoint ladder');
    const two = M.HS.engineBudget(1e9, fakeClock(1200));
    const d = await M.HS.settleHunt({ exec: racing(), user: UID0, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M), budget: two });
    if (d.outcome !== 'paid' || two.runs !== 2) problems.push(`CONTROL: a raced settle under an unspent budget answered ${d.outcome}/${d.reason} after ${two.runs} runs (want paid after the retry)`);
    /* THE PLAYER DOOR'S CATCH-UP stops at its budget (25 min owed, 600 ms a run, 800 ms): two slices, no more; neither
       capped commit builds an envelope, the answer reads the caller's ONCE; the tick door takes one slice whatever is owed */
    await db.query('rollback to savepoint ladder');
    const seen = [];
    const spy = async (sql, prm) => { seen.push([String(sql), prm]); return exec(sql, prm); };
    const pb = M.HS.engineBudget(800, fakeClock(600));
    const pl = await M.HS.settleHunt({ exec: spy, user: UID0, slot: 0, mode: 'settle', bucket: null, project: true, live: true, grounds: groundsOf(M), budget: pb });
    const applies = seen.filter(([s]) => s.includes('hr_hunt_apply_instance('));
    const states = seen.filter(([s]) => s.includes('hr_state_of(')).length;
    if (pl.outcome !== 'paid' || pb.runs !== 2 || (pl.body || {}).hunt_slices !== 2 || !((pl.body || {}).hunt_behind_ms > 60000)) {
      problems.push(`a player's catch-up at 600 ms a run and an 800 ms budget answered ${pl.outcome} after ${pb.runs} runs, ${JSON.stringify(pl.body && { slices: pl.body.hunt_slices, behind: pl.body.hunt_behind_ms })}; want 2 slices, still behind`);
    }
    if (applies.length !== 2 || applies.some(([, prm]) => prm[4] !== null) || states !== 1 || !(pl.body && pl.body.state)) {
      problems.push(`the catch-up's capped commits projected ${applies.filter(([, prm]) => prm[4] !== null).length} envelope(s) and the answer read ${states} (want 0 and 1, and an envelope on the answer)`);
    }
    await db.query('rollback to savepoint ladder');
    const tb = M.HS.engineBudget(1e9, fakeClock(600));
    const tk = await M.HS.settleHunt({ exec, user: UID0, slot: 0, mode: 'tick', session: sid, grounds: groundsOf(M), budget: tb });
    if (tk.outcome !== 'paid' || tb.runs !== 1) problems.push(`CONTROL: the tick door took ${tb.runs} slice(s) of a 25-min backlog (one a fire)`);
    return problems;
  }),

  'CATCH-UP': async (db, M) => inTx(db, async () => {
    const problems = [];
    const fx = await outageParties(db, M, 1, 4, OUTAGE_HUNT);
    const p = fx[0];
    const lead = p.uids[0];
    await armSpan(db);
    const t = `date_trunc('second', now() - interval '10 minutes')`;
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [p.sids]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [p.inst]);
    const exec = makeExec(db);
    const preset = Number(await one(db, 'select preset from public.hunt_sessions where id = $1', [p.sids[0]]));
    const nowMs = Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::bigint'));
    const clock = async () => Number(await one(db, 'select floor(extract(epoch from settled_to) * 1000)::bigint from public.hunt_instances where id = $1', [p.inst]));
    /* the player's mid-hunt settings edit, as the client sends it (a NEW key each ask) */
    const verb = async () => {
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [lead]);
      await db.query('delete from public.hr_rate_counters where user_id = $1', [lead]);
      const r = await one(db, 'select public.hr_action_set_options(0, $1, $2::jsonb, $3::uuid)', [preset, JSON.stringify({ stance: 'offensive' }), idem()]);
      await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
      return r;
    };
    /* the player's own settle (the hunt re-read the client's catch-up runs), its engine on the CPU clock */
    const playerSettle = async () => {
      const budget = M.HS.engineBudget(undefined, cpuClock);
      const v = await M.HS.settleHunt({ exec, user: lead, slot: 0, mode: 'settle', bucket: null, project: true, live: true, budget });
      return { v, budget };
    };
    /* three rounds at the edge's speed. A runner whose slices cost over 350 ms of CPU each fits one or two in the budget where the edge fits three
       (2026-12-30, a GitHub machine at half speed): it gets the rounds its own speed needs, and a catch-up that stops early on a fast one is still red */
    const slowRun = () => { const c = caught[caught.length - 1]; return !!c && c.budget.runs > 0 && c.budget.spentMs / c.budget.runs > 350; };
    const until = async (label, settle) => {
      const seen = [];
      for (let round = 0; round < (slowRun() ? 7 : 3); round++) {
        const r = await verb();
        if (r && r.ok === true) return { rounds: round, seen };
        seen.push(r && r.error);
        if (!r || r.error !== 'settle_first') { problems.push(`${label}: the verb answered ${JSON.stringify(r).slice(0, 200)}, not the catching-up refusal`); return null; }
        await settle();
      }
      problems.push(`${label}: the verb still refused ${JSON.stringify(seen)} after ${seen.length} catch-up rounds`);
      return null;
    };
    const caught = [];
    const viaPlayer = async () => {
      const from = await clock();
      const { v, budget } = await playerSettle();
      caught.push({ v, budget, from });
    };
    await db.query('savepoint catch_up');

    /* BROWSER CLOSED: the tick has taken two slices, the player returns and edits its setup */
    const sel = p.uids.map((u, i) => ({ user_id: u, slot: 0, session_id: p.sids[i] }));
    for (let k = 0; k < 2; k++) await M.TK.runTick({ exec, engineClock: cpuClock, body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts: sel } });
    if (!(nowMs - (await clock()) > 20000)) problems.push('CONTROL closed: two tick fires already caught the hunt up');
    const a = await until('browser closed', viaPlayer);
    if (a && !a.seen.length) problems.push('CONTROL closed: the verb was never refused (no outage to catch up)');
    const closedSnaps = [];
    for (let i = 0; i < p.sids.length; i++) closedSnaps.push(await snapshot(db, p.sids[i], p.uids[i]));
    await db.query('rollback to savepoint catch_up');

    /* HUNT VIEWED: the player's own settles alone (the 16 s re-read), the verb pressed at once */
    await db.query(`insert into public.character_presence (user_id, slot, seen_at) values ($1, 0, now())
                      on conflict (user_id, slot) do update set seen_at = excluded.seen_at`, [lead]);
    const b = await until('hunt viewed', viaPlayer);
    const viewedSnaps = [];
    for (let i = 0; i < p.sids.length; i++) viewedSnaps.push(await snapshot(db, p.sids[i], p.uids[i]));
    /* the engine verbs' settle-before-mutate (set-activity.js collectCurrentWindow) catches up the same way: rolled back */
    await db.query('rollback to savepoint catch_up');
    const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [lead]);
    const col = await M.SA.collectCurrentWindow({ exec, user: lead, slot: 0, env, st: env.state || {}, nowMs, capMs: 8 * 3600000, pointerSurvives: true });
    if (!col || col.outcome !== 'paid' || !(nowMs - (await clock()) < 20000 || (col.env && col.env.hunt_behind_ms > 0))) {
      problems.push(`a verb's settle-before-mutate after a 10-min outage answered ${col && col.outcome}/${col && (col.reason || col.error)}, ${nowMs - (await clock())} ms behind`);
    }

    /* THE CAUGHT-UP ANSWERS */
    for (const c of caught) {
      const body = c.v.body || {};
      if (c.v.outcome !== 'paid') { problems.push(`a catch-up settle answered ${c.v.outcome}/${c.v.reason}`); continue; }
      if (!(c.budget.spentMs < M.HS.EDGE_CPU_MS)) problems.push(`a catch-up call ran ${Math.round(c.budget.spentMs)} ms of engine (${c.budget.runs} runs), over ${M.HS.EDGE_CPU_MS}`);
      if (!Number.isFinite(body.hunt_behind_ms)) problems.push('a catch-up answer carries no hunt_behind_ms');
      if (!body.state || !Number.isSafeInteger(body.version)) problems.push('a catch-up answer carries no envelope');
      if (body.hunt_slices > 1 && body.hunt_from_ms !== c.from) problems.push(`a ${body.hunt_slices}-slice answer's timeline starts at ${body.hunt_from_ms}, not the first slice's ${c.from}`);
    }
    if (!caught.some((c) => (c.v.body || {}).hunt_slices > 1)) problems.push(`CONTROL: no catch-up took more than one slice (${JSON.stringify(caught.map((c) => (c.v.body || {}).hunt_slices))})`);
    const final = caught[caught.length - 1];
    if (final && !((final.v.body || {}).hunt_behind_ms < 20000)) problems.push(`the last catch-up left the hunt ${(final.v.body || {}).hunt_behind_ms} ms behind, past the 20 s slack`);
    if (canon(closedSnaps) !== canon(viewedSnaps)) problems.push(`the browser-closed and viewed catch-ups wrote different rows ${firstDiff(canon(closedSnaps), canon(viewedSnaps))}`);
    if (process.env.HR_SPAN_REPORT) console.log(`CATCH-UP: closed ${JSON.stringify(a)}, viewed ${JSON.stringify(b)}, answers ${JSON.stringify(caught.map((c) => ({ slices: c.v.body.hunt_slices || 1, behind: c.v.body.hunt_behind_ms, engine: Math.round(c.budget.spentMs), runs: c.budget.runs })))}`);
    return problems;
  }),

  OUTAGE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const fx = await outageParties(db, M, 4, 4, OUTAGE_HUNT);
    await armSpan(db);
    /* every clock OUTAGE_MS behind the first simulated fire, at one whole second */
    const span = M.HS.HUNT_SETTLE_SPAN_MS;
    const nMax = 2 * Math.ceil(OUTAGE_MS / (span - CADENCE_MS));
    const t = `date_trunc('second', now() - make_interval(secs => ${(100000 + nMax * CADENCE_MS + OUTAGE_MS) / 1000}))`;
    const all = fx.flatMap((p) => p.sids);
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [all]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = any ($1::uuid[])`, [fx.map((p) => p.inst)]);
    const t0 = Number(await one(db, `select floor(extract(epoch from ${t}) * 1000)::bigint`));
    await db.query('savepoint outage');
    const closed = await outagePath(db, M, fx, { label: 'browser closed', t0 });
    await db.query('rollback to savepoint outage');
    if (closed.problems.length) return closed.problems;
    const viewed = await outagePath(db, M, fx, { label: 'hunt viewed', viewed: true, t0 });
    await db.query('rollback to savepoint outage');
    const ref = await outageReference(db, M, fx, closed.E);
    problems.push(...closed.problems, ...viewed.problems);
    if (canon(closed.snaps) !== canon(ref)) problems.push(`the browser-closed drain wrote different rows from the same hunt in 15-min windows ${firstDiff(canon(closed.snaps), canon(ref))}`);
    if (canon(viewed.snaps) !== canon(closed.snaps)) problems.push(`the hunt viewed wrote different rows from the browser closed ${firstDiff(canon(viewed.snaps), canon(closed.snaps))}`);
    if (!(Number(closed.snaps[0].tally && closed.snaps[0].tally.kills) > 20)) problems.push(`CONTROL: the first party's leader killed ${closed.snaps[0].tally && closed.snaps[0].tally.kills} in 30 min`);
    if (process.env.HR_SPAN_REPORT) {
      for (const [k, v] of [['closed', closed], ['viewed', viewed]]) {
        console.log(`OUTAGE ${k}: drained at fire ${v.drained} of ${v.nMax}, ${v.fires} bodies, ${v.deferred} deferred, worst body ${JSON.stringify({ engine_ms: v.worst.engine_ms, max: v.worst.engine_max_ms, settled: v.worst.settled })}, largest run ${v.maxRun} ms, ${v.players} player settles`);
      }
    }
    return problems;
  }),
};

async function runArms(root, db, only) {
  const M = await loadEdge(root);
  const out = {};
  for (const [name, arm] of Object.entries({ ...ARMS, ...SPAN_ARMS })) {
    if (only && !only.includes(name)) continue;
    const t0 = Date.now();
    try { out[name] = await arm(db, M, root); } catch (e) { out[name] = [`threw: ${String(e && e.stack || e).slice(0, 600)}`]; }
    if (process.env.HR_SPAN_REPORT) console.log(`  ${name}: ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  return out;
}

const MUTANTS = [
  { arm: 'BUDGET', name: 'the hunt body ignores its time budget', file: join(FN, 'tick.js'),
    from: "      if (now() >= huntDeadline) { hunts.deferred = (hunts.deferred || 0) + 1; deferredIds.push(sel.session); continue; }\n", to: '' },
  /* 1004-tick-pack-heroes.sql: a deferred selector gives its lease back (RECLAIM: re-offered at the very next fire) */
  { arm: 'RECLAIM', name: '[tick-pack] a deferred selector keeps its lease (the next fire skips it for 30 s)', file: join(FN, 'tick.js'),
    from: '    if (deferredIds.length) hunts.freed = await freeDeferredLeases(exec, body.huntBody, deferredIds);', to: '    void freeDeferredLeases;' },
  { arm: 'RECLAIM', name: '[tick-pack] the body never says which it is (no lease is freed)', file: join(FN, 'tick.js'),
    from: '  out.huntBody = Number.isInteger(b.hunt_body) && b.hunt_body >= 0 && b.hunt_body <= 63 ? b.hunt_body : null;', to: '  out.huntBody = null;' },
  { arm: 'WORLD', name: 'accrueHunt commits a world past the bound', file: join(FN, 'accrue-hunt.js'),
    from: '  if (world !== null && utf8Bytes(world) > maxBytes) {', to: '  if (false) {' },
  { arm: 'WORLD', name: 'the settle treats a refused world as nothing owed (no retry, answered nothing)', file: join(FN, 'hunt-settle.js'),
    from: '    if (!p.out.accrued && p.out.refused) {', to: '    if (false) {' },
  /* lane/c-tick-span */
  { arm: 'FUSE', name: '[tick-span] each settle of a body gets its own engine budget (the body\'s CPU is unbounded)', file: join(FN, 'tick.js'),
    from: '          budget: engine, ...(Number.isFinite(opts.atMs)', to: '          ...(Number.isFinite(opts.atMs)' },
  { arm: 'FUSE', name: '[tick-span] the body starts settles past its spent budget', file: join(FN, 'tick.js'),
    from: '      if (engine.spentMs >= engine.limitMs) {', to: '      if (false) {' },
  { arm: 'FUSE', name: '[tick-span] the engine run is not charged to the budget', file: join(FN, 'hunt-settle.js'),
    from: '      if (!ahead) charge(budget, ms);\n', to: '' },
  { arm: 'WORKER', name: '[worker-cpu] THE BUG: each call has its own 2 s (19 saves stopped, 2026-12-22)', file: join(FN, 'hunt-settle.js'),
    from: '    if (worker) worker.cpuMs += ms + WORKER_RUN_MS;\n', to: '' },
  { arm: 'WORKER', name: '[worker-cpu] a save that read its hunt runs in a worker another call filled', file: join(FN, 'hunt-settle.js'),
    from: "    if (mode === 'tick' && !degraded && !ahead && workerFull(budget)) return { outcome: 'nothing', reason: 'cpu_worker' };\n", to: '' },
  { arm: 'WORKER', name: '[worker-cpu] a page\'s poll runs its engine in a full worker (eight of them stopped one at 2,247 ms)', file: join(FN, 'hunt-settle.js'),
    from: '    if (o.poll === true && !degraded && !ahead && workerFull(budget)) {', to: '    if (false) {' },
  { arm: 'WORKER', name: '[worker-cpu] a page\'s poll in a full worker is sent the whole character', file: join(FN, 'hunt-settle.js'),
    from: "reason: 'cpu_worker', version: plan.version, now: new Date(plan.nowMs).toISOString() } };", to: "reason: 'cpu_worker', ...(await envOf()) } };" },
  { arm: 'WORKER', name: '[worker-cpu] a verb\'s own settle waits for another worker too', file: join(FN, 'hunt-settle.js'),
    from: '    if (o.poll === true && !degraded && !ahead && workerFull(budget)) {', to: '    if (o.live === true && !degraded && !ahead && workerFull(budget)) {' },
  { arm: 'WORKER', name: '[worker-cpu] a hunt deferred for the worker keeps its lease', file: join(FN, 'tick.js'),
    from: "      if (v.reason === 'cpu_worker') { noRoom(); continue; }\n", to: "      if (v.reason === 'cpu_worker') { hunts.deferred = (hunts.deferred || 0) + 1; hunts.reasons.cpu_worker = 1; continue; }\n" },
  { arm: 'WORKER', name: '[worker-cpu] a run is not cut at the room left', file: join(FN, 'hunt-settle.js'),
    from: 'Math.min(HUNT_RUN_CUT_MS, workerRoom(b)));', to: 'HUNT_RUN_CUT_MS);' },
  { arm: 'WORKER', name: '[worker-cpu] a worker that was never retired refuses for good', file: join(FN, 'hunt-settle.js'),
    from: '  handedWork(worker);\n', to: '' },
  { arm: 'WORKER', name: '[worker-cpu] a released worker counts as fresh (11 saves stopped at 2,166 ms)', file: join(FN, 'hunt-settle.js'),
    from: '  w.cpuMs = WORKER_RETIRES_MS; w.fullAt = null;', to: '  w.cpuMs = WORKER_BOOT_MS; w.fullAt = null;' },
  { arm: 'WORKER', name: '[worker-cpu] index.ts keeps no meter', file: join(FN, 'index.ts'),
    from: '\ncountWorkerCpu();\n', to: '\n' },
  { arm: 'LADDER', name: '[tick-span] a degrade step runs the engine past the budget', file: join(FN, 'hunt-settle.js'),
    from: '    if (degraded > 0 && budgetSpent(budget)) return pending;\n', to: '' },
  { arm: 'LADDER', name: '[tick-span] a retry runs the engine past the budget', file: join(FN, 'hunt-settle.js'),
    from: '    if (attempt > 0 && budgetSpent(budget)) return last;\n', to: '' },
  { arm: 'LADDER', name: '[tick-span] the player door catches up past its budget', file: join(FN, 'hunt-settle.js'),
    from: '         && slices[slices.length - 1].behindMs > 0 && !budgetSpent(budget)) {', to: '         && slices[slices.length - 1].behindMs > 0) {' },
  { arm: 'LADDER', name: '[tick-span] every catch-up slice builds an envelope', file: join(FN, 'hunt-settle.js'),
    from: "    const projected = o.project === true && !(mode === 'settle' && plan.toMs < plan.endMs);", to: '    const projected = o.project === true;' },
  { arm: 'CATCH-UP', name: '[tick-span] the player door settles one slice a call (a mid-hunt verb fails for minutes)', file: join(FN, 'hunt-settle.js'),
    from: "  if (mode !== 'settle' || first.outcome !== 'paid') return first;", to: '  return first;' },
  { arm: 'FOLD', name: '[fold] a save reaches 2 minutes, so a hunt saved every 3 takes two', file: join(FN, 'hunt-settle.js'),
    from: 'export const HUNT_SETTLE_SPAN_MS = 3 * 60000;', to: 'export const HUNT_SETTLE_SPAN_MS = 2 * 60000;' },
  { arm: 'OUTAGE', name: '[tick-span] THE BUG: the settle span is the pre-fix 15 min', file: join(FN, 'hunt-settle.js'),
    from: 'export const HUNT_SETTLE_SPAN_MS = 3 * 60000;', to: 'export const HUNT_SETTLE_SPAN_MS = 15 * 60000;' },
];
/* 1573-tick-spread.sql §3's own line, mutated (SPREAD-CHECK runs the text): */
let checkPatch = null;
const CHECK_MUTANTS = [
  { arm: 'SPREAD-CHECK', name: '[tick-spread] the self-check keeps a live lease\'s old clock (the 2026-12-22 failure)', find: ', settled_to = null;', replace: ';' },
];
const DB_MUTANTS = [
  { arm: 'PACK-LEASE-SETTLE', name: 'the packer ignores hunt_body_max (one body for everything)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'greatest((z.r - 1) / v_per, z.before / z.per) as b', replace: '0 as b' },
  /* 1004-tick-pack-heroes.sql: the body is cut by heroes too */
  { arm: 'PACK-HEROES', name: '[tick-pack] the packer counts instances only (a body of parties carries 64 heroes)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'greatest((z.r - 1) / v_per, z.before / z.per) as b', replace: '(z.r - 1) / v_per as b' },
  { arm: 'PACK-HEROES', name: '[tick-pack] the fan-out ignores the heroes it takes', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '       and i.cum <= c_heroes * c_bodies\n', replace: '' },
  /* 1077-tick-dials.sql: at the chain's own dials a body of fours is three fours, and a fire stops at its heroes */
  { arm: 'DIALS', name: '[tick-dials] the packer counts instances only (four fours ride one body)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'greatest((z.r - 1) / v_per, z.before / z.per) as b', replace: '(z.r - 1) / v_per as b' },
  { arm: 'DIALS', name: '[tick-dials] the fan-out ignores the heroes it takes (one body a fire leases all four)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '       and i.cum <= c_heroes * c_bodies\n', replace: '' },
  { arm: 'SPREAD', name: '[tick-spread] a quiet fire packs to the heroes dial', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'z.before / z.per) as b', replace: 'z.before / c_heroes) as b' },
  { arm: 'SPREAD', name: '[tick-spread] a filling fire never packs tighter', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'z.before / z.per) as b', replace: 'z.before / c_spread) as b' },
  { arm: 'SPREAD-CHECK', name: '[tick-spread] the self-check passes a packer that packs to the heroes dial', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'z.before / z.per) as b', replace: 'z.before / c_heroes) as b' },
  { arm: 'PACK-LEASE-SETTLE', name: 'a live lease is re-claimed by the next fire', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'and (l.session_id is null or l.lease_until < now()\n', replace: 'and (l.session_id is null or l.lease_until < now() or true\n' },
  { arm: 'RECLAIM', name: '[tick-span] a landed settle waits out its lease (the next slice every third fire)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'or (l.settled_to is not null and h.settled_to > l.settled_to))', replace: 'or false)' },
  { arm: 'RECLAIM', name: '[tick-span] the lease records no clock', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: "now() + v_lease, p.st from numbered p", replace: "now() + v_lease, null::timestamptz from numbered p" },
  { arm: 'RECLAIM', name: '[tick-span] a lease over an unmoved clock is re-claimed', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'and h.settled_to > l.settled_to))', replace: 'and h.settled_to >= l.settled_to))' },
  { arm: 'FUSE', name: '[tick-span] a body runs in md5 order (the deferred tail starves)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'order by p.b, p.inst_from, md5(p.inst::text)', replace: 'order by p.b, md5(p.inst::text)' },

  { arm: 'POOLS', name: '[save-pools] the bodies are numbered as packed (the furthest behind anywhere in the fire)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '(dense_rank() over (order by q.body_from, q.b))::int - 1 as b', replace: 'q.b' },
  { arm: 'POOLS', name: '[save-pools] a filling fire leaves copies idle', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'least((select c.save_pools from public.hr_tick_config c where c.id), c_bodies)', replace: '1' },
  { arm: 'POOLS', name: '[save-pools] every save goes to the engine the pages use', fn: 'public.hr_tick_cron_run()', find: 'using v_urls[k],', replace: 'using v_cfg.edge_url,' },
  { arm: 'POOLS', name: '[save-pools] the town\'s body takes no url (every later body goes one off)', fn: 'public.hr_tick_cron_run()',
    find: 'v_urls := v_urls || v_cfg.edge_url;', replace: '' },
  { arm: 'POOLS', name: '[save-pools] one copy more than were asked for', fn: 'public.hr_tick_cron_run()', find: 'v_cfg.save_pools - 1)) % v_cfg.save_pools + 1)', replace: 'v_cfg.save_pools - 1)) % (v_cfg.save_pools + 1) + 1)' },
  { arm: 'ROUNDS', name: '[tick-rounds] every run is whole (the dial only moves the job)', fn: 'public.hr_tick_cron_run()', find: "make_interval(secs => c.cadence_seconds - 1)", replace: "interval '0 seconds'" },
  { arm: 'ROUNDS', name: '[tick-rounds] rounds with the dial off', fn: 'public.hr_tick_cron_run()', find: `'{"busy": true}'::jsonb else '{}'::jsonb end; end if;`, replace: `'{"busy": true}'::jsonb else '{}'::jsonb end; end if; if v_every = 0 then v_mark := '{"full": true}'; end if;` },
  { arm: 'ROUNDS', name: '[tick-rounds] a round asks the town too', fn: 'public.hr_tick_cron_run()', find: 'if v_round then null;', replace: 'if false then null;' },
  { arm: 'ROUNDS', name: '[tick-rounds] a round counts who is online', fn: 'public.hr_tick_cron_run()', find: 'if not v_round then', replace: 'if true then' },
  { arm: 'ROUNDS', name: '[tick-rounds] a round marks itself whole (the town is never asked again)', fn: 'public.hr_tick_cron_run()', find: "case when v_round then 'round' else 'full' end", replace: "'full'" },
  { arm: 'ROUNDS', name: '[tick-rounds] a quiet round writes a log row', fn: 'public.hr_tick_cron_run()', find: 'if v_round and v_nh = 0 then return', replace: 'if false then return' },
  { arm: 'ROUNDS', name: '[tick-rounds] a fire posts whatever pg_net still holds (rounds pile up in one batch)', fn: 'public.hr_tick_cron_run()', find: 'and not v_busy then', replace: 'then' },
  { arm: 'ROUNDS', name: '[tick-rounds] no round waits behind the one that is out (a slow round leaves the workers idle)', fn: 'hr_ops.hr_tick_calls_waiting(text,integer)', find: 'select count(*) > $1 from net', replace: 'select count(*) >= $1 from net' },
  { arm: 'ROUNDS', name: '[tick-rounds] every round starts at copy 1 (a missing copy stalls the same hunts)', fn: 'public.hr_tick_cron_run()', find: 'floor(random() * c.save_pools)::int', replace: '0' },
  { arm: 'ROUNDS', name: '[tick-rounds] the switch leaves the job at 10 s', fn: 'public.hr_tick_rounds(integer,integer)', find: 'if v_job is null then', replace: 'v_sched := \'10 seconds\'; if v_job is null then' },
  { arm: 'ROUNDS', name: '[tick-rounds] the switch leaves 54 calls a round', fn: 'public.hr_tick_rounds(integer,integer)', find: 'then 2 * p_copies else 54', replace: 'then 54 else 54' },
  { arm: 'ROUNDS', name: '[tick-rounds] the switch takes a tick with no job', fn: 'public.hr_tick_rounds(integer,integer)', find: "raise exception 'hr_tick_rounds: the tick''s job (hr-tick-run) is missing'", replace: 'return null' },
  /* 3970-hunt-send-brake.sql */
  { arm: 'BRAKE', name: '[send-brake] THE BUG: the tick sends as many whatever lands', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '  if v_room is not null then v_per := 1; c_bodies := v_room; end if;', replace: '' },
  { arm: 'BRAKE', name: '[send-brake] the furthest behind is tried again first (one bad party holds the rest)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '(row_number() over (order by max(d.misses), max(d.tried) nulls first,', replace: '(row_number() over (order by' },
  { arm: 'BRAKE', name: '[send-brake] a miss is not counted', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 't.misses + 1', replace: 't.misses' },
  { arm: 'BRAKE', name: '[send-brake] it never speeds up', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: '2 * n.since', replace: '1' },
  { arm: 'BRAKE', name: '[send-brake] what is out does not count', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: ' - n.sent', replace: '' },
  { arm: 'BRAKE', name: '[send-brake] one bad party brakes all', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: 'n.calls >= 2 and n.late >= n.landed', replace: 'n.late >= 1' },
  { arm: 'BRAKE', name: '[send-brake] the switch is dead', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: 'where c.armed', replace: 'where true' },
  { arm: 'BRAKE', name: '[send-brake] a deferred hunt is a miss', fn: 'public.hr_hunt_lease_free(integer,uuid[])',
    find: ', settled_to = null   -- no miss', replace: '   -- no miss' },
  { arm: 'BRAKE', name: '[send-brake] one lost call brakes a healthy server', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: 'n.calls >= 2', replace: 'n.late >= 2' },
  { arm: 'BRAKE', name: '[send-brake] a hunt sent again after a miss counts as fresh', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: ' or p.misses > 0)) as late', replace: ')) as late' },
  { arm: 'BRAKE', name: '[send-brake] old landings count as room', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: 'p.till > coalesce(m.last, \'-infinity\')', replace: 'true' },
  { arm: 'BRAKE', name: '[send-brake] a landing is remembered for good', fn: 'hr_ops.hr_tick_hunt_room(integer,integer)',
    find: 'count(*) filter (where p.landed and p.till > c.fresh) as landed', replace: 'count(*) filter (where p.landed) as landed' },
  { arm: 'BRAKE', name: '[send-brake] a braked call still carries three parties', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: 'v_per := 1; c_bodies := v_room;', replace: 'c_bodies := v_room;' },
  { arm: 'BRAKE', name: '[send-brake] misses do not order the queue (two hunts that never land hold the rest)', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '(row_number() over (order by max(d.misses), ', replace: '(row_number() over (order by ' },
  { arm: 'BRAKE', name: '[send-brake] the log never says it', fn: 'public.hr_tick_cron_run()',
    find: 'if v_brake then', replace: 'if false then' },
  { arm: 'PACK-LEASE-SETTLE', name: 'every body is leased under one holder', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: "select p.id, v_prefix || ':h' || p.b, now() + v_lease", replace: "select p.id, v_prefix || ':h0', now() + v_lease" },
  { arm: 'PACK-LEASE-SETTLE', name: 'the cron posts the packed hunts in one body', fn: 'public.hr_tick_cron_run()',
    find: '     group by r.body\n     order by r.body', replace: '     group by 0 * r.body\n     order by 0 * r.body' },
  { arm: 'FANOUT', name: '[tick-capacity] the roster keeps the literal 16 bodies a fire', fn: 'public.hr_hunt_roster_sharded(text,integer,integer)',
    find: '  c_bodies := least(greatest(coalesce(c_bodies, 16), 1), 64);', replace: '  c_bodies := 16;' },
  /* lane/r-commit-cost (2027-04-08-idle-clock.sql) */
  { arm: 'IDLE', name: '[idle-clock] the probe never sees a hunt a flush behind', fn: 'public.hr_tick_session_owed(timestamp with time zone,timestamp with time zone,timestamp with time zone,boolean,integer)',
    find: "or p_settled_to <= now() - coalesce(make_interval(secs => p_flush_seconds), interval '90 seconds')", replace: 'or false' },
  { arm: 'IDLE', name: '[idle-clock] an idle fire still runs the gather half (its cursor upsert)', fn: 'public.hr_tick_cron_run()',
    find: '  elsif not coalesce(v_owe_g, true) then', replace: '  elsif false then' },
  { arm: 'IDLE', name: '[idle-clock] every fire rewrites the retired config cursor again', fn: 'public.hr_tick_cron_run()',
    find: '   where id and (cursor_at is not null or cursor_user is not null or cursor_slot is not null);', replace: '   where id;' },
  { arm: 'IDLE', name: '[idle-clock] an idle fire leaves a mid-pass cursor set', fn: 'public.hr_tick_cron_run()',
    find: '     where cursor_at is not null or cursor_user is not null or cursor_slot is not null;\n  else', replace: '     where false;\n  else' },
];
/* The §5 self-check's own bites. Each mutant RE-PINS k0's packer md5 to the
   mutated body, so the refusal must come from the behavioural gate it names
   (`expect`), never from the md5 pin. */
const SQL_MUTANTS = [
  { name: 'the packer splits a party across bodies (rank by session)', file: MIG, expect: 'p1:',
    find: '((dense_rank() over (order by md5(d.inst::text), d.inst)) - 1)::int / v_per as b',
    replace: '((dense_rank() over (order by md5(d.id::text), d.id)) - 1)::int / v_per as b' },
  { name: 'the packer re-claims a live lease', file: MIG, expect: 'p2:',
    find: '       and (l.session_id is null or l.lease_until < now())\n       and (h.leave_at',
    replace: '       and (l.session_id is null or l.lease_until < now() or true)\n       and (h.leave_at' },
  { name: 'the ceiling takes the least-behind instances first', file: MIG, expect: 'p4:',
    find: '     order by min(d.settled_to), d.inst', replace: '     order by min(d.settled_to) desc, d.inst' },
  { name: 'the packer rosters an online character every fire', file: MIG, expect: 'p5:',
    find: '                      then 1 else v_fold end))\n  ), pick as (', replace: '                      then 0 else v_fold end))\n  ), pick as (' },
];
/* 2027-02-03-tick-capacity.sql's §5 bites: its roster body is pinned by md5 in §0 and §5(a), so a mutant of the
   body RE-PINS both to the mutated md5 and the refusal must come from the behavioural gate named in `expect`. */
const CAP = '2027-02-03-tick-capacity.sql';
const CAP_MUTANTS = [
  { name: '[tick-capacity] the roster keeps the literal 16 bodies a fire', expect: '§5(c)',
    find: '  c_bodies := least(greatest(coalesce(c_bodies, 16), 1), 64);', replace: '  c_bodies := 16;' },
  { name: '[tick-capacity] the dials are left as they were', expect: '§5(a)',
    find: 'update public.hr_tick_config set hunt_body_max = 4, hunt_bodies_max = 32 where id;',
    replace: 'update public.hr_tick_config set hunt_body_max = 12 where id;' },
];
/* 1077-tick-dials.sql's §3 bites. Each mutant moves the dials or a line of the restated sampler; §3 reads behaviour (k0, s1) before
   its md5 line (sp), and `expect` names the gate that must refuse. */
const TD = '1077-tick-dials.sql';
const TD_MUTANTS = [
  { name: '[tick-dials] the dials are left as they were', expect: 'k0:',
    find: 'update public.hr_tick_config set hunt_body_heroes = 12, hunt_bodies_max = 54 where id;', replace: 'select 1;' },
  { name: '[tick-dials] the fan-out stays at 32 bodies', expect: 'k0:',
    find: 'update public.hr_tick_config set hunt_body_heroes = 12, hunt_bodies_max = 54 where id;', replace: 'update public.hr_tick_config set hunt_body_heroes = 12 where id;' },
  { name: '[tick-dials] the sampler keeps a body\'s instances as its heroes (the wall 8,640, not 6,480)', expect: 's1:',
    find: '  select coalesce(t.cadence_seconds, 10), coalesce(t.flush_seconds, 90), least(coalesce(t.hunt_body_max, 1), coalesce(t.hunt_body_heroes, 1)), coalesce(t.hunt_bodies_max, 1)',
    replace: '  select coalesce(t.cadence_seconds, 10), coalesce(t.flush_seconds, 90), coalesce(t.hunt_body_max, 1), coalesce(t.hunt_bodies_max, 1)' },
  { name: '[tick-dials] the sampler still counts open instances as the wall\'s open', expect: 's1:',
    find: '  select count(*)::int, max(extract(epoch from now() - i.settled_to)), count(distinct s.instance_id)::int into v_open, v_worst, v_open_inst',
    replace: '  select count(distinct s.instance_id)::int, max(extract(epoch from now() - i.settled_to)), count(distinct s.instance_id)::int into v_open, v_worst, v_open_inst' },
  { name: '[tick-dials] the sampler is not this file\'s image where s1 does not look (its old tick comment)', expect: 'sp:',
    find: '  -- tick (1077-tick-dials.sql): the HEROES the roster can lease in one settle window (a body\'s heroes are the smaller dial: a lone-hunt body closes at hunt_body_max instances), and the heroes open.',
    replace: '  -- tick: what the roster can lease in one settle window, and what is open.' },
];
/* 2027-02-04-tick-span.sql's §5 bites: the roster body is pinned by md5 in §0 and §5(a), so a body mutant RE-PINS both
   (spanPatches) and the refusal must come from the behavioural gate named in `expect`. */
const SPAN_SQL_MUTANTS = [
  { name: '[tick-span] a landed settle waits out its lease', expect: '§5(e)',
    find: '            or (l.settled_to is not null and h.settled_to > l.settled_to))', replace: '            or false)' },
  { name: '[tick-span] a body runs in md5 order', expect: '§5(b)',
    find: 'order by p.b, p.inst_from, md5(p.inst::text)', replace: 'order by p.b, md5(p.inst::text)' },
  { name: '[tick-span] the lease records no clock', expect: '§5(c)',
    find: 'now() + v_lease, p.st from packed p', replace: 'now() + v_lease, null::timestamptz from packed p' },
  { name: '[tick-span] a lease over an unmoved clock is re-claimed', expect: '§5(d)',
    find: 'and h.settled_to > l.settled_to))', replace: 'and h.settled_to >= l.settled_to))' },
];
function spanPatches(m) {
  const src = readFileSync(join(ROOT, 'supabase', 'migrations', SPAN_MIG), 'utf8').replace(/\r\n/g, '\n');
  const body = (t) => { const a = t.indexOf('create or replace function public.hr_hunt_roster_sharded('); const o = t.indexOf('$function$', a) + 10; return t.slice(o, t.indexOf('$function$', o)); };
  const md5 = (t) => createHash('md5').update(t, 'utf8').digest('hex');
  const was = md5(body(src));
  const now = md5(body(src.replace(m.find, () => m.replace)));
  return [[m.find, m.replace], [`is distinct from '${was}' then`, `is distinct from '${now}' then`], [`<> '${was}' then`, `<> '${now}' then`]];
}
function capPatches(m) {
  const src = readFileSync(join(ROOT, 'supabase', 'migrations', CAP), 'utf8').replace(/\r\n/g, '\n');
  const body = (t) => { const a = t.indexOf('create or replace function public.hr_hunt_roster_sharded('); const o = t.indexOf('$function$', a) + 10; return t.slice(o, t.indexOf('$function$', o)); };
  const md5 = (t) => createHash('md5').update(t, 'utf8').digest('hex');
  const was = md5(body(src));
  const now = md5(body(src.replace(m.find, () => m.replace)));
  return was === now ? [[m.find, m.replace]]
    : [[m.find, m.replace], [`distinct from '${was}' then`, `distinct from '${now}' then`], [`<> '${was}' then`, `<> '${now}' then`]];
}
function packerProsrc(text) {
  const a = text.indexOf('create or replace function public.hr_hunt_roster_sharded(');
  const open = text.indexOf('$$', a) + 2;
  return text.slice(open, text.indexOf('$$', open));
}
function sqlPatches(m) {
  const src = readFileSync(join(ROOT, 'supabase', 'migrations', m.file), 'utf8').replace(/\r\n/g, '\n');
  const md5 = (t) => createHash('md5').update(t, 'utf8').digest('hex');
  const pinned = md5(packerProsrc(src));
  const mutated = md5(packerProsrc(src.replace(m.find, () => m.replace)));
  return [[m.find, m.replace], [`<> '${pinned}' then`, `<> '${mutated}' then`]];
}

async function main() {
  const { bootReplay, LAST_PATCHED } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) {
    console.error(`✗ the chain would not replay: ${String(e.message).slice(0, 600)}`);
    process.exit(1);
  }
  await pinDice(db);
  if (LOAD) {
    const M = await loadEdge(ROOT);
    const { problems, meas } = await inTx(db, () => packAndSettle(db, M, N_LOAD, { before: true }));
    console.log(`LOAD ${N_LOAD} hunts — before: ONE body, ${meas.oneBodySettled} settled serially in ${meas.oneBodyMs} ms`);
    console.log(`LOAD ${N_LOAD} hunts — after:  ${meas.bodies} bodies of ${meas.perBody.join('/')} — slowest ${meas.maxBodyMs} ms`
      + ` (the fire's wall time: bodies are concurrent invocations), all bodies serially ${meas.sumBodyMs} ms; per body ${meas.bodyMs.join(', ')} ms`);
    if (meas.maxBodyMs > PGNET_TIMEOUT_MS) problems.push(`LOAD: the slowest body took ${meas.maxBodyMs} ms, over pg_net's ${PGNET_TIMEOUT_MS} ms`);
    if (meas.maxBodyMs > CADENCE_MS) problems.push(`LOAD: the packed fire took ${meas.maxBodyMs} ms, over the ${CADENCE_MS} ms cadence`);
    for (const p of problems) console.error(`✗ ${p}`);
    console.log(problems.length ? 'hunt-tick-shards --load: RED' : `hunt-tick-shards --load: ${N_LOAD} hunts settled within the cadence`);
    process.exit(problems.length ? 1 : 0);
  }
  if (MUTATE) {
    let bad = 0;
    /* --only=A,B with --mutate: those arms' mutants alone (a lane's own proof); the SQL §5 bites need no arm and are skipped */
    const onlyM = process.argv.find((a) => a.startsWith('--only='));
    const armsM = onlyM ? onlyM.slice(7).split(',') : null;
    const mine = (list) => list.filter((m) => inScope(m.arm || '') && (!armsM || armsM.includes(m.arm)));
    for (const m of mine(MUTANTS)) {
      const dir = mkdtempSync(join(tmpdir(), 'hr-hts-'));
      try {
        for (const d of ['src/core', 'src/data', FN]) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
        cpSync(join(ROOT, 'src/build-info.js'), join(dir, 'src/build-info.js'));
        const p = join(dir, m.file);
        const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
        if (src.split(m.from).length !== 2) { console.error(`✗ mutant "${m.name}": marker not found exactly once in ${m.file}`); bad++; continue; }
        writeFileSync(p, src.replace(m.from, () => m.to));
        const res = await runArms(dir, db, [m.arm]);
        if (process.env.HR_SPAN_REPORT) for (const x of (res[m.arm] || []).slice(0, 4)) console.log(`    ${x}`);
        if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } finally { rmSync(dir, { recursive: true, force: true }); }
    }
    for (const m of mine(DB_MUTANTS)) {
      const def = String(await one(db, `select pg_get_functiondef($1::regprocedure)`, [m.fn])).split(String.fromCharCode(13)).join('');
      if (def.split(m.find).length !== 2) { console.error(`✗ db mutant "${m.name}": anchor not found exactly once`); bad++; continue; }
      await db.exec(def.replace(m.find, () => m.replace));
      try {
        const res = await runArms(ROOT, db, [m.arm]);
        if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } finally { await db.exec(def); }
    }
    for (const m of mine(CHECK_MUTANTS)) {
      checkPatch = [m.find, m.replace];
      try {
        const res = await runArms(ROOT, db, [m.arm]);
        if (res[m.arm] && res[m.arm].some((x) => x.includes('p1:'))) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } finally { checkPatch = null; }
    }
    /* the older migrations' §5 bites belong to the plain file's proof; this lane's file's to --outage */
    const sqlOf = (list) => (armsM ? [] : (list === SPAN_SQL_MUTANTS) === OUTAGE_ONLY ? list : []);
    for (const m of sqlOf(SQL_MUTANTS)) {
      let refused = null;
      try { await bootReplay({ patches: new Map([[m.file, sqlPatches(m)]]), upTo: LAST_PATCHED }); } catch (e) { refused = String(e.message); }
      if (refused && refused.includes(m.expect)) console.log(`✓ the §5 of ${m.file} refuses (${m.expect}): ${m.name}`);
      else { console.error(`✗ ${m.file} applied: ${m.name}${refused ? ' (' + refused.slice(0, 200) + ')' : ''}`); bad++; }
    }
    for (const m of sqlOf(CAP_MUTANTS)) {
      let refused = null;
      try { await bootReplay({ patches: new Map([[CAP, capPatches(m)]]), upTo: LAST_PATCHED }); } catch (e) { refused = String(e.message); }
      if (refused && refused.includes(m.expect)) console.log(`✓ the §5 of ${CAP} refuses (${m.expect}): ${m.name}`);
      else { console.error(`✗ ${CAP} applied: ${m.name}${refused ? ' (' + refused.slice(0, 200) + ')' : ''}`); bad++; }
    }
    for (const m of sqlOf(SPAN_SQL_MUTANTS)) {
      let refused = null;
      try { await bootReplay({ patches: new Map([[SPAN_MIG, spanPatches(m)]]), upTo: LAST_PATCHED }); } catch (e) { refused = String(e.message); }
      if (refused && refused.includes(m.expect)) console.log(`✓ the §5 of ${SPAN_MIG} refuses (${m.expect}): ${m.name}`);
      else { console.error(`✗ ${SPAN_MIG} applied: ${m.name}${refused ? ' (' + refused.slice(0, 200) + ')' : ''}`); bad++; }
    }
    for (const m of sqlOf(TD_MUTANTS)) {
      let refused = null;
      try { await bootReplay({ patches: new Map([[TD, [[m.find, m.replace]]]]), upTo: LAST_PATCHED }); } catch (e) { refused = String(e.message); }
      if (refused && refused.includes(m.expect)) console.log(`✓ the §3 of ${TD} refuses (${m.expect}): ${m.name}`);
      else { console.error(`✗ ${TD} applied: ${m.name}${refused ? ' (' + refused.slice(0, 200) + ')' : ''}`); bad++; }
    }
    const total = mine(MUTANTS).length + mine(DB_MUTANTS).length + mine(CHECK_MUTANTS).length + sqlOf(SQL_MUTANTS).length + sqlOf(CAP_MUTANTS).length + sqlOf(SPAN_SQL_MUTANTS).length
      + sqlOf(TD_MUTANTS).length;
    const tag = OUTAGE_ONLY ? ' --outage' : '';
    console.log(bad ? `hunt-tick-shards --mutate${tag}: ${bad} mutant(s) survived` : `hunt-tick-shards --mutate${tag}: all ${total} mutants killed`);
    process.exit(bad ? 1 : 0);
  }
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const scope = Object.keys({ ...ARMS, ...SPAN_ARMS }).filter(inScope);
  const res = await runArms(ROOT, db, onlyArg ? onlyArg.slice(7).split(',') : scope);
  let bad = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems && problems.length) { bad++; for (const p of problems) console.error(`✗ ${name}: ${p}`); }
    else console.log(`✓ ${name}`);
  }
  const tag = OUTAGE_ONLY ? ' --outage' : '';
  console.log(bad ? `hunt-tick-shards${tag}: ${bad} arm(s) red` : `hunt-tick-shards${tag}: all ${Object.keys(res).length} arms green`);
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) main();
