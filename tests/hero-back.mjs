#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-back.mjs — A HERO THAT FALLS COMES BACK AFTER 15 MINUTES, AND THE DEPTH LIMIT DROPS (Tyler 2026-12-28, "Yes, all three"; 12-29, one rule on every
//   ground; supabase/migrations/3600-one-depth-rule.sql, 3602-hero-back.sql, src/data/danger.js FALLEN)
//
//   node tests/hero-back.mjs              the guard, on the replayed chain with the real engine
//   node tests/hero-back.mjs --mutate     every planted fault turns its case red (--mutant=<part of a name>)
//
// ci-step: db-replay-14 | A fallen hero comes back - 15 minutes, a lower Depth Limit, both paths
// ci-run: node tests/hero-back.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hero-back.mjs --mutate
// mutant-anchors: none — every mutant is planted in the live function body read from the booted replay, in memory
//
// Four heroes in one party under a Depth Limit of 100; a death is closed by the server's own close and read by the settle's own last step (hr_hunt_resume):
//   HB-PLAN   the plan's Risk follows its Depth Limit, whoever writes it, and a boss room plays its own pick, never the plan's
//   HB-ONE    one falls: it waits, not a minute less; then stands in the same hunt again; the hunt's limit is 5 under the Depth it fell at, the player's setting is not
//   HB-FLOOR  the limit never goes under the last safe Depth, and a hero of the same fall, closed later, does not lower it twice
//   HB-ALL    all four fall: nobody goes before the last is due, then all four in one hunt under the lowest limit, and the player's setting stays
//   HB-OVER   the others went home alive: the hunt is over, and the hero stays as after any hunt
//   HB-NOT    with Everyone Returns set, or told to leave: a death is what it was
//   HB-MOVED  the player started another hunt first, or took the hero out of the party: nothing is started for it
//   HB-HAND   the player sends the hero back before the time is up: nothing is started twice
//   HB-STAY   the player's own press keeps the hero in town, once, and answers with the hero as it stands
//   HB-SEAT   a hero on its way back keeps its seat beside strangers; one that stays does not
//   HB-LEAD   a lead passed on takes nobody deeper than the leader who was away had set
//   HB-WAY    the way back, in its order: the older catalogue leaves every ceiling whole and brings nobody back
//   HB-PATHS  BOTH PATHS, a real death past Depth 25: the three left hunt on under the lower limit; the hero comes back and the four stand together, no deeper than it
// Exit: 0 green · 1 a red case or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { decodeStored } from '../src/core/hunt/world-state.js';
import { FALLEN, DEPTH_LIMIT, DEEP, DEPTHS, DANGER_GROUNDS } from '../src/data/danger.js';

const GROUND = 'muster_barrows', DEEPEST = DEPTH_LIMIT.max, FELL = 38, TOP = DANGER_GROUNDS.muster_barrows.topStep, stepAt = (d) => TOP + DEEP.stepsPerDepth * (d - DEPTHS), ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0), SWING_MS = 2000;
const idem = () => crypto.randomUUID();
const rows = async (db, sql, p) => (await db.query(sql, p)).rows;
const one = async (db, sql, p) => { const r = await rows(db, sql, p); return r[0] ? Object.values(r[0])[0] : null; };
const plan = (limit, held) => async ({ db, uids, asUser, one: q, idem: id }) => {
  await db.query('update public.player_state set talent_auto = false where user_id = any ($1::uuid[]) and slot = 0', [uids]);
  await db.query('delete from public.hero_talents where user_id = any ($1::uuid[]) and slot = 0', [uids]);
  for (const u of uids) await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [u, GROUND, held]);
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [limit, id()]);
  if (!r || r.ok !== true) throw new Error('the Depth Limit was refused: ' + JSON.stringify(r));
};
const seats = (db) => rows(db, `select h.id, h.user_id as u, h.instance_id as inst, h.seat, h.ended_at is null as open, h.end_reason as why, h.after_done as done, h.unit_id, h.danger_end as at from public.hunt_sessions h
  where h.hunt_id = $1 and not exists (select 1 from public.hunt_sessions n where n.user_id = h.user_id and n.slot = h.slot and n.entered_at > h.entered_at) order by h.seat`, [GROUND]);
