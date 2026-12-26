#!/usr/bin/env node
// tests/chat-level.mjs — PUBLIC CHAT AND WHISPERS TO STRANGERS OPEN AT LEVEL 5, ON THE REPLAYED CHAIN (3010-chat-from-level-5.sql).
//
//   node tests/chat-level.mjs            the arms
//   node tests/chat-level.mjs --mutate   the proof: each planted defect turns its arm red
//
// mutant-anchors: supabase/migrations/3010-chat-from-level-5.sql
//
// Every press is the request role with the JWT's subject, as PostgREST runs it; each arm is rolled back.
//   CV-SHUT    a Level 1 account: Global, Trade and a whisper to a stranger are refused with the two Levels, and nothing is written or pushed
//   CV-KNOWN   the same account whispers to a friend, a clan member, a party member and one who wrote first; a friend request still waiting is a stranger
//   CV-HIDDEN  a friend's hero that hides answers as a stranger's does, by name, until that hero itself writes
//   CV-ROOMS   party and clan chat are open at Level 1
//   CV-OPEN    one hero at Level 5 opens all three for every hero of the account; one XP short does not
//   CV-LAST    a block says `unavailable` and a closed door says `whispers_closed` before the Level is named
// Exit: 0 green · 1 red · 2 harness.
//
// ci-step: db-replay-17 | Chat Level - Global, Trade and whispers to strangers open at Level 5 (3010)
// ci-run: node tests/chat-level.mjs
// ci-run: node tools/mutant-gate.mjs node tests/chat-level.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';

const CHAT_OPEN_LEVEL = 5;   // the rule: where the other three heroes join
const A = '000000c0-0000-4000-a000-0000301a0001', B = '000000c0-0000-4000-a000-0000301a0002';
const js = (v) => JSON.stringify(v === undefined ? null : v);
const one = async (db, sql, args) => { const r = (await db.query(sql, args)).rows[0]; return r ? Object.values(r)[0] : null; };

async function as(db, uid, sql, args) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query('savepoint cv');
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
  try {
    await db.query('set local role authenticated');
    const v = await one(db, sql, args);
    await db.query('reset role');
    await db.query('release savepoint cv');
    return v;
  } catch (e) { await db.query('rollback to savepoint cv'); return { raised: String(e.message).slice(0, 160) }; }
  finally { await db.query(`select set_config('request.jwt.claim.sub', '', true)`); }
}
const say = (db, uid, kind, slot = 0) => as(db, uid, 'select public.hr_chat_send($1, $2, $3)', [slot, kind, 'zq ' + crypto.randomUUID().slice(0, 8)]);
const whisper = (db, from, to, slot = 0) => as(db, from, 'select public.hr_whisper_send($1, $2, $3)', [slot, to, 'zq ' + crypto.randomUUID().slice(0, 8)]);
const read = (v) => (v && v.ok === true ? 'through' : (v && (v.error || v.raised)) || js(v));
const xpOf = (db, lv) => one(db, 'select min(x)::int from generate_series(0, 200000) x where public.hr_char_level(x) >= $1', [lv]);
const setXp = (db, uid, slot, xp) => db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [uid, slot, xp]);
const lines = async (db) => Number(await one(db, 'select (select count(*) from public.chat_messages where from_id = $1) + (select count(*) from public.chat_whispers where from_id = $1)', [A]));

