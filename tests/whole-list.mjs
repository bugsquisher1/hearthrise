#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/whole-list.mjs — ONE UPDATE'S LIST NEVER ERASES ANOTHER UPDATE'S ROWS (tools/lib/whole-list.mjs).
//
//   node tests/whole-list.mjs            the guard (a small real database, and every generated file of the repo)
//   node tests/whole-list.mjs --mutate   each planted fault must turn it red
//
// ci-step: db-replay-14 | Whole lists - a generated list refuses to erase rows another branch added
// ci-run: node tests/whole-list.mjs
// ci-run: node tools/mutant-gate.mjs node tests/whole-list.mjs --mutate
//
// WL-1 a list written without another branch's row is refused, names the row, and the row stays
// WL-2 a key named as cut leaves; a changed value under the same key is no loss
// WL-3 the wrapper itself applies twice, and leaves nothing behind in the session (this file's own probe; the repo's files: tests/schema-drift.mjs)
// WL-4 a key of two columns is told apart; a table without a primary key is refused; a table not made yet is no loss
// WL-5 the sidecar's cuts name only lists the file writes
// WL-6 a refusal is excused on a second pass only when a later file writes, or adds rows to, every list it names
// WL-9 an item leaving a row that stays (hr_hunt_kill_bounds.drops) is refused and named, unless it is cut by name; an older list is excused only by a
//      later file that holds the item on that row; the repo's own newest hunt list, with one creature's first weapon taken out, is refused over its rows
// WL-7 every generated file numbered FROM or later that empties a table carries the wrapper for that table
// WL-8 the second pass (tests/_second-apply.mjs) runs a file it excused twice at its own place: one that loses its own row, or adds a row to
//      another table on every run, is still named; a sound older list is not, nor one whose own self-check refuses before the guard's end can
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { isMain } from './_is-main.mjs';
import { ROOT, MIG_DIR, seqOfName } from '../tools/lib/apply-order.mjs';
import { secondApply } from './_second-apply.mjs';
import { FROM, INSIDE_FROM, guardLists, guardedLists, insideOf, listsOf, newerListHolds } from '../tools/lib/whole-list.mjs';

const FILE = '9000-probe-catalogue.generated.sql';
const one = (rows) => `create table if not exists public.zz_items (item_id text primary key, value int not null);
delete from public.zz_items;
insert into public.zz_items values ${rows.map(([k, v]) => `('${k}', ${v})`).join(', ')};
`;
/* A list whose row b is there only on its first run, and one that writes a line to another table on every run: a later list hides both */
const LOSES = `${one([['a', 1]])}create table if not exists public.zz_once (id int primary key);
insert into public.zz_items select 'b', 2 where not exists (select 1 from public.zz_once);
insert into public.zz_once values (1) on conflict do nothing;
`;
const ADDS = `create table if not exists public.zz_log (n int generated always as identity primary key);
insert into public.zz_log default values;
${one([['a', 1], ['b', 2]])}`;
/* A list whose own self-check speaks before the guard's end does: one asks that every row another table names is there (a later file names more),
   one refuses every second run, whatever the lists hold */
const NAMED = `create table if not exists public.zz_named (item_id text primary key);
`;
const ASKS = `${NAMED}${one([['a', 1], ['b', 2]])}
do $$ begin if exists (select 1 from public.zz_named n where not exists (select 1 from public.zz_items i where i.item_id = n.item_id)) then raise exception 'a named item is missing'; end if; end $$;
`;
const ONCE = `create table if not exists public.zz_ran (id int primary key);
${one([['a', 1], ['b', 2]])}
do $$ begin if exists (select 1 from public.zz_ran) then raise exception 'ran before'; end if; end $$;
insert into public.zz_ran values (1);
`;
const two = (rows) => `create table if not exists public.zz_bases (hunt text, slot text, primary key (hunt, slot));
delete from public.zz_bases;
insert into public.zz_bases values ${rows.map(([a, b]) => `('${a}', '${b}')`).join(', ')};
`;

