#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/came-from.mjs — WHERE NEW PLAYERS COME FROM AND WHO COMES BACK (src/platform/came-from.js, supabase/migrations/2880-newcomer-counts.sql).
//
//   node tests/came-from.mjs              the guard: the word, the sign-up, then the counts on the replayed chain
//   node tests/came-from.mjs --mutate     every planted fault must turn its rule red
//
//   CF-WORD    the site a visitor came from is one word of the list; no address, search or unknown word gets through; ?noanalytics=1 says nothing
//   CF-LINK    the front page's Play link carries the word, and a visitor who typed the address gets the plain link
//   CF-SIGNUP  a sign-up sends the word beside the language, nothing when there is neither, and never a word off the list; the address loses the
//              word and keeps the rest
//   CF-CLEAR   that happens before the bug reports' and the recorder's code starts
//   CF-LIST    the server's list is the page's
//   CF-KEEPS   nothing is kept on the device: the module names no storage and no cookie
//   CF-DAYS    a player's return on day 1, 2, 3 and 7 is counted, a hunt with the page closed is not, a day not over yet is in no share
//   CF-FOLD    at 31 days the account's row is gone and the week's total holds it once; the report reads the same before and after
//   CF-EXPORT  Download My Data gives a player their own word, their language and their return days, and no other account's
//   CF-GONE    a deleted account takes its row with it; no client role reads a table or runs a function
//
// ci-step: db-replay-4 | Where new players come from and who comes back - one word from a list, nothing on the device, counts only after 31 days
// ci-run: node tests/came-from.mjs
// ci-run: node tools/mutant-gate.mjs node tests/came-from.mjs --mutate
// mutant-anchors: src/platform/came-from.js src/net/auth.js supabase/migrations/2880-newcomer-counts.sql supabase/migrations/2881-export-came-from.sql
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, ROOT } from './schema-replay.mjs';
import * as REAL from '../src/net/auth.js';
import { setLang } from '../src/data/lang.js';

const MIG = '2880-newcomer-counts.sql', EXPORT = '2881-export-came-from.sql', read = (f) => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const PAGE = read('src/platform/came-from.js'), SQL = read('supabase/migrations/' + MIG), EXPORT_SQL = read('supabase/migrations/' + EXPORT), AUTH = read('src/net/auth.js');
const js = JSON.stringify, load = (src) => import('data:text/javascript,' + encodeURIComponent(src));

/* src/net/auth.js with a planted fault, its imports the real ones */
const auth = (src) => load(src.replace(/from '(\.\.?\/[^']+)'/g, (_, p) => "from '" + new URL(p, pathToFileURL(join(ROOT, 'src/net/auth.js'))).href + "'"));

