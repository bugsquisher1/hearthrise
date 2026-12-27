#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boss-trials-server.mjs — A BOSS TRIAL FROM THE PRESS TO THE BOARD (supabase/functions/hr-accrue/trial.js, 3281-boss-trials.sql), on the
// replayed chain with the shipped edge.
//
//   node tests/boss-trials-server.mjs            plain
//   node tests/boss-trials-server.mjs --mutate   every planted defect must turn it red
//
//   TS-FIGHT   a press answers a score, five fights and a film the page can open; the board shows it, first place, no account id anywhere
//   TS-KEY     the same press again is the same score and no second try
//   TS-NOTHING a try moves the trial's own tables, the title and the counters, and not one row of anything else (on a hunt: boss-trials-world.mjs)
//   TS-FILM    the caller's best plays again to the same score; another account has nothing to play
//   TS-REFUSE  off, open to another account only, a board that is not one, no key, a hero the account does not have, a fourth try: refused by name
//   TS-ROWS    the database's bosses, tries and groups are src/data/trials.js's
//   TS-ROOM    a worker with no room plays nothing; a try too long for one is stopped and charged, its finished fights and its hero kept, the rest played by the next press; a film plays one fight
//   TS-SLOT    the board names the hero that fought, whichever hero a later press opened the try with
//   TS-DAY     a try left open is not kept for another day
//   TS-WEEK    the week's end titles the top three once and takes it back a week later; nobody hidden keeps one, and none is given while switched off
//   TS-WIRE    the body carries a board and nothing else of the fight
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
// ci-step: db-replay-4 | Boss Trials - a try from the press to the board (3281)
// ci-run: node tests/boss-trials-server.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boss-trials-server.mjs --mutate
import { gunzipSync } from 'node:zlib';
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { runTrialFight, runTrialFilm, TRIAL_OPEN_SQL, TRIAL_CLOSE_SQL, TRIAL_MOST_MS } from '../supabase/functions/hr-accrue/trial.js';
import { parseIntent } from '../supabase/functions/hr-accrue/request.js';
import { workerMeter, WORKER_SAFE_MS } from '../supabase/functions/hr-accrue/hunt-settle.js';
import { requiresKey, collectsFirst } from '../supabase/functions/hr-accrue/intents.js';
import { openClip } from '../src/core/hunt/death-clip.js';
import { TRIAL, TRIAL_BOSSES, TRIAL_GROUPS } from '../src/data/trials.js';
import { trialGroupOf, trialWeekOf } from './boss-trials.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q, makeExec, ROOT } = H;
const A = '00000000-0000-4000-8000-0000007a3231', B = '00000000-0000-4000-8000-0000007a3232';
const key = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const OURS = ['hr_trial_tries', 'hr_trial_best', 'hr_trial_weeks', 'player_titles', 'hr_rate_counters', 'hr_rejections'];

const openTo = (db, uids) => db.query("update public.hr_feature_switches set scope = $2, accounts = $1::uuid[] where switch_id = 'boss_trials'", [uids, uids.length ? 'accounts' : 'off']);
async function shot(db) {
  const out = {};
  for (const { t } of await q(db, "select tablename as t from pg_tables where schemaname = 'public' order by 1")) if (!OURS.includes(t)) out[t] = await one(db, `select count(*) || ':' || coalesce(md5(string_agg(md5(x::text), '' order by md5(x::text))), '') from public."${t}" x`);
  return out;
}
const moved = (a, b) => Object.keys(b).filter((t) => a[t] !== b[t]);

export async function boot(o) {
  const { db } = await bootReplay(o), edge = await H.loadEdge(ROOT);
  await H.pinDice(db);
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('begin');
  await H.character(db, edge, A, { level: 30, gold: 50000 });
  await H.character(db, edge, B, { level: 30, gold: 50000 });
  await db.query('commit');
  return { db };
}

