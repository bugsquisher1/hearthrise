#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-lock.mjs — THE GAME MASTER'S LOCK (supabase/migrations/2070-gm-lock.sql, 3320-gm-unlock-two-hours.sql): nobody but the owner, with a code, reaches one tool.
//
//   node tests/gm-lock.mjs [--only=GL-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-lock.mjs --mutate             every planted defect must turn its arm red
//
// The calls are not a list written here: EVERY hr_gm_* function a client may call is read from the database, so a tool added later is tried too.
// Every call runs as PostgREST runs it: the token's claims, the request path, `set role authenticated` (or anon). gm_stop runs as the engine runs it.
//   GL-DOOR    ★ a player, a player whose token claims a code and staff, an account with no hero, a caller with no session: refused by every call, and
//              nothing but the journal changes; anon can't call one; each stranger's attempts are journalled, ten a minute at most
//   GL-COPY    ★ the Game Master's own request with its key, sent by a player and with the Game Master's id put in place of the player's: refused
//   GL-LOCKED  ★ the Game Master's password without a code, a code but no unlock, an unlock run out, another of his sessions: every tool answers gm_locked
//   GL-UNLOCK  a code opens this session for 2 hours; an old code, no code and a code already spent do not; Lock Now closes every session
//   GL-DEVICE  ★ a sign-in counts while the auth server holds it, for this account, at aal2, on an authenticator the list names: any other is locked and its code
//              told; the list is taken from the account once, kept over a flip, taken again when it is emptied
//   GL-CODE    a risky verb: the unlocking code doesn't pass it, a new one passes it once, a refused try costs no code, a repeat of the same press reads its answer
//   GL-LOG     a key used for one tool or player and sent to another answers bad_idem and does nothing; a press past its rate writes no row
//   GL-ENGINE  the engine's stop: only with the unlocked session's own id, and never for a banned Game Master
//   GL-OFF     ★ shut off: every tool answers gm_off, a code opens nothing, no call turns them on; the owner's switch does, and leaves every session locked
//   GL-TOLD    an unlock, a risky act, a stranger's try and the switch are each told on the private channel; no line holds an address or a ping; a post that fails changes nothing
//   GL-SHAPE   no request role and no engine reads or writes the lock's tables or calls its helpers; every client call names the door in its body
//
// Exit: 0 green · 1 red · 2 harness.
// ci-step: db-replay-11 | The Game Master's lock - a player, a visitor, a copied request and a password alone are refused by every tool
// ci-run: node tests/gm-lock.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-lock.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GM_FACTOR, GM_SESSION, gmClaims, gmSignIn } from './_gm-lock.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MUTATE = process.argv.includes('--mutate');
const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
const { runGmStop } = await import(pathToFileURL(join(ROOT, 'supabase/functions/hr-accrue/gm-stop.js')).href);
const { one, q, inTx, UIDS } = H;
const UID = UIDS[0], GM = '000000c9-0000-4000-8000-0000000e2070', OTHER = '000000c9-0000-4000-8000-00000000207b';
const key = () => crypto.randomUUID();
const js = (v) => JSON.stringify(v === undefined ? null : v);
const REFUSED = '{"ok":false,"error":"refused"}';
const LOCK_CALLS = ['hr_gm_lock_state', 'hr_gm_unlock', 'hr_gm_relock', 'hr_gm_shut_off'];
const hero = (uid) => ({ claims: { sub: uid, role: 'authenticated', aal: 'aal1', session_id: OTHER } });

/* One call as the API makes it. */
async function call(db, sql, params, o = {}) {
  const fn = /public\.(hr_[a-z0-9_]+)/.exec(sql), c = o.claims || null;
  await db.query('savepoint gl_call');
  try {
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`,
      [(c && c.sub) || '', c ? js(c) : '', '/rpc/' + (fn ? fn[1] : '')]);
    await db.query('set local role ' + (o.role || 'authenticated'));
    const r = (await db.query(sql, params || [])).rows[0];
    await db.query('reset role');
    await db.query('release savepoint gl_call');
    return r ? Object.values(r)[0] : undefined;
  } catch (e) { await db.query('rollback to savepoint gl_call'); return { raised: String(e.message).split('\n')[0], code: e.code }; }
  finally { await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.path', '', true)`); }
}
const rpc = (db, name, claims, o = {}) => call(db, 'select public.' + name + '()', [], { claims, ...o });
const online = (db, claims) => rpc(db, 'hr_gm_online', claims);
const ban = (db, claims, idem, reason = 'A probe reason') => call(db, 'select public.hr_gm_ban($1::uuid, $2, $3::uuid)', [UID, reason, idem], { claims });
/* Every client call of the Game Master's, and a call of it with every argument null. */
const tools = async (db) => (await q(db, `select p.proname as name, p.oid::regprocedure::text as sig, (select string_agg('null::' || format_type(t, null), ', ' order by n) from unnest(p.proargtypes::oid[]) with ordinality a(t, n)) as nulls
  from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\\_gm\\_%' and has_function_privilege('authenticated', p.oid, 'execute') order by 1`))
  .map((r) => ({ name: r.name, sig: r.sig, sql: 'select public.' + r.name + '(' + (r.nulls || '') + ')' }));
const powers = async (db) => (await tools(db)).filter((t) => !LOCK_CALLS.includes(t.name));
const open = (db, o = {}) => db.query(`insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values ($1, $2, clock_timestamp() + $3::interval, $4)
  on conflict (user_id, session_id) do update set until_at = excluded.until_at, spent_at = excluded.spent_at`, [GM, o.session || GM_SESSION, o.for || '10 minutes', o.spent || 0]);
