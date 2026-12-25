#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-record.mjs — THE RECORD AND THE PLAYERS PAGE'S SERVER (supabase/migrations/2072-gm-record.sql): what was done, by whom and how often today, and who
// one player is, for the unlocked Game Master alone.
//
//   node tests/gm-record.mjs [--only=GO-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-record.mjs --mutate             every planted defect must turn its arm red
//
//   GO-DOOR    ★ everyone but the unlocked Game Master is refused by each read; the table of bounds is closed
//   GO-ROWS    acts and a stranger's tries by default, looks with them on asking; a stranger is named by its hero, a target by its; newest first, fifty a page,
//              the next page begins where the last ended
//   GO-TODAY   today's use of each power counts what went through since 00:00 UTC, and nothing else; the bound shown is the bound the power's own body keeps
//   GO-WHO     an account answers its heroes, what each is doing and at which Depth, gold, open bug reports and reports against it; the list of who plays says
//              the same of each, and how many joined today
//   GO-STOP    a hero on a Work job (trade_jobs, active_kind idle: 2076-gm-stop-job.sql) is looked up at its job, and Send to Town ends that job through the
//              shipped engine as the player's own stop does: paid, the rest handed back, once; a player's forged stop leaves it running
//   GO-SECRET  ★ no email, address, network hash, message, press key or session id is in any answer
//
// Exit: 0 green · 1 red · 2 harness.
// mutant-anchors: supabase/migrations/2072-gm-record.sql supabase/migrations/2076-gm-stop-job.sql
// ci-step: db-replay-11 | The Game Master's record - his alone, nothing private in it, the day's bounds are the real ones
// ci-run: node tests/gm-record.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-record.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { GM, P, Q, call, js, key, one, play, reach, strangers } from './_gm-arms.mjs';
import { gmPass } from './_gm-lock.mjs';
import { runGmStop } from '../supabase/functions/hr-accrue/gm-stop.js';

