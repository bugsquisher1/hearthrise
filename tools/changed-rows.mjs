#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/changed-rows.mjs — A CATALOGUE MIGRATION CARRIES THE ROWS THAT CHANGED (code verdict 2026-12-31, repair 7).
//
//   node tools/changed-rows.mjs --new <slug> <list>       a new migration that brings the database to supabase/current/lists/<list>.sql
//   node tools/changed-rows.mjs --again <NNNN-file> <list> write that staged migration again, after the list moved
//   (--name <NNNN-file> <list>: the same under a name the caller chose, and no file when nothing moved; tools/open-ground.mjs)
//
// WHY. Every change to an item wrote all 4,077 rows of the item catalogue again (392 KB; 101 rows of the last one were new), and the hunt
// catalogue had been written whole 103 times. A review could not see what moved, and each file erased what another branch had added.
//
// THE LIST IS THE WHOLE TEXT, as its generator writes it, and it is never applied to a database that has players. TO CHANGE ONE: change
// src/data, run the generator (it writes the list), then --new. The migration is measured, not parsed: the chain is replayed, the list is
// played on it, and what moved is written down: rows, checks and functions. Anything else that moves is refused by name.
//
// EACH WRITTEN ROW IS HELD TO WHAT IT WAS. The file first asks that every row it changes is still the one it was measured from, or already
// the new one. Another branch's row is refused there and never written over, which is what tools/lib/whole-list.mjs did for a whole list.
// A row LEAVING hr_items is refused here: what players hold must be settled first, and the list's own checks do that (WHOLE_ON_CUT).
//
// tests/current-lists.mjs holds each list to what the chain installs.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { ROOT, bootReplay, chainFiles, closeReplays } from '../tests/schema-replay.mjs';
import { installed } from './current-sql.mjs';
import { loadApplyOrder, readSidecar } from './lib/apply-order.mjs';

export const DIR = join(ROOT, 'supabase', 'current', 'lists');
/** Each list and the generator that writes it. */
export const LISTS = Object.freeze({ items: 'gen-catalogues.mjs', 'hunt-sessions': 'gen-hunt-sessions.mjs' });
/** Columns that say when, not what: never compared, and written as the clock. */
const STAMPS = Object.freeze({ hr_catalogue_meta: ['generated_at'] });
/** Lists a row leaves only with the whole file, whose checks settle what players hold. */
const WHOLE_ON_CUT = Object.freeze(['hr_items', 'hr_item_slots']);

const lf = (s) => String(s).replace(/\r/g, '');
const lit = (s) => (s === null ? 'null' : `'${String(s).replace(/'/g, "''")}'`);
export const listText = (name) => lf(readFileSync(join(DIR, name + '.sql'), 'utf8'));
/** The tables a list writes rows of. */
export const tablesOf = (sql) => [...new Set([...sql.matchAll(/^(?:delete from|insert into)\s+public\.(\w+)/gim)].map((m) => m[1]))];

const stampsOf = (t) => STAMPS[t] || [];
const imageOf = (t) => `md5((to_jsonb(t)${stampsOf(t).map((c) => ` - '${c}'`).join('')})::text)`;