const noRates = (db) => db.query('delete from public.hr_rate_counters');
/* What a call must not move: every shared thing a tool writes, and the lock itself. */
const world = async (db) => js(await q(db, `select (select jsonb_agg(to_jsonb(b)) from public.hr_bans b) as bans, (select jsonb_agg(to_jsonb(m)) from public.hr_chat_mutes m) as mutes, (select count(*)::int from public.hr_gm_events) as events,
  (select count(*)::int from public.chat_messages) as lines, (select count(*)::int from public.player_ledger) as ledger, (select jsonb_agg(to_jsonb(u) order by u.session_id) from public.hr_gm_unlocks u) as unlocks,
  (select tools_on from public.hr_gm_lock) as on, (select jsonb_agg(jsonb_build_array(user_id, slot, name) order by user_id, slot) from public.character_names) as names,
  (select sum(level_xp)::text from public.player_state) as xp, (select sum(gold)::text from public.account_wallet) as gold`));
/* What hr_gm_close does not tell: the reads and checks, and the lock's own calls and the switch's off, which each tell their own line. */
const QUIET = new Set(['online', 'hero', 'account', 'record', 'items', 'deaths', 'item_check', 'reports', 'events', 'event_check', 'notices', 'notice_check', 'finds', 'switches', 'bug_digest', 'lock_state', 'unlock', 'relock', 'shut_off', 'switch_off']);
/* The private channel, caught: what hr_ops.gm_tell would have sent. */
async function catchPosts(db) {
  await db.exec(`create temp table if not exists gl_posts (url text, body text) on commit drop;
    create or replace function hr_ops.alert_secret(p_name text) returns text language sql stable as $f$ select 'https://discord.com/api/webhooks/123/abc'::text where p_name = 'hr_alert_discord_webhook' $f$;
    create or replace function hr_ops.alert_send(p_url text, p_content text) returns bigint language plpgsql as $f$ begin insert into gl_posts values (p_url, p_content); return 1; end $f$;
    grant all on gl_posts to public;`);
}
const posts = async (db) => (await q(db, 'select body from gl_posts')).map((r) => r.body);

