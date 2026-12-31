#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// services/one-machine/move.mjs — THE GAME'S DATABASE FROM ONE SUPABASE DATABASE TO ANOTHER, AND THE PROOF IT ALL CAME.
//
//   MOVE_FROM=<url> MOVE_TO=<url> node services/one-machine/move.mjs copy    the target must hold no game yet,
//                                                                             unless MOVE_REPLACE=yes: everything is read first, then the older game there makes way
//   MOVE_TO=<url> ENGINE_PASSWORD=.. TICK_SECRET=.. HUNTS_AT=<address> .. move.mjs arrive    points the copy at its own machine and starts its jobs
//   MOVE_FROM=<url> MOVE_TO=<url> node services/one-machine/move.mjs check   every row of every table, both sides
//
// Both ways: Supabase to the machine, and the machine back to Supabase. The source is only ever read, in one snapshot.
// Both sides need only Supabase's ordinary `postgres` login: a hosted project has no other.
// While this is not cleared for live, it takes databases on this machine only (HERE below).
//
// A dump of the game's schemas is not the whole game. These live outside them, and each is carried and checked by name:
//   the engine's roles and their limits · the accounts, sign-ins and passwords (auth) · the triggers on auth.users ·
//   the rules on live updates (realtime) and pictures (storage) · the event triggers · the scheduled jobs · the vault's secrets.
// Scheduled jobs arrive PAUSED: `arrive` starts them once this side is the game, so no two databases run one.
// ═══════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import postgres from 'postgres';

const IMAGE = 'supabase/postgres:17.6.1.136';
const HERE = /^(127\.0\.0\.1|localhost|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;
const FROM = process.env.MOVE_FROM || '', TO = process.env.MOVE_TO || '';
const say = (t0, text) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${text}`);
const lit = (s) => (s === null || s === undefined ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
const id = (s) => `"${String(s).replace(/"/g, '""')}"`;
for (const u of [FROM, TO].filter(Boolean)) if (!HERE.test(new URL(u).hostname)) { console.error('this tool is not cleared for a database off this machine'); process.exit(2); }

/* the game's schemas: everything that is neither Postgres's, Supabase's nor an extension's */
const PLATFORM = ['auth', 'storage', 'realtime', '_realtime', 'vault', 'cron', 'net', 'extensions', 'graphql', 'graphql_public', 'pgbouncer', 'supabase_functions', 'supabase_migrations', 'information_schema'];
/* sign-in tables that are the service's own bookkeeping; every other auth table is an account's */
const AUTH_SKIP = ['schema_migrations', 'instances'];

const open = (url) => postgres(url, { max: 1, prepare: false, onnotice: () => {}, connection: { application_name: 'hr-move' } });
const schemasOf = async (sql) => (await sql`select nspname::text as n from pg_namespace where nspname !~ '^pg_' and not nspname = any(${PLATFORM}) order by 1`).map((r) => r.n);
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
    return execFileSync('docker', ['run', '--rm', '--network', 'host', '--user', '0', '-v', `${dir}:/move`, '-e', 'PGPASSWORD', '--entrypoint', args[0], IMAGE, ...at, ...args.slice(1)],
      { env: { ...process.env, PGPASSWORD: decodeURIComponent(u.password) }, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 }).toString();
  } catch (e) { throw new Error(`${args[0]}: ${String(e.stderr || e.message).slice(0, 1500)}`); }
};

