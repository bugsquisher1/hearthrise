#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/start-file.mjs — THE STARTING FILE IS THE WHOLE HISTORY (code verdict 2026-12-31, repair 7)
//
//   node tests/start-file.mjs              start a database from supabase/start/start.sql, replay the history beside it, compare everything
//   node tests/start-file.mjs --selftest   planted faults in the file, each must be named; a clean control must pass
//
// mutant-anchors: none, --selftest plants its faults into the file's text in memory, never a file
//
//   START-1  the files it stands for are the ones it was written from (supabase/start/start.json): an old file changed after it was folded
//   START-2  everything the two databases hold is the same: tables, columns, keys, checks, indexes, triggers, rules, functions, permissions,
//            comments, counters, rows, jobs, roles, and what the game keeps on auth.users
//   START-3  the migrations after it land on it as they land on the history
//   START-4  it refuses a database that has the game in it, and changes nothing there, also when psql carries on after the refusal
//   START-6  every permission the files give a role of Supabase's own is in it too (the stand-in has no such role, so START-2 can't see one)
//   START-5  no secret, no build clock and no row of a log is in the file; two databases started from it hold different secrets
//
// WHAT MAY DIFFER, by name: the build's own measurements, a stamp's instant, a secret's bytes, the number a counter stands at
// (the history's self-checks burned some and took their rows back), and one leftover test sign-in.
//
// ci-step: db-replay-14 | Starting file - one file builds the same database as the whole history
// ci-run: node tests/start-file.mjs
// ci-run: node tools/mutant-gate.mjs node tests/start-file.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { isMain } from './_is-main.mjs';
import { ROOT, bootReplay, chainFiles } from './schema-replay.mjs';
import { LOGS, START, folded, platformGrants, record } from '../tools/start-file.mjs';

const lf = (s) => String(s).replace(/\r/g, '');
const md5 = (s) => createHash('md5').update(s).digest('hex');
/** The probe account 2026-10 files left on auth.users of a replayed database: no row of the game names it. */
const LEFTOVER = '00000000-0000-4000-b000-c5c5c5c5c5c5';

/** The platform a new Supabase database starts with, as the replay's stand-in has it, its own copies of the game's tables taken away. */
async function platform(jobs = true) {
  const src = lf(readFileSync(join(ROOT, 'tests', 'schema-replay.mjs'), 'utf8')), scaffold = /\nconst SCAFFOLD = `([\s\S]*?)`;\n/.exec(src);
  if (!scaffold) throw new Error('tests/schema-replay.mjs has no SCAFFOLD');
  const db = await PGlite.create();
  await db.exec("set time zone 'UTC'");
  await db.exec(readFileSync(join(ROOT, 'tests', 'sql', 'pglite-fixture.sql'), 'utf8'));
  await db.exec(scaffold[1]);
  await db.exec(`do $$ declare r record; begin
    for r in select oid::regclass::text as t from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' loop execute 'drop table ' || r.t || ' cascade'; end loop;
    for r in select oid::regprocedure::text as t from pg_proc where pronamespace = 'public'::regnamespace loop execute 'drop function ' || r.t || ' cascade'; end loop;
    delete from cron.job; end $$`);
  await db.exec("create function cron.alter_job(job_id bigint, active boolean) returns void language sql as 'update cron.job set active = $2 where jobid = $1'");
  if (jobs) await db.exec("select set_config('hearthrise.start_jobs', 'on', false)");
  return db;
}
const apply = async (db, sql) => { try { await db.exec('begin;\n' + sql + '\ncommit;'); return ''; } catch (e) { await db.exec('rollback').catch(() => {}); return String(e.message || e); } };

