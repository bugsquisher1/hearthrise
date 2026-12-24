#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-find.mjs — FIND THE GAME MASTER'S SERVER (supabase/migrations/2075-gm-find.sql): half an hour, three finders, a title and nothing else.
//
//   node tests/gm-find.mjs [--only=GF-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-find.mjs --mutate             every planted defect must turn its arm red
//
//   GF-DOOR    ★ everyone but the unlocked Game Master is refused by each call; the tables and the helper that writes a finder are closed; a start takes a new code
//   GF-START   only with the hero in town, on a screen, idle and not hidden; one round at once; three a day; everyone is told, in the game's languages
//   GF-FOUND   ★ an Inspect of that hero from the town is a find: first, second, third, one an account; then the round is over. Never a typed name, another hero, a
//              player who hunts or is not there, a round that has run out, or the Game Master's own other account
//   GF-PRIZE   ★ the title on the hero in play, once; no gold, item, XP or ledger row moves; the title can't be bought and is shown to its holders alone
//   GF-INSPECT Inspect answers what it answered before, with or without a round, and a fault in the round never fails it
//
// Exit: 0 green · 1 red · 2 harness.
// mutant-anchors: supabase/migrations/2075-gm-find.sql
// ci-step: db-replay-11 | Find the Game Master - Game Master only, three finders, a title and no value
// ci-run: node tests/gm-find.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-find.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { GM, P, Q, call, js, key, one, play, reach, strangers } from './_gm-arms.mjs';

const R = '000000c9-0000-4000-8000-0000000e2074', S = '000000c9-0000-4000-8000-0000000e2075';
const start = (db, o = {}) => call(db, 'hr_gm_find_start', [['int', o.slot || 0], ['uuid', o.idem || key()]], o);
const end = (db, id, o = {}) => call(db, 'hr_gm_find_end', [['bigint', id], ['uuid', o.idem || key()]], o);
const state = (db, o = {}) => call(db, 'hr_gm_find_state', [], o);
const look = (db, uid, target = GM, slot = 0) => call(db, 'hr_inspect', [['text', target], ['int', slot]], { uid });
const here = (db, u, slot = 0) => db.query('insert into public.character_presence (user_id, slot, seen_at, viewed_at) values ($1, $2, now(), now()) on conflict (user_id, slot) do update set seen_at = now(), viewed_at = now()', [u, slot]);
const gone = (db, u) => db.query("update public.character_presence set seen_at = now() - interval '5 minutes' where user_id = $1", [u]);
const hunt = (db, u) => db.query("insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at) values ($1, 0, 'mosslight_glade', now(), now(), now())", [u]);
const home = (db, u) => db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1", [u]);
const titles = async (db) => (await db.query("select user_id, slot from public.player_titles where title_id = 'keen_eyed' order by user_id")).rows.map((r) => [r.user_id.slice(-1), r.slot]);
const said = async (db) => (await db.query("select body from public.chat_messages where channel = 'system' order by ctid")).rows.map((r) => r.body);

