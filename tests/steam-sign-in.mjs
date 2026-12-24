#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════
// tests/steam-sign-in.mjs — STEAM SAYS WHO IT IS, ONCE; ONE STEAM ACCOUNT IS ONE PLAYER; AND WHILE THE SWITCH IS OFF NOTHING HAPPENS
//   (supabase/functions/steam-sign-in, 2520-steam-sign-in.sql, src/data/steam-sign-in.js; lane/steam-1217, 2026-12-17; S-370).
//
//   node tests/steam-sign-in.mjs            the guard (every arm)
//   node tests/steam-sign-in.mjs --mutate   the proof: each planted break (in a copy of the function, or in the live SQL body) turns its arm red
//
// mutant-anchors: supabase/functions/steam-sign-in/door.js supabase/functions/steam-sign-in/steam-web.js supabase/functions/steam-sign-in/session.js supabase/migrations/2520-steam-sign-in.sql src/data/steam-sign-in.js
// mutant-writes-tree: no — a function mutant is a copy of the function in a temp folder; a SQL mutant is a live body in the booted replay
// ci-step: db-replay-16 | Steam sign-in - Steam names the player, a ticket works once, one account each way, dark while the switch is off (2520)
// ci-run: node tests/steam-sign-in.mjs
// ci-run: node tools/mutant-gate.mjs node tests/steam-sign-in.mjs --mutate
//
// THE MEASURE: the shipped door.js answering real Requests, over the replayed chain (PGlite, as hr_engine), a FAKE STEAM and a FAKE AUTH
// SERVER, both real HTTP servers on 127.0.0.1. Nothing here talks to Steam or Supabase, and no key in it is real. The fake auth server
// spends the one-time token the way GoTrue v2.199 does (by auth.one_time_tokens and users.recovery_sent_at), read from its source.
//   SI-OFF      switch off: every op is `off` with its code, Steam is never asked, the auth server neither, no row written anywhere
//   SI-SETUP    switch on but no key, or the App ID still the placeholder: `not_configured` with its code, Steam never asked
//   SI-ASK      Steam is asked the two documented questions for our app and our identity, the key in a header and never in a URL
//   SI-FORGED   a Steam ID, a name or an account in the body is never read; a malformed ticket reaches neither Steam nor the database;
//               another app's ticket, another identity's, and every odd answer from Steam sign nobody in
//   SI-OWN      not owned, not for good (a free weekend), or somebody else's copy (Family Sharing): `not_owned`, nothing written
//   SI-NEW      a Steam account nobody knows is `unlinked` and makes nothing; `create` makes one account with no email; signing in again, or
//               creating again, is the same account
//   SI-REPLAY   a ticket Steam would still vouch for works once: the second use, by anyone, is `ticket_used`
//   SI-LINK     linking needs the player's own session, opened with a password in the last ten minutes; then the Steam account signs in as
//               that account; a second Steam account for it, and the same one for another account, are refused
//   SI-BAN      a banned account (ours, or the auth server's banned_until), a Game Master's, and a Steam account banned from the game: refused
//   SI-DEMO     the free demo: shut by its own switch while the full game's sign-in is open; a demo ticket is checked against the demo's App ID and one
//               app's ticket never opens the other; ownership isn't asked; `create` marks the account made_by_demo, and only the full game's sign-in
//               sets game_at, once; an account made by email is never marked
//   SI-CLOSED   the closed game admits only its list and makes nobody; sign-ups closed makes nobody
//   SI-SOME     switch on for named accounts: they link and sign in, others are `off`, nobody creates
//   SI-DOWN     Steam erroring, limiting us, hanging up or talking nonsense is `steam_down`; refusing our key is `not_configured`; the auth
//               server refusing the token is `failed`; nobody is signed in and no ticket is spent by Steam's trouble
//   SI-RATE     twenty sign-ins a minute from one network, then `rate_limited` before Steam is asked; another network still gets in. The question
//               (status) is counted apart, a network's own: any number of networks asking it leaves the sign-ins of everybody else alone
//   SI-DAY      a network's day: 500 sign-ins, and 30 tickets Steam refused, then `day_limited` before Steam is asked; the next day starts afresh.
//               The calls asked of Steam are counted, one or two a sign-in, and half of Steam's day leaves one alert
//   SI-QUIET    nothing the function logs or answers holds the key, a ticket, a Steam ID or an address
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// THE REAL STEAM: the two answers are Valve's documented fields and the shape its Web API is known to send; Valve publishes no schema, and
// nothing here has seen a live answer (that needs our App ID and key). Anything unexpected is a refusal, so the risk is a sign-in that
// never works, not one that lets a stranger in. THE REAL AUTH SERVER: redeeming the token is proven against a stand-in. TRUE CONCURRENCY:
// PGlite is one backend; two presses of one ticket are the lock and the unique key's job.
// ══════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';

const FN = 'supabase/functions/steam-sign-in/';
const FILES = [FN + 'door.js', FN + 'steam-web.js', FN + 'session.js', 'src/data/steam-sign-in.js'];
const VERB = 'public.hr_steam_sign_in(text,text,text,text,uuid,boolean,text)';
const DOOR = 'public.hr_steam_door(text,text,text)';
const { STEAM_TEXT } = await import(pathToFileURL(join(ROOT, 'src/data/text/steam.js')).href);
const DEMO = 999991;
const APP = 999990;                         // not a real app: the placeholder id is refused by design
const KEY = 'FAKEKEY' + randomBytes(12).toString('hex');
const PUB = 'sb_publishable_test';
const S1 = '76561198000000001', S2 = '76561198000000002', S3 = '76561200000000003';   // S3: past 7656120, which the newest accounts are nearing
const U = (n) => '000000c0-0000-4000-a000-00000012750' + n;
const { STEAM_PLACEHOLDER_APP_ID, isUnsetAppId, steamAppIdOf } = await import(pathToFileURL(join(ROOT, 'src/data/steam-sign-in.js')).href);

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => b64({ alg: 'ES256' }) + '.' + b64(claims) + '.c2ln';
const listen = (fn) => new Promise((res) => { const s = createServer(fn); s.listen(0, '127.0.0.1', () => res({ server: s, url: 'http://127.0.0.1:' + s.address().port })); });

