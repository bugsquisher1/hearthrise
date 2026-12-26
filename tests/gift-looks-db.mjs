#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gift-looks-db.mjs — ONE CHRISTMAS LOOK AN ACCOUNT, ITS OWN PICK, FOR GOOD, ON THE REPLAYED CHAIN
//   (2970-gift-looks.sql: account_gift_look, hr_gift_look_pick, hr_outfit_owned, hr_outfit_view; 2971: the rows; owner 2026-12-25).
//
//   node tests/gift-looks-db.mjs            the guard
//   node tests/gift-looks-db.mjs --mutate   the proof: each defect planted in the live bodies, the rows or the sources turns its arm red
//
// mutant-anchors: none — every mutant is planted in a live function body of the booted replay, is one statement run there, or an in-memory source
// ci-step: db-replay-16 | Gift looks - an account picks one Christmas look for good, no second one, and none is ever sold (2970, 2971)
// ci-run: node tests/gift-looks-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gift-looks-db.mjs --mutate
//
// THE FIXTURE: the replay's auth.users has no created_at (the auth server's own column on production), so the test adds it and sets the day.
//   GL-ROWS   the server's gift rows and their day are exactly the data's
//   GL-PICK   an account made a second before the day is offered every gift and owns none (wearing one is refused); its pick answers with the
//             envelope, is worn by a second hero too, a reload shows it, and nothing is offered any more, on any hero; another account's is its own
//   GL-ONCE   the same press again (a double press, a second tab) is ok and changes nothing; another look, from any hero, is gift_taken; the
//             table itself refuses a second row for the account
//   GL-KEPT   once the day lies years back a kept pick is still owned, and an account that never picked still may
//   GL-ALL    an account made a second before the first players' cutoff (3220-gift-looks-all.sql) owns every gift with no pick, wears a different
//             one on each hero at once, and an old page's press is ok and writes nothing; one that had picked keeps its pick and owns the rest;
//             one made at the very instant picks one of them, as before; the cutoff is the one Tyler gave
//   GL-LATE   an account made at the very instant, one made after it and one with no date are offered nothing and refused gift_closed
//   GL-ONLY   a look that is no gift, or no look, is refused; a gift look bought for Crowns, or with Premium running, is still not owned
//   GL-SOLD   the promise to players: no shop, store, pack, chest or other data file or migration names a gift look
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const { OUTFIT_ROWS: OUTFITS } = await import(pathToFileURL(join(ROOT, 'src/data/outfits.js')).href);
const GIFTS = Object.keys(OUTFITS).filter((id) => OUTFITS[id].gift && !/_/.test(id));
const OWNED = 'public.hr_outfit_owned(uuid,integer)', VIEW = 'public.hr_outfit_view(uuid,integer)', OPEN = 'public.hr_gift_looks_open(uuid)', PICK = 'public.hr_gift_look_pick(integer,text)';
const ALL = 'public.hr_gift_all(uuid)', CUTOFF = 'public.hr_gift_all_before()';
const DAY = OUTFITS[GIFTS[0]].gift;
/* every account made through December 26, US Central (Tyler, 2026-12-26) */
const FIRST = '2026-12-27T06:00:00.000Z';
const U = (n) => '000000c0-0000-4000-a000-0000a229710' + n;
const idem = () => crypto.randomUUID();
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
const harness = (m) => new Error('HARNESS: ' + m);

/* As PostgREST calls it: the JWT subject, `set role authenticated`, a fresh rate counter */
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.query('savepoint gl_as');
  await db.exec('set role authenticated');
  try { return await one(db, sql, params); }
  catch (e) { await db.query('rollback to savepoint gl_as'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.exec('reset role'); }
}
const wear = (db, uid, slot, look) => as(db, uid, "select public.hr_outfit_set($1, $2, '{}'::jsonb, $3::uuid)", [slot, look, idem()]);
const pick = (db, uid, slot, look) => as(db, uid, 'select public.hr_gift_look_pick($1, $2)', [slot, look]);
const load = async (db, uid, slot) => ((await as(db, uid, 'select public.hr_load($1)', [slot])) || {}).outfit || {};
const owns = (o) => GIFTS.filter((id) => (o.owned || []).includes(id)).join();
const errOf = (v) => (v && (v.error || v.thrown)) || (v && v.ok === true ? 'ok' : JSON.stringify(v));