async function setup(db) {
  for (const u of [R, S]) { await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]); await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'gm guard') on conflict (user_id) do nothing", [u]); }
  for (const [u, n] of [[GM, 'Lanternkeeper'], [P, 'Aldricson'], [Q, 'Maelawyn'], [R, 'Tobiasen'], [S, 'Wrenfield']]) {
    await db.query('insert into public.player_state (user_id, slot) values ($1, 0)', [u]);
    await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, 0, $2, lower($2)) on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical', [u, n]);
    await here(db, u);
  }
  await db.query('update public.hr_gm_finds set over = true where not over'); await db.query('delete from public.chat_messages');
}
const ARMS = {
  'GF-DOOR': async (db) => {
    const s = await start(db);
    if (!s.ok) return ['CONTROL: the Game Master was answered ' + js(s)];
    const bad = await strangers(db, [['state', (o) => state(db, o)], ['start', (o) => start(db, o)], ['end', (o) => end(db, s.round.id, o)]],
      async () => (await db.query('select id, over, ends_at from public.hr_gm_finds order by id')).rows);
    bad.push(...await reach(db, '^hr_gm_find', '^hr_gm_find', ['hr_gm_find_state', 'hr_gm_find_start', 'hr_gm_find_end']));
    if (!(await end(db, s.round.id, { same: true })).ok) bad.push('CONTROL: an end needs no new code');
    if ((await start(db, { same: true })).error !== 'gm_code') bad.push('a start took no new code');
    return bad;
  },
  'GF-START': async (db) => {
    const bad = [], no = async (what, want) => { const r = await start(db); if (r.error !== want) bad.push(what + ' was answered ' + js(r) + ', not ' + want); };
    await gone(db, GM); await no('a hero on no screen', 'find_offline'); await here(db, GM);
    await hunt(db, GM); await no('a hero on a hunt', 'find_busy'); await home(db, GM);
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [GM]); await no('a hero that hides', 'find_hidden'); await db.query('update public.player_state set presence_quiet = false where user_id = $1', [GM]);
    if ((await start(db, { slot: 3 })).error !== 'no_character') bad.push('a seat with no hero started');
    const k = key(), a = await start(db, { idem: k }), again = await start(db, { idem: k });
    const v = await one(db, 'select public.hr_notices_view($1::uuid, 0)', [P]), w = v && v[0] && v[0].words;
    if (!a.ok || again.ok !== true || again.round.id !== a.round.id || !w || !w.en || !w['pt-BR'] || !w['pl-PL'] || !/^announcement: Find the Game Master/.test((await said(db))[0] || '')) bad.push('a start was answered ' + js(a) + ' and a player reads ' + js(v));
    if (bad.length) return bad;
    const min = (Date.parse(a.round.ends) - Date.parse(a.round.starts)) / 60000;
    if (Math.abs(min - 30) > 0.1) bad.push('a round is ' + min + ' minutes');
    await no('a second round', 'find_on');
    if (!(await end(db, a.round.id)).ok || await one(db, 'select public.hr_notices_view($1::uuid, 0)', [P]) !== null) bad.push('an ended round is still announced');
    const b = await start(db); await db.query("update public.hr_gm_finds set ends_at = now() - interval '1 second' where id = $1", [b.round && b.round.id]);
    const c = await start(db);
    if (!b.ok || !c.ok) bad.push('a round after one that ran out was answered ' + js(c));
    await end(db, c.round.id); await no('the fourth of a day', 'day_limit');
    return bad;
  },
  'GF-FOUND': async (db) => {
    const bad = [], none = async (what, r) => { if (!r.ok || r.found !== undefined) bad.push(what + ' was answered ' + js({ ok: r.ok, error: r.error, found: r.found })); };
    await none('a look before the round', await look(db, P));
    const s = await start(db);
    if (!s.ok) return ['CONTROL: ' + js(s)];
    await none('a typed name', await look(db, P, 'Lanternkeeper', null)); await none('another hero', await look(db, P, Q));
    await hunt(db, P); await none('a player on a hunt', await look(db, P)); await home(db, P);
    await gone(db, P); await none('a player on no screen', await look(db, P)); await here(db, P);
    await db.exec('alter table auth.users add column if not exists email text');
    await db.query("update auth.users set email = 'one+gm1@example.test' where id = $1", [GM]); await db.query("update auth.users set email = 'one@example.test' where id = $1", [S]);
    await none("the Game Master's other account", await look(db, S)); await db.query("update auth.users set email = 'two@example.test' where id = $1", [S]);
    const mail = (u, m) => db.query('update auth.users set email = $2 where id = $1', [u, m]);
    await mail(P, 'three@example.test'); await mail(R, 'four@example.test');
    const f = [await look(db, P), await look(db, P), await look(db, Q)].map((r) => r.found);
    await mail(R, 'Three+more@example.test'); await none("a finder's other account", await look(db, R)); await mail(R, 'four@example.test');
    f.push((await look(db, R)).found);
    if (js(f) !== '[1,1,2,3]') bad.push('the finds read ' + js(f));
    await none('a fourth', await look(db, S));
    const st = await state(db), r = st.rounds && st.rounds[0];
    if (!r || r.on !== false || js(r.finders.map((x) => x.name)) !== js(['Aldricson', 'Maelawyn', 'Tobiasen'])) bad.push('the round reads ' + js(r));
    const l = await said(db);
    if (js(l.slice(1)) !== js(['Aldricson found the Game Master (1 of 3)', 'Maelawyn found the Game Master (2 of 3)', 'Tobiasen found the Game Master (3 of 3)', 'find the game master is over'])) bad.push('System said ' + js(l));
    const b = await start(db); await db.query("update public.hr_gm_finds set ends_at = now() - interval '1 second' where id = $1", [b.round && b.round.id]);
    await none('a look at a round that ran out', await look(db, S));
    return bad;
  },
  'GF-PRIZE': async (db) => {
    const bad = [], worth = async () => js([(await db.query('select user_id, gold from public.account_wallet order by 1')).rows, (await db.query('select user_id, slot, item_id, qty from public.player_inventory order by 1, 2, 3')).rows,
      await one(db, 'select count(*)::int from public.player_ledger'), await one(db, 'select sum(level_xp)::text from public.player_state')]);
    await db.query('insert into public.player_state (user_id, slot) values ($1, 2)', [P]); await gone(db, P); await here(db, P, 2);
    const was = await worth(), a = await start(db), f = await look(db, P);
    if (!a.ok || f.found !== 1 || js(await titles(db)) !== '[["2",2]]') bad.push('a find was answered ' + js(f.found) + ' and the titles are ' + js(await titles(db)));
    await end(db, a.round.id); const b = await start(db), g = await look(db, P);
    if (!b.ok || g.found !== 1 || (await titles(db)).length !== 1) bad.push('a second round won was answered ' + js(g.found));
    if (await worth() !== was) bad.push('a find moved something of value');
    const buy = await call(db, 'hr_title_buy', [['int', 0], ['text', 'keen_eyed'], ['bigint', 0], ['uuid', key()]], { uid: Q });
    if (buy.error !== 'title_kills' || (await titles(db)).length !== 1) bad.push('the title was bought: ' + js(buy));
    const rows = async (u, s) => (await one(db, 'select public.hr_titles_view($1::uuid, $2)', [u, s])).rows.filter((t) => t.id === 'keen_eyed');
    if ((await rows(Q, 0)).length || js((await rows(P, 2)).map((t) => [t.held, t.words])) !== '[[true,"the Keen-Eyed"]]') bad.push('the title is shown as ' + js(await rows(P, 2)) + ' to its holder, ' + js(await rows(Q, 0)) + ' to another');
    return bad;
  },
  'GF-INSPECT': async (db) => {
    const bad = [], before = await look(db, P), s = await start(db);
    const { found, ...rest } = await look(db, P);
    if (!s.ok || found !== 1 || js({ ...rest, title: null }) !== js({ ...before, title: null })) bad.push('Inspect changed: ' + js(rest) + ' from ' + js(before));
    await db.exec('alter table public.hr_gm_finders rename to hr_gm_finders_away');
    const broken = await look(db, Q);
    if (broken.ok !== true || broken.found !== undefined) bad.push('a fault in the round failed Inspect: ' + js(broken));
    return bad;
  },
};
const N = 'public.hr_gm_find_note(uuid,uuid,integer)', ST = 'public.hr_gm_find_start(integer,uuid)';
const MUTANTS = [
  ['GF-DOOR', 'a start asks nobody who they are', ST, 'if v_no is not null then return v_no; end if;', ''],
  ['GF-DOOR', 'an end asks nobody who they are', 'public.hr_gm_find_end(bigint,uuid)', 'if v_no is not null then return v_no; end if;', ''],
  ['GF-DOOR', 'the state asks nobody who they are', 'public.hr_gm_find_state()', 'if v_no is not null then return v_no; end if;', ''],
  ['GF-START', 'the hero may be anywhere', ST, 'coalesce(public.hr_gm_find_away(v_uid, p_slot), case', 'coalesce(null, case'],
  ['GF-START', 'no bound a day', ST, '>= c_day then', '>= 1000 then'],
  ['GF-FOUND', 'a typed name counts', 'public.hr_inspect(text,integer)', 'if v_by_id then v_found', 'if true then v_found'],
  ['GF-FOUND', 'a player on a hunt counts', N, 'and public.hr_gm_find_away(p_viewer, c.slot) is null', ''],
  ['GF-FOUND', "the Game Master's other account counts", N, 'or public.hr_gm_own_account(p_viewer)', ''],
  ['GF-FOUND', 'one mailbox takes two places', N, 'where w.find_id = v_id and lower(', 'where false and lower('],
  ['GF-FOUND', 'a round that ran out counts', N, 'and f.ends_at > clock_timestamp()', ''],
  ['GF-FOUND', 'the third does not end it', N, 'if v_place = 3 then', 'if false then'],
  ['GF-PRIZE', 'the title goes to the first hero', N, "values (p_viewer, v_slot, 'keen_eyed', 0)", "values (p_viewer, 0, 'keen_eyed', 0)"],
  ['GF-INSPECT', 'a fault fails Inspect', N, 'exception when others then return null;', "exception when sqlstate 'HR000' then return null;"],
];
play('gm-find', ARMS, MUTANTS, setup, process.argv.includes('--mutate')).catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
