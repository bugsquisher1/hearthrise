#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// services/one-machine/move.mjs — THE GAME'S DATABASE FROM ONE SUPABASE DATABASE TO ANOTHER, AND THE PROOF IT ALL CAME.
//
//   MOVE_FROM=<url> node services/one-machine/move.mjs close                  the game stops: jobs paused, no part of the game can enter the database, everyone's connection dropped. `open` undoes it
//   MOVE_FROM=<url> MOVE_TO=<url> node services/one-machine/move.mjs copy    from a closed source (MOVE_REHEARSE=yes: from one still played). The target must hold no game yet,
//                                                                             unless MOVE_REPLACE=yes: then the older game there makes way
//   ENGINE_HASH=<what the game runs now> node services/one-machine/move.mjs engine    BEFORE closing: is the hunt engine in this folder that very one? (`curl <project>/functions/v1/hr-accrue` says its payload_sha256)
//   MOVE_TO=<url> ENGINE_PASSWORD=.. TICK_SECRET=.. PUBLISHABLE_KEY=.. HUNTS_AT=<address> ENGINE_HASH=.. move.mjs arrive    the same question again, points the copy at its own machine and starts its jobs
//   MOVE_FROM=<url> MOVE_TO=<url> node services/one-machine/move.mjs check   every row of every table, both sides
//
// Both ways: Supabase to the machine, and the machine back to Supabase. The source is only ever read, in one snapshot.
// ALL OR NOTHING: every condition is checked on both sides before anything is read, and the target changes in ONE transaction: whatever stops it, the older game
// there is still there, whole. Both sides take Supabase's ordinary `postgres` login and no other: a hosted project has no other, and what another login makes can't be changed later.
// While this is not cleared for live, it takes databases on this machine, and one Supabase project made for practice and named on purpose: MOVE_PRACTICE=<its name in the address>, over a
// locked link that proves the other side: ...supabase.co:5432/postgres?sslmode=verify-full (or its session pooler), with the project's certificate in DB_CA and NODE_EXTRA_CA_CERTS. Never live's own.
//
// A dump of the game's schemas is not the whole game. These live outside them, and each is carried and checked by name:
//   the engine's roles and their limits · the accounts, sign-ins and passwords (auth) · the triggers on auth.users ·
//   the rules on live updates (realtime) and pictures (storage) · the event triggers · the scheduled jobs · the vault's secrets.
// Scheduled jobs arrive PAUSED: `arrive` starts them once this side is the game, so no two databases run one.
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const IMAGE = /image: (supabase\/postgres:\S+)/.exec(readFileSync(new URL('./compose.yml', import.meta.url), 'utf8'))[1];
const HERE = /^(127\.0\.0\.1|localhost|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;
const FROM = process.env.MOVE_FROM || '', TO = process.env.MOVE_TO || '';
const say = (t0, text) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${text}`);
const lit = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
const id = (s) => `"${String(s).replace(/"/g, '""')}"`;
const LIVE = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(readFileSync(new URL('../../src/net/supabase-bootstrap.js', import.meta.url), 'utf8'))?.[1];
/** Why this address may not be used, or null. */
export function notAllowed(url, practice = process.env.MOVE_PRACTICE || '', ca = process.env.DB_CA && process.env.NODE_EXTRA_CA_CERTS) {
  const u = new URL(url), who = decodeURIComponent(u.username); if (HERE.test(u.hostname)) return null;
  if (!LIVE || url.includes(LIVE) || practice === LIVE) return 'this tool is not cleared for the live game';
  const named = /^[a-z0-9]{20}$/.test(practice) && u.port === '5432' && ((u.hostname === `db.${practice}.supabase.co` && who === 'postgres') || (/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname) && who === `postgres.${practice}`));
  if (!named) return 'this tool is not cleared for a database off this machine, but for the practice project named in MOVE_PRACTICE';
  return u.searchParams.getAll('sslmode').join() === 'verify-full' && ca ? null : 'the practice project is reached over a proven link alone: ?sslmode=verify-full, with its certificate in DB_CA and NODE_EXTRA_CA_CERTS';
}
for (const u of [FROM, TO].filter(Boolean)) { const no = notAllowed(u); if (no) { console.error(no); process.exit(2); } }

