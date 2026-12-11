#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/play-cap.mjs — AT MOST FOUR HEROES PLAY AT ONCE PER ACCOUNT, NEVER PER
// NETWORK, AND THE SERVER COUNTS IT (Tyler 2026-10-17: "Up to 4 characters can
// play AT ONCE, free"; Tyler 2026-12-07: "the play cap is per ACCOUNT, never per
// network").
//
//   node tests/play-cap.mjs            the guard (every arm)
//   node tests/play-cap.mjs --mutate   every planted defect must turn an arm red
//
// mutant-anchors: supabase/migrations/2027-01-19-play-cap.sql, supabase/migrations/2027-01-20-tutorial-facts.sql, supabase/migrations/1183-play-cap-account.sql
// mutant-writes-tree: no — each mutant is planted on the chain end inside a rolled-back transaction
//
// Ships with supabase/migrations/2027-01-19-play-cap.sql and 1183-play-cap-account.sql (the network cap removed). On the real chain
// (PGlite), as a player and as the engine
// call each door (`authenticated` with the request's cf-connecting-ip header; `hr_engine` with neither JWT nor header):
//   PC-EMPTY   AN ACCOUNT WITH NO HERO (2027-01-20-tutorial-facts.sql): hr_load(0) answers no_character WITH the one
//              owned slot (one to start since 2027-03-25-hero-slots-one.sql) and the cap; the real roster reads one empty slot and plays the cap at once
//   (Four heroes an account since 2027-03-22-four-slots.sql: the account-cap arms own every slot sold and lower the cap to
//   one under it in their rolled-back fixture, so the last owned hero is the one too many.)
//   PC-CLOSED  THE BROWSER CLOSED (no client at all): half the cap hunts (hr_hunt_enter), the rest stokes the Great Hearth through the REAL
//              edge verb (supabase/functions/hr-accrue/set-activity.js runSetActivity); the hero past the cap is refused
//              too_many_playing by the hunt door and by the town door (409), and nothing of it moved
//   PC-VIEWED  THE HUNT VIEWED: a real CharacterSession for the hero past the cap, viewed, presses Enter: refused, its hunt
//              section stays empty and the screen's words say why (src/shell/intent-words.js); one hunter leaves, the
//              same press goes in and the section shows the hunt
//   PC-AGAIN   NEVER COUNTED TWICE (the cap lowered under what plays, so a recount would refuse): a hero at town work goes
//              hunting (the activity yields), a hunt changes ground (hr_hunt_swap), the settle ends a hunt and resumes the
//              last activity in one transaction; a hero that never played is still refused
//   PC-NET     THE NETWORK IS NOT CAPPED (the live bug, 2026-12-07: a new account's only hero was refused its first hunt
//              because other accounts behind its address played four): two accounts behind one address each play the
//              cap, three by the hunt door and the last by the engine's town door (its stored network); every start
//              locks its account and never the address; the network is still RECORDED for the market's same-network
//              flag (each hero's start, the engine's included, as a 32-byte salted hash; an IPv6 /64 is one network;
//              no player reads it)
//   PC-PARTY   THE PARTY VIEW SAYS WHAT START DOES: the cap's worth of own heroes seated, the last owned one at town work: the
//              view's `ready` of the last seat is too_many_playing (the seats before it walk in first), Start refuses that
//              seat by name and enters nobody; the worker stops and Start enters them all
//   PC-WORDS   the refusal words name SESSION_CONFIG.maxConcurrentCharacters (four, a fifth) and the account; no play-cap
//              words blame the connection (the code too_many_playing_here is gone with the network cap)
// Exit: 0 green · 1 a red arm or a missed mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend. Two racing starts are serialised by the play locks every start takes
// before it counts; the migration's §7 proves a start HOLDS them (pg_locks) and that the second of two starts for one
// slot is refused; the lock order is read from the installed bodies (PC-CLOSED's last check).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-15, step "Play cap — four heroes at once per account and per network, every start door"):
//  THE PLAY CAP (2027-01-19-play-cap.sql, Tyler 2026-10-17: up to four heroes
//  play at once; per account only since 1183-play-cap-account.sql, Tyler
//  2026-12-07), on the real chain: the browser closed (the hunt door + the REAL
//  edge set_activity refuse a fifth) and the hunt viewed (a CharacterSession's
//  Enter is refused, its words say why), a yield / ground change / settle resume
//  never counted twice, two accounts behind one address each playing four, and
//  the party view's `ready` equal to what Start does. --mutate plants sixteen
//  defects on the chain end, each red on its arm.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { plantFuelRuns, plantEdgeDir } from './_fuel-runs.mjs';

