#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-engine-fault.mjs — A HUNT WHOSE ENGINE FAILS IS COUNTED, RESTARTED, THEN ENDED FROM ITS LAST SAVE, NEVER FROZEN
// (lane/hunt-recovery, 2026-12-17; engine audit 2026-12-17 findings 1 and 2; supabase/migrations/1275-hunt-engine-fault.sql,
// hr-accrue hunt-settle.js faultOf / reportFault, tick.js `faulted` / `hunts.refusals` (1276-tick-alarms-see-hunts.sql), edge-faults.js).
//
//   node tests/hunt-engine-fault.mjs            the guard
//   node tests/hunt-engine-fault.mjs --mutate   every planted defect must go RED (edge text and the report's SQL)
//
// mutant-anchors: supabase/functions/hr-accrue/accrue-hunt.js supabase/migrations/1275-hunt-engine-fault.sql
//
// ci-step: db-replay-14 | Hunt engine fault - a failing hunt is counted, restarted, then ended from its last save, both doors
// ci-run: node tests/hunt-engine-fault.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-engine-fault.mjs --mutate
//
// On the real replayed chain (PGlite, the edge as hr_engine) with the shipped edge copied to a temp dir and ONE line planted at
// the head of accrue-hunt.js accrueHunt (globalThis.__HR_ENGINE_FAULT__, a test seam that exists only in the copy): the engine
// throws when the arm says so. A transaction's now() stands still, so an arm moves the fault row's clocks back to stand for
// the 25 s between reports (the report itself is never told the time).
//
//   CHARGE  ★ a PARTY OF FOUR whose engine throws, in one tick body beside a solo neighbour: its first selector runs the degrade
//             ladder (1 + 3 runs), every run CHARGED to the body's budget (finding 2), then answers ONE refusal; the other three
//             are `nothing` instance_faulted (not run again); the neighbour settles; hunts.refusals names the error (the tick's
//             alarm reads it); the report counted the instance once (n 1)
//   HALVE   ★ an engine that throws only past 40 s of window: the ladder halves the 2-min window to 30 s and it COMMITS (the
//             part before the fault lands, a foreseen death among it); nothing is counted
//   NEVER   ★ BROWSER CLOSED, a party of four, a throw that never clears: 20 counts in under 15 min do nothing; past 15 min the
//             world RESTARTS (world null at the unmoved settled_to and swing) and the member whose Leave was pending ends
//             `left` at once; 20 more and 15 min end the other three `server`, forfeit (the summary's "Stopped by the server"),
//             at the last commit: every saved gain kept, nothing past it written, the fault row gone
//   VIEWED  ★ THE HUNT VIEWED: the player's own settle reports too (and answers its error as before, index.ts); a poll at once
//             counts nothing (one count per 25 s whichever door asks; the tick right after it neither); past the gap it
//             counts; at 19 counts past 15 min the viewed poll restarts the world
//   CLEARS  ★ a throw that clears by itself: three counts, then the engine runs again and the tick COMMITS; the next failure
//             starts a new streak at 1 (any commit resets it)
//   WIDE    ★ a widespread failure (3 of 3 open hunts failing): a report past the fuse is HELD (recorded, not counted, nothing
//             restarted or ended); the control, the others not failing, restarts
//   ALIKE   ★ one defect on one ground in a busy game (3 failing of 43 open, under the 10 %): HELD, nothing restarted; a Leave that
//             pended through 15 min of it lands; the control, three unrelated failures (other grounds, other codes), restarts
//   STARVED ★ a throw whose ladder the body's OTHER hunts' engine time stopped is not counted; one that spent the budget alone is
//   VALUE   ★ a commit the database refused for a value (22003) is tried once, never in halves, and counted
//   UNREAD  ★ a hunt whose very read throws (no instance in hand) costs only itself: the hunt behind it settles in the same fire. Nothing
//             caught it broken (2026-12-23, tick.js's catch around settleHunt taken out: ten world-tick and hunt guards stayed green)
//   RETRY   ★ a transient database error (57014, a statement timeout) is a clean retry: never counted, the party skipped this
//             fire, the player door's error carries its code
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { isMain } from './_is-main.mjs';