const ARMS = {
  'GL-DOOR': async (db) => {
    const bad = [], all = await tools(db), before = await world(db);
    if (all.length < 17) bad.push('only ' + all.length + ' calls were found');
    const forged = { ...gmClaims(UID), gm: true, app_metadata: { gm: true, role: 'service_role' }, user_metadata: { gm: true } };
    for (const [who, claims] of [['a player', hero(UID).claims], ['a player whose token claims a code and staff', forged], ['an account with no hero', hero(UIDS[3]).claims], ['a caller with no session', null]])
      for (const t of all) { const r = await call(db, t.sql, [], { claims }); if (js(r) !== REFUSED) bad.push(who + ' calling ' + t.name + ' was answered ' + js(r).slice(0, 160)); }
    for (const t of all) { const r = await call(db, t.sql, [], { role: 'anon' }); if (!r || r.code !== '42501') bad.push('a visitor calling ' + t.name + ' was answered ' + js(r).slice(0, 160)); }
    if ((await world(db)) !== before) bad.push('a stranger moved something');
    const log = await one(db, `select count(*)::int from public.hr_gm_log where actor = $1 and outcome = 'refused'`, [UID]);
    if (log !== 10) bad.push('a player\'s tries left ' + log + ' rows in the journal, not 10');
    return bad;
  },
  'GL-COPY': async (db) => {
    const bad = [], k = key();
    await open(db);
    const mine = await ban(db, gmClaims(GM), k);
    if (!mine || mine.ok !== true) return ['CONTROL: the Game Master could not ban: ' + js(mine)];
    await db.query('delete from public.hr_bans');
    const before = await world(db);
    for (const [who, claims] of [['a copy sent by another player', { ...gmClaims(UIDS[1]) }], ['a copy with the Game Master\'s session put in', { ...gmClaims(UIDS[1], { session: GM_SESSION }), user_id: GM, actor: GM }]]) {
      const r = await ban(db, claims, k);
      if (js(r) !== REFUSED) bad.push(who + ' was answered ' + js(r).slice(0, 160));
    }
    /* no call takes the caller's own id: who asks is the signed token's word alone */
    const named = await q(db, `select p.proname, unnest(p.proargnames) as a from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\\_gm\\_%' and has_function_privilege('authenticated', p.oid, 'execute')`);
    for (const n of named) if (/^p_(gm|actor|user|uid|account|session|aal|code)/.test(n.a)) bad.push(n.proname + ' takes ' + n.a);
    if ((await world(db)) !== before) bad.push('a copied request moved something');
    return bad;
  },
  'GL-LOCKED': async (db) => {
    const bad = [], all = await powers(db);
    const cases = [
      ['a password with no code', gmClaims(GM, { aal: 'aal1' }), () => open(db)],
      ['a code but no unlock', gmClaims(GM), () => db.query('delete from public.hr_gm_unlocks')],
      ['an unlock run out', gmClaims(GM), () => open(db, { for: '-1 second' })],
      ['another of his sessions', gmClaims(GM, { session: OTHER }), () => open(db)],
      ['a token with no session', { ...gmClaims(GM), session_id: undefined }, () => open(db)]];
    for (const [who, claims, set] of cases) {
      await db.query('delete from public.hr_gm_unlocks'); await set(); await noRates(db);
      const before = await world(db);
      for (const t of all) { const r = await call(db, t.sql, [], { claims }); if (!r || r.error !== 'gm_locked') bad.push(who + ': ' + t.name + ' was answered ' + js(r).slice(0, 160)); }
      if ((await world(db)) !== before) bad.push(who + ' moved something');
    }
    await open(db); await noRates(db);
    const r = await online(db, gmClaims(GM));
    if (!r || r.ok !== true) bad.push('CONTROL: unlocked, the list was answered ' + js(r).slice(0, 160));
    return bad;
  },
  'GL-UNLOCK': async (db) => {
    const bad = [], unlock = (claims) => rpc(db, 'hr_gm_unlock', claims), refuses = async (who, claims) => { const r = await unlock(claims); if (!r || r.error !== 'gm_code') bad.push(who + ' was answered ' + js(r)); };
    await refuses('a password', gmClaims(GM, { aal: 'aal1' }));
    await refuses('a password whose token lists a code at aal1', { ...gmClaims(GM), aal: 'aal1' });
    await refuses('a code from three minutes ago', gmClaims(GM, { ago: 180 }));
    await refuses('a code from the future', gmClaims(GM, { ago: -90 }));
    await refuses('aal2 with no code in it', { ...gmClaims(GM), amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }] });
    await refuses('aal2 with a mangled code', { ...gmClaims(GM), amr: [{ method: 'totp', timestamp: 'now' }] });
    const s0 = await rpc(db, 'hr_gm_lock_state', gmClaims(GM));
    if (!s0 || s0.ok !== true || s0.until || s0.two_step !== true || s0.tools_on !== true) bad.push('the lock\'s state before it: ' + js(s0));
    const first = gmClaims(GM, { ago: 60 }), r = await unlock(first), left = r && Date.parse(r.until) - Date.parse(r.now);
    if (!r || r.ok !== true || !(left > 119.9 * 60000 && left <= 120 * 60000)) bad.push('a code was answered ' + js(r));
    if (((await online(db, first)) || {}).ok !== true) bad.push('unlocked, the list was refused');
    await refuses('the same code again', first);
    const s1 = await rpc(db, 'hr_gm_lock_state', first);
    if (!s1 || !s1.until) bad.push('the lock\'s state after it: ' + js(s1));
    if (js(await rpc(db, 'hr_gm_lock_state', gmClaims(GM, { session: OTHER }))).includes('"until":"')) bad.push('another session reads itself open');
    const bare = await rpc(db, 'hr_gm_relock', gmClaims(GM, { session: OTHER, aal: 'aal1' }));
    if (!bare || bare.error !== 'gm_locked' || ((await online(db, first)) || {}).ok !== true) bad.push('Lock Now with a password alone was answered ' + js(bare));
    const lock = await rpc(db, 'hr_gm_relock', gmClaims(GM, { session: OTHER }));
    if (!lock || lock.ok !== true || ((await online(db, first)) || {}).error !== 'gm_locked') bad.push('Lock Now from another session left this one open: ' + js(lock));
    await refuses('the same code after Lock Now', first);
    for (let i = 0; i < 70; i++) await rpc(db, 'hr_gm_lock_state', gmClaims(GM, { aal: 'aal1', session: OTHER }));
    if (((await unlock(gmClaims(GM))) || {}).ok !== true) bad.push('a new code after Lock Now did not unlock, or another sign-in used its rate up');
    return bad;
  },
  'GL-DEVICE': async (db) => {
    const bad = [], me = gmClaims(GM), alarms = () => one(db, `select count(*)::int from public.maintenance_alerts where source = 'gm' and ref like 'gm-device:%'`);
    const lock = async () => (await q(db, 'select tools_on, factors from public.hr_gm_lock'))[0];
    await open(db);
    if (((await online(db, me)) || {}).ok !== true) return ['CONTROL: unlocked, the list was refused'];
    /* the sign-in is what the auth server holds now */
    for (const [who, sql] of [['a sign-in that has ended', 'delete from auth.sessions where id = $1'], ['a sign-in back at aal1', `update auth.sessions set aal = 'aal1' where id = $1`],
      ['a sign-in with no authenticator', 'update auth.sessions set factor_id = null where id = $1'], ['a sign-in on an authenticator that is not on the list', 'update auth.sessions set factor_id = id where id = $1']]) {
      await gmSignIn(db, GM); await db.query(sql, [GM_SESSION]); await noRates(db);
      const r = await online(db, me), risky = await ban(db, me, key());
      if (!r || r.error !== 'gm_locked' || !risky || risky.error !== 'gm_locked') bad.push(who + ' was answered ' + js(r).slice(0, 120) + ' and ' + js(risky));
    }
    await db.query('delete from public.hr_gm_unlocks');
    const no = await rpc(db, 'hr_gm_unlock', me), no2 = await rpc(db, 'hr_gm_unlock', me);
    if (!no || no.error !== 'gm_device' || !no2 || no2.error !== 'gm_device' || (await alarms()) !== 1) bad.push('a code of an authenticator that is not on the list was answered ' + js(no) + ', alarms ' + (await alarms()));
    /* another account's sign-in under his token */
    await gmSignIn(db, UIDS[1], OTHER);
    const lent = await rpc(db, 'hr_gm_unlock', gmClaims(GM, { session: OTHER }));
    if (!lent || lent.error !== 'gm_device') bad.push('another account\'s sign-in was answered ' + js(lent));
    /* the list: taken once from the account, kept over a flip, taken again only when emptied */
    const mfa = (id, status, uid = GM) => db.query(`insert into auth.mfa_factors (id, user_id, factor_type, status) values ($1, $2, 'totp', $3)`, [id, uid, status]);
    await db.query(`update public.hr_gm_lock set tools_on = false`); await db.query(`update public.hr_gm_lock set factors = '{}'`);
    await mfa(GM_FACTOR, 'verified'); await mfa(OTHER, 'unverified'); await mfa(UID, 'verified', UIDS[1]);
    if (js(await lock()) !== js({ tools_on: false, factors: [] })) bad.push('off and emptied, the list reads ' + js(await lock()));
    await db.query('update public.hr_gm_lock set tools_on = true');
    if (js(await lock()) !== js({ tools_on: true, factors: [GM_FACTOR] })) bad.push('turned on, the list reads ' + js(await lock()));
    await mfa(GM_SESSION, 'verified');
    await rpc(db, 'hr_gm_shut_off', me); await db.query('update public.hr_gm_lock set tools_on = true');
    if (js(await lock()) !== js({ tools_on: true, factors: [GM_FACTOR] })) bad.push('a flip changed the list: ' + js(await lock()));
    await db.query(`update public.hr_gm_lock set factors = '{}'`);
    if (((await lock()).factors || []).length !== 2) bad.push('emptied, the list reads ' + js(await lock()));
    /* the minute that tells of an authenticator lists nobody: tools on, the list empty, one set up since */
    await db.exec(`alter table public.hr_gm_lock disable trigger hr_gm_lock_flip; update public.hr_gm_lock set tools_on = true, factors = '{}', told = '{}'; alter table public.hr_gm_lock enable trigger hr_gm_lock_flip`);
    await catchPosts(db); await db.query(`update auth.sessions set user_id = $2, aal = 'aal2', factor_id = $3 where id = $1`, [GM_SESSION, GM, GM_FACTOR]); await db.query('delete from public.hr_gm_unlocks'); await noRates(db); await db.query('select public.hr_gm_notices_tick(now())');
    if (!(await one(db, 'select cardinality(told) from public.hr_gm_lock'))) return ['CONTROL: the minute told of nobody'];
    const after = await rpc(db, 'hr_gm_unlock', me);
    if (js(await lock()) !== js({ tools_on: true, factors: [] }) || !after || after.error !== 'gm_device') bad.push('the minute that told of an authenticator let it in: the list reads ' + js(await lock()) + ', the unlock ' + js(after));
    /* nobody to list: not turned on */
    await db.query('update public.hr_gm_lock set tools_on = false'); await db.query('delete from auth.mfa_factors where user_id = $1', [GM]); await db.query('savepoint nobody');
    const on = await db.query('update public.hr_gm_lock set tools_on = true').then(() => 'turned on', (e) => e.message);
    await db.query('rollback to savepoint nobody');
    if (!/Set up an authenticator/.test(on)) bad.push('with nobody to list the tools were ' + on);
    return bad;
  },
  'GL-CODE': async (db) => {
    const bad = [], first = gmClaims(GM, { ago: 100 }), second = gmClaims(GM, { ago: 40 }), k = key();
    if (((await rpc(db, 'hr_gm_unlock', first)) || {}).ok !== true) return ['CONTROL: a code did not unlock'];
    const a = await ban(db, first, k);
    if (!a || a.error !== 'gm_code') bad.push('the unlocking code passed a ban: ' + js(a));
    if (await one(db, 'select count(*)::int from public.hr_bans')) bad.push('a ban landed with no new code');
    const typo = await ban(db, second, key(), '');
    if (!typo || typo.error !== 'needs_reason') bad.push('a ban with no reason was answered ' + js(typo));
    const b = await ban(db, second, k);
    if (!b || b.ok !== true) bad.push('a new code was answered ' + js(b) + ' (the refused tries before it must cost nothing)');
    const again = await ban(db, second, k), next = await ban(db, second, key());
    if (js(again) !== js(b)) bad.push('the same press again was answered ' + js(again));
    if (!next || next.error !== 'gm_code') bad.push('one code passed two bans: ' + js(next));
    if (((await online(db, second)) || {}).ok !== true) bad.push('a plain read asked for a code');
    const c = await ban(db, gmClaims(GM), key());
    if (!c || c.ok !== true) bad.push('the next code was answered ' + js(c));
    const verbs = (await q(db, 'select verb from public.hr_gm_risky_verbs order by 1')).map((r) => r.verb);
    for (const v of ['ban', 'unban', 'rename', 'say', 'event_make', 'event_move']) if (!verbs.includes(v)) bad.push(v + ' asks for no new code');
    const end = (ends) => call(db, 'select public.hr_gm_event_end($1, $2::timestamptz, $3::uuid)', ['gm_0', ends, key()], { claims: second });
    const stop = await end(null), move = await end(new Date(Date.now() + 864e5).toISOString());
    if (!stop || stop.error !== 'no_event') bad.push('a stop was held for a code: ' + js(stop));
    if (!move || move.error !== 'gm_code') bad.push('a moved end asked for no code: ' + js(move));
    return bad;
  },
  'GL-LOG': async (db) => {
    const bad = [], k = key(), me = gmClaims(GM);
    await open(db);
    const mute = await call(db, 'select public.hr_gm_mute($1::uuid, 5, $2, $3::uuid)', [UID, 'A probe reason', k], { claims: me });
    const crossed = await call(db, 'select public.hr_gm_unmute($1::uuid, $2, $3::uuid)', [UID, 'A probe reason', k], { claims: me });
    if (!mute || mute.ok !== true || !crossed || crossed.error !== 'bad_idem') bad.push('a mute\'s key sent to unmute was answered ' + js(crossed));
    const again = await call(db, 'select public.hr_gm_mute($1::uuid, 5, $2, $3::uuid)', [UID, 'A probe reason', k], { claims: me }), other = await call(db, 'select public.hr_gm_mute($1::uuid, 5, $2, $3::uuid)', [UIDS[1], 'A probe reason', k], { claims: me });
    if (js(again) !== js(mute) || !other || other.error !== 'bad_idem') bad.push('a mute\'s key sent again was answered ' + js(again) + ', for another player ' + js(other));
    if (!(await one(db, 'select count(*)::int from public.hr_chat_mutes'))) bad.push('the crossed key lifted the mute');
    for (let i = 0; i < 125; i++) await online(db, me);
    const last = await online(db, me), n = await one(db, `select count(*)::int from public.hr_gm_log where actor = $1 and verb = 'online'`, [GM]);
    if (!last || last.error !== 'rate_limited' || n !== 120) bad.push('126 reads in a minute left ' + n + ' rows, the last answered ' + js(last).slice(0, 120));
    return bad;
  },
  'GL-ENGINE': async (db, M) => {
    const bad = [], h = await H.hunter(db, M, { level: 20, minutesAgo: 5, hunt: 'meadowbrook_thicket', realGround: true });
    const exec = async (text, params) => { await db.query('savepoint gl_e'); try { await db.query('set local role hr_engine'); const r = await db.query(text, params); await db.query('reset role'); await db.query('release savepoint gl_e'); return r.rows; } catch (e) { await db.query('rollback to savepoint gl_e'); throw e; } finally { await db.query(`select set_config('hr.gm_session', '', true)`); } };
    const stop = (gm, session) => runGmStop({ exec, gm, session, stop: { target: UID, slot: 0, reason: 'A probe reason' }, intentId: key() });
    await open(db);
    const gone = () => one(db, 'select leave_at is not null from public.hunt_sessions where id = $1', [h.sid]);
    for (const [who, gm, session, error] of [['a player with the Game Master\'s session', UIDS[1], GM_SESSION, 'refused'], ['an engine that hands no session over', GM, null, 'gm_locked'], ['another of his sessions', GM, OTHER, 'gm_locked'], ['a session that is no id', GM, 'x', 'gm_locked']]) {
      const r = await stop(gm, session);
      if (r.status !== 403 || r.body.error !== error) bad.push(who + ' was answered ' + js(r));
    }
    if (await gone()) bad.push('a refused stop ended the hunt');
    const r = await stop(GM, GM_SESSION);
    if (r.status !== 200 || r.body.kind !== 'hunt' || !(await gone())) bad.push('the unlocked session\'s stop was answered ' + js(r));
    await db.query('insert into public.hr_bans (user_id, banned_at) values ($1, now())', [GM]);
    const out = await stop(GM, GM_SESSION);
    if (out.body.error !== 'refused') bad.push('a banned Game Master\'s stop was answered ' + js(out));
    await db.query('delete from public.hr_bans');
    /* a request can't lend itself the engine's word */
    await db.query(`select set_config('hr.gm_session', $1, true)`, [GM_SESSION]);
    const lent = await online(db, gmClaims(GM, { aal: 'aal1', session: OTHER }));
    await db.query(`select set_config('hr.gm_session', '', true)`);
    if (!lent || lent.error !== 'gm_locked') bad.push('a request borrowed the engine\'s session: ' + js(lent));
    return bad;
  },
  'GL-OFF': async (db) => {
    const bad = [], me = gmClaims(GM);
    await open(db); await open(db, { session: OTHER });
    const r = await rpc(db, 'hr_gm_shut_off', gmClaims(GM, { aal: 'aal1', session: OTHER }));
    if (!r || r.ok !== true || r.tools_on !== false) bad.push('Shut Off was answered ' + js(r));
    await noRates(db);
    const before = await world(db);
    for (const t of await powers(db)) { const x = await call(db, t.sql, [], { claims: me }); if (!x || x.error !== 'gm_off') bad.push('shut off, ' + t.name + ' was answered ' + js(x).slice(0, 160)); }
    const u = await rpc(db, 'hr_gm_unlock', me), s = await rpc(db, 'hr_gm_lock_state', me), again = await rpc(db, 'hr_gm_shut_off', me);
    if (!u || u.error !== 'gm_off') bad.push('shut off, a code was answered ' + js(u));
    if (!s || s.tools_on !== false || s.until) bad.push('shut off, the state reads ' + js(s));
    if (!again || again.ok !== true) bad.push('Shut Off twice was answered ' + js(again));
    if ((await world(db)) !== before) bad.push('something moved while the tools were off');
    await db.query('update public.hr_gm_lock set tools_on = true');
    if (((await online(db, me)) || {}).error !== 'gm_locked') bad.push('the tools came back on unlocked');
    if (((await rpc(db, 'hr_gm_unlock', me)) || {}).ok !== true || ((await online(db, me)) || {}).ok !== true) bad.push('turned back on, a code did not unlock');
    /* a lost row is a shut door, never an open one */
    await db.query('delete from public.hr_gm_lock');
    if (((await online(db, me)) || {}).error !== 'gm_off') bad.push('with the switch\'s row gone the tools were open');
    return bad;
  },
  'GL-TOLD': async (db) => {
    const bad = [];
    await catchPosts(db);
    await rpc(db, 'hr_gm_online', hero(UID).claims); await rpc(db, 'hr_gm_online', hero(UIDS[1]).claims);
    if ((await posts(db)).length !== 1 || !/not yours/.test((await posts(db))[0])) bad.push('two strangers\' tries were told as ' + js(await posts(db)));
    await db.query('delete from gl_posts');
    await rpc(db, 'hr_gm_unlock', gmClaims(GM, { ago: 60 }));
    await online(db, gmClaims(GM, { ago: 60 }));
    await ban(db, gmClaims(GM), key(), 'see https://example.com @everyone');
    await rpc(db, 'hr_gm_shut_off', gmClaims(GM));
    const p = (await posts(db));
    if (p.length !== 3 || !/unlocked until <t:\d+:t>/.test(p[0]) || !/^Game Master: ban on /.test(p[1]) || !/shut off/.test(p[2])) bad.push('an unlock, a read, a ban and a shut off were told as ' + js(p));
    if (p.some((x) => /https?:|[0-9a-f]{8}-[0-9a-f]{4}|@(?!everyone)[a-z]+\./i.test(x))) bad.push('a line holds a link, an id or an address: ' + js(p));
    /* turned on, the list is told by name and date; a name is letters, digits, spaces and dashes whatever was typed */
    await db.query(`insert into auth.mfa_factors (id, user_id, friendly_name, status, created_at) values ($1, $3, 'Device 1', 'verified', to_timestamp(1800000000)), ($2, $3, '**Two** <@1> https://x.io', 'verified', to_timestamp(1800000060))`, [GM_FACTOR, OTHER, GM]);
    await db.query(`update public.hr_gm_lock set factors = '{}'`); await db.query('update public.hr_gm_lock set tools_on = true');
    const on = (await posts(db)).pop();
    if (!/Authenticators that open them: 2\. "Device 1" added <t:1800000000:f>, "Two 1 httpsxio" added <t:1800000060:f>\. /.test(on)) bad.push('the tools turned on were told as ' + js(on));
    await db.query('alter table auth.mfa_factors rename column friendly_name to named'); await db.query('savepoint unread');
    try { await db.query('update public.hr_gm_lock set factors = array[$1::uuid]', [GM_FACTOR]); }
    catch (e) { await db.query('rollback to savepoint unread'); bad.push('with the names unread a change of the list threw ' + e.message); }
    await db.query('alter table auth.mfa_factors rename column named to friendly_name');
    /* every verb a tool closes with is told, or is a read: a new one is one or the other */
    const own = (await q(db, `select p.prosrc as src from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\\_gm\\_%'`)).map((r) => r.src).join('\n');
    const verbs = new Set([...own.matchAll(/hr_gm_(?:close|open)\((?:v_uid|p_gm), '([a-z_]+)'/g), ...own.matchAll(/[vc]_verb (?:constant )?text := [^;]*;/g)].flatMap((m) => (m[1] ? [m[1]] : [...m[0].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]))));
    if (verbs.size < 30) bad.push('CONTROL: the sweep read ' + verbs.size + ' verbs');
    for (const v of verbs) {
      await db.query('delete from gl_posts');
      await one(db, `select public.hr_gm_close($1, $2, $1, 0, 'A probe reason', null, '{"ok":true}'::jsonb)`, [GM, v]);
      const n = (await posts(db)).length;
      if (n !== (QUIET.has(v) ? 0 : 1)) bad.push('the verb ' + v + ' was told ' + n + ' times: name it in hr_gm_close, or in QUIET here if it only reads or is told by its own call');
    }
    await db.query('delete from gl_posts'); await open(db, { for: '5 minutes' });
    await call(db, 'select public.hr_gm_mute($1::uuid, 5, $2, $3::uuid)', [UID, 'A probe reason', key()], { claims: gmClaims(GM) }); await call(db, 'select public.hr_gm_unmute($1::uuid, $2, $3::uuid)', [UID, 'A probe reason', key()], { claims: gmClaims(GM) });
    const acts = await posts(db);
    if (acts.length !== 2 || !/: mute on /.test(acts[0]) || !/: unmute on /.test(acts[1])) bad.push('a mute and an unmute were told as ' + js(acts));
    await db.query('delete from public.hr_gm_unlocks');
    const def = await one(db, `select pg_get_functiondef('hr_ops.gm_tell(text)'::regprocedure)`);
    if (!/hr_ops\.alert_send\(/.test(def)) bad.push('the line does not go through the relay\'s own sender, which can ping nobody');
    await db.exec(`create or replace function hr_ops.alert_send(p_url text, p_content text) returns bigint language plpgsql as $f$ begin raise exception 'down'; end $f$;`);
    if (((await rpc(db, 'hr_gm_unlock', gmClaims(GM))) || {}).ok !== true) bad.push('with the channel down a code did not unlock');
    return bad;
  },
  'GL-SHAPE': async (db) => {
    const bad = [];
    for (const role of ['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick']) {
      if (!(await one(db, 'select exists (select 1 from pg_roles where rolname = $1)', [role]))) continue;
      for (const t of ['hr_gm_lock', 'hr_gm_unlocks', 'hr_gm_risky_verbs', 'hr_gm_log']) {
        if (await one(db, `select has_table_privilege($1, 'public.${t}', 'select, insert, update, delete, truncate, references, trigger') or has_any_column_privilege($1, 'public.${t}', 'select, insert, update')`, [role])) bad.push(role + ' reaches ' + t); }
      const f = (await q(db, `select p.proname from pg_proc p where p.pronamespace in ('public'::regnamespace, 'hr_ops'::regnamespace) and p.proname in ('hr_gm_claims', 'hr_gm_code_at', 'hr_gm_session', 'hr_gm_code_fresh', 'hr_gm_known', 'hr_gm_open', 'hr_gm_close', 'hr_gm_lock_flip', 'gm_tell')
        and has_function_privilege($1, p.oid, 'execute')`, [role])).map((r) => r.proname);
      if (f.length) bad.push(role + ' may call ' + f.join(', '));
    }
    const bare = (await q(db, `select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\\_gm\\_%' and has_function_privilege('authenticated', p.oid, 'execute') and p.prosrc !~ 'hr_gm_(open|known)\\('`)).map((r) => r.proname);
    if (bare.length) bad.push('no door in ' + bare.join(', '));
    const loose = (await q(db, `select p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%hr_gm_known(%' and p.proname <> all($1::text[])`, [LOCK_CALLS.concat('hr_gm_open')])).map((r) => r.proname);
    if (loose.length) bad.push('past the lock by the outer door alone: ' + loose.join(', '));
    return bad;
  },
};

