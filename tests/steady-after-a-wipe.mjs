#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/steady-after-a-wipe.mjs — AFTER A PARTY DIES ON BOLD ITS HEROES PLAN ON STEADY AGAIN (2581-steady-after-a-wipe.sql, S-346;
//   played 2026-12-24: Hunts opened with Bold still chosen and Start lit, and one press repeated the wipe)
//
//   node tests/steady-after-a-wipe.mjs            the guard, on the replayed chain
//   node tests/steady-after-a-wipe.mjs --mutate   the proof: each fault planted in the live function turns its case red
//
// mutant-anchors: none — every mutant is planted in the live function body read from the booted replay, in memory
// ci-step: economy-selftests-2 | Risk after a wipe - the heroes that died plan on Steady, and nobody else does
// ci-run: node tests/steady-after-a-wipe.mjs
// ci-run: node tools/mutant-gate.mjs node tests/steady-after-a-wipe.mjs --mutate
//
// Three heroes of one account and a friend's hero in one party on Bold; each ends as its case says, a minute apart. The plans are then read:
//   SW-WIPE    all four die: all four plan Steady, the friend's too, and each one's record moves so its page is told
//   SW-BACK    ...at a Depth Limit that can still drop, the party is coming back on the same Risk (3506-hero-back.sql, tests/hero-back.mjs): every plan stays Bold.
//              Every other case here hunts at the lowest limit, where this rule stands
//   SW-ONE     one dies and the rest hunt on: every plan stays Bold
//   SW-HOME    three die and the last one leaves alive: every plan stays Bold
//   SW-CHOICE  the last death brings no plan down that says Careful, and Bold picked after the wipe stays
//   SW-ELSE    the first to die is out on another hunt, on Bold, when the rest die: its plan stays, the others' change
// Exit: 0 green · 1 a red case or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';

const ME = '000000c0-0000-4000-a000-000000258101', PAL = '000000c0-0000-4000-a000-000000258102', FN = 'public.hr_steady_after_wipe()';
const PARTY = [[ME, 0], [ME, 1], [ME, 2], [PAL, 0]];
const rows = async (db, sql, p) => (await db.query(sql, p)).rows;
const plans = async (db) => (await rows(db, 'select risk from public.hero_plans where user_id = any ($1::uuid[]) order by user_id, slot', [[ME, PAL]])).map((r) => r.risk).join();
const versions = async (db) => (await rows(db, 'select version::text v from public.player_state where user_id = any ($1::uuid[]) order by user_id, slot', [[ME, PAL]])).map((r) => Number(r.v));

async function party(db, planned = {}, limit = 20) {
  const ground = (await rows(db, 'select hunt_id from public.hr_danger_grounds order by hunt_id limit 1'))[0].hunt_id, inst = crypto.randomUUID();
  await db.query('insert into auth.users (id) values ($1), ($2)', [ME, PAL]);
  for (const [i, [u, s]] of PARTY.entries()) {
    await db.query('insert into public.player_state (user_id, slot) values ($1, $2)', [u, s]);
    await db.query('insert into public.hero_plans (user_id, slot, risk) values ($1, $2, $3)', [u, s, planned[i] || 'bold']);
  }
  const enter = async (id, u, s, min) => db.query(`insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
    select $1, $2, $3, $4, x, x, x, x from (select now() + make_interval(mins => $5) x) t`, [u, s, ground, id, min]);
  const open = async (id, kind) => { await db.query('insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values ($1, $2, $3, now(), now())', [id, ground, kind]); };
  await open(inst, 'party');
  for (const [u, s] of PARTY) await enter(inst, u, s, 0);
  await db.query("update public.hunt_instances set risk = 'bold', danger = 0, danger_top = 0, depth_limit = $2 where id = $1", [inst, limit]);
  return {
    end: (i, min, why = 'died') => db.query('update public.hunt_sessions set ended_at = now() + make_interval(mins => $4), end_reason = $5 where instance_id = $1 and user_id = $2 and slot = $3', [inst, ...PARTY[i], min, why]),
    again: async (i, min) => { const id = crypto.randomUUID(); await open(id, 'solo'); await enter(id, ...PARTY[i], min); },
  };
}
const want = (id, got, exp, p) => { if (got !== exp) p.push(`${id} the plans read ${got}, want ${exp}`); };