/* An account made at `at` with its named heroes, through the real verb; Premium off, so only the gift can own the look */
async function account(db, uid, at, slots) {
  await db.query('insert into auth.users (id) values ($1)', [uid]);
  await db.query('update auth.users set created_at = $2::timestamptz where id = $1', [uid, at]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'gift-looks test') on conflict (user_id) do nothing", [uid]);
  await db.query("update public.hr_flags set enabled = false where key = 'beta_premium'");
  for (const s of slots) {
    const v = await as(db, uid, 'select public.hr_create_character($1)', [s]);
    if (!v || v.ok !== true) throw harness('hr_create_character ' + s + ' answered ' + JSON.stringify(v).slice(0, 200));
    await db.query('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, public.hr_canon_display_name($3))', [uid, s, 'Giftee' + 'abcdefgh'[+uid.at(-1)] + 'xyzw'[s]]);
  }
}
async function inTx(db, fn) { await db.exec('begin'); try { return await fn(); } finally { await db.exec('rollback'); } }

const ARMS = {
  'GL-ROWS': async (db) => {
    const rows = await q(db, "select outfit_id, to_char(gift_before at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as d from public.hr_outfits where gift_before is not null order by 1");
    const want = Object.keys(OUTFITS).filter((id) => OUTFITS[id].gift).sort().map((id) => id + ' ' + OUTFITS[id].gift), got = rows.map((r) => r.outfit_id + ' ' + r.d).sort();
    return want.length && want.join() === got.join() ? [] : [`GL-ROWS the server gives ${got.join(', ') || 'nothing'}, the data ${want.join(', ')}`];
  },
  'GL-PICK': async (db) => inTx(db, async () => {
    const p = [], A = U(1), B = U(2), [one1, two] = GIFTS, soon = new Date(Date.parse(DAY) - 1000).toISOString();
    await account(db, A, soon, [0, 1]);
    await account(db, B, soon, [0]);
    const before = await load(db, A, 0);
    if ((before.gifts || []).slice().sort().join() !== GIFTS.slice().sort().join() || owns(before)) p.push('GL-PICK before the pick: offered ' + before.gifts + ', owned ' + owns(before));
    const early = await wear(db, A, 0, one1);
    if (errOf(early) !== 'not_owned') p.push('GL-PICK wearing a look not picked was answered ' + errOf(early));
    const v = await pick(db, A, 0, one1);
    if (errOf(v) !== 'ok' || !v.outfit || owns(v.outfit) !== one1 || (v.outfit.gifts || ['none said']).length) p.push('GL-PICK the pick was answered ' + errOf(v) + ' ' + JSON.stringify(v && v.outfit).slice(0, 160));
    for (const slot of [0, 1]) {
      const w = await wear(db, A, slot, one1), o = await load(db, A, slot);
      if (errOf(w) !== 'ok' || o.worn !== one1 || owns(o) !== one1 || (o.gifts || ['none said']).length) p.push(`GL-PICK hero ${slot} after the pick: wearing it was ${errOf(w)}, its reload ${JSON.stringify(o).slice(0, 160)}`);
      const x = await wear(db, A, slot, two);
      if (errOf(x) !== 'not_owned') p.push(`GL-PICK hero ${slot} wore ${two}, which its account did not pick: ${errOf(x)}`);
    }
    const other = await load(db, B, 0);
    if (owns(other) || (other.gifts || []).length !== GIFTS.length) p.push('GL-PICK another account was moved by it: ' + JSON.stringify(other).slice(0, 160));
    return p;
  }),
  'GL-ONCE': async (db) => inTx(db, async () => {
    const p = [], A = U(1), [one1, two] = GIFTS;
    await account(db, A, new Date(Date.parse(DAY) - 1000).toISOString(), [0, 1]);
    await pick(db, A, 0, one1);
    const row = () => one(db, 'select to_jsonb(a) from public.account_gift_look a where a.user_id = $1', [A]), was = JSON.stringify(await row());
    const again = await pick(db, A, 0, one1);
    if (errOf(again) !== 'ok') p.push('GL-ONCE the same press again was answered ' + errOf(again));
    for (const slot of [0, 1]) {
      const v = await pick(db, A, slot, two);
      if (errOf(v) !== 'gift_taken' || !v.outfit || owns(v.outfit) !== one1) p.push(`GL-ONCE hero ${slot} picking another look was answered ${errOf(v)}`);
    }
    if (JSON.stringify(await row()) !== was) p.push('GL-ONCE a later press moved the pick');
    await db.query('savepoint gl_two');
    const second = await db.query('insert into public.account_gift_look (user_id, look, slot) values ($1, $2, 0)', [A, two]).then(() => 'taken', (e) => e.code);
    await db.query('rollback to savepoint gl_two');
    if (second !== '23505') p.push('GL-ONCE the table took a second look for one account: ' + second);
    return p;
  }),
  'GL-KEPT': async (db) => inTx(db, async () => {
    const p = [], A = U(1), B = U(2), at = new Date(Date.parse(DAY) - 1000).toISOString();
    await account(db, A, at, [0]);
    await account(db, B, at, [0]);
    await pick(db, A, 0, GIFTS[0]);
    /* the day passes: the row's day and the accounts' lie years back */
    await db.exec("update public.hr_outfits set gift_before = gift_before - interval '5 years' where gift_before is not null");
    await db.exec("update auth.users set created_at = created_at - interval '5 years'");
    /* and the first players' cutoff with them, so neither account becomes one of theirs */
    await db.exec((await one(db, 'select pg_get_functiondef($1::regprocedure)', [CUTOFF])).replace('2026-12-27', '2021-12-27'));
    const w = await wear(db, A, 0, GIFTS[0]), v = await pick(db, B, 0, GIFTS[1]);
    if (errOf(w) !== 'ok') p.push('GL-KEPT the pick is gone once its day has passed: ' + errOf(w));
    if (errOf(v) !== 'ok') p.push('GL-KEPT an account made in time that signs in late was answered ' + errOf(v));
    return p;
  }),
  'GL-ALL': async (db) => inTx(db, async () => {
    const p = [], A = U(1), B = U(2), C = U(3), just = new Date(Date.parse(FIRST) - 1000).toISOString(), all = GIFTS.join();
    const cut = new Date(await one(db, 'select public.hr_gift_all_before()')).toISOString();
    if (cut !== FIRST) p.push('GL-ALL the cutoff is ' + cut + ', want ' + FIRST);
    const rowsOf = (u) => q(db, 'select look from public.account_gift_look where user_id = $1', [u]);
    /* never picked: three heroes, three looks, no press */
    await account(db, A, just, [0, 1, 2]);
    for (const slot of [0, 1, 2]) {
      const w = await wear(db, A, slot, GIFTS[slot]);
      if (errOf(w) !== 'ok') p.push(`GL-ALL hero ${slot} of an early account wearing ${GIFTS[slot]} was answered ${errOf(w)}`);
    }
    const worn = [];
    for (const slot of [0, 1, 2]) { const o = await load(db, A, slot); worn.push(o.worn); if (owns(o) !== all || (o.gifts || ['none said']).length) p.push(`GL-ALL hero ${slot} of an early account: owns ${owns(o)}, offered ${o.gifts}`); }
    if (worn.join() !== all) p.push('GL-ALL the three heroes wear ' + worn + ', want ' + all);
    const v = await pick(db, A, 0, GIFTS[1]);
    if (errOf(v) !== 'ok' || !v.outfit || owns(v.outfit) !== all) p.push("GL-ALL an old page's pick was answered " + errOf(v));
    if ((await rowsOf(A)).length) p.push("GL-ALL an old page's pick was written");
    /* picked before 3220, when its account was offered one */
    await account(db, B, FIRST, [0]);
    await pick(db, B, 0, GIFTS[1]);
    await db.query('update auth.users set created_at = $2::timestamptz where id = $1', [B, just]);
    const b = await load(db, B, 0), kept = await rowsOf(B);
    if (owns(b) !== all || kept.length !== 1 || kept[0].look !== GIFTS[1]) p.push(`GL-ALL an early account that had picked owns ${owns(b)}, its pick on record ${JSON.stringify(kept)}`);
    /* the very instant: one of them, its own pick */
    await account(db, C, FIRST, [0]);
    const c = await load(db, C, 0);
    if (owns(c) || (c.gifts || []).length !== GIFTS.length) p.push(`GL-ALL an account made at the cutoff owns ${owns(c)}, offered ${c.gifts}`);
    const cv = await pick(db, C, 0, GIFTS[2]);
    if (errOf(cv) !== 'ok' || owns(cv.outfit) !== GIFTS[2]) p.push('GL-ALL its pick was answered ' + errOf(cv));
    return p;
  }),
  'GL-LATE': async (db) => inTx(db, async () => {
    const p = [];
    for (const [n, at, who] of [[2, DAY, 'made as the day ended'], [3, new Date(Date.parse(DAY) + 86400000).toISOString(), 'made a day late'], [4, null, 'with no date']]) {
      await account(db, U(n), at, [0]);
      const o = await load(db, U(n), 0), v = await pick(db, U(n), 0, GIFTS[0]);
      if (!Array.isArray(o.gifts) || o.gifts.length) p.push(`GL-LATE an account ${who} is offered ${JSON.stringify(o.gifts)}`);
      if (!(o.owned || []).includes('knight')) p.push(`GL-LATE an account ${who} lost the free looks: ${o.owned}`);
      if (errOf(v) !== 'gift_closed') p.push(`GL-LATE an account ${who}, picking, was answered ${errOf(v)}, want gift_closed`);
      if (await one(db, 'select count(*)::int from public.account_gift_look where user_id = $1', [U(n)])) p.push(`GL-LATE an account ${who} has a pick`);
    }
    return p;
  }),
  'GL-ONLY': async (db) => inTx(db, async () => {
    const p = [], A = U(1), [one1, two] = GIFTS;
    await account(db, A, new Date(Date.parse(DAY) - 1000).toISOString(), [0]);
    for (const id of ['knight', 'witch', 'no_such_look', "x' or 1=1", null]) {
      const v = await pick(db, A, 0, id);
      if (errOf(v) !== 'unknown_outfit') p.push(`GL-ONLY picking ${id} was answered ${errOf(v)}`);
    }
    if (errOf(await pick(db, A, 1, one1)) !== 'no_character') p.push('GL-ONLY a hero that does not exist picked');
    /* the two paid doors, forced open: a Crowns buy on record and Premium running */
    const jid = await one(db, "insert into public.crowns_journal (user_id, slot, kind, delta, balance, ref, idem) values ($1, 0, 'spend', -400, 0, 'look_test', $2) returning id", [A, idem()]);
    await db.query("insert into public.account_looks (user_id, look, item, crowns, slot, journal_id) values ($1, $2, 'look_test', 400, 0, $3)", [A, two, jid]);
    await db.query("update public.player_state set premium_until = now() + interval '1 day' where user_id = $1", [A]);
    const o = await load(db, A, 0);
    if (owns(o) || !(o.owned || []).includes('witch')) p.push('GL-ONLY bought for Crowns, or with Premium, a gift look is owned: ' + owns(o));
    return p;
  }),
  'GL-SOLD': async () => soldIn(SOURCES),
};

