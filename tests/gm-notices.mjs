#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-notices.mjs — ANNOUNCE'S SERVER (supabase/migrations/2071-gm-notices.sql): only an unlocked Game Master speaks, the game and Discord are
// told the same thing, and a changed notice leaves one true post. The page and the players' countdown: tests/gm-notices-page.mjs.
//
//   node tests/gm-notices.mjs [--only=GN-DOOR,…]   the guard, on the replayed chain
//   node tests/gm-notices.mjs --mutate             every planted defect must turn its arm red
//
// Every call runs as PostgREST runs it: the subject, the request path, `set role authenticated` (or anon). Discord is a stub with pg_net's shape:
// net.sent holds what would leave, net._http_response what it answered.
//   GN-DOOR     ★ an ordinary player, one whose token claims to be staff, a Game Master whose session is locked, and anon: refused by each of the four
//               calls, nothing written, nothing sent; both tables and every helper are closed to every request role
//   GN-CODE     sending and moving take a new code each; a check, a cancel and "the server is back" never do
//   GN-RULES    the times, the lengths, one shutdown at once, three notices at most, words checked, English always; a check writes nothing; a used key is
//               no second notice and moves no other
//   GN-PING     ★ no @, no link and no < > gets to Discord; the post is sent with an empty allowed_mentions; {time} and {length} are the server's
//   GN-SECRET   ★ the address is in no table, log, alert, answer or line of chat; without one, or with one that is no webhook, a Discord notice is refused
//   GN-PLAYERS  every account reads the same notice and its instants, one that signs in later too; one for Discord alone is not in the game; canceled and over
//               are read for ten minutes; a notice comes down at its end
//   GN-LINES    System says it when sent, once at each of 60, 30, 15, 5 and 1 minutes, when moved, canceled and over; never one a moved time overtook
//   GN-POSTS    a move and an end post anew and delete the post before; a failed one is tried again five times, never past a 404, and then told
//   GN-SIGNIN   a new sign-in of the Game Master's account is told once, at the minute after it, with no id or address in the line; a player's is not, nor an old one;
//               where the auth server can't be read the minute's work goes on
//   GN-DEVICE   a new authenticator on the Game Master's account is told once, by name and date, when it is ready to use; a player's is not; with no channel it waits;
//               where the auth server can't be read the minute's work goes on
//   GN-LOG      each change is in the Game Master's log; the thirty-first of a day is refused, an end never is
//
// Exit: 0 green · 1 red · 2 harness.
// ci-step: db-replay-11 | Announce - Game Master only, no ping or link, the game and Discord agree, one post a notice
// ci-run: node tests/gm-notices.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-notices.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { gmClaims, gmPass } from './_gm-lock.mjs';

