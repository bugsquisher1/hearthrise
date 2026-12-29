#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/party-close-race.mjs — A PARTY THAT CLOSES WHILE ANOTHER PRESS WAITS FOR IT, ON REAL BACKENDS (S-247, 1707-party-closed-while-waiting.sql, 2026-12-23)
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/party-close-race.mjs [--mutate]
//
// PostgreSQL 17, real connections, as tests/market-race.mjs: a GATE connection holds the party's row, each press starts once the one before it is parked
// on a lock, the gate lets go. Two heroes of two accounts (A, who leads, and B) in one party; C is invited.
//   PC-1  B's Leave closes the party while A's invite waits: the invitation is in an open party A leads, and C reads it; the closed one holds none
//   PC-2  A and B Leave at once: the first closes the party, the second is told it is in no party, never an error
//   PC-3  B's Leave closes the party while A adds a second hero of the account: both sit in an open party A leads, no seat is left in the closed one
//   PC-4  an accept waits on a party that closes: one refusal, and C sits in no party
// A HUNT THAT ENDS WHILE A PRESS INTO IT WAITS (S-269, 1912-party-told-before-bold.sql): the gate is the settle that ends the party's last hunter, holding the hunt's
// row; the leader's next hunt is on Bold, and the press was shown Steady. Judged before that row was let go, the friend was let in and the new hunt opened on Bold.
//   PC-5  B's Join Hunt waits: refused `risk_changed`, and B is in no hunt
//   PC-6  B's Carry On waits: B stays in town
//   PC-7  A's Start waits: nobody goes, and B is told of Bold first
// mutant-anchors: supabase/migrations/1707-party-closed-while-waiting.sql supabase/migrations/1912-party-told-before-bold.sql
// ci-step: pg17 | Party closing race - an invite, a Leave and an accept that wait behind a party closing, a join behind a hunt ending (PostgreSQL 17)
// ci-run: node tests/party-close-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/party-close-race.mjs --mutate
// Never touches production: tools/pg-replay.mjs's scratch cluster. Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';

const [A, B, C] = [1, 2, 3].map((n) => '000000c0-0000-4000-a000-00000017071' + n);
const idem = () => crypto.randomUUID();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
const CLOSED = "if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = ";
const MUTANTS = {
  invite_never_looks_again: { race: 'PC-1', why: 'the invite never looks again: it is written into the closed party', fn: 'public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)', find: CLOSED + 'p_uid', to: 'if false and not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_uid' },
  own_hero_never_looks_again: { race: 'PC-3', why: 'the seat never looks again: the hero is seated in the closed party, and no other party can take it', fn: 'public.hr_party_seat_own(uuid,integer,integer)', find: CLOSED + 'p_user', to: 'if false and not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_user' },
  leave_never_looks_again: { race: 'PC-2', why: 'the Leave never looks again: it breaks on a party with no seats', fn: 'public.hr_hunt_party_leave(integer,uuid)', find: CLOSED + 'v_uid', to: 'if false and not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid' },
  join_judged_never: { race: 'PC-5', why: 'the join is not judged once it is in', fn: 'public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid,text)', find: 'if public.hr_party_risk_above(v_party, v_uid, p_risk) then', to: 'if false then' },
  carry_judged_never: { race: 'PC-6', why: 'the Carry On is judged only before it waits', fn: 'public.hr_carry_on(integer[],bigint,uuid,jsonb)', find: 'if public.hr_party_risk_above(', to: 'if false and public.hr_party_risk_above(' },
  start_reads_first: { race: 'PC-7', why: 'the Start reads the Risk before the hunt\'s row is its own', fn: 'public.hr_hunt_party_start(integer,text,uuid)', find: '  perform 1 from public.hunt_instances where id = v_pid for update;', to: '' },
};

async function world(m) {
  const { db, name } = await bootPg({ log: () => {} });
  const conns = [];
  const open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), X: await open(), Y: await open() };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  w.one = async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
  if (m) {
    const body = String(await w.one('select pg_get_functiondef($1::regprocedure)', [m.fn]));
    if (body.split(m.find).length !== 2) throw harness('mutant anchor not found once in ' + m.fn);
    await db.exec(body.replace(m.find, () => m.to));
  }
  for (const u of [A, B, C]) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'race') on conflict (user_id) do nothing", [u]);
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [u]);
    for (const slot of u === A ? [0, 1] : [0]) {
      const r = await w.one('select public.hr_create_character($1)', [slot]);
      if (!r || r.ok !== true) throw harness('hr_create_character refused ' + JSON.stringify(r).slice(0, 200));
    }
  }
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  w.party = await w.one('select public.hr_party_open($1::uuid, 0)', [A]);
  await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, 1)', [w.party, B]);
  return w;
}