/* THE PROMISE (owner 2026-12-25: "exclusive to only them"): the files that may name a gift look draw it or hold its row; any other data file or
   migration that names one is a shelf, a pack or a second giving */
const MAY_NAME = /^(src\/data\/(outfits|hunt-outfits)\.js|src\/data\/world\/|src\/data\/text\/|src\/data\/whats-new\.js|supabase\/migrations\/[^/]*outfits-catalogue\.generated\.sql)/;
const filesOf = (dir, ext) => readdirSync(join(ROOT, dir), { recursive: true }).map((f) => dir + '/' + String(f).replaceAll('\\', '/')).filter((f) => f.endsWith(ext));
const SOURCES = Object.fromEntries([...filesOf('src/data', '.js'), ...filesOf('supabase/migrations', '.sql')].map((f) => [f, readFileSync(join(ROOT, f), 'utf8')]));
function soldIn(files) {
  const names = new RegExp('\\b(outfit_|look_)?(' + GIFTS.join('|') + ')\\b');
  return Object.keys(files).filter((f) => !MAY_NAME.test(f) && names.test(files[f].replace(/^\s*(\/\/|--).*$/gm, ''))).map((f) => `GL-SOLD ${f} names a gift look: players were promised they are never sold, bundled or given again`);
}

async function run(db) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    try { problems.push(...await arm(db)); }
    catch (e) { if (/HARNESS/.test(String(e && e.message))) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
  }
  return problems;
}

