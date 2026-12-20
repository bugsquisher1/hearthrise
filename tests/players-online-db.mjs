#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/players-online-db.mjs — THE ONLINE LINE COUNTS PLAYERS, ON THE REAL CHAIN (1114-players-online-accounts.sql; OP-1, 12-targets 20;
// QA pass 11 F8: one player and three recruits read "4 online"). The server's half of tests/chat-social.mjs ON-1.
//
//   PO-COUNT  the accounts of the heroes counted, beside the heroes and their lines: an account's two heroes (one hunting with the game
//             closed, one open in town) are one player, a second account's another; an idle hero that appears offline, or left two minutes
//             ago, is nobody, and neither is its account; one that plays is counted whatever it appears; nobody online is 0 and 0
//   PO-TICK   one fire of the world tick's own driver, switched off, writes the row: players with the heroes, never more than them
//   PO-POLL   as PostgREST asks it: hr_social_poll sends online_players beside online and online_by, read from the row (a sentinel no count
//             ever made), through the real client's reader: "2 players online" and the hover's heroes; a row 61 s old answers null for all
//             three and the reader shows the dash; the poll scans no hunt (this transaction's own counters, with the count as the CONTROL)
//   PO-GRANT  no client role runs the count, its refresh or hr_players_online, or reaches the row
// Exit: 0 green · 1 a red arm or an escaped mutant.
//
//   node tests/players-online-db.mjs            the guard
//   node tests/players-online-db.mjs --mutate   each SQL mutant, planted in a live body on the booted replay, turns its own arm red
//
// mutant-anchors: none — every mutant is planted in a live function body read from the booted replay (pg_get_functiondef); no tracked
//   file is patched
// ci-step: db-replay-17 | Players online - the accounts of the heroes counted, from the one row (1114, OP-1)
// ci-run: node tests/players-online-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/players-online-db.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';
import { bootReplay } from './schema-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';
import { PlayersOnline, onlineWords, onlineLines } from '../src/social/players-online.js';

const U = ['000000c0-0000-4000-8000-0000000f1141', '000000c0-0000-4000-8000-0000000f1142', '000000c0-0000-4000-8000-0000000f1143'];
const [A, B, C] = U;
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const who = (db, uid) => db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, uid ? JSON.stringify({ sub: uid, role: 'authenticated' }) : '']);
async function as(db, uid, sql, p) {
  await who(db, uid);
  await db.query('delete from public.hr_rate_counters');
  await db.exec('set role authenticated');
  try { return await one(db, sql, p); } finally { await db.exec('reset role'); }
}
const LINES = ['hunting', 'tower', 'gathering', 'crafting', 'training', 'hearth', 'town'];
const want = (players, by) => Object.assign({ n: Object.values(by).reduce((a, b) => a + b, 0), players }, Object.fromEntries(LINES.map((l) => [l, by[l] || 0])));
const same = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b).sort());

/* A: hero 0 hunts with the game closed, hero 1 open in town. B: open in town. C: open in town, appearing offline. */
async function world(db) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  /* the real count only: the made-up players (1386-wanderers.sql) are tests/wanderers-db.mjs's */
  await db.query("update public.hr_flags set enabled = false where key = 'wanderers'");
  const hunt = await one(db, `select g.hunt_id from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
    where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id)
      and not exists (select 1 from public.hr_ground_session_modes m where m.hunt_id = g.hunt_id and m.mode_id <> 'hunt') order by coalesce(h.band_min, 0), g.hunt_id limit 1`);
  for (const [i, uid] of U.entries()) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [uid, 'Count ' + 'ABC'[i]]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'players-online-db') on conflict (user_id) do nothing", [uid]);
    for (const slot of uid === A ? [0, 1] : [0]) {
      if (slot) await ownHeroSlots((sql, p) => db.query(sql, p), uid, slot);
      const c = await as(db, uid, 'select public.hr_create_character($1)', [slot]);
      if (!c || c.ok !== true) throw new Error('HARNESS: hr_create_character refused: ' + JSON.stringify(c));
    }
  }
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = any ($1)", [U]);
  const e = await as(db, A, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', crypto.randomUUID()]);
  if (!e || e.ok !== true) throw new Error('HARNESS: the enter answered ' + JSON.stringify(e));
  for (const [uid, slots] of [[A, [1]], [B, [0]], [C, [0]]]) await as(db, uid, 'select public.hr_social_poll($1, $2::int[])', [slots[0], slots]);
  await db.query('update public.player_state set presence_quiet = true where user_id = $1', [C]);
  return { hunt };
}
const counts = (db, ids = U) => one(db, 'select public.hr_players_online_counts($1::uuid[])', [ids]);

