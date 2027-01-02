#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/stamina-to-work.mjs — WHEN THE STAMINA IS SPENT, THE HERO GOES BACK TO ITS LAST TOWN JOB (systems audit item 7, 2026-12-22).
// supabase/migrations/1575-stamina-to-work.sql, 1795-party-stamina-to-work.sql, src/shell/hunt-after.js, src/data/text/away.js.
//
//   node tests/stamina-to-work.mjs              the guard (the replayed chain, the real engine, the real client modules)
//   node tests/stamina-to-work.mjs --arm=closed one arm
//   node tests/stamina-to-work.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
// ci-step: db-replay-14 | Stamina to work - a hero out of stamina goes back to its last town job, once, for no more gold
// ci-run: node tests/stamina-to-work.mjs
// ci-run: node tools/mutant-gate.mjs node tests/stamina-to-work.mjs --mutate
// mutant-anchors: supabase/migrations/1575-stamina-to-work.sql supabase/migrations/1795-party-stamina-to-work.sql src/shell/hunt-after.js
//
//   SW-CLOSED  THE BROWSER CLOSED: a hero works a job to its end, hunts, and the world tick's engine ends the hunt on stamina. The after-hunt
//              sweep starts the same job, at most as many sets, for at most that job's fee; a second sweep starts nothing
//   SW-VIEWED  THE HUNT VIEWED: the real client (CharacterSession, hunt-after.js) offers the last job by name before the hunt, says what comes
//              after while it runs, and says the hero went back to work once the sweep ran
//   SW-PARTY   two own heroes in one party, one with a last job and one that never worked: the hunt ends on stamina, the first goes back to its
//              job and the second waits in town
//   SW-MATES   four own heroes set to All come home, and ONE runs out of stamina, the browser closed: the two it sent home, seated before and after it,
//              go back to their own jobs too, once each, and the one set to wait waits. The hunt page of a hero sent home says so. (Live, 2026-12-23:
//              only the hero that ran out went; the others stood in town 8 to 14 hours)
//   SW-CAUSE   a companion's stamina or hours are the only ends that send the others to work, whichever hero the settle answers first
//   SW-ENDS    every other end that sends a hero home leaves it in town; so does a hero set to wait, one that moved first, a dearer job, one
//              whose materials are gone and one past the workstation tier the account owns
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const ROOT = H.ROOT;
const THICKET = 'meadowbrook_thicket', FOOD = 'cooked_shrimp', JOB = 'ore_b0', JOB_NAME = 'Mine Copper Ore', SETS = 2;
const [A] = H.UIDS;
const idem = () => crypto.randomUUID();
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await asUser(db, uid);
  try { return await one(db, sql, params); } finally { await asUser(db, ''); }
}
const openOf = (db, uid) => q(db, 'select slot, hunt_id, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid]);
const lastOf = (db, uid, slot) => q(db, `select id, hunt_id, end_reason, after_done from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is not null
  order by entered_at desc, id limit 1`, [uid, slot]).then((r) => r[0] || null);
const sweep = (db) => db.query('select public.hr_hunt_after_sweep(50)');
/* An account's heroes in slots 0..n-1, named, idle, each with some food, a full hunting day. */
const NAMES = ['Wren', 'Bryn', 'Tess', 'Dorn'];
async function heroes(db, uid, n) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name`, [uid, NAMES[0]]);
  for (let s = 0; s < n; s++) {
    await asUser(db, uid);
    const c = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!c || c.ok !== true) throw new Error('hero ' + s + ' refused: ' + JSON.stringify(c));
    if (s === 0 && n > 1) await ownHeroSlots((sql, p) => db.query(sql, p), uid, n - 1);
    const named = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[s], idem()]);
    if (!named || named.ok !== true) throw new Error('hero ' + s + ' name refused: ' + JSON.stringify(named));
  }
  await asUser(db, '');
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = $1", [uid]);
  await db.query('delete from public.player_inventory where user_id = $1', [uid]);
  for (let s = 0; s < n; s++) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 40)', [uid, s, FOOD]);
}
/* `slot` at Level `lv`, `short` XP under the next Level (0: exactly at it) */
const levelTo = (db, uid, slot, lv, short = 0) => db.query(`update public.player_state set level_xp = public.hr_char_xp_for_level($3) - $4 where user_id = $1 and slot = $2`,
  [uid, slot, short ? lv + 1 : lv, short]);
const enter = (db, uid, slot, hunt) => as(db, uid, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [slot, hunt, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
const nowMs = async (db) => Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::text'));
/* Every open hunt of `uid` arrived `minutes` ago with `staminaMs` of stamina from then. */
async function backdate(db, uid, minutes, staminaMs) {
  const t = `date_trunc('second', now() - make_interval(mins => ${Number(minutes)}))`;
  for (const s of await q(db, 'select id, slot, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null', [uid])) {
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.id]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.instance_id]);
    await db.query(`update public.player_state set stamina_ms = $3, stamina_at = ${t} where user_id = $1 and slot = $2`, [uid, s.slot, staminaMs]);
  }
}
/* THE WORLD TICK, browser closed: the engine settles every open hunt of `uid` to the database's now, until none is open. */
async function tickUntilHome(db, M, uid) {
  const exec = H.makeExec(db);
  const toMs = await nowMs(db);
  for (let pass = 0; pass < 60; pass++) {
    const open = await openOf(db, uid);
    if (!open.length) return;
    for (const s of open) {
      const p = await M.HS.readHuntSettle({ exec, user: uid, slot: s.slot, grounds: {}, atMs: toMs }, 'tick');
      if (p.answer) continue;
      const out = await M.HS.proposeHuntSettle(p, p.toMs, 0);
      if (!out.out.accrued) continue;
      const res = await M.HS.commitHuntSettle(exec, { ...out.commit, project: null });
      if (!res || res.ok !== true) throw new Error('the tick refused: ' + JSON.stringify(res).slice(0, 300));
    }
    await db.query(`delete from public.hr_rate_counters where bucket = 'apply'`);
  }
  throw new Error('HARNESS: the tick never brought every hero home: ' + JSON.stringify(await openOf(db, uid)));
}
/* A reading of one hero's envelope as the client's section readers take it (cs.read). */
const envOf = async (db, uid, slot) => one(db, 'select public.hr_state_of($1, $2)', [uid, slot]);
const csOf = (env, slot) => ({ slot, read: (k) => (env && Object.hasOwn(env, k) ? env[k] : undefined) });

/* `slot` works JOB to its end by the real verbs, an hour before now; answers what it paid. */
async function worked(db, uid, slot, recipe = JOB, sets = SETS) {
  await db.query("update public.hr_flags set enabled = true where key = 'trade_jobs'");
  const quote = await one(db, 'select public.hr_trade_job_quote($1, $2, $3, $4)', [uid, slot, recipe, sets]);
  const fee = Number(quote.work && quote.work.gold !== undefined ? quote.work.gold : quote.fee);
  const r = await as(db, uid, 'select public.hr_trade_job_start($1, $2, $3, $4, $5::uuid)', [slot, recipe, sets, fee, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the job refused: ' + JSON.stringify(r));
  await db.query("update public.trade_jobs set started_at = now() - interval '3 hours', ends_at = now() - interval '2 hours' where user_id = $1 and slot = $2 and settled_at is null", [uid, slot]);
  await db.query('select public.hr_trade_jobs_sweep(500, $1)', [uid]);
  if ((await jobsOf(db, uid, slot)).some((j) => j.open)) throw new Error('HARNESS: the job never finished');
  return fee;
}
const jobsOf = (db, uid, slot) => q(db, 'select recipe, count, fee::int as fee, settled_at is null as open from public.trade_jobs where user_id = $1 and slot = $2 order by started_at desc', [uid, slot]);
const purse = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)::text', [uid]));

/* ── SW-CLOSED ─────────────────────────────────────────────────────────── */
async function closedArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, A, 1);
    await levelTo(db, A, 0, 6);
    const fee = await worked(db, A, 0);
    const r = await enter(db, A, 0, THICKET);
    if (!r || r.ok !== true) throw new Error('HARNESS: the hunt refused: ' + JSON.stringify(r));
    await backdate(db, A, 30, 300000);
    await tickUntilHome(db, M, A);
    const end = await lastOf(db, A, 0);
    if (!end || end.end_reason !== 'stamina') return ['SW-CLOSED HARNESS: the hunt ended ' + JSON.stringify(end)];
    if (!end.after_done || end.after_done.state !== 'pending' || end.after_done.id !== JOB) bad.push('SW-CLOSED the end left ' + JSON.stringify(end.after_done));
    const g0 = await purse(db, A);
    await sweep(db);
    const g1 = await purse(db, A), jobs = await jobsOf(db, A, 0), done = (await lastOf(db, A, 0)).after_done;
    if (jobs.length !== 2 || !jobs[0].open || jobs[0].recipe !== JOB || jobs[0].count > SETS || jobs[0].count < 1) bad.push('SW-CLOSED the sweep left the jobs ' + JSON.stringify(jobs));
    if (g0 - g1 > fee) bad.push(`SW-CLOSED the job took ${g0 - g1} gold, the last one ${fee}`);
    if (!done || done.state !== 'started' || done.kind !== 'trade_job') bad.push('SW-CLOSED the hunt says ' + JSON.stringify(done));
    await sweep(db);
    if ((await jobsOf(db, A, 0)).length !== 2 || await purse(db, A) !== g1) bad.push('SW-CLOSED a second sweep started the job again');
    return bad;
  });
}

/* ── SW-VIEWED ─────────────────────────────────────────────────────────── */
/* ── KG-VIEWED ─────────────────────────────────────────────────────────── */
const CAST = { p_idem: 'uuid', p_slot: 'int', p_line: 'text', p_value: 'text', p_hunt: 'text', p_bag: 'jsonb', p_preset: 'int', p_hours: 'int', p_slots: 'int[]', p_gold: 'bigint' };
function bridge(db, uid) {
  const calls = [];
  const rpc = async (name, args) => {
    calls.push([name, args]);
    if (!/^hr_[a-z0-9_]+$/.test(name)) throw new Error('bridge: ' + name);
    const keys = Object.keys(args || {});
    const sql = 'select public.' + name + '(' + keys.map((k, i) => k + ' => $' + (i + 1) + (CAST[k] ? '::' + CAST[k] : '')).join(', ') + ') as r';
    const vals = keys.map((k) => (CAST[k] === 'jsonb' && args[k] !== null && args[k] !== undefined ? JSON.stringify(args[k]) : args[k]));
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    await asUser(db, uid);
    try { return { ok: true, status: 200, closed: false, body: (await q(db, sql, vals))[0].r }; } finally { await asUser(db, ''); }
  };
  const accrue = async (body) => { calls.push(['hr-accrue', body]); return { ok: false, status: 0, closed: false, error: 'network' }; };
  return { calls, rpc, accrue };
}
async function viewedArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const C = await imp('src/session/character-session.js');
    const HA = await imp('src/shell/hunt-after.js');
    const HS = await imp('src/session/hunt-sections.js');
    await heroes(db, A, 1);
    await levelTo(db, A, 0, 6);
    const cs = new C.CharacterSession({ slot: 0, uid: A, server: bridge(db, A), setTimer: () => 0, clearTimer: () => {}, viewed: true });
    await cs.load();
    const none = HA.afterChoices(cs);
    if (!none || none.options.some((o) => o.value === 'job') || none.picked !== 'wait') bad.push('SW-VIEWED a hero that never worked is offered ' + JSON.stringify(none));
    await worked(db, A, 0);
    await cs.load();
    const ch = HA.afterChoices(cs), row = ch && ch.options.find((o) => o.value === 'job');
    if (!row || row.label !== 'Repeat last job: ' + JOB_NAME || ch.picked !== 'job') bad.push('SW-VIEWED the hunt page offers ' + JSON.stringify(ch));
    await enter(db, A, 0, THICKET);
    await backdate(db, A, 30, 300000);
    await cs.load();
    const plan = HA.thenWords(cs);
    if (!plan.includes(JOB_NAME)) bad.push('SW-VIEWED while it hunts the plan reads ' + JSON.stringify(plan));
    await tickUntilHome(db, M, A);
    await cs.load();
    const ended = HS.huntOf(cs);
    if (!ended || !ended.ended || ended.endReason !== 'stamina') return bad.concat('SW-VIEWED HARNESS: the viewed hunt ended ' + JSON.stringify(ended));
    const going = HA.afterDoneWords(cs, ended.sessionId, NAMES[0]);
    if (going !== `${NAMES[0]} is going back to work. Job: ${JOB_NAME}.`) bad.push('SW-VIEWED before the sweep the page reads ' + JSON.stringify(going));
    await sweep(db);
    await cs.load();
    const went = HA.afterDoneWords(cs, ended.sessionId, NAMES[0]);
    if (went !== `${NAMES[0]} went back to work. Job: ${JOB_NAME}.`) bad.push('SW-VIEWED after the sweep the page reads ' + JSON.stringify(went));
    return bad;
  });
}

/* ── SW-PARTY ──────────────────────────────────────────────────────────── */
async function partyArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, A, 2);
    for (const s of [0, 1]) await levelTo(db, A, s, 6);
    await worked(db, A, 0);
    let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) throw new Error('HARNESS: own invite: ' + JSON.stringify(r));
    r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
    if (!r || r.ok !== true) throw new Error('HARNESS: party start: ' + JSON.stringify(r));
    await backdate(db, A, 30, 300000);
    await tickUntilHome(db, M, A);
    await sweep(db);
    const l0 = await lastOf(db, A, 0), l1 = await lastOf(db, A, 1);
    if (!l0 || l0.end_reason !== 'stamina') return ['SW-PARTY HARNESS: the ends ' + JSON.stringify([l0, l1])];
    if (!(await jobsOf(db, A, 0)).some((j) => j.open && j.recipe === JOB)) bad.push('SW-PARTY the hero with a last job reads ' + JSON.stringify(l0.after_done));
    if ((await jobsOf(db, A, 1)).length || !l1.after_done || l1.after_done.state !== 'waited') bad.push('SW-PARTY the hero that never worked reads ' + JSON.stringify(l1.after_done));
    return bad;
  });
}

/* ── SW-MATES ──────────────────────────────────────────────────────────── */
/* `n` own heroes at Level 6, each back from a job of its own, in one party on the Thicket */
async function company(db, n) {
  await heroes(db, A, n);
  for (let s = 0; s < n; s++) { await levelTo(db, A, s, 6); await worked(db, A, s); }
  for (let s = 1; s < n; s++) {
    const r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
    if (!r || r.ok !== true) throw new Error('HARNESS: own invite: ' + JSON.stringify(r));
  }
}
const setOut = async (db) => {
  const r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: party start: ' + JSON.stringify(r));
};
async function matesArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [], DRY = 2, WAITS = 1;
    const C = await imp('src/session/character-session.js');
    const HA = await imp('src/shell/hunt-after.js');
    const HS = await imp('src/session/hunt-sections.js');
    await company(db, 4);
    await db.query("update public.player_state set after_choice = 'wait' where user_id = $1 and slot = $2", [A, WAITS]);
    await setOut(db);
    await backdate(db, A, 30, 36000000);
    await db.query('update public.player_state set stamina_ms = 300000 where user_id = $1 and slot = $2', [A, DRY]);
    await tickUntilHome(db, M, A);
    const ends = [];
    for (let s = 0; s < 4; s++) ends.push(await lastOf(db, A, s));
    if (ends.some((e, s) => e.end_reason !== (s === DRY ? 'stamina' : 'party_member_left'))) return ['SW-MATES HARNESS: the ends ' + JSON.stringify(ends)];
    const page = async () => {
      const cs = new C.CharacterSession({ slot: 0, uid: A, server: bridge(db, A), setTimer: () => 0, clearTimer: () => {}, viewed: true });
      await cs.load();
      return HA.afterDoneWords(cs, HS.huntOf(cs).sessionId, NAMES[0]);
    };
    const going = await page();
    if (going !== `${NAMES[0]} is going back to work. Job: ${JOB_NAME}.`) bad.push('SW-MATES before the sweep the page of a hero sent home reads ' + JSON.stringify(going));
    await sweep(db);
    await sweep(db);
    for (let s = 0; s < 4; s++) {
      const jobs = await jobsOf(db, A, s), done = (await lastOf(db, A, s)).after_done;
      if (s === WAITS) {
        if (jobs.length !== 1 || !done || done.why !== 'chose_wait') bad.push(`SW-MATES the hero set to wait reads ` + JSON.stringify({ jobs, done }));
      } else if (jobs.length !== 2 || !jobs[0].open || jobs[0].recipe !== JOB || !done || done.state !== 'started') {
        bad.push(`SW-MATES hero ${s} (${ends[s].end_reason}) stands in town: ` + JSON.stringify({ jobs, done }));
      }
    }
    const went = await page();
    if (went !== `${NAMES[0]} went back to work. Job: ${JOB_NAME}.`) bad.push('SW-MATES after the sweep the page of a hero sent home reads ' + JSON.stringify(went));
    return bad;
  });
}

/* ── SW-CAUSE ──────────────────────────────────────────────────────────── */
async function causeArm(db) {
  return H.inTx(db, async () => {
    const bad = [];
    const { RESUME_AFTER_END } = await imp('src/data/hunt-sessions.js');
    await company(db, 2);
    await setOut(db);
    const ids = [];
    for (const s of await q(db, 'select id from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [A])) ids.push(s.id);
    await db.query("update public.hunt_sessions set entered_at = now() - interval '1 hour', hunt_from = now() - interval '1 hour' where id = any($1)", [ids]);
    /* hero 0 ends by `end`; hero 1 is sent home by it. The settle answers `first` before the other is closed, as hr_hunt_apply_instance does */
    const after = async (end, first) => {
      await db.query('savepoint sw');
      try {
        for (const s of first === 0 ? [0, 1] : [1, 0]) {
          const why = s === 0 ? end : 'party_member_left';
          await db.query("select public.hr_hunt_close($1, $2, now() - interval '30 minutes', true)", [ids[s], why]);
          await db.query('select public.hr_hunt_resume($1, $2, $3, $4, 0)', [A, s, ids[s], why]);
        }
        await sweep(db);
        return { open: (await jobsOf(db, A, 1)).some((j) => j.open), done: (await lastOf(db, A, 1)).after_done };
      } finally { await db.query('rollback to savepoint sw'); }
    };
    for (const end of RESUME_AFTER_END) {
      if (end === 'party_member_left' || end === 'party_member_died') continue;
      for (const first of [0, 1]) {
        const got = await after(end, first), want = end === 'stamina' || end === 'hours';
        if (got.open !== want) bad.push(`SW-CAUSE a companion's ${end} (${first === 0 ? 'its own hero' : 'the hero sent home'} answered first) left ` + JSON.stringify(got) + ', want ' + (want ? 'the job' : 'town'));
      }
    }
    return bad;
  });
}