const acl = (x) => `(select string_agg(a::text, ',' order by a::text) from unnest(${x}) a)`;
const IN = (n) => `${n}.nspname in ('public', 'hr_ops')`;
/* every kind of thing, as key -> value */
const KINDS = {
  table: `select n.nspname || '.' || c.relname as k, concat_ws(' | ', c.relkind, c.relrowsecurity, c.relforcerowsecurity, c.reloptions::text, pg_get_userbyid(c.relowner), ${acl("coalesce(c.relacl, acldefault(case when c.relkind = 'S' then 's'::\"char\" else 'r'::\"char\" end, c.relowner))")}, obj_description(c.oid, 'pg_class'), c.relispopulated) as v
    from pg_class c join pg_namespace n on n.oid = c.relnamespace where ${IN('n')} and c.relkind in ('r', 'v', 'm', 'S', 'p')`,
  view: `select n.nspname || '.' || c.relname as k, pg_get_viewdef(c.oid) as v from pg_class c join pg_namespace n on n.oid = c.relnamespace where ${IN('n')} and c.relkind in ('v', 'm')`,
  column: `select n.nspname || '.' || c.relname || '.' || a.attname as k, concat_ws(' | ', format_type(a.atttypid, a.atttypmod), a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid), row_number() over (partition by a.attrelid order by a.attnum), ${acl('a.attacl')}, col_description(c.oid, a.attnum)) as v
    from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where ${IN('n')} and c.relkind in ('r', 'v', 'm', 'p') and a.attnum > 0 and not a.attisdropped`,
  constraint: `select n.nspname || '.' || c.relname || '.' || k.conname as k, pg_get_constraintdef(k.oid) || k.convalidated as v from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace where ${IN('n')} and k.contype <> 'n'`,
  index: `select schemaname || '.' || indexname as k, indexdef as v from pg_indexes n where n.schemaname in ('public', 'hr_ops')`,
  trigger: `select c.oid::regclass::text || '.' || g.tgname as k, g.tgenabled::text || pg_get_triggerdef(g.oid) as v from pg_trigger g join pg_class c on c.oid = g.tgrelid where not g.tgisinternal`,
  rule: `select p.schemaname || '.' || p.tablename || '.' || p.policyname as k, concat_ws(' | ', p.permissive, p.roles::text, p.cmd, p.qual, p.with_check) as v from pg_policies p`,
  function: `select p.oid::regprocedure::text as k, concat_ws(' | ', pg_get_functiondef(p.oid), pg_get_userbyid(p.proowner), ${acl("coalesce(p.proacl, acldefault('f', p.proowner))")}, obj_description(p.oid, 'pg_proc')) as v from pg_proc p join pg_namespace n on n.oid = p.pronamespace where ${IN('n')} and p.prokind in ('f', 'p')`,
  type: `select n.nspname || '.' || t.typname as k, concat_ws(' | ', t.typtype, format_type(t.typbasetype, t.typtypmod), (select string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid)) as v from pg_type t join pg_namespace n on n.oid = t.typnamespace where ${IN('n')} and t.typtype in ('d', 'e')`,
  schema: `select n.nspname as k, concat_ws(' | ', ${acl("coalesce(n.nspacl, acldefault('n', n.nspowner))")}, obj_description(n.oid, 'pg_namespace')) as v from pg_namespace n where ${IN('n')}`,
  eventtrigger: `select evtname as k, concat_ws(' | ', evtevent, evttags::text, evtfoid::regprocedure::text, evtenabled) as v from pg_event_trigger`,
  default: `select concat_ws(' ', defaclrole::regrole, defaclnamespace::regnamespace, defaclobjtype) as k, ${acl('defaclacl')} as v from pg_default_acl`,
  role: `select rolname as k, concat_ws(' | ', rolcanlogin, rolinherit, rolbypassrls, rolsuper, rolconfig::text, (select string_agg(m.roleid::regrole::text, ',' order by m.roleid::regrole::text) from pg_auth_members m where m.member = r.oid)) as v from pg_roles r where rolname !~ '^pg_'`,
  job: `select jobname as k, concat_ws(' | ', schedule, command, active) as v from cron.job`,
};

/** When a database's build began. Two compared databases are read from the earlier of the two: with each its own, an event dated between them read as a
    stamp of one build and as itself in the other (Mossback's first day, 2027-01-01, against a database saved that morning). */
const beganAt = async (db) => (await db.query("select to_char(min(at) - interval '1 hour', 'YYYY-MM-DD\"T\"HH24:MI:SS') as since from public.hr_server_secrets")).rows[0].since;

