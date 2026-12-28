#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-back.mjs — A HERO THAT FALLS ON BOLD COMES BACK AFTER 15 MINUTES, AND THE DEPTH LIMIT DROPS (Tyler 2026-12-28, "Yes, all three";
//   supabase/migrations/3579-hero-back.sql, src/data/danger.js FALLEN, src/core/hunt/danger.js backOnPlan)
//
//   node tests/hero-back.mjs              the guard, on the replayed chain with the real engine
//   node tests/hero-back.mjs --mutate     every planted fault turns its case red (--mutant=<part of a name>)
//
// ci-step: db-replay-14 | A fallen hero comes back - 15 minutes, the same Risk, a lower Depth Limit, both paths
// ci-run: node tests/hero-back.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hero-back.mjs --mutate
// mutant-anchors: none — every mutant is planted in the live function body read from the booted replay, or in the engine's own flag, in memory
//
// Four heroes in one party on Bold; a death is closed by the server's own close and read by the settle's own last step (hr_hunt_resume):
//   HB-ONE    one falls: it waits, not a minute less; then stands in the same hunt again; the hunt's limit is 5 lower, the player's setting is not
//   HB-ALL    all four fall: nobody goes before the last is due, then all four in one hunt, still planned on Bold, under the lowest limit
//   HB-CALM   the whole party falls at the lowest limit: they come back planned on Steady
//   HB-OVER   the others went home alive: the hunt is over, and the hero stays as after any hunt
//   HB-AGAIN  a hunt opened on Bold and left on Steady by a fall brings nobody back again, but for the rest of a fall that began on Bold
//   HB-NOT    on Steady, with Everyone Returns set, or told to leave: a death is what it was
//   HB-MOVED  the player started another hunt first, or took the hero out of the party: nothing is started for it
//   HB-TWO    two fall and one is back first: the hunt plays Bold again once the other is kept in town, and not after a later death
//   HB-HAND   the player sends the hero back before the time is up: nothing is started twice, and the hunt plays Bold again once nobody else is on the way
//   HB-STAY   the player's own press keeps the hero in town, once, and answers with the hero as it stands
//   HB-SEAT   a hero on its way back keeps its seat beside strangers; one that stays does not
//   HB-PATHS  BOTH PATHS, a real death: the three left hunt on Steady; the hero comes back and the hunt plays Bold again (browser closed, hunt viewed)
// Exit: 0 green · 1 a red case or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { decodeStored } from '../src/core/hunt/world-state.js';
import { FALLEN, DEPTH_LIMIT } from '../src/data/danger.js';

const GROUND = 'muster_barrows', ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0), SWING_MS = 2000;
const idem = () => crypto.randomUUID();
const rows = async (db, sql, p) => (await db.query(sql, p)).rows;
const one = async (db, sql, p) => { const r = await rows(db, sql, p); return r[0] ? Object.values(r[0])[0] : null; };
const plan = (risk, held) => async ({ db, uids, asUser, one: q, idem: id }) => {
  await db.query('update public.player_state set talent_auto = false where user_id = any ($1::uuid[]) and slot = 0', [uids]);
  await db.query('delete from public.hero_talents where user_id = any ($1::uuid[]) and slot = 0', [uids]);
  for (const u of uids) await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [u, GROUND, held]);
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', [risk, id()]);
  if (!r || r.ok !== true) throw new Error('the Risk was refused: ' + JSON.stringify(r));
};
const seats = (db) => rows(db, `select h.id, h.user_id as u, h.instance_id as inst, h.seat, h.ended_at is null as open, h.end_reason as why, h.after_done as done, h.unit_id, h.risk_end from public.hunt_sessions h
  where h.hunt_id = $1 and not exists (select 1 from public.hunt_sessions n where n.user_id = h.user_id and n.slot = h.slot and n.entered_at > h.entered_at) order by h.seat`, [GROUND]);
