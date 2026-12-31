#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/item-rules-race.mjs — A LOCK OR A LOOT RULE NEVER WAITS ON A SECOND HERO, ON REAL BACKENDS (3761-account-item-rules.sql, 2026-12-31)
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/item-rules-race.mjs [--mutate]
//
// One press writes every hero of the account, and names one. A GATE connection holds the rows of another hero of the account as its party's settle and its Start do
// (player_state, the open session, the instance), then asks for the named hero too: a press that waited on the second hero would now be in a ring, and PostgreSQL
// would undo one side (40P01). So the press must answer while the gate still holds.
//   IR-1  Lock Item on hero 1, with hero 0 held     IR-2  Lock Item on hero 0, with hero 1 held
//   IR-3  a loot rule                               IR-4  several items in one press
//   IR-5  a hero out hunting is held: its hold is written, and its session is not waited on
//   IR-6  two presses for two heroes at once: the second waits for the first (the account's key), both land, and every hero ends the same
//   IR-7  the holds of a hero's oldest hunt go with that hunt as a new one opens, under the hero's lock, while a press for the hero waits on it
//   IR-8  a hero made while a press runs waits for it, and starts with what it wrote
// mutant-anchors: supabase/migrations/3761-account-item-rules.sql
// ci-step: pg17 | Item locks and loot rules race - a press for every hero never waits on a second hero (PostgreSQL 17)
// ci-run: node tests/item-rules-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-rules-race.mjs --mutate
// Never touches production: tools/pg-replay.mjs's scratch cluster. Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';

const A = '000000c0-0000-4000-a000-000000376101';
const idem = () => crypto.randomUUID(), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const harness = (m) => Object.assign(new Error(m), { harness: true });
const FK = 'alter table public.player_item_rules add constraint player_item_rules_char_fk foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade';
const HOLD_FK = 'alter table public.hunt_rule_holds add constraint hunt_rule_holds_s_fk foreign key (session_id) references public.hunt_sessions (id) on delete cascade';
const PUT = 'public.hr_item_rule_put(uuid,integer,text,boolean,text,integer)', KEY = 'public.hr_item_rules_key(uuid)', NEW = 'public.hr_item_rules_inherit()';
const MUTANTS = [
  { races: ['IR-1', 'IR-2', 'IR-3', 'IR-4'], why: 'a rule row hangs on its hero again', sql: FK },
  { races: ['IR-5'], why: 'a hold hangs on its hunt session', sql: HOLD_FK },
  { races: ['IR-1'], why: 'the press takes every hero of the account', fn: PUT, find: 'declare v_x record;\nbegin\n', to: 'declare v_x record;\nbegin\n  perform 1 from public.player_state where user_id = p_user for update;\n' },
  { races: ['IR-6'], why: 'two presses at once share no key', fn: KEY, find: "perform pg_advisory_xact_lock(hashtextextended('hr:item_rules:' || p_user::text, 0));", to: 'null;' },
  { races: ['IR-7'], why: 'the old holds go before the press has its hero', fn: KEY, find: '\nend $', to: '\n  perform public.hr_item_holds_prune(p_user);\nend $' },
  { races: ['IR-8'], why: 'a new hero takes no key', fn: NEW, find: 'perform public.hr_item_rules_key(new.user_id);', to: 'null;' },
];