/* a creature a line, as tools/gen-hunt-sessions.mjs writes its kill bounds */
const KILLS = 'create table if not exists public.hr_hunt_kill_bounds (monster_id text primary key, gold_max bigint not null, xp_max bigint not null, drops jsonb not null);\n';
const kills = (rows) => `${KILLS}delete from public.hr_hunt_kill_bounds;
insert into public.hr_hunt_kill_bounds (monster_id, gold_max, xp_max, drops) values
${rows.map(([m, ...items]) => `  ('${m}', 4, 35, '${JSON.stringify(Object.fromEntries(items.map((i) => [i, 1])))}'::jsonb)`).join(',\n')};
`;
/** The newest hunt sessions list of the repo, its kill bounds alone: the fault as it was found, on the rows the game ships. */
function shippedKills() {
  const f = readdirSync(join(ROOT, MIG_DIR)).filter((n) => /hunt-sessions-catalogue\.generated\.sql$/.test(n) && (seqOfName(n) || 0) >= FROM).sort((a, b) => seqOfName(a) - seqOfName(b)).pop();
  const m = /^insert into public\.hr_hunt_kill_bounds [^;]*;/m.exec(readFileSync(join(ROOT, MIG_DIR, f), 'utf8').replace(/\r/g, ''));
  return { f, sql: m ? `${KILLS}delete from public.hr_hunt_kill_bounds;\n${m[0]}\n` : '' };
}