/** What a list can move: { rows: { table: { pk, cols, rows: { key: { image, vals } } } }, checks, functions, rest }. */
export async function measure(db, tables) {
  const rows = {};
  for (const t of tables) {
    const { rows: cols } = await db.query(`select a.attname::text as name, format_type(a.atttypid, a.atttypmod) as type, a.attgenerated <> '' as made,
        coalesce((select k.ord from pg_index i cross join lateral unnest(i.indkey::int2[]) with ordinality k(attnum, ord)
          where i.indrelid = a.attrelid and i.indisprimary and k.attnum = a.attnum), 0)::int as pk
      from pg_attribute a where a.attrelid = to_regclass('public.${t}') and a.attnum > 0 and not a.attisdropped order by a.attnum`);
    const pk = cols.filter((c) => c.pk).sort((a, b) => a.pk - b.pk).map((c) => c.name);
    if (!pk.length) throw new Error(`public.${t} has no primary key, so its rows cannot be told apart`);
    const own = cols.filter((c) => !c.made);
    const got = await db.query(`select ${imageOf(t)} as image, array[${own.map((c) => `t.${c.name}::text`).join(', ')}] as vals, concat_ws('/', ${pk.map((c) => `t.${c}::text`).join(', ')}) as key from public.${t} t`);
    rows[t] = { pk, cols: own, rows: new Map(got.rows.map((r) => [r.key, { image: r.image, vals: r.vals }])) };
  }
  const map = async (sql) => Object.fromEntries((await db.query(sql)).rows.map((r) => [r.k, r.v]));
  const rels = `n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'S', 'p')`;
  return {
    rows,
    checks: await map(`select c.relname || '.' || k.conname as k, pg_get_constraintdef(k.oid) as v from pg_constraint k join pg_class c on c.oid = k.conrelid
      join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and k.contype = 'c'`),
    functions: Object.fromEntries(Object.values(await installed(db)).flat().map((f) => [f.sig, f.def])),
    /* everything a changed-rows file cannot write */
    rest: await map(`select 'column ' || c.relname || '.' || a.attname as k, concat_ws(' ', format_type(a.atttypid, a.atttypmod), a.attnotnull, pg_get_expr(d.adbin, d.adrelid)) as v
        from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
       where ${rels} and a.attnum > 0 and not a.attisdropped
      union all select 'table ' || c.relname, concat_ws(' ', c.relkind, c.relrowsecurity, c.relforcerowsecurity, (select string_agg(x::text, ',' order by x::text) from unnest(c.relacl) x), obj_description(c.oid, 'pg_class'))
        from pg_class c join pg_namespace n on n.oid = c.relnamespace where ${rels}
      union all select 'index ' || i.indexname, i.indexdef from pg_indexes i where i.schemaname = 'public'
      union all select 'key ' || c.relname || '.' || k.conname, pg_get_constraintdef(k.oid) from pg_constraint k join pg_class c on c.oid = k.conrelid
        join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and k.contype <> 'c'
      union all select 'trigger ' || c.relname || '.' || g.tgname, pg_get_triggerdef(g.oid) from pg_trigger g join pg_class c on c.oid = g.tgrelid
        join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not g.tgisinternal
      union all select 'policy ' || p.tablename || '.' || p.policyname, concat_ws(' ', p.roles::text, p.cmd, p.qual, p.with_check) from pg_policies p where p.schemaname = 'public'
      union all select 'grants of ' || p.oid::regprocedure::text, (select string_agg(x::text, ',' order by x::text) from unnest(p.proacl) x)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`),
  };
}

const moved = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]).sort();
/** What moved between two measures. */
export function difference(was, now) {
  const rows = [];
  for (const [t, n] of Object.entries(now.rows)) {
    const w = was.rows[t].rows;
    const put = [...n.rows].filter(([k, r]) => (w.get(k) || {}).image !== r.image).map(([key, r]) => ({ key, vals: r.vals, now: r.image, was: (w.get(key) || {}).image || null }));
    const cut = [...w].filter(([k]) => !n.rows.has(k)).map(([key, r]) => ({ key, vals: r.vals, was: r.image }));
    if (put.length || cut.length) rows.push({ table: t, pk: n.pk, cols: n.cols, put, cut });
  }
  return { rows, checks: moved(was.checks, now.checks), functions: moved(was.functions, now.functions), rest: moved(was.rest, now.rest) };
}
/** A difference in words, [] when there is none. */
export function said(d) {
  const some = (a) => a.slice(0, 6).join(', ') + (a.length > 6 ? ` and ${a.length - 6} more` : '');
  return [...d.rows.flatMap((r) => [...(r.put.length ? [`${r.table}: ${r.put.length} row(s) differ (${some(r.put.map((p) => p.key))})`] : []),
    ...(r.cut.length ? [`${r.table}: ${r.cut.length} row(s) the list does not have (${some(r.cut.map((p) => p.key))})`] : [])]),
  ...['checks', 'functions', 'rest'].filter((k) => d[k].length).map((k) => `${k === 'rest' ? 'other' : k}: ${some(d[k])}`)];
}

/** Play a list on a replayed database and answer what it moved. */
export async function played(db, name, sql = listText(name)) {
  const tables = tablesOf(sql);
  const was = await measure(db, tables);
  await db.exec(sql);
  const now = await measure(db, tables);
  return { d: difference(was, now), now };
}

const valueOf = (c, v) => (v === null ? 'null' : /^(integer|bigint|smallint|boolean|numeric)/.test(c.type) ? v : lit(v));

