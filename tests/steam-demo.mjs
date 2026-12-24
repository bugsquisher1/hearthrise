#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/steam-demo.mjs — THE FREE STEAM DEMO ENDS AT ITS LEVEL, TRADES WITH NOBODY, CLOSES WITH ONE SWITCH, AND BUYING THE GAME LIFTS ALL OF IT
//   (supabase/migrations/2521-steam-demo.sql, src/shell/windows/play-cap-door.js; Tyler 2026-12-24; S-351).
//
//   node tests/steam-demo.mjs            the guard (every arm), on the replayed chain, through the verbs a player calls
//   node tests/steam-demo.mjs --mutate   each planted break in a live body turns its arm red
//
//   SD-RULE    the words name the server's last Level, every refusal has its words, and both ends open the popup, a party's held seat too
//   SD-START   one Level under the end a demo hero hunts; at it Enter, a gathering or training start behind the pointer's trigger, both job verbs and
//              its party seat are demo_over and nothing opens; a hunt under way is not touched; an account made by email plays on at the same Level
//   SD-TRADE   a demo account lists, buys and orders nothing (stacks and pieces): demo_no_trade, and no gold, goods, listing or sale moves
//   SD-CLOSED  the switch off: every hero of a demo account is demo_closed, whatever its Level, and its heroes are all still there
//   SD-BOUGHT  the full game's sign-in on record: the same hero starts and trades, with the demo closed too
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// mutant-anchors: supabase/migrations/2521-steam-demo.sql
// mutant-writes-tree: no — each mutant is planted on the chain end inside a rolled-back transaction
// ci-step: db-replay-16 | Steam demo - ends at its Level, no trade, one switch closes it, the full game lifts it
// ci-run: node tests/steam-demo.mjs
// ci-run: node tools/mutant-gate.mjs node tests/steam-demo.mjs --mutate
//
// WHAT IT CANNOT PROVE: the real Steam's word that a copy was bought (tests/steam-sign-in.mjs SI-DEMO holds how game_at is written).
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { REFUSAL_WORDS } from '../src/data/refusal-words.js';
import { playCapOf } from '../src/shell/intent-words.js';

const DEMO_LEVEL_END = 20;   // Tyler 2026-12-24

const D = '000000c0-0000-4000-a000-000002521001', E = '000000c0-0000-4000-a000-000002521002';   // the demo's account, and one made by email
const STEAM = { [D]: '76561198000025211', [E]: '76561198000025212' };
const key = () => crypto.randomUUID();
const js = (v) => JSON.stringify(v).slice(0, 200);
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };

/** As PostgREST calls it. */
async function as(db, uid, sql, p) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { return await one(db, sql, p); }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const said = (r) => (r && r.ok === true ? 'ok' : r && r.error);

async function world(db) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query("update public.hr_flags set enabled = true where key in ('steam_demo', 'trade_jobs', 'work_benches')");
  for (const uid of [D, E]) {
    await db.query('insert into auth.users (id) values ($1)', [uid]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'steam-demo') on conflict (user_id) do nothing", [uid]);
    await db.query('insert into public.steam_links (steam_id, user_id, made_by_demo) values ($1, $2, $3)', [STEAM[uid], uid, uid === D]);
    const c = await as(db, uid, 'select public.hr_create_character(0)');
    if (!c || c.ok !== true) throw new Error('HARNESS: hr_create_character answered ' + js(c));
    const n = await as(db, uid, 'select public.hr_character_name_set(0, $1, $2::uuid)', ['Demo ' + (uid === D ? 'Aldra' : 'Bremm'), key()]);
    if (!n || n.ok !== true) throw new Error('HARNESS: naming answered ' + js(n));
  }
  await db.query('delete from public.hr_rate_counters');
  const ground = 'millrace_sewer';
  const w = { ground };
  w.level = async (uid, lv) => {
    const xp = await one(db, 'select min(x)::bigint from (select (n * 50)::bigint x from generate_series(0, 200000) n) q where public.hr_char_level(x) >= $1', [lv]);
    await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [uid, xp]);
    const got = await one(db, 'select public.hr_level_of($1, 0)', [uid]);
    if (got !== lv) throw new Error('HARNESS: Level ' + got + ', not ' + lv);
  };
  w.enter = (uid) => as(db, uid, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [ground, '[]', key()]);
  w.job = (uid) => as(db, uid, 'select public.hr_trade_job_start(0, $1, 1, 0, $2::uuid)', ['no_such_recipe', key()]);
  w.order = (uid) => as(db, uid, 'select public.hr_trade_order_start(0, $1, 1, 0, $2::uuid)', ['no_such_recipe', key()]);
  /* the pointer's trigger: what the engine's town verb and training pass through */
  w.point = async (uid) => {
    await db.query('savepoint sd');
    try { await db.query("update public.player_state set active_kind = 'artisan', active_id = 'steam-demo-probe' where user_id = $1 and slot = 0", [uid]); return 'ok'; } catch (e) { return e.message; }
    finally { await db.query('rollback to savepoint sd'); }
  };
  w.seat = (uid) => one(db, 'select public.hr_play_refusal($1, 0, null, $2)', [uid, key()]);
  w.open = (uid) => one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null', [uid]);
  /* every way to write a trade, straight at the tables each Market verb writes: the verbs' own doors come first and are their tests' */
  w.trades = async (uid) => {
    const out = {};
    for (const [t, who] of [['market_listings', 'user_id'], ['market_sales', 'buyer_user_id'], ['market_piece_listings', 'user_id'], ['market_piece_sales', 'buyer_user_id'], ['market_wanted', 'user_id']]) {
      await db.query('savepoint sd');
      try { await db.query(`insert into public.${t} (${who}) values ($1)`, [uid]); out[t] = 'ok'; } catch (e) { out[t] = e.message === 'demo_no_trade' && e.code === 'HR000' ? 'demo_no_trade' : 'past it'; }
      finally { await db.query('rollback to savepoint sd'); }
    }
    return out;
  };
  return w;
}