const hunt = async (db, inst) => (await rows(db, 'select risk, danger, depth_limit as "limit" from public.hunt_instances where id = $1', [inst]))[0];
const plans = async (db) => (await rows(db, "select risk || ' ' || coalesce(depth_limit, 0) as r from public.hero_plans where risk is not null order by user_id")).map((r) => r.r).join();
const sweep = (db) => db.query('select public.hr_hunt_after_sweep(50)');
/* a hero falls (or leaves) now, by the server's own close, and the settle's last step reads the end */
async function ends(db, s, why = 'died', depth = FELL) {
  await db.query('select public.hr_hunt_close($1, $2, now(), true)', [s.id, why]);
  await db.query('update public.hunt_sessions set danger_end = $2 where id = $1', [s.id, stepAt(depth)]);   // the step the fight was on as it fell
  await db.query('select public.hr_hunt_resume($1, 0, $2, $3, 0)', [s.u, s.id, why]);
}
/* the wait has `secs` left to run (under 0: it is over) */
const wait = (db, s, secs) => db.query("update public.hunt_sessions set after_done = after_done || jsonb_build_object('at', now() + make_interval(secs => $2)) where id = $1", [s.id, secs]);
const asUser = async (db, u, sql, p) => { await db.query("select set_config('request.jwt.claim.sub', $1, true)", [u]); try { return await one(db, sql, p); } finally { await db.query("select set_config('request.jwt.claim.sub', '', true)"); } };
/* each case on the one booted party, rolled back: a statement's now() stands still inside it, so entries are told apart by hand */
async function inTx(db, fn) {
  await db.query('begin');
  try { await db.query("update public.hunt_sessions set entered_at = now() - interval '2 hours', hunt_from = now() - interval '2 hours' where ended_at is null"); return await fn(await seats(db)); } finally { await db.query('rollback'); }
}

