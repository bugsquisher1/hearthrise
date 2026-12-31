#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/current-sql.mjs — THE CURRENT TEXT OF THE DATABASE FUNCTIONS, ONE READABLE FILE EACH (code verdict 2026-12-31, repair 3).
//
//   node tools/current-sql.mjs --write [name ...]            write supabase/current/<name>.sql from the replayed chain
//   node tools/current-sql.mjs --migration <slug> <name ...>  a new migration that states those files' text whole
//   node tools/current-sql.mjs --write --out <dir> --after <a.sql,b.sql>   the same with files applied on top that are not in the
//                                                            repo (a private security file), written outside it
//
// WHY. 362 migrations edit an installed function by find and replace, so the text that runs was in no file: 234 of the 1,629 functions
// at v0.3.60, hr_apply, hr_state_of, hr_hunt_settle_session and hr_rpc_gate among them. To read one you had to rebuild the database.
//
// TO CHANGE A FUNCTION: edit supabase/current/<name>.sql, then --migration <slug> <name>. The migration carries the whole text, so a
// review reads the change as the diff of the current file, and two lanes changing one function meet as a plain merge conflict there.
//
// tests/current-sql.mjs holds every file to what the chain installs, and names a function whose text is in no file.
// Each file is pg_get_functiondef's answer, every overload, in signature order. `create or replace` keeps the grants; a migration that
// adds a function still writes its own.
// ════════════════════════════════════════════════════════════════════════
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { ROOT, bootReplay, closeReplays } from '../tests/schema-replay.mjs';

export const DIR = join(ROOT, 'supabase', 'current');
/** Held in a file whatever wrote them last: the functions every save, page load and door goes through. */
export const ALWAYS = Object.freeze(['hr_apply', 'hr_state_of', 'hr_hunt_settle_session', 'hr_rpc_gate']);

const lf = (s) => String(s).replace(/\r/g, '');

/** Every function of `public` the database holds: { name: [{ sig, src, def }] }, overloads in signature order. */
export async function installed(db) {
  const { rows } = await db.query(`select p.proname::text as name, p.oid::regprocedure::text as sig, p.prosrc as src, pg_get_functiondef(p.oid) as def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang
    where n.nspname = 'public' and p.prokind in ('f', 'p') and l.lanname in ('sql', 'plpgsql')
      and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e')
    order by p.proname, p.oid::regprocedure::text`);
  const out = Object.create(null);
  for (const r of rows) (out[r.name] = out[r.name] || []).push({ sig: r.sig, src: lf(r.src), def: lf(r.def) });
  return out;
}

/** The file of one function: its overloads whole. */
export function fileText(name, overloads) {
  return `-- supabase/current/${name}.sql: ${name} AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> ${name}\n`
    + overloads.map((o) => `\n${o.def.replace(/\n+$/, '')};\n`).join('');
}
/** The statements of such a file, its header line gone. */
export const statementsOf = (text) => lf(text).replace(/^--[^\n]*\n/, '');

