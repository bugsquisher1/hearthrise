#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/training-reserve-db.mjs — A YARD START WITH NO GOLD RESERVE KEEPS HALF THE PURSE, A POOR ONE STILL TRAINS 12 HOURS
//   (Train After thread, 2026-12-23; supabase/migrations/1790-training-gold-reserve.sql over 1709's training stops). On the replayed chain.
//
//   node tests/training-reserve-db.mjs              the guard
//   node tests/training-reserve-db.mjs --arm=start  one arm
//   node tests/training-reserve-db.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//
//   GR-START   a yard start with no reserve (today's UI, a job's Train After: p_stop null) keeps the purse less the larger of half of it and
//              12 hours of its fee, on the session, in the section's run and in the journal (reserve_default); a poor purse keeps what 12 hours
//              leave; a named reserve stands as named, 0 included; the house keeps none; the key is the one the player sent (a replay answers once)
//   GR-QUOTE   the section: every yard quote's `reserve` is the default a start now would keep; `others` counts the account's OTHER open yard
//              sessions and their fees an hour, never the hero's own
//   GR-END     a default reserve ends the session gold_reserve at the hour whose fee would break it, nothing charged (1709's end, fed by 1790)
//
// ci-step: db-replay-8 | Training Gold Reserve - a start with none keeps half the purse, a poor one 12 hours, the section says it
// ci-run: node tests/training-reserve-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/training-reserve-db.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import crypto from 'node:crypto';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { setGold } from './_gold.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const UID = '00000000-0000-4000-8000-00000000f601';
const HOUR = 3600000;
const idem = () => crypto.randomUUID();
const js = (x) => JSON.stringify(x);
const purse = async (db) => Number(await one(db, 'select gold from public.account_wallet where user_id = $1', [UID]));
const gold = (db, n) => setGold((sql, p) => db.query(sql, p).then((r) => r.rows), UID, 0, n);
const feeAt = async (db, lv) => Number(await one(db, 'select public.hr_training_fee($1)', [lv]));
const xpFor = async (db, skill, lv) => Number(await one(db, 'select public.hr_skill_xp_for_level($1, $2)', [skill, lv]));
const open = async (db, slot = 0) => (await q(db, 'select * from public.hunt_sessions where user_id = $1 and slot = $2 and ended_at is null', [UID, slot]))[0];
const section = async (db, slot = 0) => (await one(db, 'select public.hr_state_of($1::uuid, $2)', [UID, slot])).training;
/* what 1790 says the default is, worked out here from the dials: never read from the function it tests */
const dials = async (db) => (await q(db, 'select reserve_keep_pm as pm, reserve_hours as h from public.hr_training_rules where id'))[0];
const expect = (d, p, fee) => Math.max(0, p - Math.max(Math.floor(p * (1000 - d.pm) / 1000), fee * d.h));

async function as(db, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [UID]);
  try { return await one(db, sql, params); } finally { await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
}
const start = (db, fee, stop, o = {}) => (stop === undefined
  ? as(db, 'select public.hr_training_start($1, $2, $3, $4, $5::uuid)', [o.slot || 0, o.skill || 'melee', o.where || 'yard', fee, o.key || idem()])
  : as(db, 'select public.hr_training_start($1, $2, $3, $4, $5::uuid, $6::jsonb)', [o.slot || 0, o.skill || 'melee', o.where || 'yard', fee, o.key || idem(), stop === null ? null : js(stop)]));
const leave = (db, slot = 0) => db.query(`select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.slot = $2 and h.ended_at is null`, [UID, slot]);

