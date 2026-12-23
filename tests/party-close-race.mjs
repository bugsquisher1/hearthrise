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
// mutant-anchors: supabase/migrations/1707-party-closed-while-waiting.sql
// ci-step: pg17 | Party closing race - an invite, a Leave and an accept that wait behind a party closing (PostgreSQL 17)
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
