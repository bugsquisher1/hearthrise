#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/leave-then.mjs — LEAVE THE HUNT, THEN JOIN OR INVITE, FINISHED ON THE SERVER (lane/k9778z-leave, backend-architect, 2026-12-15;
// critic audit 2026-12-13 "still open, needs a server lane" 1). supabase/migrations/1268-leave-then.sql, src/session/party-intents.js
// (leaveThenJoin, leaveThenInvite), src/session/party-home.js (homeThenJoin, homeThenInvite), src/session/leave-then-sections.js.
//
// A Join (or an Invite) pressed on a hero out hunting was a browser sequence: a Leave, a wait of about 30 s for it to land, then the Join.
// A page closed inside that wait left the hero home and nothing joined. Now the press is ONE intent: the server sends the heroes home,
// records what follows, and the sweep (cron hr-leave-then) finishes it through the follow-up's own door once they are home, every gate
// read again, page open or closed. Two accounts, a company of four each (the friends flow: a four's share with one friend is two).
//
//   node tests/leave-then.mjs              the guard (the replayed chain, the real engine, the real client modules)
//   node tests/leave-then.mjs --arm=viewed one arm
//   node tests/leave-then.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
// ci-step: db-replay | Leave then Join or Invite - one intent, the server finishes it, both paths
// ci-run: node tests/leave-then.mjs
// ci-run: node tools/mutant-gate.mjs node tests/leave-then.mjs --mutate
// mutant-anchors: supabase/migrations/1268-leave-then.sql supabase/migrations/1653-hidden-hero-doors.sql src/session/party-home.js src/session/leave-then-sections.js
//
//   LT-CLOSED  BOTH PATHS, THE BROWSER CLOSED: A's four wait in town in one party (A0 leads); B's four hunt the Mill Cellar as one party.
//              A0 invites B0. B0's Join from the hunt (as SQL, no page) sends B0 and B1 home (leave_at, landing at the settle) and records
//              ONE waiting plan; B2 and B3 are never touched. The sweep waits while either is out. The world tick's engine lands both Leaves;
//              the sweep then seats B0 and B1 in A's party (A's newest seats step out), the plan reads done in each hero's envelope, B2
//              and B3 hunt on in B's company, a second sweep moves nothing. An invite that runs out on the walk home drops the plan
//              `invite_expired` and seats nobody; a plan whose hero is not home in half an hour drops `plan_expired`, nothing sent
//   LT-INVITE  THE BROWSER CLOSED: B's four each hunt alone. B0's Invite of A0 from the hunt waits; the tick brings B0 home; the sweep
//              invites (B0 leads a new party, the invite open to A0) and the plan reads `invited`. B1..B3 hunt on
//   LT-VIEWED  BOTH PATHS, THE HUNT VIEWED: the real client (CharacterSession over the server, party-home.js homeThenJoin) sends ONE
//              hr_hunt_leave_join (never hr_hunt_leave, never a second Join), the page reads the waiting plan from the answer's envelope,
//              then (the tick and the sweep between its reads) reads how it ended: B0 and its mate joined. Then an Invite from a hunt, the
//              same: ONE hr_hunt_leave_invite, read back `invited`
//   LT-QUEUE   THE QUEUE AND THE LOCK ORDER (Security S-113 C-1, C-2): the sweep serves the plan longest untried first. A plan whose door
//              answers a refusal for now (its account's own 'party' bucket kept spent: rate_limited) and one whose finish raises stand
//              ahead of an honest plan; with a sweep of ONE each goes to the back when its turn leaves it waiting (tried_at), so the honest
//              plan finishes on the third sweep, the first after each had its turn (50 such ahead of one, the cron's 50: the next sweep).
//              And each press takes the account's plan key before its rate gate (read off the bodies: one backend cannot play a deadlock)
//
// TRUE CONCURRENCY is not here (PGlite is one backend): the finish takes the plan row (skip locked) and the account's plan key (try), a
// press takes the key first, before its rate gate (LT-QUEUE reads that order off the bodies); the §8 self-check of 1268-leave-then.sql
// proves the replay, the refusals, the gates at the finish (plan_replaced, moved_on, plan_expired) and the queue one statement at a time.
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
const CELLAR = 'millrace_sewer', FOOD = 'cooked_shrimp';
const [A, B] = H.UIDS;
const idem = () => crypto.randomUUID();
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await asUser(db, uid);
  try { return await one(db, sql, params); } finally { await asUser(db, ''); }
}
const openOf = (db, uid) => q(db, 'select slot, hunt_id, instance_id, leave_at is not null as leaving from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid]);
const lastEnd = (db, uid, slot) => one(db, `select end_reason from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is not null order by entered_at desc, id limit 1`, [uid, slot]);
const sweep = async (db) => Number(await one(db, 'select public.hr_leave_then_sweep(50)::text'));
const seatsOf = (db, party) => q(db, 'select user_id, slot from public.hunt_party_members where party_id = $1 order by user_id, slot', [party])
  .then((r) => r.map((x) => (x.user_id === A ? 'A' : x.user_id === B ? 'B' : '?') + x.slot).join());
const partyOf = (db, uid, slot) => one(db, 'select public.hr_hunt_party_of($1::uuid, $2)', [uid, slot]);
const viewOf = async (db, uid, slot) => ((await one(db, 'select public.hr_state_of($1, $2)', [uid, slot])) || {}).leave_then;

/* An account's four heroes, named, idle, each with food, a full hunting day. */
const NAMES = { [A]: ['Wren', 'Bryn', 'Tess', 'Dorn'], [B]: ['Marlow', 'Ivo', 'Pell', 'Fay'] };
async function four(db, uid) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name`, [uid, NAMES[uid][0]]);
  for (let s = 0; s < 4; s++) {
    await asUser(db, uid);
    const c = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!c || c.ok !== true) throw new Error('hero ' + s + ' refused: ' + JSON.stringify(c));
    if (s === 0) await ownHeroSlots((sql, p) => db.query(sql, p), uid, 3);
    const named = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[uid][s], idem()]);
    if (!named || named.ok !== true) throw new Error('hero ' + s + ' name refused: ' + JSON.stringify(named));
  }
  await asUser(db, '');
  await db.query("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where user_id = $1", [uid]);
  await db.query('delete from public.player_inventory where user_id = $1', [uid]);
  for (let s = 0; s < 4; s++) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 40)', [uid, s, FOOD]);
}
/* The account's four seated in slot 0's party (the own invites, in town). Answers the party id. */
async function partyOfFour(db, uid) {
  for (const s of [1, 2, 3]) {
    const r = await as(db, uid, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
    if (!r || r.ok !== true) throw new Error('own invite ' + s + ': ' + JSON.stringify(r));
  }
  return partyOf(db, uid, 0);
}
const nowMs = async (db) => Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::text'));
/* Every open hunt of `uid` arrived `minutes` ago with an hour of stamina from then. */
async function backdate(db, uid, minutes) {
  const t = `date_trunc('second', now() - make_interval(mins => ${Number(minutes)}))`;
  for (const s of await q(db, 'select id, slot, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null', [uid])) {
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.id]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.instance_id]);
    await db.query(`update public.player_state set stamina_ms = 3600000, stamina_at = ${t} where user_id = $1 and slot = $2`, [uid, s.slot]);
  }
}
/* THE WORLD TICK, nobody watching: the engine settles every open hunt of `uid` to the database's now, less `lagMs` (one transaction, one
   now(): a Leave pressed in it lands 4 to 6 s on, hr_hunt_close_at, so the walk home is taken as passed by pulling the pending instant to
   now; the setup's tick stops 30 s short, so the Leave has a stretch left to land in). */
async function tick(db, M, uid, lagMs = 0) {
  await db.query(`update public.hunt_sessions set leave_at = least(leave_at, now() - interval '1 second') where user_id = $1 and ended_at is null and leave_at is not null`, [uid]);
  const exec = H.makeExec(db);
  const toMs = await nowMs(db) - lagMs;
  for (let pass = 0; pass < 60; pass++) {
    const open = await openOf(db, uid);
    if (!open.length) return;
    if (pass > 0 && !(await q(db, `select 1 from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id
        where h.user_id = $1 and h.ended_at is null and i.settled_to < to_timestamp($2::double precision / 1000) - interval '2 seconds'`, [uid, toMs])).length) return;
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
  throw new Error('HARNESS: the tick never reached now: ' + JSON.stringify(await openOf(db, uid)));
}
/* THE FRIENDS: A's four in town in one party; B's four out on the Cellar as one party, three minutes in. A0 invites B0. */
async function friends(db, M) {
  await four(db, A);
  await four(db, B);
  const pa = await partyOfFour(db, A);
  const pb = await partyOfFour(db, B);
  const st = await as(db, B, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [CELLAR, idem()]);
  if (!st || st.ok !== true) throw new Error('B\'s start: ' + JSON.stringify(st));
  await backdate(db, B, 3);
  await tick(db, M, B, 30000);
  const out = await openOf(db, B);
  if (out.length !== 4 || out.some((o) => o.instance_id !== pb)) throw new Error('HARNESS: B\'s four are not out as one party: ' + JSON.stringify(out));
  const inv = await as(db, A, 'select public.hr_hunt_party_invite_player(0, $1, 0, $2::uuid)', [B, idem()]);
  if (!inv || inv.ok !== true) throw new Error('A0\'s invite: ' + JSON.stringify(inv));
  const invite = await one(db, 'select id from public.hunt_party_invites where party_id = $1 and to_user = $2 and to_slot = 0', [pa, B]);
  return { pa, pb, invite };
}

/* ── LT-CLOSED ─────────────────────────────────────────────────────────── */
async function closedArm(db, M) {
  const bad = [];
  await H.inTx(db, async () => {
    const { pa, pb, invite } = await friends(db, M);
    const key = idem();
    const press = await as(db, B, 'select public.hr_hunt_leave_join(0, $1::uuid, $2::int[], $3::int[], $4::uuid)', [invite, [1, 2, 3], [1], key]);
    const plan0 = press && press.leave_then && press.leave_then.plan;
    if (!press || press.ok !== true || press.pending !== true || !plan0 || plan0.state !== 'waiting' || plan0.name !== 'Wren'
        || !press.envelopes || !press.envelopes['0'] || !press.envelopes['1']) bad.push('LT-CLOSED the press answered ' + JSON.stringify(press).slice(0, 300));
    const out = await openOf(db, B);
    if (out.filter((o) => o.leaving).map((o) => o.slot).join() !== '0,1') bad.push('LT-CLOSED the press sent home ' + JSON.stringify(out) + ', want B0 and B1 only');
    const again = await as(db, B, 'select public.hr_hunt_leave_join(0, $1::uuid, $2::int[], $3::int[], $4::uuid)', [invite, [1, 2, 3], [1], key]);
    if (!again || again.ok !== true || Number(await one(db, 'select count(*)::text from public.hunt_leave_plans where user_id = $1', [B])) !== 1) bad.push('LT-CLOSED a replayed key answered ' + JSON.stringify(again).slice(0, 200) + ' or wrote a second plan');
    /* nobody home yet: the sweep runs nothing, and the finish itself refuses to run early whoever calls it */
    if (await sweep(db) !== 0 || (await seatsOf(db, pa)) !== 'A0,A1,A2,A3') bad.push('LT-CLOSED the plan ran before the heroes were home: ' + await seatsOf(db, pa));
    const early = await one(db, 'select public.hr_leave_then_run(id) from public.hunt_leave_plans where user_id = $1 and state = $2', [B, 'waiting']);
    if (early !== null || (await seatsOf(db, pa)) !== 'A0,A1,A2,A3') bad.push('LT-CLOSED the plan ran before the heroes were home (the finish called): ' + JSON.stringify(early));
    /* THE WORLD TICK lands both Leaves (nobody watching); B2 and B3 hunt on */
    await tick(db, M, B);
    const after = await openOf(db, B);
    if (after.map((o) => o.slot).join() !== '2,3' || await lastEnd(db, B, 0) !== 'left' || await lastEnd(db, B, 1) !== 'left') bad.push('LT-CLOSED the tick left ' + JSON.stringify(after) + ' open, B0 ended ' + await lastEnd(db, B, 0));
    const n = await sweep(db);
    const seats = await seatsOf(db, pa);
    if (n !== 1 || seats !== 'A0,A1,B0,B1') bad.push('LT-CLOSED the sweep finished ' + n + ' plan(s) and A\'s party is ' + seats + ', want A0,A1,B0,B1');
    for (const s of [0, 1]) {
      const v = await viewOf(db, B, s);
      const p = v && v.plan;
      if (!p || p.state !== 'done' || p.actor !== 0 || !p.result || p.result.joined.join() !== 'Marlow,Ivo') bad.push('LT-CLOSED B' + s + '\'s envelope reads ' + JSON.stringify(v));
    }
    const on = await openOf(db, B);
    if (on.length !== 2 || on.some((o) => o.instance_id !== pb) || (await seatsOf(db, pb)) !== 'B2,B3') bad.push('LT-CLOSED B2 and B3 did not hunt on in B\'s company: ' + JSON.stringify(on) + ' ' + await seatsOf(db, pb));
    if (await sweep(db) !== 0 || (await seatsOf(db, pa)) !== 'A0,A1,B0,B1') bad.push('LT-CLOSED a second sweep moved something');
  });
  /* THE GATE AT THE FINISH: the invite runs out on the walk home: nothing is seated, the plan says why */
  await H.inTx(db, async () => {
    const { pa, invite } = await friends(db, M);
    const press = await as(db, B, 'select public.hr_hunt_leave_join(0, $1::uuid, $2::int[], $3::int[], $4::uuid)', [invite, [1, 2, 3], [1], idem()]);
    if (!press || press.pending !== true) { bad.push('LT-CLOSED HARNESS: the second press answered ' + JSON.stringify(press).slice(0, 200)); return; }
    await db.query(`update public.hunt_party_invites set created_at = now() - public.hr_party_invite_ttl() - interval '1 minute' where id = $1`, [invite]);
    await tick(db, M, B);
    await sweep(db);
    const v = await viewOf(db, B, 0);
    if ((await seatsOf(db, pa)) !== 'A0,A1,A2,A3' || !v || !v.plan || v.plan.state !== 'dropped' || v.plan.why !== 'invite_expired') bad.push('LT-CLOSED an invite that ran out seated ' + await seatsOf(db, pa) + ' and reads ' + JSON.stringify(v));
  });
  /* A HERO THAT NEVER COMES HOME (its Leave stuck behind a settle that does not run): half an hour on the plan drops `plan_expired`, nothing
     sent, and a hero that lands home later is never seated by it */
  await H.inTx(db, async () => {
    const { pa, invite } = await friends(db, M);
    const press = await as(db, B, 'select public.hr_hunt_leave_join(0, $1::uuid, $2::int[], $3::int[], $4::uuid)', [invite, [1, 2, 3], [1], idem()]);
    if (!press || press.pending !== true) { bad.push('LT-CLOSED HARNESS: the third press answered ' + JSON.stringify(press).slice(0, 200)); return; }
    await db.query(`update public.hunt_leave_plans set created_at = now() - interval '31 minutes' where user_id = $1`, [B]);
    const n = await sweep(db);
    const v = await viewOf(db, B, 0);
    await tick(db, M, B);
    await sweep(db);
    if (n !== 1 || !v || !v.plan || v.plan.state !== 'dropped' || v.plan.why !== 'plan_expired' || (await seatsOf(db, pa)) !== 'A0,A1,A2,A3') bad.push('LT-CLOSED a plan past half an hour (' + n + ' finished) reads ' + JSON.stringify(v) + ', A\'s party ' + await seatsOf(db, pa));
  });
  return bad;
}

/* ── LT-INVITE ─────────────────────────────────────────────────────────── */
/* A's four in town in one party; B's four out on the Cellar, each alone (an invite needs the hero home only when it makes the party). */
async function apart(db, M) {
  await four(db, A);
  await four(db, B);
  await partyOfFour(db, A);
  for (const s of [0, 1, 2, 3]) {
    const r = await as(db, B, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [s, CELLAR, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
    if (!r || r.ok !== true) throw new Error('B' + s + ' enter: ' + JSON.stringify(r));
  }
  await backdate(db, B, 3);
  await tick(db, M, B, 30000);
  if ((await openOf(db, B)).length !== 4) throw new Error('HARNESS: B\'s four are not out: ' + JSON.stringify(await openOf(db, B)));
}
async function inviteArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await apart(db, M);
    const plain = await as(db, B, 'select public.hr_hunt_party_invite_player(0, $1, 0, $2::uuid)', [A, idem()]);
    if (!plain || plain.error !== 'hunt_open') bad.push('LT-INVITE CONTROL: a plain invite from a hunt answered ' + JSON.stringify(plain) + ', want hunt_open');
    const press = await as(db, B, 'select public.hr_hunt_leave_invite(0, $1::uuid, 0, null, $2::uuid)', [A, idem()]);
    if (!press || press.ok !== true || press.pending !== true || !press.leave_then || !press.leave_then.plan || press.leave_then.plan.name !== 'Wren') bad.push('LT-INVITE the press answered ' + JSON.stringify(press).slice(0, 300));
    if ((await openOf(db, B)).filter((o) => o.leaving).map((o) => o.slot).join() !== '0') bad.push('LT-INVITE the press sent home ' + JSON.stringify(await openOf(db, B)));
    if (await sweep(db) !== 0) bad.push('LT-INVITE the invite went before B0 was home');
    await tick(db, M, B);
    const n = await sweep(db);
    const pb = await partyOf(db, B, 0);
    const inv = pb ? await one(db, 'select count(*)::text from public.hunt_party_invites where party_id = $1 and to_user = $2 and to_slot = 0', [pb, A]) : '0';
    const v = await viewOf(db, B, 0);
    if (n !== 1 || !pb || inv !== '1' || !(await one(db, 'select leader_user = $2 and leader_slot = 0 from public.hunt_parties where id = $1', [pb, B]))) bad.push('LT-INVITE the sweep finished ' + n + ', B0\'s party ' + pb + ', invites to A0 ' + inv);
    if (!v || !v.plan || v.plan.state !== 'done' || !v.plan.result || v.plan.result.invited !== 'Wren') bad.push('LT-INVITE B0\'s envelope reads ' + JSON.stringify(v));
    if ((await openOf(db, B)).map((o) => o.slot).join() !== '1,2,3') bad.push('LT-INVITE B1..B3 did not hunt on: ' + JSON.stringify(await openOf(db, B)));
    return bad;
  });
}

/* ── LT-VIEWED ─────────────────────────────────────────────────────────── */
const CAST = { p_idem: 'uuid', p_slot: 'int', p_invite: 'uuid', p_bring: 'int[]', p_leave: 'int[]', p_target: 'uuid', p_target_slot: 'int', p_name: 'text',
  p_other_slot: 'int', p_hunt: 'text' };
/* The server link the client holds (src/session/server.js's answer shape), each RPC run as `uid` on the replayed chain; the engine answers
   as a dropped network (the page's own settle is not this test's subject: the world tick is). */
function bridge(db, uid) {
  const calls = [];
  const rpc = async (name, args) => {
    calls.push([name, args]);
    if (!/^hr_[a-z0-9_]+$/.test(name)) throw new Error('bridge: ' + name);
    const keys = Object.keys(args || {});
    const sql = 'select public.' + name + '(' + keys.map((k, i) => k + ' => $' + (i + 1) + (CAST[k] ? '::' + CAST[k] : '')).join(', ') + ') as r';
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    await asUser(db, uid);
    try { return { ok: true, status: 200, closed: false, body: (await q(db, sql, keys.map((k) => args[k])))[0].r }; } finally { await asUser(db, ''); }
  };
  const accrue = async (body) => { calls.push(['hr-accrue', body]); return { ok: false, status: 0, closed: false, error: 'network' }; };
  return { calls, rpc, accrue };
}
async function clientOf(db, uid) {
  const C = await imp('src/session/character-session.js');
  const server = bridge(db, uid);
  const list = [0, 1, 2, 3].map((s) => new C.CharacterSession({ slot: s, uid, server, setTimer: () => 0, clearTimer: () => {}, viewed: s === 0 }));
  const account = { userId: uid, server, character: (s) => list.find((c) => c.slot === s) || null, characters: () => list };
  for (const cs of list) await cs.load();
  return { server, list, account };
}
/* the intents the press sent: not the session's own reads (hr_load) or the engine's hello */
const intentsOf = (calls) => calls.filter(([n, a]) => n !== 'hr_load' && !(n === 'hr-accrue' && !(a && a.verb))).map(([n]) => n);
async function viewedArm(db, M) {
  const bad = [];
  const PH = await imp('src/session/party-home.js');
  const LT = await imp('src/session/leave-then-sections.js');
  const PS = await imp('src/session/party-sections.js');
  await H.inTx(db, async () => {
    const { pa, invite } = await friends(db, M);
    const { server, list, account } = await clientOf(db, B);
    const c0 = server.calls.length;
    let seen = null;
    /* between the page's reads, the server's world goes on: the tick lands the Leaves, the cron runs the sweep */
    const pause = async () => {
      if (!seen) seen = { plan: LT.ownPlanOf(list[0]), leaving: list.filter((c) => c.leaveAt() !== null).map((c) => c.slot) };
      await tick(db, M, B);
      await sweep(db);
    };
    const r = await PH.homeThenJoin(account, list[0], invite, { pause, tries: 4 });
    const calls = server.calls.slice(c0);
    const sent = intentsOf(calls);
    const args = (calls.find(([n]) => n === 'hr_hunt_leave_join') || [])[1] || {};
    if (sent.join() !== 'hr_hunt_leave_join') bad.push('LT-VIEWED the Join from a hunt sent ' + JSON.stringify(sent) + ', want ONE hr_hunt_leave_join');
    if (!Array.isArray(args.p_leave) || args.p_leave.length !== 1 || args.p_bring[0] !== args.p_leave[0]) bad.push('LT-VIEWED the press asked ' + JSON.stringify(args) + ', want one mate home, first in the bring list');
    const mate = (args.p_leave || [])[0];
    if (!seen || !seen.plan || seen.plan.state !== 'waiting' || seen.leaving.join() !== [0, mate].sort().join()) bad.push('LT-VIEWED while it waited the page read ' + JSON.stringify(seen));
    if (!r || r.ok !== true || r.cameHome !== true || r.joined.join() !== ['Marlow', NAMES[B][mate]].join()) bad.push('LT-VIEWED the press read ' + JSON.stringify(r));
    const seats = await seatsOf(db, pa);
    if (seats !== ['A0', 'A1', 'B0', 'B' + mate].join()) bad.push('LT-VIEWED A\'s party is ' + seats);
    const pm = PS.partyMembershipOf(list[0]);
    if (!pm || pm.id !== pa) bad.push('LT-VIEWED the page shows B0 in ' + JSON.stringify(pm && pm.id) + ', want A\'s party');
  });
  /* AN INVITE FROM A HUNT, viewed: ONE hr_hunt_leave_invite, read back */
  await H.inTx(db, async () => {
    await apart(db, M);
    const { server, list, account } = await clientOf(db, B);
    const c0 = server.calls.length;
    const pause = async () => { await tick(db, M, B); await sweep(db); };
    const r = await PH.homeThenInvite(account, list[0], { id: A, slot: 0 }, { pause, tries: 4 });
    const sent = intentsOf(server.calls.slice(c0));
    if (sent.join() !== 'hr_hunt_leave_invite') bad.push('LT-VIEWED the Invite from a hunt sent ' + JSON.stringify(sent) + ', want ONE hr_hunt_leave_invite');
    if (!r || r.ok !== true || r.cameHome !== true || r.invited !== 'Wren') bad.push('LT-VIEWED the Invite read ' + JSON.stringify(r));
    const pb = await partyOf(db, B, 0);
    if (!pb || await one(db, 'select count(*)::text from public.hunt_party_invites where party_id = $1 and to_user = $2', [pb, A]) !== '1') bad.push('LT-VIEWED no invite to A0 stands');
  });
  return bad;
}

/* ── LT-QUEUE ──────────────────────────────────────────────────────────── */
const PRESSES = ['hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)', 'hr_hunt_leave_invite(integer,uuid,integer,text,uuid)'];
async function queueArm(db) {
  return H.inTx(db, async () => {
    const bad = [];
    /* THE LOCK ORDER: a press that took the 'party' counter row and then waited on the plan key a finish held, while that finish's door
       waited on the row, was a deadlock (40P01). The key comes first. */
    for (const fn of PRESSES) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', ['public.' + fn])).split('\r').join('');
      const key = def.indexOf('perform public.hr_leave_then_key(v_uid, true);'), gate = def.indexOf("hr_rpc_gate('party')");
      if (key < 0 || gate < 0 || key > gate) bad.push('LT-QUEUE ' + fn.split('(')[0] + ' takes its rate gate before the plan key (a press and a finish of one account can deadlock)');
    }
    /* THE QUEUE: three plans due at once (nothing to wait on), planted as the press writes them; A's 'party' bucket spent for the minute */
    await four(db, A);
    await four(db, B);
    const plant = (uid, slot, kind, args, ago) => one(db, `insert into public.hunt_leave_plans (user_id, slot, kind, args, slots, waits, name, idem, created_at)
        values ($1, $2, $3, $4::jsonb, array[$2]::int[], '{}', 'probe', gen_random_uuid(), now() - make_interval(mins => $5)) returning id`, [uid, slot, kind, JSON.stringify(args), ago]);
    const busy = await plant(A, 1, 'invite', { user: B, slot: 0 }, 3);              // its door answers rate_limited
    const raises = await plant(A, 2, 'join', { invite: 'not-a-uuid', bring: [] }, 2);   // its finish raises (no uuid)
    const honest = await plant(B, 1, 'invite', { user: A, slot: 3 }, 1);            // B1, in town, invites A3: its door decides it
    await db.query('delete from public.hr_rate_counters where user_id = any ($1::uuid[])', [[A, B]]);
    await asUser(db, A);
    await one(db, "select count(*)::text from generate_series(1, 200) g where public.hr_rpc_gate('party')");
    await asUser(db, '');
    const read = (id) => one(db, "select state || ':' || coalesce(why, '-') || ':' || (tried_at is not null) from public.hunt_leave_plans where id = $1", [id]);
    const once = async () => Number(await one(db, 'select public.hr_leave_then_sweep(1)::text'));
    const first = [await once(), await once()];
    const held = await read(honest);
    const n = await once();
    const end = await read(honest);
    if (first.join() !== '0,0' || !held.startsWith('waiting:')) bad.push('LT-QUEUE CONTROL: the two sweeps of one ahead finished ' + first + ' and left B1\'s plan ' + held);
    if (n !== 1 || end.startsWith('waiting:') || /rate_limited|intent_in_flight/.test(end)) bad.push('LT-QUEUE an honest plan behind a refused-for-now plan and a raising one did not finish on the next sweep (finished ' + n + ', it reads ' + end + ')');
    const ahead = [await read(busy), await read(raises)];
    if (ahead.join() !== 'waiting:-:true,waiting:-:true') bad.push('LT-QUEUE the plans ahead read ' + ahead.join(' / ') + ', want both still waiting, each tried');
    return bad;
  });
}

const ARMS = { closed: closedArm, invite: inviteArm, viewed: viewedArm, queue: queueArm };

/* ── --mutate: each planted defect must turn its arm red ─────────────── */
const MUTANTS = [
  { name: 'the finish runs while a hero is still out', arm: 'closed', want: /LT-CLOSED the plan ran before/, fn: 'public.hr_leave_then_run(uuid)',
    find: '  elsif exists (select 1 from public.hunt_sessions h where h.id = any (v_p.waits) and h.ended_at is null) then\n    return null;\n', replace: '' },
  { name: 'a plan whose hero never comes home waits forever', arm: 'closed', want: /LT-CLOSED a plan past half an hour/, fn: 'public.hr_leave_then_sweep(integer)',
    find: "and (p.created_at <= now() - interval '30 minutes'\n                      or not exists", replace: "and (false\n                      or not exists" },
  { name: 'a plan past half an hour runs its Join anyway', arm: 'closed', want: /LT-CLOSED a plan past half an hour/, fn: 'public.hr_leave_then_run(uuid)',
    find: "  if v_p.created_at <= now() - interval '30 minutes' then\n    v_why := 'plan_expired';\n  elsif", replace: '  if' },
  { name: 'the press sends no mate home', arm: 'closed', want: /LT-CLOSED the press sent home/, fn: 'public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)',
    find: '  v_slots := array[p_slot] || v_leave;', replace: '  v_slots := array[p_slot];' },
  { name: 'the press leaves the hunt but records nothing', arm: 'closed', want: /LT-CLOSED (the press answered|the sweep finished)/, fn: 'public.hr_leave_then_open(uuid,integer,text,jsonb,integer[],text,uuid)',
    find: "  insert into public.hunt_leave_plans (user_id, slot, kind, args, slots, waits, name, idem)\n    values (p_uid, p_slot, p_kind, p_args, p_slots, v_waits, p_name, p_idem)\n    returning id into v_id;",
    replace: '  v_id := null;' },
  { name: 'the finish skips the bring list (the asker joins alone)', arm: 'closed', want: /LT-CLOSED the sweep finished/, fn: 'public.hr_leave_then_run(uuid)',
    find: "array(select x.v::int from jsonb_array_elements_text(v_p.args->'bring') with ordinality x(v, n) order by x.n)", replace: "'{}'::int[]" },
  { name: 'a refused finish reads done', arm: 'closed', want: /LT-CLOSED an invite that ran out/, fn: 'public.hr_leave_then_run(uuid)',
    find: "      v_why := left(regexp_replace(lower(coalesce(v_r->>'error', 'refused')), '[^a-z_]', '_', 'g'), 48);", replace: '      null;' },
  { name: 'a mate brought home reads no plan', arm: 'closed', want: /LT-CLOSED B1's envelope/, fn: 'public.hr_leave_then_view(uuid,integer)',
    find: 'where p.user_id = p_user and p_slot = any (p.slots)', replace: 'where p.user_id = p_user and p_slot = p.slot' },
  { name: 'an invite from a hunt goes at once (hunt_open)', arm: 'invite', want: /LT-INVITE the press answered/, fn: 'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)',
    find: '     or not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null) then', replace: '     or true then' },
  { name: 'the sweep serves the oldest press first (a refused plan holds the front)', arm: 'queue', want: /LT-QUEUE an honest plan behind/, fn: 'public.hr_leave_then_sweep(integer)',
    find: '               order by coalesce(p.tried_at, p.created_at), p.id', replace: '               order by p.created_at, p.id' },
  { name: 'a refusal for now keeps its place in the queue', arm: 'queue', want: /LT-QUEUE an honest plan behind/, fn: 'public.hr_leave_then_run(uuid)',
    find: "      update public.hunt_leave_plans set tried_at = now() where id = v_p.id and state = 'waiting';\n", replace: '' },
  { name: 'a finish that raises keeps its place in the queue', arm: 'queue', want: /LT-QUEUE an honest plan behind/, fn: 'public.hr_leave_then_sweep(integer)',
    find: "      update public.hunt_leave_plans set tried_at = now()\n       where id = (select q.id from public.hunt_leave_plans q where q.id = v_id and q.state = 'waiting' for update skip locked);\n", replace: '' },
  { name: 'the Join press takes its rate gate before the plan key', arm: 'queue', want: /LT-QUEUE hr_hunt_leave_join takes its rate gate/, fn: 'public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)',
    find: "  perform public.hr_leave_then_key(v_uid, true);\n  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n",
    replace: "  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n  perform public.hr_leave_then_key(v_uid, true);\n" },
  { name: 'the Invite press takes its rate gate before the plan key', arm: 'queue', want: /LT-QUEUE hr_hunt_leave_invite takes its rate gate/, fn: 'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)',
    find: "  perform public.hr_leave_then_key(v_uid, true);\n  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n",
    replace: "  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;\n  perform public.hr_leave_then_key(v_uid, true);\n" },
  { name: 'the finish invites nobody', arm: 'invite', want: /LT-INVITE the sweep finished/, fn: 'public.hr_leave_then_run(uuid)',
    find: "public.hr_party_invite_known(v_p.slot, (v_p.args->>'user')::uuid, (v_p.args->>'slot')::int, v_key)",
    replace: "jsonb_build_object('ok', true, 'invited', 'Wren')" },
  /* the client: a mutant planted in the file, the arm run in a child (the module cache would keep the unplanted copy) */
  { name: 'the page leaves the hunt and joins itself (the old browser sequence)', arm: 'viewed', want: /LT-VIEWED the Join from a hunt sent/,
    src: ['src/session/party-home.js', '  if (!home.length) return joinWith(account, cs, invite);', '  for (const h of home) await h.leaveHunt();\n  if (o.pause) await o.pause();\n  return joinWith(account, cs, invite);'] },
  { name: 'the page reads a mate\'s plan as its own', arm: 'viewed', want: /LT-VIEWED/,
    src: ['src/session/leave-then-sections.js', 'return s && s.plan && cs && s.plan.actor === cs.slot ? s.plan : null;', 'return s && s.plan && cs && s.plan.actor !== cs.slot ? s.plan : null;'] },
  { name: 'the page never reads the plan\'s end', arm: 'viewed', want: /LT-VIEWED the (press|Invite) read/,
    src: ['src/session/leave-then-sections.js', "  if (!isObj(s) || !Object.prototype.hasOwnProperty.call(s, 'plan')) return null;", '  return null;'] },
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
  try { ({ db } = await bootReplay()); await H.pinDice(db); await db.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine'); }
  catch (e) { console.error('leave-then: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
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
          const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'leave-then.mjs'), '--arm=' + m.arm], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
          return String(r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL  ')).map((l) => l.slice(6));
        });
      }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 160)}`);
    }
    console.log(escaped ? `leave-then --mutate: ${escaped} ESCAPED` : `leave-then --mutate: ${list.length}/${list.length} caught`);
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
  console.log(bad.length ? `leave-then: ${bad.length} FAILED` : 'leave-then: green (' + ran.join(', ') + ')');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