async function enter(db, s) {
  const r = await asUser(db, s.u, `select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, 'bold')`, [GROUND, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS the player\'s own Start: ' + JSON.stringify(r));
}

const file = (n) => readFileSync(new URL('../supabase/migrations/' + n, import.meta.url), 'utf8');
/* what a kill may pay `past` Depths under the ground's top */
const most = async (db, s, past) => {
  await db.query("select set_config('hr.danger_window', $1, true)", [JSON.stringify({ instance: s.inst, step: 0, top: 0, hi: TOP + past * DEEP.stepsPerDepth })]);
  const b = await one(db, 'select public.hr_danger_bound($1, $2, 0, 1000)', [s.inst, s.u]);
  await db.query("select set_config('hr.danger_window', '', true)");
  return b;
};

async function rules(db) {
  const bad = [], start = DEPTH_LIMIT.start, less = FELL - FALLEN.limitDrop;
  await inTx(db, async (s) => {
    const u = s[0].u, read = async () => (await rows(db, 'select risk, depth_limit as "limit" from public.hero_plans where user_id = $1 and slot = 0', [u]))[0];
    const is = async (what, risk, limit) => { const p = await read(); if (p.risk !== risk || p.limit !== limit) bad.push('HB-PLAN ' + what + ' leaves ' + JSON.stringify(p) + ', want ' + risk + ' under ' + limit); };
    const set = (sql, p) => asUser(db, u, sql, [...p, idem()]), room = await one(db, 'select hunt_id from public.hr_boss_calls order by hunt_id limit 1');
    await is('a limit past the last safe Depth', 'bold', DEEPEST);
    if (await one(db, 'select public.hr_room_risk_of($1, 0, $2)', [u, room]) !== 'steady') bad.push('HB-PLAN a boss room follows the hunting plan');
    await set('select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [start]); await is('the last safe Depth', 'steady', start);
    await set('select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['bold']); await is('Bold from an old page', 'steady', start);
    await set('select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [start + 1]); await is('one Depth more', 'bold', start + 1);
    await set('select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['careful']); await is('Careful from an old page', 'steady', null);
    await set('select public.hr_hunt_depth_limit_set(0, $1, $2::uuid)', [40]);
    const said = await set('select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['bold']); await is('Bold from an old page past the last safe Depth', 'bold', 40);
    const safer = await set('select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady']);
    if (said.risk !== 'bold' || safer.risk !== 'steady') bad.push('HB-PLAN an old page is told ' + said.risk + ' and ' + safer.risk);
    const kept = await one(db, 'select public.hr_party_hunt_risk($1)', [s[0].inst]);
    await db.query('update public.hunt_instances set depth_limit = $2 where id = $1', [s[0].inst, start]);
    const safe = await one(db, 'select public.hr_party_hunt_risk($1)', [s[0].inst]);
    if (kept !== 'bold' || safe !== 'steady') bad.push('HB-PLAN a friend is told ' + kept + ' of a hunt past Depth ' + start + ' and ' + safe + ' of one to it');
  });
  await inTx(db, async (s) => {
    await ends(db, s[1]);
    const d = (await seats(db))[1].done, secs = Number(await one(db, 'select extract(epoch from (after_done->>\'at\')::timestamptz - ended_at) from public.hunt_sessions where id = $1', [s[1].id]));
    if (!d || d.state !== 'back' || secs !== FALLEN.backS) bad.push('HB-ONE the fallen hero reads ' + JSON.stringify(d) + ', ' + secs + ' s on');
    if ((await hunt(db, s[0].inst)).limit !== less) bad.push('HB-ONE the hunt\'s Depth Limit is ' + (await hunt(db, s[0].inst)).limit + ', want ' + less);
    if (await one(db, 'select max(depth_limit) from public.hero_plans') !== DEEPEST) bad.push('HB-ONE the player\'s own setting moved');
    await wait(db, s[1], 5); await sweep(db);
    if ((await seats(db))[1].open) bad.push('HB-ONE it went before its time');
    await wait(db, s[1], -5); await sweep(db);
    const back = (await seats(db))[1], done = await one(db, 'select after_done from public.hunt_sessions where id = $1', [s[1].id]);
    if (!back.open || back.inst !== s[1].inst || back.id === s[1].id) bad.push('HB-ONE it is not back in its hunt: ' + JSON.stringify(back));
    if (!done || done.state !== 'returned' || done.session !== back.id) bad.push('HB-ONE the hunt it fell from reads ' + JSON.stringify(done));
    const n = await one(db, 'select count(*)::int from public.hunt_sessions'); await sweep(db);
    if (await one(db, 'select count(*)::int from public.hunt_sessions') !== n) bad.push('HB-ONE a second look started another hunt');
    const log = await one(db, "select count(*)::int from public.player_ledger where intent = 'hero_back' and meta->>'hunt_session' = $1", [s[1].id]);
    if (log !== 1) bad.push('HB-ONE ' + log + ' journal rows, want 1');
  });
  await inTx(db, async (s) => {
    const fall = async (i, depth, want, what) => { await ends(db, s[i], 'died', depth); const d = (await seats(db))[i].done, l = (await hunt(db, s[0].inst)).limit; if (!d || d.state !== 'back' || d.limit !== want || l !== want) bad.push('HB-FLOOR ' + what + ' leaves the hunt under ' + l + ' and reads ' + JSON.stringify(d) + ', want ' + want); };
    await fall(1, 38, 33, 'a fall at 38'); await fall(2, 38, 33, 'a second of the same fall'); await fall(3, 27, start, 'a fall at 27');
  });
  await inTx(db, async (s) => {
    for (const x of s) await ends(db, x);
    if ((await plans(db)) !== 'bold ' + DEEPEST) bad.push('HB-ALL the party is coming back and its plan reads ' + await plans(db));
    for (const x of s.slice(0, 3)) await wait(db, x, -60);
    await sweep(db);
    if ((await seats(db)).some((x) => x.open)) bad.push('HB-ALL some went before the last was due');
    await wait(db, s[3], -5); await sweep(db);
    const now = await seats(db), h = await hunt(db, s[0].inst), deep = stepAt(less);
    if (!now.every((x) => x.open && x.inst === s[0].inst)) bad.push('HB-ALL they are not in one hunt again: ' + JSON.stringify(now.map((x) => [x.open, x.done])));
    if (h.risk !== 'bold' || h.limit !== less || h.danger > deep) bad.push('HB-ALL the hunt opened again on ' + JSON.stringify(h) + ', want Depth Limit ' + less);
    if ((await plans(db)) !== 'bold ' + DEEPEST) bad.push('HB-ALL the player\'s own setting moved to ' + await plans(db));
  });
  await inTx(db, async (s) => {
    await ends(db, s[0]);
    await db.query("update public.hunt_sessions set ended_at = ended_at - interval '1 minute' where id = $1", [s[0].id]);
    for (const x of s.slice(1)) await ends(db, x, 'left');
    await wait(db, s[0], -5); await sweep(db);
    const x = (await seats(db))[0];
    if (x.open || x.done.state === 'back' || x.done.back !== 'over') bad.push('HB-OVER the party went home and its fallen hero reads ' + JSON.stringify(x));
  });
  for (const [what, sql] of [['told to leave', 'update public.hunt_sessions set leave_at = now() where instance_id = $1'],
    ['Everyone Returns', 'update public.player_state set party_fall_together = true where (user_id, slot) = (select leader_user, leader_slot from public.hunt_parties where id = $1)']]) {
    await inTx(db, async (s) => {
      await db.query(sql, [s[0].inst]);
      await ends(db, s[1]);
      const x = (await seats(db))[1], h = await hunt(db, s[0].inst);
      if (!x.done || x.done.state === 'back' || h.limit !== DEEPEST) bad.push('HB-NOT ' + what + ': ' + JSON.stringify([x.done, h]));
    });
  }
  await inTx(db, async (s) => {
    await ends(db, s[1]); await ends(db, s[2]);
    for (const x of [s[1], s[2]]) {
      const gone = await asUser(db, x.u, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]);
      if (!gone || gone.ok !== true) throw new Error('HARNESS the player\'s own Leave Party: ' + JSON.stringify(gone));
    }
    await enter(db, s[1]);
    await wait(db, s[1], -5); await wait(db, s[2], -5);
    const n = await one(db, 'select count(*)::int from public.hunt_sessions'); await sweep(db);
    const why = await rows(db, "select after_done->>'why' as why, after_done->>'back' as back from public.hunt_sessions where id = any ($1::uuid[]) order by seat", [[s[1].id, s[2].id]]);
    if (await one(db, 'select count(*)::int from public.hunt_sessions') !== n || why[0].why !== 'moved_on' || why[1].back !== 'party_moved') bad.push('HB-MOVED the two read ' + JSON.stringify(why));
  });
  await inTx(db, async (s) => {
    await ends(db, s[1]);
    await enter(db, s[1]); await wait(db, s[1], -5);
    const n = await one(db, 'select count(*)::int from public.hunt_sessions'); await sweep(db);
    const d = await one(db, 'select after_done from public.hunt_sessions where id = $1', [s[1].id]);
    if (await one(db, 'select count(*)::int from public.hunt_sessions') !== n || d.state !== 'returned' || d.why !== 'by_hand') bad.push('HB-HAND the hero sent back by hand reads ' + JSON.stringify(d));
  });
  await inTx(db, async (s) => {
    await ends(db, s[1]);
    const key = idem(), press = () => asUser(db, s[1].u, 'select public.hr_hunt_back_cancel(0, $1::uuid)', [key]);
    const other = await asUser(db, s[0].u, 'select public.hr_hunt_back_cancel(0, $1::uuid)', [idem()]);
    if (!other || other.error !== 'hunt_open') bad.push('HB-STAY the press of a hero that is hunting answered ' + JSON.stringify(other).slice(0, 160));
    const a = await press(), b = await press(), last = a && a.envelope && a.envelope.hunt_after && a.envelope.hunt_after.last;
    if (!a || a.ok !== true || !last || last.session !== s[1].id || last.done.back !== 'stayed') bad.push('HB-STAY the press answered ' + JSON.stringify([a && a.ok, last]));
    if (!b || b.ok !== true || await one(db, "select count(*)::int from public.player_ledger where intent = 'hero_back'") !== 1) bad.push('HB-STAY a second press of one key wrote again');
    const late = await asUser(db, s[1].u, 'select public.hr_hunt_back_cancel(0, $1::uuid)', [idem()]);
    if (!late || late.error !== 'not_waiting') bad.push('HB-STAY a hero that already stays answered ' + JSON.stringify(late).slice(0, 160));
    await db.query("update public.hunt_sessions set entered_at = entered_at"); await sweep(db);
    if ((await seats(db))[1].open) bad.push('HB-STAY it went anyway');
  });
  await inTx(db, async (s) => {
    await ends(db, s[1]);
    await db.query("update public.hunt_party_members set joined_at = now() - interval '20 minutes'");
    await db.query("update public.social_presence set seen_at = now() - interval '20 minutes'");
    const seated = () => one(db, 'select public.hr_hunt_party_of($1, 0) is not null', [s[1].u]);
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (!await seated()) bad.push('HB-SEAT a hero on its way back lost its seat');
    await asUser(db, s[1].u, 'select public.hr_hunt_back_cancel(0, $1::uuid)', [idem()]);
    await db.query('select public.hr_hunt_party_sweep(200)');
    if (await seated()) bad.push('HB-SEAT CONTROL: a hero that stays kept its seat, so the case proves nothing');
  });
  /* the lead passes in town, from a leader who is away to a friend with another limit */
  for (const [had, own, want] of [[start + 1, DEEPEST, start + 1], [DEEPEST, start, start], [null, DEEPEST, start]]) await inTx(db, async (s) => {
    const party = await one(db, 'select party_id from public.hunt_party_members where user_id = $1', [s[0].u]);
    for (const x of s) await db.query('select public.hr_hunt_close($1, $2, now(), true)', [x.id, 'left']);
    await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid)) on conflict do nothing', [s[0].u, s[1].u]);
    await db.query("update public.hunt_party_members set joined_at = now() - interval '10 hours' where party_id = $1 and user_id = $2", [party, s[0].u]);
    await db.query('delete from public.social_presence where user_id = $1', [s[0].u]);
    for (const [u, limit] of [[s[0].u, had], [s[1].u, own]]) await db.query('insert into public.hero_plans (user_id, slot, depth_limit) values ($1, 0, $2) on conflict (user_id, slot) do update set depth_limit = excluded.depth_limit', [u, limit]);
    const passed = await one(db, 'select public.hr_party_lead_pass($1, public.hr_party_away_after(), $2, 0)', [party, s[1].u]), got = await one(db, 'select depth_limit from public.hero_plans where user_id = $1 and slot = 0', [s[1].u]);
    if (!passed) bad.push('HB-LEAD CONTROL: the lead did not pass');
    else if (got !== want) bad.push('HB-LEAD a lead from ' + had + ' to ' + own + ' plays ' + got + ', want ' + want);
  });
  /* THE WAY BACK (3602's REVERSIBILITY note): the older catalogue, then the older engine, then its buffs' catalogue, then the trigger */
  await inTx(db, async (s) => {
    const deep = await most(db, s[0], DEEPEST - DEPTHS), top = await most(db, s[0], 15);
    if (!(deep.level_xp_max > top.level_xp_max && deep.coin_pm > top.coin_pm)) bad.push('HB-WAY CONTROL: Depth ' + DEEPEST + ' may pay no more than 35');
    const whole = async (when) => { for (const past of [0, 15, DEEPEST - DEPTHS]) { const b = await most(db, s[0], past); if (!(b.level_xp_max > 0) || !(b.coin_pm > 0)) bad.push('HB-WAY ' + when + ' the most a kill may pay ' + past + ' Depths past the top is ' + JSON.stringify(b)); } };
    try {
      await db.exec(file('3232-party-start-danger-catalogue.generated.sql')); await whole('after the older catalogue');
      await ends(db, s[1]);
      if ((await seats(db))[1].done && (await seats(db))[1].done.state === 'back') bad.push('HB-WAY a hero comes back under the older catalogue');
      await db.exec(file('3310-item-buffs-catalogue.generated.sql')); await whole('after 3310');
      await db.exec('drop trigger hr_plan_risk_follows on public.hero_plans');
      await asUser(db, s[0].u, "select public.hr_hunt_risk_set(0, 'careful', $1::uuid)", [idem()]);
      if (await one(db, 'select risk from public.hero_plans where user_id = $1 and slot = 0', [s[0].u]) !== 'careful') bad.push('HB-WAY a Risk is no longer the player\'s pick once the trigger is gone');
    } catch (e) { bad.push('HB-WAY THREW ' + e.message); }
  });
  return bad;
}

/* A REAL DEATH, both doors. Nobody wears armor and no Talents are learned (tests/danger-db.mjs DZ-10's four): the first hero dies past Depth 25 and the others hunt on. */
const BARE = { weapon: 'practice_sword' }, OURS = [{ weapon: 'iron_sword' }, { ...BARE, shield: 'coppercap_shield' }, BARE, BARE];
async function paths(db, door) {
  const bad = [], so = { minWindowMs: 0, quiet: true }, at = (s) => s * 1000 / SWING_MS - 1, LAST = 240;
  const run = await prepare({ heroes: 4, windows: at(LAST), windowMs: SWING_MS, hunt: GROUND, door, still: true, db, level: 60, anchorMs: ANCHOR, gear: (i) => OURS[i], beforeEnter: plan(DEEPEST, stepAt(45)) });
  const world = async () => { const t = await one(db, 'select world::text from public.hunt_instances'); return t ? decodeStored(JSON.parse(t)) : null; };
  await run.warm(so);
  let t = 10, dead = null;
  for (; t <= 200 && !dead; t += 10) { await run.step(at(t), so); dead = (await seats(db)).find((x) => x.why === 'died') || null; }
  const w0 = await world(), before = await seats(db), limit0 = (await hunt(db, before[0].inst)).limit;
  if (!dead || before.filter((x) => x.open).length !== 3 || !w0) return ['HB-PATHS ' + door + ' CONTROL: one was to fall and three hunt on: ' + JSON.stringify([before.map((x) => [x.open, x.why]), w0 && w0.step])];
  const fell = DEPTHS + Math.round((dead.at - TOP) / DEEP.stepsPerDepth), low = Math.max(DEPTH_LIMIT.start, fell - FALLEN.limitDrop);
  if (fell <= DEPTH_LIMIT.start) bad.push('HB-PATHS ' + door + ': a hero died at Depth ' + fell);
  if (!dead.done || dead.done.state !== 'back' || limit0 !== low || w0.risk !== 'bold') bad.push('HB-PATHS ' + door + ': a fall at Depth ' + fell + ' left ' + JSON.stringify([dead.done, limit0, w0.risk]));
  /* the hunt stands on a day of its own, so the wait and the walk are set to its clock */
  await wait(db, dead, -5); await sweep(db);
  const back = (await seats(db)).find((x) => x.u === dead.u);
  if (!back.open) return [...bad, 'HB-PATHS ' + door + ': it did not come back: ' + JSON.stringify(back)];
  await db.query('update public.hunt_sessions h set entered_at = i.next_swing_at - interval \'1 second\', hunt_from = i.next_swing_at, settled_to = i.next_swing_at, next_swing_at = i.next_swing_at from public.hunt_instances i where i.id = h.instance_id and h.id = $1', [back.id]);
  await db.query('update public.player_state p set stamina_at = i.next_swing_at from public.hunt_instances i where i.id = $2 and p.user_id = $1 and p.slot = 0', [back.u, back.inst]);
  await run.step(at(t + 8), so);
  const w1 = await world(), after = await seats(db);
  if (!w1 || w1.step > stepAt(low)) bad.push('HB-PATHS ' + door + ': the hero is back and the hunt stands at step ' + (w1 && w1.step) + ', past Depth ' + low);
  if (!after.every((x) => x.open) || after.find((x) => x.u === dead.u).unit_id === null) bad.push('HB-PATHS ' + door + ': the four do not stand together: ' + JSON.stringify(after.map((x) => [x.open, x.unit_id])));
  return bad;
}

const MUTANTS = [
  { name: 'the limit drops under the last safe Depth', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: 'greatest(r.depth_limit_start, v_fell - r.back_drop)', repl: 'v_fell - r.back_drop', want: /^HB-FLOOR a fall at 27/ },
  { name: 'the limit drops from the limit, not from where the hero fell', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: 'v_fell - r.back_drop', repl: 'v_limit - r.back_drop', want: /^HB-FLOOR a fall at 38/ },
  { name: 'the Risk does not follow the limit', fn: 'public.hr_plan_risk_follows()', find: 'if coalesce(new.depth_limit, r.depth_limit_start) > r.depth_limit_start then', repl: 'if false then', want: /^HB-PLAN one Depth more/ },
  { name: 'an old page sets Bold on a safe limit', fn: 'public.hr_plan_risk_follows()', find: 'elsif new.risk is not null then new.risk := r.default_risk; end if;', repl: 'end if;', want: /^HB-PLAN Bold from an old page/ },
  { name: 'an old page sets Careful and the danger stays', fn: 'public.hr_plan_risk_follows()', find: 'then new.depth_limit := null; end if;', repl: 'then null; end if;', want: /^HB-PLAN Careful from/ },
  { name: 'an old page\'s Bold puts a deep limit back', fn: 'public.hr_hunt_risk_set(integer,text,uuid)', find: 'set risk = v_risk ', repl: 'set risk = excluded.risk ', want: /^HB-PLAN Bold from an old page past/ },
  { name: 'a passed lead takes the party to its new leader\'s limit', fn: 'public.hr_party_lead_pass(uuid,interval,uuid,integer)', find: 'coalesce(hp.depth_limit, f.std) > f.lim', repl: 'false', want: /^HB-LEAD a lead from/ },
  { name: 'an older catalogue leaves no ceiling', fn: 'public.hr_danger_bound(uuid,uuid,integer,bigint)', find: 'coalesce(v_r.deep_more_coin_ppm, 0)', repl: 'v_r.deep_more_coin_ppm', want: /^HB-WAY after/ },
  { name: 'a boss room follows the hunting plan', fn: 'public.hr_room_risk_of(uuid,integer,text)', find: 'select r.default_risk from public.hr_danger_rules r where r.id and public.hr_boss_room(p_hunt)', repl: 'select hp.risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot and public.hr_boss_room(p_hunt)', want: /^HB-PLAN a boss room/ },
  { name: 'a friend is warned of a hunt nobody can die on', fn: 'public.hr_party_hunt_risk(uuid)', find: '<= r.depth_limit_start', repl: '< 0', want: /^HB-PLAN a friend is told/ },
  { name: 'a hero is back at once', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "'at', v_s.ended_at + make_interval(secs => r.back_s)", repl: "'at', v_s.ended_at", want: /^HB-ONE the fallen hero/ },
  { name: 'the limit never drops', fn: 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', find: "set depth_limit = (v_done->>'limit')::int", repl: 'set depth_limit = i.depth_limit', want: /^HB-ONE the hunt's Depth Limit/ },
  { name: 'a death brings nobody back', fn: 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', find: "if p_end = 'died' then", repl: 'if false then', want: /^HB-ONE/ },
  { name: 'the return looks at no clock', fn: 'public.hr_hunt_after_sweep(integer)', find: " and (s.after_done->>'at')::timestamptz <= now()", repl: '', also: ['public.hr_hunt_back_press(uuid)', " and (h.after_done->>'at')::timestamptz <= now()", ''], want: /^HB-ONE it went before/ },
  { name: 'the fallen party goes one by one', fn: 'public.hr_hunt_back_press(uuid)', find: " and (h.after_done->>'at')::timestamptz > now()) then return 0", repl: ' and false) then return 0', want: /^HB-ALL some went/ },
  { name: 'a party back in its hunt plays the full limit again', fn: 'public.hr_hunt_back_press(uuid)', find: 'set depth_limit = v_limit,', repl: 'set depth_limit = i.depth_limit,', want: /^HB-ALL the hunt opened/ },
  { name: 'a hero goes back to a hunt its party ended', fn: 'public.hr_hunt_back_press(uuid)', find: "h.end_reason <> 'died'", repl: 'false', want: /^HB-OVER/ },
  { name: 'Everyone Returns is not asked', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: 'if public.hr_party_fall_together_of(p_user, p_slot, v_i.id) then', repl: 'if false then', want: /^HB-NOT Everyone/ },
  { name: 'a Leave is not asked', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "current_setting('hr.fell_leaving', true) = p_session::text", repl: 'false', want: /^HB-NOT told/ },
  { name: 'the press does not see a hero the player moved', fn: 'public.hr_hunt_back_press(uuid)', find: 'if exists (select 1 from public.hunt_sessions n where', repl: 'if false and exists (select 1 from public.hunt_sessions n where', also: ['public.hr_hunt_back_press(uuid)', "'gone') <> 'idle' then", "'gone') = 'none' then"], want: /^HB-MOVED/ },
  { name: 'a hero that is hunting may press it', fn: 'public.hr_hunt_back_cancel(integer,uuid)', find: 'if v_r is not null then return v_r; end if;\n  select', repl: 'select', want: /^HB-STAY the press of a hero that is hunting/ },
  { name: 'the player\'s press does nothing', fn: 'public.hr_hunt_back_cancel(integer,uuid)', find: "perform public.hr_hunt_back_fall(v_uid, p_slot, v_id, 'stayed');", repl: 'null;', want: /^HB-STAY/ },
  { name: 'the seat goes while the hero waits', fn: 'public.hr_hunt_party_sweep(integer)', find: "or (h.after_done->>'state') = 'back'", repl: '', all: true, want: /^HB-SEAT a hero on its way/ },
];

async function plant(db, m) {
  for (const [fn, find, repl] of [[m.fn, m.find, m.repl], ...(m.also ? [m.also] : [])]) {
    const def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replaceAll('\r', ''), n = def.split(find).length - 1;
    if (n < 1 || (n !== 1 && !m.all)) throw new Error('HARNESS: ' + m.name + ': the anchor stands ' + n + ' times in ' + fn);
    await db.exec(def.replaceAll(find, repl));
  }
}
async function world(m) {
  const { db } = await bootReplay();
  if (m && !m.paths) await plant(db, m);
  await prepare({ heroes: 4, windows: 1, hunt: GROUND, door: 'fire', still: true, db, level: 60, beforeEnter: plan(DEEPEST, 700) });
  return db;
}

async function main() {
  const only = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
  if (!process.argv.includes('--mutate')) {
    const bad = await rules(await world());
    for (const door of ['fire', 'viewed']) { await closeReplays(); bad.push(...await paths((await bootReplay()).db, door)); }
    for (const b of bad) console.error('✗ ' + b);
    console.log(bad.length ? 'hero-back: ' + bad.length + ' red' : 'hero-back: a fallen hero comes back in ' + FALLEN.backS / 60 + ' minutes, both paths');
    return bad.length ? 1 : 0;
  }
  let missed = 0;
  /* one booted party for every rule: a fault is planted and taken out again in place */
  const list = MUTANTS.filter((m) => m.name.includes(only)), db = list.some((m) => !m.paths) ? await world() : null;
  if (db) { const clean = await rules(db); if (clean.length) { console.error('red before any fault: ' + clean[0]); return 1; } }
  for (const m of list) {
    let bad;
    if (m.paths) { await closeReplays(); const p = (await bootReplay()).db; await plant(p, m); bad = await paths(p, 'fire'); } else {
      const fns = [m.fn, ...(m.also ? [m.also[0]] : [])], was = []; for (const f of fns) was.push(await one(db, 'select pg_get_functiondef($1::regprocedure)', [f]));
      await plant(db, m);
      try { bad = await rules(db); } catch (e) { if (/HARNESS/.test(e.message)) throw e; bad = ['THREW ' + e.message]; }
      for (const d of was) await db.exec(d);
    }
    const hit = bad.some((b) => m.want.test(b));
    if (!hit) missed++;
    console.log((hit ? '✓ caught  ' : '✗ ESCAPED ') + m.name + (hit ? '' : ': ' + JSON.stringify(bad).slice(0, 300)));
  }
  console.log(missed ? missed + ' escaped' : 'hero-back: ' + list.length + ' of ' + list.length + ' faults caught');
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
