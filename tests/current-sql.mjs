#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/current-sql.mjs — THE DATABASE FUNCTIONS CAN BE READ (code verdict 2026-12-31, repair 3)
//
//   node tests/current-sql.mjs              replay the chain and hold supabase/current/ to it
//   node tests/current-sql.mjs --selftest   planted faults, each must be named; a clean control must pass
//
// mutant-anchors: none, --selftest plants its faults into the judge's input in memory, never a file
//
//   CUR-1  a supabase/current/<name>.sql that is not the text the chain installs: the file was edited with no migration, or a
//          migration changed the function and not its file (node tools/current-sql.mjs --write <name>)
//   CUR-2  an installed function no migration states whole under its own name, as it is installed, and that has no file: nobody can read what runs
//   CUR-3  a file for a function the chain no longer has
//   CUR-4  hr_apply, hr_state_of, hr_hunt_settle_session or hr_rpc_gate without a file
//   CUR-5  the files, run as SQL on the replay, leave every function as it was: what they state is what is installed
//
// ci-step: db-replay-14 | Current SQL - the text of every edited database function is in one file, and it is what runs
// ci-run: node tests/current-sql.mjs
// ci-run: node tools/mutant-gate.mjs node tests/current-sql.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay } from './schema-replay.mjs';
import { ALWAYS, currentFiles, fileText, installed, migrationsText, statementsOf, unreadable } from '../tools/current-sql.mjs';

/** Pure: `fns` (installed), `files` ({ name: text }) and `edited` (the functions no migration spells whole) in, the faults out. */
export function judge({ fns, files, edited }) {
  const out = [];
  for (const [name, text] of Object.entries(files)) {
    if (!fns[name]) { out.push(`CUR-3 supabase/current/${name}.sql: the chain has no such function, delete the file`); continue; }
    if (text !== fileText(name, fns[name])) out.push(`CUR-1 supabase/current/${name}.sql is not what the chain installs: state it whole in a migration (tools/current-sql.mjs --migration), or --write ${name} if a migration changed it`);
  }
  for (const name of edited) if (!files[name]) out.push(`CUR-2 ${name}: its installed text is in no file. A migration edited, renamed or altered it: state it whole there (tools/current-sql.mjs --migration), and only for one numbered before 4000, --write ${name}`);
  for (const name of ALWAYS) if (!files[name]) out.push(`CUR-4 ${name} has no file in supabase/current`);
  return out;
}
/** CUR-5: run `files` on `db` and name every function that is no longer as it was. */
export async function restated(db, files) {
  const was = await installed(db);
  for (const text of Object.values(files)) await db.exec(statementsOf(text));
  const now = await installed(db);
  return [...new Set([...Object.keys(was), ...Object.keys(now)])].filter((n) => JSON.stringify(was[n]) !== JSON.stringify(now[n]))
    .map((n) => `CUR-5 ${n} is not the same once its file is run`);
}

async function main() {
  const { db } = await bootReplay({ raw: true });
  const fns = await installed(db), files = currentFiles(), edited = await unreadable(db, fns, migrationsText());
  if (Object.keys(fns).length < 1000 || !Object.keys(files).length) { console.error(`current-sql HARNESS: ${Object.keys(fns).length} functions, ${Object.keys(files).length} files`); return 2; }
  const reds = [...judge({ fns, files, edited }), ...await restated(db, files)];
  if (process.argv.includes('--selftest')) {
    if (reds.length) { console.error('current-sql --selftest: the clean control is red: ' + reds[0]); return 1; }
    const without = (n) => Object.fromEntries(Object.entries(files).filter(([k]) => k !== n));
    const one = 'hr_rpc_gate', other = edited.find((n) => !ALWAYS.includes(n));
    const plants = [
      ['a word changed in a file', 'CUR-1', () => judge({ fns, edited, files: { ...files, [one]: files[one].replace('begin', 'begin  ') } })],
      ['a function changed by a migration alone', 'CUR-1', () => judge({ files, edited, fns: { ...fns, [one]: fns[one].map((o) => ({ ...o, def: o.def + ' ' })) } })],
      ['an edited function with no file', 'CUR-2', () => judge({ fns, edited, files: without(other) })],
      ['a file of a dropped function', 'CUR-3', () => judge({ fns, edited, files: { ...files, hr_gone: 'x' } })],
      ['hr_apply has no file', 'CUR-4', () => judge({ fns, edited: [], files: without('hr_apply') })],
      ['a file that states another text', 'CUR-5', async () => restated(db, { [one]: files[one].replace(/\bbegin\b/, 'begin /* planted */') })],
    ];
    const stated = (sql, more = '') => async () => {
      await db.exec('create function public.hr_planted() returns int language sql stable as $f$ select 1 $f$;' + more);
      const now = await installed(db), un = await unreadable(db, now, sql);
      const out = un.includes(PLANTED) ? judge({ fns: now, files: {}, edited: [PLANTED] }) : [];
      await db.exec(`drop function public.${PLANTED}()`);
      return out;
    };
    const PLANTED = 'hr_planted', body = '() returns int language sql stable as $f$ select 1 $f$;';
    plants.push(['a function whose text stands only under the name it had before', 'CUR-2 hr_planted', stated('create function public.hr_planted_before' + body)],
      ['a function an ALTER changed after its statement', 'CUR-2 hr_planted', stated('create function public.hr_planted' + body, 'alter function public.hr_planted() volatile;')]);
    if ((await stated('create function public.hr_planted' + body)()).length) { console.error('current-sql --selftest: a function stated whole is called unreadable'); return 1; }
    let missed = 0;
    for (const [name, rule, run] of plants) { const got = await run(), hit = got.some((r) => r.startsWith(rule)); if (!hit) missed++; console.log(`  ${hit ? '✓' : '✗'} ${name}: ${hit ? rule : 'NOT caught by ' + rule}`); }
    console.log(`current-sql --selftest: ${plants.length - missed}/${plants.length} caught`);
    return missed ? 1 : 0;
  }
  for (const r of reds) console.error('  ✗ ' + r);
  if (!reds.length) console.log(`current-sql: ${Object.keys(files).length} files are what the chain installs, and all ${Object.keys(fns).length} functions can be read`);
  return reds.length ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = await main().catch((e) => { console.error('current-sql HARNESS: ' + ((e && e.stack) || e)); return 2; });
