#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/training-limits-db.mjs — A TRAINING SESSION ENDS AT THE PLAYER'S OWN LIMITS, AT ONE INSTANT, WHOEVER SETTLES IT
//   (iron-fs-server, 2026-12-22; supabase/migrations/1709-training-limits.sql; src/core/hunt/training.js trainingReads). On the replayed chain
//   with the shipped engine and edge settle.
//
//   node tests/training-limits-db.mjs              the guard
//   node tests/training-limits-db.mjs --arm=ends   one arm
//   node tests/training-limits-db.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
//   TL-START   the start: a limit of the wrong shape (a minus sign, a fraction, text, a list, another key), over its range, at or under the skill's
//              level, or a reserve the first hour would break is refused bad_stop with the range, and no session, gold, key or ledger row moves; a good one
//              stands on the session, in the section and the journal; the key replays once and refuses other limits; a second start mid-session
//              changes nothing; a signed-in player cannot write the columns; a page that sends no limit starts as before; the house keeps hours
//              and level, never a reserve
//   TL-ENDS    each limit at the instant the rule gives, computed here from the rate and the clock, the browser closed (the world tick, long windows)
//              and the session viewed in windows of 0.7 to 13 s, the same end, XP, purse and fee rows on both: a level mid-hour (Melee and Defense),
//              a level made by an hour's last swing (no next fee), a time limit, a reserve, a reserve the next hour's dearer fee would break, a
//              reserve it exactly leaves, an empty purse over a reserve, every limit at once, and the house dummy's level and hours
//   TL-OPEN    with no longest session (hr_training_rules.max_hours null, 1686): the limits work past hour 12, a time limit up to a week is taken,
//              and with no limit the hour is bought; a longest session brought back (12) caps the time limit again
//   TL-HAND    a session with limits closes and hands on exactly as one without, the yard and the house, in a party of two accounts: no hours stay on
//              the closed row, the party's Start sends both hunting with no hour limit, and a finished job's own start (1687, five arguments) opens
//              the next training with no limits
//   TL-OLD     an engine that never hears of the target level (the hr-accrue before this file): the session ends target_level at the next hour's edge, unpaid
//   TL-FORGED  an engine's early target_level, a target_level on a session with none, and any gold_reserve are refused end_not_proven
//
// ci-step: db-replay-8 | Training limits - hours, target level and Gold Reserve end a session at one instant on both doors
// ci-run: node tests/training-limits-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/training-limits-db.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { setGold } from './_gold.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q, makeExec } = H;
const UID = '00000000-0000-4000-8000-00000000f501', MATE = '00000000-0000-4000-8000-00000000f502';
const HOUR = 3600000, WINDOW = 60000;
let TICK = 0;   // the swing interval the settle pays by (hr_hunt_limit swing_interval_ms), read at the boot
const A = Date.UTC(2026, 9, 25, 12, 0, 0);
const PURSE = 100000;
const WEEK = 168;   // src/data/training.js stopHoursMax: the longest time limit while a session has no longest run
const idem = () => crypto.randomUUID();
/* 1790-training-gold-reserve.sql: a yard start that names no reserve keeps the purse less the larger of half of it and 12 hours of its fee,
   worked out here from the dials (tests/training-reserve-db.mjs is that rule's own guard) */
const keepOf = async (db, p, fee) => { const d = (await q(db, 'select reserve_keep_pm as pm, reserve_hours as h from public.hr_training_rules where id'))[0];
  return Math.max(0, p - Math.max(Math.floor(p * (1000 - d.pm) / 1000), fee * d.h)); };
const js = (x) => JSON.stringify(x);
const ts = (ms) => `to_timestamp(${ms / 1000})`;
const purse = async (db) => Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [UID]));
const gold = (db, n) => setGold((sql, p) => db.query(sql, p).then((r) => r.rows), UID, 0, n);
const feeAt = async (db, lv) => Number(await one(db, 'select public.hr_training_fee($1)', [lv]));
const xpFor = async (db, skill, lv) => Number(await one(db, 'select public.hr_skill_xp_for_level($1, $2)', [skill, lv]));
const session = async (db) => (await q(db, 'select * from public.hunt_sessions where user_id = $1 order by ended_at is null desc, entered_at desc limit 1', [UID]))[0];
const section = async (db) => (await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID])).training;
const fees = async (db) => (await q(db, `select intent, gold, meta->>'level' as level from public.player_ledger where user_id = $1 and intent like 'training\\_fee:%' order by id`, [UID]))
  .map((r) => r.intent.split(':').pop() + '@' + r.level + '=' + -Number(r.gold)).join(' ');