const record = (db, before, all, o = {}) => call(db, 'hr_gm_record', [['bigint', before || null], ['boolean', all === true]], o);
const account = (db, user, o = {}) => call(db, 'hr_gm_account', [['uuid', user]], o);
const online = (db, o = {}) => call(db, 'hr_gm_online', [], o);
const mute = (db, user, o = {}) => call(db, 'hr_gm_mute', [['uuid', user], ['int', 15], ['text', 'spam in chat'], ['uuid', o.idem || key()]], o);
/* the engine's verb, its statements run as its own role */
async function stop(db, gm, target, reason) {
  const session = gm === GM ? (await gmPass(db, GM)).session_id : key();
  const exec = async (text, params) => { await db.query('set local role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.query('reset role'); } };
  return runGmStop({ exec, gm, session, stop: { target, slot: 0, reason }, intentId: key() });
}
const INST = '000000c9-0000-4000-8000-0000000fee02';

async function setup(db) {
  for (const [u, n] of [[GM, 'Lanternkeeper'], [P, 'Aldricson'], [Q, 'Maelawyn']]) {
    await db.query('insert into public.player_state (user_id, slot) values ($1, 0)', [u]);
    await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, $2, lower($2)) on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical', [u, n]);
  }
}
const ARMS = {
  'GO-DOOR': async (db) => {
    if (!(await record(db)).ok || !(await account(db, P)).ok) return ['CONTROL: the Game Master was answered ' + js(await record(db))];
    const bad = await strangers(db, [['record', (o) => record(db, null, true, o)], ['account', (o) => account(db, P, o)], ['online', (o) => online(db, o)]], async () => [await one(db, 'select count(*)::int from public.hr_gm_powers')]);
    return bad.concat(await reach(db, '^hr_gm_(record|account|online)$', '^hr_gm_(powers|log)', ['hr_gm_record', 'hr_gm_account', 'hr_gm_online']));
  },
  'GO-ROWS': async (db) => {
    const bad = [];
    await mute(db, P); await account(db, P); await mute(db, Q, { uid: P }); await mute(db, GM);
    const r = await record(db), rows = (r.rows || []).map((x) => [x.verb, x.ok, x.on || null, x.by || null, x.error || null]);
    if (js(rows) !== js([['mute', false, 'Lanternkeeper', null, 'target_is_gm'], ['mute', false, 'Maelawyn', 'Aldricson', 'refused'], ['mute', true, 'Aldricson', null, null]])) bad.push('the record reads ' + js(rows));
    if (r.rows && r.rows[2] && r.rows[2].reason !== 'spam in chat') bad.push('the reason reads ' + js(r.rows[2]));
    if (r.strangers !== 1) bad.push('refused strangers read ' + js(r.strangers));
    const all = (await record(db, null, true)).rows.map((x) => x.verb);
    if (js(all) !== js(['record', 'mute', 'mute', 'account', 'mute'])) bad.push('with looks it reads ' + js(all));
    await db.query("insert into public.hr_gm_log (actor, verb, outcome, idem) select $1, 'unmute', 'ok', gen_random_uuid() from generate_series(1, 60)", [GM]);
    const a = await record(db), b = await record(db, a.rows[a.rows.length - 1].id);
    if (a.rows.length !== 50 || a.more !== true || b.rows.length !== 13 || b.more !== false || new Set(a.rows.concat(b.rows).map((x) => x.id)).size !== 63 || a.rows[0].id < a.rows[1].id) bad.push('two pages hold ' + a.rows.length + ' and ' + b.rows.length + ' rows');
    return bad;
  },
  'GO-TODAY': async (db) => {
    const bad = [];
    await mute(db, P); await mute(db, Q); await mute(db, GM); await call(db, 'hr_gm_unmute', [['uuid', P], ['text', 'fine now'], ['uuid', key()]]);
    await db.query("insert into public.hr_gm_log (actor, verb, outcome, at, idem) values ($1, 'mute', 'ok', public.hr_utc_day_start(now()) - interval '1 second', gen_random_uuid()), ($2, 'mute', 'ok', now(), gen_random_uuid())", [GM, P]);
    const t = (await record(db)).today, m = t && t.find((x) => x.power === 'mute');
    if (!m || m.used !== 2 || m.max !== 100) bad.push('two mutes today read ' + js(m));
    // each bound is the one its own function keeps
    const src = async (fn) => String(await one(db, "select string_agg(prosrc, ' ') from pg_proc where proname = $1", [fn]));
    for (const [power, fn, find] of [['ban', 'hr_gm_open', /c_ban_day\s+constant int := (\d+)/], ['mute', 'hr_gm_open', /c_mute_day\s+constant int := (\d+)/], ['stop', 'hr_gm_open', /c_stop_day\s+constant int := (\d+)/],
      ['event', 'hr_gm_event_day_full', /c_day constant int := (\d+)/], ['notice', 'hr_gm_notice_day_full', /c_day constant int := (\d+)/], ['item', 'hr_gm_return', /c_day constant int := (\d+)/],
      ['switch', 'hr_gm_switch', /c_day constant int := (\d+)/], ['find', 'hr_gm_find_start', /c_day constant int := (\d+)/], ['scroll', 'hr_gm_scroll_give', /c_day constant int := (\d+)/]]) {
      const row = t.find((x) => x.power === power), real = (find.exec(await src(fn)) || [])[1];
      if (!row || String(row.max) !== real) bad.push(power + ' shows a bound of ' + js(row && row.max) + ', its function keeps ' + real);
    }
    return bad;
  },
  'GO-WHO': async (db) => {
    const bad = [];
    await db.query("insert into public.account_wallet (user_id, gold) values ($1, 777) on conflict (user_id) do update set gold = 777", [P]);
    await db.query("insert into public.hunt_instances (id, hunt_id, kind, danger, settled_to) values ($1, 'mosslight_glade', 'solo', 6, now() - interval '9 seconds')", [INST]);
    await db.query("insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, hunt_from, settled_to, next_swing_at) values ($1, 0, 'mosslight_glade', $2, now(), now(), now())", [P, INST]);
    await db.query("update public.hunt_instances set danger = 6, settled_to = now() - interval '9 seconds' where id = $1", [INST]);
    await db.query("insert into public.bug_reports (user_id, summary) values ($1, 'one'), ($1, 'two')", [P]); await db.query("update public.bug_reports set status = 'fixed' where user_id = $1 and summary = 'two'", [P]);
    await db.query("insert into public.hr_player_reports (reporter, reporter_slot, target_user, target_slot, reason, idem) values ($1, 0, $2, 0, 'spam', gen_random_uuid())", [Q, P]);
    await db.query("insert into public.profiles (id, created_at) values ($1, now() - interval '3 hours'), ($2, now() - interval '3 days'), ($3, now() - interval '9 days') on conflict (id) do update set created_at = excluded.created_at", [P, Q, GM]);
    const a = (await account(db, P)).account || {}, h = (a.heroes || [])[0] || {}, l = await online(db), o = (l.heroes || []).find((x) => x.id === P) || {};
    if (a.gold !== 777 || a.bugs !== 1 || a.reports !== 1 || a.reports_open !== 1 || a.online !== false || !a.joined) bad.push('the account reads ' + js({ ...a, heroes: 0 }));
    if (h.name !== 'Aldricson' || h.hunt !== 'mosslight_glade' || h.depth !== 6 || !(h.lag_s >= 8 && h.lag_s < 30) || !h.since) bad.push('its hero reads ' + js(h));
    if (o.depth !== 6 || !o.since || !o.joined || o.online !== false || l.joined_today !== 1) bad.push('who plays reads ' + js(o) + ', joined today ' + js(l.joined_today));
    const none = await account(db, key());
    if (none.error !== 'no_player') bad.push('an account that is not there was answered ' + js(none));
    return bad;
  },
  'GO-STOP': async (db) => {
    const bad = [], open = () => one(db, 'select count(*)::int from public.trade_jobs where user_id = $1 and settled_at is null', [P]);
    const kind = await one(db, "select kind from public.hr_trade_kinds where trade = 'mining' and stage = 'gather' order by kind limit 1");
    await db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      values ($1, 0, gen_random_uuid(), 'ore_b0', $2, 'mining', 'copper_ore', 0, 1, 1, 10000, 0, '{}'::jsonb, '{"bag":{},"storage":{}}'::jsonb, 1, now() - interval '20 minutes', now() + interval '1 hour')`, [P, kind]);
    const h = (await call(db, 'hr_gm_hero', [['text', P], ['int', 0]])).hero;
    if (!h || h.job !== 'gather' || h.job_id !== 'copper_ore') bad.push('a hero at work was looked up as ' + js(h && [h.job, h.job_id]));
    const forged = await stop(db, Q, P, 'forged');
    if (forged.status !== 403 || forged.body.error !== 'refused' || await open() !== 1) bad.push("a player's forged stop was answered " + js(forged));
    const r = await stop(db, GM, P, 'a check is blocked');
    if (r.status !== 200 || r.body.kind !== 'job' || r.body.job_id !== 'copper_ore') bad.push('the stop at work was answered ' + js(r).slice(0, 300));
    if (await open() !== 0) bad.push('the job still runs after the stop');
    const j = (await db.query('select end_reason, result from public.trade_jobs where user_id = $1', [P])).rows[0];
    if (j.end_reason !== 'stop' || !(Number(j.result && j.result.plain) > 0)) bad.push('twenty minutes of work ended as ' + js(j).slice(0, 300));
    const again = await stop(db, GM, P, 'nothing runs now');
    if (again.body.error !== 'nothing_to_stop') bad.push('a second stop was answered ' + js(again));
    return bad;
  },
  'GO-SECRET': async (db) => {
    const k = key();
    await db.exec('alter table auth.users add column if not exists email text');
    await db.query("update auth.users set email = 'private@example.test' where id = $1", [P]);
    await mute(db, P, { idem: k });
    const dump = js([await record(db, null, true), await account(db, P), await online(db)]);
    const bad = ['private@example.test', k, '207a'].filter((x) => dump.includes(x)).map((x) => 'an answer holds ' + x);
    if (/"(email|ip|net|network|session_id|idem|body)"/.test(dump)) bad.push('an answer has a private field: ' + /"(email|ip|net|network|session_id|idem|body)"/.exec(dump)[0]);
    return bad;
  },
};
const REC = 'public.hr_gm_record(bigint,boolean)', ACC = 'public.hr_gm_account(uuid)';
const MUTANTS = [
  ['GO-DOOR', 'the record asks nobody who they are', REC, 'if v_no is not null then return v_no; end if;', ''],
  ['GO-DOOR', 'the account asks nobody who they are', ACC, 'if v_no is not null then return v_no; end if;', ''],
  ['GO-DOOR', 'who plays asks nobody who they are', 'public.hr_gm_online()', 'if v_no is not null then return v_no; end if;', ''],
  ['GO-ROWS', "a stranger's try is not shown", REC, 'or g.user_id is null or', 'or'],
  ['GO-ROWS', 'a look is an act', REC, 'l.idem is not null', 'true'],
  ['GO-ROWS', 'the next page is the first again', REC, 'p_before is null or l.id < p_before', 'true'],
  ['GO-TODAY', 'a refused press counts', REC, "and l.outcome = 'ok' and", 'and'],
  ['GO-TODAY', 'yesterday counts', REC, 'and l.at >= public.hr_utc_day_start(now())', ''],
  ['GO-TODAY', "another's presses count", REC, 'l.actor = v_uid and l.verb', 'l.verb'],
  ['GO-WHO', 'a closed bug report counts', ACC, 'and not coalesce(b.resolved, false)', ''],
  ['GO-WHO', 'the Depth is not said', ACC, "'depth', case when h.id is not null then i.danger end,", ''],
  ['GO-WHO', 'everyone joined today', 'public.hr_gm_online()', "u.created_at > now() - interval '24 hours' and", ''],
  ['GO-STOP', 'a hero at work has nothing to stop', 'public.hr_gm_stop_gate(uuid,uuid,integer,text,uuid)', "if v_kind = 'idle' then\n    perform", 'if false then\n    perform'],
  ['GO-STOP', 'a hero at work is looked up as in town', 'public.hr_gm_hero(text,integer)', 'when v_t.id is not null then', 'when false then'],
  ['GO-SECRET', 'the press key is shown', REC, "'reason', l.reason,", "'reason', l.reason, 'idem', l.idem,"],
];
play('gm-record', ARMS, MUTANTS, setup, process.argv.includes('--mutate')).catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