const MUTATE = process.argv.includes('--mutate');
const GM = '000000c9-0000-4000-8000-0000000e2071', P = '000000c9-0000-4000-8000-0000000e2072';
const HOOK = 'https://discord.com/api/webhooks/1234567890/SECRETTOKEN-abc_1';
const MIN = 60000, HOUR = 60 * MIN;
const POST = 'Taking the server down {time} for about {length}. Go get a snack.';
const js = (v) => JSON.stringify(v === undefined ? null : v), key = () => crypto.randomUUID(), iso = (ms) => (ms === null || ms === undefined ? null : new Date(ms).toISOString());
const one = async (db, sql, p) => { const r = (await db.query(sql, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };

/* One call as the API makes it. */
async function call(db, uid, sql, params, o = {}) {
  await db.query('savepoint gn_call');
  try {
    const claims = !uid ? '' : js({ ...(o.claims || (uid === GM ? (o.same ? gmClaims(uid) : await gmPass(db, uid)) : { sub: uid, role: 'authenticated' })), ...(o.more || {}) });
    await db.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true), set_config('request.path', $3, true)`, [uid || '', claims, '/rpc/' + /public\.(hr_[a-z0-9_]+)/.exec(sql)[1]]);
    await db.query('set local role ' + (o.role || 'authenticated'));
    const v = await one(db, sql, params);
    await db.query('reset role'); await db.query('release savepoint gn_call');
    return v;
  } catch (e) { await db.query('rollback to savepoint gn_call'); return { raised: String(e.message).split('\n')[0], code: e.code }; }
  finally { await db.query(`select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true), set_config('request.path', '', true)`); }
}
const who = (o) => (o.uid === undefined ? GM : o.uid);
const send = (db, n = {}, o = {}) => call(db, who(o), 'select public.hr_gm_notice_send($1, $2::jsonb, $3::timestamptz, $4::int, $5::boolean, $6, $7::boolean, $8::uuid)',
  [n.kind || 'shutdown', n.words === undefined ? null : js(n.words), iso(n.at), n.min === undefined ? 20 : n.min, n.game === undefined ? true : n.game, n.post === undefined ? null : n.post, n.check === true, n.idem === undefined ? key() : n.idem], o);
const move = (db, id, at, min, o = {}) => call(db, who(o), 'select public.hr_gm_notice_move($1::bigint, $2::timestamptz, $3::int, $4::uuid)', [id, iso(at), min, o.idem === undefined ? key() : o.idem], o);
const end = (db, id, o = {}) => call(db, who(o), 'select public.hr_gm_notice_end($1::bigint, $2::uuid)', [id, o.idem === undefined ? key() : o.idem], o);
const list = (db, o = {}) => call(db, who(o), 'select public.hr_gm_notice_list()', [], o);
const view = (db, uid = P) => one(db, 'select public.hr_notices_view($1::uuid, 0)', [uid]);
const clock = async (db) => Number(await one(db, 'select floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text'));
const count = (db, t = 'hr_gm_notices') => one(db, 'select count(*)::int from public.' + t);
const sent = async (db, method) => (await db.query('select id::int, method, url, body from net.sent where ($1::text is null or method = $1) order by id', [method || null])).rows;
const answer = (db, id, status, body) => db.query('insert into net._http_response (id, status_code, content) values ($1, $2, $3)', [id, status, body === undefined ? null : body]);
const relay = (db) => one(db, 'select hr_ops.notice_relay()');
const tick = (db, ms) => one(db, 'select public.hr_gm_notices_tick($1::timestamptz)', [iso(ms)]);
const hook = (db, v) => db.query(v === null ? "delete from vault.decrypted_secrets where name = 'hr_announce_discord_webhook'" : `insert into vault.decrypted_secrets (name, decrypted_secret) values ('hr_announce_discord_webhook', $1)
  on conflict (name) do update set decrypted_secret = excluded.decrypted_secret`, v === null ? [] : [v]);
/* System's lines of this feature, oldest first */
const lines = async (db) => (await db.query("select body from public.chat_messages where body ~ '^(server |announcement: )' order by ctid")).rows.map((r) => r.body);

const STUBS = `
  create schema if not exists vault; create schema if not exists net;
  create table if not exists vault.decrypted_secrets (name text primary key, decrypted_secret text);
  create table if not exists net.sent (id bigserial primary key, method text, url text, body jsonb);
  create table if not exists net._http_response (id bigint primary key, status_code int, timed_out boolean default false, content text, created timestamptz default now());
  create or replace function net.http_post(url text, body jsonb, params jsonb, headers jsonb, timeout_milliseconds integer) returns bigint language sql as $f$
    insert into net.sent (method, url, body) values ('POST', url, body) returning id $f$;
  create or replace function net.http_delete(url text, params jsonb, headers jsonb, timeout_milliseconds integer, body jsonb) returns bigint language sql as $f$
    insert into net.sent (method, url, body) values ('DELETE', url, body) returning id $f$;`;

const ARMS = {
  'GN-DOOR': async (db) => {
    const bad = [], at = (await clock(db)) + 2 * HOUR, k = key();
    const s = await send(db, { at, post: POST, idem: k });
    if (!s || s.ok !== true) return ['CONTROL: the Game Master was answered ' + js(s)];
    const id = s.notice.id, was = js([await count(db), await count(db, 'hr_gm_notice_posts'), (await sent(db)).length, await view(db)]);
    await db.query('delete from public.hr_gm_unlocks');
    for (const [name, o, want] of [['an ordinary player', { uid: P }, 'refused'], ['a player who says they are staff', { uid: P, more: { app_metadata: { role: 'admin' }, is_admin: true, aal: 'aal2' } }, 'refused'],
      ['a Game Master still locked', { claims: gmClaims(GM) }, 'gm_locked'], ['no account', { uid: null }, 'refused'], ['anon', { uid: null, role: 'anon' }, null]]) {
      for (const [verb, go] of [['list', () => list(db, o)], ['send', () => send(db, { at, kind: 'notice', words: { en: 'A word to all.' }, min: 60, post: 'Hi there.' }, o)], ['send again', () => send(db, { at, post: POST, idem: k }, o)],
        ['check', () => send(db, { at, check: true }, o)], ['move', () => move(db, id, at + HOUR, 30, o)], ['end', () => end(db, id, o)]]) {
        const r = await go();
        if (want ? !(r && r.ok === false && r.error === want) : !(r && r.code === '42501')) bad.push(name + ' was answered ' + js(r) + ' by ' + verb);
      }
    }
    if (js([await count(db), await count(db, 'hr_gm_notice_posts'), (await sent(db)).length, await view(db)]) !== was) bad.push('a refused ask wrote or sent something');
    for (const role of ['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick']) {
      if (!(await one(db, 'select exists (select 1 from pg_roles where rolname = $1)', [role]))) continue;
      const open = (await db.query(`select p.oid::regprocedure::text as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace where (p.proname ~ '^(hr_gm_notice|hr_notices_)' or (n.nspname = 'hr_ops' and p.proname ~ '^notice_'))
        and has_function_privilege($1, p.oid, 'execute')`, [role])).rows.map((r) => r.f).filter((f) => !(role === 'authenticated' && /^hr_gm_notice_(list|send|move|end)\(/.test(f)));
      const tables = (await db.query(`select c.relname from pg_class c where c.relname ~ '^hr_gm_notice' and c.relkind in ('r', 'S') and case c.relkind when 'S' then has_sequence_privilege($1, c.oid, 'usage,select,update')
        else has_table_privilege($1, c.oid, 'select,insert,update,delete,truncate') end`, [role])).rows.map((r) => r.relname);
      if (open.length || tables.length) bad.push(role + ' reaches ' + js(open.concat(tables)));
    }
    return bad;
  },
  'GN-CODE': async (db) => {
    const bad = [], at = (await clock(db)) + 2 * HOUR;
    const s = await send(db, { at });
    if (!s || s.ok !== true) return ['CONTROL: ' + js(s)];
    const id = s.notice.id, spent = { same: true };
    let r = await move(db, id, at + HOUR, 20, spent);
    if (!r || r.error !== 'gm_code') bad.push('a move on a spent code was answered ' + js(r));
    r = await send(db, { kind: 'notice', words: { en: 'A word to all.' }, min: 60 }, spent);
    if (!r || r.error !== 'gm_code') bad.push('a send on a spent code was answered ' + js(r));
    r = await send(db, { kind: 'notice', words: { en: 'A word to all.' }, min: 60, check: true }, spent);
    if (!r || r.ok !== true) bad.push('a check on a spent code was answered ' + js(r));
    r = await end(db, id, spent);
    if (!r || r.ok !== true || r.notice.state !== 'canceled') bad.push('a cancel on a spent code was answered ' + js(r));
    return bad;
  },
  'GN-RULES': async (db) => {
    const bad = [], now = await clock(db), at = now + 2 * HOUR, note = { kind: 'notice', words: { en: 'A word to all.' }, min: 60 };
    const no = async (what, n, want) => { const r = await send(db, { check: true, ...n }); if (!r || r.ok !== false || r.error !== want) bad.push(what + ' was answered ' + js(r) + ', not ' + want); };
    await no('a shutdown in the past', { at: now - MIN }, 'notice_past'); await no('one with no time', {}, 'notice_past'); await no('one fifteen days off', { at: now + 15 * 24 * HOUR }, 'notice_far');
    await no('one of no length', { at, min: 0 }, 'notice_length'); await no('one of two days', { at, min: 2880 }, 'notice_length'); await no('a notice of two minutes', { ...note, min: 2 }, 'notice_length');
    await no('a notice for nobody', { ...note, game: false }, 'notice_nowhere'); await no('a third kind', { ...note, kind: 'party' }, 'bad_notice');
    await no('a notice with no words', { ...note, words: null }, 'bad_words'); await no('a notice with no English', { ...note, words: { 'pl-PL': 'Dzień dobry.' } }, 'words_short');
    await no('a link in the game\'s words', { ...note, words: { en: 'See [[item:gold]] now.' } }, 'bad_marks');
    const seen = await send(db, { ...note, check: true });
    if (!seen.ok || await count(db) !== 0) bad.push('a check wrote a notice, or was answered ' + js(seen));
    if (bad.length) return bad;
    const k = key(), first = await send(db, { at, idem: k }), again = await send(db, { at, idem: k });
    if (!first || first.ok !== true || !again || again.ok !== true || await count(db) !== 1) bad.push('a repeat of one key was answered ' + js(again) + ' and there are ' + await count(db) + ' notices');
    await no('a second shutdown', { at: at + HOUR }, 'shutdown_up');
    const a = await send(db, note), b = await send(db, note), mk = key();
    if (!a.ok || !b.ok) bad.push('two notices beside a shutdown were answered ' + js([a, b]));
    await no('a fourth at once', note, 'too_many_notices');
    let r = await move(db, a.notice.id, at, 20);
    if (r.error !== 'no_notice') bad.push('a plain notice was moved: ' + js(r));
    r = await move(db, first.notice.id, at + HOUR, 20, { idem: mk });
    const other = await move(db, a.notice.id, at, 20, { idem: mk });
    if (!r.ok || other.error !== 'bad_idem') bad.push('a key used on one notice was answered on another: ' + js(other));
    const ek = key(); await end(db, a.notice.id, { idem: ek });
    if ((await end(db, b.notice.id, { idem: ek })).error !== 'bad_idem') bad.push('one key ended two notices');
    await db.query("update public.hr_gm_notices set starts_at = clock_timestamp() - interval '1 minute' where id = $1", [first.notice.id]);
    if ((await move(db, first.notice.id, at, 20)).error !== 'notice_begun') bad.push('a shutdown under way was moved');
    return bad;
  },
  'GN-PING': async (db) => {
    const bad = [], at = Math.floor(((await clock(db)) + 2 * HOUR) / MIN) * MIN;
    for (const [w, want] of [['@everyone down {time}', 'post_marks'], ['<@&12345> down {time}', 'post_marks'], ['down {time} https://evil.example', 'post_marks'], ['down {time} discord.gg/abc', 'post_marks'],
      ['down soon', 'post_no_time'], ['down {time} ' + 'x'.repeat(1500), 'post_long'], ['{time}'.repeat(200), 'post_long']]) {
      const r = await send(db, { at, post: w });
      if (!r || r.error !== want) bad.push(js(w.slice(0, 40)) + ' was answered ' + js(r) + ', not ' + want);
    }
    if ((await sent(db)).length) bad.push('a refused text was sent');
    const c = await send(db, { at, min: 90, post: POST, check: true }), s = await send(db, { at, min: 90, post: POST }), out = await sent(db, 'POST'), sec = at / 1000;
    const want = 'Taking the server down <t:' + sec + ':f> (<t:' + sec + ':R>) for about 1 hour 30 minutes. Go get a snack.';
    if (!s.ok || out.length !== 1 || out[0].body.content !== want) bad.push('Discord was sent ' + js(out) + ' for ' + js(s));
    if (c.post !== want) bad.push('the check showed ' + js(c.post));
    if (out[0] && js(out[0].body.allowed_mentions) !== '{"parse":[]}') bad.push('the post may ping: ' + js(out[0].body));
    return bad;
  },
  'GN-SECRET': async (db) => {
    const bad = [], at = (await clock(db)) + 2 * HOUR;
    for (const v of [null, 'https://evil.example/api/webhooks/1/x', HOOK + '/messages/1']) {
      await hook(db, v);
      const r = await send(db, { at, post: POST }), l = await list(db);
      if (r.error !== 'no_webhook' || l.discord_ready !== false) bad.push('with ' + (v ? 'an address that is no webhook' : 'no address') + ' a Discord notice was answered ' + js(r) + ', ready ' + js(l.discord_ready));
    }
    if (bad.length) return bad;
    await hook(db, HOOK);
    const s = await send(db, { at, post: POST }), l = await list(db);
    await answer(db, (await sent(db, 'POST'))[0].id, 404); await relay(db);
    const m = await end(db, s.notice.id);
    let dump = js([s, l, m, await list(db)]);
    for (const t of ['hr_gm_notices', 'hr_gm_notice_posts', 'hr_gm_log', 'maintenance_alerts', 'chat_messages']) dump += js((await db.query('select * from public.' + t)).rows);
    if (dump.includes('SECRETTOKEN') || dump.includes('webhooks/')) bad.push('the address is held where it can be read');
    if (l.discord_ready !== true || !(await sent(db))[0].url.startsWith(HOOK + '?wait=true')) bad.push('CONTROL: the address was not used');
    return bad;
  },
  'GN-PLAYERS': async (db) => {
    const bad = [], now = await clock(db), at = Math.floor((now + 2 * HOUR) / MIN) * MIN;
    if (await view(db) !== null) bad.push('with nothing up a player reads ' + js(await view(db)));
    const s = await send(db, { at, words: { en: 'New update going in.' } }), quiet = await send(db, { kind: 'notice', game: false, post: 'Just for Discord.', min: 60 });
    const v = await view(db);
    if (!quiet.ok || !v || v.length !== 1 || Date.parse(v[0].starts) !== at || Date.parse(v[0].until) !== at + 20 * MIN || v[0].state !== 'on' || v[0].words.en !== 'New update going in.') bad.push('a player reads ' + js(v));
    if (js(await view(db, null)) !== js(v) || js(await view(db, GM)) !== js(v)) bad.push('two accounts read different notices');
    if (!(await one(db, "select exists (select 1 from public.hr_state_sections where key = 'notices' and fn = 'hr_notices_view')"))) bad.push('the envelope carries no notices section');
    const c = await end(db, s.notice.id), gone = await view(db);
    if (!c.ok || !gone || gone[0].state !== 'canceled') bad.push('after a cancel a player reads ' + js(gone));
    await db.query("update public.hr_gm_notices set changed_at = changed_at - interval '11 minutes'");
    if (await view(db) !== null) bad.push('eleven minutes on a player still reads ' + js(await view(db)));
    const n = await send(db, { kind: 'notice', words: { en: 'A word to all.' }, min: 60 });
    if (((await view(db)) || []).length !== 1) bad.push('a notice is not read: ' + js(await view(db)));
    await db.query("update public.hr_gm_notices set starts_at = starts_at - interval '61 minutes' where id = $1", [n.notice.id]);
    if (await view(db) !== null) bad.push('a notice past its end is still read');
    return bad;
  },
  'GN-LINES': async (db) => {
    const bad = [], at = Math.floor(((await clock(db)) + 3 * HOUR) / MIN) * MIN, s = await send(db, { at, post: null });
    let n = (await lines(db)).length;
    if (n !== 1 || !/^server shutdown: \w+day \d+ \w+ at \d\d:\d\d UTC$/.test((await lines(db))[0])) return ['a new shutdown was said as ' + js(await lines(db))];
    const told = [];
    for (let left = 65; left > 0; left -= 1) { await tick(db, at - left * MIN + 1000); const now = (await lines(db)).length; if (now > n) told.push(left); n = now; }
    await tick(db, at - 30000); await tick(db, at + MIN);
    if (js(told) !== '[60,30,15,5,1]' || (await lines(db)).length !== n) bad.push('the reminders came at ' + js(told) + ' minutes, ' + ((await lines(db)).length - n) + ' more after');
    await move(db, s.notice.id, at + HOUR, 20); await end(db, s.notice.id);
    const t = (await clock(db)) + 20 * MIN, near = await send(db, { at: t });
    n = (await lines(db)).length; await tick(db, t - 19 * MIN);
    if ((await lines(db)).length !== n) bad.push('one sent 20 minutes ahead was said again at once');
    await db.query("update public.hr_gm_notices set starts_at = clock_timestamp() - interval '1 minute' where id = $1", [near.notice.id]);
    await end(db, near.notice.id); await send(db, { kind: 'notice', words: { en: 'A word to all.' }, min: 60 });
    const l = (await lines(db)).slice(6);
    if (l.length !== 5 || !l[0].startsWith('server shutdown moved: ') || l[1] !== 'server shutdown canceled' || !l[2].startsWith('server shutdown: ') || l[3] !== 'server online' || l[4] !== 'announcement: A word to all.') bad.push('the changes were said as ' + js(l));
    return bad;
  },
  'GN-POSTS': async (db) => {
    const bad = [], at = Math.floor(((await clock(db)) + 2 * HOUR) / MIN) * MIN, s = await send(db, { at, post: POST });
    let p = await sent(db, 'POST'); await answer(db, p[0].id, 200, '{"type":0,"id":"111222333","content":"x"}'); await relay(db); await relay(db);
    if (p.length !== 1 || (await sent(db)).length !== 1) bad.push('a post Discord took was sent again');
    await move(db, s.notice.id, at + HOUR, 45);
    p = await sent(db, 'POST');
    if (p.length !== 2 || !p[1].body.content.startsWith('New time. ') || !p[1].body.content.includes('<t:' + (at + HOUR) / 1000 + ':f>') || !p[1].body.content.includes('45 minutes')) bad.push('a move posted ' + js(p[1]));
    if ((await sent(db, 'DELETE')).length) bad.push('the old post was deleted before the new one was up');
    await answer(db, p[1].id, 200, '{"id":"444"}'); await relay(db); await relay(db);
    let d = await sent(db, 'DELETE');
    if (d.length !== 1 || d[0].url !== HOOK + '/messages/111222333') bad.push('a move deleted ' + js(d));
    await end(db, s.notice.id); p = await sent(db, 'POST'); await answer(db, p[2].id, 200, '{"id":"555"}'); await relay(db);
    d = await sent(db, 'DELETE');
    if (d.length !== 2 || !d[1].url.endsWith('/messages/444') || !/not taking the server down/.test(p[2].body.content)) bad.push('a cancel posted ' + js(p[2]) + ' and deleted ' + js(d));
    /* one Discord won't take */
    const n = await send(db, { kind: 'notice', game: false, post: 'Just for Discord.', min: 60 });
    for (let i = 0; i < 8; i++) { const x = (await sent(db, 'POST')).at(-1); await db.query('insert into net._http_response (id, status_code) values ($1, 503) on conflict do nothing', [x.id]); await relay(db); }
    if ((await sent(db, 'POST')).length !== 8) bad.push('a post Discord never took was sent ' + ((await sent(db, 'POST')).length - 3) + ' times');
    if (await one(db, 'select state from public.hr_gm_notice_posts where notice_id = $1', [n.notice.id]) !== 'failed' || !(await one(db, "select exists (select 1 from public.maintenance_alerts where ref like 'gm-notice-post:%')"))) bad.push('a post that failed was not told');
    await end(db, n.notice.id); await send(db, { kind: 'notice', game: false, post: 'Another.', min: 60 });
    await answer(db, (await sent(db, 'POST')).at(-1).id, 404); await relay(db); await relay(db);
    if ((await sent(db, 'POST')).length !== 9) bad.push('a 404 was tried again');
    return bad;
  },
  'GN-SIGNIN': async (db) => {
    const bad = [], told = async () => (await db.query("select severity, message from public.maintenance_alerts where source = 'gm' and ref like 'gm-signin:%'")).rows;
    await db.query("delete from public.maintenance_alerts where source = 'gm'"); await db.query('delete from auth.sessions');
    const enter = (u, ago) => db.query("insert into auth.sessions (id, user_id, aal, created_at) values (gen_random_uuid(), $1, 'aal1', now() - $2::interval)", [u, ago]);
    await enter(P, '20 seconds'); await enter(GM, '2 hours'); await tick(db, Date.now());
    if ((await told()).length) bad.push('a player or an old sign-in was told: ' + js(await told()));
    await enter(GM, '20 seconds'); await tick(db, Date.now()); await tick(db, Date.now() + 60000);
    const t = await told();
    if (t.length !== 1 || t[0].severity !== 'critical' || !/^A new sign-in on a Game Master account\./.test(t[0].message) || /[0-9a-f]{8}-|@/.test(t[0].message)) bad.push('a new sign-in was told as ' + js(t));
    const s = await send(db, { kind: 'shutdown', at: Date.now() + 50 * MIN, min: 20 });
    await db.query('alter table auth.sessions rename column created_at to made_at');
    const before = (await lines(db)).length; await db.query('update public.hr_gm_notices set told = 0'); await db.query('savepoint unread');
    try { await tick(db, Date.now() + MIN); } catch (e) { await db.query('rollback to savepoint unread'); return bad.concat('with the auth server unread the minute threw ' + e.message); }
    if (!s.ok || (await lines(db)).length !== before + 1) bad.push('with the auth server unread the minute said ' + js(await lines(db)));
    return bad;
  },
  'GN-DEVICE': async (db) => {
    const bad = [], told = async () => (await sent(db, 'POST')).map((r) => r.body.content).filter((x) => /new authenticator/.test(x));
    const add = (id, uid, name, status = 'verified') => db.query("insert into auth.mfa_factors (id, user_id, friendly_name, status, created_at) values ($1, $2, $3, $4, to_timestamp(1800000000))", [id, uid, name, status]);
    const [a, b] = [key(), key()], alarm = (v) => db.query("insert into vault.decrypted_secrets (name, decrypted_secret) values ('hr_alert_discord_webhook', $1) on conflict (name) do update set decrypted_secret = excluded.decrypted_secret", [v]);
    await db.query('delete from auth.mfa_factors'); await db.query("update public.hr_gm_lock set told = '{}'");
    await alarm('off'); await add(a, GM, 'Device 1'); await add(key(), P, 'A player'); await add(b, GM, 'Device 2', 'unverified');
    await tick(db, Date.now()); if ((await told()).length) bad.push('with no channel it told ' + js(await told()));
    await alarm(HOOK); await tick(db, Date.now()); await tick(db, Date.now() + MIN);
    let t = await told();
    if (t.length !== 1 || !/^Game Master: a new authenticator is on the account: "Device 1" added <t:1800000000:f>\. /.test(t[0])) bad.push('one set up was told as ' + js(t));
    /* begun long before, ready now: told now */
    await db.query("update auth.mfa_factors set status = 'verified' where id = $1", [b]); await tick(db, Date.now() + 2 * MIN); t = await told();
    if (t.length !== 2 || !/"Device 2"/.test(t[1])) bad.push('one finished later was told as ' + js(t));
    if (/[0-9a-f]{8}-|@/.test(js(t))) bad.push('a line holds an id or an address: ' + js(t));
    await db.query("update public.hr_gm_lock set told = '{}'"); await db.query('alter table auth.mfa_factors rename column status to state'); await db.query('savepoint unread');
    try { await tick(db, Date.now() + 3 * MIN); } catch (e) { await db.query('rollback to savepoint unread'); bad.push('with the auth server unread the minute threw ' + e.message); }
    return bad;
  },
  'GN-LOG': async (db) => {
    const bad = [], note = { kind: 'notice', words: { en: 'A word to all.' }, min: 60 };
    let last = null, id = null;
    for (let i = 0; i < 30; i++) { last = await send(db, note); if (!last.ok) return ['notice ' + (i + 1) + ' of the day was answered ' + js(last)]; id = last.notice.id; if (i < 29) await end(db, id); }
    await db.query('delete from public.hr_rate_counters');
    const over = await send(db, note), e = await end(db, id);
    if (over.error !== 'day_limit') bad.push('the thirty-first of a day was answered ' + js(over));
    if (!e.ok) bad.push('an end on a full day was answered ' + js(e));
    const log = (await db.query("select verb, outcome, count(*)::int as n from public.hr_gm_log where actor = $1 group by 1, 2 order by 1, 2", [GM])).rows;
    if (js(log) !== js([{ verb: 'notice_end', outcome: 'ok', n: 30 }, { verb: 'notice_send', outcome: 'ok', n: 30 }, { verb: 'notice_send', outcome: 'refused', n: 1 }])) bad.push('the log holds ' + js(log));
    return bad;
  },
};

const S = 'public.hr_gm_notice_send(text,jsonb,timestamptz,integer,boolean,text,boolean,uuid)', MV = 'public.hr_gm_notice_move(bigint,timestamptz,integer,uuid)', E = 'public.hr_gm_notice_end(bigint,uuid)',
  R = 'hr_ops.notice_relay()', V = 'public.hr_notices_view(uuid,integer)', T = 'public.hr_gm_notices_tick(timestamptz)', F = 'public.hr_gm_factors_tell()', OPEN = 'if v_no is not null then return v_no; end if;';
const MUTANTS = [
  ['GN-DOOR', 'anyone sends', S, OPEN, ''], ['GN-DOOR', 'anyone moves', MV, OPEN, ''], ['GN-DOOR', 'anyone ends', E, OPEN, ''], ['GN-DOOR', 'anyone reads the list', 'public.hr_gm_notice_list()', OPEN, ''],
  ['GN-CODE', 'a send is not risky', 'public.hr_gm_open(uuid,text,uuid,integer,text,uuid)', 'r.verb = p_verb', "r.verb = p_verb and r.verb not like 'notice%'"],
  ['GN-RULES', 'two shutdowns', S, "when p_kind = 'shutdown' and exists", "when false and exists"], ['GN-RULES', 'a check writes', S, 'if v_check then', 'if false then'], ['GN-RULES', 'one key ends two', E, "if v_no->>'ok' = 'true' and", 'if false and'],
  ['GN-PING', 'an @ is let through', S, "v_text ~ '[@<>]'", 'false'], ['GN-PING', 'a link is let through', S, "v_text ~* '(https?:|www\\.|discord\\.gg)'", 'false'],
  ['GN-PING', 'the post may ping', 'hr_ops.alert_send(text,text)', "'[]'::jsonb", '\'["everyone"]\'::jsonb'],
  ['GN-SECRET', 'any address is used', 'hr_ops.notice_url()', "where u ~ '^https://(discord|discordapp)\\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$'", ''],
  ['GN-PLAYERS', 'Discord\'s own is in the game', V, 'x.in_game and', ''], ['GN-PLAYERS', 'a notice never comes down', V, "when x.state = 'on' and x.kind = 'notice' then x.starts_at + make_interval(mins => x.minutes) > now()", "when x.state = 'on' and x.kind = 'notice' then true"],
  ['GN-LINES', 'a reminder every minute', T, 'r.told > 0 and r.told <= v_mark', 'false'], ['GN-LINES', 'one sent late is said twice', S, "then public.hr_gm_notice_mark(v_at - v_now) else 0 end", 'then 0 else 0 end'],
  ['GN-POSTS', 'the old post stays', R, "o.state = 'up' and o.message_id is not null", 'false'], ['GN-POSTS', 'tried for ever', R, 'p.attempts >= c_attempts', 'false'], ['GN-POSTS', 'a 404 is tried again', R, 'v_status in (401, 403, 404)', 'false'],
  ['GN-SIGNIN', 'nobody hears of a sign-in', T, 'perform public.hr_gm_signins_tell(p_at);', ''], ['GN-SIGNIN', "a player's sign-in is told", 'public.hr_gm_signins_tell(timestamptz)', 'on g.user_id = s.user_id', 'on true'],
  ['GN-SIGNIN', 'an unread auth server stops the minute', 'public.hr_gm_signins_tell(timestamptz)', 'exception when others then return 0;', ''],
  ['GN-DEVICE', 'nobody hears of an authenticator', T, 'perform public.hr_gm_factors_tell();', ''], ['GN-DEVICE', "a player's authenticator is told", F, 'on g.user_id = f.user_id', 'on true'],
  ['GN-DEVICE', 'told every minute', F, 'and not f.id = any (k.told)', ''], ['GN-DEVICE', 'heard of with no channel', F, "then change the password.') then", "then change the password.') is not null then"],
  ['GN-DEVICE', 'one half set up is told', F, "f.status::text = 'verified' and", ''], ['GN-DEVICE', 'an unread auth server stops the minute', F, 'exception when others then return 0;', ''],
  ['GN-LOG', 'no bound on a day', 'public.hr_gm_notice_day_full(uuid)', '< c_day then return false', '< 1000000 then return false'],
];

async function runArms(db, only) {
  const out = {};
  for (const name of Object.keys(ARMS)) {
    if (only && !only.includes(name)) continue;
    await db.query('begin');
    try {
      await db.exec(STUBS);
      for (const t of ['public.hr_gm_notices', 'net.sent', 'net._http_response']) await db.query('delete from ' + t);
      await hook(db, HOOK);
      await db.query('insert into auth.users (id) values ($1), ($2) on conflict (id) do nothing', [GM, P]);
      await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'gm-notices guard'), ($2, 'gm-notices guard') on conflict (user_id) do nothing", [GM, P]);
      await db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'gm-notices guard') on conflict do nothing", [GM]);
      out[name] = await ARMS[name](db);
    } catch (e) { out[name] = ['threw: ' + String(e && e.message).slice(0, 400)]; } finally { await db.query('rollback'); }
  }
  return out;
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 900)); process.exit(2); }
  const pick = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
  let red = 0;
  if (MUTATE) {
    for (const [arm, name, fn, find, put] of MUTANTS.filter((m) => !pick.length || pick.includes(m[0]))) {
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).replace(/\r/g, '');
      if (!def.includes(find)) { console.error('✗ mutant "' + name + '": anchor not found in ' + fn); red++; continue; }
      await db.exec(def.split(find).join(put));
      let p;
      try { p = ((await runArms(db, [arm]))[arm] || [])[0]; } finally { await db.exec(def); }
      if (!p || /^threw|HARNESS|CONTROL/.test(p)) { console.error('✗ ' + arm + (p ? ' broke on: ' + name + ' (' + p + ')' : ' stayed GREEN on: ' + name)); red++; } else console.log('✓ ' + arm + ' goes red on: ' + name + '  (' + p.slice(0, 110) + ')');
    }
    console.log(red ? 'gm-notices --mutate: ' + red + ' mutant(s) survived' : 'gm-notices --mutate: every mutant killed');
    process.exit(red ? 1 : 0);
  }
  for (const [name, problems] of Object.entries(await runArms(db, pick.length ? pick : null))) {
    if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); } else console.log('✓ ' + name);
  }
  console.log(red ? 'gm-notices: ' + red + ' arm(s) red' : 'gm-notices: all arms green');
  process.exit(red ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