/* a verb as the signed-in player sends it: its own claim, its rate counters cleared (the arms press far more often than a player) */
async function as(db, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [UID]);
  try { return await one(db, sql, params); } finally { await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const start = (db, fee, stop, o = {}) => as(db, 'select public.hr_training_start(0, $1, $2, $3, $4::uuid, $5::jsonb)',
  [o.skill || 'melee', o.where || 'yard', fee, o.key || idem(), stop === undefined ? null : typeof stop === 'string' ? stop : js(stop)]);

async function hero(db, M, { skill = 'melee', level = 8, short = null, purse: g = PURSE } = {}) {
  await H.character(db, M, UID, { level: 20, inv: { cooked_shrimp: 50 }, gold: g });
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'iron_sword') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [UID]);
  const xp = short === null ? await xpFor(db, skill, level) : await xpFor(db, skill, level + 1) - short;
  await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, $2, $3) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [UID, skill, xp]);
  return xp;
}
/* the account's house dummy, owned for `skill`, in a home good enough (their purchase is tests/combat-training-db.mjs's subject): the rows it leaves */
async function house(db, skill) {
  await db.query('insert into public.account_house_dummy (user_id, skill, price, bought_slot) values ($1, $2, 1, 0) on conflict do nothing', [UID, skill]);
  await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value)
    select $1, 0, u.progress_kind, u.unlock_id, '', r.house_tier from public.hr_unlocks u join public.hr_training_rules r on r.id and r.house_tier = any (u.rungs)
     where u.namespace = 'property' order by u.unlock_id limit 1
    on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value`, [UID]);
}
/* the whole session moved so its hunt clock began at `fromMs`, `at` settled */
async function moveClock(db, sid, fromMs, at) {
  await db.query(`update public.hunt_sessions set entered_at = ${ts(fromMs)} - interval '1 minute', hunt_from = ${ts(fromMs)}, settled_to = ${ts(at)}, next_swing_at = ${ts(at)} where id = $1`, [sid]);
  await db.query(`update public.hunt_instances set settled_to = ${ts(at)}, next_swing_at = ${ts(at)} where id = (select instance_id from public.hunt_sessions where id = $1)`, [sid]);
}
/* BOTH DOORS: the world tick's one-minute windows, or the player's own settles in windows of every size, none on the session's grid */
const CUTS = [700, 7350, 13000, 1040, 4990, 9999];
async function settleTo(db, M, door, sid, atMs) {
  const exec = makeExec(db);
  let cut = 0;
  for (let guard = 0; guard < 400; guard++) {
    const s = (await q(db, 'select settled_to, ended_at from public.hunt_sessions where id = $1', [sid]))[0];
    const at = new Date(s.settled_to).getTime();
    if (s.ended_at || at >= atMs) return;
    if (door === 'closed') {
      await db.query('delete from public.hunt_tick_lease');
      const r = (await M.TK.runTick({ exec, atMs, body: { op: 'tick', roster: [], cadence_ms: 10000, flush_ms: WINDOW, hunts: [{ user_id: UID, slot: 0, session_id: sid }] } })).body;
      if (!r.hunts || r.hunts.settled < 1) throw new Error('the tick settled nothing: ' + js(r.hunts || r).slice(0, 300));
    } else {
      const v = await M.HS.settleHunt({ exec, user: UID, slot: 0, mode: 'settle', bucket: null, project: true, live: true, atMs: Math.min(atMs, at + CUTS[cut++ % CUTS.length]), minWindowMs: 0 });
      if (v.outcome !== 'paid') throw new Error('the viewed settle: ' + js({ o: v.outcome, r: v.reason, d: v.body && v.body.detail }).slice(0, 400));
    }
  }
  throw new Error('harness: the session never reached ' + new Date(atMs).toISOString());
}
/* swing intervals until `need` whole XP is paid at `perHour`: the rule the engine must agree with, worked out on its own */
const swingsFor = (need, perHour) => Math.ceil(need * HOUR / (perHour * TICK));

/* ── TL-START ─────────────────────────────────────────────────────────────── */
async function startArm(db, M) {
  const bad = [];
  await hero(db, M, { level: 8 });
  const fee = await feeAt(db, 8), top = Number(await one(db, 'select max(level) from public.hr_skill_curve'));
  const world = async () => js(await one(db, `select jsonb_build_array((select gold from public.account_wallet where user_id = $1), (select count(*) from public.hunt_sessions where user_id = $1),
    (select count(*) from public.player_ledger where user_id = $1), (select count(*) from public.player_intents where user_id = $1), (select version from public.player_state where user_id = $1 and slot = 0),
    (select jsonb_agg(jsonb_build_array(h.id, h.stop_hours, h.stop_level, h.stop_reserve, h.hours_limit, h.version) order by h.id) from public.hunt_sessions h where h.user_id = $1))`, [UID]));
  const none = await world();
  const refused = [
    ['a list', '[8]', 'shape'], ['a bare number', '8', 'shape'], ['another key', { hours: 2, gold: 5 }, 'shape'], ['a misspelled key', { hour: 2 }, 'shape'],
    ['minus an hour', { hours: -1 }, 'hours'], ['no hours', { hours: 0 }, 'hours', 1, WEEK], ['half an hour', { hours: 1.5 }, 'hours'], ['hours as text', { hours: '2' }, 'hours'], ['a week and an hour', { hours: WEEK + 1 }, 'hours', 1, WEEK],
    ['a number past any integer', '{"hours":99999999999999999999}', 'hours'], ['fifteen digits', { hours: 999999999999999 }, 'hours', 1, WEEK],
    ['the level it has', { level: 8 }, 'level', 9, top], ['a level under it', { level: 1 }, 'level', 9, top], ['minus a level', { level: -9 }, 'level'], ['a level past the curve', { level: top + 1 }, 'level', 9, top], ['true', { level: true }, 'level'],
    ['minus a reserve', { reserve: -1 }, 'reserve'], ['a reserve of 1e30', '{"reserve":1e30}', 'reserve'], ['a reserve over the purse', { reserve: PURSE + 1 }, 'reserve', 0, PURSE - fee], ['a reserve the first hour breaks', { reserve: PURSE - fee + 1 }, 'reserve', 0, PURSE - fee],
    ['one bad limit beside two good', { hours: 2, level: 9, reserve: PURSE }, 'reserve', 0, PURSE - fee],
  ];
  for (const [name, stop, why, min, max] of refused) {
    await db.query('savepoint one_try');
    const v = await start(db, fee, stop).catch(async (e) => { await db.query('rollback to savepoint one_try'); return { threw: String(e.message).slice(0, 120) }; });
    if (!v || v.ok !== false || v.error !== 'bad_stop' || v.why !== why || (max !== undefined && (Number(v.min) !== min || Number(v.max) !== max))) bad.push(`TL-START ${name} answered ${js(v)}`);
    if (await world() !== none) bad.push(`TL-START ${name}: the refusal moved something`);
  }
  /* a forged price still loses to the server's, whatever limits ride with it; a reserve does not hide an empty purse */
  let v = await start(db, 1, { hours: 2 });
  if (v.error !== 'quote_changed' || await world() !== none) bad.push('TL-START a forged price with a limit answered ' + js(v));
  await gold(db, fee - 1);
  v = await start(db, fee, { reserve: 0 });
  if (v.error !== 'insufficient_gold') bad.push('TL-START a purse under the fee answered ' + js(v));
  await gold(db, PURSE);
  /* the good one: the most each may be */
  const stop = { hours: WEEK, level: 9, reserve: PURSE - fee }, key = idem();
  v = await start(db, fee, stop, { key });
  let s = await session(db), sec = await section(db);
  if (v.ok !== true || !s || s.stop_hours !== WEEK || s.stop_level !== 9 || Number(s.stop_reserve) !== PURSE - fee || Number(s.hours_limit) !== 1 || await purse(db) !== PURSE - fee) bad.push('TL-START a start with every limit answered ' + js(v).slice(0, 300) + ' and stored ' + js(s && [s.stop_hours, s.stop_level, s.stop_reserve, s.hours_limit]));
  if (sec.limits !== true || js(sec.run && sec.run.stop) !== js(stop) || sec.max_hours !== null || Number(sec.stop_hours_max) !== WEEK) bad.push('TL-START the section reads ' + js({ limits: sec.limits, stop: sec.run && sec.run.stop, max: sec.stop_hours_max }));
  const meta = await one(db, `select meta from public.player_ledger where user_id = $1 and intent like 'training\\_start:%'`, [UID]);
  if (js(meta && meta.stop) !== js(stop)) bad.push('TL-START the journal holds ' + js(meta));
  const on = await world();
  v = await start(db, fee, stop, { key });
  if (v.ok !== true || await world() !== on) bad.push('TL-START the key sent again answered ' + js(v).slice(0, 200) + ' or moved something');
  for (const [name, other] of [['other hours', { ...stop, hours: 3 }], ['no reserve', { ...stop, reserve: null }], ['no limits', null]]) {
    v = await start(db, fee, other, { key });
    if (v.error !== 'intent_mismatch' || await world() !== on) bad.push(`TL-START the key with ${name} answered ${js(v)}`);
  }
  for (const [name, other] of [['shorter', { hours: 1 }], ['none', null], ['a lower reserve', { reserve: 0 }]]) {
    v = await start(db, fee, other);
    if (v.ok === true || await world() !== on) bad.push(`TL-START a second start (${name}) mid-session answered ${js(v).slice(0, 200)} or moved something`);
  }
  /* no other way to a limit: the player's own role on the table */
  for (const set of ['stop_hours = 99', 'stop_level = null', 'stop_reserve = 0', 'hours_limit = 24']) {
    let said = null;
    await db.query('savepoint own_write');
    try {
      await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UID]);
      await db.exec('set local role authenticated');
      said = (await db.query('update public.hunt_sessions set ' + set + ' where user_id = $1 returning id', [UID])).rows.length;
    } catch (e) { said = String(e.message); }
    await db.query('rollback to savepoint own_write');
    if (said !== 0 && !/permission denied/.test(String(said))) bad.push(`TL-START a player's own "set ${set}" answered ${js(said)}`);
  }
  if (await world() !== on) bad.push('TL-START a player\'s own write moved the session');
  await db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [UID]);
  /* a page from before this file: the five arguments, by name; and limits that name nothing are no limits but the Gold Reserve a yard keeps (1790) */
  let p0 = await purse(db);
  v = await as(db, 'select public.hr_training_start(p_slot => 0, p_skill => $1, p_where => $2, p_fee_seen => $3, p_idem => $4::uuid)', ['melee', 'yard', fee, idem()]);
  s = await session(db);
  const plain = await one(db, `select intent from public.player_ledger where user_id = $1 and intent like 'training\\_start:%' order by id desc limit 1`, [UID]);
  if (v.ok !== true || s.stop_hours !== null || s.stop_level !== null || Number(s.stop_reserve) !== await keepOf(db, p0, fee) || plain !== 'training_start:training_yard_melee:' + fee) bad.push('TL-START a start with no limits answered ' + js(v).slice(0, 200) + ' as ' + plain);
  await db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [UID]);
  p0 = await purse(db);
  v = await start(db, fee, { hours: null, level: null, reserve: null });
  s = await session(db); sec = await section(db);
  if (v.ok !== true || js(sec.run.stop) !== js({ hours: null, level: null, reserve: await keepOf(db, p0, fee) }) || s.stop_hours !== null) bad.push('TL-START limits of null answered ' + js(sec.run && sec.run.stop));
  await db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [UID]);
  /* the house: hours and level, no fee and so no reserve; its shape is still read */
  await house(db, 'melee');
  const g0 = await purse(db);
  v = await start(db, 0, { reserve: -5 }, { where: 'house' });
  if (v.error !== 'bad_stop') bad.push('TL-START the house took a forged reserve: ' + js(v));
  v = await start(db, 0, { hours: 3, level: 10, reserve: 5000000 }, { where: 'house' });
  s = await session(db);
  if (v.ok !== true || Number(s.hours_limit) !== 3 || s.stop_hours !== 3 || s.stop_level !== 10 || s.stop_reserve !== null || await purse(db) !== g0 || Number(v.session.hours_limit) !== 3) bad.push('TL-START the house answered ' + js(v).slice(0, 260) + ' and stored ' + js([s.hours_limit, s.stop_hours, s.stop_level, s.stop_reserve]));
  /* the house's longest time limit is that session's own hours_limit, past the 24 a hunt may have (1687's check) */
  await db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [UID]);
  v = await start(db, 0, { hours: WEEK }, { where: 'house' });
  s = await session(db);
  if (v.ok !== true || Number(s.hours_limit) !== WEEK || s.stop_hours !== WEEK) bad.push('TL-START the house for a week answered ' + js(v).slice(0, 260));
  return bad;
}