/* the game's schemas: everything that is neither Postgres's, Supabase's nor an extension's */
const PLATFORM = ['auth', 'storage', 'realtime', '_realtime', 'vault', 'cron', 'net', 'extensions', 'graphql', 'graphql_public', 'pgbouncer', 'supabase_functions', 'supabase_migrations', 'information_schema'];
/* sign-in tables that are the service's own bookkeeping; every other auth table is an account's */
const AUTH_SKIP = ['schema_migrations', 'instances'];

const open = (url) => postgres(url, { max: 1, prepare: false, onnotice: () => {}, connection: { application_name: 'hr-move' } });
const ASIDE = 'hraside_';
const schemasOf = async (sql) => (await sql`select nspname::text as n from pg_namespace where nspname !~ '^(pg_|hraside_)' and not nspname = any(${PLATFORM}) order by 1`).map((r) => r.n);
const authTables = async (sql) => (await sql`select tablename::text as t from pg_tables where schemaname = 'auth' order by 1`).map((r) => r.t).filter((t) => !AUTH_SKIP.includes(t));
const isSupabase = async (sql) => (await sql`select to_regclass('auth.schema_migrations') is not null as ok`)[0].ok;

/** What the game keeps outside its own schemas, as SQL that puts it back. */
async function outside(sql) {
  const out = { roles: [], after: [], jobs: [], secrets: [] };
  for (const r of await sql`select rolname::text as n, rolcanlogin as login, rolinherit as inh, rolconnlimit as lim, rolconfig as cfg
      from pg_roles where rolname like 'hr\\_%' order by rolcanlogin, 1`) {
    out.roles.push(`do $r$ begin if not exists (select 1 from pg_roles where rolname = ${lit(r.n)}) then create role ${id(r.n)}; end if; end $r$;`);
    out.roles.push(`alter role ${id(r.n)} with ${r.login ? 'login' : 'nologin'} ${r.inh ? 'inherit' : 'noinherit'} connection limit ${r.lim};`);
    for (const c of r.cfg || []) { const at = c.indexOf('='); out.roles.push(`alter role ${id(r.n)} set ${c.slice(0, at)} to ${lit(c.slice(at + 1))};`); }
  }
  for (const m of await sql`select g.rolname::text as g, m.rolname::text as m, x.inherit_option as i, x.set_option as s from pg_auth_members x join pg_roles g on g.oid = x.roleid join pg_roles m on m.oid = x.member
      where g.rolname like 'hr\\_%' or m.rolname like 'hr\\_%' order by 1, 2`) {
    if (m.m !== 'supabase_admin') out.roles.push(`grant ${id(m.g)} to ${id(m.m)} with inherit ${m.i}, set ${m.s};`);
  }
  for (const r of await sql`select r.rolname::text as n, c.cfg from pg_roles r, unnest(r.rolconfig) as c(cfg)
      where r.rolname in ('anon','authenticated','authenticator','service_role') and (c.cfg like 'statement_timeout=%' or c.cfg like 'lock_timeout=%' or c.cfg like 'pgrst.%') order by 1, 2`) {
    const at = r.cfg.indexOf('='); out.after.push(`alter role ${id(r.n)} set ${r.cfg.slice(0, at)} to ${lit(r.cfg.slice(at + 1))};`);
  }
  const game = await schemasOf(sql);
  for (const t of await sql`select pg_get_triggerdef(t.oid) as def, t.tgname::text as n, c.oid::regclass::text as tab, t.tgenabled::text as en from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
      where not t.tgisinternal and c.relnamespace::regnamespace::text in ('auth','storage','realtime') and p.pronamespace::regnamespace::text = any(${game}) order by 3, 2`)
    out.after.push(`drop trigger if exists ${id(t.n)} on ${t.tab};\n${t.def};`);
  for (const p of await sql`select * from pg_policies where schemaname in ('auth','storage','realtime') and policyname like 'hr%' order by schemaname, tablename, policyname`) {
    const tab = `${id(p.schemaname)}.${id(p.tablename)}`, roles = (Array.isArray(p.roles) ? p.roles : String(p.roles).replace(/[{}]/g, '').split(',')).map((r) => (r === 'public' ? 'public' : id(r))).join(', ');
    out.after.push(`do $p$ begin if to_regclass(${lit(tab)}) is not null then drop policy if exists ${id(p.policyname)} on ${tab};
      create policy ${id(p.policyname)} on ${tab} as ${p.permissive} for ${p.cmd} to ${roles}${p.qual ? ` using (${p.qual})` : ''}${p.with_check ? ` with check (${p.with_check})` : ''}; end if; end $p$;`);
  }
  for (const e of await sql`select e.evtname::text as n, e.evtevent::text as ev, e.evttags as tags, pg_get_userbyid(p.proowner)::text as owner, p.oid::regprocedure::text as fn from pg_event_trigger e join pg_proc p on p.oid = e.evtfoid where p.pronamespace::regnamespace::text = any(${game}) order by 1`)
    out.after.push(`set role ${id(e.owner)};\ncreate event trigger ${id(e.n)} on ${e.ev}${e.tags ? ` when tag in (${e.tags.map(lit).join(', ')})` : ''} execute function ${e.fn};\nreset role;`);
  for (const p of await sql`select tablename::text as t, schemaname::text as s from pg_publication_tables where pubname = 'supabase_realtime' order by 1`)
    out.after.push(`do $p$ begin alter publication supabase_realtime add table ${id(p.s)}.${id(p.t)}; exception when duplicate_object then null; end $p$;`);
  out.jobs = await sql`select jobname::text as name, schedule::text as schedule, command::text as command, active from cron.job order by jobname`;
  if ((await sql`select to_regclass('vault.decrypted_secrets') is not null as ok`)[0].ok)
    out.secrets = await sql`select name::text as name, coalesce(description, '') as description, decrypted_secret as secret from vault.decrypted_secrets order by name`;
  return out;
}

