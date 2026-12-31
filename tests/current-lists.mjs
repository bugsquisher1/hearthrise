#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/current-lists.mjs — THE ITEM AND HUNT LISTS ARE WHAT THE DATABASE HOLDS (code verdict 2026-12-31, repair 7)
//
//   node tests/current-lists.mjs              replay the chain, play each list of supabase/current/lists on it: nothing may move
//   node tests/current-lists.mjs --selftest   planted faults on the replayed database, each must be named; a clean control must pass
//
// mutant-anchors: none, --selftest plants its faults into a list's text in memory, never a file
//
//   LIST-1  a list that would move the database the chain builds: src/data changed and no migration carries it
//           (node tools/changed-rows.mjs --new <slug> <list>), or a migration changed rows by hand
//   LIST-2  a migration of the changed rows leaves the database exactly as the whole list does, and running it again moves nothing
//   LIST-3  a migration of the changed rows never writes over a row another branch changed
//
// ci-step: db-replay-14 | Current lists - the item and hunt lists are what the database holds, and a migration carries only what changed
// ci-run: node tests/current-lists.mjs
// ci-run: node tools/mutant-gate.mjs node tests/current-lists.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { LISTS, listText, migrationText, played, said } from '../tools/changed-rows.mjs';

/** Run `fn` on the database and put everything back. */
async function undone(db, fn) {
  await db.exec('begin');
  try { return await fn(); } finally { await db.exec('rollback'); }
}
const refusal = async (db, sql) => { try { await db.exec(sql); return ''; } catch (e) { return String(e.message || e); } };
/** One edit of a list's text; an anchor that is not there once is a broken test. */
function edited(name, ...pairs) {
  let sql = listText(name);
  for (const [a, b] of pairs) { if (sql.split(a).length !== 2) throw new Error(`${name}: "${a.slice(0, 60)}" stands ${sql.split(a).length - 1} times, want 1`); sql = sql.replace(a, () => b); }
  return sql;
}