const { ROOT, UIDS, STRONG, loadEdge, pinDice, hunter, character, one, q, inTx, makeExec, groundsOf, snapshot, canon, firstDiff } = HARNESS;
const MUTATE = process.argv.includes('--mutate');
const FN = join('supabase', 'functions', 'hr-accrue');
const PLANT_FROM = 'export function accrueHunt(inp) {\n';
const PLANT_TO = PLANT_FROM + "  { const f = globalThis.__HR_ENGINE_FAULT__; if (typeof f === 'function') f(inp); }\n";
const FAULT_MSG = 'planted fault';
const idem = () => crypto.randomUUID();
const fakeClock = (per) => { let t = 0; return () => (t += per); };
const uidOf = (i) => '00000000-0000-4000-8000-0000fa17e0' + String(i).padStart(2, '0');
const poison = (pred) => { globalThis.__HR_ENGINE_FAULT__ = (inp) => { if (!pred || pred(inp)) throw new Error(FAULT_MSG); }; };
const cure = () => { delete globalThis.__HR_ENGINE_FAULT__; };

/* A solo hunter on its own instance, entered and backdated like the harness's hunter (`behindS` behind, 100 s: due). */
async function soloNeighbour(db, M, i, behindS = 100) {
  const uid = uidOf(i);
  await character(db, M, uid, STRONG);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  const e = await one(db, `select public.hr_hunt_enter(0, 'mill_cellar', $1::jsonb, 0, null, $2::uuid)`, [JSON.stringify(STRONG.bag), idem()]);
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  if (!e || e.ok !== true) throw new Error('enter refused: ' + JSON.stringify(e));
  const t = `date_trunc('second', now() - make_interval(secs => ${Number(behindS)}))`;
  await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [e.session.id]);
  const inst = await one(db, 'select instance_id from public.hunt_sessions where id = $1', [e.session.id]);
  await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [inst]);
  return { uid, sid: e.session.id, inst };
}
const selOf = async (db, sids) => q(db, `select user_id::text as user_id, slot, id::text as session_id from public.hunt_sessions
  where id = any ($1::uuid[]) and ended_at is null order by user_id`, [sids]);
const tickBody = (hunts) => ({ op: 'tick', roster: [], cadence_ms: 10000, flush_ms: 90000, hunts });
async function tick(db, M, sids, o = {}) {
  await db.query('update public.hr_tick_config set enabled = true where id');
  const r = await M.TK.runTick({ exec: o.exec || makeExec(db), grounds: groundsOf(M), body: tickBody(await selOf(db, sids)),
    engineBudgetMs: o.budgetMs ?? 1e9, engineClock: o.clock || fakeClock(100) });
  return r.body.hunts || {};
}
const faultRow = (db, inst) => q(db, 'select n, stage, held, code, extract(epoch from now() - first_at)::int as age from public.hunt_instance_faults where instance_id = $1', [inst]).then((r) => r[0] || null);
/* the 25 s between two reports, and `firstBack` more on the streak's start */
const later = (db, inst, firstBack = 26) => db.query(`update public.hunt_instance_faults set counted_at = counted_at - interval '26 seconds',
  first_at = first_at - make_interval(secs => $2), seen_at = now() where instance_id = $1`, [inst, firstBack]);
const instOf = (db, inst) => q(db, `select world is null as no_world, world_swing::bigint as swing, floor(extract(epoch from settled_to) * 1000)::bigint as to_ms
  from public.hunt_instances where id = $1`, [inst]).then((r) => r[0]);
const seatsOf = (db, sids) => q(db, `select id::text as id, ended_at is not null as ended, end_reason, forfeit, floor(extract(epoch from settled_to) * 1000)::bigint as to_ms
  from public.hunt_sessions where id = any ($1::uuid[]) order by user_id`, [sids]);
/* what a hunt pays, as committed: the end returns the bag and closes the session, and pays nothing */
const kept = (s) => canon({ skills: s.skills, level_xp: s.level_xp, gold: s.gold, tally: s.tally, death_xp: s.death_xp, deaths: s.deaths });