/* the image's own pg_dump and psql, on this machine's network; the url travels in the environment, never on a command line */
const tool = (url, dir, args, { alone = false } = {}) => {
  const u = new URL(url), at = alone ? [] : ['-h', u.hostname, '-p', u.port || '5432', '-U', decodeURIComponent(u.username), '-d', u.pathname.slice(1)];
  try {
    const proven = HERE.test(u.hostname) ? [] : ['-v', `${process.env.DB_CA}:/db-ca.crt:ro`, '-e', 'PGSSLMODE=verify-full', '-e', 'PGSSLROOTCERT=/db-ca.crt'];
    return execFileSync('docker', ['run', '--rm', '--network', 'host', '--user', '0', '-v', `${dir}:/move`, ...proven, '-e', 'PGPASSWORD', '--entrypoint', args[0], IMAGE, ...at, ...args.slice(1)],
      { env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password) }, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).toString();
  } catch (e) { const all = String(e.stderr || e.message), at = all.search(/ERROR|FATAL|error:/); throw new Error(`${args[0]}: ${all.slice(Math.max(0, at - 60)).slice(0, 1500)}`); }
};

/* the sign-in tables' columns: two versions of the service with the same tables understand each other's accounts */
const authShape = async (sql) => new Map((await sql`select c.relname::text as t, string_agg(a.attname || ' ' || y.typnamespace::regnamespace || '.' || y.typname || ' ' || a.atttypmod, ', ' order by a.attname) as cols from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped join pg_type y on y.oid = a.atttypid
    where c.relkind = 'r' and c.relnamespace = 'auth'::regnamespace and not c.relname = any(${AUTH_SKIP}) group by 1`).map((r) => [r.t, r.cols]));
/* A CLOSED GAME. Read-only is only a default, and the page's own server opens each save as READ WRITE over it: so nobody but `postgres` may ENTER a closed database.
   What stood before (who could enter, which jobs ran, the database's own note) is kept in the note on the database, for `open` and `arrive` to put back. */
const noteOf = async (sql) => { const [{ note }] = await sql`select shobj_description(oid, 'pg_database') as note from pg_database where datname = current_database()`, m = /^closed by move\.mjs (\{.*\})$/s.exec(note || ''); return m ? JSON.parse(m[1]) : null; };
const enter = (sql) => sql`select rolname::text as n from pg_roles where rolcanlogin and not rolsuper and rolname <> 'postgres' and has_database_privilege(oid, current_database(), 'connect') order by 1`.then((r) => r.map((x) => x.n));
const closed = async (sql) => !!(await noteOf(sql)) && !(await enter(sql)).length;
/* every row the game or its accounts ever added, changed or removed: it stands still while the game is closed */
const written = async (sql) => (await sql`select coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::text as n from pg_stat_all_tables where schemaname::text = any(${await schemasOf(sql)}) or (schemaname = 'auth' and not relname = any(${AUTH_SKIP}))`)[0].n;
const LATE = 'the source was written to after it was closed: close it again and copy it again';
const late = async (sql) => { const n = await noteOf(sql); return !!n && n.written !== await written(sql); };
const pen = async (t, db, note) => t.unsafe(`comment on database ${id(db)} is ${lit(note === null ? null : typeof note === 'string' ? note : `closed by move.mjs ${JSON.stringify(note)}`)}`);
/** The door as it was; the jobs that ran. */
async function reopen(t) {
  await t.unsafe('set transaction read write'); const [{ db }] = await t`select current_database()::text as db`, was = await noteOf(t);
  for (const [who, option] of was?.enter || []) await t.unsafe(`grant connect on database ${id(db)} to ${who === null ? 'public' : id(who)}${option ? ' with grant option' : ''}`);
  await t.unsafe(`alter database ${id(db)} reset default_transaction_read_only`); if (was) await pen(t, db, was.said); return was?.jobs || [];
}