/* ── TL-ENDS ──────────────────────────────────────────────────────────────── */
/* Each row: the hero, the limits, how far into hour 1 the session stands at A (ms), and what must happen, worked out from the rule. `edge` counts
   the hour's edges from the session's start; the level's instant is A plus the swings its missing XP takes at the skill's rate. Every session began a
   whole number of swings before A, as a real one's swings and hours all count from its start. */
const ROWS = [
  { name: 'a level mid-hour', hero: { level: 8, short: 473 }, stop: { level: 9 }, into: 10 * 60000, want: () => ({ reason: 'target_level', at: A + swingsFor(473, 36000) * TICK, fees: '' }) },
  { name: 'a Defense level mid-hour', hero: { skill: 'defense', level: 8, short: 50 }, stop: { level: 9, hours: 5 }, into: 20 * 60000, want: () => ({ reason: 'target_level', at: A + swingsFor(50, 5400) * TICK, fees: '' }) },
  { name: 'a level made by the hour\'s last swing', hero: { level: 8, short: 600 }, stop: { level: 9 }, into: HOUR - 60000, want: () => ({ reason: 'target_level', at: A + 60000, fees: '' }) },
  { name: 'a level one swing past the edge', hero: { level: 8, short: 601 }, stop: { level: 9 }, into: HOUR - 60000, want: (f) => ({ reason: 'target_level', at: A + swingsFor(601, 36000) * TICK, fees: '2@8=' + f(8) }) },
  { name: 'a time limit of one hour', hero: { level: 8 }, stop: { hours: 1 }, into: HOUR - 44000, want: () => ({ reason: 'hours', at: A + 44000, fees: '' }) },
  { name: 'a time limit past this hour', hero: { level: 8 }, stop: { hours: 2, reserve: 10 }, into: HOUR - 20000, to: 50000, want: (f) => ({ reason: null, at: null, fees: '2@8=' + f(8) }) },
  { name: 'a reserve', hero: { level: 8 }, stop: (f) => ({ reserve: PURSE - 2 * f(8) + 1 }), into: HOUR - 30000, want: () => ({ reason: 'gold_reserve', at: A + 30000, fees: '' }) },
  { name: 'a reserve the hour exactly leaves', hero: { level: 8 }, stop: (f) => ({ reserve: PURSE - 2 * f(8) }), into: HOUR - 30000, to: 60000, want: (f) => ({ reason: null, at: null, fees: '2@8=' + f(8) }) },
  { name: 'a reserve the dearer hour breaks', hero: { level: 8, short: 100 }, stop: (f) => ({ reserve: PURSE - 2 * f(8) }), into: HOUR - 30000, want: () => ({ reason: 'gold_reserve', at: A + 30000, fees: '' }) },
  { name: 'a dearer hour at the level it starts at', hero: { level: 8, short: 100 }, stop: { hours: 9 }, into: HOUR - 30000, to: 40000, want: (f) => ({ reason: null, at: null, fees: '2@9=' + f(9) }) },
  { name: 'an empty purse over a reserve', hero: { level: 8 }, stop: { reserve: 40 }, into: HOUR - 30000, after: async (db, f) => gold(db, f(8) - 1), want: () => ({ reason: 'gold_out', at: A + 30000, fees: '' }) },
  { name: 'every limit, the level first', hero: { level: 8, short: 77 }, stop: (f) => ({ hours: 1, level: 9, reserve: PURSE - f(8) }), into: HOUR - 30000, want: () => ({ reason: 'target_level', at: A + swingsFor(77, 36000) * TICK, fees: '' }) },
  { name: 'every limit at one instant', hero: { level: 8, short: 300 }, stop: (f) => ({ hours: 1, level: 9, reserve: PURSE - f(8) }), into: HOUR - 30000, want: () => ({ reason: 'target_level', at: A + 30000, fees: '' }) },
  { name: 'the time and the reserve at one instant', hero: { level: 8 }, stop: (f) => ({ hours: 1, reserve: PURSE - f(8) }), into: HOUR - 30000, want: () => ({ reason: 'hours', at: A + 30000, fees: '' }) },
  { name: 'the house dummy\'s level', where: 'house', hero: { level: 8, short: 333 }, stop: { level: 9 }, into: 5 * 60000, want: () => ({ reason: 'target_level', at: A + swingsFor(333, 36000) * TICK, fees: '' }) },
  { name: 'the house dummy\'s hours', where: 'house', hero: { level: 8 }, stop: { hours: 3 }, into: 3 * HOUR - 26000, want: () => ({ reason: 'hours', at: A + 26000, fees: '' }) },
];
async function play(db, M, row, door, f) {
  const skill = row.hero.skill || 'melee', where = row.where || 'yard';
  const xp0 = await hero(db, M, row.hero);
  if (where === 'house') await house(db, skill);
  const v = await start(db, where === 'house' ? 0 : f(row.hero.level), typeof row.stop === 'function' ? row.stop(f) : row.stop, { skill, where });
  if (v.ok !== true) throw new Error('the start answered ' + js(v).slice(0, 300));
  await moveClock(db, v.session_id, A - row.into, A);
  if (row.after) await row.after(db, f);
  const g0 = await purse(db);
  await settleTo(db, M, door, v.session_id, A + (row.to || 120000));
  const s = await session(db), sec = await section(db);
  const xp = Number(await one(db, 'select xp from public.player_skills where user_id = $1 and slot = 0 and skill_id = $2', [UID, skill]));
  return { reason: s.end_reason, at: s.ended_at ? new Date(s.ended_at).getTime() : null, fees: await fees(db), xp: xp - xp0, paid: g0 - await purse(db),
    said: sec.run ? null : sec.last_stop && [sec.last_stop.reason, js(sec.last_stop.stop)].join(' '), open: !!sec.run };
}
async function endsArm(db, M) {
  const bad = [];
  const table = {};
  for (let lv = 1; lv <= 12; lv++) table[lv] = await feeAt(db, lv);
  const f = (lv) => table[lv];
  const only = (process.argv.find((a) => a.startsWith('--row=')) || '').slice(6);
  for (const row of ROWS) {
    if (only && !row.name.includes(only)) continue;
    const want = row.want(f), got = {};
    for (const door of ['closed', 'viewed']) {
      try { got[door] = await H.inTx(db, () => play(db, M, row, door, f)); } catch (e) { bad.push(`TL-ENDS ${row.name}, ${door}: ${String(e.message).slice(0, 300)}`); continue; }
      const g = got[door], want$ = want.fees ? Number(want.fees.split('=')[1]) : 0;
      if (g.reason !== want.reason || g.at !== want.at || g.fees !== want.fees || g.paid !== want$) bad.push(`TL-ENDS ${row.name}, ${door}: ended ${g.reason} at A+${g.at === null ? '-' : g.at - A} with fees "${g.fees}" (${g.paid} gp), want ${want.reason} at A+${want.at === null ? '-' : want.at - A} with "${want.fees}"`);
      if (want.reason && (g.open || !g.said || !g.said.startsWith(want.reason + ' {'))) bad.push(`TL-ENDS ${row.name}, ${door}: the section's last stop reads ${g.said}`);
      const rate = row.hero.skill === 'defense' ? 5400 : 36000, until = (want.at === null ? A + row.to : want.at) - A;
      if (g.xp !== Math.floor((until / TICK) * rate * TICK / HOUR)) bad.push(`TL-ENDS ${row.name}, ${door}: ${g.xp} XP over ${until} ms, not ${Math.floor((until / TICK) * rate * TICK / HOUR)}`);
    }
    if (got.closed && got.viewed && js(got.closed) !== js(got.viewed)) bad.push(`TL-ENDS ${row.name}: the browser closed ${js(got.closed)}, viewed ${js(got.viewed)}`);
  }
  return bad;
}