/* ── THE FAKE STEAM ── it knows tickets (hex -> { app, identity, steamid, ... }) and answers as the partner Web API does. */
async function fakeSteam() {
  const w = { tickets: new Map(), asked: [], mode: null, who: (v) => v, owns: (v) => v };
  const { server, url } = await listen((req, res) => {
    const u = new URL(req.url, 'http://x');
    w.asked.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), key: req.headers['x-webapi-key'], raw: req.url });
    const say = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(typeof body === 'string' ? body : JSON.stringify(body));
    if (w.mode === 'hang') return req.socket.destroy();
    if (w.mode === 'nonsense') return say(200, '<html>maintenance</html>');
    if (typeof w.mode === 'number') return say(w.mode, '<html>' + w.mode + '</html>');
    if (req.headers['x-webapi-key'] !== KEY) return say(403, '<html>Forbidden</html>');
    if (u.pathname === '/ISteamUserAuth/AuthenticateUserTicket/v1/') {
      const t = w.tickets.get(u.searchParams.get('ticket'));
      const bad = (errorcode, errordesc) => say(200, { response: { error: { errorcode, errordesc } } });
      if (!t) return bad(101, 'Invalid ticket');
      if (String(t.app) !== u.searchParams.get('appid')) return bad(102, 'Ticket for other app');
      if (t.identity !== u.searchParams.get('identity')) return bad(101, 'Invalid ticket');
      return say(200, w.who({ response: { params: { result: 'OK', steamid: t.steamid, ownersteamid: t.owner || t.steamid, vacbanned: !!t.vac, publisherbanned: !!t.gameBanned } } }));
    }
    if (u.pathname === '/ISteamUser/CheckAppOwnership/v4/') {
      /* the ticket last asked about: the ownership question names only the Steam ID */
      const t = w.tickets.get(w.asked.filter((x) => x.q.ticket).at(-1).q.ticket);
      const o = t.own || {};
      return say(200, w.owns({ appownership: { ownsapp: o.owns !== false, permanent: o.permanent !== false, timestamp: '2026-12-17T00:00:00Z', ownersteamid: t.owner || t.steamid, sitelicense: false, result: 'OK' } }));
    }
    return say(404, '{}');
  });
  w.url = url;
  w.close = () => server.close();
  w.ticket = (steamid, o = {}) => { const hex = randomBytes(120).toString('hex'); w.tickets.set(hex, { app: APP, identity: 'hearthrise-signin', steamid, ...o }); return hex; };
  return w;
}

/* ── THE FAKE AUTH SERVER ── /verify spends the one-time token as GoTrue v2.199 does; /user vouches for the tokens it is told of. */
async function fakeAuth(db) {
  const w = { tokens: new Map(), refuse: false };
  const { server, url } = await listen(async (req, res) => {
    const say = (code, body) => res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    let raw = '';
    for await (const c of req) raw += c;
    if (req.headers.apikey !== PUB) return say(401, { message: 'No API key' });
    if (req.url === '/auth/v1/user') {
      const t = (req.headers.authorization || '').replace('Bearer ', '');
      return w.tokens.has(t) ? say(200, { id: w.tokens.get(t) }) : say(403, { code: 'bad_jwt' });
    }
    if (req.url === '/auth/v1/verify') {
      const b = JSON.parse(raw);
      if (w.refuse || b.type !== 'magiclink') return say(403, { code: 'otp_expired' });
      const r = (await db.query("select t.user_id from auth.one_time_tokens t join auth.users u on u.id = t.user_id where t.token_type = 'recovery_token' and t.token_hash = $1 "
        + "and t.expires_at > now() and u.recovery_token = $1 and u.recovery_sent_at > now() - interval '1 hour' and (u.banned_until is null or u.banned_until <= now())", [b.token_hash])).rows[0];
      if (!r) return say(403, { code: 'otp_expired' });
      await db.query('delete from auth.one_time_tokens where user_id = $1', [r.user_id]);
      await db.query("update auth.users set recovery_token = '' where id = $1", [r.user_id]);
      return say(200, { access_token: jwt({ sub: r.user_id }), refresh_token: 'refresh-' + r.user_id, expires_in: 3600, user: { id: r.user_id } });
    }
    return say(404, {});
  });
  w.url = url;
  w.close = () => server.close();
  w.signedIn = (uid, o = {}) => { const t = jwt({ sub: o.sub || uid, amr: [{ method: o.method || 'password', timestamp: Math.floor(Date.now() / 1000) - (o.ago || 5) }] }); w.tokens.set(t, uid); return t; };
  return w;
}

/* ── THE FUNCTION, shipped or with one line broken ── */
const shipped = (await import(pathToFileURL(join(ROOT, FN + 'door.js')).href)).createSteamDoor;
async function brokenDoor(file, from, to) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-steam-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    for (const f of FILES) {
      let text = readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
      if (f === file) { if (text.split(from).length !== 2) throw new Error('HARNESS: ' + f + ' does not hold exactly one ' + JSON.stringify(from)); text = text.replace(from, () => to); }
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      writeFileSync(join(dir, f), text);
    }
    return (await import(pathToFileURL(join(dir, FN + 'door.js')).href)).createSteamDoor;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** A world: the door over one transaction of the replay (rolled back by the caller), its Steam, its auth server and what it said. */