/** Everything that could stop the move halfway, asked before anything is read or touched. */
export async function ready(src, dst) {
  const no = [], me = async (s) => (await s`select current_user::text as u`)[0].u;
  for (const [side, s] of [['source', src], ['target', dst]]) { const u = await me(s); if (u !== 'postgres') no.push(`the ${side} is signed in as ${u}: use the postgres login`); }
  const full = await isSupabase(src), [held] = await dst`select count(*)::int as n from pg_tables where not schemaname = any(${PLATFORM}) and schemaname !~ '^(pg_|hraside_)'`;
  if (full) {
    const a = await authShape(src), b = await authShape(dst);
    for (const [t, cols] of a) if (b.get(t) !== cols) no.push(`the sign-in table auth.${t} is not the same on both sides: bring the sign-in service to the same version first`);
  }
  if (held.n && process.env.MOVE_REPLACE !== 'yes') no.push(`the target already holds ${held.n} game tables; copy only fills an empty one (MOVE_REPLACE=yes puts this game in their place)`);
  if ((await dst`select count(*)::int as n from cron.job where active`)[0].n) no.push('the target still runs its scheduled jobs: close it first');
  if (full && process.env.MOVE_REHEARSE !== 'yes' && !(await closed(src))) no.push('the source is still open, and what is played after the copy would be lost: move.mjs close it first (MOVE_REHEARSE=yes for a rehearsal)');
  else if (full && await late(src)) no.push(LATE);
  return { no, held: held.n, full };
}