const MINE = "then v_all or o.outfit_id = coalesce(v_gift, '')";
const MUTANTS = [
  { name: 'an early account owns its pick alone', fn: OWNED, find: MINE, repl: "then o.outfit_id = coalesce(v_gift, '')", want: /^GL-ALL / },
  { name: 'an early account is still offered a pick', fn: OPEN, find: 'if v_made < public.hr_gift_all_before() then', repl: 'if false then', want: /^GL-ALL / },
  { name: 'an old page of an early account is refused', fn: PICK, find: 'if public.hr_gift_all(v_uid) then', repl: 'if false then', want: /^GL-ALL / },
  { name: 'the very instant counts as early', fn: ALL, find: '::timestamptz < public', repl: '::timestamptz <= public', want: /^GL-ALL / },
  { name: 'the cutoff is a day later', fn: CUTOFF, find: '2026-12-27 06:00', repl: '2026-12-28 06:00', want: /^GL-(ALL|PICK) / },
  { name: 'an account with no date owns them all', fn: ALL, find: ', false)', repl: ', true)', want: /^GL-LATE / },
  { name: 'every gift is owned with no pick', fn: OWNED, find: MINE, repl: 'then true', want: /^GL-(PICK|LATE) / },
  { name: 'only the first hero owns the pick', fn: OWNED, find: MINE, repl: MINE + " and p_slot = 0", want: /^GL-PICK / },
  { name: 'Crowns buy a gift look', fn: OWNED, find: MINE, repl: MINE + " or o.outfit_id = any (v_kept)", want: /^GL-ONLY / },
  { name: 'the kept pick ends with its day', fn: OWNED, find: MINE, repl: "then v_all or o.outfit_id = coalesce(v_gift, '') and o.gift_before > now()", want: /^GL-KEPT / },
  { name: 'the offer ends on its day', fn: OPEN, find: 'where v_made < o.gift_before)', repl: 'where v_made < o.gift_before and o.gift_before > now())', want: /^GL-KEPT / },
  { name: 'the very instant counts as in time', fn: OPEN, find: 'where v_made < o.gift_before)', repl: 'where v_made <= o.gift_before)', want: /^GL-LATE / },
  { name: 'an unread date is offered the gift', fn: OPEN, find: 'where v_made < o.gift_before)', repl: 'where coalesce(v_made < o.gift_before, o.gift_before is not null))', want: /^GL-LATE / },
  { name: 'a second press changes the pick', fn: PICK, find: 'on conflict (user_id) do nothing', repl: 'on conflict (user_id) do update set look = excluded.look', want: /^GL-ONCE /,
    also: [OPEN, 'if exists (select 1 from public.account_gift_look a where a.user_id = p_user)', 'if false'] },
  { name: 'a refused second look answers ok', fn: PICK, find: 'if v_had <> p_look then', repl: 'if false then', want: /^GL-ONCE / },
  { name: 'the pick asks nobody whether it is open', fn: PICK, find: 'where p_look = any (public.hr_gift_looks_open(v_uid))', repl: 'where true', want: /^GL-LATE / },
  { name: 'any look can be picked', fn: PICK, find: 'where o.outfit_id = p_look and o.gift_before is not null', repl: 'where o.outfit_id = p_look', want: /^GL-ONLY / },
  { name: 'the envelope still offers after the pick', fn: VIEW, find: 'to_jsonb(public.hr_gift_looks_open(p_user))', repl: "to_jsonb((select array_agg(outfit_id) from public.hr_outfits where gift_before is not null))", want: /^GL-PICK / },
  { name: 'a gift row loses its day', sql: `update public.hr_outfits set gift_before = null where outfit_id = '${GIFTS[0]}'`, want: /^GL-(ROWS|LATE) / },
  { name: 'a gift look goes on a shelf', file: ['src/data/crown-store.js', `look('${GIFTS[0]}', 'showpiece', 800),`], want: /^GL-SOLD / },
];