/** Everything a database holds: { 'kind name': fingerprint or value }. `since`: an instant from then to now is a stamp of its build (beganAt). */
export async function everything(db, since) {
  const out = {};
  for (const [kind, sql] of Object.entries(KINDS)) for (const r of (await db.query(sql)).rows) out[`${kind} ${r.k}`] = lf(r.v ?? '');
  const tables = (await db.query(`select n.nspname || '.' || c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where ${IN('n')} and c.relkind = 'r'`)).rows.map((r) => r.t);
  const stamp = (s) => s.replace(/"(20\d\d-\d\d-\d\dT\d\d:\d\d:\d\d)[^"]*"/g, (all, at) => (at >= since && at <= '2100' && at <= new Date(Date.now() + 6e4).toISOString().slice(0, 19) ? '"the build"' : all));
  for (const t of tables) {
    if (LOGS.includes(t)) continue;
    let rows = (await db.query(`select to_jsonb(x)::text as j from ${t} x`)).rows.map((r) => stamp(r.j));
    if (t === 'public.hr_server_secrets') rows = rows.map((r) => r.replace(/"\\\\x[0-9a-f]+"/, (s) => `"${s.length} characters"`));
    out[`rows ${t}`] = `${rows.length} ${md5(rows.sort().join('\n'))}`;
  }
  /* a counter's own number is what the build's rolled-back self-checks burned; what matters is its shape and that it stands past its rows */
  for (const s of (await db.query(`select n.nspname || '.' || c.relname as t, format_type(q.seqtypid, null) || ' ' || q.seqincrement || ' ' || q.seqmin || ' ' || q.seqmax || ' ' || q.seqcycle as shape, d.refobjid::regclass::text as tab, a.attname as col
    from pg_sequence q join pg_class c on c.oid = q.seqrelid join pg_namespace n on n.oid = c.relnamespace left join pg_depend d on d.classid = 'pg_class'::regclass and d.objid = c.oid and d.refclassid = 'pg_class'::regclass and d.deptype in ('a', 'i')
    left join pg_attribute a on a.attrelid = d.refobjid and a.attnum = d.refobjsubid where ${IN('n')}`)).rows) {
    const past = !s.tab || (await db.query(`select coalesce(max(x.${s.col}), 0) <= (select last_value from ${s.t}) as ok from ${s.tab} x`)).rows[0].ok;
    out[`sequence ${s.t}`] = `${s.shape} of ${s.tab}.${s.col}${past ? '' : ', BEHIND ITS ROWS'}`;
  }
  out['signins'] = String((await db.query('select count(*)::int as n from auth.users where id <> $1', [LEFTOVER])).rows[0].n);
  return out;
}
/** What differs, in words. */
export const differ = (was, now) => [...new Set([...Object.keys(was), ...Object.keys(now)])].sort().filter((k) => was[k] !== now[k])
  .map((k) => (was[k] === undefined ? `${k}: only the starting file makes it` : now[k] === undefined ? `${k}: the starting file does not make it` : `${k}: ${String(now[k]).slice(0, 160)} WANT ${String(was[k]).slice(0, 160)}`));

/** A check or a view PostgreSQL printed and read back in is printed with other brackets. Read `was`'s own words back in and compare those: { key: text } for the ones that are the same rule. */
async function readBack(db, was, keys) {
  const out = {};
  for (const k of keys.filter((x) => /^constraint /.test(x) && /^CHECK /.test(was[x] || ''))) {
    const [schema, table] = k.split(' ')[1].split('.');
    await db.exec(`begin; create temp table start_check (like ${schema}.${table}); alter table pg_temp.start_check add constraint c ${was[k].replace(/(true|false)$/, '')};`);
    out[k] = lf((await db.query("select pg_get_constraintdef(oid) || convalidated as v from pg_constraint where conrelid = 'pg_temp.start_check'::regclass and contype = 'c'")).rows[0].v);
    await db.exec('rollback');
  }
  for (const k of keys.filter((x) => /^view /.test(x) && was[x])) {
    await db.exec(`begin; create temp view start_view as ${was[k]}`);
    out[k] = lf((await db.query("select pg_get_viewdef('pg_temp.start_view'::regclass) as v")).rows[0].v);
    await db.exec('rollback');
  }
  return out;
}