async function pageArms(src) {
  const bad = [], want = (id, why, got, exp) => { if (js(got) !== js(exp)) bad.push(id + ' ' + why + ': ' + js(got)); };
  const m = await load(src), at = (search, hostname = 'hearthrise.net') => ({ search, hostname });
  for (const [ref, word] of [['https://www.reddit.com/r/incremental_games/comments/abc', 'reddit'], ['https://store.steampowered.com/app/1', 'steam'], ['https://someone.itch.io/hearthrise', 'itch'],
    ['https://www.google.com.br/', 'search'], ['https://t.co/xyz', 'x'], ['https://a-blog.example/post?user=bob', 'other'], ['https://notreddit.com/', 'other'], ['https://hearthrise.net/', null], ['', null], ['nonsense', null]]) {
    want('CF-WORD', 'from ' + ref, m.cameFrom(at(''), ref), word);
  }
  want('CF-WORD', 'a link that says so beats the site', m.cameFrom(at('?from=reddit'), 'https://discord.com/'), 'reddit');
  want('CF-WORD', 'an unknown word', m.cameFrom(at('?utm_source=bob@example.org'), ''), 'other');
  want('CF-WORD', 'a built-in name is no word', m.cameFrom(at('?from=constructor'), ''), 'other');
  want('CF-WORD', 'a friend\'s link', m.cameFrom(at('?friend=abcdefghij'), 'https://discord.com/'), 'friend');
  want('CF-WORD', 'a visit with analytics off', m.cameFrom(at('?noanalytics=1&from=reddit'), 'https://discord.com/'), null);
  const link = (search, referrer) => { let href = 'play.html', policy = ''; m.markPlayLink({ referrer, querySelector: () => ({ setAttribute: (k, v) => { if (k === 'href') href = v; else policy = v; } }) }, at(search)); return href + ' ' + policy; };
  want('CF-LINK', 'from Discord', link('', 'https://discord.com/'), 'play.html?from=discord origin');
  want('CF-LINK', 'typed in', link('', ''), 'play.html ');
  const front = read('index.html');
  want('CF-LINK', 'the front page runs it', [/class="notice-page front-page"/.test(front), /<a class="notice-play" href="play\.html"/.test(front), /type="module" src="src\/platform\/front-from\.js/.test(front)], [true, true, true]);
  want('CF-KEEPS', 'storage', /Storage|cookie|indexedDB/.test(src), false);
  const server = [...SQL.slice(SQL.indexOf('create or replace function public.hr_came_from')).match(/in \(([^)]*)\)/)[1].matchAll(/'(\w+)'/g)].map((x) => x[1]);
  want('CF-LIST', 'the server\'s words', [...server, 'other'].sort(), Object.keys(m.CAME_FROM).sort());
  return bad;
}

async function signUpArms(src = AUTH) {
  const { createAuth, takeFrom } = src === AUTH ? REAL : await auth(src);
  const bad = [], store = () => ({ get: () => null, set: () => true, remove() {}, keys: () => [] });
  const send = async (lang, search) => {
    let sent;
    setLang(lang);
    let left = 'https://hearthrise.net/play.html' + search + '#t=1';
    const from = takeFrom({ location: { href: left }, history: { replaceState: (a, b, to) => { left = to; } } });
    const door = { signUp: async (a) => { sent = a.options.data; return { data: {}, error: null }; }, getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) };
    await createAuth({ client: { auth: door }, device: store(), tab: store(), redirectTo: 'https://x/', from }).signUp('a@b.co', 'abcdefghij', 'abcdefghij');
    return [sent, left.slice(32)];
  };
  try {
    for (const [args, exp] of [[['en', '?from=itch'], [{ came_from: 'itch' }, '#t=1']], [['pt-BR', '?from=discord&a=b'], [{ language: 'pt-BR', came_from: 'discord' }, '?a=b#t=1']],
      [['en', '?friend=abcdefghij'], [{ came_from: 'friend' }, '?friend=abcdefghij#t=1']], [['en', '?from=Reddit'], [{ came_from: 'reddit' }, '#t=1']], [['en', '?from=bobsmith'], [{ came_from: 'other' }, '#t=1']], [['en', '?from=bob@example.org'], [{ came_from: 'other' }, '#t=1']],
      [['en', '?from=itch&noanalytics=1'], [{}, '?noanalytics=1#t=1']], [['en', ''], [{}, '#t=1']]]) {
      const got = await send(...args);
      if (js(got) !== js(exp)) bad.push('CF-SIGNUP ' + js(args) + ': ' + js(got));
    }
  } finally { setLang('en'); }
  const listed = /const SENT_BY = \/\^\(([a-z|]+)\)\$\/;/.exec(src)[1].split('|');
  if (js(listed.sort()) !== js(Object.keys((await load(PAGE)).CAME_FROM).sort())) bad.push('CF-LIST the sign-up page\'s words: ' + js(listed));
  const boot = read('src/app/boot.js'), at = boot.indexOf('= takeFrom(win)');
  if (!(at > 0 && at < boot.indexOf('= startDiagnostics(win)') && at < boot.indexOf('= startObservability(win)'))) bad.push('CF-CLEAR the address is read before the word is out of it');
  return bad;
}