const FN = { open: 'public.hr_gm_open(uuid,text,uuid,integer,text,uuid)', close: 'public.hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)', known: 'public.hr_gm_known(uuid,text,uuid,integer,text)', session: 'public.hr_gm_session(uuid)',
  at: 'public.hr_gm_code_at(uuid)', fresh: 'public.hr_gm_code_fresh(uuid)', unlock: 'public.hr_gm_unlock()', relock: 'public.hr_gm_relock()', off: 'public.hr_gm_shut_off()', flip: 'public.hr_gm_lock_flip()', online: 'public.hr_gm_online()', tell: 'hr_ops.gm_tell(text)' };
/* One edit of a live body each: the arm that must go red. */
const MUTANTS = [
  ['GL-DOOR', 'everyone is the Game Master', FN.known, 'where g.user_id = p_actor) then\n    return case', 'where true) then\n    return case'],
  ['GL-DOOR', 'one tool lost its door', FN.online, 'if v_no is not null then return v_no; end if;', ''],
  ['GL-COPY', 'a key answers whoever sends it', FN.known, "return jsonb_build_object('ok', false, 'error', 'refused');\nend", "return coalesce((select l.result from public.hr_gm_log l where l.result is not null limit 1), jsonb_build_object('ok', false, 'error', 'refused'));\nend"],
  ['GL-LOCKED', 'the lock is not read', FN.open, "then 'gm_locked' end;", 'then null end;'],
  ['GL-LOCKED', 'an unlock never runs out', FN.open, 'and u.until_at > clock_timestamp()', ''],
  ['GL-LOCKED', 'any session of the account will do', FN.open, 'and u.session_id = v_session', ''],
  ['GL-LOCKED', 'a password is enough', FN.session, "and v->>'aal' = 'aal2'", ''],
  ['GL-UNLOCK', 'an old code unlocks', FN.fresh, 'v_at < v_now - 120 or', ''],
  ['GL-UNLOCK', 'a code unlocks twice', FN.fresh, 'v_at / 30 <= v_spent / 30', 'false'],
  ['GL-UNLOCK', 'a day open', FN.unlock, "interval '2 hours'", "interval '24 hours'"],
  ['GL-UNLOCK', 'Lock Now for a password alone', FN.relock, "if public.hr_gm_session(v_uid) is null then return", 'if false then return'],
  ['GL-UNLOCK', 'one rate for every sign-in', FN.unlock, "else 'gm:lock:in' end", "else 'gm:lock' end"],
  ['GL-DEVICE', 'an ended sign-in counts', FN.session, 'return (select s.id from auth.sessions s join', 'return v_id; return (select s.id from auth.sessions s join'],
  ['GL-DEVICE', 'any authenticator counts', FN.session, 'and s.factor_id = any (k.factors)', ''],
  ['GL-DEVICE', 'a sign-in back at aal1 counts', FN.session, "and s.aal::text = 'aal2'", ''],
  ['GL-DEVICE', 'any account\'s sign-in counts', FN.session, 'and s.user_id = p_actor', ''],
  ['GL-DEVICE', 'a flip takes the authenticators again', FN.flip, "if new.tools_on and new.factors = '{}' then", 'if new.tools_on and exists (select 1 from auth.mfa_factors) then'],
  ['GL-DEVICE', 'any write of the row takes the authenticators', 'trigger hr_gm_lock_flip', 'BEFORE UPDATE OF tools_on, factors ON', 'BEFORE UPDATE ON'],
  ['GL-DEVICE', 'the tools turn on for nobody', FN.flip, 'if cardinality(new.factors) = 0 then', 'if false then'],
  ['GL-DEVICE', 'an authenticator half set up is taken', FN.flip, "and f.status::text = 'verified'", ''],
  ['GL-DEVICE', 'another account\'s authenticator is taken', FN.flip, 'join public.hr_gm_accounts g on g.user_id = f.user_id', ''],
  ['GL-CODE', 'a risky verb asks for nothing', FN.open, 'and public.hr_gm_code_fresh(p_actor) is null then', 'and false then'],
  ['GL-CODE', 'a code is never spent', FN.close, 'set spent_at = greatest(spent_at, coalesce(public.hr_gm_code_at(p_actor), 0))', 'set spent_at = spent_at'],
  ['GL-CODE', 'a refused try costs the code', FN.close, "if p_answer->>'ok' = 'true' and v_risky then", 'if v_risky then'],
  ['GL-LOG', 'a key answers any tool', FN.open, 'if v_found and v_other then', 'if false then'],
  ['GL-LOG', 'a key answers for any player', FN.open, '(l.verb, coalesce(l.target_user, p_actor), l.target_slot) is distinct from (p_verb, coalesce(p_target, p_actor), p_slot)', 'l.verb is distinct from p_verb'],
  ['GL-ENGINE', 'a banned Game Master stops a hunt', FN.known, 'when not public.hr_admitted(p_actor)', 'when false'],
  ['GL-LOG', 'a press past its rate is journalled', FN.close, "if p_answer->>'error' = 'rate_limited' then return p_answer; end if;", ''],
  ['GL-ENGINE', 'the engine needs no session', FN.open, 'when v_session is null or not exists', 'when v_session is not null and not exists'],
  ['GL-ENGINE', 'a request borrows the engine\'s word', FN.session, 'if auth.uid() is null and v is null then v_id', "if nullif(current_setting('hr.gm_session', true), '') is not null then v_id"],
  ['GL-OFF', 'the switch is not read', FN.open, "then 'gm_off'", 'then null'],
  ['GL-OFF', 'shut off, sessions stay open', FN.flip, 'set until_at = least(until_at, clock_timestamp())', 'set until_at = until_at'],
  ['GL-OFF', 'a lost row opens the door', FN.open, 'where k.id), false) then', 'where k.id), true) then'],
  ['GL-TOLD', 'nobody hears of an unlock', FN.unlock, 'perform public.hr_gm_tell(', 'perform length('],
  ['GL-TOLD', 'nobody hears of a mute', FN.close, "'mute', 'unmute', ", ''], ['GL-TOLD', 'nobody hears of a grant', FN.close, ", 'grant_gold', 'grant_item', 'grant_level'", ''],
  ['GL-TOLD', 'nobody hears a report is closed', FN.close, ", 'report_close'", ''], ['GL-TOLD', 'nobody hears of the daily summary', FN.close, ", 'bug_digest_set', 'bug_digest_run'", ''],
  ['GL-TOLD', 'the list is told by its number alone', FN.flip, "|| coalesce(' ' || nullif(public.hr_gm_factor_words(new.factors), '') || '.', '')", ''],
  ['GL-TOLD', 'a name writes what it likes', 'public.hr_gm_factor_words(uuid[])', "'[^[:alnum:] -]'", "'[~]'"],
  ['GL-TOLD', 'a flip waits for the auth server', 'public.hr_gm_factor_words(uuid[])', "exception when others then return '';", ''],
  ['GL-TOLD', 'a dead channel stops the unlock', FN.tell, 'exception when others then return null;', ''],
];