const ARMS = {
  'PO-COUNT': async (db) => {
    const p = [];
    const { hunt } = await world(db);
    const is = async (what, players, by, ids) => { const got = await counts(db, ids); if (!same(got, want(players, by))) p.push(what + ' counts ' + JSON.stringify(got) + ', want ' + JSON.stringify(want(players, by))); };
    await is('two accounts with three heroes on', 2, { hunting: 1, town: 2 });
    await is('one account with two heroes on', 1, { hunting: 1, town: 1 }, [A]);
    await is('an account that only appears offline', 0, {}, [C]);
    const e = await as(db, C, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [hunt, '[]', crypto.randomUUID()]);
    if (!e || e.ok !== true) p.push('HARNESS: C\'s enter answered ' + JSON.stringify(e).slice(0, 160));
    await is('an appear-offline hero that plays', 3, { hunting: 2, town: 2 });
    await db.query("update public.character_presence set seen_at = now() - interval '2 minutes' where user_id = any ($1)", [[A, B]]);
    await is('every open hero gone two minutes', 2, { hunting: 2 });
    await db.query("select public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = any ($1) and h.ended_at is null", [U]);
    await is('nobody on', 0, {});
    return p;
  },
  'PO-TICK': async (db) => {
    const p = [];
    await world(db);
    await db.query('update public.hr_tick_config set enabled = false where id');
    await db.query("update public.hr_players_online_cache set n = 0, players = 0, hunting = 0, tower = 0, gathering = 0, crafting = 0, training = 0, hearth = 0, town = 0, at = '-infinity' where id");
    const fire = await one(db, 'select public.hr_tick_cron_run()');
    if (!fire || fire.outcome !== 'disabled') p.push('HARNESS: the switched-off fire answered ' + JSON.stringify(fire));
    const row = (await db.query('select *, at = now() as fresh from public.hr_players_online_cache where id')).rows[0];
    if (!row.fresh || row.players !== 2 || row.n !== 3 || row.hunting !== 1 || row.town !== 2) p.push('a fire wrote ' + JSON.stringify(row) + ', want 2 players of 3 heroes');
    return p;
  },
  'PO-POLL': async (db) => {
    const p = [];
    await world(db);
    await db.query('select public.hr_players_online_refresh()');
    const poll = () => as(db, B, 'select public.hr_social_poll(0, $1::int[])', [[0]]);
    const read = (b) => { const o = new PlayersOnline({ slots: () => [0] }); o.take(b); return [onlineWords(o.shown()), onlineLines(o.by).map((l) => l.text).join(', ')].join(' / '); };
    let b = await poll();
    if (!b || b.ok !== true || b.online !== 3 || b.online_players !== 2 || read(b) !== '2 players online / Heroes 3, Hunting 1, In town 2') p.push('the poll sends ' + JSON.stringify([b.online, b.online_players, b.online_by]) + ', read ' + read(b));
    /* from the one row: a number no count made, and no hunt read for it */
    await db.query('update public.hr_players_online_cache set players = 1, n = 9, hunting = 7, town = 2 where id');
    const scans = () => one(db, `select coalesce(sum(coalesce(s.seq_scan, 0) + coalesce(s.idx_scan, 0)), 0)::int from pg_stat_xact_user_tables s where s.relid = 'public.hunt_sessions'::regclass`);
    const s0 = await scans();
    b = await poll();
    const s1 = await scans();
    if (b.online_players !== 1 || read(b) !== '1 player online / Heroes 9, Hunting 7, In town 2') p.push('the poll does not read the row: ' + JSON.stringify([b.online, b.online_players]) + ', ' + read(b));
    if (s1 !== s0) p.push('the poll read the hunts ' + (s1 - s0) + ' time(s)');
    await counts(db);
    if (!((await scans()) > s1)) p.push('CONTROL: the scan counters do not move');
    await db.query("update public.hr_players_online_cache set at = now() - interval '61 seconds' where id");
    b = await poll();
    if (b.ok !== true || b.online !== null || b.online_players !== null || b.online_by !== null || read(b) !== '— online / ') p.push('a stale row answers ' + JSON.stringify([b.online, b.online_players, b.online_by]) + ', read ' + read(b));
    return p;
  },
  'PO-GRANT': async (db) => {
    const p = [];
    for (const role of ['anon', 'authenticated', 'service_role']) {
      for (const fn of ['public.hr_players_online_counts(uuid[])', 'public.hr_players_online_refresh()', 'public.hr_players_online(integer[])']) {
        if (await one(db, "select has_function_privilege($1, $2, 'execute')", [role, fn])) p.push(role + ' runs ' + fn);
      }
      for (const right of role === 'service_role' ? ['insert', 'update', 'delete'] : ['select', 'insert', 'update', 'delete']) {
        if (await one(db, "select has_table_privilege($1, 'public.hr_players_online_cache', $2)", [role, right])) p.push(role + ' can ' + right + ' the row');
      }
    }
    if (!(await one(db, "select has_function_privilege('authenticated', 'public.hr_social_poll(integer,integer[])', 'execute')"))) p.push('authenticated cannot poll');
    return p;
  },
};