async function boot() {
  const { db } = await bootReplay();
  await db.exec('alter table auth.users add column if not exists created_at timestamptz');
  return db;
}
async function main() {
  const db = await boot();
  if (process.argv.includes('--mutate')) {
    const bodyOf = async (fn) => ((await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])) || '').replace(/\r/g, '');
    let escaped = 0;
    for (const m of MUTANTS) {
      const edits = m.fn ? [[m.fn, m.find, m.repl], ...(m.also ? [m.also] : [])] : [], bodies = [];
      const kept = await q(db, 'select outfit_id, gift_before from public.hr_outfits where gift_before is not null');
      for (const [fn, find, repl] of edits) {
        const body = await bodyOf(fn);
        if (body.split(find).length !== 2) throw harness(m.name + ': no single ' + find);
        bodies.push(body);
        await db.exec(body.replace(find, () => repl));
      }
      if (m.sql) await db.exec(m.sql);
      const was = m.file ? SOURCES[m.file[0]] : null;
      if (m.file) SOURCES[m.file[0]] = was + '\n' + m.file[1];
      const hit = (await run(db)).find((x) => m.want.test(x));
      for (const body of bodies) await db.exec(body);
      if (m.file) SOURCES[m.file[0]] = was;
      for (const r of kept) await db.query('update public.hr_outfits set gift_before = $2 where outfit_id = $1', [r.outfit_id, r.gift_before]);
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || 'its arm held').slice(0, 170));
    }
    const back = await run(db);
    if (back.length) throw harness('the bodies put back are red: ' + back[0]);
    console.log(`gift-looks-db --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'gift-looks-db: ' + problems.length + ' FAILED' : `gift-looks-db: green (${GIFTS.join(', ')}: one an account, its own pick, for good, and never sold)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