const ARMS = {
  CHARGE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }, { ...STRONG }] });
    const nb = await soloNeighbour(db, M, 1);
    poison((inp) => inp.instance.id === h.inst);
    try {
      const r = await tick(db, M, [...h.sids, nb.sid], { clock: fakeClock(100) });
      const runs = 1 + M.HS.HUNT_MAX_DEGRADE;
      if (r.refused !== 1 || r.settled !== 1 || r.nothing !== 3 || (r.reasons || {}).instance_faulted !== 3) {
        problems.push(`the body answered ${JSON.stringify(r)}; want the party refused once, its three others nothing instance_faulted, the neighbour settled`);
      }
      if (r.engine_ms !== (runs + 1) * 100 || r.engine_max_ms !== 100) {
        problems.push(`the body charged engine_ms ${r.engine_ms} (max ${r.engine_max_ms}); want ${(runs + 1) * 100}: the party's ${runs} throwing runs and the neighbour's one, each 100 ms`);
      }
      if (!r.refusals || r.refusals['error:' + FAULT_MSG] !== 1 || Object.keys(r.refusals).length !== 1) problems.push(`hunts.refusals is ${JSON.stringify(r.refusals)}; want { "error:${FAULT_MSG}": 1 } (the skipped members and the neighbour are no refusal)`);
      const f = await faultRow(db, h.inst);
      if (!f || f.n !== 1 || f.code !== 'throw:planted_fault') problems.push(`the party's fault row is ${JSON.stringify(f)}; want n 1, code throw:planted_fault (the tick door reported it)`);
      if (await faultRow(db, nb.inst)) problems.push('the neighbour, which settled, has a fault row');
    } finally { cure(); }
    return problems;
  }),

  HALVE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG });
    const before = await instOf(db, h.inst);
    poison((inp) => inp.window.toMs - inp.window.fromMs > 40000);
    try {
      const r = await tick(db, M, [h.sid]);
      const after = await instOf(db, h.inst);
      const moved = Number(after.to_ms) - Number(before.to_ms);
      if (r.settled !== 1 || r.refused) problems.push(`an engine that throws past 40 s answered ${JSON.stringify(r)}; want the halved window settled`);
      if (!(moved > 0 && moved <= 40000)) problems.push(`the instance moved ${moved} ms; want a halved window under 40 s committed (the part before the fault)`);
      if (await faultRow(db, h.inst)) problems.push('a settle that committed left a fault row');
    } finally { cure(); }
    return problems;
  }),

  NEVER: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }, { ...STRONG }] });
    /* one healthy fire first: a world and gains are saved */
    const r0 = await tick(db, M, h.sids);
    if (r0.settled !== 1) return [`CONTROL: the healthy fire answered ${JSON.stringify(r0)}`];
    const saved = await instOf(db, h.inst);
    if (saved.no_world) return ['CONTROL: the healthy commit stored no world'];
    const snaps0 = await Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i])));
    /* the second member presses Leave: pending, it waits for a settle */
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UIDS[1]]);
    const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
    await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
    if (!lv || lv.ok !== true) return [`CONTROL: the Leave was refused ${JSON.stringify(lv)}`];
    poison();
    try {
      for (let i = 0; i < 20; i++) { await tick(db, M, h.sids); await later(db, h.inst); }
      let f = await faultRow(db, h.inst);
      let seats = await seatsOf(db, h.sids);
      if (!f || f.n !== 20 || f.stage !== 0) problems.push(`after 20 fires in ${f && f.age} s the fault row is ${JSON.stringify(f)}; want n 20, stage 0 (the 15 min not yet passed)`);
      if (seats.some((s) => s.ended) || (await instOf(db, h.inst)).no_world) problems.push('the fuse acted before 15 min had passed');
      /* past 15 min: the next count blows it */
      await db.query("update public.hunt_instance_faults set first_at = now() - interval '16 minutes' where instance_id = $1", [h.inst]);
      await tick(db, M, h.sids);
      const rs = await instOf(db, h.inst);
      f = await faultRow(db, h.inst);
      seats = await seatsOf(db, h.sids);
      if (!rs.no_world || rs.to_ms !== saved.to_ms || rs.swing !== saved.swing) problems.push(`at the fuse the instance is ${JSON.stringify(rs)}; want the world restarted (null) at the saved ${JSON.stringify(saved)}`);
      if (!f || f.stage !== 1 || f.n !== 0) problems.push(`after the restart the fault row is ${JSON.stringify(f)}; want stage 1, n 0`);
      const leaver = seats.find((s) => s.id === h.sids[1]);
      if (!leaver || !leaver.ended || leaver.end_reason !== 'left' || leaver.forfeit !== true) problems.push(`the member whose Leave pended is ${JSON.stringify(leaver)}; want ended left, forfeit, at the fuse`);
      if (seats.filter((s) => s.ended).length !== 1) problems.push(`${seats.filter((s) => s.ended).length} seats ended at the restart; want only the leaver`);
      /* the restarted world fails too: 20 more and 15 min end the hunt from its last commit */
      for (let i = 0; i < 20; i++) { await tick(db, M, h.sids); await later(db, h.inst); }
      if ((await seatsOf(db, h.sids)).filter((s) => s.ended).length !== 1) problems.push('stage 1 ended a seat before its own 15 min');
      await db.query("update public.hunt_instance_faults set first_at = now() - interval '16 minutes' where instance_id = $1", [h.inst]);
      const rEnd = await tick(db, M, h.sids);
      seats = await seatsOf(db, h.sids);
      const rest = seats.filter((s) => s.id !== h.sids[1]);
      if (!rest.every((s) => s.ended && s.end_reason === 'server' && s.forfeit === true && s.to_ms === saved.to_ms)) {
        problems.push(`at the second fuse the other seats are ${JSON.stringify(rest)}; want ended server, forfeit, at the saved ${saved.to_ms}`);
      }
      if (!(rEnd.ended >= 1)) problems.push(`the ending fire's summary counted ${rEnd.ended} ended`);
      if (await faultRow(db, h.inst)) problems.push('the fault row outlived the hunt');
      const snaps1 = await Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i])));
      for (let i = 0; i < 4; i++) {
        if (kept(snaps1[i]) !== kept(snaps0[i])) problems.push(`member ${i}'s saved hero moved at the end ${firstDiff(kept(snaps1[i]), kept(snaps0[i]))}`);
      }
      const rows = await q(db, `select count(*)::int as n, coalesce(sum(coalesce(gold, 0)), 0)::int as g from public.player_ledger
        where session_id = any ($1::uuid[]) and kind = 'hunt' and intent = 'window_forfeit' and meta->>'code' = 'engine_fault'`, [h.sids]);
      if (rows[0].n !== 4 || rows[0].g !== 0) problems.push(`the end journalled ${rows[0].n} window_forfeit rows (gold ${rows[0].g}); want 4 at gold 0`);
      const words = await import(pathToFileURL(join(ROOT, 'src', 'hunt-view', 'summary-model.js')).href);
      if (!/^The game had to stop this hunt\. /.test(words.endWords('server', true)) || !/^You left the hunt\. /.test(words.endWords('left', true))) {
        problems.push(`the summary reads "${words.endWords('server', true)}" / "${words.endWords('left', true)}" for the two ends`);
      }
    } finally { cure(); }
    return problems;
  }),

  VIEWED: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG });
    if ((await tick(db, M, [h.sid])).settled !== 1) return ['CONTROL: the healthy fire did not settle'];
    const view = () => M.HS.settleHunt({ exec: makeExec(db), user: UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true, live: true,
      grounds: groundsOf(M), budget: M.HS.engineBudget(1e9, fakeClock(100)) });
    const thrown = async () => { try { await view(); return null; } catch (e) { return e; } };
    poison();
    try {
      const e1 = await thrown();
      if (!e1 || !String(e1.message).includes(FAULT_MSG)) problems.push(`the viewed settle answered ${e1 ? e1.message : 'without an error'}; want its error, as index.ts always answered it`);
      let f = await faultRow(db, h.inst);
      if (!f || f.n !== 1) problems.push(`the viewed settle's report left ${JSON.stringify(f)}; want n 1`);
      await thrown();
      await thrown();
      await tick(db, M, [h.sid]);
      f = await faultRow(db, h.inst);
      if (!f || f.n !== 1) problems.push(`three more asks inside 25 s (two polls and the tick) left n ${f && f.n}; want 1: polling never speeds the fuse`);
      await later(db, h.inst);
      await thrown();
      f = await faultRow(db, h.inst);
      if (!f || f.n !== 2) problems.push(`a viewed poll past the gap left n ${f && f.n}; want 2`);
      await db.query(`update public.hunt_instance_faults set n = 19, first_at = now() - interval '16 minutes', counted_at = now() - interval '30 seconds'
        where instance_id = $1`, [h.inst]);
      await thrown();
      const rs = await instOf(db, h.inst);
      f = await faultRow(db, h.inst);
      if (!rs.no_world || !f || f.stage !== 1) problems.push(`the viewed poll at the fuse left the world ${rs.no_world ? 'null' : 'standing'} and ${JSON.stringify(f)}; want restarted, stage 1`);
    } finally { cure(); }
    return problems;
  }),

  CLEARS: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG });
    poison();
    try {
      for (let i = 0; i < 3; i++) { await tick(db, M, [h.sid]); await later(db, h.inst); }
      const f3 = await faultRow(db, h.inst);
      if (!f3 || f3.n !== 3) problems.push(`three failed fires left ${JSON.stringify(f3)}; want n 3`);
      cure();
      const r = await tick(db, M, [h.sid]);
      if (r.settled !== 1) problems.push(`the cleared engine's fire answered ${JSON.stringify(r)}; want settled`);
      poison();
      await tick(db, M, [h.sid]);
      const f = await faultRow(db, h.inst);
      if (!f || f.n !== 1 || f.stage !== 0) problems.push(`the next failure after a commit left ${JSON.stringify(f)}; want a new streak at n 1`);
    } finally { cure(); }
    return problems;
  }),

  WIDE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const first = await hunter(db, M, { ...STRONG });
    const hs = [{ sid: first.sid, inst: first.inst }, await soloNeighbour(db, M, 1, 1500), await soloNeighbour(db, M, 2, 1500)];
    if ((await tick(db, M, hs.map((x) => x.sid))).settled !== 3) return ['CONTROL: the healthy fire did not settle all three'];
    poison();
    try {
      await tick(db, M, hs.map((x) => x.sid));
      for (const x of hs) {
        await db.query(`update public.hunt_instance_faults set n = 19, first_at = now() - interval '16 minutes', counted_at = now() - interval '30 seconds',
          seen_at = now() where instance_id = $1`, [x.inst]);
      }
      await db.query('savepoint wide');
      await tick(db, M, [hs[0].sid]);
      const f = await faultRow(db, hs[0].inst);
      const i0 = await instOf(db, hs[0].inst);
      if (!f || f.n !== 19 || !(f.held >= 1) || i0.no_world) problems.push(`with 3 of 3 hunts failing the report left ${JSON.stringify(f)}, world ${i0.no_world ? 'restarted' : 'kept'}; want held: n 19, nothing restarted`);
      if ((await seatsOf(db, hs.map((x) => x.sid))).some((s) => s.ended)) problems.push('a held report ended a hunt');
      await db.query('rollback to savepoint wide');
      /* the control: the other two have not failed for 10 minutes */
      await db.query("update public.hunt_instance_faults set seen_at = now() - interval '10 minutes' where instance_id = any ($1::uuid[])", [[hs[1].inst, hs[2].inst]]);
      await tick(db, M, [hs[0].sid]);
      if (!(await instOf(db, hs[0].inst)).no_world) problems.push('CONTROL: one hunt failing alone was not restarted at its fuse');
    } finally { cure(); }
    return problems;
  }),

  RETRY: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
    const base = makeExec(db);
    const busy = async (text, params) => {
      if (String(text).includes('hr_hunt_apply_instance(')) throw Object.assign(new Error('canceling statement due to statement timeout'), { code: '57014' });
      return base(text, params);
    };
    const r = await tick(db, M, h.sids, { exec: busy });
    if (r.refused !== 1 || (r.reasons || {})['db_retry:57014'] !== 1 || (r.reasons || {}).instance_faulted !== 1) {
      problems.push(`a statement timeout answered ${JSON.stringify(r)}; want one db_retry:57014 refusal and the other member skipped`);
    }
    if (await faultRow(db, h.inst)) problems.push('a transient error was counted against the hunt');
    let err = null;
    try {
      await M.HS.settleHunt({ exec: busy, user: UIDS[0], slot: 0, mode: 'settle', bucket: null, project: true, live: true, grounds: groundsOf(M) });
    } catch (e) { err = e; }
    if (!err || err.code !== '57014' || M.EF.dbRetryCode(err) !== '57014') problems.push(`the player door's transient error is ${err && err.code}; want 57014, a clean retry`);
    if (await faultRow(db, h.inst)) problems.push('the player door counted a transient error');
    return problems;
  }),

  ALIKE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const first = await hunter(db, M, { ...STRONG });
    const hs = [{ sid: first.sid, inst: first.inst }, await soloNeighbour(db, M, 1, 1500), await soloNeighbour(db, M, 2, 1500)];
    if ((await tick(db, M, hs.map((x) => x.sid))).settled !== 3) return ['CONTROL: the healthy fire did not settle all three'];
    /* 40 more open hunts that fail nothing: rows only (no account behind them), never settled here */
    await db.query(`insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at)
      select ('00000000-0000-4000-9000-0000fa18' || lpad(g::text, 4, '0'))::uuid, 'mill_cellar', 'solo', now(), now() from generate_series(1, 40) g`);
    await db.query('set local session_replication_role = replica');
    await db.query(`insert into public.hunt_sessions
      select (jsonb_populate_record(s, jsonb_build_object('id', gen_random_uuid(), 'instance_id', i.id, 'user_id', i.id))).*
        from public.hunt_sessions s, public.hunt_instances i where s.id = $1 and i.id::text like '00000000-0000-4000-9000-0000fa18%'`, [hs[0].sid]);
    await db.query('set local session_replication_role = origin');
    poison();
    try {
      await tick(db, M, hs.map((x) => x.sid));
      for (const x of hs) {
        await db.query(`update public.hunt_instance_faults set n = 19, first_at = now() - interval '16 minutes', counted_at = now() - interval '30 seconds',
          seen_at = now() where instance_id = $1`, [x.inst]);
      }
      await db.query('savepoint alike');
      await tick(db, M, [hs[0].sid]);
      let f = await faultRow(db, hs[0].inst);
      if (!f || f.n !== 19 || !(f.held >= 1) || (await instOf(db, hs[0].inst)).no_world) problems.push(`3 of 43 hunts failing on one ground left ${JSON.stringify(f)}; want held: n 19, nothing restarted`);
      /* held past the fuse's count and time, with a Leave pending: it lands, the other two hunt on */
      await db.query("update public.hunt_instance_faults set failing_at = now() - interval '16 minutes' where instance_id = any ($1::uuid[])", [hs.map((x) => x.inst)]);
      await db.query("update public.hunt_sessions set leave_at = now() + interval '30 seconds' where id = $1", [hs[0].sid]);
      await tick(db, M, hs.map((x) => x.sid));
      const seats = await seatsOf(db, hs.map((x) => x.sid));
      const lv = seats.find((s) => s.id === hs[0].sid);
      if (!lv.ended || lv.end_reason !== 'left' || seats.filter((s) => s.ended).length !== 1) problems.push(`a Leave held for 16 min left ${JSON.stringify(seats)}; want only the leaver ended, left`);
      await db.query('rollback to savepoint alike');
      /* the control: the other two fail elsewhere for other reasons */
      await db.query(`update public.hunt_instances set hunt_id = (select min(hunt_id) from public.hr_hunt_grounds where hunt_id <> 'mill_cellar') where id = any ($1::uuid[])`, [[hs[1].inst, hs[2].inst]]);
      await db.query("update public.hunt_instance_faults set code = 'throw:other' where instance_id = any ($1::uuid[])", [[hs[1].inst, hs[2].inst]]);
      await tick(db, M, [hs[0].sid]);
      f = await faultRow(db, hs[0].inst);
      if (!(await instOf(db, hs[0].inst)).no_world) problems.push(`CONTROL: three unrelated failures of 43 left ${JSON.stringify(f)}; want this one restarted at its fuse`);
    } finally { cure(); }
    return problems;
  }),

  STARVED: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG });
    const nb = await soloNeighbour(db, M, 1);
    await db.query('update public.hr_tick_config set enabled = true where id');
    poison((inp) => inp.instance.id === h.inst);
    const fire = async (sids, budgetMs) => {
      const sels = await selOf(db, sids);
      const hunts = sids.map((sid) => sels.find((s) => s.session_id === sid));
      return (await M.TK.runTick({ exec: makeExec(db), grounds: groundsOf(M), body: tickBody(hunts), engineBudgetMs: budgetMs, engineClock: fakeClock(100) })).body.hunts || {};
    };
    try {
      /* the neighbour runs first and spends 100 of 150 ms; the failing hunt's first run ends the budget */
      const r = await fire([nb.sid, h.sid], 150);
      if (r.settled !== 1 || r.refused !== 1) problems.push(`the starved body answered ${JSON.stringify(r)}; want the neighbour settled, the other refused`);
      const f = await faultRow(db, h.inst);
      if (f) problems.push(`a ladder the other hunts' engine time stopped left ${JSON.stringify(f)}; want nothing counted`);
      const r2 = await fire([h.sid], 100);
      const f2 = await faultRow(db, h.inst);
      if (!f2 || f2.n !== 1) problems.push(`a settle that spent the whole budget alone (${JSON.stringify(r2)}) left ${JSON.stringify(f2)}; want n 1`);
    } finally { cure(); }
    return problems;
  }),

  UNREAD: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG });
    const nb = await soloNeighbour(db, M, 1);
    const base = makeExec(db);
    const sels = await selOf(db, [h.sid, nb.sid]);
    if (sels.length !== 2 || sels[0].session_id !== h.sid) problems.push(`CONTROL: the unread hunt is not first in the body: ${JSON.stringify(sels)}`);
    const who = sels[0].user_id;
    const r = await tick(db, M, [h.sid, nb.sid], { exec: async (text, params) => {
      if ((params || []).some((p) => String(p).includes(who))) throw new Error('planted: this hunt cannot be read');
      return base(text, params);
    } });
    if (r.settled !== 1 || r.refused !== 1) problems.push(`a body whose first hunt cannot be read answered ${JSON.stringify(r)}; want it refused and the next one settled`);
    return problems;
  }),

  VALUE: async (db, M) => inTx(db, async () => {
    const problems = [];
    const h = await hunter(db, M, { ...STRONG });
    const base = makeExec(db);
    let tries = 0;
    const r = await tick(db, M, [h.sid], { exec: async (text, params) => {
      if (String(text).includes('hr_hunt_apply_instance(')) { tries++; throw Object.assign(new Error('integer out of range'), { code: '22003' }); }
      return base(text, params);
    } });
    const f = await faultRow(db, h.inst);
    if (tries !== 1 || r.refused !== 1) problems.push(`a refused value was committed ${tries} times (${JSON.stringify(r)}); want one try, never halves`);
    if (!f || f.n !== 1 || f.code !== 'db:22003:integer_out_of_range') problems.push(`a refused value left ${JSON.stringify(f)}; want n 1, code db:22003:integer_out_of_range`);
    return problems;
  }),
};