export async function check(patch = (s) => s, holds = newerListHolds, pass = secondApply) {
  const bad = [];
  const ok = (c, m) => { if (!c) bad.push(m); };
  const wrap = (sql, cuts = {}) => patch(guardLists(sql, FILE, { cuts }));
  const db = new PGlite();
  const run = async (sql) => { try { await db.exec(sql); return ''; } catch (e) { return e.message; } };
  const keys = async () => (await db.query('select item_id, value from public.zz_items order by 1')).rows.map((r) => `${r.item_id}=${r.value}`).join(' ');

  const mine = wrap(one([['oak', 1], ['elm', 2]]));
  ok(await run(mine) === '', 'WL-4 the first file, whose table is not made yet, was refused');
  ok(await run(mine) === '', 'WL-3 the same file did not apply twice');
  ok((await db.query(`select to_regclass('pg_temp.whole_list_was') is null as gone`)).rows[0].gone, 'WL-3 the noted keys stay in the session');
  await run(`insert into public.zz_items values ('imbue_ash', 9)`);
  const said = await run(mine);
  ok(/would erase rows it does not know/.test(said) && /zz_items: 1 row\(s\) \(imbue_ash\)/.test(said), `WL-1 a list without another branch's row went in (${said || 'no refusal'})`);
  ok(/imbue_ash=9/.test(await keys()), 'WL-1 the refused file still erased the row');
  const cut = await run(wrap(one([['oak', 5], ['elm', 2]]), { zz_items: ['imbue_ash'] }));
  ok(cut === '' && await keys() === 'elm=2 oak=5', `WL-2 a named cut did not go through (${cut || await keys()})`);

  await run(wrap(two([['fell', 'ring'], ['fell', 'cape'], ['mill', 'ring']])));
  const pair = await run(wrap(two([['fell', 'ring'], ['mill', 'ring']])));
  ok(/zz_bases: 1 row\(s\) \(fell\/cape\)/.test(pair), `WL-4 a key of two columns was not told apart (${pair || 'no refusal'})`);
  await run('create table public.zz_loose (a int)');
  ok(/no primary key/.test(await run(wrap('delete from public.zz_loose;\n'))), 'WL-4 a table with no primary key was not refused');

  const wolf = ['wolf', 'bones', 'iron_sword'], hog = ['wolf_hog', 'iron_sword'];
  await run(wrap(kills([wolf, hog])));
  const took = await run(wrap(kills([['wolf', 'bones'], hog])));
  ok(/hr_hunt_kill_bounds\.drops: 1 row\(s\) \(wolf\/iron_sword\)/.test(took), `WL-9 an item left a creature's drops unnamed (${took || 'no refusal'})`);
  ok(await run(wrap(kills([[...wolf, 'oak_bow'], hog]))) === '', 'WL-9 an item more was refused');
  const named = await run(wrap(kills([['wolf', 'iron_sword', 'oak_bow'], hog]), { 'hr_hunt_kill_bounds.drops': ['wolf/bones'] }));
  ok(named === '', `WL-9 a named item did not leave (${named})`);
  const gone = await run(wrap(kills([hog])));
  ok(/hr_hunt_kill_bounds: 1 row\(s\) \(wolf\)/.test(gone) && !/\.drops/.test(gone), `WL-9 a creature gone whole is not named once (${gone || 'no refusal'})`);
  const ship = shippedKills(), row = /^.*'gray_whelp'.*$/m.exec(ship.sql);
  if (!row || !row[0].includes('"iron_sword":1,')) bad.push(`WL-9 CONTROL: ${ship.f} has no Gray Wolf Pup that drops an Iron Sword`);
  else {
    await run('drop table public.hr_hunt_kill_bounds');
    ok(await run(ship.sql) === '', `WL-9 CONTROL: the kill bounds of ${ship.f} did not load`);
    const old = await run(wrap(ship.sql.replace(row[0], row[0].replace('"iron_sword":1,', ''))));
    ok(/hr_hunt_kill_bounds\.drops: 1 row\(s\) \(gray_whelp\/iron_sword\)/.test(old), `WL-9 ${ship.f} took a first weapon off the Gray Wolf Pup unrefused (${old || 'no refusal'})`);
  }
  await db.close();
  ok(holds(took, [kills([wolf])]) && !holds(took, [kills([['wolf', 'bones'], hog])]) && !holds(took, []), 'WL-9 an older list is excused by a later file that does not hold the item on that row');

  let threw = false;
  try { guardLists(one([['oak', 1]]), FILE, { cuts: { zz_other: ['x'] } }); } catch { threw = true; }
  ok(threw, 'WL-5 a cut of a list the file does not write was taken');

  const later = guardLists(one([['oak', 1], ['imbue_ash', 9]]), FILE);
  ok(holds(said, [later]), 'WL-6 a newer list that holds the rows does not excuse the older one');
  ok(!holds(said, [guardLists(two([['a', 'b']]), FILE)]) && !holds(said, []), 'WL-6 a refusal no later file answers was excused');
  ok(!holds(`${said} zz_bases: 1 row(s) (a/b)`, [later]), 'WL-6 a refusal half answered was excused');
  ok(holds(said, [`insert into public.zz_items (item_id, value) values ('imbue_ash', 9);\n`]), 'WL-6 rows a later file adds do not excuse the older list');
  ok(!holds(said, [guardLists(one([['oak', 1], ['imbue_elm', 9]]), FILE)]) && !holds(said, [`insert into public.zz_items (item_id, value) values ('imbue_elm', 9);\n`]), 'WL-6 a new row that is not the refused one excused the older list');
  ok(!holds(said, [`insert into public.zz_other values ('imbue_ash');\n${one([['oak', 1]])}`]), 'WL-6 the row on another list excused the older one');
  ok(holds(pair, [two([['fell', 'cape']])]) && !holds(pair, [two([['fell', 'ring']]) + two([['mill', 'cape']])]), 'WL-6 a key of two columns was not matched whole');
  ok(!holds('some other fault in zz_items: 1 row(s)', [later]), 'WL-6 another fault was excused');

  /** The older list, then a newer one that holds more, then both again: what the second pass says. */
  const pass2 = async (older, newer = one([['a', 1], ['b', 2], ['c', 3]])) => {
    const steps = [{ file: '9001-older', sql: guardLists(older, FILE) }, { file: '9002-newer', sql: guardLists(newer, FILE) }];
    const upTo = async (file) => { const d = new PGlite(); for (const s of steps) { await d.exec(s.sql); if (s.file === file) break; } return d; };
    const d = await upTo('9002-newer');
    try { return (await pass(d, steps, { at: upTo })).join(' | '); } finally { await d.close(); }
  };
  const sound = await pass2(one([['a', 1], ['b', 2]]));
  ok(sound === '', `WL-8 a sound older list is red on the second pass (${sound})`);
  const loses = await pass2(LOSES), adds = await pass2(ADDS);
  ok(/^9001-older, twice in a row at its own place: .*zz_items: 1 row\(s\) \(b\)/.test(loses), `WL-8 a file that loses its own row was excused (${loses || 'nothing said'})`);
  ok(/^9001-older, twice in a row at its own place: table zz_log moved/.test(adds), `WL-8 a file that adds a row on every run was excused (${adds || 'nothing said'})`);
  const asks = await pass2(ASKS, `${one([['a', 1], ['b', 2], ['c', 3]])}insert into public.zz_named values ('c') on conflict do nothing;\n`);
  ok(asks === '', `WL-8 an older list whose own check speaks first is red on the second pass (${asks})`);
  const unheld = await pass2(ASKS, `insert into public.zz_named values ('c') on conflict do nothing;\n`);
  ok(/^9001-older: the second apply RAISED: a named item is missing/.test(unheld), `WL-8 a file's own refusal was excused with no newer list behind it (${unheld || 'nothing said'})`);
  const once = await pass2(ONCE);
  ok(/^9001-older, twice in a row at its own place: the second apply RAISED: ran before/.test(once), `WL-8 a file that refuses every second run was excused (${once || 'nothing said'})`);

  let seen = 0;
  for (const f of readdirSync(join(ROOT, MIG_DIR)).filter((n) => n.endsWith('.generated.sql') && (seqOfName(n) || 0) >= FROM)) {
    const sql = readFileSync(join(ROOT, MIG_DIR, f), 'utf8').replace(/\r/g, '');
    const lists = listsOf(sql);
    if (!lists.length) continue;
    seen += 1;
    const have = guardedLists(sql);
    const open = [...lists, ...(seqOfName(f) < INSIDE_FROM ? [] : insideOf(lists))].filter((t) => !have.includes(t));
    const whole = /^-- WHOLE-LIST GUARD, the end:/m.test(sql) && sql.indexOf('-- WHOLE-LIST GUARD:') < sql.search(/^(delete from|truncate)/im);
    if (open.length || !whole) bad.push(`WL-7 ${f} empties ${(open.length ? open : lists).join(', ')} unwatched: its generator returns through guardLists (tools/lib/whole-list.mjs)`);
  }
  return { bad, seen };
}

