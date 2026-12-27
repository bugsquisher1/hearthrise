#!/usr/bin/env node
// ci-step: db-replay-17 | Before the open beta - chat without invisible characters, staff names, the boards signed in, rate counters pruned, no avatar uploads, hero slots, the Game Master's own name (1340 to 1346)
// ci-run: node tests/prelaunch-server.mjs
// ci-run: node tools/mutant-gate.mjs node tests/prelaunch-server.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/prelaunch-server.mjs — THE SMALL SERVER DOORS CLOSED BEFORE THE OPEN BETA (lane/prelaunch-server; 13-security-list.md S-128).
//
//   node tests/prelaunch-server.mjs            the arms, on the replayed chain as the files leave it (a `raw` boot)
//   node tests/prelaunch-server.mjs --mutate   each door opened again must turn its arm red
//
// mutant-anchors: supabase/migrations/1340-chat-clean-invisible.sql supabase/migrations/1341-staff-names-owner.sql supabase/migrations/1342-leaderboard-signed-in.sql supabase/migrations/1343-rate-counters-prune.sql supabase/migrations/1345-hero-slots-recruits.sql supabase/migrations/1346-gm-own-name.sql supabase/migrations/2121-text-cost.sql
//
//   PS-CHAT     a line sent as a player is stored without direction, zero-width or stacked characters; an invisible line is `empty`;
//               Portuguese, Polish and joined emoji are stored as typed; the client isolates each part of a line (src/styles/hunt.css)
//   PS-COST     (2121-text-cost.sql) the cleaner answers every line letter for letter as 1340's did; a name is read to its
//               200th letter
//   PS-NAMES    owner, founder, the desks and the server notice are refused as a hero and a clan name; Townsend, Ownerby and the like pass
//   PS-BOARD    anon cannot read a board; a signed-in read answers, does not move the boards' clock, and answers an empty board when the
//               boards were never built, in the shape the Roll of Honor window reads (src/session/honor-roll.js parseBoard)
//   PS-PRUNE    a counter two days past goes, at most the limit a run, and a live one stays; NO GATE READS A WINDOW OVER ONE DAY (every
//               hr_rate_ok caller on the chain); the job is scheduled
//   PS-AVATARS  against a stub of Storage: a signed-in account can no longer write a file, a visitor still reads, the owner still deletes
//   PS-HERO     a player cannot make a hero with no name, nor one past slot 0 before the recruit press; the press makes three; a hero
//               that is there without a name can still be named; after the press an empty slot can be filled by hand
//   PS-GM       an account on hr_gm_accounts names its own hero "GM Tyler" at creation, by the free name and by the paid rename,
//               and still not a blocked, a taken or a placeholder name; a player, and an account taken off the list, is refused at
//               each; a clan and an account name stay refused to the Game Master; no client can call the check
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { parseBoard } from '../src/session/honor-roll.js';
import { RECRUITS } from '../src/data/recruits.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = '000000c0-0000-4000-a000-000013400001';
const COLORS = '{"head":0,"body":0,"legs":0,"feet":0}';
const fileOf = (f) => readFileSync(join(ROOT, 'supabase/migrations', f), 'utf8').replace(/\r\n/g, '\n');
/** One function of a migration, with one piece of it changed (or the harness is wrong). */
function bodyOf(file, fn, from, to) {
  const src = fileOf(file);
  const at = src.indexOf('create or replace function public.' + fn + '(');
  const tag = /\bas (\$\w*\$)/.exec(src.slice(at))[1];
  const body = src.slice(at, src.indexOf('end ' + tag, at)) + 'end ' + tag + ';';
  if (at < 0 || body.split(from).length !== 2) throw new Error('harness: the plant does not fit ' + fn + ': ' + from.slice(0, 60));
  return body.replace(from, () => to);
}