async function hero(db, M, { level = 8, g = 100000 } = {}) {
  await H.character(db, M, UID, { level: 20, inv: { cooked_shrimp: 50 }, gold: g });
  await db.query("insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, 'weapon', 'iron_sword') on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id", [UID]);
  await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, $2, $3) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [UID, 'melee', await xpFor(db, 'melee', level)]);
}
async function house(db, skill) {
  await db.query('insert into public.account_house_dummy (user_id, skill, price, bought_slot) values ($1, $2, 1, 0) on conflict do nothing', [UID, skill]);
  await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value)
    select $1, 0, u.progress_kind, u.unlock_id, '', r.house_tier from public.hr_unlocks u join public.hr_training_rules r on r.id and r.house_tier = any (u.rungs)
     where u.namespace = 'property' order by u.unlock_id limit 1
    on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value`, [UID]);
}

const ARMS = {
  async start(db, M) {
    const bad = [];
    await hero(db, M, { level: 8 });
    const d = await dials(db), fee = await feeAt(db, 8);
    if (d.pm !== 500 || d.h !== 12) bad.push('GR-START the dials are ' + js(d) + ', not half the purse and 12 hours');
    /* rich, with no p_stop at all (the five-argument start a Work job's Train After makes) and with p_stop null (today's UI) */
    for (const [name, p, how] of [['no p_stop', 100000, undefined], ['p_stop null', 100000, null], ['a poor purse', 20000, null], ['a purse under 12 hours', 9000, null]]) {
      await gold(db, p);
      const key = idem(), r = await start(db, fee, how, { key });
      const s = await open(db), want = expect(d, p, fee);
      if (!r || r.ok !== true || !s) { bad.push('GR-START ' + name + ': the start answered ' + js(r)); await leave(db); continue; }
      if (Number(s.stop_reserve) !== want) bad.push('GR-START ' + name + ': the session keeps ' + s.stop_reserve + ', not ' + want + ' (purse ' + p + ', fee ' + fee + ')');
      const run = (await section(db)).run;
      if (!run || !run.stop || Number(run.stop.reserve) !== want) bad.push('GR-START ' + name + ': the section\'s run says ' + js(run && run.stop));
      const meta = await one(db, `select meta->'stop' from public.player_ledger where user_id = $1 and meta->>'session' = $2 order by id limit 1`, [UID, s.id]);
      if (!meta || Number(meta.reserve) !== want || meta.reserve_default !== true) bad.push('GR-START ' + name + ': the journal keeps ' + js(meta));
      /* the key is the one the player sent: a replay answers ok once and starts or charges nothing more */
      const n0 = await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1', [UID]), g0 = await purse(db);
      const again = await start(db, fee, how, { key });
      if (!again || again.ok !== true || await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1', [UID]) !== n0 || await purse(db) !== g0)
        bad.push('GR-START ' + name + ': the replay answered ' + js(again) + ' and moved the sessions or the purse');
      await leave(db);
    }
    if (expect(d, 100000, fee) !== 50000 || expect(d, 20000, fee) !== 20000 - 12 * fee) bad.push('GR-START HARNESS: the worked default is off');
    /* a named reserve stands as named */
    for (const want of [0, 30000]) {
      await gold(db, 100000);
      const r = await start(db, fee, { reserve: want }), s = await open(db);
      if (!r || r.ok !== true || !s || Number(s.stop_reserve) !== want) bad.push('GR-START a reserve of ' + want + ' named: the session keeps ' + js(s && s.stop_reserve) + ' ' + js(r && r.error));
      await leave(db);
    }
    /* the house bills nothing and keeps none */
    await house(db, 'melee');
    const h = await start(db, 0, null, { where: 'house' }), s = await open(db);
    if (!h || h.ok !== true || !s || s.stop_reserve !== null) bad.push('GR-START the house keeps ' + js(s && s.stop_reserve) + ' ' + js(h && h.error));
    await leave(db);
    return bad;
  },
  async quote(db, M) {
    const bad = [];
    await hero(db, M, { level: 8 });
    const d = await dials(db), p = 240000;
    await gold(db, p);
    let tr = await section(db);
    const lv = (sk) => (tr.quotes.find((x) => x.skill === sk) || {}).level;
    for (const x of tr.quotes) if (Number(x.reserve) !== expect(d, p, Number(x.fee_h))) bad.push('GR-QUOTE ' + x.skill + ' quotes a reserve of ' + x.reserve + ', not ' + expect(d, p, Number(x.fee_h)));
    if (!tr.others || tr.others.n !== 0 || Number(tr.others.fee_h) !== 0) bad.push('GR-QUOTE alone, others reads ' + js(tr.others));
    /* a second hero of the account at the yard: counted once by the first hero's section, never by its own */
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [UID]);
    const c = await one(db, 'select public.hr_create_character(1)');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
    if (!c || c.created !== true) return [...bad, 'GR-QUOTE HARNESS: no second hero ' + js(c)];
    await db.query('update public.player_state s set level_xp = o.level_xp from public.player_state o where s.user_id = $1 and s.slot = 1 and o.user_id = $1 and o.slot = 0', [UID]);
    await db.query('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 1, $2, $3) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [UID, 'melee', await xpFor(db, 'melee', 15)]);
    const fee1 = await feeAt(db, 15), r = await start(db, fee1, null, { slot: 1 });
    if (!r || r.ok !== true) return [...bad, 'GR-QUOTE HARNESS: the second hero would not start ' + js(r)];
    tr = await section(db);
    if (!tr.others || tr.others.n !== 1 || Number(tr.others.fee_h) !== fee1) bad.push('GR-QUOTE with the second hero at the yard, the first reads others ' + js(tr.others) + ', not 1 at ' + fee1);
    const own = (await section(db, 1)).others;
    if (!own || own.n !== 0) bad.push('GR-QUOTE the second hero counts itself: ' + js(own));
    if (lv('melee') !== 8) bad.push('GR-QUOTE HARNESS: melee quotes level ' + lv('melee'));
    return bad;
  },
  async end(db, M) {
    const bad = [];
    await hero(db, M, { level: 8 });
    const d = await dials(db), fee = await feeAt(db, 8), p = 100000, keep = expect(d, p, fee);
    await gold(db, p);
    const r = await start(db, fee, null);
    if (!r || r.ok !== true) return ['GR-END the start answered ' + js(r)];
    /* every hour is the fee of level 8 or more: the purse after n paid hours is p - n x fee at most; the hour whose fee would break the reserve is not paid */
    const sid = r.session_id;
    let paid = 1, last = null;
    /* each hour's first instant, as the settle reaches it: hr_training_hour buys only the window that lands exactly there */
    for (let hr = 1; hr < 80 && !last; hr++) {
      const v = await one(db, `select public.hr_training_hour($1::uuid, 0, h.id, h.hunt_from + make_interval(hours => h.hours_limit), 0, 0, '{}'::jsonb) from public.hunt_sessions h where h.id = $2::uuid`, [UID, sid]).catch((e) => ({ threw: String(e.message).slice(0, 160) }));
      const s = (await q(db, 'select ended_at, end_reason from public.hunt_sessions where id = $1', [sid]))[0];
      if (v && v.threw) { bad.push('GR-END hour ' + hr + ' threw ' + v.threw); break; }
      if (s.ended_at) last = s.end_reason; else paid++;
    }
    const left = await purse(db);
    if (last !== 'gold_reserve') bad.push('GR-END the session ended ' + js(last) + ' after ' + paid + ' paid hours, not gold_reserve');
    if (left < keep) bad.push('GR-END the purse fell to ' + left + ', under the reserve ' + keep);
    if (left - keep >= await feeAt(db, 30)) bad.push('GR-END it stopped with ' + (left - keep) + ' gp above the reserve, more than an hour\'s fee');
    return bad;
  },
};

const FN = { start: 'public.hr_training_start(integer,text,text,bigint,uuid,jsonb)', section: 'public.hr_training_section(uuid,integer)', dflt: 'public.hr_training_reserve_default(bigint,bigint)' };
const MUTANTS = [
  { name: 'a start with none keeps none', fn: FN.start, find: 'if v_t.fee and v_reserve is null then', repl: 'if false then', arm: 'start', want: /GR-START no p_stop: the session keeps/ },
  { name: 'the default forgets the 12 hours', fn: FN.dflt, find: 'greatest(0, coalesce(p_fee, 0)) * r.reserve_hours', repl: '0', arm: 'start', want: /GR-START a poor purse/ },
  { name: 'the default keeps the whole purse', fn: FN.dflt, find: '(1000 - r.reserve_keep_pm) / 1000', repl: '0', arm: 'start', want: /GR-START no p_stop/ },
  { name: 'a named 0 is taken for none', fn: FN.start, find: 'if v_t.fee and v_reserve is null then', repl: 'if v_t.fee and coalesce(v_reserve, 0) = 0 then', arm: 'start', want: /GR-START a reserve of 0 named/ },
  { name: 'the journal forgets the default', fn: FN.start, find: "jsonb_build_object('reserve', v_reserve, 'reserve_default', true)", repl: "'{}'::jsonb", arm: 'start', want: /GR-START .*journal/ },
  { name: 'the quote keeps no reserve', fn: FN.section, find: "'reserve', public.hr_training_reserve_default(q.purse, public.hr_training_fee(q.lv)),", repl: '', arm: 'quote', want: /GR-QUOTE melee quotes/ },
  { name: 'the quote reads no purse', fn: FN.section, find: 'b.item, pp.purse, case when b.item then', repl: 'b.item, 0::bigint as purse, case when b.item then', arm: 'quote', want: /GR-QUOTE melee quotes/ },
  { name: 'the others count the hero itself', fn: FN.section, find: 'h.slot <> p_slot', repl: 'true', arm: 'quote', want: /GR-QUOTE the second hero counts itself/ },
  { name: 'the others forget their fees', fn: FN.section, find: "'fee_h', coalesce(sum(", repl: "'fee_h', 0 * coalesce(sum(", arm: 'quote', want: /GR-QUOTE with the second hero/ },
];

async function boot() {
  const b = await bootReplay();
  await H.pinDice(b.db);
  await b.db.query('update public.hr_hunt_config set enabled = true where id');
  await b.db.query('update public.hr_tick_config set enabled = true where id');
  return { db: b.db, M: await H.loadEdge(H.ROOT) };
}
async function runArm(db, M, name) {
  try { return await H.inTx(db, () => ARMS[name](db, M)); }
  catch (e) { return ['GR-' + name.toUpperCase() + ' THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}

async function main() {
  let b;
  try { b = await boot(); } catch (e) { console.error('training-reserve-db: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const { db, M } = b;
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
      if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${js(m.find.slice(0, 70))}`); process.exit(2); }
      await db.exec(def.replace(m.find, () => m.repl));
      let got;
      try { got = await runArm(db, M, m.arm); } finally { await db.exec(def); }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got.find((x) => m.want.test(x)) || got[0] || 'every check held').slice(0, 170)}`);
    }
    console.log(escaped ? `training-reserve-db --mutate: ${escaped} ESCAPED` : `training-reserve-db --mutate: ${list.length}/${list.length} caught`);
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
  console.log(bad.length ? `training-reserve-db: ${bad.length} FAILED` : 'training-reserve-db: green (a start with no reserve keeps half the purse or spends 12 hours, named ones stand, the section says both)');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