/** START-5, pure: what only the build that wrote the file would know. An instant with a fraction of a second is a clock's: nobody writes one by hand. */
export function builds(text) {
  const out = [];
  for (const m of text.matchAll(/'\\x[0-9a-f]{40,}'/g)) out.push(`START-5 the file carries the bytes ${m[0].slice(0, 12)}...: a secret is made on each database, never copied`);
  for (const m of text.matchAll(/^\t\(.*?(20\d\d-\d\d-\d\d[ T]\d\d:\d\d:\d\d\.\d+)/gm)) out.push(`START-5 the file carries the clock of its build, ${m[1]}: a stamp is written as now() (tools/start-file.mjs rowsMadeNew)`);
  for (const m of text.matchAll(/^-- Dumped (?:from|by) .*$/gm)) out.push(`START-5 the file names the tools of its build, "${m[0]}": another version would write another file`);
  for (const t of LOGS) if (new RegExp(`^INSERT INTO ${t.replace('.', '\\.')} `, 'm').test(text)) out.push(`START-5 the file carries rows of ${t}: a new database's log starts empty`);
  return out;
}
/** The file as psql runs it when it is told to carry on after an error: the refusal, then the rest. Answers what the refusal said. */
async function carriedOn(db, text) {
  const at = text.indexOf('end $new$;') + 'end $new$;'.length, jobs = text.indexOf('do $jobs$');
  if (at < 20 || jobs < at) throw new Error('start.sql has no refusal or no jobs block');
  let said = 'it ran';
  await db.exec("select set_config('hearthrise.start_jobs', '', false)");
  try { await db.exec(text.slice(0, at)); } catch (e) { said = String(e.message || e); }
  await db.exec(text.slice(jobs)).catch(() => {});
  await db.exec('rollback').catch(() => {});
  return said;
}

async function main() {
  const rec = record(), text = lf(readFileSync(START, 'utf8')), now = await folded(rec.through), reds = [];
  if (now.sha256 !== rec.sha256) reds.push(`START-1 the ${now.files} files through ${rec.through} are not the ones supabase/start was written from: node tools/start-file.mjs --write`);
  reds.push(...builds(text));

  const db = await platform();
  const t0 = Date.now(), said = await apply(db, text), ms = Date.now() - t0;
  if (said) { console.error('  ✗ START-2 the file does not run: ' + said); return 1; }
  const chain = new Map(await chainFiles());
  for (const f of now.after) { const r = await apply(db, lf(readFileSync(chain.get(f), 'utf8'))); if (r) reds.push(`START-3 ${f} does not land on the starting file: ${r}`); }
  const { db: old } = await bootReplay({ raw: true });
  const since = [await beganAt(old), await beganAt(db)].sort()[0], want = await everything(old, since), got = await everything(db, since);
  Object.assign(want, await readBack(old, want, Object.keys(want).filter((k) => want[k] !== got[k])));
  const wrong = differ(want, got);
  const kinds = {}; for (const k of Object.keys(want)) kinds[k.split(' ')[0]] = (kinds[k.split(' ')[0]] || 0) + 1;
  if ((kinds.function || 0) < 1000 || (kinds.rows || 0) < 300) { console.error('start-file HARNESS: read ' + JSON.stringify(kinds)); return 2; }
  for (const w of wrong) reds.push('START-2 ' + w);
  const grants = await platformGrants(async (q) => (await db.query(q)).rows, [...chain.values()].map((p) => lf(readFileSync(p, 'utf8'))));
  if (!grants.length) { console.error('start-file HARNESS: no migration gives a role of Supabase\'s own anything'); return 2; }
  for (const g of grants) if (!text.includes(`grant execute on function ${g.fn} to ${g.role};`)) reds.push(`START-6 ${g.role} may not run ${g.fn} on a database this file starts`);
  const again = await carriedOn(db, text), after = differ(got, await everything(db, since));
  if (!/already has the game in it/.test(again) || after.length) reds.push('START-4 a database with the game in it was not refused untouched: ' + (again || 'it ran'));

  if (process.argv.includes('--selftest')) {
    if (reds.length) { console.error('start-file --selftest: the clean control is red: ' + reds[0]); return 1; }
    let missed = 0;
    const secretOf = async (d) => (await d.query("select encode(secret, 'hex') as s from public.hr_server_secrets where name = 'prng'")).rows[0].s;
    const plant = async (what, a, b, rule) => {
      if (text.split(a).length < 2) throw new Error(`${what}: its anchor is gone`);
      const d = await platform(), r = await apply(d, text.replace(a, () => b)), hit = r || differ(want, await everything(d, since)).join('\n');
      if (!rule.test(hit)) missed++;
      console.log(`  ${rule.test(hit) ? '✓' : '✗'} ${what}${rule.test(hit) ? '' : ': ' + (hit.slice(0, 300) || 'nothing differs')}`);
      await d.close();
    };
    await plant('a price changed', "\t('iron_sword', 'Iron Sword', true", "\t('iron_sword', 'Iron Sword', false", /^rows public\.hr_items/m);
    await plant('a server function opened to visitors', 'REVOKE ALL ON FUNCTION public.hr_apply(', 'GRANT ALL ON FUNCTION public.hr_apply(', /^function hr_apply\(|error/m);
    await plant('row security left off a table', 'ALTER TABLE public.player_state ENABLE ROW LEVEL SECURITY;', '', /^table public\.player_state/m);
    await plant('a job missing', "    ('hr-tick-run', ", "    ('hr-tick-other', ", /^job hr-tick-run: the starting file does not make it/m);
    await plant('a sign-up trigger missing', 'CREATE TRIGGER hr_beta_invite_gate', 'CREATE TRIGGER hr_beta_other_gate', /^trigger auth\.users\.hr_beta_invite_gate/m);
    const clock = builds(text.replace("('quests_from', to_jsonb(now()) #>> '{}'", "('quests_from', '2026-12-31T08:08:02.010963+00:00'")), log = builds(text + '\nINSERT INTO public.maintenance_log OVERRIDING SYSTEM VALUE VALUES\n');
    await carriedOn(db, text.replace(/^begin;$/m, '').replace(/\ncommit;\n$/, '\n'));
    const off = differ(got, await everything(db, since));
    const other = await platform(false); await apply(other, text);
    const paused = (await other.query('select count(*)::int as n, count(*) filter (where active)::int as on from cron.job')).rows[0], fresh = (await secretOf(other)) !== (await secretOf(db));
    for (const [what, ok, why] of [['START-5 the clock of the build kept in a setting', /the clock of its build/.test(clock[0]), 'not named'], ['START-5 the version of the tool that wrote it', /names the tools of its build/.test(builds(text + '\n-- Dumped by pg_dump version 17.6\n')[0]), 'not named'], ['START-5 a row of a log', /rows of public\.maintenance_log/.test(log[0]), 'not named'],
      ['START-4 the file without its own transaction switches off a game\'s jobs', off.some((x) => x.startsWith('job ')), 'nothing changed'], ['the jobs are made paused unless asked for', paused.n > 40 && paused.on === 0, JSON.stringify(paused)], ['START-5 two databases make different secrets', fresh, 'the same bytes twice']]) { if (!ok) missed++; console.log(`  ${ok ? '✓' : '✗'} ${what}${ok ? '' : ': ' + why}`); }
    console.log(`start-file --selftest: ${11 - missed}/11 hold`);
    return missed ? 1 : 0;
  }
  for (const r of reds.slice(0, 60)) console.error('  ✗ ' + r);
  if (reds.length) console.error(`start-file: ${reds.length} RED`);
  else console.log(`start-file: ${(text.length / 1e6).toFixed(1)} MB in ${(ms / 1000).toFixed(1)} s builds what ${now.files} files build (${Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', ')})`);
  return reds.length ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = await main().catch((e) => { console.error('start-file HARNESS: ' + ((e && e.stack) || e)); return 2; });