async function world(m) {
  const { db, name } = await bootPg({ log: () => {} });
  const conns = [], open = async () => { const c = await attachPg(name); c.pid = (await c.query('select pg_backend_pid() as p')).rows[0].p; conns.push(c); return c; };
  const w = { db, gate: await open(), watch: await open(), X: await open(), Y: await open() };
  w.close = async () => { for (const c of conns) await c.close().catch(() => {}); await db.close().catch(() => {}); };
  w.one = async (sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : null; };
  if (m && m.sql) await db.exec(m.sql);
  if (m && m.fn) {
    const body = String(await w.one("select replace(pg_get_functiondef($1::regprocedure), chr(13), '')", [m.fn]));
    if (body.split(m.find).length !== 2) throw harness('mutant anchor not found once in ' + m.fn);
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
  return w;
}

async function press(c, sql, params) {
  await c.exec('begin');
  try {
    await c.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [A, JSON.stringify({ sub: A, role: 'authenticated' })]);
    await c.exec('set local role authenticated');
    const r = Object.values((await c.query(sql, params)).rows[0])[0];
    await c.exec('commit');
    return r;
  } catch (e) { await c.exec('rollback').catch(() => {}); return { threw: String(e && e.message).slice(0, 160) }; }
}
const said = (r) => (r.threw ? 'threw ' + r.threw : r.ok === true ? 'ok' : r.error);
const lock = (c, slot, item) => press(c, 'select public.hr_item_lock($1, $2, true, $3::uuid)', [slot, item, idem()]);
const parked = async (w, c) => ((await w.watch.query('select wait_event_type t from pg_stat_activity where pid = $1', [c.pid])).rows[0] || {}).t === 'Lock';
/* 'answered', or 'waits' once it is parked on a lock */
async function settles(w, c, p) {
  let done = false; p.finally(() => { done = true; });
  for (const until = Date.now() + 15000; Date.now() < until; await sleep(15)) { if (done) return 'answered'; if (await parked(w, c)) return 'waits'; }
  throw harness('the press neither parked nor answered');
}
const at = async (w, item) => (await w.db.query("select coalesce(r.locked, false)::text || ' ' || coalesce(r.loot_rule, 'keep') s from public.player_state p left join public.player_item_rules r on r.user_id = p.user_id and r.slot = p.slot and r.item_id = $2 where p.user_id = $1 order by p.slot", [A, item])).rows.map((r) => r.s).join(', ');