async function dbArms(edits) {
  const bad = [], want = (id, why, got, exp) => { if (js(got) !== js(exp)) bad.push(id + ' ' + why + ': ' + js(got)); };
  const { db } = await bootReplay(edits ? { patches: new Map([[edits.file, edits.list]]), upTo: EXPORT } : {});
  const id = (n) => '00000000-0000-4000-8000-00000000cf0' + n, count = () => db.query('select public.hr_newcomers_count()');
  const report = async () => (await db.query(`select came_from, joined::int, made_hero::int, day_1::int, day_1_of::int, day_2::int, day_2_of::int, day_3::int, day_3_of::int, day_7::int, day_7_of::int, day_30::int, day_30_of::int, after_week::int from public.hr_newcomers()
    where came_from in ('reddit', 'other', 'direct') order by came_from`)).rows.map((r) => Object.values(r).join(' '));
  /* everyone's sign-up is moved to `hours` ago; the clock itself stays */
  const age = (n, hours) => db.query("update public.profiles set created_at = now() - make_interval(hours => $2) where id = $1", [id(n), hours]);
  const seen = (n, open) => db.query('insert into public.character_presence (user_id, slot, seen_at, viewed_at) values ($1, 0, now(), case when $2 then now() end) on conflict (user_id, slot) do update set viewed_at = excluded.viewed_at', [id(n), open]);
  try {
    await db.exec('alter table auth.users add column if not exists raw_user_meta_data jsonb, add column if not exists email_confirmed_at timestamptz');   // the auth server's own, which the replay's stand-in lacks
    for (const [n, word] of [[1, 'reddit'], [2, 'reddit'], [3, 'junk'], [4, null]]) {
      await db.query('insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ($1, $2, now(), $3::text::jsonb)', [id(n), 'cf' + n + '@example.org', js(word ? { came_from: word } : {})]);
    }
    await count();
    for (const n of [1, 2, 3, 4]) await age(n, 30);
    await seen(1, true); await seen(2, false); await seen(3, true);
    await count();
    want('CF-DAYS', 'day 1 is not over, so it is in no share', await report(), ['direct 1 0 0 0 0 0 0 0 0 0 0 0 0', 'other 1 0 0 0 0 0 0 0 0 0 0 0 0', 'reddit 2 0 0 0 0 0 0 0 0 0 0 0 0']);
    for (const n of [1, 2, 3, 4]) await age(n, 2 * 24 + 5);
    await seen(1, true); await seen(3, false);
    await count();
    for (const n of [1, 2, 3, 4]) await age(n, 3 * 24 + 5);
    await seen(1, false); await seen(2, true);
    await count();
    want('CF-DAYS', 'on day 3: day 2 is in the shares, day 3 is not over', await report(), ['direct 1 0 0 1 0 1 0 0 0 0 0 0 0', 'other 1 0 1 1 0 1 0 0 0 0 0 0 0', 'reddit 2 0 1 2 1 2 0 0 0 0 0 0 0']);
    await seen(2, false);
    for (const n of [1, 2, 3, 4]) await age(n, 7 * 24 + 5);
    await seen(1, true); await seen(3, false);
    await count();
    for (const n of [1, 2, 3, 4]) await age(n, 9 * 24);
    await seen(1, false);
    await count();
    const nine = ['direct 1 0 0 1 0 1 0 1 0 1 0 0 0', 'other 1 0 1 1 0 1 0 1 0 1 0 0 0', 'reddit 2 0 1 2 1 2 1 2 1 2 0 0 1'];
    want('CF-DAYS', 'after nine days', await report(), nine);
    const mine = async (n) => {
      await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [id(n), js({ sub: id(n), role: 'authenticated' })]);
      const d = (await db.query('select public.hr_account_export() as d')).rows[0].d;
      await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
      return [d.account.came_from, d.account.language, (d.tables.account_return_days || []).map((r) => r.days)];
    };
    await db.query("update auth.users set raw_user_meta_data = raw_user_meta_data || '{\"language\":\"pt-BR\"}' where id = $1", [id(1)]);
    want('CF-EXPORT', 'the first player\'s download', await mine(1), ['reddit', 'pt-BR', [(1 << 1) | (1 << 2) | (1 << 7)]]);
    want('CF-EXPORT', 'a player who typed the address', await mine(4), [null, null, [0]]);
    const rows = async () => Number((await db.query('select count(*) as n from public.account_return_days where user_id = any($1)', [[1, 2, 3, 4].map(id)])).rows[0].n);
    await db.query('delete from auth.users where id = $1', [id(4)]);
    want('CF-GONE', 'a deleted account\'s row', await rows(), 3);
    for (const n of [1, 3]) await age(n, 31 * 24 + 1);
    await count();
    await age(2, 31 * 24 + 1);   // a second fold into the same week
    await count(); await count();
    want('CF-FOLD', 'the rows left', await rows(), 0);
    want('CF-FOLD', 'the totals, once', await report(), ['other 1 0 1 1 0 1 0 1 0 1 0 1 0', 'reddit 2 0 1 2 1 2 1 2 1 2 0 2 1']);
    const reach = (await db.query(`select r.role || ' ' || o.what as x from (values ('anon'), ('authenticated'), ('service_role')) r(role), (values ('account_return_days'), ('hr_newcomer_weeks')) o(what)
      where has_table_privilege(r.role, 'public.' || o.what, 'select') union all select r.role || ' ' || f.what from (values ('anon'), ('authenticated'), ('service_role')) r(role), (values ('hr_newcomers()'), ('hr_newcomers_count()')) f(what)
      where has_function_privilege(r.role, 'public.' || f.what, 'execute')`)).rows.map((r) => r.x);
    want('CF-GONE', 'who can reach it', reach, []);
  } finally { await db.close().catch(() => {}); }
  return bad;
}