function world(db, steam, auth, make) {
  const w = { env: { STEAM_WEB_API_KEY: KEY, SUPABASE_URL: auth.url, SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: PUB }) }, said: [], steam, auth, db, ip: '203.0.113.7', appIdOf: (app) => (app === 'demo' ? DEMO : APP) };
  const asEngine = async (sql, params) => {
    await db.query('savepoint si');
    try {
      await db.exec('set local role hr_engine');
      const r = (await db.query(sql, params)).rows[0].r;
      await db.exec('reset role');
      await db.query('release savepoint si');
      return r;
    } catch (e) { await db.query('rollback to savepoint si'); await db.exec('reset role'); w.dbError = String(e.message).split('\n')[0]; throw e; }
  };
  w.post = async (body, o = {}) => {
    const door = make({ env: (n) => w.env[n], fetch, steamApi: steam.url, appIdOf: w.appIdOf, log: (l) => w.said.push(l), db: {
      door: (ip, app, op) => asEngine('select public.hr_steam_door($1, $2, $3) as r', [ip, app, op]),
      decide: (op, sid, hash, ip, uid, vac, app) => asEngine('select public.hr_steam_sign_in($1, $2, $3, $4, $5::uuid, $6::boolean, $7) as r', [op, sid, hash, ip, uid, vac, app]) } });
    if (!o.keepRate) await db.query('delete from public.steam_door_rate');
    const res = await door(new Request('http://127.0.0.1/functions/v1/steam-sign-in', { method: o.method || 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': o.ip || w.ip, ...(o.token ? { authorization: 'Bearer ' + o.token } : {}) },
      ...(o.method === 'GET' ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) }));
    const j = JSON.parse(await res.text());
    w.said.push(JSON.stringify({ ok: j.ok, error: j.error }));
    /* every code the function answers has the client's own line (demo_closed is a game refusal too: src/data/refusal-words.js) */
    if (!j.ok && !['bad_request', 'method', 'unlinked', 'demo_closed'].includes(j.error) && !STEAM_TEXT['says_' + j.error]) throw new Error('no words for ' + j.error);
    return { status: res.status, ...j };
  };
  w.go = (op, steamid, o = {}) => w.post({ op, ticket: steam.ticket(steamid, { ...(o.app === 'demo' ? { app: DEMO } : {}), ...o.steam }), app: o.app }, o);
  w.scope = (scope, accounts = []) => db.query("update public.hr_feature_switches set scope = $1, accounts = $2::uuid[] where switch_id = 'steam_sign_in'", [scope, '{' + accounts.join(',') + '}']);
  w.flag = (key, on) => db.query('update public.hr_flags set enabled = $2 where key = $1', [key, on]);
  w.rows = async () => (await db.query("select (select count(*) from public.steam_links)::int links, (select count(*) from public.steam_sign_ins)::int journal, "
    + "(select count(*) from public.steam_door_rate)::int rate, (select count(*) from auth.users)::int users, (select count(*) from auth.one_time_tokens)::int tokens")).rows[0];
  w.player = async (n) => { await db.query('insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now()) on conflict (id) do nothing', [U(n), 'p' + n + '@example.test']); return U(n); };
  w.subOf = (r) => JSON.parse(Buffer.from(String(r.access_token || '.e30').split('.')[1], 'base64url')).sub;
  return w;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ARMS = {
  async 'SI-OFF'(w, no) {
    await w.scope('off');
    const token = w.auth.signedIn(await w.player(1));
    const before = await w.rows();
    for (const op of ['status', 'sign-in', 'create', 'link']) {
      const r = await w.go(op, S1, { token: op === 'link' ? token : undefined });
      if (r.ok || r.error !== 'off') no(op + ' answered ' + JSON.stringify(r));
    }
    if (w.steam.asked.length) no('Steam was asked ' + w.steam.asked.length + ' time(s)');
    /* the decision itself, were the door's check ever lost */
    const d = (await w.db.query('select public.hr_steam_sign_in($1, $2, $3, null, null, false, $4) as r', ['create', S1, 'a'.repeat(64), 'game'])).rows[0].r;
    if (d.error !== 'off') no('the decision answered ' + JSON.stringify(d.error || 'a session'));
    if (!same({ ...before, rate: 0 }, await w.rows())) no('a row was written: ' + JSON.stringify([before, await w.rows()]));
  },
  async 'SI-SETUP'(w, no) {
    const tries = [['no key', () => { w.env.STEAM_WEB_API_KEY = undefined; }], ['a blank key', () => { w.env.STEAM_WEB_API_KEY = '  '; }],
      ['the placeholder App ID', () => { w.env.STEAM_WEB_API_KEY = KEY; w.appIdOf = () => STEAM_PLACEHOLDER_APP_ID; }], ['no App ID', () => { w.appIdOf = () => 0; }]];
    if (isUnsetAppId(steamAppIdOf('game'))) tries.push(['the shipped App ID', () => { w.appIdOf = undefined; }]);
    for (const [what, set] of tries) {
      set();
      for (const op of ['status', 'sign-in', 'create']) {
        const r = await w.go(op, S1);
        if (r.error !== 'not_configured' || r.status !== 503) no(what + ', ' + op + ': ' + (r.error || 'ok'));
      }
    }
    if (w.steam.asked.length) no('Steam was asked ' + w.steam.asked.length + ' time(s)');
    if ((await w.rows()).journal) no('a ticket was spent');
  },
  async 'SI-ASK'(w, no) {
    const st = await w.post({ op: 'status' });
    if (!st.ok || w.steam.asked.length) no('status answered ' + JSON.stringify(st) + ' and asked Steam ' + w.steam.asked.length);
    await w.go('sign-in', S1);
    const [a, b] = w.steam.asked;
    if (!a || a.path !== '/ISteamUserAuth/AuthenticateUserTicket/v1/' || a.q.appid !== String(APP) || a.q.identity !== 'hearthrise-signin' || !w.steam.tickets.has(a.q.ticket)) no('the first question was ' + JSON.stringify(a && { path: a.path, q: Object.keys(a.q) }));
    if (!b || b.path !== '/ISteamUser/CheckAppOwnership/v4/' || b.q.steamid !== S1 || b.q.appid !== String(APP)) no('the second question was ' + JSON.stringify(b && b.path));
    for (const x of w.steam.asked) { if (x.key !== KEY) no('the key was not in its header'); if (x.raw.includes(KEY)) no('the key was in a URL'); }
  },
  async 'SI-FORGED'(w, no) {
    const victim = await w.player(1);
    await w.db.query('insert into public.steam_links (steam_id, user_id) values ($1, $2)', [S1, victim]);
    const ticket = w.steam.ticket(S2);
    const r = await w.post({ op: 'sign-in', ticket, steamid: S1, steam_id: S1, steamId: S1, user_id: victim, userId: victim, p_steam: S1, personaName: 'victim' });
    if (r.error !== 'unlinked') no('a body naming another Steam account answered ' + (r.error || 'a session for ' + w.subOf(r)));
    const asked = w.steam.asked.length, rows = await w.rows();
    for (const t of [undefined, null, '', 'zz', 'abc', 'AB12', 12, ['ab'], { toString: 'ab' }, 'ab'.repeat(2561), 'ab cd']) {
      const x = await w.post({ op: 'sign-in', ticket: t });
      if (x.error !== 'bad_request') no('ticket ' + String(JSON.stringify(t)).slice(0, 20) + ' answered ' + x.error);
    }
    for (const b of ['', '[]', 'null', '{', JSON.stringify({ op: 'sudo', ticket }), JSON.stringify({ op: 'sign-in', ticket: w.steam.ticket(S2), pad: 'x'.repeat(9000) })]) {
      const x = await w.post(b);
      if (x.error !== 'bad_request' || x.status !== 400) no('body ' + b.slice(0, 30) + ' answered ' + x.error);
    }
    const g = await w.post(null, { method: 'GET' });
    if (g.status !== 405) no('a GET answered ' + g.status);
    if (w.steam.asked.length !== asked || !same({ ...rows, rate: 0 }, { ...(await w.rows()), rate: 0 })) no('a malformed call reached Steam or the database');
    for (const [what, steam] of [['another app', { app: 480 }], ['another identity', { identity: 'another-service' }]]) {
      const x = await w.go('create', S2, { steam });
      if (x.error !== 'refused' || x.status !== 401) no(what + '\'s ticket answered ' + (x.error || 'a session'));
    }
    const unknown = await w.post({ op: 'create', ticket: 'ab'.repeat(120) });
    if (unknown.error !== 'refused') no('a ticket Steam never issued answered ' + (unknown.error || 'a session'));
    const replies = [['result not OK', (v) => { v.response.params.result = 'Fail'; return v; }], ['no Steam ID', (v) => { delete v.response.params.steamid; return v; }],
      ['a number for a Steam ID', (v) => { v.response.params.steamid = 76561198000000002; return v; }], ['a group\'s id', (v) => { v.response.params.steamid = '10358279100000000'; return v; }],
      ['a short id', (v) => { v.response.params.steamid = '7656119800000'; return v; }], ['an empty answer', () => ({})], ['params out of place', (v) => ({ error: v })]];
    for (const [what, f] of replies) { w.steam.who = f; const x = await w.go('create', S2); if (x.error !== 'refused') no(what + ' answered ' + (x.error || 'a session')); }
    w.steam.who = (v) => v;
    if ((await w.rows()).links !== 1) no('an account was made');
  },
  async 'SI-OWN'(w, no) {
    for (const [what, steam] of [['not owned', { own: { owns: false } }], ['a free weekend', { own: { permanent: false } }], ['Family Sharing', { owner: S2 }]]) {
      for (const op of ['sign-in', 'create']) {
        const r = await w.go(op, S1, { steam });
        if (r.error !== 'not_owned' || r.status !== 403) no(what + ', ' + op + ' answered ' + (r.error || 'a session'));
      }
    }
    w.steam.owns = (v) => { v.appownership.ownersteamid = S2; return v; };
    if ((await w.go('create', S1)).error !== 'not_owned') no('a copy owned by another account was taken');
    w.steam.owns = () => ({ appownership: {} });
    if ((await w.go('create', S1)).error !== 'steam_down') no('an ownership answer with nothing in it was not a refusal');
    const r = await w.rows();
    if (r.links || r.journal) no('a row was written: ' + JSON.stringify(r));
  },
  async 'SI-NEW'(w, no) {
    const before = await w.rows();
    const first = await w.go('sign-in', S3);
    if (first.error !== 'unlinked' || first.access_token) no('an unknown Steam account answered ' + (first.error || 'a session'));
    const mid = await w.rows();
    if (mid.users !== before.users || mid.links) no('an account was made without being asked for');
    const made = await w.go('create', S3);
    if (!made.ok || !made.created || !made.refresh_token) { no('create answered ' + (made.error || 'no new session') + ' ' + (w.dbError || '')); return; }
    const uid = w.subOf(made);
    const u = (await w.db.query('select * from auth.users where id = $1', [uid])).rows[0];
    if (!u || u.email !== null || u.role !== 'authenticated' || u.aud !== 'authenticated' || u.confirmation_token !== '' || u.email_change !== '' || !u.email_confirmed_at) no('the account is ' + JSON.stringify(u));
    if (!(await w.db.query('select 1 from public.profiles where id = $1', [uid])).rows.length) no('the account has no profile');
    const again = await w.go('sign-in', S3), twice = await w.go('create', S3);
    if (!again.ok || w.subOf(again) !== uid || again.created) no('signing in again answered ' + (again.error || 'another account'));
    if (!twice.ok || w.subOf(twice) !== uid || twice.created) no('creating again answered ' + (twice.error || 'another account'));
    const after = await w.rows();
    if (after.users !== before.users + 1 || after.links !== 1) no('one Steam account made ' + (after.users - before.users) + ' accounts, ' + after.links + ' links');
    if (after.tokens) no('a one-time token was left unspent');
  },
  async 'SI-REPLAY'(w, no) {
    const ticket = w.steam.ticket(S1);
    if (!(await w.post({ op: 'create', ticket })).ok) no('the first use failed');
    for (const [op, ip] of [['create', undefined], ['sign-in', '198.51.100.9']]) {
      const r = await w.post({ op, ticket }, { ip });
      if (r.error !== 'ticket_used' || r.status !== 401 || r.access_token) no('the second use (' + op + ') answered ' + (r.error || 'a session'));
    }
    /* a refusal spends it too: an `unlinked` ticket can't come back as a create */
    const t2 = w.steam.ticket(S2);
    await w.post({ op: 'sign-in', ticket: t2 });
    const r = await w.post({ op: 'create', ticket: t2 });
    if (r.error !== 'ticket_used') no('a ticket spent on unlinked came back and answered ' + (r.error || 'a session'));
    const kept = (await w.db.query('select ticket from public.steam_sign_ins where ticket is not null')).rows.map((x) => x.ticket);
    if (!same(kept, [ticket, t2].map((t) => createHash('sha256').update(t).digest('hex')))) no('the journal does not keep each ticket\'s hash, and only its hash');
  },
  async 'SI-LINK'(w, no) {
    const a = await w.player(1), b = await w.player(2);
    const t = w.auth.signedIn(a);
    const closed = [['no session', {}], ['a token the auth server does not know', { token: jwt({ sub: a, amr: [{ method: 'password', timestamp: Math.floor(Date.now() / 1000) }] }) }],
      ['a session an hour old', { token: w.auth.signedIn(a, { ago: 3600 }) }], ['a session opened by a link', { token: w.auth.signedIn(a, { method: 'otp' }) }],
      ['a token for somebody else', { token: w.auth.signedIn(a, { sub: b }) }]];
    for (const [what, o] of closed) {
      const r = await w.go('link', S1, o);
      if (r.error !== 'sign_in_again' || r.status !== 401) no(what + ' answered ' + (r.error || 'a link'));
    }
    if (w.steam.asked.length) no('Steam was asked before the player was known');
    const l = await w.go('link', S1, { token: t });
    if (!l.ok || !l.linked || l.access_token) no('the link answered ' + (l.error || 'more than a link'));
    const s = await w.go('sign-in', S1);
    if (!s.ok || w.subOf(s) !== a) no('the linked Steam account signed in as ' + (s.error || w.subOf(s)));
    if (!(await w.go('link', S1, { token: t })).ok) no('linking the same pair again failed');
    const two = await w.go('link', S2, { token: t }), other = await w.go('link', S1, { token: w.auth.signedIn(b) });
    if (two.error !== 'account_has_steam') no('a second Steam account for one player answered ' + (two.error || 'ok'));
    if (other.error !== 'steam_taken') no('one Steam account for a second player answered ' + (other.error || 'ok'));
    const rows = (await w.db.query('select steam_id, user_id from public.steam_links')).rows;
    if (!same(rows, [{ steam_id: S1, user_id: a }])) no('the links are ' + JSON.stringify(rows));
  },
  async 'SI-BAN'(w, no) {
    const a = await w.player(1), gm = await w.player(2), cold = await w.player(3);
    for (const [s, u] of [[S1, a], [S2, gm], [S3, cold]]) await w.db.query('insert into public.steam_links (steam_id, user_id) values ($1, $2)', [s, u]);
    if (!(await w.go('sign-in', S1)).ok) no('the account could not sign in before the ban');
    await w.db.query('insert into public.hr_bans (user_id) values ($1)', [a]);
    for (const op of ['sign-in', 'create']) { const r = await w.go(op, S1); if (r.error !== 'banned' || r.status !== 403) no('a banned account, ' + op + ': ' + (r.error || 'a session')); }
    await w.db.query("update auth.users set banned_until = now() + interval '1 day' where id = $1", [cold]);
    if ((await w.go('sign-in', S3)).error !== 'banned') no('an account the auth server banned was not told so');
    await w.db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'steam-sign-in test') on conflict do nothing", [gm]);
    if ((await w.go('sign-in', S2)).error !== 'email_only') no('a Game Master signed in with Steam');
    await w.db.query('delete from public.steam_links where user_id = $1', [gm]);
    if ((await w.go('link', S2, { token: w.auth.signedIn(gm) })).error !== 'email_only') no('a Game Master linked a Steam account');
    const g = await w.go('create', S2, { steam: { gameBanned: true } });
    if (g.error !== 'steam_banned') no('a Steam account banned from the game answered ' + (g.error || 'a session'));
    if ((await w.rows()).tokens) no('a refused account was left a token');
  },
  async 'SI-DEMO'(w, no) {
    const demo = { app: 'demo' };
    const link = async (s) => (await w.db.query('select user_id, made_by_demo, game_at from public.steam_links where steam_id = $1', [s])).rows[0];
    await w.flag('steam_demo', false);
    for (const op of ['status', 'sign-in', 'create']) { const r = await w.go(op, S1, demo); if (r.error !== 'demo_closed') no('the demo with its switch off, ' + op + ': ' + (r.error || 'ok')); }
    const d = (await w.db.query("select public.hr_steam_sign_in('create', $1, $2, null, null, false, 'demo') as r", [S1, 'b'.repeat(64)])).rows[0].r;
    if (d.error !== 'demo_closed') no('the decision let the demo in with its switch off');
    if (w.steam.asked.length) no('Steam was asked while the demo was shut');
    if (!(await w.post({ op: 'status' })).ok) no('the demo\'s switch shut the full game');
    await w.flag('steam_demo', true);
    if ((await w.post({ op: 'status', app: 'other' })).error !== 'bad_request') no('an app of any name was taken');
    if ((await w.go('create', S1, { app: 'demo', steam: { app: APP } })).error !== 'refused') no('a full game ticket opened the demo');
    if ((await w.go('create', S1, { steam: { app: DEMO } })).error !== 'refused') no('a demo ticket opened the full game');
    const made = await w.go('create', S1, { app: 'demo', steam: { own: { owns: false, permanent: false } } });
    if (!made.ok || !made.created) { no('the demo made no account: ' + made.error); return; }
    if (w.steam.asked.some((x) => /CheckAppOwnership/.test(x.path) && x.q.appid === String(DEMO))) no('ownership of the free demo was asked');
    let l = await link(S1);
    if (!l || !l.made_by_demo || l.game_at) no('the demo\'s account is ' + JSON.stringify(l));
    if (!(await w.go('sign-in', S1, demo)).ok || (await link(S1)).game_at) no('the demo signing in again counted as the full game');
    if ((await w.go('sign-in', S1, { steam: { own: { permanent: false } } })).error !== 'not_owned' || (await link(S1)).game_at) no('a copy not bought counted as the full game');
    const full = await w.go('sign-in', S1);
    l = await link(S1);
    if (!full.ok || w.subOf(full) !== w.subOf(made) || !l.game_at || !l.made_by_demo) no('the full game answered ' + (full.error || 'another account') + ', the link ' + JSON.stringify(l));
    if (!(await w.go('sign-in', S1, demo)).ok || !(await link(S1)).game_at) no('the demo took the full game back');
    const a = await w.player(1);
    if (!(await w.go('link', S2, { app: 'demo', token: w.auth.signedIn(a) })).ok || (await link(S2)).made_by_demo) no('an account made by email was marked as the demo\'s');
    const kept = (await w.db.query('select app, op, result from public.steam_sign_ins order by id')).rows.map((x) => x.app + ' ' + x.op + ' ' + x.result);
    if (!kept.includes('demo create created') || !kept.includes('game sign-in signed_in')) no('the journal reads ' + JSON.stringify(kept));
  },
  async 'SI-CLOSED'(w, no) {
    const a = await w.player(1);
    await w.db.query('insert into public.steam_links (steam_id, user_id) values ($1, $2)', [S1, a]);
    await w.flag('closed_mode', true);
    const before = await w.rows();
    for (const [op, s] of [['sign-in', S1], ['create', S2]]) { const r = await w.go(op, s); if (r.error !== 'closed') no('closed game, ' + op + ': ' + (r.error || 'a session')); }
    if ((await w.rows()).users !== before.users) no('the closed game made an account');
    await w.db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'steam-sign-in test')", [a]);
    if (!(await w.go('sign-in', S1)).ok) no('an account on the list was refused');
    await w.flag('closed_mode', false);
    /* the sign-up gate: PGlite's session is `postgres`, the gate's operator bypass, so the gate's own force makes it judge */
    await w.db.query("select set_config('hearthrise.invite_gate_force', 'yes', true)");
    await w.db.query("update public.hr_settings set value = 'on' where key = 'beta_gate'");
    const r = await w.go('create', S2);
    if (r.error !== 'sign_ups_closed') no('closed sign-ups answered ' + (r.error || 'a session') + ' ' + (w.dbError || ''));
    const after = await w.rows();
    if (after.users !== before.users || after.links !== 1) no('closed sign-ups made an account');
  },
  async 'SI-SOME'(w, no) {
    const a = await w.player(1), b = await w.player(2);
    await w.scope('accounts', [a]);
    const ok = await w.go('link', S1, { token: w.auth.signedIn(a) }), s = await w.go('sign-in', S1);
    if (!ok.ok || !s.ok) no('a named account: link ' + (ok.error || 'ok') + ', sign in ' + (s.error || 'ok'));
    if ((await w.go('link', S2, { token: w.auth.signedIn(b) })).error !== 'off') no('an account not named was linked');
    const users = (await w.rows()).users;
    if ((await w.go('create', S2)).error !== 'off' || (await w.rows()).users !== users) no('an account was made while the switch names accounts');
    await w.scope('accounts', [b]);
    if ((await w.go('sign-in', S1)).error !== 'off') no('an account no longer named signed in');
  },
  async 'SI-DOWN'(w, no) {
    const before = await w.rows();
    for (const [mode, want] of [[500, 'steam_down'], [503, 'steam_down'], [429, 'steam_down'], ['hang', 'steam_down'], ['nonsense', 'steam_down'], [403, 'not_configured'], [401, 'not_configured'], [400, 'refused']]) {
      w.steam.mode = mode;
      const r = await w.go('create', S1);
      if (r.error !== want) no('Steam answering ' + mode + ' is ' + (r.error || 'a session'));
    }
    w.steam.mode = null;
    const now = await w.rows();
    if (now.users !== before.users || now.journal || now.links) no('Steam\'s trouble wrote a row');
    w.auth.refuse = true;
    const r = await w.go('create', S1);
    if (r.error !== 'failed' || r.access_token) no('the auth server refusing answered ' + (r.error || 'a session'));
    w.auth.refuse = false;
    if (!(await w.go('sign-in', S1)).ok) no('the next sign-in did not work');
    w.env.SUPABASE_URL = 'http://127.0.0.1:1';
    if ((await w.go('sign-in', S1)).error !== 'failed') no('no auth server at all was not a refusal');
  },
  async 'SI-RATE'(w, no) {
    const knock = (op, ip) => w.post(op === 'status' ? { op } : { op, ticket: w.steam.ticket(S1) }, { keepRate: true, ...(ip ? { ip } : {}) });
    const limited = (r) => r.error === 'rate_limited';
    await w.db.query('delete from public.steam_door_rate');
    for (const op of ['status', 'sign-in']) {
      let got = 0;
      for (let i = 0; i < 25; i++) { const r = await knock(op); if (!limited(r)) got++; else if (r.status !== 429) no(op + ' ' + i + ' answered ' + r.status); }
      if (got !== 20) no(got + ' of 25 times ' + op + ' from one network got in');   // now() is the arm's own transaction's, so it is all one minute
    }
    const asked = w.steam.asked.length;
    if (!limited(await knock('sign-in')) || w.steam.asked.length !== asked) no('past the limit Steam was asked again');
    if (limited(await knock('sign-in', '198.51.100.77'))) no('another network was shut out too');
    /* everybody's: the question never counts to it, and a busy launch stays far under it */
    const all = () => w.db.query("select n from public.steam_door_rate where bucket = 'all'").then((r) => (r.rows[0] || { n: 0 }).n);
    const before = await all();
    for (let i = 0; i < 40; i++) await knock('status', '203.0.113.' + i);
    if (await all() !== before) no('asking if Steam is open used up the sign-ins');
    await w.db.query("update public.steam_door_rate set n = 2000 where bucket = 'all'");
    if (limited(await knock('sign-in', '198.51.100.79'))) no('two thousand sign-ins a minute shut the door');
    await w.db.query("update public.steam_door_rate set n = 3000 where bucket = 'all'");
    if (!limited(await knock('sign-in', '198.51.100.78'))) no('the whole door has no limit');
    if (limited(await knock('status', '198.51.100.78'))) no('a full door will not say if it is open');
    await w.db.query("update public.steam_door_rate set minute = minute - interval '1 minute'");
    if (limited(await knock('sign-in'))) no('the next minute does not start afresh');
  },
  async 'SI-DAY'(w, no) {
    const N = '198.51.100.90', M = '198.51.100.91', q = (s, p = []) => w.db.query(s, p).then((r) => r.rows);
    const knock = (ip, o = {}) => w.go(o.op || 'sign-in', S1, { keepRate: true, ip, ...o });
    const minute = () => q("delete from public.steam_door_rate where bucket not like 'day:%'");
    const bad = (ip) => w.post({ op: 'sign-in', ticket: randomBytes(120).toString('hex') }, { keepRate: true, ip });
    const calls = async () => ((await q("select n from public.steam_door_rate where bucket = 'day:all'"))[0] || { n: 0 }).n;
    const alerts = () => q("select severity, detail from public.maintenance_alerts where source = 'steam'");
    await w.flag('steam_demo', true);
    await q('delete from public.steam_door_rate');
    /* the calls: the game asks Steam twice, the demo once, the status question never */
    await knock(N); if (await calls() !== 2) no('a sign-in to the game counted ' + await calls() + ' calls');
    await knock(N, { app: 'demo' }); if (await calls() !== 3) no('a sign-in to the demo did not count one call');
    await w.post({ op: 'status' }, { keepRate: true, ip: N }); if (await calls() !== 3) no('the question counted as a call');
    /* refused tickets */
    for (let i = 0; i < 30; i++) { if (i % 15 === 0) await minute(); const r = await bad(N); if (r.error !== 'refused') no('refused ticket ' + i + ' answered ' + r.error); }
    await minute();
    let asked = w.steam.asked.length, r = await knock(N);
    if (r.error !== 'day_limited' || r.status !== 429 || w.steam.asked.length !== asked) no('after thirty refused tickets a network still asks Steam: ' + JSON.stringify(r));
    if ((await knock(M)).error === 'day_limited') no('another network was shut out too');
    /* the handover note's own way to raise it (docs/handover/steam-demo.md) lets that network back in at once */
    const raise = /```sql\n([\s\S]*?)```/.exec(readFileSync(join(ROOT, 'docs/handover/steam-demo.md'), 'utf8'));
    await q('savepoint raise');
    await w.db.exec(raise[1]);
    if ((await knock(N)).error === 'day_limited') no('the handover note does not raise the limit');
    await q('rollback to savepoint raise');
    /* the sweep on a new minute keeps the day, and drops the days gone by */
    await q("insert into public.steam_door_rate (bucket, minute, n) values ('day:net:old', public.hr_utc_day_start(now()) - interval '1 day', 9)");
    await minute(); await knock(M);
    if ((await q("select 1 from public.steam_door_rate where bucket = 'day:net:old'")).length) no('yesterday\'s count is kept for ever');
    if ((await knock(N)).error !== 'day_limited') no('the sweep forgot the day');
    await q("update public.steam_door_rate set minute = minute - interval '1 day' where bucket like 'day:%'");
    await minute();
    if ((await knock(N)).error === 'day_limited') no('the next day does not start afresh');
    /* sign-ins */
    await q("update public.steam_door_rate set n = 499 where bucket like 'day:net:%'");
    await minute();
    if ((await knock(N)).error === 'day_limited') no('the five hundredth sign-in of a day was refused');
    asked = w.steam.asked.length;
    if ((await knock(N)).error !== 'day_limited' || w.steam.asked.length !== asked) no('a network has no limit a day');
    /* half of Steam's day, told once */
    if ((await alerts()).length) no('an ordinary day left an alert');
    await q('delete from public.steam_door_rate');
    await knock(N);
    await q("update public.steam_door_rate set n = 49999 where bucket = 'day:all'");
    await knock(N); await knock(N);
    const a = await alerts();
    if (a.length !== 1 || a[0].severity !== 'warn' || a[0].detail.calls !== 50001) no('half of Steam\'s day left ' + JSON.stringify(a));
  },
  async 'SI-QUIET'(w, no) {
    await w.go('create', S1);
    await w.go('create', S1, { steam: { own: { owns: false } } });
    for (const m of [500, 403, 'hang']) { w.steam.mode = m; await w.go('sign-in', S1); }
    w.steam.mode = null;
    w.env.SUPABASE_URL = 'http://127.0.0.1:1';
    await w.go('sign-in', S1);
    const all = w.said.join('\n'), kept = JSON.stringify((await w.db.query('select * from public.steam_sign_ins')).rows);
    for (const [what, v] of [['the key', KEY], ['a Steam ID', S1], ['an address', w.ip], ...[...w.steam.tickets.keys()].map((t) => ['a ticket', t])]) {
      if (all.includes(v)) no('a log or an answer holds ' + what);
      if (what !== 'a Steam ID' && kept.includes(v)) no('the journal holds ' + what);
    }
    if (!/steam-sign-in\] not_owned/.test(all)) no('a refusal is not logged by its code');
  },
};