/* the shipped edge, src/core and src/data copied, the engine's one test seam planted, and the mutant's own text */
function plantedRoot(mutant) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-hef-'));
  for (const d of ['src/core', 'src/data', FN]) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
  cpSync(join(ROOT, 'src/build-info.js'), join(dir, 'src/build-info.js'));
  const edit = (file, from, to) => {
    const p = join(dir, file);
    const src = readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
    if (src.split(from).length !== 2) throw new Error(`anchor not found exactly once in ${file}: ${from.slice(0, 80)}`);
    writeFileSync(p, src.replace(from, () => to));
  };
  edit(join(FN, 'accrue-hunt.js'), PLANT_FROM, PLANT_TO);
  if (mutant && mutant.file) edit(mutant.file, mutant.from, mutant.to);
  return dir;
}

async function runArms(root, db, only) {
  const M = await loadEdge(root);
  M.EF = await import(pathToFileURL(join(root, FN, 'edge-faults.js')).href);
  const out = {};
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { out[name] = await arm(db, M); } catch (e) { out[name] = [`threw: ${String(e && e.stack || e).slice(0, 600)}`]; } finally { cure(); }
  }
  return out;
}

const HS = join(FN, 'hunt-settle.js');
const TK = join(FN, 'tick.js');
const MUTANTS = [
  { arm: 'CHARGE', name: 'a throwing engine run is not charged to the budget (finding 2)', file: HS, from: '      if (!ahead) charge(budget, ms);\n', to: '' },
  { arm: 'CHARGE', name: 'a faulted party\'s other members run again in the same body', file: TK,
    from: '      if (Array.isArray(v.faultCovers)) for (const c of v.faultCovers) faulted.add(c);\n', to: '' },
  { arm: 'CHARGE', name: 'the tick answer carries no refusals by reason (the alarm reads hunts.refusals)', file: TK, from: "      if (k === 'refused') {", to: '      if (false) {' },
  { arm: 'NEVER', name: 'THE BUG: a failed settle is never reported (the hunt freezes)', file: HS, from: '  if (!v || !v.fault) return v;\n', to: '  return v;\n' },
  { arm: 'HALVE', name: 'a throw is answered at once, never laddered (the part before the fault is lost)', file: HS,
    from: "      if (shorter('engine_fault', null)) throw thrown;", to: '      throw thrown;' },
  { arm: 'STARVED', name: 'a budget the body\'s other hunts spent counts against this one', file: HS,
    from: '  const starved = () => budgetSpent(budget) && ownMs < budget.limitMs;', to: '  const starved = () => false;' },
  { arm: 'STARVED', name: 'a settle that spent the whole budget alone is never counted (it freezes)', file: HS,
    from: '  const starved = () => budgetSpent(budget) && ownMs < budget.limitMs;', to: '  const starved = () => budgetSpent(budget);' },
  { arm: 'UNREAD', name: 'a hunt that cannot be read ends the fire for every hunt behind it', file: TK,
    from: "        v = { outcome: 'refused', reason: (dbRetryCode(e) ?", to: "        throw e; v = { outcome: 'refused', reason: (dbRetryCode(e) ?" },
  { arm: 'VALUE', name: 'a refused value is paid in halves', file: HS, from: ' || dbDataCode(e) ||', to: ' ||' },
  { arm: 'RETRY', name: 'a transient database error is counted against the hunt', file: HS,
    from: '  return retry || skew ? { ...v, faultCovers: coversOf(plan) } : faultMark(', to: '  return false ? { ...v, faultCovers: coversOf(plan) } : faultMark(' },
];
const FAULT_FN = 'public.hr_hunt_engine_fault(uuid,bigint,bigint,text,text)';
const DB_MUTANTS = [
  { arm: 'VIEWED', name: 'no gap: every poll counts (polling speeds the fuse)',
    find: '  if v_f.counted_at is not null and v_f.counted_at > now() - c_gap then', replace: '  if false then' },
  { arm: 'CLEARS', name: 'a commit does not reset the streak',
    find: '  if not found or v_f.anchor_to is distinct from v_i.settled_to or v_f.anchor_swing <> v_i.world_swing then', replace: '  if not found then' },
  { arm: 'NEVER', name: 'the fuse ends the hunt without restarting the world first', find: '  elsif v_f.stage = 0 and v_i.world is not null then', replace: '  elsif false then' },
  { arm: 'NEVER', name: 'the fuse ignores its 15 minutes', find: '  if v_f.n < c_need or v_f.first_at > now() - c_span then', replace: '  if v_f.n < c_need then' },
  { arm: 'NEVER', name: 'a pending Leave waits past the blown fuse', find: '  if v_f.stage = 0 then\n    for v_s in', replace: '  if false then\n    for v_s in' },
  { arm: 'WIDE', name: 'no hold: a widespread failure ends hunts', find: '  if v_alike + 1 >= c_wide_n or (v_wide + 1 >= c_wide_n and', replace: '  if false and (true and' },
  { arm: 'ALIKE', name: 'the hold reads only the share of open hunts (Security S-121 change 1)', find: '  if v_alike + 1 >= c_wide_n or (', replace: '  if (' },
  { arm: 'ALIKE', name: 'any three failing hunts are held, alike or not', find: '(where i.hunt_id = v_i.hunt_id or f.code = p_code)', replace: '(where true)' },
  { arm: 'ALIKE', name: 'a held hunt locks its leaver in', find: '    if v_f.stage = 0 and v_f.n + v_f.held >= c_need', replace: '    if false and v_f.n + v_f.held >= c_need' },
];

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) {
    console.error(`✗ the chain would not replay: ${String(e.message).slice(0, 600)}`);
    process.exit(1);
  }
  await pinDice(db);
  if (MUTATE) {
    let bad = 0;
    for (const m of MUTANTS) {
      let dir = null;
      try {
        dir = plantedRoot(m);
        const res = await runArms(dir, db, [m.arm]);
        if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: ${m.name}`);
        else { console.error(`✗ ${m.arm} stayed GREEN on: ${m.name}`); bad++; }
      } catch (e) { console.error(`✗ mutant "${m.name}": ${e.message}`); bad++; } finally { if (dir) rmSync(dir, { recursive: true, force: true }); }
    }
    const dir = plantedRoot(null);
    try {
      for (const m of DB_MUTANTS) {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [FAULT_FN])).split(String.fromCharCode(13)).join('');
        if (def.split(m.find).length !== 2) { console.error(`✗ db mutant "${m.name}": anchor not found exactly once`); bad++; continue; }
        await db.exec(def.replace(m.find, () => m.replace));
        try {
          const res = await runArms(dir, db, [m.arm]);
          if (res[m.arm] && res[m.arm].length) console.log(`✓ ${m.arm} goes red on: [sql] ${m.name}`);
          else { console.error(`✗ ${m.arm} stayed GREEN on: [sql] ${m.name}`); bad++; }
        } finally { await db.exec(def); }
      }
    } finally { rmSync(dir, { recursive: true, force: true }); }
    const n = MUTANTS.length + DB_MUTANTS.length;
    console.log(bad ? `hunt-engine-fault --mutate: ${bad} of ${n} mutant(s) survived` : `hunt-engine-fault --mutate: all ${n} mutants caught`);
    process.exit(bad ? 1 : 0);
  }
  const dir = plantedRoot(null);
  let res;
  try { res = await runArms(dir, db, null); } finally { rmSync(dir, { recursive: true, force: true }); }
  let bad = 0;
  for (const [name, problems] of Object.entries(res)) {
    if (problems.length) { bad++; for (const p of problems) console.error(`✗ ${name}: ${p}`); } else console.log(`✓ ${name}`);
  }
  console.log(bad ? `hunt-engine-fault: ${bad} arm(s) red` : `hunt-engine-fault: all ${Object.keys(res).length} arms green`);
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) main();