/** The list's own words for a check: what the database prints of one is bracketed another way once it is read back in. */
function checkOf(sql, table, check, printed) {
  const at = `alter table public.${table} add constraint ${check} `, i = sql.lastIndexOf('\n' + at);
  return i < 0 ? `${at}${printed};` : sql.slice(i + 1, sql.indexOf(';', i) + 1);
}

/** The migration's statements (`sql`: the list's text). Throws on what it cannot carry. */
export function statementsOf(d, now, name, sql) {
  if (d.rest.length) throw new Error(`${name}: the list moves more than rows, checks and functions (${d.rest.slice(0, 6).join(', ')}). Write that part as its own migration first (node tools/new-migration.mjs), then this one`);
  for (const r of d.rows) if (r.cut.length && WHOLE_ON_CUT.includes(r.table)) {
    throw new Error(`${name}: ${r.cut.length} row(s) leave ${r.table} (${r.cut.slice(0, 6).map((c) => c.key).join(', ')}). Players may hold them: settle that first, and carry the list whole (tools/lib/whole-list.mjs guardLists)`);
  }
  const held = d.rows.flatMap((r) => [...r.put.map((p) => [r.table, p.key, p.was, p.now]), ...r.cut.map((c) => [r.table, c.key, c.was, null])]);
  const out = [];
  if (held.length) {
    out.push(`-- EVERY ROW BELOW IS STILL THE ONE THIS FILE WAS MEASURED FROM, OR ALREADY THE NEW ONE. Another branch's change is refused, never written over.
create temp table changed_rows_held (list text not null, k text not null, was text, now text);
insert into pg_temp.changed_rows_held (list, k, was, now) values
${held.map((h) => '  (' + h.map(lit).join(', ') + ')').join(',\n')};
do $cr$
declare r record; v_bad text; v_all text := '';
begin
${d.rows.map((r) => `  select string_agg(h.k, ', ' order by h.k) into v_bad from pg_temp.changed_rows_held h
    left join lateral (select ${imageOf(r.table)} as image from public.${r.table} t where concat_ws('/', ${r.pk.map((c) => `t.${c}::text`).join(', ')}) = h.k) x on true
   where h.list = '${r.table}' and x.image is distinct from h.was and x.image is distinct from h.now;
  if v_bad is not null then v_all := v_all || ' ${r.table}: ' || v_bad || '.'; end if;`).join('\n')}
  if v_all <> '' then raise exception 'changed rows: these rows are not the ones this file was measured from:%', v_all
    using hint = 'Another branch changed them. Merge it, then node tools/changed-rows.mjs --again.'; end if;
end $cr$;`);
  }
  for (const k of d.functions) {
    if (!now.functions[k]) throw new Error(`${name}: the list drops ${k}. Write that as its own migration`);
    out.push(now.functions[k].replace(/\n+$/, '') + ';');
  }
  const [gone, set] = [d.checks, d.checks.filter((k) => now.checks[k])];
  const at = (k) => { const i = k.indexOf('.'); return [k.slice(0, i), k.slice(i + 1)]; };
  for (const k of gone) out.push(`alter table public.${at(k)[0]} drop constraint if exists ${at(k)[1]};`);
  /* a row leaves before the row it points at, so the cuts go in the reverse of the order the list writes them */
  for (const r of [...d.rows].reverse()) if (r.cut.length) {
    out.push(`delete from public.${r.table} where (${r.pk.join(', ')}) in (\n${r.cut.map((c) => '  (' + r.pk.map((p) => { const i = r.cols.findIndex((x) => x.name === p); return valueOf(r.cols[i], c.vals[i]); }).join(', ') + ')').join(',\n')});`);
  }
  for (const r of d.rows) if (r.put.length) {
    const stamp = stampsOf(r.table), rest = r.cols.filter((c) => !r.pk.includes(c.name));
    out.push(`insert into public.${r.table} (${r.cols.map((c) => c.name).join(', ')}) values\n`
      + r.put.map((p) => '  (' + r.cols.map((c, i) => (stamp.includes(c.name) ? 'now()' : valueOf(c, p.vals[i]))).join(', ') + ')').join(',\n')
      + `\non conflict (${r.pk.join(', ')}) do ${rest.length ? 'update set ' + rest.map((c) => `${c.name} = excluded.${c.name}`).join(', ') : 'nothing'};`);
  }
  for (const k of set) out.push(checkOf(sql, ...at(k), now.checks[k]));
  if (held.length) {
    out.push(`-- §4 SELF-CHECK: every row is the new one, and every row that leaves is gone.
do $cr$
declare v_bad text;
begin
${d.rows.map((r) => `  select string_agg(h.k, ', ' order by h.k) into v_bad from pg_temp.changed_rows_held h
    left join lateral (select ${imageOf(r.table)} as image from public.${r.table} t where concat_ws('/', ${r.pk.map((c) => `t.${c}::text`).join(', ')}) = h.k) x on true
   where h.list = '${r.table}' and x.image is distinct from h.now;
  if v_bad is not null then raise exception 'changed rows: ${r.table} did not land: %', v_bad; end if;`).join('\n')}
end $cr$;
drop table pg_temp.changed_rows_held;`);
  }
  return out;
}