/** Every `create function` in the migrations' text, by the name it states: { name: [offset] }. */
function statements(migrations) {
  const out = Object.create(null);
  for (const m of migrations.matchAll(/\bcreate\s+(?:or\s+replace\s+)?(?:function|procedure)\s+(?:public\.)?"?([a-z0-9_]+)"?\s*\(/gi)) (out[m[1].toLowerCase()] = out[m[1].toLowerCase()] || []).push(m.index);
  return out;
}
/** The statement at `at`, whole, when its body is `src`; else ''. */
function statementAt(migrations, at, src) {
  const tail = migrations.slice(at, at + 4e5), q = /\bas\s+(\$\w*\$|')/i.exec(tail);
  if (!q) return '';
  const from = q.index + q[0].length;
  const body = q[1] === "'" ? src.replace(/'/g, "''") : src;
  if (!tail.startsWith(body + q[1], from)) return '';
  return tail.slice(0, tail.indexOf(';', from + body.length + q[1].length)).replace(/^create\s+(?:or\s+replace\s+)?/i, 'create or replace ');
}
/**
 * The functions nobody can read in the migrations (`migrations`: every migration's text, joined). One counts as readable only when a
 * statement under ITS OWN NAME, run on `db`, leaves it exactly as it is installed: a body that stands under the name it had before a
 * rename, or whose volatility or settings a later ALTER changed, is not readable there. Everything it runs is rolled back.
 */
export async function unreadable(db, fns, migrations) {
  const at = statements(migrations), out = [];
  await db.exec('begin; set local check_function_bodies = off; set local search_path = public');
  try {
    for (const [name, overloads] of Object.entries(fns)) for (const o of overloads) {
      let same = false;
      for (const i of (at[name] || []).slice().reverse()) {
        const sql = statementAt(migrations, i, o.src);
        if (!sql) continue;
        await db.exec('savepoint one');
        try { await db.exec(sql); same = lf((await db.query('select pg_get_functiondef($1::regprocedure) as d', [o.sig])).rows[0].d) === o.def; } catch { /* it no longer runs: not readable there */ }
        await db.exec('rollback to savepoint one');
        if (same) break;
      }
      if (!same) { out.push(name); break; }
    }
  } finally { await db.exec('rollback'); }
  return out;
}

export function migrationsText() {
  const d = join(ROOT, 'supabase', 'migrations');
  return readdirSync(d).filter((f) => f.endsWith('.sql')).map((f) => lf(readFileSync(join(d, f), 'utf8'))).join('\n');
}
/** The files there are: { name: text }. */
export function currentFiles(dir = DIR) {
  if (!existsSync(dir)) return {};
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => [f.slice(0, -4), lf(readFileSync(join(dir, f), 'utf8'))]));
}

async function write(names, dir, after) {
  const { db } = await bootReplay({ raw: true });
  for (const f of after) await db.exec(readFileSync(f, 'utf8'));
  const fns = await installed(db);
  const all = migrationsText() + after.map((f) => '\n' + lf(readFileSync(f, 'utf8'))).join('');
  const want = names.length ? names : [...new Set([...ALWAYS, ...await unreadable(db, fns, all), ...Object.keys(currentFiles(dir))])].sort();
  await closeReplays();
  mkdirSync(dir, { recursive: true });
  let n = 0;
  for (const name of want) {
    if (!fns[name]) { console.error(`current-sql: ${name} is not in the database the chain builds${existsSync(join(dir, name + '.sql')) ? ' (delete its file)' : ''}`); process.exitCode = 1; continue; }
    writeFileSync(join(dir, name + '.sql'), fileText(name, fns[name])); n++;
  }
  console.log(`current-sql: ${n} function file(s) written to ${dir}`);
}

function migration(slug, names) {
  const have = currentFiles();
  const missing = names.filter((n) => !have[n]);
  if (!names.length || missing.length) throw new Error(names.length ? `no supabase/current file for ${missing.join(', ')}: --write ${missing.join(' ')} first` : 'name the functions the migration states');
  const said = execFileSync('node', [join(ROOT, 'tools', 'new-migration.mjs'), slug], { cwd: ROOT, encoding: 'utf8' });
  const file = (/(\d{4}-[a-z0-9-]+\.sql)/.exec(said) || [])[1];
  if (!file) throw new Error('new-migration.mjs named no file: ' + said);
  const path = join(ROOT, 'supabase', 'migrations', basename(file));
  writeFileSync(path, readFileSync(path, 'utf8').replace(/\n*$/, '\n') + names.map((n) => `\n-- ${n}, whole (supabase/current/${n}.sql)\n${statementsOf(have[n]).replace(/^\n/, '')}`).join(''));
  console.log(`current-sql: supabase/migrations/${file} states ${names.join(', ')} whole. Write why at its top, and its self-check at its end.`);
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv.splice(i, 2)[1]; };
  const out = opt('--out'), after = (opt('--after') || '').split(',').filter(Boolean);
  try {
    if (after.length && !out) throw new Error('--after needs --out: what is not in the repo is never written into it');
    if (argv[0] === '--write') await write(argv.slice(1), out || DIR, after);
    else if (argv[0] === '--migration') migration(argv[1], argv.slice(2));
    else throw new Error('--write [name ...] or --migration <slug> <name ...>');
  } catch (e) { console.error('current-sql: ' + (e.message || e)); process.exitCode = 2; }
}