/* ── SW-ENDS ───────────────────────────────────────────────────────────── */
async function endsArm(db) {
  return H.inTx(db, async () => {
    const bad = [];
    const { RESUME_AFTER_END } = await imp('src/data/hunt-sessions.js');
    /* a job's fee is read with Workstations off; the cases under WORK-BENCHES turn them on (2370 leaves the chain with them on) */
    await db.query("update public.hr_flags set enabled = false where key = 'work_benches'");
    await heroes(db, A, 1);
    await levelTo(db, A, 0, 6);
    await worked(db, A, 0);
    /* one hunt that ended two minutes ago by `end`, then the sweep; `before` changes the world between the two */
    const after = async (end, before = null) => {
      await db.query('savepoint sw');
      try {
        const r = await enter(db, A, 0, THICKET);
        if (!r || r.ok !== true) throw new Error('HARNESS: the hunt refused: ' + JSON.stringify(r));
        const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [A]);
        await db.query("update public.hunt_sessions set entered_at = now() - interval '1 hour', hunt_from = now() - interval '1 hour' where id = $1", [sid]);
        await db.query("select public.hr_hunt_close($1, $2, now() - interval '30 minutes', true)", [sid, end]);
        await db.query('select public.hr_hunt_resume($1, 0, $2, $3, 0)', [A, sid, end]);
        if (before) await before();
        await sweep(db);
        return { open: (await jobsOf(db, A, 0)).some((j) => j.open), done: (await lastOf(db, A, 0)).after_done };
      } finally { await db.query('rollback to savepoint sw'); }
    };
    for (const end of RESUME_AFTER_END) {
      const got = await after(end), want = end === 'stamina' || end === 'hours';
      if (got.open !== want) bad.push(`SW-ENDS ${end} left ` + JSON.stringify(got) + ', want ' + (want ? 'the job' : 'town'));
    }
    const moved = await after('stamina', () => db.query("update public.player_state set active_kind = 'gather', active_id = 'x' where user_id = $1 and slot = 0", [A]));
    if (moved.open || !moved.done || moved.done.why !== 'moved_on') bad.push('SW-ENDS a hero that moved first reads ' + JSON.stringify(moved));
    await db.query("update public.player_state set after_choice = 'wait' where user_id = $1 and slot = 0", [A]);
    const wait = await after('stamina');
    if (wait.open) bad.push('SW-ENDS a hero set to wait went to work: ' + JSON.stringify(wait));
    await db.query("update public.player_state set after_choice = 'job' where user_id = $1 and slot = 0", [A]);
    /* a job that takes goods, and the bag that no longer has them */
    const inputs = await one(db, 'select inputs from public.hr_trade_recipes where recipe = $1', ['meal_b0']);
    const give = async () => { for (const [item, qty] of Object.entries(inputs)) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [A, item, Number(qty)]); };
    await give();
    await db.query("update public.trade_jobs set started_at = started_at - interval '1 hour' where user_id = $1", [A]);
    const fee = await worked(db, A, 0, 'meal_b0', 1);
    if (!(fee > 0)) throw new Error('HARNESS: the cooking job costs nothing: ' + fee);
    const bare = await after('stamina');
    if (bare.open || !bare.done || bare.done.state !== 'waited' || bare.done.why !== 'short_inputs') bad.push('SW-ENDS a job with no materials left reads ' + JSON.stringify(bare));
    /* the same goods in the bag, and a last job that had cost less than one costs now */
    const dear = await after('stamina', async () => { await give(); await db.query('update public.trade_jobs set fee = 0 where user_id = $1', [A]); });
    if (dear.open || !dear.done || dear.done.why !== 'dearer') bad.push('SW-ENDS a dearer job reads ' + JSON.stringify(dear));
    /* WORK-BENCHES and WORK-TOOLS lit (tools are off for players: 4113-tools-off.sql): the job itself is free, and a tool worn out on it is bought as a pressed start buys it, never a dearer rate */
    const spent = [];
    const tool = await after('stamina', async () => {
      await give();
      await db.query("update public.hr_flags set enabled = true where key in ('work_benches', 'work_tools')");
      await db.query('update public.trade_jobs set fee = 0 where user_id = $1', [A]);
      await db.query(`insert into public.account_work_tools (user_id, trade, worn_ms) values ($1, 'cooking', (select life_ms from public.hr_work_tool))
        on conflict (user_id, trade) do update set worn_ms = excluded.worn_ms`, [A]);
      await db.query('update public.account_wallet set gold = 1000000 where user_id = $1', [A]);
      const had = await purse(db, A);
      await sweep(db);
      spent.push(had - await purse(db, A));
    });
    if (!tool.open || !tool.done || tool.done.state !== 'started' || !(spent[0] > 0)) bad.push('SW-ENDS a job with a tool due reads ' + JSON.stringify({ ...tool, spent }));
    /* a last job past the workstation the account owns: the hero waits, and the page says which rule held it */
    const HA = await imp('src/shell/hunt-after.js');
    const shut = await after('stamina', async () => {
      await db.query("update public.hr_flags set enabled = true where key = 'work_benches'");
      await db.query('delete from public.account_work_benches where user_id = $1', [A]);
      await db.query("insert into public.company_trade_xp (user_id, trade_id, xp) select $1, 'cooking', xp from public.hr_trade_xp where level = 30 on conflict (user_id, trade_id) do update set xp = excluded.xp", [A]);
      await db.query("update public.trade_jobs set recipe = 'meal_b2', fee = 0 where user_id = $1 and recipe = 'meal_b0'", [A]);
    });
    const said = HA.afterDoneWords({ read: (k) => (k === 'hunt_after' ? { choice: 'job', last: { session: 'x', choice: 'job', done: shut.done } } : undefined) }, 'x', NAMES[0]);
    if (shut.open || !shut.done || shut.done.why !== 'bench_locked' || !/requires a higher Workstation tier/.test(said)) bad.push('SW-ENDS a job past its workstation reads ' + JSON.stringify({ ...shut, said }));
    /* WORK-AMOUNTS (1645): a job ordered as an exact amount comes back as that amount, or as the most the goods left allow */
    for (const [held, want] of [[1000, 150], [60, 60]]) {
      const again = [];
      await after('stamina', async () => {
        await db.query("update public.hr_flags set enabled = true where key = 'work_benches'");
        await db.query("update public.trade_jobs set recipe = 'meal_b0', count = 2, tail = 150 - out, fee = 0 where user_id = $1 and recipe = 'meal_b0'", [A]);
        await db.query("delete from public.account_bank where user_id = $1 and item_id = any($2)", [A, Object.keys(inputs)]);
        for (const item of Object.keys(inputs)) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [A, item, held]);
        await sweep(db);
        again.push(...await q(db, 'select ((count - 1) * out + case when tail > 0 then tail else out end)::int as n from public.trade_jobs where user_id = $1 and settled_at is null', [A]));
      });
      if (again.length !== 1 || again[0].n !== want) bad.push(`SW-ENDS an order for 150 with ${held} shrimp left came back as ` + JSON.stringify(again) + ', want ' + want);
    }
    /* EARLY-GOODS (2392): an amount ordered before its recipe took a second crop is brought to whole lots (Carrot Juice, 12 a lot), never under one */
    for (const [asked, held, want] of [[100, 1000, 96], [8, 1000, 12], [100, 20, 24]]) {
      const again = [];
      let why = null;
      await after('stamina', async () => {
        await db.query("update public.hr_flags set enabled = true where key = 'work_benches'");
        await db.query("insert into public.company_trade_xp (user_id, trade_id, xp) select $1, 'cooking', xp from public.hr_trade_xp where level = 15 on conflict (user_id, trade_id) do update set xp = excluded.xp", [A]);
        await db.query("update public.trade_jobs set recipe = 'drink_b1', kind = 'drink', band = 1, count = 1, tail = $2::int, fee = 0 where user_id = $1 and recipe = 'meal_b0'", [A, asked]);
        await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) select $1::uuid, 0, hunt_id, 1, 10 from public.hr_trade_ground_bands on conflict (user_id, slot, hunt_id) do update set danger_held = 10', [A]);
        for (const item of ['carrot', 'turnip']) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [A, item, held]);
        await sweep(db);
        why = await one(db, "select after_done->>'why' from public.hunt_sessions where user_id = $1 order by ended_at desc nulls last limit 1", [A]);
        again.push(...await q(db, 'select ((count - 1) * out + case when tail > 0 then tail else out end)::int as n from public.trade_jobs where user_id = $1 and settled_at is null', [A]));
      });
      if (again.length !== 1 || again[0].n !== want) bad.push(`SW-LOTS an order for ${asked} Carrot Juice with ${held} of each crop came back as ` + JSON.stringify([again, why]) + ', want ' + want);
    }
    return bad;
  });
}