const MUTANTS = [
  ['CF-WORD', 'any site named like it counts', PAGE, "host === s || host.endsWith('.' + s)", 'host.endsWith(s)'],
  ['CF-WORD', 'a word off the list goes through', PAGE, "return listed(said) || 'other';", 'return said;'],
  ['CF-WORD', 'the switch for no analytics is not read', PAGE, "if (q.get('noanalytics') === '1') return null;", ''],
  ['CF-SIGNUP', 'a word off the list is sent', AUTH, "(SENT_BY.test(word) ? word : 'other')", 'word'],
  ['CF-SIGNUP', 'the word stays in the address', AUTH, "q.delete('from'); win", 'win'],
  ['CF-LINK', 'the Play link drops the word', PAGE, "'play.html?from=' + word", "'play.html'"],
  ['CF-LIST', 'a place the server has not heard of', PAGE, '  friend: [],', '  friend: [], mastodon: [],'],
  ['CF-DAYS', 'a day not over yet counts against the share', SQL, "count(*) filter (where l.age >= interval '2 days') as day_1_of", 'count(*) as day_1_of'],
  ['CF-FOLD', 'the fold loses day 3', SQL, 'day_3 = w.day_3 + excluded.day_3', 'day_3 = w.day_3'],
  ['CF-DAYS', 'day 3 is in the share before it is over', SQL, "count(*) filter (where l.age >= interval '4 days') as day_3_of", "count(*) filter (where l.age >= interval '3 days') as day_3_of"],
  ['CF-FOLD', 'the week starts over at each fold', SQL, "p.created_at <= now() - interval '31 days'", "p.created_at <= now() - interval '40 days'"],
  ['CF-EXPORT', 'the download leaves the word out', EXPORT_SQL, "'came_from', v_u->'raw_user_meta_data'->'came_from', ", "'came_from', null::jsonb, "],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const bad = [...await pageArms(PAGE), ...await signUpArms(), ...await dbArms()];
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? 'came-from: RED (' + bad.length + ')' : 'came-from: green (the word, the link, the sign-up, the counts)');
    process.exit(bad.length ? 1 : 0);
  }
  let survived = 0;
  for (const [arm, why, src, a, b] of MUTANTS) {
    if (src.split(a).length !== 2) { console.error('came-from: HARNESS, anchor not found once: ' + a); process.exit(2); }
    let bad;
    try { bad = src === PAGE ? await pageArms(process.env.HR_MUTANT_CONTROL ? src : src.replace(a, b)) : src === AUTH ? await signUpArms(process.env.HR_MUTANT_CONTROL ? src : src.replace(a, b)) : await dbArms(process.env.HR_MUTANT_CONTROL ? null : { file: src === SQL ? MIG : EXPORT, list: [[a, b]] }); } catch (e) {
      if (!/VERIFY\(/.test(String(e.message))) { console.error('came-from: HARNESS, ' + why + ': ' + e.message); process.exit(2); }
      bad = [arm + ' refused by the file\'s own self-check'];
    }
    const caught = bad.some((x) => x.startsWith(arm));
    if (!caught) survived++;
    console.log((caught ? '  ✓ ' : '  ✗ SURVIVED ') + why + ' (' + arm + ')');
  }
  console.log('came-from --mutate: ' + (MUTANTS.length - survived) + '/' + MUTANTS.length + ' caught');
  process.exit(survived ? 1 : 0);
}
await main();