/* ── TL-OPEN: no longest session ──────────────────────────────────────────── */
async function openArm(db, M) {
  const bad = [];
  await hero(db, M, { level: 8 });
  const fee = await feeAt(db, 8), sec = await section(db);
  if (sec.max_hours !== null || Number(sec.stop_hours_max) !== WEEK || sec.limits !== true) bad.push('TL-OPEN the section reads ' + js({ max: sec.max_hours, stop: sec.stop_hours_max }));
  let v = await start(db, fee, { hours: 14 });
  if (v.ok !== true) return [...bad, 'TL-OPEN a 14 hour limit answered ' + js(v)];
  /* past hour 12, at the edge the settle lands on: the hour is bought until the 14 are, then the session ends there */
  const from = new Date((await session(db)).hunt_from).getTime();
  const edge = (h) => one(db, `select public.hr_training_hour($1::uuid, 0, $2::uuid, ${ts(from + h * HOUR)}, 0, 0, '{}'::jsonb)`, [UID, v.session_id]);
  await db.query('update public.hunt_sessions set hours_limit = 13 where id = $1', [v.session_id]);
  const g0 = await purse(db), thirteen = await edge(13), g1 = await purse(db), fourteen = await edge(14), s = await session(db);
  if (!thirteen.training || thirteen.training.paid !== true || g1 !== g0 - fee) bad.push('TL-OPEN hour 14 answered ' + js(thirteen));
  if (fourteen.ended !== 'hours' || await purse(db) !== g1 || s.end_reason !== 'hours' || new Date(s.ended_at).getTime() !== from + 14 * HOUR) bad.push('TL-OPEN the 14 hours ended ' + js(fourteen) + ' ' + js([s.end_reason, s.ended_at]));
  v = await start(db, fee, null);
  await db.query('update public.hunt_sessions set hours_limit = 20 where id = $1', [v.session_id]);
  const from2 = new Date((await session(db)).hunt_from).getTime();
  const w = await one(db, `select public.hr_training_hour($1::uuid, 0, $2::uuid, ${ts(from2 + 20 * HOUR)}, 0, 0, '{}'::jsonb)`, [UID, v.session_id]);
  if (!w.training || w.training.paid !== true) bad.push('TL-OPEN with no limit hour 21 answered ' + js(w));
  /* the data can bring a longest session back: it caps the time limit, and the section says so */
  await db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [UID]);
  await db.query('update public.hr_training_rules set max_hours = 12 where id');
  const capped = await section(db), over = await start(db, fee, { hours: 13 });
  if (Number(capped.max_hours) !== 12 || Number(capped.stop_hours_max) !== 12 || over.error !== 'bad_stop' || Number(over.max) !== 12) bad.push('TL-OPEN a longest session of 12 reads ' + js([capped.max_hours, capped.stop_hours_max]) + ' and answered ' + js(over));
  return bad;
}