/** Run the named arms, each in a transaction rolled back. `plant(db)`: a SQL mutant; `make`: the door. @returns {Promise<string[]>} the reds */
async function run(db, names, { make = shipped, plant } = {}) {
  const reds = [];
  for (const name of names) {
    const steam = await fakeSteam(), auth = await fakeAuth(db);
    await db.query('begin');
    try {
      if (plant) await plant(db);
      const w = world(db, steam, auth, make);
      await w.scope('everyone');
      await w.flag('closed_mode', false);
      await ARMS[name](w, (m) => reds.push(name + ' ' + m));
    } finally { await db.query('rollback'); steam.close(); auth.close(); }
  }
  return reds;
}

const inBody = (sig, from, to) => async (db) => {
  const def = (await db.query('select pg_get_functiondef($1::regprocedure) d', [sig])).rows[0].d.replace(/\r\n/g, '\n');
  if (def.split(from).length !== 2) throw new Error('HARNESS: ' + sig + ' does not hold exactly one ' + JSON.stringify(from));
  await db.exec(def.replace(from, () => to));
};
const js = (file, from, to) => ({ file: FN + file, from, to });
const MUTANTS = [
  ['SI-OFF', 'the door ignores the switch', { sql: inBody(DOOR, " and f.scope <> 'off'", '') }],
  ['SI-OFF', 'the decision ignores the switch', { sql: inBody(VERB, "if coalesce(v_scope, 'off') = 'off' then", 'if false then') }],
  ['SI-OFF', 'Steam is asked before the door', { js: js('door.js', 'const door = await o.db.door(ip, app, op);', "await askSteam({ fetch: o.fetch, base: o.steamApi, key: 'x', appId: 1, identity: '', timeoutMs: 1000 }, body.ticket || 'ab'); const door = await o.db.door(ip, app);") }],
  ['SI-SETUP', 'a missing key goes on', { js: js('door.js', '!key || ', '') }],
  ['SI-SETUP', 'an unset App ID goes on', { js: js('door.js', 'isUnsetAppId(appId) || ', '') }],
  ['SI-ASK', 'the key travels in the URL', { js: js('steam-web.js', 'const url = new URL(path, o.base);', "const url = new URL(path, o.base); url.searchParams.set('key', o.key);") }],
  ['SI-ASK', 'the identity is not sent', { js: js('steam-web.js', ', identity: o.identity }', ' }') }],
  ['SI-FORGED', 'the client names its Steam ID', { js: js('door.js', 'await o.db.decide(op, steam.steamId,', 'await o.db.decide(op, body.steamid || steam.steamId,') }],
  ['SI-FORGED', 'any text is a ticket', { js: js('door.js', '!isTicket(body.ticket)', '!body.ticket') }],
  ['SI-FORGED', 'no body cap', { js: js('door.js', 'n > MAX_BODY_BYTES', 'n > 1e9') }],
  ['SI-FORGED', 'the result is not read', { js: js('steam-web.js', "p.result !== 'OK' || ", '') }],
  ['SI-FORGED', 'any text is a Steam ID', { js: js('steam-web.js', '!isSteamId(p.steamid)', 'false') }],
  ['SI-OWN', 'ownership is not read', { js: js('steam-web.js', 'a.ownsapp !== true || ', '') }],
  ['SI-OWN', 'a free weekend counts', { js: js('steam-web.js', 'a.permanent !== true || ', '') }],
  ['SI-OWN', 'a borrowed copy counts', { js: js('steam-web.js', ' || a.ownersteamid !== p.steamid || p.ownersteamid !== p.steamid', '') }],
  ['SI-NEW', 'sign-in makes an account by itself', { sql: inBody(VERB, "elsif v_user is null and p_op = 'sign-in' then v_err := 'unlinked';", '') }],
  ['SI-NEW', 'a second create makes a second account', { sql: inBody(VERB, 'elsif v_user is null then', "elsif v_user is null or p_op = 'create' then delete from public.steam_links where steam_id = p_steam;") }],
  ['SI-REPLAY', 'a ticket works twice', { sql: inBody(VERB, 'if exists (select 1 from public.steam_sign_ins s where s.ticket = p_ticket) then', "p_ticket := encode(sha256(convert_to(p_ticket || gen_random_uuid(), 'utf8')), 'hex'); if false then") }],
  ['SI-REPLAY', 'the ticket itself is kept', { js: js('door.js', 'await sha256Hex(body.ticket)', 'body.ticket.slice(0, 64)') }],
  ['SI-LINK', 'an old session links', { js: js('door.js', '!who || !who.fresh', '!who') }],
  ['SI-LINK', 'the auth server is not asked', { js: js('session.js', "const u = await call(o, '/user', { headers: { apikey: o.apiKey, authorization: 'Bearer ' + m[1] } });", 'const u = JSON.parse(atob(m[2])); u.id = u.sub;') }],
  ['SI-LINK', 'a taken Steam account moves', { sql: inBody(VERB, "v_err := 'steam_taken';", 'delete from public.steam_links where steam_id = p_steam;') }],
  ['SI-LINK', 'a player takes a second Steam account', { sql: inBody(VERB, "v_err := 'account_has_steam';", 'delete from public.steam_links where user_id = p_user;') }],
  ['SI-BAN', 'our ban is not read', { sql: inBody(VERB, 'exists (select 1 from public.hr_bans b where b.user_id = v_user)\n       or ', '') }],
  ['SI-BAN', 'the auth server\'s ban is not read', { sql: inBody(VERB, ' and (u.banned_until is null or u.banned_until <= now())', '') }],
  ['SI-BAN', 'a Game Master signs in with Steam', { sql: inBody(VERB, "v_err := 'email_only';", 'null;') }],
  ['SI-BAN', 'a game ban on Steam is not read', { js: js('steam-web.js', "if (p.publisherbanned === true) return no('steam_banned');", '') }],
  ['SI-DEMO', 'the demo\'s switch is not read at the door', { sql: inBody(DOOR, "if p_app = 'demo' and", 'if false and') }],
  ['SI-DEMO', 'the demo\'s switch is not read at the decision', { sql: inBody(VERB, "if p_app = 'demo' and not", 'if false and not') }],
  ['SI-DEMO', 'every ticket is checked against the full game', { js: js('door.js', 'const appId = appIdOf(app);', "const appId = appIdOf('game');") }],
  ['SI-DEMO', 'the demo\'s account is not marked', { sql: inBody(VERB, "v_user, p_app = 'demo')", 'v_user, false)') }],
  ['SI-DEMO', 'the demo counts as the full game', { sql: inBody(VERB, "if v_err is null and p_app = 'game' then", 'if v_err is null then') }],
  ['SI-DEMO', 'the full game leaves no mark', { sql: inBody(VERB, "if v_err is null and p_app = 'game' then", 'if false then') }],
  ['SI-CLOSED', 'the closed game lets a linked account in', { sql: inBody(VERB, "elsif not public.hr_admitted(v_user) then v_err := 'closed';", '') }],
  ['SI-CLOSED', 'the closed game makes accounts', { sql: inBody(VERB, "then v_err := 'closed';\n    else", 'then v_user := gen_random_uuid(); insert into auth.users (id) values (v_user);\n    else') }],
  ['SI-CLOSED', 'the sign-up gate\'s refusal is an outage', { sql: inBody(VERB, "exception when raise_exception then v_user := null; v_err := 'sign_ups_closed';", "exception when division_by_zero then null;") }],
  ['SI-SOME', 'anyone creates while it is for named accounts', { sql: inBody(VERB, "if v_scope <> 'everyone' then v_err := 'off';\n    elsif", 'if') }],
  ['SI-SOME', 'the account\'s own switch is not read', { sql: inBody(VERB, "if not public.hr_feature_on('steam_sign_in', v_user) then", 'if false then') }],
  ['SI-DOWN', 'Steam down reads as refused', { js: js('steam-web.js', 'res.status === 429 || res.status >= 500', 'false') }],
  ['SI-DOWN', 'our key refused blames the player', { js: js('steam-web.js', 'res.status === 401 || res.status === 403', 'false') }],
  ['SI-DOWN', 'the session is not checked', { js: js('door.js', "return session ? { ok: true, created: d.created === true, ...session } : { error: 'failed' };", 'return { ok: true, ...session };') }],
  ['SI-RATE', 'no limit a network', { sql: inBody(DOOR, 'if v_n > c_net then', 'if false then') }],
  ['SI-RATE', 'no limit in all', { sql: inBody(DOOR, 'if v_n > c_all then', 'if false then') }],
  ['SI-RATE', 'the question is counted with the sign-ins', { sql: inBody(DOOR, "case when p_op = 'status' then 'ask:' else '' end", "''") }],
  ['SI-RATE', 'the question uses up everybody\'s sign-ins', { sql: inBody(DOOR, "if p_op = 'status' then return jsonb_build_object('ok', true); end if;", '') }],
  ['SI-RATE', 'the door does not say what is asked', { js: js('door.js', 'o.db.door(ip, app, op)', "o.db.door(ip, app, 'sign-in')") }],
  ['SI-DAY', 'a network has no limit a day', { sql: inBody(DOOR, 'if v_n > c_net_day then', 'if false then') }],
  ['SI-DAY', 'refused tickets are not held', { sql: inBody(DOOR, '>= c_bad_day then', '>= 100000 then') }],
  ['SI-DAY', 'a refused ticket is not counted', { js: js('door.js', "if (steam.error === 'refused') await", "if (false) await") }],
  ['SI-DAY', 'the sweep forgets the day', { sql: inBody(DOOR, "case when bucket like 'day:%' then v_day else v_min - interval '1 hour' end", 'v_min') }],
  ['SI-DAY', 'days gone by are kept', { sql: inBody(DOOR, "case when bucket like 'day:%' then v_day else v_min - interval '1 hour' end", "v_min - interval '9 days'") }],
  ['SI-DAY', 'the game counts one call', { sql: inBody(DOOR, "case when p_app = 'demo' then 1 else 2 end", '1') }],
  ['SI-DAY', 'nobody is told', { sql: inBody(DOOR, 'if v_n >= c_warn and v_n - v_calls < c_warn then', 'if false then') }],
  ['SI-QUIET', 'a refusal logs the ticket', { js: js('door.js', 'if (!steam.ok) return { error: steam.error };', 'if (!steam.ok) { log(body.ticket); return { error: steam.error }; }') }],
];