async function arms({ db }) {
  const bad = [], need = (ok, why) => { if (!ok) bad.push(why); }, exec = makeExec(db);
  /* as the page asks: a slow machine answers "busy" and the same press goes on (a worker given is that arm's own) */
  const once = async (board, k, o) => { await db.query('delete from public.hr_rate_counters'); return runTrialFight({ exec, user: A, slot: 0, board, intentId: key(k), worker: workerMeter(), ...o }); };
  const press = async (board, k, o = {}) => { let r = await once(board, k, o); for (let i = 0; i < 8 && !o.worker && r.body.error === 'test_busy'; i++) r = await once(board, k, o); return r; };
  const film = async (board, user = A) => { await db.query('delete from public.hr_rate_counters'); return runTrialFilm({ exec, user, slot: 0, board, worker: workerMeter() }); };
  const tries = () => one(db, 'select count(*)::int from public.hr_trial_tries where user_id = $1', [A]);
  const why = (r) => r.body.error;

  if (why(await press('damage', 1)) !== 'feature_off' || why(await film('damage')) !== 'feature_off') return ['TS-REFUSE the switch is off and it plays'];
  await openTo(db, [A]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true)", [B]);
  need(why(await press('damage', 1, { user: B })) === 'feature_off' && why(await film('damage', B)) === 'feature_off' && (await one(db, "select public.hr_boss_trials('damage', null)")).error === 'feature_off'
    && await one(db, 'select count(*)::int from public.hr_trial_tries') === 0, 'TS-REFUSE open to one account, and another gets in');
  await openTo(db, [A, B]);
  need(why(await press('gold', 1)) === 'bad_board' && why(await press(null, 1)) === 'bad_board' && why(await press('damage', 1, { slot: 5 })) === 'no_character' && (await tries()) === 0, 'TS-REFUSE a bad press');

  const before = await shot(db), r = await press('damage', 1), b = r.body;
  if (r.status !== 200) return [...bad, 'TS-FIGHT a press answered ' + JSON.stringify(r)];
  if (!b.film) b.film = (await film('damage')).body.film;   // a worker left with no room answers the score alone, and the page asks for the fight
  need(b.score > 0 && b.fights.length === TRIAL.fights && b.view.top.length === 1 && b.view.top[0].score === b.score && b.view.top[0].place === 1 && b.view.top[0].mine === true && b.view.mine.damage.left === TRIAL.triesADay - 1 && typeof b.title === 'string',
    'TS-FIGHT the answer is ' + JSON.stringify({ ...b, film: undefined }).slice(0, 600));
  need(!JSON.stringify(b).includes(A), 'TS-FIGHT the answer names the account');
  const clips = JSON.parse(gunzipSync(Buffer.from(b.film.clip, 'base64')).toString()).map((c) => openClip(c.data, c.from, c.to));
  need(clips.length === TRIAL.fightMs / TRIAL.stepMs && clips.every((c) => c && c.events.length && c.toMs > c.fromMs) && Object.keys(clips[0].heroes).length === 4 && Object.values(clips[0].heroes).every((h) => h[1] && h[2])
    && b.film.score === Math.max(...b.fights.map((f) => f.score)), 'TS-FIGHT the film is not the best fight whole');
  let m = moved(before, await shot(db));
  need(!m.length, 'TS-NOTHING a try moved ' + m.join(', '));

  const again = (await press('damage', 1)).body;
  need(again.ok && again.score === b.score && (await tries()) === 1, 'TS-KEY the same press spent another try or scored ' + again.score);

  const f = (await film('damage')).body;
  need(f.ok && f.same === true && f.score === b.score && f.film.score === b.film.score && typeof f.name === 'string', 'TS-FILM the best plays again as ' + JSON.stringify({ ...f, film: undefined }).slice(0, 300));
  need((await one(db, 'select public.hr_trial_saved($1, $2)', [B, 'damage'])).error === 'no_replay' && why(await film('damage', B)) === 'no_replay' && why(await film('healing')) === 'no_replay', 'TS-FILM a fight nobody had was played');

  await press('damage', 2); await press('damage', 3);
  need(why(await press('damage', 4)) === 'no_tries' && (await press('absorbed', 5)).body.ok === true, 'TS-REFUSE a fourth try, or one board spent another\'s');

  const rows = await q(db, 'select b.*, t.words as tried_words, w.words as best_words from public.hr_trial_bosses b join public.hr_titles t on t.title_id = b.tried join public.hr_titles w on w.title_id = b.best order by b.ord');
  need(rows.length === TRIAL_BOSSES.length && TRIAL_BOSSES.every((x, i) => rows[i].boss === x.boss && rows[i].tried_words === x.tried && rows[i].best_words === x.best), 'TS-ROWS the bosses are ' + JSON.stringify(rows));
  for (const at of ['2026-12-27T23:59:59Z', '2026-12-28T00:00:00Z', '2027-01-04T12:00:00Z']) {
    const w = trialWeekOf(Date.parse(at));
    need(await one(db, 'select public.hr_trial_week($1::timestamptz)', [at]) === w.week && await one(db, 'select (public.hr_trial_boss($1)).boss', [w.week]) === w.boss.boss, 'TS-ROWS the week of ' + at);
  }
  need(b.view.group === trialGroupOf(30).id && TRIAL_GROUPS.length === 3, 'TS-ROWS a Level 30 hero is in ' + b.view.group);

  /* the room a try has: B's three on the healing board */
  const forB = { user: B }, full = workerMeter(), open = async () => one(db, 'select count(*)::int from public.hr_trial_tries where user_id = $1', [B]);
  full.cpuMs = WORKER_SAFE_MS;
  need(why(await press('healing', 21, { ...forB, worker: full })) === 'test_busy' && (await open()) === 0, 'TS-ROOM a full worker played a try');
  const crowd = workerMeter(), filling = async (sql, args) => { const rows = await exec(sql, args); if (sql === TRIAL_OPEN_SQL) crowd.cpuMs = WORKER_SAFE_MS; return rows; };
  need(why(await press('healing', 21, { ...forB, worker: crowd, exec: filling })) === 'test_busy' && crowd.cpuMs === WORKER_SAFE_MS && (await open()) === 1, 'TS-ROOM a try ran in a worker other calls had filled since: ' + crowd.cpuMs);
  let tick = 0; const slow = { worker: workerMeter(), clock: () => (tick += 50) }, was = slow.worker.cpuMs;
  need(why(await press('healing', 21, { ...forB, ...slow })) === 'test_busy' && slow.worker.cpuMs - was >= TRIAL_MOST_MS && slow.worker.cpuMs - was < TRIAL_MOST_MS + 400 && (await open()) === 1, 'TS-ROOM a long try ran on: ' + (slow.worker.cpuMs - was) + ' ms charged');
  const part = (await one(db, 'select fights from public.hr_trial_tries where user_id = $1', [B])) || [];
  /* a hero changed since goes on as it was */
  const xp = await one(db, 'select level_xp from public.player_state where user_id = $1 and slot = 0', [B]), hero = () => one(db, 'select member from public.hr_trial_tries where user_id = $1', [B]);
  const first = await hero();
  await db.query('update public.player_state set level_xp = level_xp * 2 where user_id = $1 and slot = 0', [B]);
  await db.query('delete from public.hr_rate_counters');
  const on = (await db.query(TRIAL_OPEN_SQL, [B, 0, 'healing', key(22)])).rows[0].r;
  need((await one(db, "select redact from public.hr_account_data_map where tbl = 'hr_trial_tries' and col = 'user_id'")).join() === 'seed,fights,member', 'TS-ROWS the columns of a try that are the server\'s own');
  need(first && JSON.stringify(on.member) === JSON.stringify(first), 'TS-ROOM the rest of a try is fought by another hero than its first fights');
  await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [B, xp]);
  const after = (await press('healing', 22, forB)).body;
  need((await hero()) === null, 'TS-ROOM a finished try keeps its hero');
  need(part.length > 0 && part.length < TRIAL.fights && after.ok === true && JSON.stringify(after.fights.slice(0, part.length)) === JSON.stringify(part) && after.fights.length === TRIAL.fights && (await open()) === 1 && after.view.mine.healing.left === 2, 'TS-ROOM the stopped try kept ' + part.length + ' fights and answered ' + JSON.stringify({ ...after, film: undefined }).slice(0, 300));

  /* the hero that fought: the try opened with one, opened again with another, and scored by the first */
  const call = async (sql, args) => { await db.query('delete from public.hr_rate_counters'); return (await db.query(sql, args)).rows[0].r; };
  await db.query('savepoint one');
  await db.query("insert into public.player_state (user_id, slot, level_xp) select user_id, 1, level_xp from public.player_state where user_id = $1 and slot = 0 on conflict do nothing", [B]);
  const o0 = await call(TRIAL_OPEN_SQL, [B, 0, 'damage', key(31)]), o1 = await call(TRIAL_OPEN_SQL, [B, 1, 'damage', key(32)]);
  need(o0.ok && o1.ok && o0.try === o1.try, 'TS-SLOT the second hero opened ' + JSON.stringify(o1).slice(0, 200));
  await call(TRIAL_CLOSE_SQL, [B, o0.try, 77, '[{"score":77}]', JSON.stringify(o0.member)]);
  need(await one(db, "select slot from public.hr_trial_best where user_id = $1 and board = 'damage'", [B]) === 0, 'TS-SLOT the board names the hero that did not fight');
  await db.query('rollback to savepoint one');

  await db.query('savepoint one');
  await call(TRIAL_OPEN_SQL, [B, 0, 'absorbed', key(41)]);
  await db.query("update public.hr_trial_tries set day = day - 1, opened_at = opened_at - interval '1 day' where idem = $1", [key(41)]);
  need((await call(TRIAL_OPEN_SQL, [B, 0, 'absorbed', key(41)])).error === 'trial_over', 'TS-DAY yesterday\'s try was kept for today');
  await db.query('rollback to savepoint one');

  /* the week ends with A first on Damage; B's healing score, made the fourth or hidden, gets none */
  const turn = () => one(db, 'select public.hr_trial_turn()'), titled = (uid, w) => one(db, 'select count(*)::int from public.player_titles p where p.user_id = $1 and p.title_id = (public.hr_trial_boss(public.hr_trial_week(now()) - $2)).best', [uid, w]);
  const back = (n) => db.query('update public.hr_trial_best set week = week - $1', [n]);
  await db.query('savepoint one'); await back(1); await openTo(db, []);
  need((await turn()) === 0 && (await titled(A, 1)) === 0, 'TS-WEEK a title was given while switched off');
  await db.query('rollback to savepoint one');
  await db.query('savepoint one'); await back(1);
  need((await turn()) === 2 && (await turn()) === 0 && (await titled(A, 1)) === 1 && (await titled(B, 1)) === 1, 'TS-WEEK the top three have ' + (await titled(A, 1)) + ' and ' + (await titled(B, 1)));
  need(await one(db, 'select count(*)::int from public.hr_trial_best where member is null') === 0, 'TS-WEEK a placed fight was dropped before anyone could check it');
  await db.query("insert into public.hr_lb_hidden (user_id, slot, reason, note) values ($1, null, 'test', 'probe')", [B]); await turn();
  need((await titled(B, 1)) === 0 && (await titled(A, 1)) === 1, 'TS-WEEK a hidden account kept its title');
  await back(1); await db.query('delete from public.hr_trial_weeks'); await turn();
  need((await titled(A, 1)) === 0 && (await titled(A, 2)) === 0 && await one(db, 'select count(*)::int from public.hr_trial_best where member is not null') === 0, 'TS-WEEK a title or a stored fight outlived its week');
  await db.query('rollback to savepoint one');

  const p = parseIntent({ slot: 0, verb: 'trial_fight', intentId: key(9), board: 'healing', score: 99, seed: 'x', group: 'low' });
  need(p.verb === 'trial_fight' && p.board === 'healing' && !('score' in p) && !('seed' in p) && !('group' in p) && parseIntent({ slot: 0, verb: 'trial_film', board: { a: 1 } }).board === null, 'TS-WIRE the body is ' + JSON.stringify(p));
  need(requiresKey('trial_fight') && !requiresKey('trial_film') && !collectsFirst('trial_fight'), 'TS-WIRE the verbs\' rules');
  return bad;
}

