#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/training-chest-race.mjs — TWO PRESSES AT ONE MOMENT, ON REAL BACKENDS: THE TRAINING LIMITS AND THE CHEST'S CINDERS
//   (iron-fs-server, 2026-12-22; supabase/migrations/1709-training-limits.sql, 1668-chest-short-cinders.sql).
//
//   HR_PG_PORT=<free port> HR_PG_DATA=<scratch dir> node tests/training-chest-race.mjs [--mutate] [--only=KEY,EDGE]
//
// PGlite is ONE backend (tests/training-limits-db.mjs and tests/tower-chest.mjs TCH-SHORT play every rule there); here each press is its own
// connection and transaction, as PostgREST sends it.
//   KEY     one start sent twice at once under one key, six times: one session, one fee, one ledger row; the key sent again answers it
//   STARTS  two starts with different limits at once, six times: one is refused, one session stands with the winner's limits, one fee is paid
//   PURSE   another spend of the account commits while a start waits on the purse: the reserve is judged on what is left, so the start is refused
//           bad_stop with no session and no fee
//   EDGE    another spend commits while an hour's edge waits on the purse: the hour that would now break the reserve is not charged, and the
//           session ends gold_reserve at that instant; the same edge settled by two at once charges one fee
//   CHEST   two boosted presses at once with Cinders for one, six times: one opens every chest on its boost, the other is refused short_cinders with
//           what is left and spends no key; one press sent twice under one key opens once
// mutant-anchors: supabase/migrations/1709-training-limits.sql supabase/migrations/1668-chest-short-cinders.sql
// ci-step: pg17 | Training limits and boosted chests race - two presses at one moment (PostgreSQL 17)
// ci-run: node tests/training-chest-race.mjs
// ci-run: node tools/mutant-gate.mjs node tests/training-chest-race.mjs --mutate
// Never touches production or the machine's own PostgreSQL service: it starts tools/pg-replay.mjs's scratch cluster.
// Exit: 0 green (--mutate: every mutant caught) · 1 red · 2 harness.
// ═════════════════════════════════════════════════════════════════
import { bootPg, attachPg } from '../tools/pg-replay.mjs';
import { HARNESS as H } from './hunt-sessions-settle.mjs';
import { HARNESS as TC } from './tower-chest.mjs';
import { setGold } from './_gold.mjs';

const MUTATE = process.argv.includes('--mutate');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const TEMPLATE = process.env.HR_PG_TEMPLATE || undefined;
const { UID } = TC, { one } = H;
const ROUNDS = 6, PURSE = 100000, LV = 12;
const idem = () => crypto.randomUUID();
const js = (x) => JSON.stringify(x);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* One client press: its own transaction, `authenticated`, the claim local to it; an exception is the answer { raised }. */
async function press(c, sql, params) {
  await c.exec('begin');
  try {
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UID]);
    await c.exec('set local role authenticated');
    const r = Object.values((await c.query(sql, params)).rows[0])[0];
    await c.exec('commit');
    return r;
  } catch (e) { await c.exec('rollback').catch(() => {}); return { raised: String(e.message) }; }
}
const start = (w, c, stop, key = idem()) => press(c, 'select public.hr_training_start(0, $1, $2, $3, $4::uuid, $5::jsonb)', ['melee', 'yard', w.fee, key, js(stop)]);
const chest = (c, n, stokes, key = idem()) => press(c, 'select public.hr_chest_open(0, $1, $2, $3, $4, $5::uuid)', ['great_hearth', 'bronze', n, stokes, key]);
/* true once a backend other than ours waits on a lock */
async function waits(db) {
  for (let i = 0; i < 200; i++) { if (Number(await one(db, `select count(*) from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`)) > 0) return true; await sleep(10); }
  return false;
}