const PROBE = one([['a', 1]]) + kills([['wolf', 'bones']]);
const MUTANTS = [
  ['the end never looks', (s) => s.replace("if v_bad <> '' then", 'if false then')],
  ['the keys are never noted', (s) => s.replace("execute format('insert into pg_temp.whole_list_was", "continue; execute format('insert into pg_temp.whole_list_was")],
  ['a named cut is refused too', (s) => s.replace('and (w.list, w.k) not in (%s)', "and '%s' is not null").replace(/\$cuts\$values .*?\$cuts\$/s, "'x'")],
  ['only the first column of a key is read', (s) => s.replace('unnest(i.indkey::int2[])', 'unnest((i.indkey::int2[])[0:0])')],
  ['a table with no key passes', (s) => s.replace('if v_c is null then raise exception', 'if v_c is null then continue; raise exception')],
  ['the items inside a row are never noted', (s) => s.replace("jsonb_object_keys(t.drops) i(item)', '", "jsonb_object_keys(t.drops) i(item) where false', '")],
  ['the items inside a row are noted and never looked at', (s) => s.replace("where list = 'hr_hunt_kill_bounds.drops' loop", 'where false loop')],
  ['the noted keys are left behind', (s) => s.replace('drop table pg_temp.whole_list_was;', '')],
];

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [name, patch] of MUTANTS) {
      if (patch(guardLists(PROBE, FILE, { cuts: { zz_items: ['b'] } })) === guardLists(PROBE, FILE, { cuts: { zz_items: ['b'] } })) { console.error(`✗ ${name}: planted nothing`); missed += 1; continue; }
      const { bad } = await check(patch);
      const caught = bad.filter((b) => !b.startsWith('WL-7'));
      console.log(`${caught.length ? '✓' : '✗'} ${name}${caught.length ? `: ${caught[0].slice(0, 90)}` : ' was not caught'}`);
      if (!caught.length) missed += 1;
    }
    const excuse = (await check((s) => s, () => true)).bad.filter((b) => b.startsWith('WL-6'));
    console.log(`${excuse.length ? '✓' : '✗'} every refusal is excused${excuse.length ? `: ${excuse[0]}` : ' was not caught'}`);
    /* the excuse as the second security read found it: any new row on the same list */
    const loose = (why, sqls) => newerListHolds(why, sqls) || (/^whole list/.test(why) && [...why.matchAll(/(\w+): \d+ row/g)].every(([, t]) => sqls.some((q) => q.includes(`insert into public.${t}`))) && sqls.length > 0);
    const other = (await check((s) => s, loose)).bad.filter((b) => b.startsWith('WL-6'));
    console.log(`${other.length ? '✓' : '✗'} another new row on the list excuses it${other.length ? `: ${other[0].slice(0, 90)}` : ' was not caught'}`);
    /* the pass as it stood before WL-8: an excused file, and nothing said of it at its own place */
    const blind = async (...a) => (await secondApply(...a)).filter((x) => !x.includes('at its own place'));
    const alone = (await check((s) => s, newerListHolds, blind)).bad.filter((b) => b.startsWith('WL-8'));
    console.log(`${alone.length === 3 ? '✓' : '✗'} an excused file is not run at its own place${alone.length === 3 ? `: ${alone[0].slice(0, 90)}` : `: ${alone.length} of 3 faults seen`}`);
    process.exit(missed || !excuse.length || !other.length || alone.length !== 3 ? 1 : 0);
  }
  const { bad, seen } = await check();
  for (const b of bad) console.error(`✗ ${b}`);
  if (bad.length) process.exit(1);
  console.log(`✓ whole-list: a list that would erase another branch's rows is refused (${seen} generated file(s) from ${FROM} on carry the check)`);
}