const CASES = {
  'SW-WIPE': async (db, p) => {
    const h = await party(db), before = await versions(db);
    for (const i of [0, 1, 2, 3]) await h.end(i, i + 1);
    want('SW-WIPE', await plans(db), 'steady,steady,steady,steady', p);
    /* the hero that ends last is told by its own settle; the three at home by a new version */
    const moved = (await versions(db)).map((v, i) => v - before[i]).join();
    if (moved !== '1,1,1,0') p.push('SW-WIPE the records moved by ' + moved + ', want 1,1,1,0');
  },
  'SW-BACK': async (db, p) => { const h = await party(db, {}, 21); for (const i of [0, 1, 2, 3]) await h.end(i, i + 1); want('SW-BACK', await plans(db), 'bold,bold,bold,bold', p); },
  'SW-ONE': async (db, p) => { const h = await party(db); await h.end(0, 1); want('SW-ONE', await plans(db), 'bold,bold,bold,bold', p); },
  'SW-HOME': async (db, p) => {
    const h = await party(db);
    for (const i of [0, 1, 2]) await h.end(i, i + 1);
    await h.end(3, 4, 'left');
    want('SW-HOME', await plans(db), 'bold,bold,bold,bold', p);
  },
  'SW-CHOICE': async (db, p) => {
    const h = await party(db, { 1: 'careful' });
    for (const i of [0, 1, 2, 3]) await h.end(i, i + 1);
    want('SW-CHOICE', await plans(db), 'steady,careful,steady,steady', p);
    await db.query("update public.hero_plans set risk = 'bold' where user_id = $1 and slot = 0", [ME]);
    await db.query('update public.hunt_sessions set settled_to = ended_at where user_id = any ($1::uuid[])', [[ME, PAL]]);
    want('SW-CHOICE', await plans(db), 'bold,careful,steady,steady', p);
  },
  'SW-ELSE': async (db, p) => {
    const h = await party(db);
    await h.end(0, 1); await h.again(0, 2);
    for (const i of [1, 2, 3]) await h.end(i, i + 2);
    want('SW-ELSE', await plans(db), 'bold,steady,steady,steady', p);
  },
};

const MUTANTS = [
  ['SW-WIPE', 'nobody\'s plan changes', "set risk = 'steady'", "set risk = 'bold'"],
  ['SW-WIPE', 'a hero at home is never told', 'set version = s.version + 1', 'set version = s.version'],
  ['SW-BACK', 'a party on its way back plans Steady', "->>'calm')::boolean = false then", "->>'calm')::boolean = false and false then"],
  ['SW-ONE', 'one death of four settles the party', '(h.ended_at is null or', '(false or'],
  ['SW-CHOICE', 'a Careful plan is raised to Steady', "where hp.risk = 'bold'", 'where true'],
  ['SW-ELSE', 'a hero out on another hunt loses its pick', 'l.entered_at >= h.ended_at', 'false'],
];

async function play(db, id) {
  const p = [];
  await db.exec('begin');
  try { await CASES[id](db, p); } finally { await db.exec('rollback'); }
  return p;
}

async function main() {
  const b = await bootReplay({}), db = b.db || b;
  let bad = 0;
  if (!process.argv.includes('--mutate')) {
    for (const id of Object.keys(CASES)) { const p = await play(db, id); if (p.length) { bad++; p.forEach((x) => console.error('✗ ' + x)); } else console.log('✓ ' + id); }
    console.log(bad ? `steady-after-a-wipe: ${bad} red` : 'steady-after-a-wipe: after a wipe on Bold the heroes that died plan on Steady, and nobody else does');
    return bad ? 1 : 0;
  }
  const live = String((await rows(db, `select pg_get_functiondef('${FN}'::regprocedure) d`))[0].d).replace(/\r/g, '');
  for (const [id, why, find, repl] of MUTANTS) {
    if (live.split(find).length !== 2) { console.error('HARNESS: "' + find + '" is not in the function once'); return 2; }
    await db.exec(live.replace(find, () => repl));
    const p = await play(db, id);
    await db.exec(live);
    if (!p.some((x) => x.startsWith(id + ' the '))) { bad++; console.error(`✗ ESCAPED ${id}: ${why}`); } else console.log(`✓ ${id} goes red: ${why}`);
  }
  console.log(bad ? `steady-after-a-wipe: ${bad} escaped` : 'steady-after-a-wipe: every planted fault was caught');
  return bad ? 1 : 0;
}
if (isMain(import.meta.url)) main().then((c) => process.exit(c), (e) => { console.error('HARNESS: ' + (e && e.stack || e)); process.exit(2); });