async function plants(db) {
  const name = 'hunt-sessions', file = '9999-planted.generated.sql', lane = "('heal', 1000, true)", steak = "  ('bear_steak', 'heal', true, 210, null),\n";
  const next = edited(name, [lane, "('heal', 1100, true)"], [steak, "  ('iron_sword', 'heal', true, 5, null),\n"], ['travel_s_check check (travel_s between 0 and 300 and', 'travel_s_check check (travel_s between 0 and 310 and']);
  const { d, now } = await undone(db, () => played(db, name, next));
  const words = said(d).join('; '), sql = migrationText(file, name, d, now, next), out = [];
  out.push(['LIST-1 a list with a row changed, one added, one gone and a check moved is named', /hr_hunt_lanes: 1 .*\(heal\)/.test(words) && /hr_hunt_supplies: 1 .*iron_sword/.test(words) && /hr_hunt_supplies: 1 .*does not have \(bear_steak\)/.test(words) && /checks: hr_hunt_travel\.hr_hunt_travel_travel_s_check/.test(words), words]);
  out.push(['the migration is a small part of the list', sql.length < listText(name).length / 40, `${sql.length} of ${listText(name).length} characters`]);
  out.push(['LIST-2 after the migration the whole list moves nothing', ...await undone(db, async () => { const r = await refusal(db, sql); const left = r ? [r] : said((await played(db, name, next)).d); return [!left.length, left.join('; ')]; })]);
  out.push(['LIST-2 the migration run again moves nothing', ...await undone(db, async () => { await db.exec(sql); const r = await refusal(db, sql); const left = r ? [r] : said((await played(db, name, next)).d); return [!left.length, left.join('; ')]; })]);
  const other = async (/** @type {string} */ sqlOfOther) => undone(db, async () => { await db.exec(sqlOfOther); return refusal(db, sql); });
  for (const [what, theirs, want] of [
    ['changed', "update public.hr_hunt_lanes set ms = 1500 where lane = 'heal'", /hr_hunt_lanes: heal/],
    ['added under the same key', "insert into public.hr_hunt_supplies (item_id, kind, essential, heals) values ('iron_sword', 'heal', true, 9)", /hr_hunt_supplies: iron_sword/],
    ['changed, that this file takes out', "update public.hr_hunt_supplies set heals = 211 where item_id = 'bear_steak'", /hr_hunt_supplies: bear_steak/],
    ['took out, that this file changes', "delete from public.hr_hunt_lanes where lane = 'heal'", /hr_hunt_lanes: heal/]]) {
    const r = await other(theirs);
    out.push([`LIST-3 a row another branch ${what} is refused`, want.test(r), r || 'it ran']);
  }
  out.push(['LIST-3 another branch\'s own new row stays', ...await undone(db, async () => { await db.exec("insert into public.hr_hunt_supplies (item_id, kind, essential, heals) values ('steel_sword', 'heal', true, 9)"); const r = await refusal(db, sql);
    const n = r ? 0 : (await db.query("select 1 from public.hr_hunt_supplies where item_id = 'steel_sword'")).rows.length; return [n === 1, r || 'it is gone']; })]);
  const bent = sql.replace("('heal', 1100, true)", "('heal', 1200, true)");
  out.push(['a row that does not land as measured is refused', bent !== sql && /did not land: heal/.test(await undone(db, () => refusal(db, bent))), bent === sql ? 'nothing planted' : 'it ran']);
  /* what a changed-rows file must not carry */
  const refuses = async (/** @type {string} */ what, /** @type {string} */ list, /** @type {string} */ text, /** @type {RegExp} */ want) => { const m = await undone(db, () => played(db, list, text)); let r = ''; try { migrationText(file, list, m.d, m.now, text); } catch (e) { r = String(e.message); } out.push([what, want.test(r), r || 'it was written']); };
  await refuses('a new column is refused by name', name, listText(name) + '\nalter table public.hr_hunt_lanes add column planted int;\n', /column hr_hunt_lanes\.planted/);
  await refuses('a permission is refused by name', name, listText(name) + '\ngrant insert on public.hr_hunt_lanes to anon;\n', /table hr_hunt_lanes/);
  await refuses('an item leaving hr_items is refused', 'items', listText('items') + "\nalter table public.hr_item_slots disable trigger all;\ndelete from public.hr_item_slots where item_id = 'iron_sword';\nalter table public.hr_item_slots enable trigger all;\n", /leave hr_item_slots .*Players may hold/);
  return out;
}

async function main() {
  const { db } = await bootReplay({ raw: true });
  const reds = [];
  for (const [name, gen] of Object.entries(LISTS)) {
    const { d, now } = await undone(db, () => played(db, name));
    const n = Object.values(now.rows).reduce((s, t) => s + t.rows.size, 0);
    if (n < 1000) { console.error(`current-lists HARNESS: ${name} wrote ${n} rows`); return 2; }
    for (const s of said(d)) reds.push(`LIST-1 supabase/current/lists/${name}.sql (tools/${gen}) is not what the chain installs: ${s}. node tools/changed-rows.mjs --new <slug> ${name}`);
    if (!said(d).length) console.log(`current-lists: ${name}, ${n} rows in ${Object.keys(now.rows).length} tables, is what the chain installs`);
  }
  for (const r of reds) console.error('  ✗ ' + r);
  if (reds.length || !process.argv.includes('--selftest')) return reds.length ? 1 : 0;
  const got = await plants(db);
  for (const [what, ok, why] of got) console.log(`  ${ok ? '✓' : '✗'} ${what}${ok ? '' : ': ' + why}`);
  const missed = got.filter((g) => !g[1]).length;
  console.log(`current-lists --selftest: ${got.length - missed}/${got.length} hold`);
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = await main().catch((e) => { console.error('current-lists HARNESS: ' + ((e && e.stack) || e)); return 2; });