export async function copy(from = FROM, to = TO) {
  const t0 = Date.now(), dir = mkdtempSync(join(tmpdir(), 'hr-move-'));
  const src = open(from), dst = open(to);
  try {
    const [held] = await dst`select count(*)::int as n from pg_tables where not schemaname = any(${PLATFORM}) and schemaname !~ '^pg_'`;
    const replace = held.n > 0;
    if (replace && process.env.MOVE_REPLACE !== 'yes') throw new Error(`the target already holds ${held.n} game tables; copy only fills an empty one (MOVE_REPLACE=yes puts this game in their place)`);
    if (replace && (await dst`select count(*)::int as n from cron.job where active`)[0].n) throw new Error('the target still runs its scheduled jobs: close it first');
    const full = await isSupabase(src);
    if (full) for (const t of ['auth', 'realtime']) {
      const v = async (s) => (await s.unsafe(`select max(version)::text as v from ${t}.schema_migrations`))[0].v;
      const [a, b] = [await v(src), await v(dst)];
      if (a !== b) throw new Error(`${t} is at ${a} on one side and ${b} on the other: match the versions first`);
    }
    /* ONE SNAPSHOT for everything read: the dumps, the accounts and the jobs are the same instant */
    await src.unsafe('begin isolation level repeatable read read only');
    const [{ snap }] = await src`select pg_export_snapshot() as snap`;
    const schemas = await schemasOf(src), out = await outside(src);
    const accounts = full ? await authTables(src) : [];
    tool(from, dir, ['pg_dump', '-Fd', '-j', '2', `--snapshot=${snap}`, '-f', '/move/game', ...schemas.flatMap((s) => ['-n', s])]);
    if (full) tool(from, dir, ['pg_dump', '-Fc', '--data-only', `--snapshot=${snap}`, '-f', '/move/auth', ...accounts.flatMap((t) => ['-t', `auth.${t}`])]);
    await src.unsafe('commit');
    say(t0, `read: ${schemas.length} schemas, ${accounts.length} sign-in tables, ${out.jobs.length} jobs, ${out.secrets.length} secrets`);

    if (replace) {   // everything is on this disk by now; the source is untouched whatever happens from here
      const theirs = await schemasOf(dst), users = (await authTables(dst)).map((t) => `auth.${id(t)}`).join(', ');
      await dst.begin(async (t) => {
        await t.unsafe(theirs.map((n) => `drop schema ${id(n)} cascade;`).join('\n') + `
          create schema public; grant usage on schema public to anon, authenticated, service_role; grant create on schema public to postgres;
          create extension if not exists pg_net; select cron.unschedule(jobid) from cron.job;`);
        if (full) await t.unsafe(`truncate ${users}`);
      });
      say(t0, `the older game on the target made way (${held.n} tables)`);
    }
    const right = new Set((await outside(dst)).roles);   // a role that is right already is left alone
    await dst.unsafe(out.roles.filter((x) => !right.has(x)).join('\n') || 'select 1');
    /* accounts first (the game's rows point at them), with no trigger awake: the sign-up triggers are not there yet */
    if (full) {
      tool(to, dir, ['pg_restore', '--data-only', '-f', '/move/auth.sql', '/move/auth'], { alone: true });
      /* Supabase lets its `postgres` login set this as a statement and never at connect */
      tool(to, dir, ['psql', '-q', '-X', '-1', '-v', 'ON_ERROR_STOP=1', '-c', 'set session_replication_role = replica', '-f', '/move/auth.sql']);
    }
    say(t0, 'accounts in');
    /* A FRESH SUPABASE DATABASE GIVES EVERY NEW FUNCTION AND TABLE TO VISITORS BY DEFAULT, and a dump only writes what differs from plain
       Postgres: restored on top, every server function would be open to anyone. The defaults go first; the dump brings the source's own. */
    for (const d of await dst`select pg_get_userbyid(d.defaclrole)::text as r, d.defaclobjtype::text as o, x.grantee::regrole::text as g from pg_default_acl d, aclexplode(d.defaclacl) x
        where d.defaclnamespace = 'public'::regnamespace and x.grantee <> 0 group by 1, 2, 3`)
      await dst.unsafe(`alter default privileges for role ${id(d.r)} in schema public revoke all on ${{ r: 'tables', S: 'sequences', f: 'functions', T: 'types' }[d.o]} from ${d.g}`);
    const list = tool(to, dir, ['pg_restore', '-l', '/move/game'], { alone: true }).split('\n').filter((l) => !/ SCHEMA - public | COMMENT - SCHEMA public /.test(l)).join('\n');
    writeFileSync(join(dir, 'list'), list);
    tool(to, dir, ['pg_restore', '-j', '4', '--exit-on-error', '-L', '/move/list', '/move/game']);
    say(t0, 'game in');
    const have = new Set((await outside(dst)).after);
    await dst.unsafe(out.after.filter((x) => !have.has(x)).join('\n') || 'select 1');
    for (const j of out.jobs) {
      await dst`select cron.schedule(${j.name}, ${j.schedule}, ${j.command})`;
      await dst`update cron.job set active = false, username = 'postgres' where jobname = ${j.name}`;
    }
    for (const s of out.secrets) {
      const [had] = await dst`select id from vault.secrets where name = ${s.name}`;
      if (had) await dst`select vault.update_secret(${had.id}, ${s.secret}, ${s.name}, ${s.description})`; else await dst`select vault.create_secret(${s.secret}, ${s.name}, ${s.description})`;
    }
    await dst.unsafe('analyze');
    say(t0, 'jobs (paused), secrets and rules in');
    return { seconds: (Date.now() - t0) / 1000 };
  } finally { await src.end(); await dst.end(); rmSync(dir, { recursive: true, force: true }); }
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
    for (const r of await sql`select pg_get_userbyid(d.defaclrole)::text || ' ' || d.defaclobjtype::text as k, array_to_string(array(select a::text from unnest(d.defaclacl) a order by 1), ',') as v from pg_default_acl d where d.defaclnamespace::regnamespace::text = any(${game})`) out[`default ${r.k}`] = r.v;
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
  return { kinds, differ, rows: Object.entries(a).filter(([k]) => k.startsWith('rows ')).reduce((n, [, v]) => n + Number(v.split(' ')[0]), 0) };
}