const hunt = async (db, inst) => (await rows(db, 'select risk, danger, depth_limit as "limit" from public.hunt_instances where id = $1', [inst]))[0];
const plans = async (db) => (await rows(db, 'select risk from public.hero_plans where risk is not null order by user_id')).map((r) => r.risk).join();
const sweep = (db) => db.query('select public.hr_hunt_after_sweep(50)');
/* a hero falls (or leaves) now, by the server's own close, and the settle's last step reads the end */
async function ends(db, s, why = 'died', risk = null) {
  await db.query('select public.hr_hunt_close($1, $2, now(), true)', [s.id, why]);
  if (risk) await db.query('update public.hunt_sessions set risk_end = $2 where id = $1', [s.id, risk]);   // the Risk the fight was on as it fell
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

async function rules(db) {
  const bad = [], start = DEPTH_LIMIT.start, less = start - FALLEN.limitDrop;
  await inTx(db, async (s) => {
    await ends(db, s[1]);
    const d = (await seats(db))[1].done, secs = Number(await one(db, 'select extract(epoch from (after_done->>\'at\')::timestamptz - ended_at) from public.hunt_sessions where id = $1', [s[1].id]));
    if (!d || d.state !== 'back' || secs !== FALLEN.backS) bad.push('HB-ONE the fallen hero reads ' + JSON.stringify(d) + ', ' + secs + ' s on');
    if ((await hunt(db, s[0].inst)).limit !== less) bad.push('HB-ONE the hunt\'s Depth Limit is ' + (await hunt(db, s[0].inst)).limit + ', want ' + less);
    if (await one(db, 'select max(depth_limit) from public.hero_plans') !== null) bad.push('HB-ONE the player\'s own setting moved');
    await wait(db, s[1], 5); await sweep(db);
    if ((await seats(db))[1].open) bad.push('HB-ONE it went before its time');
    await wait(db, s[1], -5); await sweep(db);
    const back = (await seats(db))[1], done = await one(db, 'select after_done from public.hunt_sessions where id = $1', [s[1].id]);
    if (!back.open || back.inst !== s[1].inst || back.id === s[1].id) bad.push('HB-ONE it is not back in its hunt: ' + JSON.stringify(back));
    if (!done || done.state !== 'returned' || done.session !== back.id) bad.push('HB-ONE the hunt it fell from reads ' + JSON.stringify(done));
    if (await one(db, 'select public.hr_hunt_back_on($1, 0, $2, $3)', [back.u, back.id, back.inst]) !== true) bad.push('HB-ONE the hunt is not told to play its own Risk again');
    const n = await one(db, 'select count(*)::int from public.hunt_sessions'); await sweep(db);
    if (await one(db, 'select count(*)::int from public.hunt_sessions') !== n) bad.push('HB-ONE a second look started another hunt');
    const log = await one(db, "select count(*)::int from public.player_ledger where intent = 'hero_back' and meta->>'hunt_session' = $1", [s[1].id]);
    if (log !== 1) bad.push('HB-ONE ' + log + ' journal rows, want 1');
  });
  await inTx(db, async (s) => {
    for (const x of s) await ends(db, x);
    if ((await plans(db)) !== 'bold') bad.push('HB-ALL the party is coming back and its plan reads ' + await plans(db));
    for (const x of s.slice(0, 3)) await wait(db, x, -60);
    await sweep(db);
    if ((await seats(db)).some((x) => x.open)) bad.push('HB-ALL some went before the last was due');
    await wait(db, s[3], -5); await sweep(db);
    const now = await seats(db), h = await hunt(db, s[0].inst), deep = await one(db, "select public.hr_danger_deepest($1, 'bold', $2)", [GROUND, DEPTH_LIMIT.min]);
    if (!now.every((x) => x.open && x.inst === s[0].inst)) bad.push('HB-ALL they are not in one hunt again: ' + JSON.stringify(now.map((x) => [x.open, x.done])));
    if (h.risk !== 'bold' || h.limit !== DEPTH_LIMIT.min || h.danger > deep) bad.push('HB-ALL the hunt opened again on ' + JSON.stringify(h) + ', want Bold at Depth Limit ' + DEPTH_LIMIT.min);
  });
  await inTx(db, async (s) => {
    await db.query('update public.hunt_instances set depth_limit = $2 where id = $1', [s[0].inst, DEPTH_LIMIT.min]);
    for (const x of s) await ends(db, x);
    if ((await plans(db)) !== 'steady') bad.push('HB-CALM a party that fell at the lowest limit plans ' + await plans(db));
    for (const x of s) await wait(db, x, -5);
    await sweep(db);
    const now = await seats(db), h = await hunt(db, s[0].inst);
    if (!now.every((x) => x.open) || h.risk !== 'steady') bad.push('HB-CALM it came back as ' + JSON.stringify([now.map((x) => x.open), h]));
  });
  await inTx(db, async (s) => {
    await ends(db, s[0]);
    await db.query("update public.hunt_sessions set ended_at = ended_at - interval '1 minute' where id = $1", [s[0].id]);
    for (const x of s.slice(1)) await ends(db, x, 'left');
    await wait(db, s[0], -5); await sweep(db);
    const x = (await seats(db))[0];
    if (x.open || x.done.state === 'back' || x.done.back !== 'over') bad.push('HB-OVER the party went home and its fallen hero reads ' + JSON.stringify(x));
  });
  /* the hunt keeps the Risk it was opened on: what counts is the Risk it plays as the hero falls */
  await inTx(db, async (s) => {
    await ends(db, s[1], 'died', 'steady');
    const x = (await seats(db))[1], h = await hunt(db, s[0].inst);
    if (h.risk !== 'bold') bad.push('HB-AGAIN CONTROL: the hunt itself was to read bold');
    if (!x.done || x.done.state === 'back' || h.limit !== start) bad.push('HB-AGAIN a hunt left on Steady brings its dead back all night: ' + JSON.stringify([x.done, h]));
  });
  /* one save, closed by slot: the hero that fell on Steady is closed before the one that fell first, on Bold */
  await inTx(db, async (s) => {
    const save = (inst) => db.query("select set_config('hr.danger_window', $1, true)", [JSON.stringify({ instance: inst, ends: { [s[1].id]: { risk: 'steady', step: 0 }, [s[2].id]: { risk: 'bold', step: 0 } } })]);
    await save(s[0].inst);
    await ends(db, s[1], 'died', 'steady'); await ends(db, s[2], 'died', 'bold');
    const both = await seats(db);
    if (![both[1], both[2]].every((x) => x.done && x.done.state === 'back')) bad.push('HB-AGAIN one save of two deaths, the later one closed first, brings back ' + JSON.stringify(both.map((x) => x.done && x.done.state)));
  });
  await inTx(db, async (s) => {
    await ends(db, s[1], 'died', 'bold'); await ends(db, s[2], 'died', 'steady');
    const both = await seats(db);
    if (![both[1], both[2]].every((x) => x.done && x.done.state === 'back')) bad.push('HB-AGAIN one fall of two heroes brings back ' + JSON.stringify(both.map((x) => x.done && x.done.state)));
    await db.query("update public.hunt_sessions set after_done = '{\"state\": \"waited\"}' where id = $1", [s[1].id]);
    await ends(db, s[3], 'died', 'steady');
    const last = (await seats(db))[3];
    if (!last.done || last.done.state === 'back') bad.push('HB-AGAIN a hero that fell on Steady holds the door open for the next: ' + JSON.stringify(last.done));
  });
  for (const [what, sql] of [['on Steady', "update public.hunt_instances set risk = 'steady' where id = $1"],
    ['told to leave', 'update public.hunt_sessions set leave_at = now() where instance_id = $1'],
    ['Everyone Returns', 'update public.player_state set party_fall_together = true where (user_id, slot) = (select leader_user, leader_slot from public.hunt_parties where id = $1)']]) {
    await inTx(db, async (s) => {
      await db.query(sql, [s[0].inst]);
      await ends(db, s[1]);
      const x = (await seats(db))[1], h = await hunt(db, s[0].inst);
      if (!x.done || x.done.state === 'back' || h.limit !== start) bad.push('HB-NOT ' + what + ': ' + JSON.stringify([x.done, h]));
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
    await ends(db, s[1]); await ends(db, s[2]);
    await enter(db, s[1]);
    const on = async () => { const x = (await seats(db))[1]; return one(db, 'select public.hr_hunt_back_on($1, 0, $2, $3)', [x.u, x.id, x.inst]); };
    if (await on() !== false) bad.push('HB-HAND the hunt plays Bold again with another hero still on the way');
    await db.query("update public.hunt_sessions set after_done = '{\"state\": \"waited\"}' where id = $1", [s[2].id]);
    if (await on() !== true) bad.push('HB-HAND a hero its player sent back does not set the Risk');
    /* (another falls after it walked in, before its own 15 minutes are up, and is kept in town) */
    await db.query("update public.hunt_sessions set ended_at = now() + interval '1 minute' where id = $1", [s[2].id]);
    if (await on() !== false) bad.push('HB-HAND a death after it walked in is undone');
    await db.query('update public.hunt_sessions set ended_at = now() where id = $1', [s[2].id]);
    await wait(db, s[1], -5);
    const n = await one(db, 'select count(*)::int from public.hunt_sessions'); await sweep(db);
    const d = await one(db, 'select after_done from public.hunt_sessions where id = $1', [s[1].id]);
    if (await one(db, 'select count(*)::int from public.hunt_sessions') !== n || d.state !== 'returned' || d.why !== 'by_hand' || await on() !== true) bad.push('HB-HAND the hero sent back by hand reads ' + JSON.stringify(d));
  });
  await inTx(db, async (s) => {
    await ends(db, s[1]); await ends(db, s[2]);
    await wait(db, s[1], -5); await sweep(db);
    const x = (await seats(db))[1], told = () => one(db, "select (m->>'back')::boolean from jsonb_array_elements(public.hr_hunt_instance_read($1, 0)->'members') m where m->>'user' = $1::uuid::text", [x.u]);
    /* (it stands in the hunt already) */
    await db.query('update public.hunt_sessions set unit_id = 9 where id = $1', [x.id]);
    if (!x.open || await told() !== false) bad.push('HB-TWO the hunt plays Bold again with the other still on the way');
    const r = await asUser(db, s[2].u, 'select public.hr_hunt_back_cancel(0, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) bad.push('HB-TWO CONTROL: Stay in Town answered ' + JSON.stringify(r).slice(0, 200));
    if (await told() !== true) bad.push('HB-TWO the other stays in town and the hunt is left on Steady');
    await ends(db, s[3]);
    await db.query("update public.hunt_sessions set ended_at = now() + interval '1 minute', after_done = '{\"state\": \"waited\"}' where id = $1", [s[3].id]);
    if (await told() !== false) bad.push('HB-TWO a later death is undone by an earlier return');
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
  return bad;
}

/* A REAL DEATH, both doors. Nobody wears armor and no Talents are learned (tests/danger-db.mjs DZ-10's four): the first hero dies on Bold and the others hunt on. */
const BARE = { weapon: 'practice_sword' }, OURS = [{ weapon: 'iron_sword' }, { ...BARE, shield: 'coppercap_shield' }, BARE, BARE];
async function paths(db, door) {
  const bad = [], so = { minWindowMs: 0, quiet: true }, at = (s) => s * 1000 / SWING_MS - 1, LAST = 240;
  const run = await prepare({ heroes: 4, windows: at(LAST), windowMs: SWING_MS, hunt: GROUND, door, still: true, db, level: 60, anchorMs: ANCHOR, gear: (i) => OURS[i], beforeEnter: plan('bold', 800) });
  const world = async () => { const t = await one(db, 'select world::text from public.hunt_instances'); return t ? decodeStored(JSON.parse(t)) : null; };
  await run.warm(so);
  let t = 10, dead = null;
  for (; t <= 200 && !dead; t += 10) { await run.step(at(t), so); dead = (await seats(db)).find((x) => x.why === 'died') || null; }
  const w0 = await world(), before = await seats(db), limit0 = (await hunt(db, before[0].inst)).limit;
  if (!dead || before.filter((x) => x.open).length !== 3 || !w0 || w0.risk !== 'steady') return ['HB-PATHS ' + door + ' CONTROL: one was to fall and three hunt on Steady: ' + JSON.stringify([before.map((x) => [x.open, x.why]), w0 && w0.risk])];
  if (!dead.done || dead.done.state !== 'back' || limit0 !== DEPTH_LIMIT.start - FALLEN.limitDrop) bad.push('HB-PATHS ' + door + ': the settle left ' + JSON.stringify([dead.done, limit0]));
  /* the hunt stands on a day of its own, so the wait and the walk are set to its clock */
  await wait(db, dead, -5); await sweep(db);
  const back = (await seats(db)).find((x) => x.u === dead.u);
  if (!back.open) return [...bad, 'HB-PATHS ' + door + ': it did not come back: ' + JSON.stringify(back)];
  await db.query('update public.hunt_sessions h set entered_at = i.next_swing_at - interval \'1 second\', hunt_from = i.next_swing_at, settled_to = i.next_swing_at, next_swing_at = i.next_swing_at from public.hunt_instances i where i.id = h.instance_id and h.id = $1', [back.id]);
  await db.query('update public.player_state p set stamina_at = i.next_swing_at from public.hunt_instances i where i.id = $2 and p.user_id = $1 and p.slot = 0', [back.u, back.inst]);
  /* it stands up while another is still on the way (`calm` holds the Risk as that would), and the hunt plays Bold once that is settled */
  const calm = (on) => db.query("update public.hunt_sessions set after_done = after_done || jsonb_build_object('calm', $2::boolean) where id = $1", [dead.id, on]);
  await calm(true); await run.step(at(t + 4), so);
  const held = await world();
  if (!held || held.risk !== 'steady' || !(await seats(db)).find((x) => x.u === dead.u).unit_id) bad.push('HB-PATHS ' + door + ' CONTROL: it was to stand in a hunt still on Steady: ' + (held && held.risk));
  if (dead.risk_end !== 'bold') bad.push('HB-PATHS ' + door + ': it fell on Bold and its row reads ' + dead.risk_end);
  await db.query('begin');
  try {
    await ends(db, (await seats(db)).find((x) => x.u === dead.u));
    const twice = (await seats(db)).find((x) => x.u === dead.u);
    if (twice.risk_end !== 'steady' || !twice.done || twice.done.state === 'back') bad.push('HB-AGAIN ' + door + ': it falls again in the hunt left on Steady and reads ' + JSON.stringify([twice.risk_end, twice.done]));
  } finally { await db.query('rollback'); }
  await calm(false); await run.step(at(t + 8), so);
  const w1 = await world(), after = await seats(db);
  if (!w1 || w1.risk !== 'bold') bad.push('HB-PATHS ' + door + ': the hero is back and the hunt still plays ' + (w1 && w1.risk));
  if (!after.every((x) => x.open) || after.find((x) => x.u === dead.u).unit_id === null) bad.push('HB-PATHS ' + door + ': the four do not stand together: ' + JSON.stringify(after.map((x) => [x.open, x.unit_id])));
  return bad;
}

const MUTANTS = [
  { name: 'a hero is back at once', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "'at', v_s.ended_at + make_interval(secs => r.back_s)", repl: "'at', v_s.ended_at", want: /^HB-ONE the fallen hero/ },
  { name: 'the limit never drops', fn: 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', find: "set depth_limit = (v_done->>'limit')::int", repl: 'set depth_limit = i.depth_limit', want: /^HB-ONE the hunt's Depth Limit/ },
  { name: 'a death brings nobody back', fn: 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', find: "if p_end = 'died' then", repl: 'if false then', want: /^HB-ONE/ },
  { name: 'the return looks at no clock', fn: 'public.hr_hunt_after_sweep(integer)', find: " and (s.after_done->>'at')::timestamptz <= now()", repl: '', also: ['public.hr_hunt_back_press(uuid)', " and (h.after_done->>'at')::timestamptz <= now()", ''], want: /^HB-ONE it went before/ },
  { name: 'the fallen party goes one by one', fn: 'public.hr_hunt_back_press(uuid)', find: " and (h.after_done->>'at')::timestamptz > now()) then return 0", repl: ' and false) then return 0', want: /^HB-ALL some went/ },
  { name: 'a fallen party plans Steady though it is coming back', fn: 'public.hr_steady_after_wipe()', find: "->>'calm')::boolean = false then", repl: "->>'calm')::boolean = false and false then", want: /^HB-ALL the party is coming back/ },
  { name: 'a party back in its hunt plays the full limit again', fn: 'public.hr_hunt_back_press(uuid)', find: 'set depth_limit = v_limit,', repl: 'set depth_limit = i.depth_limit,', want: /^HB-ALL the hunt opened/ },
  { name: 'a party falls on Bold at the lowest limit all night', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "'calm', v_calm", repl: "'calm', false", want: /^HB-CALM/ },
  { name: 'a hero goes back to a hunt its party ended', fn: 'public.hr_hunt_back_press(uuid)', find: "h.end_reason <> 'died'", repl: 'false', want: /^HB-OVER/ },
  { name: 'a hunt left on Steady brings its dead back all night', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: 'st.risk = v_s.risk_end and st.break_off', repl: 'false', want: /^HB-AGAIN a hunt left/ },
  { name: 'the rest of one fall stay in town', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "o.id <> v_s.id and (o.after_done->>'state') = 'back' and not st.break_off", repl: 'false', want: /^HB-AGAIN one fall/ },
  { name: 'the order a save closes its heroes in decides who comes back', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: 'e.key <> v_s.id::text and not st.break_off', repl: 'false', want: /^HB-AGAIN one save/ },
  { name: 'a fall on Steady holds the door open', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "= 'back' and not st.break_off", repl: "= 'back'", want: /^HB-AGAIN a hero that fell/ },
  { name: 'Everyone Returns is not asked', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: 'if public.hr_party_fall_together_of(p_user, p_slot, v_i.id) then', repl: 'if false then', want: /^HB-NOT Everyone/ },
  { name: 'a Leave is not asked', fn: 'public.hr_hunt_back_of(uuid,integer,uuid)', find: "current_setting('hr.fell_leaving', true) = p_session::text", repl: 'false', want: /^HB-NOT told/ },
  { name: 'the press does not see a hero the player moved', fn: 'public.hr_hunt_back_press(uuid)', find: 'if exists (select 1 from public.hunt_sessions n where', repl: 'if false and exists (select 1 from public.hunt_sessions n where', also: ['public.hr_hunt_back_press(uuid)', "'gone') <> 'idle' then", "'gone') = 'none' then"], want: /^HB-MOVED/ },
  { name: 'a hero sent back by hand leaves the hunt on Steady', fn: 'public.hr_hunt_back_on(uuid,integer,uuid,uuid)', find: "and d.id <> p_session", repl: 'and false', want: /^HB-HAND a hero its player/ },
  { name: 'a hero kept in town leaves the hunt on Steady', fn: 'public.hr_hunt_instance_read(uuid,integer)', find: "'back', public.hr_hunt_back_on(", repl: "'back', h.unit_id is null and public.hr_hunt_back_on(", want: /^HB-TWO the other stays/ },
  { name: 'an old return undoes a later death', fn: 'public.hr_hunt_back_on(uuid,integer,uuid,uuid)', find: "l.end_reason = 'died'", repl: 'false', want: /^HB-TWO a later death/ },
  { name: 'the hunt plays Bold with a hero still on the way', fn: 'public.hr_hunt_back_on(uuid,integer,uuid,uuid)', find: 'and not exists (select 1 from public.hunt_sessions o', repl: 'and not exists (select 1 from public.hunt_sessions o join public.hunt_sessions z on false', want: /^HB-HAND the hunt plays/ },
  { name: 'a hero that is hunting may press it', fn: 'public.hr_hunt_back_cancel(integer,uuid)', find: 'if v_r is not null then return v_r; end if;\n  select', repl: 'select', want: /^HB-STAY the press of a hero that is hunting/ },
  { name: 'the player\'s press does nothing', fn: 'public.hr_hunt_back_cancel(integer,uuid)', find: "perform public.hr_hunt_back_fall(v_uid, p_slot, v_id, 'stayed');", repl: 'null;', want: /^HB-STAY/ },
  { name: 'the seat goes while the hero waits', fn: 'public.hr_hunt_party_sweep(integer)', find: "or (h.after_done->>'state') = 'back'", repl: '', all: true, want: /^HB-SEAT a hero on its way/ },
  { name: 'the engine hears only a hero standing up', paths: true, fn: 'public.hr_hunt_instance_read(uuid,integer)', find: "'back', public.hr_hunt_back_on(", repl: "'back', h.unit_id is null and public.hr_hunt_back_on(", want: /^HB-PATHS .*still plays steady/ },
  { name: 'the engine is never told', paths: true, fn: 'public.hr_hunt_instance_read(uuid,integer)', find: "'back', public.hr_hunt_back_on(", repl: "'back', false and public.hr_hunt_back_on(", want: /^HB-PATHS .*still plays steady/ },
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
  await prepare({ heroes: 4, windows: 1, hunt: GROUND, door: 'fire', still: true, db, level: 60, beforeEnter: plan('bold', 700) });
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