export async function copy(from = FROM, to = TO) {
  const t0 = Date.now(), dir = mkdtempSync(join(tmpdir(), 'hr-move-'));
  const src = open(from), dst = open(to);
  try {
    const { no, held, full } = await ready(src, dst); if (!no.length) await tidy(to);
    if (no.length) throw new Error(`nothing was touched.\n  ${no.join('\n  ')}`);
    /* ONE SNAPSHOT for everything read: the dumps, the accounts and the jobs are the same instant */
    await src.unsafe('begin isolation level repeatable read read only');
    const [{ snap }] = await src`select pg_export_snapshot() as snap`;
    const schemas = await schemasOf(src), out = await outside(src), accounts = full ? await authTables(src) : [];
    tool(from, dir, ['pg_dump', '-Fd', '-j', '2', `--snapshot=${snap}`, '-f', '/move/game', ...schemas.flatMap((s) => ['-n', s])]);
    if (full) tool(from, dir, ['pg_dump', '-Fc', '--data-only', `--snapshot=${snap}`, '-f', '/move/auth', ...accounts.flatMap((t) => ['-t', `auth.${t}`])]);
    await src.unsafe('commit');
    say(t0, `read: ${schemas.length} schemas, ${accounts.length} sign-in tables, ${out.jobs.length} jobs, ${out.secrets.length} secrets`);

    /* one script, one transaction */
    const step = (name, text) => { writeFileSync(join(dir, name), text + '\n', { mode: 0o600 }); return ['-f', `/move/${name}`]; }, theirs = await schemasOf(dst), old = await outside(dst);
    /* The older game steps ASIDE under another name, inside the same transaction, and is cleared away after it: dropping it in there as well would need more locks
       than a hosted database has (max_locks_per_transaction 64), and the move would stop on them. */
    const wakes = await dst`select 'drop trigger ' || quote_ident(t.tgname) || ' on ' || t.tgrelid::regclass || ';' as q from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
        where not t.tgisinternal and c.relnamespace::regnamespace::text in ('auth','storage','realtime') and p.pronamespace::regnamespace::text = any(${theirs})
      union all select 'alter table ' || k.conrelid::regclass || ' drop constraint ' || quote_ident(k.conname) || ';' from pg_constraint k join pg_class c on c.oid = k.confrelid join pg_class o on o.oid = k.conrelid
        where k.contype = 'f' and k.conparentid = 0 and c.relnamespace = 'auth'::regnamespace and o.relnamespace::regnamespace::text = any(${theirs})
      union all select 'drop event trigger ' || quote_ident(e.evtname) || ';' from pg_event_trigger e join pg_proc p on p.oid = e.evtfoid where p.pronamespace::regnamespace::text = any(${theirs})`;
    const clear = held ? `${wakes.map((w) => w.q).join('\n')}
      ${theirs.map((n) => `alter schema ${id(n)} rename to ${id(ASIDE + n)};`).join('\n')}
      create schema public; grant usage on schema public to anon, authenticated, service_role; grant create on schema public to postgres;
      select cron.unschedule(jobid) from cron.job;
      ${full ? `truncate ${(await authTables(dst)).map((t) => `auth.${id(t)}`).join(', ')};` : ''}` : '';
    /* A FRESH SUPABASE DATABASE GIVES EVERY NEW FUNCTION AND TABLE TO VISITORS BY DEFAULT, and a dump only writes what differs from plain
       Postgres: restored on top, every server function would be open to anyone. The defaults go first; the dump brings the source's own.
       Only postgres's own: everything the move makes is made by it, and Supabase lets it change no other login's. */
    const defaults = (await dst`select d.defaclobjtype::text as o, x.grantee::regrole::text as g from pg_default_acl d, aclexplode(d.defaclacl) x
        where d.defaclnamespace = 'public'::regnamespace and d.defaclrole = 'postgres'::regrole and x.grantee <> 0 group by 1, 2`).map((d) => `alter default privileges for role postgres in schema public revoke all on ${{ r: 'tables', S: 'sequences', f: 'functions', T: 'types' }[d.o]} from ${d.g};`);
    if (full) tool(to, dir, ['pg_restore', '--data-only', '-f', '/move/auth.sql', '/move/auth'], { alone: true });
    const kept = tool(to, dir, ['pg_restore', '-l', '/move/game'], { alone: true }).split('\n').filter((l) => !/ SCHEMA - public | COMMENT - SCHEMA public | DEFAULT ACL .* supabase_admin$/.test(l)).join('\n');
    writeFileSync(join(dir, 'list'), kept); tool(to, dir, ['pg_restore', '-L', '/move/list', '-f', '/move/game.sql', '/move/game'], { alone: true });
    const has = new Set(old.roles.concat(old.after).filter((x) => /^(alter role|grant|do \$r\$)/.test(x)));   // a role that is right already is left alone
    const secret = (s) => `do $s$ declare had uuid := (select id from vault.secrets where name = ${lit(s.name)}); begin
      if had is null then perform vault.create_secret(${lit(s.secret)}, ${lit(s.name)}, ${lit(s.description)}); else perform vault.update_secret(had, ${lit(s.secret)}, ${lit(s.name)}, ${lit(s.description)}); end if; end $s$;`;
    tool(to, dir, ['psql', '-q', '-X', '-o', '/dev/null', '-1', '-v', 'ON_ERROR_STOP=1',
      ...step('1', `set transaction read write; set local client_min_messages = error;\n${clear}\n${out.roles.filter((x) => !has.has(x)).join('\n')}`),
      /* accounts first (the game's rows point at them), with no trigger awake: the sign-up triggers are not there yet. Supabase lets `postgres` set this as a statement and never at connect */
      ...(full ? [...step('2', 'set local session_replication_role = replica;'), '-f', '/move/auth.sql', ...step('3', 'set local session_replication_role = origin;')] : []),
      ...step('4', `reset search_path;\n${defaults.join('\n')}`), '-f', '/move/game.sql',
      ...step('5', `reset all; set local search_path = public, extensions;\n${out.after.filter((x) => !has.has(x)).join('\n')}
        ${out.jobs.map((j) => `select cron.schedule(${lit(j.name)}, ${lit(j.schedule)}, ${lit(j.command)}); update cron.job set active = false, username = 'postgres' where jobname = ${lit(j.name)};`).join('\n')}
        ${out.secrets.map(secret).join('\n')}`)]);
    say(t0, `in, in one step${held ? `; the older game there stepped aside (${held} tables)` : ''}. Its jobs are paused`);
    if (held) say(t0, `the older game is cleared away (${await tidy(to)} steps)`);
    await dst.unsafe('begin; set transaction read write; analyze; commit').catch(() => {});
    return { seconds: (Date.now() - t0) / 1000 };
  } finally { await src.end(); await dst.end(); rmSync(dir, { recursive: true, force: true }); }
}