const one = async (db, sql, args) => { const r = await db.query(sql, args); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
/* one statement as a client role, in a savepoint: { v } or { error } */
async function as(db, role, uid, sql, args) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.path', $2, false)`,
    [uid || '', '/rpc/' + ((/public\.(hr_\w+|claim_\w+)\(/.exec(sql) || [])[1] || '')]);   // the Game Master's wall reads the path
  await db.query('savepoint ps_as');
  await db.query('set role ' + role);
  let out;
  try { out = { v: await one(db, sql, args) }; await db.query('reset role'); } catch (e) { out = { error: String(e.message) }; await db.query('rollback to savepoint ps_as'); await db.query('reset role'); }
  await db.query(`select set_config('request.jwt.claim.sub', '', false), set_config('request.path', '', false)`);
  return out;
}
const hero = (db, slot, name) => as(db, 'authenticated', A, 'select public.hr_create_hero($1::int, $2, $3::jsonb, $4::uuid, $5)', [slot, name, COLORS, crypto.randomUUID(), 'club']);
async function player(db) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [A]);
  await db.query(`insert into public.profiles (id, created_at) values ($1, now() - interval '30 days')
                  on conflict (id) do update set created_at = excluded.created_at`, [A]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'prelaunch-server') on conflict (user_id) do nothing`, [A]);
  const v = await hero(db, 0, 'Probe Talker');
  if (!v.v || v.v.ok !== true) throw new Error('harness: the first hero answered ' + JSON.stringify(v));
}

/** One piece of a function as the chain leaves it, changed (a plant that does not fit is the harness's fault). */
const splice = (sig, from, to) => `do $ps$ declare d text := pg_get_functiondef('public.${sig}'::regprocedure); begin
  if length(d) - length(replace(d, $f$${from}$f$, '')) <> length($f$${from}$f$) then raise exception 'harness: the plant does not fit ${sig}'; end if;
  execute replace(d, $f$${from}$f$, $t$${to}$t$); end $ps$`;

const STORAGE = `
  create schema storage; grant usage on schema storage to anon, authenticated;
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as $f$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $f$;
  grant execute on function storage.foldername(text) to public;
  create policy "hr avatars public read" on storage.objects for select using (bucket_id = 'avatars');
  create policy "hr avatars owner insert" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy "hr avatars owner update" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  create policy "hr avatars owner delete" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);`;

const ARMS = {
  async 'PS-CHAT'(db) {
    const bad = [];
    await player(db);
    await db.query('update public.player_state set level_xp = 1000000 where user_id = $1 and slot = 0', [A]);   // Global opens at Level 5 (3010)
    const send = async (body) => {
      await db.query('delete from public.hr_rate_counters where user_id = $1', [A]);
      const r = await as(db, 'authenticated', A, `select public.hr_chat_send(0, 'global', $1, $2::uuid)`, [body, crypto.randomUUID()]);
      return r.error ? 'threw: ' + r.error : r.v.ok === true ? r.v.line.body : r.v.error;
    };
    for (const [what, body, want] of [
      ['a direction override', 'look \u202Eereh\u202C \u2066now\u2069', 'look ereh now'],
      ['a hidden word', 'he\u200Bl\u2060l\u00ADo \uFEFFall', 'hello all'],
      ['a tower of marks', 'Z\u0337\u0301\u0302\u0303\u0304\u0305\u0306 hi', 'Z\u0337\u0301 hi'],
      ['a tower split by wide glyphs', '\uFDFD Z' + '\u0301\u0302\uFDFD'.repeat(30) + ' hi', '\uFDFD Z\u0301\u0302 hi'],
      ['a tower of Vedic marks', 'Z' + '\u1CD0'.repeat(20) + '\uA8E0'.repeat(20) + ' hi', 'Z\u1CD0\u1CD0 hi'],
      ['a wide flood', '\uFDFD'.repeat(60) + ' hi', '\uFDFD hi'],
      ['an invisible line', '\u200B\u3164\u2800\u200E', 'empty'],
      ['Portuguese', 'Vamos caçar? Não, à tarde, coração!', 'Vamos caçar? Não, à tarde, coração!'],
      ['Polish', 'Cześć, idźcie już żółwie ŁĄKĄ', 'Cześć, idźcie już żółwie ŁĄKĄ'],
      ['decomposed Polish', 'z\u0307o\u0301\u0142w', 'z\u0307o\u0301\u0142w'],
      ['emoji', '👍🏽 ❤️ 👨‍👩‍👧 🏳️‍🌈 🇵🇱 1️⃣', '👍🏽 ❤️ 👨‍👩‍👧 🏳️‍🌈 🇵🇱 1️⃣'],
    ]) { const got = await send(body); if (got !== want) bad.push(`${what} was stored as ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); }
    const t0 = Date.now();
    await one(db, 'select length(public.hr_chat_clean($1))', ['\uFDFDa\u0301'.repeat(100000)]);
    if (Date.now() - t0 > 2000) bad.push(`cleaning a 300,000 character body took ${Date.now() - t0} ms`);
    const css = readFileSync(join(ROOT, 'src/styles/hunt.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = /([^{}]*)\{[^{}]*unicode-bidi:\s*isolate/.exec(css);
    for (const c of ['.hc-name', '.hc-body', '.hc-tag', '.hc-title']) if (!rule || !rule[1].includes('.hc-line ' + c)) bad.push(`hunt.css does not isolate ${c} on a chat line`);
    return bad;
  },

  async 'PS-COST'(db) {
    const bad = [];
    await db.exec(bodyOf('1340-chat-clean-invisible.sql', 'hr_chat_clean', 'function public.hr_chat_clean(', 'function public.ps_clean_1340('));
    /* every class the cleaner names, its edges and plain letters, in lines that never repeat a run */
    const pool = [0xFDFA, 0xFDFB, 0xFDFD, 0x2E3A, 0x2E3B, 0x12000, 0x1254F, 0xFDFD, 0xFDFD, 0x301, 0x302, 0x20E3, 0xFE0F, 0x200D, 0x1F600, 0x1F468, 0x2764, 0x23, 0x37, 0x20, 0x20, 10, 9,
      0x200B, 0xFEFF, 0x3164, 0x61, 0x142, 0x4E2D, 0x591, 0x2E39, 0x2E3C, 0x11FFF, 0x12550].map((c) => String.fromCodePoint(c));
    let seed = 20261224;
    const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const line = (n) => Array.from({ length: n }, () => pool[rnd(pool.length)]).join('');
    const lines = [null, '', '\uFDFD', 'x'.repeat(3999) + '\uFDFD', 'x'.repeat(4000) + '\uFDFD', ...Array.from({ length: 3000 }, () => line(1 + rnd(24))), ...Array.from({ length: 12 }, () => line(500 + rnd(4500)))];
    const r = (await db.query(`select count(*)::int as n, min(t) as line from unnest($1::text[]) t where public.hr_chat_clean(t) is distinct from public.ps_clean_1340(t)`, [lines])).rows[0];
    if (r.n) bad.push(`${r.n} of ${lines.length} lines are cleaned to other letters than 1340's, such as ${JSON.stringify(r.line).slice(0, 80)}`);
    const ms = async (sql, args) => { let m = Infinity; for (let i = 0; i < 4; i++) { const t0 = performance.now(); await one(db, sql, args); m = Math.min(m, performance.now() - t0); } return m; };
    const plain = await ms('select public.hr_chat_clean($1)', ['ab '.repeat(1333)]);
    for (const [what, body] of [['4,000 wide glyphs', '\uFDFD'.repeat(4000)], ['2,000 wide glyphs between letters', '\uFDFDa'.repeat(2000)]]) {
      const t = await ms('select public.hr_chat_clean($1)', [body]);
      if (t > 6 * plain + 5) bad.push(`cleaning ${what} took ${t.toFixed(0)} ms, 4,000 plain letters ${plain.toFixed(0)} ms`);
    }
    const long = 'ab '.repeat(350000), read = await ms('select length($1)', [long]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [A]);
    for (const [what, sql] of [['a hero', 'select public.hr_validate_display_name($1)'], ['a loadout', 'select public.hr_setup_name($1)'], ['a clan', `select public.hr_clan_name_check($1, 'PIV')`]]) {
      const t = await ms(sql, [long]);
      if (t > 4 * read + 30) bad.push(`a long name took ${what} ${t.toFixed(0)} ms, reading it ${read.toFixed(0)} ms`);
    }
    const v = await one(db, 'select public.hr_validate_display_name($1)', [long]);
    if (!v || v.reason !== 'long') bad.push('a long name answered ' + JSON.stringify(v));
    return bad;
  },

  async 'PS-NAMES'(db) {
    const bad = [];
    for (const n of ['Owner', 'The Owner', '0wner Bob', 'Founder', 'F0under', 'Founder1', 'Creator', 'Customer Service', 'Cust0mer5ervice', 'Help Desk', 'Helpdesk', 'Community Manager', 'Server Notice',
      'System', 'Announcement', 'O w n e r', 'GMTYLER', 'Gmtyler', 'THEOWNER', 'Realowner', 'Gameowner']) {
      const h = await one(db, 'select public.hr_validate_display_name($1)', [n]);
      if (!h || h.reason !== 'reserved') bad.push(`the hero name "${n}" answered ${JSON.stringify(h)}`);
      const c = await one(db, `select public.hr_clan_name_fault($1, 'PIV')`, [n]);
      if (c !== 'name_reserved') bad.push(`the clan name "${n}" answered ${c}`);
    }
    for (const n of ['Townsend', 'Ownerby', 'Creatora', 'Systema', 'Founderly', 'Downer', 'Renowned', 'Serverin', 'Helena', 'Dorothea', 'Theodore', 'Landowner', 'Magma', 'Sigmund']) {
      const h = await one(db, 'select public.hr_validate_display_name($1)', [n]);
      if (!h || h.ok !== true) bad.push(`the clean name "${n}" answered ${JSON.stringify(h)}`);
    }
    return bad;
  },

  async 'PS-BOARD'(db) {
    const bad = [];
    await player(db);
    const read = (role, uid) => as(db, role, uid, `select public.hr_leaderboard('total_level', 5, 1)`);
    const anon = await read('anon', null);
    if (!/permission denied/.test(anon.error || '')) bad.push('a signed-out visitor read a board: ' + JSON.stringify(anon).slice(0, 120));
    await db.query(`update public.leaderboard_meta set refreshed_at = now() - interval '1 hour' where id = 1`);
    const mine = await read('authenticated', A);
    if (!mine.v || mine.v.ok !== true) bad.push('a signed-in read answered ' + JSON.stringify(mine).slice(0, 200));
    if (await one(db, `select refreshed_at = now() - interval '1 hour' from public.leaderboard_meta where id = 1`) !== true) bad.push('a player\'s read rebuilt the boards');
    /* the job's own call still does */
    const r = await one(db, 'select public.hr_leaderboard_refresh(true)');
    if (!r || r.refreshed !== true) bad.push('the job\'s rebuild answered ' + JSON.stringify(r));
    /* a fresh server before the job's first run: never built */
    await db.query('refresh materialized view public.leaderboard_ranked with no data');
    const fresh = await read('authenticated', A);
    const roll = parseBoard(fresh.v);
    if (!roll || roll.available !== true || roll.total !== 0 || roll.top.length || roll.mine.length) bad.push('boards never built answered ' + JSON.stringify(fresh).slice(0, 200));
    /* a wiped server: built, and nobody on it */
    await db.query('insert into public.hr_lb_hidden (user_id, slot, reason, note) select distinct user_id, null::int, \'test\', \'ps\' from public.player_state on conflict do nothing');
    await db.query('refresh materialized view public.leaderboard_ranked');
    const wiped = parseBoard((await read('authenticated', A)).v);
    if (!wiped || wiped.available !== true || wiped.total !== 0 || wiped.top.length) bad.push('a wiped server answered ' + JSON.stringify(wiped).slice(0, 200));
    return bad;
  },

  async 'PS-PRUNE'(db) {
    const bad = [];
    const U = '000000c0-0000-4000-a000-000013430001';
    await db.query('delete from public.hr_rate_counters');
    const put = (b, h) => db.query(`insert into public.hr_rate_counters (user_id, bucket, window_start, n) values ($1, $2, now() - make_interval(hours => $3), 5)`, [U, b, h]);
    await put('old1', 49); await put('old2', 500); await put('old3', 72); await put('day', 24); await put('live', 0);
    if (await one(db, 'select public.hr_rate_counters_prune(2)') !== 2) bad.push('a run of 2 did not delete 2');
    await one(db, 'select public.hr_rate_counters_prune()');
    const left = await one(db, `select string_agg(bucket, ',' order by bucket) from public.hr_rate_counters`);
    if (left !== 'day,live') bad.push(`the prune left ${left}, want day,live`);
    /* every window a gate reads, off the chain's own bodies: the last argument of each hr_rate_ok call, through its variable when it is one */
    const fns = (await db.query(`select p.proname, replace(p.prosrc, chr(13), '') src from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                                  where n.nspname not in ('pg_catalog', 'information_schema') and p.prosrc ~ 'hr_rate_ok\\s*\\(' and p.proname <> 'hr_rate_ok'`)).rows;
    let calls = 0;
    for (const f of fns) {
      const src = f.src.replace(/--[^\n]*/g, '');
      for (const m of src.matchAll(/hr_rate_ok\s*\(/g)) {
        let i = m.index + m[0].length, depth = 1, quoted = false, start = i;
        for (; depth && i < src.length; i++) {
          const c = src[i];
          if (c === "'") quoted = !quoted;
          else if (quoted) continue;
          else if (c === '(') depth++;
          else if (c === ')') depth--;
          else if (c === ',' && depth === 1) start = i + 1;
        }
        const arg = src.slice(start, i - 1).trim();
        if (arg === 'interval') continue;   // a signature in a list, not a call
        calls++;
        const found = /^interval\s+'/.test(arg) ? [arg]
          : /^\w+$/.test(arg) ? [...src.matchAll(new RegExp('\\b' + arg + "\\b[^;\\n]{0,40}?:=\\s*(interval\\s+'[^']+')", 'g'))].map((x) => x[1])
            /* or the last name of a loop over rows: `for bucket, most, per in values ('a', 6, interval '1 minute'), ... loop` (3200-arena.sql): every window in it */
            .concat([...src.matchAll(new RegExp('\\bfor\\b[^;\\n]*\\b' + arg + '\\s+in\\s+values\\b([^;\\n]*)\\bloop\\b', 'g'))].flatMap((x) => x[1].match(/interval\s+'[^']+'/g) || [])) : [];
        if (!found.length) { bad.push(`${f.proname} reads a window this test cannot read: ${arg.slice(0, 80)}`); continue; }
        for (const w of found) {
          const s = Number(await one(db, `select extract(epoch from ${w})`));
          if (!(s <= 86400)) bad.push(`${f.proname} counts over ${w}: longer than one day, so the two-day prune needs a second look`);
        }
      }
    }
    if (calls < 40) bad.push(`only ${calls} hr_rate_ok calls were read: this test went blind`);
    const job = await one(db, `select schedule || ' | ' || command from cron.job where jobname = 'hr-rate-counters-prune'`);
    if (job !== '19 * * * * | select public.hr_rate_counters_prune(20000)') bad.push('the job reads ' + job);
    return bad;
  },

  async 'PS-AVATARS'(db, plant) {
    const bad = [];
    await db.exec(STORAGE);
    const put = (n) => as(db, 'authenticated', A, `insert into storage.objects (bucket_id, name) values ('avatars', $1) returning name`, [A + '/' + n]);
    const before = await put('a.webp');
    if (before.error) return ['harness: the stub refused an upload before the migration: ' + before.error];
    const src = fileOf('1344-avatars-no-upload.sql');
    if (plant !== 'PS-NO-1344') { await db.exec(src); await db.exec(src); }
    const after = await put('b.webp');
    if (!/row-level security/.test(after.error || '')) bad.push('a signed-in account still uploads: ' + JSON.stringify(after));
    const upd = await as(db, 'authenticated', A, `with u as (update storage.objects set name = name || 'x' returning 1) select count(*)::int from u`);
    if (upd.v !== 0) bad.push('a signed-in account still replaces its file: ' + JSON.stringify(upd));
    const seen = await as(db, 'anon', null, 'select count(*)::int from storage.objects');
    if (seen.v !== 1) bad.push('a visitor reads ' + JSON.stringify(seen) + ', want 1 file');
    const del = await as(db, 'authenticated', A, 'with d as (delete from storage.objects returning 1) select count(*)::int from d');
    if (del.v !== 1) bad.push('the owner can no longer delete its file: ' + JSON.stringify(del));
    return bad;
  },

  async 'PS-HERO'(db) {
    const bad = [];
    const count = () => one(db, 'select count(*)::int from public.player_state where user_id = $1', [A]);
    await player(db);
    const bare = await as(db, 'authenticated', A, 'select public.hr_create_character(1)');
    if (!/permission denied/.test(bare.error || '')) bad.push('a player made a hero with no name: ' + JSON.stringify(bare));
    if (await one(db, `select count(*)::int from public.hr_client_rpc_baseline where proname = 'hr_create_character'`) !== 0) bad.push('the client baseline still approves hr_create_character');
    for (const slot of [1, 2, 3]) {
      const r = await hero(db, slot, 'Probe Early ' + 'abcd'[slot]);
      if (!r.v || r.v.error !== 'recruits_not_ready' || r.v.at !== RECRUITS.atLevel) bad.push(`a hero made by hand in slot ${slot} before the recruit press answered ${JSON.stringify(r)}`);
    }
    if (await count() !== 1) bad.push(`the account holds ${await count()} heroes before its press, want 1`);
    /* a hero that is there without a name (the old door, as its owner) is still named */
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [A]);
    await db.query('savepoint ps_old');
    const old = await one(db, 'select public.hr_create_character(1)');
    if (!old || old.ok !== true) return bad.concat('harness: the old door as the owner answered ' + JSON.stringify(old));
    const named = await hero(db, 1, 'Probe Named');
    if (!named.v || named.v.ok !== true || named.v.created !== false) bad.push('a hero with no name could not be named: ' + JSON.stringify(named));
    await db.query('rollback to savepoint ps_old');
    /* the press, at its Level */
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1', [A, RECRUITS.atLevel]);
    const press = await as(db, 'authenticated', A, 'select public.hr_recruit_company(null, $1::uuid)', [crypto.randomUUID()]);
    if (!press.v || press.v.ok !== true || await count() !== 4) bad.push(`the recruit press answered ${JSON.stringify(press).slice(0, 200)}, ${await count()} heroes`);
    const full = await hero(db, 2, 'Probe Again');
    if (!full.v || full.v.error !== 'already_created') bad.push('a held slot answered ' + JSON.stringify(full));
    return bad;
  },

  async 'PS-GM'(db) {
    const bad = [];
    const GM = '000000c0-0000-4000-a000-000013460001', B = '000000c0-0000-4000-a000-000013460002', EX = '000000c0-0000-4000-a000-000013460003';
    const fresh = () => db.query('delete from public.hr_rate_counters');
    for (const u of [GM, B, EX]) {
      await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [u]);
      await db.query('insert into public.profiles (id) values ($1) on conflict do nothing', [u]);
      await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'prelaunch-server') on conflict (user_id) do nothing`, [u]);
    }
    await db.query(`insert into public.hr_gm_accounts (user_id, note) values ($1, 'test'), ($2, 'test')`, [GM, EX]);
    const made = async (u, name, slot = 0) => { await fresh(); return (await as(db, 'authenticated', u, `select public.hr_create_hero($1::int, $2, '${COLORS}'::jsonb, $3::uuid, 'club')`, [slot, name, crypto.randomUUID()])); };
    const paid = async (u, name) => { await fresh(); const q = await one(db, 'select public.hr_hero_rename_quote($1, 0)', [u]);
      return as(db, 'authenticated', u, 'select public.hr_hero_rename(0, $1, $2::bigint, $3::uuid)', [name, q ? q.price : 1, crypto.randomUUID()]); };
    const free = async (u, name, slot = 0) => { await fresh(); return as(db, 'authenticated', u, 'select public.hr_character_name_set($1::int, $2, $3::uuid)', [slot, name, crypto.randomUUID()]); };
    const want = (what, r, ok, code) => { const v = r.v || {}; const got = r.error ? 'threw ' + r.error : v.ok === true ? 'ok' : v.reason || v.error;
      if (got !== (ok ? 'ok' : code)) bad.push(`${what} answered ${got}, want ${ok ? 'ok' : code}`); };
    /* at creation */
    want('a player making "GM Tyler"', await made(B, 'GM Tyler'), false, 'reserved');
    want('the Game Master making a blocked name', await made(GM, 'GM Fuck'), false, 'blocked');
    want('the Game Master making a placeholder', await made(GM, 'Adventurer-1234'), false, 'reserved');
    want('the Game Master making a name too long', await made(GM, 'GM Tyler of Hearthrise'), false, 'long');
    want('the Game Master making "GM Tyler"', await made(GM, 'GM Tyler'), true);
    /* an account taken off the list: off it before its first hero, as the table's own guard asks */
    await db.query('delete from public.hr_gm_accounts where user_id = $1', [EX]);
    want('a former Game Master making "GM Tylor"', await made(EX, 'GM Tylor'), false, 'reserved');
    want('a former Game Master making a plain name', await made(EX, 'Probe Former'), true);
    want('a player making a plain name', await made(B, 'Probe Plain'), true);
    /* the paid rename */
    for (const u of [GM, B, EX]) await db.query(`insert into public.account_wallet (user_id, gold) values ($1, 100000000) on conflict (user_id) do update set gold = excluded.gold`, [u]);
    want('a player renaming to "Owner Bob"', await paid(B, 'Owner Bob'), false, 'reserved');
    want('a former Game Master renaming to "Owner Bob"', await paid(EX, 'Owner Bob'), false, 'reserved');
    want('the Game Master renaming to a blocked name', await paid(GM, 'GM Fuck'), false, 'blocked');
    want('the Game Master renaming to a taken name', await paid(GM, 'Probe Plain'), false, 'name_taken');
    want('the Game Master renaming to "Owner Tyler"', await paid(GM, 'Owner Tyler'), true);
    /* the free name after a forced rename, the account's own name following it through the trigger */
    for (const [u, name] of [[GM, 'GM Tyler Two'], [B, 'GM Tyler Six']]) {
      await db.query(`update public.profiles set display_name = $2 where id = $1`, [u, u === GM ? 'Probe Keeper' : 'Probe Seller']);
      await one(db, `select public.hr_mod_force_rename($1, 'prelaunch-server')`, [u]);
      want((u === GM ? 'the Game Master' : 'a player') + ' taking the free name "' + name + '"', await free(u, name), u === GM, 'reserved');
    }
    const acct = await one(db, 'select display_name from public.profiles where id = $1', [GM]);
    if (acct !== 'GM Tyler Two') bad.push('the Game Master\'s account name reads ' + acct + ' after the free name');
    /* what stays shut */
    await fresh();
    const claim = await as(db, 'authenticated', GM, `select public.claim_display_name('GM Tyler Ten')`);
    if (!claim.error && (!claim.v || claim.v.ok === true)) bad.push('the Game Master claimed a staff name as the account name: ' + JSON.stringify(claim));
    if (await one(db, `select public.hr_clan_name_fault('GM Tyler', 'PIV')`) !== 'name_reserved') bad.push('a clan may be named GM Tyler');
    for (const role of ['anon', 'authenticated', 'service_role']) {
      const r = await as(db, role, B, `select public.hr_hero_name_check($1::uuid, 'GM Tyler')`, [GM]);
      if (!/permission denied/.test(r.error || '')) bad.push(role + ' asks the name rule about an account: ' + JSON.stringify(r));
    }
    return bad;
  },
};

const MUTANTS = [
  { arm: 'PS-CHAT', name: 'the cleaner of 2026-10-25 (controls only)', sql: `create or replace function public.hr_chat_clean(p_body text) returns text language sql immutable as $$
      select btrim(regexp_replace(regexp_replace(coalesce(p_body, ''), '[\\x00-\\x1f\\x7f]', ' ', 'g'), '\\s+', ' ', 'g')) $$` },
  { arm: 'PS-CHAT', name: 'every joiner goes, so a family falls apart', sql: () => bodyOf('1340-chat-clean-invisible.sql', 'hr_chat_clean', '\\u200B\\u200C\\u200E\\u200F', '\\u200B-\\u200F') },
  { arm: 'PS-CHAT', name: 'marks stack to nine', sql: () => bodyOf('1340-chat-clean-invisible.sql', 'hr_chat_clean', "'{2})'", "'{9})'") },
  { arm: 'PS-COST', name: 'each wide glyph looks back over the line', sql: () => splice('hr_chat_clean(text)', "v := left(v, regexp_instr(v, c_wide)) || regexp_replace(substr(v, regexp_instr(v, c_wide) + 1), c_wide, '', 'g');",
    "v := regexp_replace(v, '(?<=' || c_wide || '.*)' || c_wide, '', 'g');") },
  { arm: 'PS-COST', name: 'the first wide glyph goes too', sql: () => splice('hr_chat_clean(text)', 'v := left(v, regexp_instr(v, c_wide)) ||', 'v := left(v, greatest(0, regexp_instr(v, c_wide) - 1)) ||') },
  { arm: 'PS-COST', name: 'a hero\'s name is read whole', sql: () => splice('hr_validate_display_name(text)', 'if length(p_name) > 200 then', 'if false then') },
  { arm: 'PS-COST', name: 'a loadout\'s name is read whole', sql: () => splice('hr_setup_name(text)', "left(coalesce(p_name, ''), 200)", "coalesce(p_name, '')") },
  { arm: 'PS-COST', name: 'a clan\'s name is read whole', sql: () => splice('hr_clan_name_check(text,text)', "left(coalesce(p_name, ''), 200)", "coalesce(p_name, '')") },
  { arm: 'PS-NAMES', name: 'the word list of 1134', sql: () => bodyOf('1341-staff-names-owner.sql', 'hr_name_reserved', "'owner', 'owners', 'founder', 'founders', 'creator', 'creators', 'helpdesk', 'announcement', 'announcements'", "'hr'") },
  { arm: 'PS-NAMES', name: 'no phrases', sql: () => bodyOf('1341-staff-names-owner.sql', 'hr_name_reserved', "array['customerservice', 'helpdesk', 'communitymanager', 'servernotice', 'theowner', 'realowner', 'gameowner']", "'{}'") },
  { arm: 'PS-NAMES', name: 'a phrase is spelled plainly, so the rn in servernotice never matches', sql: () => bodyOf('1341-staff-names-owner.sql', 'hr_name_reserved', 'public.hr_name_skeleton(p)) > 0', 'p) > 0') },
  { arm: 'PS-NAMES', name: 'owner anywhere in a name (Ownerby, Downer)', sql: () => bodyOf('1341-staff-names-owner.sql', 'hr_name_reserved', "array['customerservice',", "array['owner', 'customerservice',") },
  { arm: 'PS-BOARD', name: 'anon reads the boards again', sql: 'grant execute on function public.hr_leaderboard(text, int, int) to anon' },
  { arm: 'PS-BOARD', name: 'a read rebuilds the boards again', sql: () => bodyOf('1342-leaderboard-signed-in.sql', 'hr_leaderboard__ungated', '  select count(*) into v_total', '  perform public.hr_leaderboard_refresh(false);\n  select count(*) into v_total') },
  { arm: 'PS-BOARD', name: 'boards never built are an error', sql: () => bodyOf('1342-leaderboard-signed-in.sql', 'hr_leaderboard__ungated', 'if not (select c.relispopulated', 'if false and not (select c.relispopulated') },
  { arm: 'PS-PRUNE', name: 'a counter is deleted after an hour', sql: () => bodyOf('1343-rate-counters-prune.sql', 'hr_rate_counters_prune', "interval '2 days'", "interval '1 hour'") },
  { arm: 'PS-PRUNE', name: 'a run is not bounded', sql: () => bodyOf('1343-rate-counters-prune.sql', 'hr_rate_counters_prune', '     limit greatest(0, least(coalesce(p_limit, 20000), 100000))\n', '') },
  { arm: 'PS-PRUNE', name: 'a gate starts counting over a week', sql: `create function public.ps_week_gate(u uuid) returns boolean language plpgsql as $$ begin return public.hr_rate_ok(u, 'week', 5, interval '7 days'); end $$` },
  { arm: 'PS-PRUNE', name: 'a gate in a loop starts counting over a week', sql: `create function public.ps_week_loop(u uuid) returns boolean language plpgsql as $$ declare b text; n int; per interval; begin
  for b, n, per in values ('day', 5, interval '1 day'), ('week', 5, interval '7 days') loop if not public.hr_rate_ok(u, b, n, per) then return false; end if; end loop; return true; end $$` },
  { arm: 'PS-PRUNE', name: 'the job is gone', sql: `delete from cron.job where jobname = 'hr-rate-counters-prune'` },
  { arm: 'PS-AVATARS', name: 'the upload policies stay', sql: 'PS-NO-1344' },
  { arm: 'PS-HERO', name: 'the door without a name is the player\'s again', sql: 'grant execute on function public.hr_create_character(int) to authenticated' },
  { arm: 'PS-HERO', name: 'a Level 1 account fills its slots by hand', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_create_hero', 'if p_slot > 0 and not exists (select 1 from public.player_state ps', 'if false and not exists (select 1 from public.player_state ps') },
  { arm: 'PS-HERO', name: 'a hero that is there cannot be named', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_create_hero', 'not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot)', 'true') },
  { arm: 'PS-GM', name: 'the Game Master is refused like anyone', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_hero_name_check', "if v->>'reason' is distinct from 'reserved' or", 'if true or') },
  { arm: 'PS-GM', name: 'every account may wear a staff name', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_hero_name_check', ' or p_user is null or not public.hr_gm_walled(p_user)', '') },
  { arm: 'PS-GM', name: 'the blocked words are skipped for the Game Master', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_hero_name_check', 'if public.hr_name_blocked(v_name)', 'if false') },
  { arm: 'PS-GM', name: 'the paid rename keeps the old rule', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_hero_rename', 'hr_hero_name_check(v_uid, p_name)', 'hr_validate_display_name(p_name)') },
  { arm: 'PS-GM', name: 'the free name keeps the old rule', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_character_name_set', 'hr_hero_name_check(v_uid, p_name)', 'hr_validate_display_name(p_name)') },
  { arm: 'PS-GM', name: 'the trigger refuses the Game Master\'s account name', sql: () => bodyOf('1346-gm-own-name.sql', 'hr_name_guard', "if tg_table_name <> 'display_names'", 'if true') },
];

async function runArm(db, name, plant) {
  let problems;
  await db.query('begin');
  try {
    if (plant && plant !== 'PS-NO-1344') await db.exec(plant);
    problems = await ARMS[name](db, plant);
  } catch (e) { problems = [(/^harness/.test(e.message) ? '' : 'threw: ') + String(e.message).slice(0, 400)]; }
  await db.query('rollback');
  await db.query('reset role');
  return problems;
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay({ raw: true })); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 900)); process.exit(2); }
  let red = 0;
  if (process.argv.includes('--mutate')) {
    const control = !!process.env.HR_MUTANT_CONTROL;
    for (const m of MUTANTS) {
      const sql = typeof m.sql === 'function' ? m.sql() : m.sql;
      const p = await runArm(db, m.arm, control ? null : sql);
      const caught = p.length > 0 && !/^(harness|threw)/.test(p[0]);
      if (!caught) red++;
      console.log((caught ? '✓ ' + m.arm + ' goes red on: ' : '✗ ' + m.arm + ' stayed green (or threw) on: ') + m.name + (p[0] ? '  (' + p[0].slice(0, 130) + ')' : ''));
    }
    console.log(red ? `prelaunch-server --mutate: ${red} mutant(s) survived` : `prelaunch-server --mutate: all ${MUTANTS.length} mutants killed`);
  } else {
    for (const name of Object.keys(ARMS)) {
      const problems = await runArm(db, name, null);
      if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); } else console.log('✓ ' + name);
    }
    console.log(red ? `prelaunch-server: ${red} arm(s) red` : `prelaunch-server: all ${Object.keys(ARMS).length} arms green`);
  }
  process.exit(red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
