#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/start-file.mjs — ONE FILE THAT STARTS A NEW DATABASE (code verdict 2026-12-31, repair 7).
//
//   node tools/start-file.mjs --write [--through <migration>]   write supabase/start/start.sql from the whole history (needs PostgreSQL 17)
//   psql -v ON_ERROR_STOP=1 -f supabase/start/start.sql          start a new database, then apply every migration after `through`
//
// WHY. A new database was 1,725 files played one after another, 92 MB, and most of it wrote rows a later file wrote again. This file is where
// they end: every table, function, permission, row and job, as PostgreSQL's own pg_dump writes them, once.
//
// WHERE IT MAY RUN. On a new database only: it refuses one that has the game's tables, so it can never touch a player. LIVE NEVER RUNS IT, and
// nothing about live changes: live has applied the files this one stands for, they stay in supabase/migrations as its record, and the next
// migration is the same file for both. It opens and closes its own transaction, so a psql told to carry on after the refusal changes nothing
// either. supabase/start/start.json names the last file folded and the fingerprint of all of them.
//
// WHAT IS NOT COPIED. A secret: each new database makes its own (SECRETS). The clock of the build: a stamp is written as now(). The build's own
// measurements (LOGS). Sign-ins, passwords and vault keys are in no migration, so they are not here either.
// WHAT A PERSON STILL ADDS on a real one: the engine's own sign-in (hr_engine_login, with its password), the vault's keys, the sign-up hook and
// the other Auth settings (site address, email sender, sign-up limits), the edge functions with their secrets, and the Realtime and API settings.
// Profile picture storage is left out: no player can upload one since 1344-avatars-no-upload.sql.
// The scheduled jobs are made paused. A replay asks for them running: select set_config('hearthrise.start_jobs', 'on', false).
//
// --write: a PostgreSQL 17 server (HR_PG_PORT, tools/pg-replay.mjs) and its pg_dump, HR_PG_DUMP (a command that takes pg_dump's own words; the
// container's is `docker run --rm --network host --entrypoint pg_dump supabase/postgres:<tag> -h 127.0.0.1`).
// tests/start-file.mjs plays it beside the whole history and asks that nothing differs.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { ROOT, chainFiles } from '../tests/schema-replay.mjs';

export const DIR = join(ROOT, 'supabase', 'start');
export const START = join(DIR, 'start.sql'), RECORD = join(DIR, 'start.json');
/** The schemas the game owns. */
export const SCHEMAS = Object.freeze(['public', 'hr_ops']);
/** Rows the build measured of itself: a new database starts with none. */
export const LOGS = Object.freeze(['public.maintenance_log', 'public.hr_db_samples', 'hr_ops.capacity_samples']);
/** Tables whose column holds a secret: { table: the column's place in a row }. */
const SECRETS = Object.freeze({ 'public.hr_server_secrets': 1 });
const FRESH = "sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'utf8'))";

const lf = (s) => String(s).replace(/\r/g, '');
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
const id = (s) => `"${String(s).replace(/"/g, '""')}"`;

/** The files up to and with `through`, and one fingerprint of their names and text. */
export async function folded(through) {
  const files = await chainFiles(), at = files.findIndex(([n]) => n === through);
  if (at < 0) throw new Error(`${through} is not in the chain`);
  const h = createHash('sha256'), part = files.slice(0, at + 1);
  for (const [name, path] of part) h.update(name).update('\0').update(lf(readFileSync(path, 'utf8'))).update('\0');
  return { through, files: part.length, sha256: h.digest('hex'), after: files.slice(at + 1).map(([n]) => n) };
}
export const record = () => JSON.parse(readFileSync(RECORD, 'utf8'));