/** What stepped aside goes, a little at a time. The new game is in by now: if this stops, the next copy takes it up again. */
async function tidy(url) {
  const s = open(url); let n = 0;
  try {
    const rest = async (q) => (await s.unsafe(q)).map((r) => r.q), mine = `like 'hraside\\_%'`;
    for (const q of [`select 'drop table if exists ' || c.oid::regclass || ' cascade' as q from pg_class c where c.relkind in ('r','p') and c.relnamespace::regnamespace::text ${mine}`,
      `select 'drop ' || case p.prokind when 'p' then 'procedure' when 'a' then 'aggregate' else 'function' end || ' if exists ' || p.oid::regprocedure || ' cascade' as q from pg_proc p where p.pronamespace::regnamespace::text ${mine} and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`,
      `select 'drop schema ' || quote_ident(nspname) || ' cascade' as q from pg_namespace where nspname ${mine}`, `select 'create extension if not exists pg_net' as q`]) {
      const all = await rest(q); for (let i = 0; i < all.length; i += 100) { await s.unsafe(`begin; set transaction read write; ${all.slice(i, i + 100).join('; ')}; commit`); n += 1; }
    }
  } finally { await s.end(); } return n;
}

/** THE GAME STOPS, or goes on: what was saved before the last line of `close` is all there is to copy. */
export async function shut(url = FROM, on = true) {
  const s = open(url);
  try {
    const [{ db, u }] = await s`select current_database()::text as db, current_user::text as u`; if (u !== 'postgres') throw new Error('use the postgres login');
    if (on) {
      if (!(await noteOf(s))) await s.begin(async (t) => {
        const jobs = (await t`select jobid from cron.job where active order by 1`).map((r) => Number(r.jobid));
        const [{ said }] = await t`select shobj_description(oid, 'pg_database') as said from pg_database where datname = current_database()`;
        const who = await t`select case when x.grantee = 0 then null else x.grantee::regrole::text end as g, x.is_grantable as o from pg_database d, aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) x where d.datname = current_database() and x.privilege_type = 'CONNECT' and x.grantee <> d.datdba`;
        await t`update cron.job set active = false where active`;
        await t.unsafe(`alter database ${id(db)} set default_transaction_read_only = on; ${who.map((x) => `revoke connect on database ${id(db)} from ${x.g === null ? 'public' : x.g} cascade`).join('; ')}`);
        await pen(t, db, { jobs, enter: who.map((x) => [x.g === null ? null : x.g.replace(/^"|"$/g, ''), x.o]), said, written: null });
      });
      const can = await enter(s); if (can.length) throw new Error(`${can.join(', ')} can still enter: it is NOT closed`);
      for (let i = 0; ; i += 1) {   // whoever is inside leaves, and can't come back; what one was in the middle of is undone or done, never half
        const inside = await s`select pid, usename::text as u from pg_stat_activity a join pg_roles r on r.oid = a.usesysid where a.datname = current_database() and a.pid <> pg_backend_pid() and a.backend_type = 'client backend' and not r.rolsuper and (a.usename <> 'postgres' or a.xact_start is not null or ${i === 0})`;
        const [{ n }] = await s`select count(*)::int as n from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and backend_xid is not null`;
        if (!inside.length && !n) break; if (i > 60) throw new Error(`${inside.length} connections and ${n} saves are still there after a minute: nobody new gets in, wait and close it again before you copy`);
        for (const x of inside) await s`select pg_terminate_backend(${x.pid}, 2000)`; await new Promise((r) => setTimeout(r, i ? 1000 : 100));
      }
      await new Promise((r) => setTimeout(r, 1500)); const count = await written(s);   // the counters of those who left are in by now
      await s.begin(async (t) => { await t.unsafe('set transaction read write'); await pen(t, db, { ...(await noteOf(t)), written: count }); });
      console.log('closed: nobody but its owner can enter it');
    } else {
      await s.begin(async (t) => { const jobs = await reopen(t); if (jobs.length) await t.unsafe(`update cron.job set active = true where jobid in (${jobs.map(Number).join(',')})`); });
      console.log('open again');
    }
  } finally { await s.end(); }
}