async function world(db) {
  for (const [u, name] of [[A, 'Probe Fresh'], [B, 'Probe Stranger']]) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
    await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [u, name]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'chat-level') on conflict (user_id) do nothing`, [u]);
    await db.query('insert into public.player_state (user_id, slot, level_xp) values ($1, 0, 0), ($1, 1, 0)', [u]);
  }
}
const clan = async (db, who) => {
  const id = await one(db, `insert into public.clans (name, created_by, tag, join_policy) values ('Probe Chatters', $1, 'PCV', 'invite') returning id`, [A]);
  for (const u of who) await db.query(`insert into public.clan_members (clan_id, user_id, role) values ($1, $2, 'member')`, [id, u]);
};
const party = async (db, who) => {
  const id = await one(db, 'insert into public.hunt_parties (leader_user, leader_slot, max_size) values ($1, 0, 4) returning id', [A]);
  for (const [seat, u] of who.entries()) await db.query('insert into public.hunt_party_members (party_id, user_id, slot, seat) values ($1, $2, 0, $3)', [id, u, seat]);
};

const ARMS = {
  'CV-SHUT': async (db) => {
    const bad = [];
    for (const [what, v, code] of [['Global', await say(db, A, 'global'), 'chat_level'], ['Trade', await say(db, A, 'trade'), 'chat_level'], ['a stranger', await whisper(db, A, B), 'whisper_level']]) {
      if (!v || v.error !== code || v.need !== CHAT_OPEN_LEVEL || v.level !== 1) bad.push(what + ' answered ' + js(v));
    }
    if (await lines(db)) bad.push('a refused line was written');
    return bad;
  },
  'CV-KNOWN': async (db) => {
    const bad = [];
    const tries = {
      'a waiting friend request': [() => db.query('insert into public.friend_requests (from_id, to_id) values ($1, $2)', [A, B]), 'whisper_level'],
      'a friend': [() => db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [A, B]), 'through'],
      'a clan member': [() => clan(db, [A, B]), 'through'],
      'a party member': [() => party(db, [A, B]), 'through'],
      'one who wrote first': [() => db.query(`insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body) values ($2, 0, 'P', $1, 'P', 'zq first')`, [A, B]), 'through'],
    };
    for (const [what, [make, want]] of Object.entries(tries)) {
      await db.query('savepoint known');
      await make();
      const got = read(await whisper(db, A, B));
      if (got !== want) bad.push(what + ' read ' + got);
      await db.query('rollback to savepoint known');
    }
    return bad;
  },
  'CV-HIDDEN': async (db) => {
    const bad = [], ask = async () => read(await whisper(db, A, 'Zq Quietone'));
    const wrote = (slot) => db.query(`insert into public.chat_whispers (from_id, from_slot, from_name, to_id, to_name, body) values ($2, $3, 'P', $1, 'P', 'zq first')`, [A, B, slot]);
    await db.query(`insert into public.character_names (user_id, slot, name, canonical) values ($1, 1, 'Zq Quietone', public.hr_canon_display_name('Zq Quietone'))`, [B]);
    await db.query('update public.player_state set presence_quiet = true where user_id = $1', [B]);
    await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [A, B]);
    const friend = await ask(); if (friend !== 'whisper_level') bad.push("a friend's hidden hero read " + friend);
    await wrote(0);
    const other = await ask(); if (other !== 'whisper_level') bad.push("after the player's shown hero wrote, the hidden one read " + other);
    await wrote(1);
    const itself = await ask(); if (itself !== 'through') bad.push('the hidden hero that wrote read ' + itself);
    return bad;
  },
  'CV-ROOMS': async (db) => {
    await clan(db, [A]); await party(db, [A]);
    const bad = [];
    for (const kind of ['party', 'clan']) { const got = read(await say(db, A, kind)); if (got !== 'through') bad.push(kind + ' chat at Level 1 read ' + got); }
    return bad;
  },
  'CV-OPEN': async (db) => {
    const bad = [], xp = await xpOf(db, CHAT_OPEN_LEVEL), all = async () => [read(await say(db, A, 'global')), read(await say(db, A, 'trade')), read(await whisper(db, A, B))].join();
    await setXp(db, A, 1, xp - 1);
    const short = await all();
    if (short !== 'chat_level,chat_level,whisper_level') bad.push('one XP short read ' + short);
    await setXp(db, A, 1, xp);
    const open = await all();
    if (open !== 'through,through,through') bad.push('hero 1 at the Level, hero 0 speaking, read ' + open);
    return bad;
  },
  'CV-LAST': async (db) => {
    const bad = [];
    await db.query('savepoint last');
    await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [B, A]);
    const blocked = read(await whisper(db, A, B));
    if (blocked !== 'unavailable') bad.push('a blocked account read ' + blocked);
    await db.query('rollback to savepoint last');
    await db.query(`insert into public.account_contact (user_id, whispers, invites) values ($1, 'nobody', 'everyone')`, [B]);
    const shut = read(await whisper(db, A, B));
    if (shut !== 'whispers_closed') bad.push('a closed door read ' + shut);
    return bad;
  },
};

const CHAT = 'public.hr_chat_send(integer,text,text,uuid)', WHISPER = 'public.hr_whisper_send(integer,text,text,uuid)', KNOWN = 'public.hr_whisper_known(uuid,uuid,integer,boolean)';
const MUTANTS = [
  { arm: 'CV-SHUT', name: 'the public rooms ask no Level', fn: CHAT, find: 'if public.hr_chat_level(v_uid) < public.hr_chat_open_level() then', repl: 'if false then', want: /^Global/ },
  { arm: 'CV-SHUT', name: 'Trade is left open', fn: CHAT, find: 'if public.hr_chat_level(v_uid) < public.hr_chat_open_level() then', repl: "if p_kind = 'global' and public.hr_chat_level(v_uid) < public.hr_chat_open_level() then", want: /^Trade/ },
  { arm: 'CV-SHUT', name: 'everyone is known', fn: WHISPER, find: 'not public.hr_whisper_known(v_uid, v_to, v_to_slot, coalesce(v_named, false))', repl: 'false', want: /^a stranger/ },
  { arm: 'CV-KNOWN', name: 'a clan member is a stranger', fn: KNOWN, find: 'b.clan_id = a.clan_id', repl: 'false', want: /^a clan member/ },
  { arm: 'CV-KNOWN', name: 'a party member is a stranger', fn: KNOWN, find: 'b.party_id = a.party_id', repl: 'false', want: /^a party member/ },
  { arm: 'CV-KNOWN', name: 'an answer waits for the Level', fn: KNOWN, find: 'w.from_id = p_to and w.to_id = p_from) end', repl: 'w.from_id = p_from and w.to_id = p_to) end', want: /^one who wrote first/ },
  { arm: 'CV-KNOWN', name: 'nobody is known', fn: WHISPER, find: 'and not public.hr_whisper_known(v_uid, v_to, v_to_slot, coalesce(v_named, false))', repl: '', want: /^a friend/ },
  { arm: 'CV-HIDDEN', name: 'a hidden hero is known by its player', fn: KNOWN, find: 'case when p_named then', repl: 'case when p_named and false then', want: /^a friend's hidden hero/ },
  { arm: 'CV-HIDDEN', name: 'any hero of the player opens the hidden one', fn: KNOWN, find: ' and w.from_slot = p_slot', repl: '', want: /^after the player's shown hero wrote/ },
  { arm: 'CV-ROOMS', name: 'every channel waits for the Level', fn: CHAT, find: "  if p_kind in ('global', 'trade') then", repl: "  if public.hr_chat_level(v_uid) < public.hr_chat_open_level() then return jsonb_build_object('ok', false, 'error', 'chat_level'); end if;\n  if p_kind in ('global', 'trade') then", want: /^party chat/ },
  { arm: 'CV-OPEN', name: 'the speaking hero is read, not the account', fn: CHAT, find: 'if public.hr_chat_level(v_uid) <', repl: 'if public.hr_level_of(v_uid, p_slot) <', want: /^hero 1 at the Level/ },
  { arm: 'CV-LAST', name: 'the Level is named across a block', fn: WHISPER, find: '  if public.hr_social_blocked(v_uid, v_to) or', repl: "  if public.hr_chat_level(v_uid) < 5 then return jsonb_build_object('ok', false, 'error', 'whisper_level'); end if;\n  if public.hr_social_blocked(v_uid, v_to) or", want: /^a blocked account/ },
  { arm: 'CV-OPEN', name: 'the Level moves', fn: 'public.hr_chat_open_level()', find: 'select 5', repl: 'select 6', want: /^hero 1 at the Level/ },
];

async function runArm(db, name, plant) {
  await db.query('begin');
  try { await world(db); if (plant) await plant(); return await ARMS[name](db); }
  catch (e) { return ['harness: ' + String(e.message).slice(0, 300)]; }
  finally { await db.query('rollback'); await db.query('reset role'); }
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  let red = 0, harness = false;
  const mutate = process.argv.includes('--mutate');
  for (const m of mutate ? MUTANTS : Object.keys(ARMS).map((arm) => ({ arm }))) {
    const got = await runArm(db, m.arm, mutate ? async () => {
      const def = (await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
      if (def.split(m.find).length !== 2) throw new Error(m.fn + ' does not hold once: ' + m.find);
      await db.exec(def.replace(m.find, () => m.repl));
    } : null);
    if (got.some((p) => /^harness/.test(p))) harness = true;
    const hit = mutate && got.find((p) => m.want.test(p));
    const ok = mutate ? !!hit : !got.length;
    if (!ok) red++;
    console.log('  ' + (ok ? '✓ ' : '✗ ') + m.arm + (mutate ? ' ' + m.name : '') + (got.length ? ': ' + (hit || got.join('; ')) : mutate ? ': ESCAPED' : ''));
  }
  console.log('chat-level' + (mutate ? ' --mutate' : '') + ': ' + (red ? red + ' red' : 'green'));
  await closeReplays();
  process.exitCode = harness ? 2 : red ? 1 : 0;
}
if (isMain(import.meta.url)) await main();