/* ── TL-HAND: what a closed session leaves to the next one ─────────────────── */
const ALL = { hours: 30, level: 19, reserve: 1000 };
const HANDS = [
  { name: 'the yard, no limits', where: 'yard', like: null }, { name: 'the yard, every limit', where: 'yard', stop: ALL, like: 'the yard, no limits' },
  { name: 'the yard, ended by its hours', where: 'yard', stop: { hours: 1 }, edge: 'hours', like: 'the yard, no limits' },
  { name: 'the yard, ended by its reserve', where: 'yard', stop: (f) => ({ reserve: PURSE - f }), edge: 'gold_reserve', like: 'the yard, no limits' },
  { name: 'the house, no limits', where: 'house', like: null }, { name: 'the house, thirty hours', where: 'house', stop: ALL, like: 'the house, no limits' },
];
async function handOne(db, M, row) {
  await hero(db, M, { level: 8 });
  await H.character(db, M, MATE, { level: 20, inv: { cooked_shrimp: 50 }, gold: PURSE });
  if (row.where === 'house') await house(db, 'melee');
  for (const u of [UID, MATE]) await db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id) do update set seen_at = now()', [u]);
  const pid = await one(db, 'select public.hr_party_open($1::uuid, 0)', [UID]);
  await db.query('select public.hr_party_seat_into($1::uuid, $2::uuid, 0)', [pid, MATE]);
  const home = () => db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = any ($1::uuid[]) and slot = 0", [[UID, MATE]]);
  const limits = (where, p) => q(db, `select h.user_id = '${UID}' as mine, h.hours_limit, h.stop_hours, h.stop_level, h.stop_reserve from public.hunt_sessions h where ${where} order by 1`, p);
  await home();
  const fee = row.where === 'house' ? 0 : await feeAt(db, 8), stop = typeof row.stop === 'function' ? row.stop(fee) : row.stop;
  const p0 = await purse(db), v = await start(db, fee, stop, { where: row.where });
  if (v.ok !== true) throw new Error('the start answered ' + js(v).slice(0, 300));
  const s = await session(db);
  if (s.instance_id === pid) throw new Error('the member trains on the party\'s own instance');
  if (row.edge) {
    const e = await one(db, `select public.hr_training_hour($1::uuid, 0, $2::uuid, $3::timestamptz + interval '1 hour', 0, 0, '{}'::jsonb)`, [UID, v.session_id, s.hunt_from]);
    if (e.ended !== row.edge) throw new Error('the edge answered ' + js(e));
  } else await db.query("select public.hr_hunt_close($1::uuid, 'left', now(), true)", [v.session_id]);
  await home();
  const closed = (await q(db, 'select hours_limit, ended_at is not null as ended, stop_hours, stop_level, stop_reserve from public.hunt_sessions where id = $1', [v.session_id]))[0];
  const kept = js([closed.stop_hours, closed.stop_level, closed.stop_reserve === null ? null : Number(closed.stop_reserve)]);
  if (kept !== js([stop && stop.hours || null, stop && stop.level || null, row.where !== 'yard' ? null : stop && stop.reserve !== undefined && stop.reserve !== null ? stop.reserve : await keepOf(db, p0, fee)])) throw new Error('the closed session holds the limits ' + kept);
  /* the party's Start takes the hero hunting: Hunt again, the boss's call and a keyed hall read the same last session */
  const go = await as(db, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', ['meadowbrook_thicket', idem()]);
  const hunt = await limits('h.instance_id = $1 and h.ended_at is null', [pid]);
  await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = $1 and h.ended_at is null", [pid]);
  await home();
  /* and a job's own start, with its five arguments */
  const job = idem();
  await db.query("insert into public.trade_job_then (job_id, user_id, slot, skill, ended_at) values ($1::uuid, $2::uuid, 0, 'melee', now())", [job, UID]);
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  const pj = await purse(db), jobFee = row.where === 'yard' ? await feeAt(db, 8) : 0;
  const next = await one(db, 'select public.hr_job_then_start($1::uuid)', [job]);
  const run = (await section(db)).run, said = await one(db, `select intent from public.player_ledger where user_id = $1 and intent like 'training\\_start:%' order by id desc limit 1`, [UID]);
  return { closed: [closed.hours_limit, closed.ended], go: go && (go.error || go.ok), hunt, next: next && [next.state, next.place, next.why], own: await limits('h.user_id = $1 and h.ended_at is null', [UID]), stop: run && run.stop, said, keep: row.where === 'yard' ? await keepOf(db, pj, jobFee) : null };
}
async function handArm(db, M) {
  const bad = [], got = {};
  const only = (process.argv.find((a) => a.startsWith('--row=')) || '').slice(6);
  for (const row of HANDS) {
    if (only && !row.name.includes(only)) continue;
    try { got[row.name] = await H.inTx(db, () => handOne(db, M, row)); } catch (e) { bad.push(`TL-HAND ${row.name}: ${String(e.message).slice(0, 300)}`); continue; }
    const g = got[row.name], none = (x) => x.stop_hours === null && x.stop_level === null && x.stop_reserve === null;
    /* a job's start names no limit: the yard keeps its Gold Reserve (1790), the house none */
    const kept = (x) => x.stop_hours === null && x.stop_level === null && (x.stop_reserve === null ? null : Number(x.stop_reserve)) === g.keep;
    if (js(g.closed) !== '[null,true]') bad.push(`TL-HAND ${row.name}: the closed session keeps ${js(g.closed)}`);
    if (g.go !== true || g.hunt.length !== 2 || g.hunt.some((x) => x.hours_limit !== null || !none(x))) bad.push(`TL-HAND ${row.name}: the party's Start answered ${js(g.go)} and hunts with ${js(g.hunt)}`);
    if (!g.next || g.next[0] !== 'started' || g.next[1] !== row.where || g.own.length !== 1 || !kept(g.own[0]) || g.own[0].hours_limit !== (row.where === 'yard' ? 1 : null)
        || js(g.stop) !== js({ hours: null, level: null, reserve: g.keep }) || /:stop:/.test(g.said)) bad.push(`TL-HAND ${row.name}: the job's start came to ${js([g.next, g.own, g.stop, g.said])}`);
    if (row.like && got[row.like] && js(g) !== js(got[row.like])) bad.push(`TL-HAND ${row.name} handed on ${js(g)}, where ${row.like} handed on ${js(got[row.like])}`);
  }
  return bad;
}