const MUTATE = process.argv.includes('--mutate');
const mod = (f) => import(pathToFileURL(join(ROOT, f)).href);
const { CharacterSession } = await mod('src/session/character-session.js');
const { refusalText } = await mod('src/shell/intent-words.js');
const { REFUSAL_WORDS } = await mod('src/data/refusal-words.js');
const { SESSION_CONFIG } = await mod('src/session/config.js');
const { AccountSession } = await mod('src/session/account-session.js');
/* THE TOWN DOOR'S RUN IS A FIXTURE (lane/cloud-retire-flame-skill): the Great Hearth's fuel runs left the game with the old Inner Flame
   skill, and the artisan channel is inert machinery until its own retirement, so the cap's town half is driven with the fixture rows,
   planted in the replay and in this edge instance's index (tests/_fuel-runs.mjs). */
await plantEdgeDir(join(ROOT, 'supabase', 'functions', 'hr-accrue'));
const SA = await mod('supabase/functions/hr-accrue/set-activity.js');

const idem = () => crypto.randomUUID();
const U = (n) => `000000c0-0000-4000-8000-0000000ca${String(n).padStart(3, '0')}`;
const IP_X = '198.51.100.23';
const IP_Y = '203.0.113.77';

/* As PostgREST calls it: the JWT subject and the request headers set, `set role authenticated`. */
async function as(db, uid, ip, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.headers', $3, true)",
    [uid, JSON.stringify({ sub: uid, role: 'authenticated' }), ip ? JSON.stringify({ 'cf-connecting-ip': ip }) : '']);
  await db.query('savepoint as_call');
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; await db.query('release savepoint as_call'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint as_call'); throw e; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.headers', '', true)"); }
}
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };
/* As hr-accrue runs a statement: `set role hr_engine`, no JWT, no request headers. */
const engineExec = (db) => async (text, params) => {
  await db.exec('set role hr_engine');
  try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); }
};
const enter = (db, uid, slot, hunt, ip = IP_X) => as(db, uid, ip, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [slot, hunt, '[]', idem()]);
const town = (db, uid, slot, run) => SA.runSetActivity({ exec: engineExec(db), user: uid, slot, intentId: idem(), activity: { kind: 'artisan', id: run, count: 100000 } });
const playing = (db, uid, slot) => one(db, 'select public.hr_playing($1, $2)', [uid, slot]);
const err = (r) => (r && r.ok === true ? 'ok' : r && r.error);

/* Accounts with N named heroes each, admitted, slots 2-4 owned as bought ones are; hunts on; the lowest ground. */
/* FOUR HEROES AN ACCOUNT (Tyler 2026-11-07, 2027-03-22-four-slots.sql): an account holds as many heroes as can play at once, so its
   own "one too many" exists only under a LOWER cap. The arms that prove the account cap own every slot the server sells (the
   catalogue's top, max(slot_id) + 1) and lower hr_hunt_limits.max_concurrent in their rolled-back fixture to one under it: the
   last owned hero is the one too many. PC-EMPTY still proves the real cap is SESSION_CONFIG.maxConcurrentCharacters. */
const slotsTop = async (db) => Number(await one(db, 'select max(slot_id) + 1 from public.hr_hero_slots'));
const capAt = (db, n) => db.query("update public.hr_hunt_limits set value = $1 where key = 'max_concurrent'", [n]);

async function world(db, accounts) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await plantFuelRuns(db);
  const hunt = await one(db, `select g.hunt_id from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
                              order by coalesce(h.band_min, 0), g.hunt_id limit 1`);
  const other = await one(db, 'select hunt_id from public.hr_hunt_grounds where hunt_id <> $1 order by hunt_id limit 1', [hunt]);
  /* the town door's run: a fixture fuel run that asks Level 1 (planted above; no game row is left to run the channel) */
  const run = await one(db, "select activity_id from public.hr_activities where kind = 'artisan' and activity_id like 'fuel\\_%' and coalesce(req_lv, 1) <= 1 order by activity_id limit 1");
  if (!hunt || !other || !run) throw Object.assign(new Error('HARNESS: no ground, no second ground or no level-1 town run'), { harness: true });
  for (const [i, [uid, n]] of accounts.entries()) {
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'play-cap') on conflict (user_id) do nothing", [uid]);
    for (let slot = 0; slot < n; slot++) {
      const c = await as(db, uid, null, 'select public.hr_create_character($1)', [slot]);
      if (!c || c.ok !== true) throw Object.assign(new Error('HARNESS: hr_create_character refused: ' + JSON.stringify(c)), { harness: true });
      if (slot === 0) await db.query(`insert into public.player_progress (user_id, slot, kind, key, period_key, value)
                                      select $1, 0, 'flag', 'character_slot:' || h.slot_id, '', 1 from public.hr_hero_slots h where h.slot_id >= 1`, [uid]);   // one slot to start (2027-03-25-hero-slots-one.sql): every slot past 0 bought
      const nm = await as(db, uid, null, 'select public.hr_character_name_set($1, $2, $3::uuid)', [slot, 'Capa ' + 'ABCDEFGH'[i] + 'abcde'[slot] + 'lt', idem()]);
      if (!nm || nm.ok !== true) throw Object.assign(new Error('HARNESS: naming refused: ' + JSON.stringify(nm)), { harness: true });
    }
    await db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id) do update set seen_at = now()', [uid]);
  }
  await db.query('delete from public.hr_rate_counters');
  return { hunt, other, run };
}

