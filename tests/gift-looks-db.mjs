#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gift-looks-db.mjs — A GIFT LOOK IS WORN BY EVERY HERO OF AN ACCOUNT MADE IN TIME, AND BY NO LATER ONE, ON THE REPLAYED CHAIN
//   (2970-gift-looks.sql: hr_outfits.gift_before, hr_outfit_owned; 2971: the Christmas rows; src/data/outfits.js `gift`; owner 2026-12-25).
//
//   node tests/gift-looks-db.mjs            the guard
//   node tests/gift-looks-db.mjs --mutate   the proof: each defect planted in the live reader or rows turns its arm red
//
// mutant-anchors: none — every mutant is planted in the live function body of the booted replay or is one statement run there
// ci-step: db-replay-16 | Gift looks - every hero of an account made in time owns the Christmas looks for good, a later account none (2970, 2971)
// ci-run: node tests/gift-looks-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gift-looks-db.mjs --mutate
//
// THE FIXTURE: the replay's auth.users has no created_at (the auth server's own column on production), so the test adds it and sets the day.
//   GL-ROWS   the server's gift rows and their day are exactly the data's
//   GL-WEAR   an account made a second before the day wears each gift look (hr_outfit_set), on a second hero too, and a reload (hr_load)
//             shows it worn and owned; after the day has passed it still does; the look is never Premium's to take away
//   GL-LATE   an account made at the very instant, one made after it and one with no date own no gift and are refused not_owned
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';

const { OUTFIT_ROWS: OUTFITS } = await import(pathToFileURL(join(ROOT, 'src/data/outfits.js')).href);
const GIFTS = Object.keys(OUTFITS).filter((id) => OUTFITS[id].gift && !/_/.test(id));
const FN = 'public.hr_outfit_owned(uuid,integer)';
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
  'GL-WEAR': async (db) => inTx(db, async () => {
    const p = [], A = U(1), day = OUTFITS[GIFTS[0]].gift;
    await account(db, A, new Date(Date.parse(day) - 1000).toISOString(), [0, 1]);
    for (const slot of [0, 1]) for (const id of GIFTS) {
      const v = await wear(db, A, slot, id), e = await as(db, A, 'select public.hr_load($1)', [slot]), o = (e && e.outfit) || {};
      if (errOf(v) !== 'ok') p.push(`GL-WEAR hero ${slot} of an account made in time, putting on ${id}, was answered ${errOf(v)}`);
      else if (o.worn !== id || !(o.owned || []).includes(id)) p.push(`GL-WEAR hero ${slot}'s reload does not show ${id} worn and owned: ${JSON.stringify(o).slice(0, 160)}`);
    }
    /* the day passes: the row's day and the account's both lie years back */
    await db.exec("update public.hr_outfits set gift_before = gift_before - interval '5 years' where gift_before is not null");
    await db.exec("update auth.users set created_at = created_at - interval '5 years'");
    for (const id of GIFTS) if (errOf(await wear(db, A, 0, id)) !== 'ok') p.push(`GL-WEAR ${id} is gone once its day has passed`);
    return p;
  }),
  'GL-LATE': async (db) => inTx(db, async () => {
    const p = [], day = OUTFITS[GIFTS[0]].gift;
    for (const [n, at, who] of [[2, day, 'made as the day ended'], [3, new Date(Date.parse(day) + 86400000).toISOString(), 'made a day late'], [4, null, 'with no date']]) {
      await account(db, U(n), at, [0]);
      const own = await one(db, 'select public.hr_outfit_owned($1::uuid, 0)', [U(n)]);
      if (GIFTS.some((id) => own.includes(id))) p.push(`GL-LATE an account ${who} owns a gift`);
      if (!own.includes('knight')) p.push(`GL-LATE an account ${who} lost the free looks: ${own}`);
      const v = await wear(db, U(n), 0, GIFTS[0]);
      if (errOf(v) !== 'not_owned') p.push(`GL-LATE an account ${who}, putting on ${GIFTS[0]}, was answered ${errOf(v)}, want not_owned`);
    }
    return p;
  }),
};

async function run(db) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    try { problems.push(...await arm(db)); }
    catch (e) { if (/HARNESS/.test(String(e && e.message))) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
  }
  return problems;
}

const ARM = 'then coalesce(v_made < o.gift_before, false)';
const MUTANTS = [
  { name: 'every account owns the gift', find: ARM, repl: 'then true', want: /^GL-LATE / },
  { name: 'the very instant counts as in time', find: ARM, repl: 'then coalesce(v_made <= o.gift_before, false)', want: /^GL-LATE / },
  { name: 'the gift ends on its day', find: ARM, repl: 'then coalesce(v_made < o.gift_before, false) and o.gift_before > now()', want: /^GL-WEAR / },
  { name: 'an unread date owns the gift', find: ARM, repl: 'then coalesce(v_made < o.gift_before, true)', want: /^GL-LATE / },
  { name: 'only the first hero owns the gift', find: ARM, repl: 'then coalesce(v_made < o.gift_before, false) and p_slot = 0', want: /^GL-WEAR / },
  { name: 'a gift row loses its day', sql: `update public.hr_outfits set gift_before = null where outfit_id = '${GIFTS[0]}'`, want: /^GL-(ROWS|LATE) / },
];

async function boot() {
  const { db } = await bootReplay();
  await db.exec('alter table auth.users add column if not exists created_at timestamptz');
  return db;
}
async function main() {
  const db = await boot();
  if (process.argv.includes('--mutate')) {
    const body = ((await one(db, 'select pg_get_functiondef($1::regprocedure)', [FN])) || '').replace(/\r/g, '');
    let escaped = 0;
    for (const m of MUTANTS) {
      if (m.find && body.split(m.find).length !== 2) throw harness(m.name + ': no single ' + m.find);
      const kept = await q(db, 'select outfit_id, gift_before from public.hr_outfits where gift_before is not null');
      await db.exec(m.sql || body.replace(m.find, () => m.repl));
      const hit = (await run(db)).find((x) => m.want.test(x));
      await db.exec(body);
      for (const r of kept) await db.query('update public.hr_outfits set gift_before = $2 where outfit_id = $1', [r.outfit_id, r.gift_before]);
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || 'its arm held').slice(0, 170));
    }
    const back = await run(db);
    if (back.length) throw harness('the reader put back is red: ' + back[0]);
    console.log(`gift-looks-db --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const problems = await run(db);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'gift-looks-db: ' + problems.length + ' FAILED' : `gift-looks-db: green (${GIFTS.join(', ')}: worn by every hero of an account made in time, for good, and by no later account)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