/* ── TL-OLD: an engine with no word of the target level ───────────────────── */
async function oldArm(db, M) {
  const bad = [];
  const def = String(await one(db, `select pg_get_functiondef('public.hr_hunt_member_read(public.hunt_sessions)'::regprocedure)`)).replace(/\r/g, '');
  if (def.split("    'stop_level', p_s.stop_level,\n").length !== 2) return ['TL-OLD HARNESS: the member read has no single stop_level'];
  await db.exec(def.replace("    'stop_level', p_s.stop_level,\n", ''));
  await hero(db, M, { level: 8, short: 100 });
  const v = await start(db, await feeAt(db, 8), { level: 9 });
  if (v.ok !== true) return ['TL-OLD the start answered ' + js(v)];
  await moveClock(db, v.session_id, A - HOUR + 40000, A);
  await settleTo(db, M, 'closed', v.session_id, A + 120000);
  const s = await session(db);
  if (s.end_reason !== 'target_level' || new Date(s.ended_at).getTime() !== A + 40000 || await fees(db) !== '') bad.push('TL-OLD ended ' + js([s.end_reason, s.ended_at]) + ' with fees "' + await fees(db) + '"');
  return bad;
}

/* ── TL-FORGED: an end the engine has no right to ─────────────────────────── */
async function forgedArm(db, M) {
  const bad = [];
  const cases = [['a level not reached', { level: 9 }, 'target_level'], ['a level never asked for', { hours: 5 }, 'target_level'], ['the reserve', { reserve: PURSE / 2 }, 'gold_reserve']];
  for (const [name, stop, reason] of cases) {
    const got = await H.inTx(db, async () => {
      await hero(db, M, { level: 8 });
      const v = await start(db, await feeAt(db, 8), stop);
      if (v.ok !== true) throw new Error('the start answered ' + js(v));
      await moveClock(db, v.session_id, A - 10 * 60000, A);
      const exec = makeExec(db);
      const plan = await M.HS.readHuntSettle({ exec, user: UID, slot: 0, atMs: A + WINDOW }, 'tick');
      if (plan.answer) throw new Error('the read answered ' + plan.answer.reason);
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      for (const m of p.commit.members) m.hunt.ended = { reason, at: new Date(plan.toMs).toISOString() };
      return M.HS.commitHuntSettle(exec, { ...p.commit, project: null });
    });
    if (!got || got.ok === true || !/end_not_proven/.test(js(got))) bad.push(`TL-FORGED ${name} (${reason}) answered ${js(got).slice(0, 240)}`);
  }
  return bad;
}