const ARMS = {
  /* THE EMPTY ACCOUNT'S FACTS (2027-01-20-tutorial-facts.sql; tutorial board row 8): an account with no hero reads, from
     the server through the REAL roster (src/session/account-session.js), its two starter slots and the cap it plays
     under, not one slot and "One can play at a time". */
  'PC-EMPTY': async (db) => {
    const p = []; const E = U(9);
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [E]);
    await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'play-cap empty') on conflict (user_id) do nothing", [E]);
    const cap = Number(await one(db, "select public.hr_hunt_limit('max_concurrent')"));
    const owned = await one(db, 'select public.hr_hero_slots_of($1)', [E]);
    const ans = await as(db, E, IP_X, 'select public.hr_load(0)', []);
    if (!ans || ans.error !== 'no_character') p.push('an empty account loaded as ' + JSON.stringify(ans).slice(0, 160));
    if (JSON.stringify(ans && ans.hero_slots) !== JSON.stringify(owned) || JSON.stringify(owned) !== '[0,1,2,3]') p.push(`the empty answer names slots ${JSON.stringify(ans && ans.hero_slots)}, the server owns ${JSON.stringify(owned)} (all four from the start, Tyler 2026-11-21)`);
    if (!ans || !ans.account || ans.account.max_concurrent !== cap || cap !== SESSION_CONFIG.maxConcurrentCharacters) p.push(`the empty answer names the limit ${JSON.stringify(ans && ans.account)}, the cap is ${cap}`);
    const server = { rpc: async (name, args) => ({ ok: true, status: 200, closed: false,
      body: name === 'hr_load' ? await as(db, E, IP_X, 'select public.hr_load($1)', [args.p_slot])
        /* the roster is ONE read, the replay's own hr_boot (1183-boot-one-read.sql) */
        : name === 'hr_boot' ? await as(db, E, IP_X, 'select public.hr_boot($1::int[], $2, $3)', [args.p_slots, args.p_view, args.p_roster])
        : { ok: false, error: 'not_in_this_test' } }) };
    const acc = new AccountSession({ auth: { userId: () => E, token: () => 'jwt' }, server, tab: null, timers: {} });
    const rows = await acc.roster();
    if (JSON.stringify(rows.map((r) => [r.slot, r.exists, r.unnamed])) !== '[[0,false,false],[1,false,false],[2,false,false],[3,false,false]]') p.push('the roster of an empty account read ' + JSON.stringify(rows));
    if (acc.limit() !== cap) p.push(`the roster of an empty account plays ${acc.limit()} at once, the server says ${cap}`);
    return p;
  },
  'PC-CLOSED': async (db) => {
    const p = []; const A = U(1);
    const top = await slotsTop(db), cap = top - 1, extra = top - 1;
    const { hunt, run } = await world(db, [[A, top]]);
    await capAt(db, cap);
    const half = Math.ceil(cap / 2);
    for (let s = 0; s < half; s++) if (err(await enter(db, A, s, hunt)) !== 'ok') p.push(`hero ${s} could not go hunting`);
    for (let s = half; s < cap; s++) { const r = await town(db, A, s, run); if (r.status !== 200) p.push(`hero ${s} could not start town work: ${JSON.stringify(r.body).slice(0, 160)}`); }
    const r5 = await enter(db, A, extra, hunt);
    if (err(r5) !== 'too_many_playing' || r5.max !== cap || r5.playing !== cap) p.push(`the hunt start past the cap was not refused too_many_playing {max ${cap}, playing ${cap}}: ` + JSON.stringify(r5).slice(0, 160));
    const g5 = await town(db, A, extra, run);
    if (g5.status !== 409 || g5.body.error !== 'too_many_playing') p.push('the engine town door let a hero past the cap start town work: ' + JSON.stringify(g5.body).slice(0, 160));
    if (await playing(db, A, extra)) p.push('the refused hero is playing');
    if (await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and slot = $2', [A, extra])) p.push('the refused start opened a hunt session');
    /* THE LOCK ORDER, read from the installed bodies: the play locks come after the character's and before the count. */
    const ef = String(await one(db, "select prosrc from pg_proc where oid = 'public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure"));
    const at = (s) => ef.indexOf(s);
    if (!(at('public.hr_hunt_lock(v_uid, p_slot)') > 0 && at('public.hr_hunt_lock(v_uid, p_slot)') < at('public.hr_play_lock_for(v_uid)')
          && at('public.hr_play_lock_for(v_uid)') < at('public.hr_hunt_enter_check(v_uid') && at('public.hr_hunt_enter_check(v_uid') < at('public.hr_play_refusal(v_uid'))) {
      p.push('hr_hunt_enter_for no longer takes the play locks after the character lock and before the count');
    }
    /* ...and a party's Start: every seat's character (its first loop), then the seats' accounts (hr_play_lock_seats), then the
       first write (a planned hero seated, hr_company_seat_pending) and the first enter (hr_hunt_enter_for). Read off the CODE, comments cut:
       a comment is no lock, and its words change (1127-party-start-leaves-away.sql renamed "EVERY MEMBER OR NONE", the anchor this read
       until 2026-12-04, with the order untouched). */
    const ps = String(await one(db, "select prosrc from pg_proc where oid = 'public.hr_hunt_party_start(integer,text,uuid)'::regprocedure")).replace(/--[^\n]*/g, '');
    const seatLock = ps.indexOf('public.hr_hunt_lock(v_m.user_id, v_m.slot)'), playLock = ps.indexOf('public.hr_play_lock_seats(v_pid)');
    const firstEnter = ps.indexOf('public.hr_hunt_enter_for('), firstSeat = ps.indexOf('public.hr_company_seat_pending(');
    if (!(seatLock > 0 && playLock > seatLock && firstEnter > playLock && (firstSeat < 0 || firstSeat > playLock))) {
      p.push(`hr_hunt_party_start no longer pre-locks the seats before it enters the first (the seats' characters at ${seatLock}, the play locks at ${playLock}, the first seat written at ${firstSeat}, the first enter at ${firstEnter})`);
    }
    return p;
  },

  'PC-VIEWED': async (db) => {
    const p = []; const A = U(2);
    const top = await slotsTop(db), cap = top - 1, extra = top - 1;
    const { hunt } = await world(db, [[A, top]]);
    await capAt(db, cap);
    for (let s = 0; s < cap; s++) if (err(await enter(db, A, s, hunt)) !== 'ok') p.push(`hero ${s} could not go hunting`);
    const server = {
      rpc: async (name, args) => {
        const keys = Object.keys(args);
        const body = await as(db, A, IP_X, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`,
          keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
        return { ok: true, status: 200, body, closed: false };
      },
      accrue: async () => ({ ok: false, status: 0, error: 'network' }),
    };
    const cs = new CharacterSession({ slot: extra, uid: A, server, viewed: true, setTimer: () => 0, clearTimer: () => {}, now: () => Date.now() });
    try {
      await cs.load();
      if (cs.status !== 'ready') { p.push('HARNESS: the viewed hero did not load: ' + cs.status); return p; }
      const r = await cs.enterHunt(hunt, [], 0);
      if (r.ok !== false || r.error !== 'too_many_playing') p.push('the viewed hero past the cap went in: ' + JSON.stringify(r).slice(0, 160));
      const h = cs.read('hunt');
      if (h && typeof h === 'object' && typeof h.session_id === 'string' && h.ended !== true) p.push('the viewed hero shows a hunt the server refused');
      if (refusalText(r) !== REFUSAL_WORDS.too_many_playing) p.push(`the screen says "${refusalText(r)}", not the play-cap words`);
      /* one hunter leaves (its hunt ends, the bag home): the same press goes in, and the section shows it */
      const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [A]);
      await db.query("select public.hr_hunt_close($1, 'left', now(), true)", [sid]);
      const r2 = await cs.enterHunt(hunt, [], 0);
      if (r2.ok !== true) p.push('with a slot free the viewed hero was refused: ' + JSON.stringify(r2).slice(0, 160));
      const h2 = cs.read('hunt');
      if (!(h2 && typeof h2.session_id === 'string' && h2.ended !== true)) p.push('the viewed hero entered but its hunt section is empty');
    } finally { cs.close?.(); }
    return p;
  },

  'PC-AGAIN': async (db) => {
    const p = []; const A = U(3);
    /* every hero but the last plays (two hunt, the rest work in town; the last worker is `g`), then the cap drops below what plays, so a recount refuses */
    const top = await slotsTop(db), g = top - 2, never = top - 1;
    const { hunt, other, run } = await world(db, [[A, top]]);
    /* the cap one under the account first, so the worker FILLS it: a count that takes the hero itself refuses that start */
    await capAt(db, top - 1);
    for (let s = 0; s < g; s++) if (err(await enter(db, A, s, hunt)) !== 'ok') p.push(`hero ${s} could not go hunting`);
    if ((await town(db, A, g, run)).status !== 200) p.push(`hero ${g} could not start town work`);
    await capAt(db, g);
    /* a hero at town work goes hunting: the town activity yields; not a new player */
    const y = await enter(db, A, g, hunt);
    if (err(y) !== 'ok') p.push('a hero at town work going hunting was counted as a start: ' + JSON.stringify(y).slice(0, 160));
    /* a hunt changes ground: the old session closes, the new one opens, one hero throughout */
    const sid = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [A]);
    await db.query('update public.hunt_sessions set change_to = $2, change_at = now() where id = $1', [sid, other]);
    try { if (!(await one(db, 'select public.hr_hunt_swap($1, now())', [sid]))) p.push('the ground change did not swap'); }
    catch (e) { p.push('the ground change was refused: ' + String(e.message).slice(0, 120)); }
    /* the settle ends a hunt and resumes the last activity, in ONE transaction (savepoint = that transaction's work) */
    const s0 = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is null', [A]);
    try {
      await db.query("select public.hr_hunt_close($1, 'stamina', now(), true)", [s0]);
      await db.query("update public.player_state set active_kind = 'artisan', active_id = $2 where user_id = $1 and slot = 0", [A, run]);
    } catch (e) { p.push('the settle\'s resume was refused as a start: ' + String(e.message).slice(0, 120)); }
    /* a hero that never played this transaction is a start, and refused */
    let refused = false;
    try { await db.query('savepoint s'); await db.query("update public.player_state set active_kind = 'artisan', active_id = $2 where user_id = $1 and slot = $3", [A, run, never]); await db.query('release savepoint s'); }
    catch (e) { await db.query('rollback to savepoint s'); refused = /too_many_playing/.test(String(e.message)); }
    if (!refused) p.push('a hero that never played started beside the cap');
    return p;
  },

  'PC-NET': async (db) => {
    const p = []; const [A, B, C] = [U(4), U(5), U(6)];
    const cap = Number(await one(db, "select public.hr_hunt_limit('max_concurrent')"));
    const { hunt, run } = await world(db, [[A, cap], [B, cap], [C, 1]]);
    /* A plays the cap behind one address; then B, a stranger behind the SAME address (a household, a campus, a carrier NAT), plays its
       own: all but the last through the hunt door, the last through the engine's town door, which has no address and uses B's stored
       network. The live bug (2026-12-07): B's first hero was refused too_many_playing_here. */
    for (let s = 0; s < cap; s++) if (err(await enter(db, A, s, hunt)) !== 'ok') p.push(`A's hero ${s} could not go hunting`);
    for (let s = 0; s < cap - 1; s++) {
      const r = await enter(db, B, s, hunt);
      if (err(r) !== 'ok') p.push(`B's hero ${s}, behind A's address, was refused: ` + JSON.stringify(r).slice(0, 160));
    }
    const g = await town(db, B, cap - 1, run);
    if (g.status !== 200) p.push('B\'s last hero, behind A\'s address, was refused by the engine\'s town door: ' + JSON.stringify(g.body).slice(0, 160));
    if (err(await enter(db, C, 0, hunt, IP_Y)) !== 'ok') p.push('a hero behind another address was refused');
    /* every start locked its account, none the address (the arm is one transaction: the starts' locks are still held) */
    const locks = await one(db, `select jsonb_build_object('acct', bool_or(x.k = public.hr_play_lock_key('account', $1::text)),
                                                           'net', bool_or(x.k = public.hr_play_lock_key('net', encode(public.hr_play_net_hash($2), 'hex'))))
                                   from (select (l.classid::bigint << 32) | l.objid::bigint as k from pg_locks l
                                          where l.locktype = 'advisory' and l.pid = pg_backend_pid()) x`, [B, IP_X]);
    if (!locks || locks.acct !== true || locks.net !== false) p.push('the starts do not lock by the account alone: ' + JSON.stringify(locks));
    /* THE NETWORK IS RECORDED, NEVER COUNTED: each hero's start stamps its network, the engine's start of B's last hero too (B's stored
       one), as a 32-byte salted hash, and the market's same-network flag (hr_market_same_network) still sees A and B on one network */
    const row = await one(db, `select jsonb_build_object('x', count(*) filter (where n.net = public.hr_play_net_hash($1)), 'len', min(octet_length(n.net)),
                                                         'raw', bool_or(position(convert_to('198.51', 'utf8') in n.net) > 0),
                                                         'engine', bool_or(n.user_id = $2 and n.slot = $3 and n.net = public.hr_play_net_hash($1)))
                                 from public.hero_play_net n`, [IP_X, B, cap - 1]);
    if (!row || row.x !== 2 * cap || row.len !== 32 || row.raw || row.engine !== true) p.push('the starts do not record their network as a 32-byte hash: ' + JSON.stringify(row));
    if (await one(db, 'select public.hr_market_same_network($1, $2)', [A, B]) !== true) p.push('the market no longer sees two accounts behind one address');
    const v6 = await one(db, "select public.hr_play_net_hash('2001:db8:7:8::1') = public.hr_play_net_hash('2001:db8:7:8:abcd::9') and public.hr_play_net_hash('2001:db8:7:8::1') <> public.hr_play_net_hash('2001:db8:7:9::1')");
    if (v6 !== true) p.push('an IPv6 /64 is not one network');
    for (const t of ['account_play_net', 'hero_play_net']) {
      let leaked = true;
      try { await as(db, A, IP_X, `select count(*) from public.${t}`, []); } catch { leaked = false; }
      if (leaked) p.push(`a player can read ${t}`);
    }
    return p;
  },

  'PC-PARTY': async (db) => {
    const p = []; const A = U(8);
    /* the cap's worth of own heroes seated, the last owned hero at town work: the last seat would be one too many */
    const top = await slotsTop(db), cap = top - 1, worker = top - 1, last = cap - 1;
    const { hunt, run } = await world(db, [[A, top]]);
    await capAt(db, cap);
    for (let s = 1; s < cap; s++) {
      const r = await as(db, A, IP_X, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
      if (err(r) !== 'ok') p.push(`seating hero ${s} was refused: ` + JSON.stringify(r).slice(0, 120));
    }
    if ((await town(db, A, worker, run)).status !== 200) p.push('the last owned hero could not start town work');
    /* the leader's own envelope (hr_load, as the client reads it): the party section's seats and their readiness */
    const env = await as(db, A, IP_X, 'select public.hr_load(0)', []);
    const view = env && env.party;
    const members = (view && view.members) || [];
    const seatLast = members.find((m) => m.seat === last);
    if (!seatLast || seatLast.ready !== false || seatLast.ready_why !== 'too_many_playing') p.push(`the party view does not say seat ${last} would be one too many: ` + JSON.stringify(seatLast || members).slice(0, 200));
    for (const m of members.filter((x) => x.seat < last)) if (m.ready !== true) p.push(`seat ${m.seat} reads not ready (${m.ready_why})`);
    const st = await as(db, A, IP_X, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [hunt, idem()]);
    const seats = (st && st.seats) || [];
    if (err(st) !== 'not_ready' || seats.length !== 1 || seats[0].seat !== last || seats[0].error !== 'too_many_playing') p.push(`Start did not refuse exactly seat ${last}: ` + JSON.stringify(st).slice(0, 200));
    if (!/would be a fifth hero playing on that account/.test(refusalText(st))) p.push(`Start's words are "${refusalText(st)}"`);
    if (await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and ended_at is null', [A])) p.push('a refused Start let somebody in');
    const stop = await SA.runSetActivity({ exec: engineExec(db), user: A, slot: worker, intentId: idem(), activity: { kind: 'idle' } });
    if (stop.status !== 200) p.push('the worker could not stop');
    const st2 = await as(db, A, IP_X, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [hunt, idem()]);
    if (err(st2) !== 'ok' || st2.entered !== cap) p.push(`with the worker stopped Start did not enter all ${cap}: ` + JSON.stringify(st2).slice(0, 200));
    return p;
  },

  'PC-WORDS': async () => {
    const n = SESSION_CONFIG.maxConcurrentCharacters;
    const NUM = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
    const ORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
    const p = [];
    const w = String(REFUSAL_WORDS.too_many_playing || '');
    if (!w.startsWith(NUM[n] + ' ')) p.push(`too_many_playing does not say ${NUM[n]} (SESSION_CONFIG.maxConcurrentCharacters): "${w}"`);
    /* THE CAP IS THE ACCOUNT'S (Tyler 2026-12-07; the live bug's popup read "Four heroes already playing on this connection" to a new
       account playing nobody): the words name the account, and no play-cap words or code blame the connection */
    if (!/\baccount\b/.test(w)) p.push(`too_many_playing does not say the four are the account's: "${w}"`);
    for (const [k, v] of Object.entries(REFUSAL_WORDS)) {
      if (k.startsWith('too_many_playing') && k !== 'too_many_playing') p.push(`the client still words a play-cap code the server no longer sends: ${k} "${v}"`);
      if (k.startsWith('too_many_playing') && /connection|network|address|\bIP\b/i.test(String(v))) p.push(`${k} blames the connection: "${v}"`);
    }
    const seat = refusalText({ error: 'not_ready', seats: [{ name: 'Mira', error: 'too_many_playing' }] });
    if (!seat.includes('Mira would be a ' + ORD[n + 1] + ' hero playing on that account')) p.push('the seat words do not name the ' + ORD[n + 1] + ' hero of the account: ' + seat);
    return p;
  },
};

/* Each arm in its own transaction, rolled back; inside a mutant's transaction, a savepoint. */
async function runArms(db, nested) {
  const out = [];
  for (const [name, fn] of Object.entries(ARMS)) {
    await db.query(nested ? 'savepoint arm' : 'begin');
    let problems;
    try { problems = await fn(db); } catch (e) { problems = [(e.harness ? 'HARNESS: ' : 'THREW: ') + String(e.message).slice(0, 300)]; }
    finally { await db.query(nested ? 'rollback to savepoint arm' : 'rollback'); }
    out.push({ name, problems });
  }
  return out;
}

const fnText = async (db, sig) => String(await one(db, `select pg_get_functiondef('public.${sig}'::regprocedure)`));
async function plant(db, sig, from, to) {
  const t = await fnText(db, sig);
  if (t.split(from).length !== 2) throw new Error(`mutant anchor not found once in ${sig}: ${from.slice(0, 60)}`);
  await db.exec(t.replace(from, () => to));
}
/* hr_hunt_party_start with its play-lock call cut out and written again beside `anchor` (`put` gives the anchor back with the call on one side) */
async function movePlayLock(db, anchor, put) {
  const CALL = '  perform public.hr_play_lock_seats(v_pid);\n';
  const t = await fnText(db, 'hr_hunt_party_start(integer,text,uuid)');
  if (t.split(CALL).length !== 2 || t.split(anchor).length !== 2) throw new Error(`mutant anchor not found once in hr_hunt_party_start: ${anchor.slice(0, 60)}`);
  await db.exec(t.replace(CALL, '').replace(anchor, () => put(anchor)));
}
const MUTANTS = [
  { arm: 'PC-EMPTY', why: 'an empty slot answers the bare no_character', go: (db) => plant(db, 'hr_load(integer)', "'hero_slots', public.hr_hero_slots_of(v_uid), 'account', public.hr_account_view(v_uid, coalesce(p_slot, 0)));\n  end if;\n  -- A CHARACTER ENTERS", "'_', 0);\n  end if;\n  -- A CHARACTER ENTERS") },
  { arm: 'PC-CLOSED', why: 'the cap admits everyone', go: (db) => plant(db, 'hr_play_refusal(uuid,integer,bytea,uuid)', '  -- THE ACCOUNT.\n', '  return null;\n  -- THE ACCOUNT.\n') },
  { arm: 'PC-CLOSED', why: 'no guard trigger: the engine town door is uncapped', go: (db) => db.exec('drop trigger hr_play_cap_guard_upd on public.player_state') },
  /* A PARTY'S START TAKES THE PLAY LOCKS BEFORE ITS FIRST ENTER (PC-CLOSED's read of the body): none, after its enters, before its seats' characters */
  { arm: 'PC-CLOSED', why: 'a party\'s Start takes no play lock', go: (db) => plant(db, 'hr_hunt_party_start(integer,text,uuid)', '  perform public.hr_play_lock_seats(v_pid);\n', '') },
  { arm: 'PC-CLOSED', why: 'a party\'s Start takes the play locks after it enters', go: (db) => movePlayLock(db, '  if v_n = 0 then return', (at) => '  perform public.hr_play_lock_seats(v_pid);\n' + at) },
  { arm: 'PC-CLOSED', why: 'a party\'s Start takes the play locks before its seats\' characters', go: (db) => movePlayLock(db, '  for v_m in select m.user_id, m.slot from public.hunt_party_members m\n', (at) => '  perform public.hr_play_lock_seats(v_pid);\n' + at) },
  { arm: 'PC-VIEWED', why: 'the hunt door counts after it writes (no clean refusal)', go: (db) => plant(db, 'hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', '  if not public.hr_playing(v_uid, p_slot) then\n    v_r := public.hr_play_refusal', '  if false then\n    v_r := public.hr_play_refusal') },
  { arm: 'PC-AGAIN', why: 'a yield counts as a start', go: (db) => plant(db, 'hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)', '  if not public.hr_playing(v_uid, p_slot) then\n    v_r := public.hr_play_refusal', '  if true then\n    v_r := public.hr_play_refusal') },
  { arm: 'PC-AGAIN', why: 'the settle\'s resume counts as a start', go: (db) => plant(db, 'hr_play_cap_guard()', "    if position(' ' || v_key || ' ' in coalesce(current_setting('hr.play_stopped', true), '') || ' ') > 0 then return null; end if;\n", '') },
  { arm: 'PC-AGAIN', why: 'the account counts the hero itself', go: (db) => plant(db, 'hr_play_refusal(uuid,integer,bytea,uuid)', 'where ps.user_id = p_uid and ps.slot <> p_slot', 'where ps.user_id = p_uid') },
  /* THE LIVE BUG (2026-12-07), planted back: heroes counted per network, so a stranger behind the same address is locked out */
  { arm: 'PC-NET', why: 'the network is counted (a stranger behind one address is refused)', go: (db) => plant(db, 'hr_play_refusal(uuid,integer,bytea,uuid)', '  return null;\nend',
    "  if (select count(*) from public.hero_play_net n where n.net = public.hr_play_net_of(p_uid) and not (n.user_id = p_uid and n.slot = p_slot)\n"
    + "        and public.hr_playing(n.user_id, n.slot)) >= v_cap then\n    return jsonb_build_object('ok', false, 'error', 'too_many_playing_here', 'max', v_cap); end if;\n  return null;\nend") },
  { arm: 'PC-NET', why: 'a start takes the network\'s lock (strangers behind one address wait on each other)', go: (db) => plant(db, 'hr_play_lock_for(uuid)', '  return v;\n',
    "  if v is not null then perform pg_advisory_xact_lock(public.hr_play_lock_key('net', encode(v, 'hex'))); end if;\n  return v;\n") },
  { arm: 'PC-NET', why: 'the engine reads no stored network (the market loses an engine-started hero\'s record)', go: (db) => plant(db, 'hr_play_net_of(uuid)', '  return (select n.net from public.account_play_net n where n.user_id = p_uid);', '  return null;') },
  { arm: 'PC-NET', why: 'IPv6 by the full address', go: (db) => plant(db, 'hr_play_net_hash(text)', "else host(network(set_masklen(v, 64))) || '/64' end;", "else host(v) || '/128' end;") },
  { arm: 'PC-NET', why: 'a player can read the stamps', go: (db) => db.exec('grant select on public.hero_play_net to authenticated; create policy pc_m on public.hero_play_net for select to authenticated using (true)') },
  { arm: 'PC-PARTY', why: 'the seat readiness ignores the seats Start enters first', go: (db) => plant(db, 'hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)', 'public.hr_play_refusal(p_user, p_slot, null, p_party);', 'public.hr_play_refusal(p_user, p_slot, null);') },
];

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(2); }
  if (!MUTATE) {
    const out = await runArms(db, false);
    let red = 0;
    for (const { name, problems } of out) {
      if (problems.some((x) => x.startsWith('HARNESS'))) { console.error(`✗ ${name}: ${problems.join(' | ')}`); process.exit(2); }
      console.log(`${problems.length ? '✗' : '✓'} ${name}${problems.length ? ': ' + problems.join(' | ') : ''}`);
      red += problems.length ? 1 : 0;
    }
    console.log(red ? `play-cap: ${red} arm(s) red` : `play-cap: ${out.length} arms green`);
    process.exit(red ? 1 : 0);
  }
  /* tests/mutant-control.mjs's protocol: under HR_MUTANT_CONTROL=1 nothing is planted, and every arm must survive. */
  const CONTROL = !!process.env.HR_MUTANT_CONTROL;
  console.log(`[mutants] ${MUTANTS.length}`);
  let escaped = 0;
  for (const [i, m] of MUTANTS.entries()) {
    await db.query('begin');
    let caught = false; let note = '';
    try {
      if (!CONTROL) await m.go(db);
      const out = await runArms(db, true);
      const mine = out.find((o) => o.name === m.arm);
      caught = !!(mine && mine.problems.length && !mine.problems.some((x) => x.startsWith('HARNESS')));
      note = mine ? mine.problems.join(' | ').slice(0, 140) : 'no such arm';
    } catch (e) { note = 'PLANT FAILED: ' + String(e.message).slice(0, 140); }
    finally { await db.query('rollback'); }
    console.log(`[mutant] PC${i + 1} ${caught ? 'caught' : 'survived'}`);
    console.log(`${caught ? '✓ caught' : '✗ ESCAPED'}  ${m.arm}  ${m.why}${caught ? '' : '  (' + note + ')'}`);
    if (!caught) escaped++;
  }
  console.log(escaped ? `play-cap --mutate: ${escaped} mutant(s) escaped` : `play-cap --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(escaped ? 1 : 0);
}
await main();