/* `fn`: the live body, one change. The arm that must go red. */
const MUTANTS = [
  { arm: 'PO-COUNT', fn: 'public.hr_players_online_counts(uuid[])', why: 'the players are the heroes', find: 'count(distinct x.u)', repl: 'count(x.u)' },
  { arm: 'PO-COUNT', fn: 'public.hr_players_online_counts(uuid[])', why: 'only the accounts that hunt are players', find: 'count(distinct x.u)', repl: "count(distinct x.u) filter (where x.k = 'hunting')" },
  { arm: 'PO-COUNT', fn: 'public.hr_players_online_counts(uuid[])', why: 'an idle hero that appears offline is a player', find: ' and not ps.presence_quiet', repl: '' },
  { arm: 'PO-TICK', fn: 'public.hr_players_online_refresh()', why: 'the tick never writes the players', find: "players = (v->>'players')::int, ", repl: '' },
  { arm: 'PO-TICK', fn: 'public.hr_players_online_refresh()', why: 'the tick writes the heroes as players', find: "players = (v->>'players')::int", repl: "players = (v->>'n')::int" },
  { arm: 'PO-POLL', fn: 'public.hr_social_poll(integer,integer[])', why: 'the poll drops the players', find: "v_count->'players' end", repl: 'null::jsonb end' },
  { arm: 'PO-POLL', fn: 'public.hr_social_poll(integer,integer[])', why: 'a stale count still sends its players', find: "case when v_count->>'ok' = 'true' then v_count->'players' end", repl: "to_jsonb((select c.players from public.hr_players_online_cache c where c.id))" },
  { arm: 'PO-POLL', fn: 'public.hr_players_online(integer[])', why: 'the poll counts for itself', find: "'players', v_c.players", repl: "'players', (public.hr_players_online_counts(null)->>'players')::int" },
  { arm: 'PO-GRANT', ddl: 'grant execute on function public.hr_players_online_counts(uuid[]) to authenticated', why: 'a client runs the count' },
];

async function runArm(db, arm, mu) {
  await db.query('begin');
  try {
    if (mu && mu.ddl) await db.exec(mu.ddl);
    if (mu && mu.fn) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [mu.fn])).replaceAll('\r', '');
      if (def.split(mu.find).length !== 2) throw Object.assign(new Error('the anchor is not in ' + mu.fn + ' exactly once: ' + mu.find), { harness: true });
      await db.exec(def.replace(mu.find, () => mu.repl));
    }
    return await ARMS[arm](db);
  } finally { await db.query('rollback'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  let bad = 0;
  for (const arm of Object.keys(ARMS)) {
    let p;
    try { p = await runArm(db, arm, null); } catch (e) { console.error(`✗ ${arm}: HARNESS threw: ${String(e && e.message).slice(0, 300)}`); bad++; continue; }
    for (const m of p) console.error(`✗ ${arm}: ${m}`);
    if (p.length) bad++; else console.log('✓ ' + arm);
  }
  if (!process.argv.includes('--mutate') || bad) {
    console.log(bad ? `players-online-db: ${bad} arm(s) red` : `players-online-db: green, ${Object.keys(ARMS).length} arms`);
    process.exit(bad ? 1 : 0);
  }
  let missed = 0;
  for (const mu of MUTANTS) {
    /* a throw is HARNESS, never a catch (tests/_mutant-verdict.mjs) */
    const v = await caseVerdict(async () => (await runArm(db, mu.arm, mu)).filter((x) => !x.startsWith('HARNESS')), mu.arm), miss = caseMiss(mu.why, mu.arm, v);
    if (miss) { console.error('✗ ' + miss); missed++; } else console.log(`✓ ${mu.arm} catches: ${mu.why} — ${v.why.slice(0, 120)}`);
  }
  console.log(missed ? `players-online-db --mutate: ${missed} missed` : `players-online-db --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