const ARMS = { start: startArm, ends: endsArm, open: openArm, hand: handArm, old: oldArm, forged: forgedArm };
const FN = { start: 'public.hr_training_start(integer,text,text,bigint,uuid,jsonb)', stop: 'public.hr_training_stop_read(jsonb)',
  hour: 'public.hr_training_hour(uuid,integer,uuid,timestamp with time zone,bigint,bigint,jsonb)', settle: 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)',
  close: 'public.hr_training_close_hours()', read: 'public.hr_hunt_member_read(public.hunt_sessions)', section: 'public.hr_training_section(uuid,integer)' };
const MUTANTS = [
  { name: 'a minus sign is read', fn: FN.stop, find: "!~ '^[0-9]{1,15}$'", repl: "!~ '^-?[0-9]{1,15}$'", arm: 'start', want: /TL-START minus/ },
  { name: 'text is read as a number', fn: FN.stop, find: "jsonb_typeof(e.value) <> 'number' or ", repl: '', arm: 'start', want: /TL-START hours as text/ },
  { name: 'an unknown limit is ignored', fn: FN.stop, find: "if not (v ? e.key) then return jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'shape'); end if;", repl: 'continue when not (v ? e.key);', arm: 'start', want: /TL-START (another|a misspelled) key/ },
  { name: 'the hours have no top', fn: FN.start, find: 'if v_hours < 1 or v_hours > v_max then', repl: 'if v_hours < 1 then', arm: 'start', want: /TL-START (a week and an hour|THREW)/ },
  { name: 'a level already reached is taken', fn: FN.start, find: 'if v_level <= v_max or v_level > ', repl: 'if v_level < v_max or v_level > ', arm: 'start', want: /TL-START the level it has/ },
  { name: 'the first hour may break the reserve', fn: FN.start, find: 'if v_t.fee and v_reserve > public.hr_purse_of(v_uid) then', repl: 'if false then', arm: 'start', want: /TL-START a reserve/ },
  { name: 'the key does not name the limits', fn: FN.start, find: "case when v_has then ':stop:'", repl: "case when false then ':stop:'", arm: 'start', want: /TL-START the key with/ },
  { name: 'the house runs its full time', fn: FN.start, find: 'else coalesce(v_hours::int, h.hours_limit) end', repl: 'else h.hours_limit end', arm: 'start', want: /TL-START the house answered/ },
  { name: 'the time limit is not read', fn: FN.hour, find: 'if v_s.stop_hours is not null and v_s.hours_limit >= v_s.stop_hours then', repl: 'if false then', arm: 'ends', row: 'a time limit of one', want: /TL-ENDS a time limit/ },
  { name: 'the edge forgets the level', fn: FN.hour, find: 'if v_s.stop_level is not null and v_lv >= v_s.stop_level then', repl: 'if false then', arm: 'ends', row: 'last swing', want: /TL-ENDS a level made/ },
  { name: 'the reserve is not read', fn: FN.hour, find: 'if v_s.stop_reserve is not null and public.hr_purse_lock(p_user)', repl: 'if false and public.hr_purse_lock(p_user)', arm: 'ends', row: 'a reserve', want: /TL-ENDS a reserve/ },
  { name: 'the reserve forgets the fee', fn: FN.hour, find: '- greatest(0, coalesce(p_cost, 0)) - v_fee < v_s.stop_reserve then', repl: '- greatest(0, coalesce(p_cost, 0)) < v_s.stop_reserve then', arm: 'ends', row: 'a reserve', want: /TL-ENDS a reserve/ },
  { name: 'a reserve of the hour\'s last gold ends it', fn: FN.hour, find: '- v_fee < v_s.stop_reserve then', repl: '- v_fee <= v_s.stop_reserve then', arm: 'ends', row: 'exactly leaves', want: /TL-ENDS a reserve the hour exactly/ },
  { name: 'no longest session stops the hours', fn: FN.hour, find: 'if (v_max is not null and v_s.hours_limit >= v_max) or', repl: 'if v_s.hours_limit >= coalesce(v_max, 12) or', arm: 'open', want: /TL-OPEN/ },
  { name: 'a closed session keeps its hours', fn: FN.close, find: 'new.hours_limit := null;', repl: 'null;', arm: 'hand', row: 'the house, thirty', want: /TL-HAND the house, thirty hours: the party's Start/ },
  { name: 'no limits name themselves', fn: FN.start, find: 'v_has := v_hours is not null or v_level is not null or v_reserve is not null;', repl: 'v_has := true;', arm: 'hand', row: 'the yard, no limits', want: /TL-HAND the yard, no limits: the job's start/ },
  { name: 'the engine is not told the level', fn: FN.read, find: "    'stop_level', p_s.stop_level,\n", repl: '', arm: 'ends', row: 'a level mid-hour', want: /TL-ENDS a level mid-hour/ },
  { name: 'the end is proved by the claim', fn: FN.settle, find: "when 'target_level' then exists (select 1", repl: "when 'target_level' then true or exists (select 1", arm: 'forged', want: /TL-FORGED a level/ },
  { name: 'the engine may call the reserve', fn: FN.settle, find: "when 'target_level' then exists (select 1", repl: "when 'gold_reserve' then true when 'target_level' then exists (select 1", arm: 'forged', want: /TL-FORGED the reserve/ },
  { name: 'the section keeps the limits to itself', fn: FN.section, find: "      'stop', v_s.stop);", repl: "      'stop', null);", arm: 'start', want: /TL-START the section/ },
];

async function boot() {
  const b = await bootReplay();
  await H.pinDice(b.db);
  await b.db.query('update public.hr_hunt_config set enabled = true where id');
  await b.db.query('update public.hr_tick_config set enabled = true where id');
  TICK = Number(await one(b.db, `select public.hr_hunt_limit('swing_interval_ms')`));
  return { db: b.db, M: await H.loadEdge(H.ROOT) };
}
async function runArm(db, M, name) {
  try { return ['ends', 'hand', 'forged'].includes(name) ? await ARMS[name](db, M) : await H.inTx(db, () => ARMS[name](db, M)); }
  catch (e) { return ['TL-' + name.toUpperCase() + ' THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}

async function main() {
  let b;
  try { b = await boot(); } catch (e) { console.error('training-limits-db: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const { db, M } = b;
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
      if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${js(m.find.slice(0, 70))}`); process.exit(2); }
      await db.exec(def.replace(m.find, () => m.repl));
      const argv = process.argv;
      if (m.row) process.argv = [...argv, '--row=' + m.row];
      let got;
      try { got = await runArm(db, M, m.arm); } finally { process.argv = argv; await db.exec(def); }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got.find((x) => m.want.test(x)) || got[0] || 'every check held').slice(0, 170)}`);
    }
    console.log(escaped ? `training-limits-db --mutate: ${escaped} ESCAPED` : `training-limits-db --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  const bad = [];
  for (const name of Object.keys(ARMS)) {
    if (only && name !== only) continue;
    const got = await runArm(db, M, name);
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got);
  }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `training-limits-db: ${bad.length} FAILED` : 'training-limits-db: green (forged limits refused, stored ones never moved, every end at its one instant on both doors)');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