async function world(M, plant) {
  const { db, name } = await bootPg({ template: TEMPLATE, log: (s) => console.log(s) });
  const conns = [];
  const open = async () => { const c = await attachPg(name); conns.push(c); return c; };
  await H.pinDice(db);
  if (plant) await plant(db);
  await db.query('begin');
  await TC.hero(db, M, { tower_key_bronze: 200, cooked_shrimp: 50 });
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'iron_sword') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [UID]);
  await db.query('commit');
  const w = { db, gate: await open(), a: await open(), b: await open(), problems: [], notes: [], fee: Number(await one(db, 'select public.hr_training_fee($1)', [LV])) };
  w.purse = async () => Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [UID]));
  w.qty = async (item) => Number(await one(db, `select coalesce((select sum(qty) from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)
    + coalesce((select sum(qty) from public.account_bank where user_id = $1 and item_id = $2), 0)`, [UID, item]));
  w.fees = async () => Number(await one(db, `select count(*) from public.player_ledger where user_id = $1 and meta->>'reason' = 'training_fee'`, [UID]));
  w.live = async () => (await db.query('select id, stop_hours, stop_level, stop_reserve, hours_limit, ended_at, end_reason, hunt_from from public.hunt_sessions where user_id = $1 and ended_at is null', [UID])).rows;
  /* home, the purse full, no rate spent */
  w.home = async () => {
    await db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [UID]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
    await setGold((sql, p) => db.query(sql, p).then((r) => r.rows), UID, 0, PURSE);
  };
  w.cinders = async (n) => {
    await db.query("delete from public.account_bank where user_id = $1 and item_id = 'tower_cinders'", [UID]);
    await db.query("delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = 'tower_cinders'", [UID]);
    if (n > 0) await db.query("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'tower_cinders', $2)", [UID, n]);
    await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  };
  w.close = async () => { for (const c of conns) await c.close(); await db.close(); };
  await w.home();
  return w;
}