/* Every start this hero can make, and what each answers. */
const starts = async (w, uid) => ({ enter: said(await w.enter(uid)), job: said(await w.job(uid)), order: said(await w.order(uid)), point: await w.point(uid), seat: said(await w.seat(uid)) });

const ARMS = {
  async 'SD-RULE'(db, w, no) {
    const end = await one(db, 'select level_end from public.hr_demo_rule');
    if (end !== DEMO_LEVEL_END) no('the server ends at Level ' + end + ', Tyler said ' + DEMO_LEVEL_END);
    if (!String(REFUSAL_WORDS.demo_over).includes('Level ' + end + '.')) no('the words name another Level: ' + REFUSAL_WORDS.demo_over);
    for (const c of ['demo_over', 'demo_closed']) if (playCapOf({ ok: false, error: c }) !== c || playCapOf({ ok: false, error: 'not_ready', seats: [{ name: 'A', error: c }] }) !== c) no(c + ' opens no popup');
    for (const c of ['demo_over', 'demo_closed', 'demo_no_trade']) if (!REFUSAL_WORDS[c]) no(c + ' has no words');
    if (await one(db, "select ready from public.hr_gm_switch_list where key = 'steam_demo'") === undefined) no('the Game Master has no switch for it');
  },
  async 'SD-START'(db, w, no) {
    await w.level(D, DEMO_LEVEL_END - 1);
    const under = await starts(w, D);
    if (Object.values(under).some((v) => String(v).startsWith('demo_'))) no('one Level under the end: ' + js(under));
    if (under.enter !== 'ok') no('a demo hero under the end could not hunt: ' + under.enter);
    await w.level(D, DEMO_LEVEL_END);
    if (await w.open(D) !== 1) no('reaching the end closed the hunt under way');
    await db.query("update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = $1", [D]);
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [D]);
    await db.query("select set_config('hr.play_stopped', '', true)");   // the pointer's trigger takes a start after a stop in one transaction for the same play
    const at = await starts(w, D);
    for (const [k, v] of Object.entries(at)) if (v !== 'demo_over') no('at the end, ' + k + ' answered ' + v);
    const r = await w.enter(D);
    if (r.level_end !== DEMO_LEVEL_END) no('the refusal names Level ' + r.level_end);
    if (await w.open(D)) no('a refused start opened a hunt');
    await w.level(E, DEMO_LEVEL_END + 5);
    if (said(await w.enter(E)) !== 'ok') no('an account made by email was stopped at Level ' + (DEMO_LEVEL_END + 5));
  },
  async 'SD-TRADE'(db, w, no) {
    for (const [t, v] of Object.entries(await w.trades(D))) if (v !== 'demo_no_trade') no('a demo account wrote ' + t);
    for (const [t, v] of Object.entries(await w.trades(E))) if (v === 'demo_no_trade') no('an account made by email is refused ' + t);
    /* and through a verb, whole: the refusal is an answer, and nothing moved */
    await w.level(D, DEMO_LEVEL_END - 1);
    await db.query('update public.hr_market_config set enabled = true, min_level = 1, min_skill_level = 1');
    await db.query('select public.hr_purse_move($1, 100000, 0)', [D]);
    const it = (await db.query('select item_id, floor_each from public.hr_market_items where listable order by item_id limit 1')).rows[0];
    const before = await one(db, 'select public.hr_purse_of($1)::text', [D]);
    await db.exec('set role hr_engine');
    let r;
    try { r = await one(db, 'select public.hr_market_want_place($1, 0, $2::uuid, $3, 1, $4)', [D, key(), it.item_id, it.floor_each]); } finally { await db.exec('reset role'); }
    if (said(r) !== 'demo_no_trade') no('an order answered ' + js(r));
    if (await one(db, 'select public.hr_purse_of($1)::text', [D]) !== before) no('a refused order moved gold');
    if (await one(db, 'select count(*)::int from public.market_wanted where user_id = $1', [D])) no('a refused order rests');
  },
  async 'SD-CLOSED'(db, w, no) {
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    const at = await starts(w, D);
    for (const [k, v] of Object.entries(at)) if (v !== 'demo_closed') no('closed, ' + k + ' answered ' + v);
    const l = await as(db, D, 'select public.hr_load(0)');
    if (!l || l.ok !== true) no('a demo hero could not be looked at after the close: ' + js(l));
    if (said(await w.enter(E)) !== 'ok') no('the close stopped an account made by email');
  },
  async 'SD-BOUGHT'(db, w, no) {
    await w.level(D, DEMO_LEVEL_END);
    await db.query("update public.hr_flags set enabled = false where key = 'steam_demo'");
    await db.query('update public.steam_links set game_at = now() where user_id = $1', [D]);
    const at = await starts(w, D);
    if (at.enter !== 'ok' || Object.values(at).some((v) => String(v).startsWith('demo_'))) no('after buying the game: ' + js(at));
    if (Object.values(await w.trades(D)).includes('demo_no_trade')) no('after buying the game trade is refused');
  },
};