/** THE COPY BECOMES THE GAME: its engine's password, its own scheduler address and secret, the hunt program's lease, and only then its jobs. */
export async function arrive(env = process.env) {
  const s = open(TO), at = env.HUNTS_AT, pw = env.ENGINE_PASSWORD, secret = env.TICK_SECRET;
  if (!/^https?:\/\/[a-z0-9.:-]+\/functions\/v1\/hr-accrue$/.test(at || '') || !pw || !secret) throw new Error('HUNTS_AT, ENGINE_PASSWORD and TICK_SECRET are needed');
  try {
    await s.begin(async (t) => {
      await t.unsafe(`do $r$ begin if not exists (select 1 from pg_roles where rolname = 'hr_engine_login') then create role hr_engine_login noinherit;
          alter role hr_engine_login set statement_timeout = '15s'; alter role hr_engine_login set lock_timeout = '5s'; alter role hr_engine_login set idle_in_transaction_session_timeout = '15s';
          grant hr_engine to hr_engine_login with inherit false, set true; end if; end $r$;
        alter role hr_engine_login login password ${lit(pw)} connection limit 40;
        alter role authenticator set pgrst.db_pre_request = 'public.hr_access_check';
        /* the database takes one address for its scheduler and refuses every other: here it is this machine's */
        alter table public.hr_tick_config drop constraint if exists hr_tick_config_edge_url_ck;
        update public.hr_tick_config set edge_url = ${lit(at)}, save_pools = 0 where id;
        alter table public.hr_tick_config add constraint hr_tick_config_edge_url_ck check (edge_url is null or edge_url = ${lit(at)});`);
      for (const [name, v] of [['hr_tick_shared_secret', secret], ['hr_tick_gateway_apikey', env.PUBLISHABLE_KEY || '']]) if (v) {
        const [had] = await t`select id from vault.secrets where name = ${name}`;
        if (had) await t`select vault.update_secret(${had.id}, ${v})`; else await t`select vault.create_secret(${v}, ${name})`;
      }
      await t`select public.hr_hunt_host_set(true)`;
      const on = await t`update cron.job set active = true returning 1`;
      await t`select pg_notify('pgrst', 'reload config')`;
      console.log(`${on.length} jobs on`);
    });
  } finally { await s.end(); }
}

const what = process.argv[2];
process.on('unhandledRejection', (e) => { console.error(`STOPPED: ${e.message}`); process.exit(1); });
if (what === 'copy') { const r = await copy(); console.log(`copied in ${r.seconds.toFixed(1)} s`); }
else if (what === 'check') {
  const r = await check();
  for (const [k, [n, d]] of Object.entries(r.kinds)) console.log(`${k.padEnd(9)} ${String(n).padStart(5)} compared, ${d} different`);
  console.log(`${r.rows} rows in all`);
  for (const k of r.differ.slice(0, 30)) console.log(`DIFFERENT ${k.replace(/\s+/g, ' ').slice(0, 200)}`);
  process.exit(r.differ.length ? 1 : 0);
} else if (what === 'arrive') { await arrive(); }