/** The migration's whole text. */
export function migrationText(file, name, d, now, sql = listText(name)) {
  const body = statementsOf(d, now, name, sql);
  if (!body.length) throw new Error(`${name}: the chain already installs this list, so there is nothing to write`);
  return `-- ${file}: WHAT CHANGED in supabase/current/lists/${name}.sql (tools/changed-rows.mjs; the list itself is written by tools/${LISTS[name]}).
-- ${said(d).join('; ')}.
-- Generated: change src/data, run the generator, then node tools/changed-rows.mjs --again ${file} ${name}. Never edited by hand.

${body.join('\n\n')}
`;
}

const WRITES = (t) => new RegExp(`^(?:insert into|delete from|update|truncate(?: table)?)\\s+(?:only\\s+)?public\\.${t}\\b`, 'im');
/** The newest migration that writes rows of a table. */
export function lastWriterOf(table, root = ROOT) {
  return loadApplyOrder(root).order.filter((f) => WRITES(table).test(readFileSync(join(root, 'supabase', 'migrations', f), 'utf8'))).pop();
}

async function write(verb, arg, name) {
  if (!LISTS[name]) throw new Error(`no list "${name}": ${Object.keys(LISTS).join(', ')}`);
  const { files } = await chainFiles();
  let file = verb === '--new' ? null : basename(arg), upTo;
  const at = file ? files.indexOf(file) : -1;
  if (verb === '--again' && at < 1) throw new Error(`${file} is not in the chain`);
  if (at > 0) {
    if (/^APPLIED\b/.test((readSidecar(ROOT, file) || {}).note || '')) throw new Error(`${file} is applied, and an applied file never changes: write a new one (--new)`);
    const after = files.slice(at + 1).filter((f) => { const sql = readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8'); return tablesOf(listText(name)).some((t) => WRITES(t).test(sql)); });
    if (after.length) throw new Error(`${after[0]} comes after ${file} and writes the same list: write a new file (--new)`);
    upTo = files[at - 1];
  }
  const { db } = await bootReplay({ raw: true, ...(upTo ? { upTo } : {}) });
  const { d, now } = await played(db, name);
  await closeReplays();
  if (!said(d).length && verb === '--name' && at < 0) { console.log(`changed-rows: the chain already installs ${name}, so ${file} is not written`); return; }
  const text = migrationText(file || '', name, d, now);   // refuses before a name is taken
  if (!file) {
    const out = execFileSync('node', [join(ROOT, 'tools', 'new-migration.mjs'), arg, '--generated'], { cwd: ROOT, encoding: 'utf8' });
    file = (/(\d{4}-[a-z0-9-]+\.generated\.sql)/.exec(out) || [])[1];
    if (!file) throw new Error('new-migration.mjs named no file: ' + out);
  }
  writeFileSync(join(ROOT, 'supabase', 'migrations', file), arg === file || verb === '--again' ? text : migrationText(file, name, d, now));
  console.log(`changed-rows: supabase/migrations/${file} carries ${said(d).join('; ')}`);
}

if (isMain(import.meta.url)) {
  const [verb, arg, name] = process.argv.slice(2);
  try {
    if (!['--new', '--again', '--name'].includes(verb) || !arg || !name) throw new Error('--new <slug> <list>, or --again <NNNN-file> <list>');
    await write(verb, arg, name);
  } catch (e) { console.error('changed-rows: ' + (e.message || e)); process.exitCode = 2; }
}