/* `go` presses for one hero while the gate holds hero `held` */
async function held(w, out, id, slot, go, item, want, more) {
  await w.gate.exec('begin');
  await w.gate.query('select 1 from public.player_state where user_id = $1 and slot = $2 for update', [A, slot]);
  if (more) await more(w.gate);
  const p = go(w.X), how = await settles(w, w.X, p);
  await w.gate.exec('rollback');
  const r = await p, now = await at(w, item);
  if (how !== 'answered') out.push(`the press waits on hero ${slot}, whom it does not name`);
  if (said(r) !== 'ok' || now !== want) out.push(`${id} answered ${said(r)}: ${now}`);
}
const L3 = 'true keep, true keep, true keep';
const RACES = {
  'IR-1': (w, out) => held(w, out, 'IR-1', 0, (c) => lock(c, 1, 'bones'), 'bones', L3),
  'IR-2': (w, out) => held(w, out, 'IR-2', 1, (c) => lock(c, 0, 'bones'), 'bones', L3),
  'IR-3': (w, out) => held(w, out, 'IR-3', 1, (c) => press(c, "select public.hr_loot_rule_set(0, 'bones', 'sell', $1::uuid)", [idem()]), 'bones', 'false sell, false sell, false sell'),
  'IR-4': (w, out) => held(w, out, 'IR-4', 1, (c) => press(c, `select public.hr_item_lock_many(0, '["bones","shrimp"]'::jsonb, true, $1::uuid)`, [idem()]), 'shrimp', L3),
  'IR-5': async (w, out) => {
    const inst = await w.one("insert into public.hunt_instances (id, hunt_id, settled_to) values (gen_random_uuid(), 'mill_cellar', now()) returning id");
    const sid = await w.one("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id) values ($1, 1, 'mill_cellar', now(), now(), now(), $2) returning id", [A, inst]);
    await held(w, out, 'IR-5', 1, (c) => lock(c, 0, 'bones'), 'bones', L3, async (g) => { await g.query('select 1 from public.hunt_instances where id = $1 for update', [inst]); await g.query('select 1 from public.hunt_sessions where id = $1 for update', [sid]); });
    if (Number(await w.one('select count(*) from public.hunt_rule_holds where session_id = $1 and not locked', [sid])) !== 1) out.push('the hunt under way holds no older rule');
  },
  'IR-6': async (w, out) => {
    // the rate counter is one row a player, so it lines two presses up by itself: out of the way, or this race says nothing of the key
    for (const { d } of (await w.db.query("select pg_get_functiondef(p.oid) d from pg_proc p where p.proname = 'hr_rate_ok' and p.pronamespace = 'public'::regnamespace")).rows) {
      const to = d.replace(/AS (\$function\$)[\s\S]*/, (_, q) => 'AS ' + q + (/LANGUAGE sql/i.test(d) ? ' select true ' : ' begin return true; end ') + q);
      if (to === d) throw harness('hr_rate_ok keeps its body'); await w.db.exec(to);
    }
    await w.gate.exec('begin'); await w.gate.query('select 1 from public.player_state where user_id = $1 and slot = 0 for update', [A]);
    const p1 = lock(w.X, 0, 'bones'); if (await settles(w, w.X, p1) !== 'waits') throw harness('hero 0 is held, and its own press did not wait');
    const p2 = press(w.Y, "select public.hr_loot_rule_set(1, 'bones', 'sell', $1::uuid)", [idem()]), how = await settles(w, w.Y, p2);
    await w.gate.exec('commit');
    const r = [said(await p1), said(await p2)], now = await at(w, 'bones');
    if (how !== 'waits') out.push('the second press did not wait for the first');
    if (r.join() !== 'ok,ok' || new Set(now.split(', ')).size !== 1) out.push('two at once answered ' + r + ': ' + now);
  },
  'IR-7': async (w, out) => {
    const inst = await w.one("insert into public.hunt_instances (id, hunt_id, settled_to) values (gen_random_uuid(), 'mill_cellar', now()) returning id");
    const sid = await w.one("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id, ended_at, end_reason) values ($1, 0, 'mill_cellar', now(), now(), now(), $2, now(), 'left') returning id", [A, inst]);
    await w.db.query("insert into public.hunt_rule_holds (session_id, item_id, until, locked, loot_rule) values ($1, 'bones', now(), false, 'keep')", [sid]);
    await w.gate.exec('begin'); await w.gate.query('select public.hr_hunt_lock($1::uuid, 0)', [A]);
    const p = lock(w.X, 0, 'bones'); if (await settles(w, w.X, p) !== 'waits') throw harness('hero 0 is held, and its own press did not wait');
    try { await w.gate.query('delete from public.hunt_sessions where id = $1', [sid]); await w.gate.exec('commit'); } catch (e) { await w.gate.exec('rollback'); out.push('the hunt\'s side was undone: ' + String(e.message).slice(0, 80)); }
    const r = said(await p), left = Number(await w.one('select count(*) from public.hunt_rule_holds'));
    if (r !== 'ok' || left) out.push(`the press answered ${r}, ${left} holds left`);
  },
  'IR-8': async (w, out) => {
    await w.gate.exec('begin'); await w.gate.query("select set_config('request.jwt.claim.sub', $1, true)", [A]);
    const r = said((await w.gate.query("select public.hr_item_lock(0, 'bones', true, $1::uuid) r", [idem()])).rows[0].r);
    const p = w.Y.query('insert into public.player_state select (jsonb_populate_record(p, \'{"slot": 3}\')).* from public.player_state p where p.user_id = $1 and p.slot = 2', [A]), how = await settles(w, w.Y, p);
    await w.gate.exec('commit'); await p;
    const now = await at(w, 'bones');
    if (r !== 'ok' || how !== 'waits' || now !== L3 + ', true keep') out.push(`a hero made meanwhile ${how}, press ${r}: ${now}`);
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
  console.log('item-rules-race: ' + (red ? red + ' RED' : 'green'));
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error('item-rules-race: HARNESS ' + String(e && e.message || e).slice(0, 800)); process.exit(2); });