/** Every table's rows and a fingerprint of all of them, every function, and what lives outside. */
export async function reading(url) {
  const sql = open(url), out = {};
  try {
    await sql.unsafe(`begin isolation level repeatable read read only; set local time zone 'UTC'; set local extra_float_digits = 3; set local search_path = ''`);
    const tabs = (await sql`select n.nspname::text as s, c.relname::text as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind = 'r' and n.nspname !~ '^pg_'
      and (not n.nspname = any(${PLATFORM}) or (n.nspname = 'auth' and not c.relname = any(${AUTH_SKIP}))) order by 1, 2`).filter(() => true);
    for (const { s, t } of tabs) {
      const [r] = await sql.unsafe(`select count(*)::text as n, coalesce(sum(('x' || substr(md5(x::text), 1, 15))::bit(60)::bigint::numeric), 0)::text as h from ${id(s)}.${id(t)} x`);
      out[`rows ${s}.${t}`] = `${r.n} ${r.h}`;
    }
    const game = await schemasOf(sql);
    for (const r of await sql`select p.oid::regprocedure::text as f, md5(pg_get_functiondef(p.oid) || coalesce(array_to_string(array(select a::text from unnest(coalesce(p.proacl, acldefault('f', p.proowner))) a order by 1), ','), '') || pg_get_userbyid(p.proowner)) as h from pg_proc p
        where p.prokind in ('f','p') and p.pronamespace::regnamespace::text = any(${game}) and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')`) out[`function ${r.f}`] = r.h;
    for (const r of await sql`select schemaname::text || '.' || sequencename::text as q, coalesce(last_value, -1)::text as v from pg_sequences where schemaname::text = any(${game})`) out[`counter ${r.q}`] = r.v;
    for (const r of await sql`select c.oid::regclass::text as t, c.relrowsecurity::text || c.relforcerowsecurity::text || pg_get_userbyid(c.relowner) || coalesce(array_to_string(array(select a::text from unnest(coalesce(c.relacl, acldefault('r', c.relowner))) a order by 1), ','), '')
        || coalesce((select string_agg(pg_get_constraintdef(k.oid), ';' order by conname) from pg_constraint k where k.conrelid = c.oid), '') || coalesce((select string_agg(pg_get_indexdef(i.indexrelid), ';' order by i.indexrelid::regclass::text) from pg_index i where i.indrelid = c.oid), '') as d
        from pg_class c where c.relkind in ('r','v','m') and c.relnamespace::regnamespace::text = any(${game})`) out[`table ${r.t}`] = r.d;
    for (const r of await sql`select pg_get_userbyid(d.defaclrole)::text || ' ' || d.defaclobjtype::text as k, array_to_string(array(select a::text from unnest(d.defaclacl) a order by 1), ',') as v from pg_default_acl d where d.defaclnamespace::regnamespace::text = any(${game}) and d.defaclrole <> 'supabase_admin'::regrole`) out[`default ${r.k}`] = r.v;
    const o = await outside(sql);
    for (const x of o.roles.concat(o.after)) out[`rule ${x}`] = 'there';
    for (const j of o.jobs) out[`job ${j.name}`] = `${j.schedule} ${j.command}`;
    for (const x of o.secrets) out[`secret ${x.name}`] = x.secret;
    await sql.unsafe('commit');
    return out;
  } finally { await sql.end(); }
}

export async function check(from = FROM, to = TO) {
  const [a, b] = await Promise.all([reading(from), reading(to)]);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort(), differ = keys.filter((k) => a[k] !== b[k]);
  const kinds = {}; for (const k of keys) { const kind = k.split(' ')[0]; (kinds[kind] ||= [0, 0])[0] += 1; if (a[k] !== b[k]) kinds[kind][1] += 1; }
  const s = open(from); let changed; try { changed = await late(s); } finally { await s.end(); }
  return { kinds, differ, changed, rows: Object.entries(a).filter(([k]) => k.startsWith('rows ')).reduce((n, [, v]) => n + Number(v.split(' ')[0]), 0) };
}