/** pg_dump's text as this file carries it. `clock`: [from, to], the build's own hours, as the dump spells them. */
export function rowsMadeNew(dump, [from, to]) {
  let table = '', gone = false;
  const out = [];
  for (const line of lf(dump).split('\n')) {
    /* the versions of the server and of pg_dump are the builder's, not the game's */
    if (/^\\(un)?restrict |^-- Dumped (?:from|by) /.test(line)) continue;
    /* a log starts empty, so its counter starts at one */
    if (LOGS.some((t) => line.startsWith(`SELECT pg_catalog.setval('${t}_`))) { out.push(line.replace(/', \d+, (true|false)\);$/, "', 1, false);")); continue; }
    /* a setting is this file's alone: the session that ran it is left as it was */
    if (/^SET /.test(line)) { out.push(line.replace(/^SET /, 'SET LOCAL ')); continue; }
    if (line.startsWith("SELECT pg_catalog.set_config('search_path', '', false)")) { out.push("SELECT pg_catalog.set_config('search_path', '', true);"); continue; }
    const m = /^INSERT INTO (\S+) (?:OVERRIDING \w+ VALUE )?VALUES( |$)/.exec(line);
    if (m) { table = m[1]; gone = LOGS.includes(table); }
    const row = m || /^\t\(/.test(line);
    if (row && gone) { if (/;$/.test(line)) gone = false; continue; }
    if (!row) { out.push(line); continue; }
    let l = line.replace(/'(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d+)?\+00)'/g, (all, at) => (at < from || at > to ? all : /:00:00\+00$/.test(at) ? "date_trunc('hour', now())" : 'now()'));
    /* the same clock kept as text (a setting): written as the migrations write it, to_jsonb(now()) as words */
    l = l.replace(/'(\d{4}-\d\d-\d\d)T(\d\d:\d\d:\d\d(?:\.\d+)?\+00):00'/g, (all, d, t) => (`${d} ${t}` < from || `${d} ${t}` > to ? all : "to_jsonb(now()) #>> '{}'"));
    if (SECRETS[table] !== undefined && /'\\x[0-9a-f]{64}'/.test(l)) l = l.replace(/'\\x[0-9a-f]{64}'/, FRESH);
    out.push(l);
  }
  return out.join('\n');
}

/** The grants the files give a role of Supabase's own, which the replay's stand-in does not have: [{ fn, role }], a function the game no longer has left out. */
export async function platformGrants(query, texts) {
  const seen = new Map();
  for (const m of texts.join('\n').matchAll(/grant execute on function (public\.\w+\([^()]*\))\s+to (supabase_\w+)/g)) seen.set(m[1] + m[2], { fn: m[1], role: m[2] });
  const out = [];
  for (const g of seen.values()) if ((await query(`select to_regprocedure(${lit(g.fn)}) is not null as ok`))[0].ok) out.push(g);
  return out;
}

/** What the game keeps outside its own schemas, read from the catalogue of the database it was built on. */
export async function outside(query, texts) {
  const before = [], after = [];
  for (const r of await query(`select rolname::text as n, rolcanlogin as login, rolinherit as inh from pg_roles where rolname like 'hr\\_%' order by 1`)) {
    if (r.login) throw new Error(`${r.n} signs in: a role with a password is made by hand, never here`);
    before.push(`do $r$ begin if not exists (select 1 from pg_roles where rolname = ${lit(r.n)}) then create role ${id(r.n)} nologin ${r.inh ? 'inherit' : 'noinherit'}; end if; end $r$;`);
  }
  for (const m of await query(`select g.rolname::text as g, m.rolname::text as m from pg_auth_members x join pg_roles g on g.oid = x.roleid join pg_roles m on m.oid = x.member where g.rolname like 'hr\\_%' order by 1, 2`)) before.push(`grant ${id(m.g)} to ${id(m.m)};`);
  for (const r of await query(`select r.rolname::text as n, c.cfg from pg_roles r, unnest(r.rolconfig) as c(cfg) where r.rolname in ('anon', 'authenticated', 'authenticator', 'service_role') order by 1, 2`)) {
    const at = r.cfg.indexOf('='); after.push(`alter role ${id(r.n)} set ${r.cfg.slice(0, at)} to ${lit(r.cfg.slice(at + 1))};`);
  }
  for (const t of await query(`select pg_get_triggerdef(t.oid) as def, t.tgname::text as n, c.oid::regclass::text as tab from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and c.relnamespace = 'auth'::regnamespace order by t.oid`)) {
    after.push(`drop trigger if exists ${id(t.n)} on ${t.tab};\n${t.def.replace(/EXECUTE FUNCTION (?!\w+\.)/, 'EXECUTE FUNCTION public.')};`);
  }
  for (const e of await query(`select e.evtname::text as n, e.evtevent::text as ev, e.evttags as tags, p.pronamespace::regnamespace::text || '.' || p.oid::regprocedure::text as fn from pg_event_trigger e join pg_proc p on p.oid = e.evtfoid where p.pronamespace = 'public'::regnamespace order by 1`)) {
    after.push(`drop event trigger if exists ${id(e.n)};\ncreate event trigger ${id(e.n)} on ${e.ev}${e.tags ? ` when tag in (${e.tags.map(lit).join(', ')})` : ''} execute function ${e.fn};`);
  }
  for (const d of await query(`select d.defaclobjtype::text as t, d.defaclacl::text as acl from pg_default_acl d where d.defaclnamespace = 0 order by 1`)) {
    if (d.t !== 'f' || !/^\{postgres=X\/postgres\}$/.test(d.acl)) throw new Error(`a default permission this file cannot write: ${d.t} ${d.acl}`);
    after.push('alter default privileges revoke execute on functions from public;');
  }
  if ((await query(`select to_regprocedure('public.hr_realtime_policies()') is not null as ok`))[0].ok) {
    after.push(`-- who may listen on a live channel (the stand-in has no realtime schema)\ndo $rt$ begin if to_regclass('realtime.messages') is not null then perform public.hr_realtime_policies(); end if; end $rt$;`);
  }
  for (const g of await platformGrants(query, texts)) {
    after.push(`do $g$ begin if exists (select 1 from pg_roles where rolname = ${lit(g.role)}) then grant execute on function ${g.fn} to ${g.role}; end if; end $g$;`);
  }
  const jobs = await query(`select jobname::text as n, schedule::text as s, command::text as c from cron.job order by jobid`);
  after.push(`-- THE JOBS, paused unless the caller asks for them running\ndo $jobs$\ndeclare r record; v_id bigint; v_on boolean := coalesce(current_setting('hearthrise.start_jobs', true), '') = 'on';\nbegin\n  for r in select * from (values\n${jobs.map((j) => `    (${lit(j.n)}, ${lit(j.s)}, ${lit(lf(j.c))})`).join(',\n')}\n  ) as j(name, schedule, command) loop\n    v_id := cron.schedule(r.name, r.schedule, r.command);\n    if not v_on then perform cron.alter_job(v_id, active := false); end if;\n  end loop;\nend $jobs$;`);
  return { before, after };
}

const HEAD = (rec) => `-- supabase/start/start.sql: A NEW DATABASE, in one transaction (tools/start-file.mjs writes it, never by hand).
-- It is where ${rec.files} files end, the last of them ${rec.through}. Apply every migration after that one next.
-- NEVER ON LIVE, and never on a database with the game in it: the first statement refuses, and everything after it is in the same transaction.

begin;

do $new$
begin
  if to_regclass('public.player_state') is not null or to_regclass('public.hr_items') is not null then
    raise exception 'start.sql: this database already has the game in it. It starts a NEW database and nothing else; apply the migrations it has not had';
  end if;
end $new$;

-- The scheduler and the caller the jobs need. A new Supabase database has neither until it is asked; the replay's stand-in brings its own.
set local search_path = public;
do $ext$
begin
  if to_regnamespace('cron') is null then create extension if not exists pg_cron; end if;
  if to_regnamespace('net') is null and exists (select 1 from pg_available_extensions where name = 'pg_net') then create extension if not exists pg_net; end if;
end $ext$;

-- What a new Supabase database gives anon, authenticated and service_role on everything made in public: taken back first, so each permission
-- below is the only one. The game's own defaults are set again at the end.
do $defaults$
declare r record;
begin
  for r in select x.kind, g.name from (values ('tables'), ('functions'), ('sequences')) as x(kind) cross join (values ('anon'), ('authenticated'), ('service_role')) as g(name) loop
    execute format('alter default privileges in schema public revoke all on %s from %I', r.kind, r.name);
  end loop;
end $defaults$;
`;

export function startText(rec, dump, clock, out) {
  /* public is there already; a second CREATE SCHEMA is the one line of the dump a new database refuses */
  const body = rowsMadeNew(dump, clock).replace(/^CREATE SCHEMA public;$/m, 'CREATE SCHEMA IF NOT EXISTS public;');
  return `${HEAD(rec)}\n-- THE ROLES\n${out.before.join('\n')}\n\n${body.replace(/^--\n-- Name: SCHEMA public; Type: COMMENT.*\n--\n/m, '').trim()}\n\nSELECT pg_catalog.set_config('search_path', 'public', true);\n\n-- OUTSIDE THE GAME'S OWN SCHEMAS\n${out.after.join('\n\n')}\n\ncommit;\n`;
}

async function write(through) {
  const files = await chainFiles(), rec = await folded(through || files.at(-1)[0]);
  const dumper = (process.env.HR_PG_DUMP || '').split(' ').filter(Boolean);
  if (!dumper.length) throw new Error('HR_PG_DUMP: the command that runs PostgreSQL 17\'s pg_dump');
  const { rawChain } = await import('./pg-replay.mjs');
  const { name, port, query, close } = await rawChain({ through: rec.through, log: console.log });
  try {
    const [{ a, b }] = await query(`select to_char(min(at), 'YYYY-MM-DD HH24:00:00+00') as a, to_char(now(), 'YYYY-MM-DD HH24:MI:SS+00') as b from public.hr_server_secrets`);
    /* rows in their key's order, not where the build happened to leave them: two builds write the same file */
    for (const t of await query(`select i.indrelid::regclass::text as t, c.relname::text as i from pg_index i join pg_class c on c.oid = i.indexrelid where i.indisprimary and c.relnamespace::regnamespace::text in (${SCHEMAS.map(lit).join(', ')}) and (select relkind from pg_class where oid = i.indrelid) = 'r'`)) {
      await query(`cluster ${t.t} using ${id(t.i)}`);
      await query(`alter table ${t.t} set without cluster`);
    }
    /* a counter stands at its rows, not at what the build's rolled-back self-checks burned */
    for (const q of await query(`select d.objid::regclass::text as s, d.refobjid::regclass::text as t, quote_ident(a.attname) as c from pg_depend d join pg_class q on q.oid = d.objid and q.relkind = 'S' join pg_attribute a on a.attrelid = d.refobjid and a.attnum = d.refobjsubid where d.classid = 'pg_class'::regclass and d.refclassid = 'pg_class'::regclass and d.deptype in ('a', 'i') and q.relnamespace::regnamespace::text in (${SCHEMAS.map(lit).join(', ')})`)) {
      await query(`select setval(${lit(q.s)}, coalesce(max(${q.c}), 1), max(${q.c}) is not null) from ${q.t}`);
    }
    const dump = execFileSync(dumper[0], [...dumper.slice(1), '-p', String(port), '-U', 'postgres', ...SCHEMAS.map((s) => '--schema=' + s), '--no-owner', '--inserts', '--rows-per-insert=100', name], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, PGTZ: 'UTC' } });
    const text = startText(rec, dump, [a, b], await outside(query, files.map(([, path]) => lf(readFileSync(path, 'utf8')))));
    mkdirSync(DIR, { recursive: true });
    writeFileSync(START, text);
    writeFileSync(RECORD, JSON.stringify({ through: rec.through, files: rec.files, sha256: rec.sha256 }, null, 2) + '\n');
    console.log(`start-file: supabase/start/start.sql, ${(text.length / 1e6).toFixed(1)} MB, stands for ${rec.files} files through ${rec.through}`);
  } finally { await close(); }
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] !== '--write') { console.error('start-file: --write [--through <migration>]'); process.exit(2); }
  write(argv.includes('--through') ? argv[argv.indexOf('--through') + 1] : null).then(() => process.exit(0), (e) => { console.error('start-file: ' + (e.message || e)); process.exit(1); });
}