/* one press as its player, in its own transaction; one that raises answers { threw } */
async function press(c, uid, sql, params) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const r = Object.values((await c.query(sql, params)).rows[0])[0];
    await c.exec('commit');
    return r;
  } catch (e) { await c.exec('rollback').catch(() => {}); return { threw: String(e && e.message).slice(0, 160) }; }
}
const leave = (c, u) => press(c, u, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]);
const said = (r) => (r.threw ? 'threw ' + r.threw : r.ok === true ? 'ok' : r.error);

async function race(w, first, second) {
  await w.gate.exec('begin');
  await w.gate.query('select 1 from public.hunt_parties where id = $1 for update', [w.party]);
  const runs = [];
  for (const [c, go] of [[w.X, first], [w.Y, second]]) {
    let done = false; const p = go(c).finally(() => { done = true; }), until = Date.now() + 15000;
    runs.push(p);
    for (;;) {
      if (done) throw harness('a press answered before the party\'s row was let go: ' + said(await p));
      const s = (await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0];
      if (s && s.t === 'Lock') break;
      if (Date.now() > until) throw harness('a press neither parked nor answered');
      await sleep(25);
    }
  }
  await w.gate.exec('commit');
  return (await Promise.all(runs)).map(said);
}

/* A and B hunt on Steady, B comes home, and the leader's next hunt is on Bold (`lead` 1: A's second hero hunts on alone, and A's first presses Start). Then `go` waits
   on the settle that ends the last hunter. */
async function hunting(w, lead) {
  const q = (sql, p) => w.db.query(sql, p), hunt = await w.one('select g.hunt_id from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1');
  await q('update public.hr_hunt_config set enabled = true where id');
  await q("update public.player_state set active_kind = 'idle', active_id = null where user_id = any ($1::uuid[])", [[A, B]]);
  await q('insert into public.social_presence (user_id, slot, seen_at) select u, 0, now() from unnest($1::uuid[]) u on conflict (user_id) do update set seen_at = now()', [[A, B]]);
  const ok = async (what, u, sql, p) => { const r = await press(w.X, u, sql, p); if (said(r) !== 'ok') throw harness(what + ' answered ' + said(r)); await q('delete from public.hr_rate_counters'); };
  if (lead) await ok('the own invite', A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
  await ok('Depth Limit 25', A, "select public.hr_hunt_depth_limit_set(0, 25, $1::uuid)", [idem()]);
  await ok('the Start on Steady', A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [hunt, idem()]);
  const end = (c, u, slot, why) => c.query('select public.hr_hunt_close(h.id, $3, now(), true) from public.hunt_sessions h where h.ended_at is null and h.user_id = $1 and h.slot = $2', [u, slot, why]);
  await end(w.db, B, 0, 'left'); if (lead) await end(w.db, A, 0, 'left');
  await q("update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 36000000, stamina_at = now() where (user_id, slot) in (($1, 0), ($2, 0))", [B, lead ? A : B]);
  await ok('Depth Limit 35', A, "select public.hr_hunt_depth_limit_set(0, 35, $1::uuid)", [idem()]);
  const at = await w.one('select public.hr_party_hunt_risk($1)', [w.party]);
  if (at !== 'steady') throw harness('the hunt under way plays ' + at);
  const settle = async (go) => {
    await w.gate.exec('begin'); await w.gate.query('select 1 from public.hunt_instances where id = $1 for update', [w.party]);
    let done = false; const run = go(w.X).finally(() => { done = true; }), until = Date.now() + 15000;
    for (;;) {
      if (done) throw harness('the press answered before the hunt\'s row was let go: ' + said(await run));
      if (((await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [w.X.pid])).rows[0] || {}).t === 'Lock') break;
      if (Date.now() > until) throw harness('the press neither parked nor answered');
      await sleep(25);
    }
    await end(w.gate, A, lead ? 1 : 0, 'stamina'); await w.gate.exec('commit');
    return run;
  };
  return { hunt, settle, out: async () => (await q("select right(user_id::text, 1) || slot as h from public.hunt_sessions where ended_at is null order by 1")).rows.map((r) => r.h).join() };
}