/** The engine in this folder is the one the game runs, to the byte, or nothing starts: another one would change fights, and a fix that is live but not in this folder would be lost in the move. */
export function sameEngine(want, tool = new URL('../../tools/pack-edge.mjs', import.meta.url)) {
  if (want === 'none') { console.log('ENGINE not compared: for a rehearsal alone'); return; }
  if (!/^[0-9a-f]{64}$/.test(want || '')) throw new Error('ENGINE_HASH is needed: the payload_sha256 the game answers now (none, in a rehearsal)');
  const mine = /\b[0-9a-f]{64}\b/.exec(execFileSync(process.execPath, [fileURLToPath(tool), 'hr-accrue', '--hash'], { encoding: 'utf8' }))?.[0];
  if (mine !== want) throw new Error(`the engine in this folder is ${String(mine).slice(0, 12)}, the game runs ${want.slice(0, 12)}: bring this folder to the game's version first`);
  console.log(`ENGINE the same: ${want.slice(0, 12)}`);
}

/** THE COPY BECOMES THE GAME: its engine's password, its own scheduler address and secret, the hunt program's lease, and only then its jobs. */
export async function arrive(env = process.env) {
  const s = open(TO), at = env.HUNTS_AT, pw = env.ENGINE_PASSWORD, secret = env.TICK_SECRET;
  if (!/^https?:\/\/[a-z0-9.:-]+\/functions\/v1\/hr-accrue$/.test(at || '') || !pw || !secret || !env.PUBLISHABLE_KEY) throw new Error('HUNTS_AT, ENGINE_PASSWORD, TICK_SECRET and PUBLISHABLE_KEY are needed (without the last the scheduler posts nothing)');
  if (env.HUNT_PROGRAM !== 'no') sameEngine(env.ENGINE_HASH);   // back on Supabase, its own engine plays
  try {
    await s.begin(async (t) => {
      await reopen(t);
      await t.unsafe(`do $r$ begin if not exists (select 1 from pg_roles where rolname = 'hr_engine_login') then create role hr_engine_login noinherit;
          alter role hr_engine_login set statement_timeout = '15s'; alter role hr_engine_login set lock_timeout = '5s'; alter role hr_engine_login set idle_in_transaction_session_timeout = '15s';
          grant hr_engine to hr_engine_login with inherit false, set true; end if; end $r$;
        alter role hr_engine_login login password ${lit(pw)} connection limit 40;
        alter role authenticator set pgrst.db_pre_request = 'public.hr_access_check';
        /* the database takes one address for its scheduler and refuses every other: here it is this machine's */
        alter table public.hr_tick_config drop constraint if exists hr_tick_config_edge_url_ck;
        update public.hr_tick_config set edge_url = ${lit(at)}, save_pools = ${Number(env.SAVE_POOLS || 0)} where id;
        alter table public.hr_tick_config add constraint hr_tick_config_edge_url_ck check (edge_url is null or edge_url = ${lit(at)});`);
      for (const [name, v] of [['hr_tick_shared_secret', secret], ['hr_tick_gateway_apikey', env.PUBLISHABLE_KEY]]) {
        const [had] = await t`select id from vault.secrets where name = ${name}`;
        if (had) await t`select vault.update_secret(${had.id}, ${v})`; else await t`select vault.create_secret(${v}, ${name})`;
      }
      if ((await t`select to_regproc('public.hr_hunt_host_set') is not null as ok`)[0].ok) await t`select public.hr_hunt_host_set(${env.HUNT_PROGRAM !== 'no'})`;   // on Supabase its own scheduler keeps the hunts
      const on = await t`update cron.job set active = true returning 1`;
      await t`select pg_notify('pgrst', 'reload config')`;
      console.log(`${on.length} jobs on`);
    });
  } finally { await s.end(); }
}

const what = process.argv[2];
try {
if (what === 'close' || what === 'open') await shut(FROM, what === 'close');
else if (what === 'copy') { const r = await copy(); console.log(`copied in ${r.seconds.toFixed(1)} s`); }
else if (what === 'check') {
  const r = await check();
  for (const [k, [n, d]] of Object.entries(r.kinds)) console.log(`${k.padEnd(9)} ${String(n).padStart(5)} compared, ${d} different`);
  console.log(`${r.rows} rows in all`);
  for (const k of r.differ.slice(0, 30)) console.log(`DIFFERENT ${k.replace(/\s+/g, ' ').slice(0, 200)}`);
  if (r.changed) console.log(`DIFFERENT ${LATE}`);
  process.exit(r.differ.length || r.changed ? 1 : 0);
} else if (what === 'arrive') { await arrive(); }
else if (what === 'engine') sameEngine(process.env.ENGINE_HASH);
} catch (e) { console.error(`STOPPED: ${e.message}`); process.exit(1); }