async function main() {
  const { db } = await bootReplay();
  const names = Object.keys(ARMS);
  const clean = await run(db, names);
  for (const r of clean) console.error('FAIL ' + r);
  if (!process.argv.includes('--mutate')) {
    if (!clean.length) console.log('ok   steam-sign-in: ' + names.length + ' arms green (a fake Steam and a fake auth server on 127.0.0.1; the real ones are never asked)');
    return clean.length ? 1 : 0;
  }
  if (clean.length) { console.error('HARNESS the clean run is red'); return 2; }
  const without = names.filter((n) => !MUTANTS.some((m) => m[0] === n));
  if (without.length) { console.error('HARNESS no mutant for ' + without.join(', ')); return 2; }
  let missed = 0;
  for (const [arm, what, m] of MUTANTS) {
    const reds = await run(db, [arm], { make: m.js ? await brokenDoor(m.js.file, m.js.from, m.js.to) : shipped, plant: m.sql });
    console.log((reds.length ? 'caught ' : 'MISSED ') + arm + ' ' + what + (reds.length ? '  -> ' + reds[0].slice(0, 140) : ''));
    if (!reds.length) missed++;
  }
  console.log('steam-sign-in: ' + (MUTANTS.length - missed) + '/' + MUTANTS.length + ' mutants caught');
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code;
  try { code = await main(); } catch (e) { console.error('HARNESS ' + ((e && e.stack) || e)); code = 2; }
  await closeReplays();
  process.exit(code);
}