const FN = 'public.hr_trial_open(uuid,integer,text,uuid)', CLOSE = 'public.hr_trial_close(uuid,uuid,bigint,jsonb,jsonb)', SAVED = 'public.hr_trial_saved(uuid,text)', VIEW = 'public.hr_trial_view(uuid,text,text)';
const TURN = 'public.hr_trial_turn()';
export const MUTANTS = [
  { name: 'a later press moves the score to another hero', fn: CLOSE, from: "v_t.slot := coalesce((p_member->>'slot')::int, v_t.slot);", to: '', want: 'TS-SLOT' },
  { name: 'a stopped try starts over', fn: CLOSE, from: 'set fights = p_fights, member', to: 'set fights = t.fights, member', want: 'TS-ROOM' },
  { name: 'a stopped try goes on with the hero as it is now', fn: FN, from: 'if v_t.member is not null then', to: 'if false then', want: 'TS-ROOM' },
  { name: 'tries are saved up', fn: FN, from: "(v_t.day <> v_day and v_t.opened_at < now() - interval '10 minutes')", to: 'false', want: 'TS-DAY' },
  { name: 'a hidden account keeps its title', fn: TURN, from: 'h.user_id = p.user_id and', to: 'false and', want: 'TS-WEEK' },
  { name: 'titles while switched off', fn: TURN, from: "f.scope <> 'off'", to: 'true', want: 'TS-WEEK' },
  { name: 'no limit on tries', fn: FN, from: '>= c_tries then', to: '>= 99 then', want: 'TS-REFUSE' },
  { name: 'a repeat spends a try', fn: FN, from: 't.idem = p_idem', to: 'false', want: 'THREW' },
  { name: 'a try pays gold', fn: CLOSE, from: 'update public.hr_trial_tries set slot', to: 'update public.account_wallet set gold = gold + 1 where user_id = p_user; update public.hr_trial_tries set slot', want: 'TS-NOTHING' },
  { name: 'the board names the account', fn: VIEW, from: "'mine', r.user_id = p_user", to: "'mine', r.user_id = p_user, 'user', r.user_id", want: 'TS-FIGHT' },
  { name: 'anyone\'s best plays', fn: SAVED, from: 'b.user_id = p_user and', to: '', want: 'TS-FILM' },
  { name: 'the board is open to everyone', fn: 'public.hr_boss_trials(text,text)', from: "if not public.hr_feature_on('boss_trials', v_uid) then", to: 'if false then', want: 'TS-REFUSE' },
  { name: 'the switch is not read', fn: FN, from: "not public.hr_feature_on('boss_trials', p_user)", to: 'false', want: 'TS-REFUSE' },
];

if (isMain(import.meta.url)) {
  const { db } = await boot();
  const run = async () => { await db.query('begin'); try { return await arms({ db }); } catch (e) { return ['THREW ' + e.message]; } finally { await db.query('rollback'); } };
  const bad = await run();
  if (bad.length) { console.error('boss-trials-server: RED\n  ' + bad.join('\n  ')); process.exit(1); }
  console.log('boss-trials-server: PASS');
  let missed = 0;
  if (process.argv.includes('--mutate')) for (const m of MUTANTS) {
    const def = await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn]);
    if (!def.includes(m.from)) { console.error('  no anchor: ' + m.name); process.exit(2); }
    await db.exec(def.replace(m.from, m.to));
    const red = await run(); await db.exec(def);
    const hit = red.some((r) => r.startsWith(m.want));
    console.log((hit ? '  caught  ' : '  MISSED  ') + m.name + ': ' + (red[0] || '').slice(0, 160)); if (!hit) missed++;
  }
  process.exit(missed ? 1 : 0);
}
