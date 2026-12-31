#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gold-reserve-race.mjs — THE GOLD RESERVE NEVER WAITS ON A HERO, ON REAL BACKENDS (3800-account-gold-reserve.sql, 2026-12-31)
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/gold-reserve-race.mjs [--mutate]
//
// One press sets it for every hero of the account. A GATE connection holds a hero's rows as its party's settle does (player_state, the open session, the instance); a
// press that waited there could be in a ring with it, and PostgreSQL would undo one side (tests/item-rules-race.mjs). So the press must answer while the gate still holds.
//   GX-1  each hero held in turn, out hunting: the press answers, the hunt's hold is written, every hero has the number
//   GX-2  the settle that was under way lands after the press, and its hunt still plays the old reserve
//   GX-3  two presses at once: both answer, one number stands for every hero
// mutant-anchors: supabase/migrations/3800-account-gold-reserve.sql
// ci-step: pg17 | Gold Reserve race - a press for the whole account never waits on a hero (PostgreSQL 17)
// ci-run: node tests/gold-reserve-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gold-reserve-race.mjs --mutate
// Never touches production: tools/pg-replay.mjs's scratch cluster. Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';

const A = '000000c0-0000-4000-a000-000000380001', HUNT = 'millrace_sewer';
const idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
const PUT = 'public.hr_gold_reserve_put(uuid,bigint)';
const MUTANTS = [
  { races: ['GX-1'], why: 'the press takes every hero of the account', find: 'begin\n', to: 'begin\n  perform 1 from public.player_state where user_id = p_user for update;\n' },
  { races: ['GX-1'], why: 'the press takes the hunts', find: 'begin\n', to: 'begin\n  perform 1 from public.hunt_sessions where user_id = p_user for update;\n' },
  { races: ['GX-2'], why: 'a hunt under way is not held', find: "and s.hunt_id <> 'mill_cellar'", to: 'and false' },
];

async function world(m) {
  const { db, name } = await bootPg({ log: () => {} });
  const conns = [], open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), X: await open(), Y: await open() };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  w.one = async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
  if (m) {
    const body = String(await w.one("select replace(pg_get_functiondef($1::regprocedure), chr(13), '')", [PUT]));
    if (body.split(m.find).length !== 2) throw harness('mutant anchor not found once: ' + m.find);
    await db.exec(body.replace(m.find, () => m.to));
  }
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [A]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'race') on conflict (user_id) do nothing", [A]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [A]);
  for (const slot of [0, 1, 2]) {
    const r = await w.one('select public.hr_create_character($1)', [slot]);
    if (!r || r.ok !== true) throw harness('hr_create_character refused ' + JSON.stringify(r).slice(0, 200));
  }
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await db.query('delete from public.hr_rate_counters');
  w.inst = await w.one("insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (gen_random_uuid(), $1, 'party', now(), now()) returning id", [HUNT]);
  w.sid = [];
  for (const slot of [0, 1, 2]) w.sid.push(await w.one('insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id, seat) values ($1, $2, $3, now(), now(), now(), $4, $5) returning id', [A, slot, HUNT, w.inst, slot]));
  return w;
}
async function press(c, value) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [A, JSON.stringify({ sub: A, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const r = (await c.query("select public.hr_company_line_set('gold_reserve', $1, $2::uuid) r", [String(value), idem()])).rows[0].r;
    await c.exec('commit');
    return r.ok === true ? 'ok' : r.error;
  } catch (e) { await c.exec('rollback').catch(() => {}); return 'threw ' + String(e && e.message).slice(0, 160); }
}
/* 'answered', or 'waits' once it is parked on a lock */
async function settles(w, c, p) {
  let done = false; p.finally(() => { done = true; });
  for (const until = Date.now() + 15000; Date.now() < until; await sleep(15)) {
    if (done) return 'answered';
    if (((await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0] || {}).t === 'Lock') return 'waits';
  }
  throw harness('the press neither parked nor answered');
}
const reads = async (w) => (await w.db.query("select public.hr_hunt_supply_of(user_id, slot, 0)->>'gold_floor' v from public.player_state where user_id = $1 order by slot", [A])).rows.map((r) => r.v).join();
const hold = async (w, slot) => {
  await w.gate.exec('begin');
  await w.gate.query('select 1 from public.player_state where user_id = $1 and slot = $2 for update', [A, slot]);
  await w.gate.query('select 1 from public.hunt_sessions where id = $1 for update', [w.sid[slot]]);
  await w.gate.query('select 1 from public.hunt_instances where id = $1 for update', [w.inst]);
};
const RACES = {
  'GX-1': async (w, out) => {
    for (const slot of [0, 1, 2]) {
      const n = 1000 + slot;
      await hold(w, slot);
      const p = press(w.X, n), how = await settles(w, w.X, p);
      await w.gate.exec('rollback');
      const r = await p, now = await reads(w);
      if (how !== 'answered') out.push(`the press waits on hero ${slot}`);
      if (r !== 'ok' || now !== [n, n, n].join()) out.push(`with hero ${slot} held it answered ${r}: ${now}`);
    }
    const held = Number(await w.one('select count(distinct session_id)::text from public.hunt_setup_holds'));
    if (held !== 3) out.push(held + ' of 3 hunts hold the older reserve');
  },
  'GX-2': async (w, out) => {
    await hold(w, 1);
    await press(w.X, 4000);
    await w.gate.query("update public.hunt_sessions set settled_to = settled_to + interval '1 second' where id = $1", [w.sid[1]]);
    await w.gate.exec('commit');
    const plays = (await w.db.query("select public.hr_hunt_setup_of(s)->>'gold_floor' v from public.hunt_sessions s where user_id = $1 order by slot", [A])).rows.map((r) => r.v).join();
    if (plays !== '300,300,300') out.push('the hunts under way play ' + plays);
  },
  'GX-3': async (w, out) => {
    const r = await Promise.all([press(w.X, 5000), press(w.Y, 6000)]), now = await reads(w);
    if (r.join() !== 'ok,ok' || !['5000,5000,5000', '6000,6000,6000'].includes(now)) out.push('two at once answered ' + r + ': ' + now);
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
    for (const m of MUTANTS) for (const id of m.races) {
      const out = await run(id, m);
      if (out.length) console.log(`✓ ${id} goes red: ${m.why} (${out[0].slice(0, 160)})`); else { red++; console.error(`✗ ${id} stayed GREEN: ${m.why}`); }
    }
  } else {
    for (const id of Object.keys(RACES)) {
      const out = await run(id, null);
      if (out.length) { red++; for (const x of out) console.error('✗ ' + id + ': ' + x); } else console.log('✓ ' + id);
    }
  }
  console.log('gold-reserve-race: ' + (red ? red + ' RED' : 'green'));
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('gold-reserve-race: HARNESS ' + String(e && e.message || e).slice(0, 800)); process.exit(2); });