const RACES = {
  async KEY(w) {
    const told = [];
    for (let i = 0; i < ROUNDS; i++) {
      const key = idem(), stop = { hours: 2, level: null, reserve: 500 }, f0 = await w.fees();
      const both = await Promise.all([start(w, w.a, stop, key), start(w, w.b, stop, key)]);
      told.push(both.map((r) => (r.ok === true ? 'ok' : r.raised || r.error)).sort().join('+'));
      const live = await w.live();
      if (!both.some((r) => r.ok === true) || both.some((r) => r.raised || (r.ok !== true && r.error !== 'intent_in_flight'))) w.problems.push('KEY round ' + i + ' answered ' + told[i]);
      if (live.length !== 1 || await w.fees() - f0 !== 1 || await w.purse() !== PURSE - w.fee) w.problems.push(`KEY round ${i}: ${live.length} sessions, ${await w.fees() - f0} fees, purse ${await w.purse()}`);
      const again = await start(w, w.a, stop, key);
      if (again.ok !== true || await w.fees() - f0 !== 1 || (await w.live()).length !== 1) w.problems.push('KEY round ' + i + ' sent again answered ' + js(again).slice(0, 200));
      await w.home();
    }
    w.notes.push('answers: ' + told.join(', '));
  },
  async STARTS(w) {
    const told = [];
    for (let i = 0; i < ROUNDS; i++) {
      const stops = [{ hours: 1, level: null, reserve: null }, { hours: null, level: LV + 5, reserve: 700 }], f0 = await w.fees();
      const both = await Promise.all([start(w, w.a, stops[0]), start(w, w.b, stops[1])]);
      told.push(both.map((r) => (r.ok === true ? 'ok' : r.raised || r.error)).join('+'));
      const won = both.findIndex((r) => r.ok === true), live = await w.live();
      if (both.filter((r) => r.ok === true).length !== 1 || both.some((r) => r.raised)) w.problems.push('STARTS round ' + i + ' answered ' + told[i]);
      const stands = live[0] && js({ hours: live[0].stop_hours, level: live[0].stop_level, reserve: live[0].stop_reserve === null ? null : Number(live[0].stop_reserve) });
      /* a start that names no reserve gets the server's own (1790-training-gold-reserve.sql, hr_training_reserve_default on the purse it was judged on) */
      const want = won < 0 ? null : { ...stops[won], reserve: stops[won].reserve ?? Number(await one(w.db, 'select public.hr_training_reserve_default($1, $2)', [PURSE, w.fee])) };
      if (live.length !== 1 || stands !== js(want) || await w.fees() - f0 !== 1 || await w.purse() !== PURSE - w.fee) w.problems.push(`STARTS round ${i}: ${live.length} sessions, limits ${stands} where ${js(want)} won, ${await w.fees() - f0} fees`);
      await w.home();
    }
    w.notes.push('answers: ' + told.join(', '));
  },
  async PURSE(w) {
    const f0 = await w.fees();
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_move($1, -1, 0)', [UID]);
    const going = start(w, w.a, { hours: null, level: null, reserve: PURSE - w.fee });
    if (!await waits(w.db)) w.problems.push('PURSE harness: the start never waited on the purse');
    await w.gate.exec('commit');
    const r = await going;
    if (r.error !== 'bad_stop' || r.why !== 'reserve' || Number(r.max) !== PURSE - 1 - w.fee) w.problems.push('PURSE the start answered ' + js(r).slice(0, 240));
    if ((await w.live()).length || await w.fees() !== f0 || await w.purse() !== PURSE - 1) w.problems.push(`PURSE ${(await w.live()).length} sessions, ${await w.fees() - f0} fees, purse ${await w.purse()}`);
  },
  async EDGE(w) {
    const edge = async (c, sid) => {
      await c.exec('begin');
      try {
        /* the settle holds the hero's lock around the edge, as every settle does */
        await c.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [UID + ':0']);
        const r = Object.values((await c.query(`select public.hr_training_hour($1, 0, h.id, h.hunt_from + interval '1 hour', 0, 0, '{}'::jsonb) from public.hunt_sessions h where h.id = $2`, [UID, sid])).rows[0])[0];
        await c.exec('commit');
        return r;
      } catch (e) { await c.exec('rollback').catch(() => {}); return { raised: String(e.message) }; }
    };
    /* the purse would leave exactly the reserve after hour 2, then loses one gold to another spend */
    let v = await start(w, w.a, { hours: null, level: null, reserve: PURSE - 2 * w.fee }), f0 = await w.fees();
    if (v.ok !== true) { w.problems.push('EDGE the start answered ' + js(v).slice(0, 200)); return; }
    await w.gate.exec('begin');
    await w.gate.query('select public.hr_purse_move($1, -1, 0)', [UID]);
    const going = edge(w.a, v.session_id);
    if (!await waits(w.db)) w.problems.push('EDGE harness: the hour never waited on the purse');
    await w.gate.exec('commit');
    const r = await going, s = (await w.db.query('select end_reason, ended_at, hunt_from from public.hunt_sessions where id = $1', [v.session_id])).rows[0];
    if (r.ended !== 'gold_reserve' || s.end_reason !== 'gold_reserve' || new Date(s.ended_at) - new Date(s.hunt_from) !== 3600000 || await w.fees() !== f0 || await w.purse() !== PURSE - w.fee - 1) {
      w.problems.push(`EDGE the hour answered ${js(r).slice(0, 200)}, the session ended ${s.end_reason}, ${await w.fees() - f0} fees, purse ${await w.purse()}`); }
    await w.home();
    v = await start(w, w.a, { hours: 5, level: null, reserve: 0 }); f0 = await w.fees();
    const two = await Promise.all([edge(w.a, v.session_id), edge(w.b, v.session_id)]), live = await w.live();
    if (two.some((x) => x.raised) || await w.fees() - f0 !== 1 || await w.purse() !== PURSE - 2 * w.fee || live.length !== 1 || Number(live[0].hours_limit) !== 2) w.problems.push(`EDGE one hour settled twice at once: ${js(two).slice(0, 300)}, ${await w.fees() - f0} fees, purse ${await w.purse()}`);
  },
  async CHEST(w) {
    const N = 3, need = async () => { await w.cinders(0); const r = await chest(w.a, N, 1); return Number(r.need); }, told = [];
    const asks = await need();
    if (!(asks > 0)) { w.problems.push('CHEST harness: a press with no Cinder answered no need'); return; }
    const opens = async () => Number(await one(w.db, 'select count(*) from public.chest_opens where user_id = $1', [UID]));
    for (let i = 0; i < ROUNDS; i++) {
      await w.cinders(asks);
      const k0 = await w.qty('tower_key_bronze'), o0 = await opens();
      const both = await Promise.all([chest(w.a, N, 1), chest(w.b, N, 1)]);
      told.push(both.map((r) => (r.ok === true ? 'ok' : r.raised || r.error)).join('+'));
      const yes = both.find((r) => r.ok === true), no = both.find((r) => r.ok !== true), left = await w.qty('tower_cinders');
      if (!yes || !no || no.error !== 'short_cinders' || Number(no.have) !== left || yes.opens.some((o) => o.stokes !== 1)) w.problems.push(`CHEST round ${i} answered ${told[i]}, have ${no && no.have} of ${left} left`);
      if (k0 - await w.qty('tower_key_bronze') !== N || await opens() - o0 !== N) w.problems.push(`CHEST round ${i}: ${k0 - await w.qty('tower_key_bronze')} keys, ${await opens() - o0} opens`);
    }
    await w.cinders(asks * 4);
    const key = idem(), k0 = await w.qty('tower_key_bronze'), same = await Promise.all([chest(w.a, N, 1, key), chest(w.b, N, 1, key)]);
    if (!same.some((r) => r.ok === true) || same.some((r) => r.raised || (r.ok !== true && r.error !== 'intent_in_flight')) || k0 - await w.qty('tower_key_bronze') !== N) w.problems.push(`CHEST one key twice at once: ${js(same.map((r) => r.ok === true || r.raised || r.error))}, ${k0 - await w.qty('tower_key_bronze')} keys`);
    w.notes.push('answers: ' + told.join(', '));
  },
};

