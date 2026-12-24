#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-switches.mjs — SWITCHES' SERVER (supabase/migrations/2074-gm-switches.sql): the unlocked Game Master turns a listed feature off at once, and on only
// when it is ready, with a new code. Nothing of money can be moved from here.
//
//   node tests/gm-switches.mjs [--only=GS-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-switches.mjs --mutate             every planted defect must turn its arm red
//
//   GS-DOOR   ★ everyone but the unlocked Game Master is refused by both calls, no flag moves, and no request role writes a flag or the list
//   GS-MOVE   off with a spent code, on with a new one only; the feature's own verb answers not_open while it is off; a used key moves nothing else
//   GS-LIST   ★ a flag off the list, one that is not ready, a missing one: refused. The list is these nine, and every one is read by a verb of its own
//   GS-DAY    the forty-first change of a day turns nothing on, and an off still goes through
//
// Exit: 0 green · 1 red · 2 harness.
// mutant-anchors: supabase/migrations/2074-gm-switches.sql
// ci-step: db-replay-11 | Switches - Game Master only, off at once, on with a new code, never a flag of money
// ci-run: node tests/gm-switches.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-switches.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { GM, P, call, js, key, one, play, reach, strangers } from './_gm-arms.mjs';

const move = (db, k, on, o = {}) => call(db, 'hr_gm_switch', [['text', k], ['boolean', on], ['text', o.why === undefined ? 'a fault in it' : o.why], ['uuid', o.idem || key()]], o);
const list = (db, o = {}) => call(db, 'hr_gm_switches', [], o);
const flags = async (db) => (await db.query('select key, enabled from public.hr_flags order by key')).rows;
const on = (db, k) => one(db, 'select enabled from public.hr_flags where key = $1', [k]);
const KEYS = ['trait_reroll', 'piece_break', 'carry_over', 'ground_caches', 'party_guide', 'town_crier', 'work_benches', 'steam_demo', 'wipe_announced'];
const setup = async (db) => { await db.query('insert into public.player_state (user_id, slot) values ($1, 0)', [P]); await db.query('update public.hr_flags set enabled = true where key = any ($1)', [KEYS.slice(0, 6)]); await db.query("update public.hr_flags set enabled = false where key = 'work_benches'"); };