const RACES = {
  'PC-1': async (w, out) => {
    const r = await race(w, (c) => leave(c, B), (c) => press(c, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [C, idem()]));
    const at = (await w.db.query('select p.id, p.closed_at, p.leader_user from public.hunt_party_invites i join public.hunt_parties p on p.id = i.party_id where i.to_user = $1', [C])).rows;
    if (r.join() !== 'ok,ok') out.push('the two answered ' + r);
    if (at.length !== 1 || at[0].closed_at || at[0].leader_user !== A || at[0].id === w.party) out.push('the invitation stands in ' + JSON.stringify(at));
    if ((await w.one('select public.hr_hunt_party_of($1::uuid, 0)', [A])) !== (at[0] || {}).id) out.push('A is not in the party its invitation names');
  },
  'PC-2': async (w, out) => {
    const r = await race(w, (c) => leave(c, B), (c) => leave(c, A));
    if (r.join() !== 'ok,no_party') out.push('the two Leaves answered ' + r);
  },
  'PC-3': async (w, out) => {
    const r = await race(w, (c) => leave(c, B), (c) => press(c, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]));
    const at = (await w.db.query('select p.id, p.closed_at, m.slot from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id where m.user_id = $1 order by m.slot', [A])).rows;
    if (r.join() !== 'ok,ok') out.push('the two answered ' + r);
    if (at.length !== 2 || at.some((x) => x.closed_at || x.id === w.party || x.id !== at[0].id)) out.push('the two heroes sit in ' + JSON.stringify(at));
  },
  'PC-4': async (w, out) => {
    const id = await w.one("insert into public.hunt_party_invites (party_id, from_user, from_slot, to_user, to_slot) values ($1, $2, 0, $3, 0) returning id", [w.party, A, C]);
    const r = await race(w, (c) => press(c, A, 'select public.hr_hunt_party_disband(0, $1::uuid)', [idem()]), (c) => press(c, C, 'select public.hr_hunt_party_join_with(0, $1::uuid, $2::int[], $3::uuid)', [id, [], idem()]));
    if (r[0] !== 'ok' || r[1] === 'ok' || /^threw/.test(r[1])) out.push('the close and the accept answered ' + r);
    if (await w.one('select public.hr_hunt_party_of($1::uuid, 0)', [C])) out.push('C sits in a party');
  },
  'PC-5': async (w, out) => {
    const h = await hunting(w, 0), r = await h.settle((c) => press(c, B, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, 'steady')", [h.hunt, idem()]));
    if (r.error !== 'risk_changed' || await h.out()) out.push('shown Steady, B\'s join answered ' + said(r) + ', out ' + await h.out());
  },
  'PC-6': async (w, out) => {
    const h = await hunting(w, 0), plan = await press(w.X, B, 'select public.hr_carry_on_plan(array[0])'), gold = ((plan && plan.plan) || plan || {}).gold;
    const r = await h.settle((c) => press(c, B, `select public.hr_carry_on(array[0], $1, $2::uuid, '{"0":"steady"}'::jsonb)`, [gold || 0, idem()]));
    if (/^threw/.test(said(r)) || await h.out()) out.push('shown Steady, B\'s Carry On answered ' + said(r) + ', out ' + await h.out());
  },
  'PC-7': async (w, out) => {
    const h = await hunting(w, 1), r = await h.settle((c) => press(c, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [h.hunt, idem()]));
    const told = await w.one("select string_agg(n.risk, ',') from public.party_notices n where n.user_id = $1 and n.kind = 'ground_warn'", [B]);
    if (r.error !== 'party_told' || await h.out() || told !== 'bold') out.push('the Start answered ' + said(r) + ', out ' + await h.out() + ', B told of ' + told);
  },
};

async function run(id, m) {
  const w = await world(m), out = [];
  try { await RACES[id](w, out); } finally { await w.close(); }
  return out;
}

async function main() {
  let red = 0;
  if (process.argv.includes('--mutate')) {
    for (const [name, m] of Object.entries(MUTANTS)) {
      const out = await run(m.race, m);
      if (out.length) console.log(`✓ ${m.race} goes red on ${name}: ${m.why} (${out[0].slice(0, 200)})`);
      else { red++; console.error(`✗ ${m.race} stayed GREEN on ${name}: ${m.why}`); }
    }
  } else {
    for (const id of Object.keys(RACES)) {
      const out = await run(id, null);
      if (out.length) { red++; for (const x of out) console.error('✗ ' + id + ': ' + x); } else console.log('✓ ' + id);
    }
  }
  console.log('party-close-race: ' + (red ? red + ' RED' : 'green'));
  process.exit(red ? 1 : 0);
}

main().catch((e) => { console.error('party-close-race: HARNESS ' + String(e && e.message || e).slice(0, 800)); process.exit(2); });