/* The live body with these lines changed, [find, repl] each. */
const plant = (sig, ...edits) => async (db) => {
  let def = String((await db.query('select pg_get_functiondef($1::regprocedure) d', [sig])).rows[0].d).split('\r').join('');
  for (const [find, repl] of edits) {
    if (def.split(find).length !== 2) throw new Error('HARNESS: ' + sig + ' has no single ' + js(find.slice(0, 60)));
    def = def.replace(find, () => repl);
  }
  await db.exec(def);
};
const HOUR_FN = 'public.hr_training_hour(uuid,integer,uuid,timestamp with time zone,bigint,bigint,jsonb)';
const MUTANTS = [
  { name: 'the hour\'s reserve is read without the purse\'s lock', races: ['EDGE'], want: /^EDGE (harness|the hour)/, plant: plant(HOUR_FN, ['is not null and public.hr_purse_lock(p_user)', 'is not null and public.hr_purse_of(p_user)']) },
  { name: 'the start judges the reserve before its own charge holds the purse', races: ['PURSE'], want: /^PURSE/,
    plant: plant('public.hr_training_start(integer,text,text,bigint,uuid,jsonb)',
      ['    select version into v_ver from public.player_state', '    v_max := public.hr_purse_of(v_uid) - v_price;\n    select version into v_ver from public.player_state'],
      ['if v_t.fee and v_reserve > public.hr_purse_of(v_uid) then', 'if v_t.fee and v_reserve > v_max then']) },
];

async function runOne(M, name, mutant = null) {
  let w = null;
  try { w = await world(M, mutant); await RACES[name](w); return w; }
  catch (e) { return { problems: ['HARNESS: ' + String(e && e.stack || e).slice(0, 600)], notes: [], close: async () => { if (w) await w.close(); } }; }
}

async function main() {
  const M = await TC.load(H.ROOT);
  let bad = 0;
  if (MUTATE) {
    for (const m of MUTANTS) for (const name of m.races) {
      const w = await runOne(M, name, m.plant);
      const hit = w.problems.find((p) => m.want.test(p));
      await w.close();
      if (hit) console.log(`✓ ${name} goes red on: ${m.name}  (${hit.slice(0, 160)})`);
      else { bad++; console.error(`✗ ${name} stayed green on: ${m.name}  ${js(w.problems).slice(0, 400)}`); }
    }
    console.log(bad ? `training-chest-race --mutate: ${bad} mutant(s) survived` : `training-chest-race --mutate: all ${MUTANTS.length} mutants killed`);
    process.exit(bad ? 1 : 0);
  }
  for (const name of Object.keys(RACES)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    const w = await runOne(M, name);
    await w.close();
    if (w.problems.length) { bad++; console.error('✗ ' + name); for (const p of w.problems) console.error('    ' + p); } else console.log('✓ ' + name);
    for (const n of w.notes) console.log('    ' + n);
  }
  console.log(bad ? `training-chest-race: ${bad} race(s) red` : 'training-chest-race: green, one session and one fee whoever presses, a reserve judged on the purse as it is, no key spent short of Cinders');
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