const ARMS = { closed: closedArm, viewed: viewedArm, party: partyArm, mates: matesArm, cause: causeArm, ends: endsArm };
const START = 'public.hr_hunt_after_trade_start(uuid)', RESUME = 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)';
const MUTANTS = [
  { name: 'the end never marks the job (every hero waits, as before)', arm: 'closed', want: /SW-CLOSED the end left/, fn: RESUME, find: 'when v_tj is not null then jsonb_build_object', replace: 'when false then jsonb_build_object' },
  { name: 'the sweep forgets the town job', arm: 'closed', want: /SW-CLOSED the sweep left/, fn: 'public.hr_hunt_after_start(uuid)', find: 'then return public.hr_hunt_after_trade_start(p_session); end if;', replace: 'then return null; end if;' },
  { name: 'any end sends the hero to work', arm: 'ends', want: /SW-ENDS bag_full/, fn: RESUME, find: "v_spent := v_event or p_end in ('stamina', 'hours')", replace: 'v_spent := true' },
  { name: 'only the hero that ran out goes to work (live, 2026-12-23)', arm: 'mates', want: /SW-MATES hero 3/, fn: RESUME, find: "or p_end = 'party_member_left' and exists", replace: 'or false and exists' },
  { name: 'a hero answered before the one that ran out waits', arm: 'mates', want: /SW-MATES hero 0/, fn: RESUME, find: "if p_end in ('stamina', 'hours') then", replace: 'if false then' },
  { name: 'the marking overrules a hero set to wait', arm: 'mates', want: /SW-MATES the hero set to wait/, fn: RESUME, find: "coalesce(m.after_choice, v_def) and c.runs = 'job'", replace: 'v_def' },
  { name: "any companion's end sends the others to work", arm: 'cause', want: /SW-CAUSE a companion's bag_full/, fn: RESUME, find: "and o.end_reason in ('stamina', 'hours'));", replace: ');' },
  { name: 'a hero that moved first is overruled', arm: 'ends', want: /SW-ENDS a hero that moved first/, fn: START, find: "v_why := 'moved_on';", replace: 'null;' },
  { name: 'a dearer job is paid', arm: 'ends', want: /SW-ENDS a dearer job/, fn: START, find: "elsif v_gold - coalesce((v_q #>> '{work,tool_gold}')::bigint, 0) > (v_j->>'fee')::bigint then v_why := 'dearer';", replace: '' },
  { name: 'a tool due reads as a dearer job', arm: 'ends', want: /SW-ENDS a job with a tool due/, fn: START, find: "v_gold - coalesce((v_q #>> '{work,tool_gold}')::bigint, 0) >", replace: 'v_gold >' },
  { name: 'an exact amount comes back as whole batches', arm: 'ends', want: /SW-ENDS an order for 150/, fn: START, find: "case when v_j ? 'amount' and v_q ? 'order' then", replace: 'case when false then' },
  { name: 'an amount is asked again without its lot', arm: 'ends', want: /SW-LOTS an order for 100/, fn: START, find: 'if v_amt > 0 then v_amt := greatest', replace: 'if false then v_amt := greatest' },
  { name: 'less than a lot asks for none', arm: 'ends', want: /SW-LOTS an order for 8/, fn: START, find: ", coalesce((v_q #>> '{order,lot}')::bigint, 1)); end if;", replace: ', 0::bigint); end if;' },
  { name: 'the page offers no last job', arm: 'viewed', want: /SW-VIEWED the hunt page offers/, fn: 'public.hr_hunt_after_job(uuid,integer)', find: 'a.activity_id = v_i) then return public.hr_hunt_after_trade(p_user, p_slot) - ', replace: 'a.activity_id = v_i) then return null::jsonb - ' },
  { name: 'a job past its workstation is told as any refusal', arm: 'ends', want: /SW-ENDS a job past its workstation/, src: ['src/shell/hunt-after.js', ", bench_locked: 'away.done_work_bench'", ''] },
  { name: 'the page reads a town job as the yard', arm: 'viewed', want: /SW-VIEWED (before|after) the sweep/, src: ['src/shell/hunt-after.js', "  if (d.kind === 'trade_job') return workDoneWords(d, name);\n", ''] },
];