const ARMS = {
  'GS-DOOR': async (db) => {
    const l = await list(db);
    if (!l.ok || l.switches.length !== KEYS.length) return ['CONTROL: the Game Master was answered ' + js(l)];
    const bad = await strangers(db, [['list', (o) => list(db, o)], ['off', (o) => move(db, 'trait_reroll', false, o)], ['on', (o) => move(db, 'work_benches', true, o)]], () => flags(db));
    bad.push(...await reach(db, '^hr_gm_switch', '^hr_gm_switch', ['hr_gm_switches', 'hr_gm_switch']));
    for (const role of ['anon', 'authenticated', 'service_role']) if (await one(db, "select has_table_privilege($1, 'public.hr_flags', 'insert,update,delete,truncate')", [role])) bad.push(role + ' writes a flag');
    return bad;
  },
  'GS-MOVE': async (db) => {
    const bad = [], k = key(), cross = () => call(db, 'hr_piece_break', [['int', 0], ['uuid', key()], ['uuid', key()]], { uid: P });
    const before = await cross(), off = await move(db, 'piece_break', false, { same: true, idem: k });
    if (before.error !== 'unknown_piece' || !off.ok || await on(db, 'piece_break') !== false) return ['an off on a spent code was answered ' + js(off) + ' (before: ' + js(before) + ')'];
    if ((await cross()).error !== 'not_open') bad.push('the feature still answers ' + js(await cross()));
    if ((await move(db, 'trait_reroll', false, { idem: k })).error !== 'bad_idem' || await on(db, 'trait_reroll') !== true) bad.push('one key moved two features');
    if ((await move(db, 'piece_break', true, { same: true })).error !== 'gm_code' || await on(db, 'piece_break') !== false) bad.push('an on took no new code');
    if ((await move(db, 'piece_break', false)).error !== 'switch_same') bad.push('an off of what is off');
    if ((await move(db, 'piece_break', true, { why: '' })).error !== 'needs_reason') bad.push('an on with no reason');
    const back = await move(db, 'piece_break', true);
    if (!back.ok || await on(db, 'piece_break') !== true || back.switches.find((s) => s.key === 'piece_break').on !== true) bad.push('an on was answered ' + js(back));
    return bad;
  },
  'GS-LIST': async (db) => {
    const bad = [], was = js(await flags(db));
    for (const [k, v, want] of [['beta_premium', false, 'no_switch'], ['beta_premium', true, 'no_switch'], ['closed_mode', true, 'no_switch'], ['trait_drops', false, 'no_switch'], ['nothing_here', true, 'no_switch'], [null, true, 'no_switch'], ['town_crier', null, 'no_switch'], ['work_benches', true, 'switch_not_ready']]) {
      const r = await move(db, k, v);
      if (r.error !== want) bad.push(js(k) + ' to ' + js(v) + ' was answered ' + js(r) + ', not ' + want);
    }
    if (js(await flags(db)) !== was) bad.push('a refused switch moved a flag');
    const have = (await db.query('select key from public.hr_gm_switch_list order by ord')).rows.map((r) => r.key);
    if (js(have) !== js(KEYS)) bad.push('the list is ' + js(have) + '; a new row is a decision: is it money, does a running hunt or the envelope read it?');
    for (const k of KEYS) if (!(await one(db, "select exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname not like 'hr\\_gm\\_%' and p.prosrc like '%hr_flag_on(''' || $1 || ''')%')", [k]))) bad.push('nothing reads the flag ' + k);
    return bad;
  },
  'GS-DAY': async (db) => {
    const bad = [];
    await move(db, 'town_crier', false);
    await db.query("insert into public.hr_gm_log (actor, verb, outcome, idem) select $1, 'switch_on', 'ok', gen_random_uuid() from generate_series(1, 39)", [GM]);
    if ((await move(db, 'town_crier', true)).error !== 'day_limit') bad.push('the forty-first change turned a feature on');
    if (!(await move(db, 'party_guide', false)).ok) bad.push('an off was held by the bound');
    return bad;
  },
};
const S = 'public.hr_gm_switch(text,boolean,text,uuid)';
const MUTANTS = [
  ['GS-DOOR', 'the switch asks nobody who they are', S, 'if v_no is not null then return v_no; end if;', ''],
  ['GS-DOOR', 'the list asks nobody who they are', 'public.hr_gm_switches()', 'if v_no is not null then return v_no; end if;', ''],
  ['GS-MOVE', 'an on needs no new code', S, "case when p_on is false then 'switch_off' else 'switch_on' end", "'switch_off'"],
  ['GS-MOVE', 'one key moves another feature', S, "v_no->>'key' is distinct from p_key", 'false'],
  ['GS-MOVE', 'the flag does not move', S, 'set enabled = p_on,', 'set'],
  ['GS-LIST', 'one that is not ready opens', S, "when p_on and not s.ready then 'switch_not_ready'", ''],
  ['GS-LIST', 'any flag moves', S, 'select l.ready, f.enabled into s from public.hr_gm_switch_list l join public.hr_flags f on f.key = l.key where l.key = p_key', 'select true as ready, f.enabled into s from public.hr_flags f where f.key = p_key'],
  ['GS-DAY', 'no bound a day', S, '>= c_day then', '>= 1000 then'],
  ['GS-DAY', 'the bound holds an off too', S, 'when p_on and (select count(*)', 'when (select count(*)'],
];
play('gm-switches', ARMS, MUTANTS, setup, process.argv.includes('--mutate')).catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