async function runArms(db, M, only) {
  const out = {};
  for (const name of Object.keys(ARMS)) {
    if (only && !only.includes(name)) continue;
    try {
      out[name] = await inTx(db, async () => {
        for (const u of [GM, ...UIDS.slice(0, 4)]) await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
        await db.query(`insert into public.hr_gm_accounts (user_id, note) values ($1, 'gm-lock guard') on conflict do nothing`, [GM]);
        await gmSignIn(db, GM); await gmSignIn(db, GM, OTHER);
        return ARMS[name](db, M);
      });
    } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 400)]; }
  }
  return out;
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  await H.pinDice(db);
  await (await import('./_off-scale.mjs')).offScale(db, ['meadowbrook_thicket']);
  const M = { ...(await H.loadEdge(ROOT)), root: ROOT };
  const pick = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
  let red = 0;
  if (MUTATE) {
    for (const [arm, name, fn, find, put] of MUTANTS.filter((m) => !pick.length || pick.includes(m[0]))) {
      const trigger = /^trigger (\w+)$/.exec(fn);
      const def = trigger ? String(await one(db, 'select pg_get_triggerdef(oid) from pg_trigger where tgname = $1', [trigger[1]])).replace('CREATE TRIGGER', 'CREATE OR REPLACE TRIGGER')
        : String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replace(/\r/g, '');
      if (!def.includes(find)) { console.error('✗ mutant "' + name + '": anchor not found in ' + fn); red++; continue; }
      await db.exec(def.split(find).join(put));
      let p;
      try { p = ((await runArms(db, M, [arm]))[arm] || [])[0]; } finally { await db.exec(def); }
      if (!p || /^threw|HARNESS/.test(p)) { console.error('✗ ' + arm + (p ? ' broke on: ' + name + ' (' + p + ')' : ' stayed GREEN on: ' + name)); red++; } else console.log('✓ ' + arm + ' goes red on: ' + name + '  (' + p.slice(0, 110) + ')');
    }
    console.log(red ? 'gm-lock --mutate: ' + red + ' mutant(s) survived' : 'gm-lock --mutate: every mutant killed');
    process.exit(red ? 1 : 0);
  }
  for (const [name, problems] of Object.entries(await runArms(db, M, pick.length ? pick : null))) {
    if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); } else console.log('✓ ' + name);
  }
  console.log(red ? 'gm-lock: ' + red + ' arm(s) red' : 'gm-lock: all arms green');
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