const inBody = (sig, from, to) => async (db) => {
  const def = (await db.query('select pg_get_functiondef($1::regprocedure) d', ['public.' + sig])).rows[0].d.replace(/\r\n/g, '\n');
  if (def.split(from).length !== 2) throw new Error('HARNESS: ' + sig + ' does not hold exactly one ' + JSON.stringify(from));
  await db.exec(def.replace(from, () => to));
};
const PLAY = 'hr_play_refusal(uuid,integer,bytea,uuid)', JOB = 'hr_trade_job_start(integer,text,integer,bigint,uuid)', ORDER = 'hr_trade_order_start(integer,text,bigint,bigint,uuid)';
const WHY = 'hr_demo_refusal(uuid,integer)', WHO = 'hr_demo_account(uuid)', TRADE = 'hr_demo_no_trade()';
const MUTANTS = [
  ['SD-RULE', 'the server ends at another Level', (db) => db.query('update public.hr_demo_rule set level_end = level_end + 1')],
  ['SD-START', 'hunts forget the demo', inBody(PLAY, 'if public.hr_demo_refusal(p_uid, p_slot) is not null then', 'if false then')],
  ['SD-START', 'a job forgets the demo', inBody(JOB, 'if public.hr_demo_refusal(auth.uid(), p_slot) is not null', 'if false')],
  ['SD-START', 'an order forgets the demo', inBody(ORDER, 'if public.hr_demo_refusal(auth.uid(), p_slot) is not null', 'if false')],
  ['SD-START', 'the end comes a Level late', inBody(WHY, '>= v_end', '> v_end')],
  ['SD-START', 'everybody is a demo account', inBody(WHO, 'l.made_by_demo and ', '')],
  ['SD-TRADE', 'trade is open', inBody(TRADE, 'if public.hr_demo_account(', 'if false and public.hr_demo_account(')],
  ['SD-TRADE', 'one table is forgotten', (db) => db.exec('drop trigger hr_demo_no_trade on public.market_piece_sales')],
  ['SD-CLOSED', 'the switch is not read', inBody(WHY, "if not public.hr_flag_on('steam_demo') then", 'if false then')],
  ['SD-BOUGHT', 'buying the game changes nothing', inBody(WHO, ' and l.game_at is null', '')],
];

async function run(db, names, plant) {
  const reds = [];
  for (const name of names) {
    await db.query('begin');
    try {
      const w = await world(db);
      if (plant) await plant(db);
      await ARMS[name](db, w, (m) => reds.push(name + ' ' + m));
    } finally { await db.query('rollback'); }
  }
  return reds;
}

async function main() {
  const { db } = await bootReplay();
  const names = Object.keys(ARMS);
  const clean = await run(db, names);
  for (const r of clean) console.error('FAIL ' + r);
  if (!process.argv.includes('--mutate')) {
    if (!clean.length) console.log('ok   steam-demo: ' + names.length + ' arms green');
    return clean.length ? 1 : 0;
  }
  if (clean.length) { console.error('HARNESS the clean run is red'); return 2; }
  let missed = 0;
  for (const [arm, what, plant] of MUTANTS) {
    const reds = await run(db, [arm], plant);
    console.log((reds.length ? 'caught ' : 'MISSED ') + arm + ' ' + what + (reds.length ? '  -> ' + reds[0].slice(0, 140) : ''));
    if (!reds.length) missed++;
  }
  console.log('steam-demo: ' + (MUTANTS.length - missed) + '/' + MUTANTS.length + ' mutants caught');
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code;
  try { code = await main(); } catch (e) { console.error('HARNESS ' + ((e && e.stack) || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