async function runArm(db, M, name) {
  try { return await ARMS[name](db, M); } catch (e) { return ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}
async function withSrc([file, find, replace], fn) {
  const path = join(ROOT, file);
  const was = readFileSync(path, 'utf8');
  const lf = was.replace(/\r\n/g, '\n');
  if (lf.split(find).length !== 2) throw new Error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 70))}`);
  writeFileSync(path, lf.replace(find, () => replace));
  try { return await fn(); } finally { writeFileSync(path, was); }
}

async function main() {
  const M = await H.loadEdge(ROOT);
  const mutate = process.argv.includes('--mutate') || process.argv.includes('--selftest');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db = null;
  {
    try { ({ db } = await bootReplay()); await H.pinDice(db); await db.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine'); }
    catch (e) { console.error('stamina-to-work: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  }
  if (mutate) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      let got = [];
      if (m.fn) {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
        if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${JSON.stringify(m.find.slice(0, 70))}`); process.exit(2); }
        await db.exec(def.replace(m.find, () => m.replace));
        try { got = await runArm(db, M, m.arm); } finally { await db.exec(def); }
      } else {
        got = await withSrc(m.src, async () => {
          const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'stamina-to-work.mjs'), '--arm=' + m.arm], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
          return String(r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL  ')).map((l) => l.slice(6));
        });
      }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 160)}`);
    }
    console.log(escaped ? `stamina-to-work --mutate: ${escaped} ESCAPED` : `stamina-to-work --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [], ran = [];
  for (const name of Object.keys(ARMS)) {
    if (only && name !== only) continue;
    ran.push(name);
    const got = await runArm(db, M, name);
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got);
  }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `stamina-to-work: ${bad.length} FAILED` : 'stamina-to-work: green (' + ran.join(', ') + ')');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
