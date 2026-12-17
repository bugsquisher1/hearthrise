#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/release-rollback.mjs — THE FUNCTION-BODY ROLLBACK, REHEARSED ON THE REPLAYED CHAIN.
//
//   node tests/release-rollback.mjs             the last TAIL files of the real chain (two releases): every body they touch saved
//                                               before each, the tail applied, the snapshots restored newest first; every function
//                                               must read back as it stood (body, grants, owner, comment), and what cannot come back
//                                               is named. Then the planted migration (below) the same way, on a bare database.
//   node tests/release-rollback.mjs --selftest  the planted rehearsal with each restore step taken out, a snapshot that misses an
//                                               overload or a drop, and a check that does not check: each must go red
//   node tests/release-rollback.mjs --tail=N    rehearse the last N chain files (default 6)
//
// ci-step: db-replay-9 | Release rollback - saved bodies come back on the replayed chain
// ci-run: node tests/release-rollback.mjs
// ci-run: node tools/mutant-gate.mjs node tests/release-rollback.mjs --selftest
//
// mutant-anchors: none — the selftest takes restore steps out through tools/lib/rollback.mjs RESTORE_STEPS and plants snapshots in memory
//
// WHY (lane/release-safety, 2026-12-17, audit finding 7). Nothing could be rolled back: a bad body was fixed forward while players
// met it. tools/apply-migration.mjs now saves the bodies a file touches before it applies (tools/lib/rollback.mjs), and
// `--restore <snapshot>` puts them back. This is that restore, run for real: the same snapshot query and the same restore script,
// on PostgreSQL (PGlite) holding the chain production holds. The planted migration does every hard thing in one file: a new body,
// a new return type (create or replace cannot, so the restore drops and re-creates), a dropped function, an overload, grants moved,
// an owner and a comment changed, a new function, a new table and rows (the last three stay: notRolledBack names them).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { touchedFunctions, notRolledBack, snapshotQuery, everyFunctionQuery, restoreSql, compareFunctions, RESTORE_STEPS } from '../tools/lib/rollback.mjs';

const argv = process.argv.slice(2);
const TAIL = Number((argv.find((a) => a.startsWith('--tail=')) || '--tail=6').slice(7));

/* The planted migration's world before it: three functions, an overload pair, grants and a comment. */
export const PLANTED_BEFORE = `
create role rb_anon; create role rb_auth; create role rb_owner;
create schema hr_rb_ops;
create function public.hr_rb_body(p int) returns int language sql as $$ select p + 1 $$;
create function public.hr_rb_kind(p int) returns int language plpgsql security definer set search_path = public as $$ begin return p * 2; end $$;
create function public.hr_rb_gone(p text) returns text language sql as $$ select upper(p) $$;
create function public.hr_rb_pair(p int) returns int language sql as $$ select 1 $$;
create function public.hr_rb_pair(p text) returns int language sql as $$ select 2 $$;
create function hr_rb_ops.hr_rb_ops_fn() returns int language sql as $$ select 7 $$;
revoke all on function public.hr_rb_body(int) from public;
grant execute on function public.hr_rb_body(int) to rb_auth;
revoke all on function public.hr_rb_kind(int) from public;
grant execute on function public.hr_rb_kind(int) to rb_auth, rb_anon;
comment on function public.hr_rb_body(int) is 'the body players reach';
`;
/* The planted migration: what a bad release could do to those functions, and what a body restore cannot undo. */
export const PLANTED = `
create or replace function public.hr_rb_body(p int) returns int language sql as $$ select p + 100 $$;
drop function public.hr_rb_kind(int);
create function public.hr_rb_kind(p int) returns bigint language plpgsql security definer set search_path = public as $$ begin return p * 3; end $$;
drop function if exists public.hr_rb_gone(text);
create or replace function public.hr_rb_pair(p text) returns int language sql as $$ select 22 $$;
create or replace function hr_rb_ops.hr_rb_ops_fn() returns int language sql as $$ select 70 $$;
revoke execute on function public.hr_rb_body(int) from rb_auth;
grant execute on function public.hr_rb_body(int) to rb_anon;
alter function public.hr_rb_body(int) owner to rb_owner;
comment on function public.hr_rb_body(int) is 'changed by the release';
create function public.hr_rb_new() returns int language sql as $$ select 5 $$;
create table public.hr_rb_table (id int primary key);
insert into public.hr_rb_table values (1);
`;

async function rows(db, sql) {
  const r = await db.query(sql);
  const v = r.rows[0]?.snap;
  return typeof v === 'string' ? JSON.parse(v) : v || [];
}

/**
 * Save, apply, restore newest first, read back. files: [{ name, sql }]. k: restore steps (RESTORE_STEPS); snap: the snapshot
 * reader (the selftest plants one). { cmp, added, kept, restoreError }. Runs on `db` as it stands.
 */
export async function rehearse(db, files, schemas, { k = {}, snap = (fns) => snapshotQuery(fns), touched = touchedFunctions } = {}) {
  const before = await rows(db, everyFunctionQuery(schemas));
  const snaps = [];
  for (const f of files) {
    snaps.push({ file: f.name, functions: await rows(db, snap(touched(f.sql))) });
    await db.exec(f.sql);
  }
  let restoreError = null;
  for (const s of [...snaps].reverse()) {
    try { await db.exec(restoreSql(s, k)); } catch (e) { restoreError = `${s.file}: ${String(e.message || e).split('\n')[0]}`; break; }
  }
  const after = await rows(db, everyFunctionQuery(schemas));
  return { cmp: compareFunctions(before, after), snaps, restoreError, kept: files.flatMap((f) => notRolledBack(f.sql).map((x) => ({ file: f.name, ...x }))) };
}

async function bare() {
  const { PGlite } = await import('@electric-sql/pglite');
  const db = new PGlite();
  await db.exec(PLANTED_BEFORE);
  return db;
}

/** The planted rehearsal: { ok, why }. */
export async function planted(opts = {}) {
  const db = await bare();
  try {
    const r = await rehearse(db, [{ name: 'planted.sql', sql: PLANTED }], ['public', 'hr_rb_ops'], opts);
    const bad = [];
    if (r.restoreError) bad.push(`the restore failed: ${r.restoreError}`);
    if (r.cmp.changed.length) bad.push(`not as saved: ${r.cmp.changed.join(', ')}`);
    if (r.cmp.gone.length) bad.push(`not back: ${r.cmp.gone.join(', ')}`);
    const added = r.cmp.added.join(', ');
    if (added !== 'public.hr_rb_new()') bad.push(`left in place should be exactly public.hr_rb_new(), got: ${added || 'none'}`);
    const kinds = r.kept.map((x) => x.kind);
    if (!kinds.includes('a new table') || !kinds.includes('rows written')) bad.push(`notRolledBack misses the table or its rows: ${kinds.join(', ')}`);
    const still = await db.query('select count(*)::int as n from public.hr_rb_table');
    if (still.rows[0].n !== 1) bad.push('the planted table lost its row: a body restore touched data');
    return { ok: !bad.length, why: bad.join('; ') || `every saved function back as it stood; left in place: ${added}; not rolled back: ${kinds.join(', ')}` };
  } finally { await db.close(); }
}

/** A snapshot whose md5 is not what the body is: the restore must refuse whole and leave the database as it was. */
export async function checkBites(k = {}) {
  const db = await bare();
  try {
    const [f] = await rows(db, snapshotQuery([{ schema: 'public', name: 'hr_rb_body' }]));
    await db.exec(PLANTED);
    const before = await rows(db, everyFunctionQuery(['public']));
    let threw = false;
    try { await db.exec(restoreSql({ functions: [{ ...f, md5: '0'.repeat(32) }] }, k)); } catch { threw = true; }
    const after = await rows(db, everyFunctionQuery(['public']));
    const c = compareFunctions(before, after);
    return { ok: threw && !c.changed.length && !c.gone.length, why: threw ? `refused, ${c.changed.length} function(s) moved` : 'a body that did not come back as saved was taken' };
  } finally { await db.close(); }
}

async function real() {
  const { bootReplay, chainFiles, closeReplays } = await import('./schema-replay.mjs');
  const chain = await chainFiles();
  /* the last TAIL files, longer while they touch no function (a release of catalogues only would prove nothing) */
  let n = TAIL;
  const read = (k) => chain.slice(-k).map(([name, path]) => ({ name, sql: readFileSync(path, 'utf8').replace(/\r\n/g, '\n') }));
  while (n < Math.min(40, chain.length - 1) && !read(n).some((f) => touchedFunctions(f.sql).length)) n++;
  if (chain.length <= n) throw Object.assign(new Error(`the chain holds ${chain.length} files, not more than a tail of ${n}`), { harness: true });
  const tail = read(n);
  const upTo = chain[chain.length - n - 1][0];
  if (!tail.some((f) => touchedFunctions(f.sql).length)) throw Object.assign(new Error(`the last ${n} files touch no function: name a longer tail (--tail=)`), { harness: true });
  const t0 = Date.now();
  const { db } = await bootReplay({ upTo, raw: true });
  try {
    const schemas = [...new Set(['public', ...tail.flatMap((f) => touchedFunctions(f.sql).map((x) => x.schema))])];
    const r = await rehearse(db, tail, schemas);
    return { tail, upTo, schemas, r, ms: Date.now() - t0 };
  } finally { await closeReplays(); }
}

async function main() {
  if (argv.includes('--selftest')) {
    let bad = 0;
    const clean = await planted();
    console.log(`  ${clean.ok ? 'ok    ' : 'RED   '} the planted rehearsal, every step: ${clean.why}`);
    if (!clean.ok) bad++;
    const check = await checkBites();
    console.log(`  ${check.ok ? 'ok    ' : 'RED   '} a body that cannot come back refuses the whole restore: ${check.why}`);
    if (!check.ok) bad++;
    const firstOnly = (fns) => snapshotQuery(fns).replace('order by t.sig), \'[]\'::json) as snap from (', 'order by t.sig), \'[]\'::json) as snap from (select distinct on (schema, name) * from (').replace(/\n\) t$/, '\n) u order by schema, name, sig) t');
    const MUTANTS = [
      ...Object.keys(RESTORE_STEPS).filter((s) => s !== 'check').map((step) => [`the restore step "${step}" taken out`, () => planted({ k: { [step]: false } })]),
      ['the md5 check taken out', () => checkBites({ check: false })],
      ['a snapshot that keeps one overload of a name', () => planted({ snap: firstOnly })],
      ['a snapshot that misses what a file drops', () => planted({ touched: (sql) => touchedFunctions(sql.replace(/drop\s+function/gi, 'drop_function')) })],
      ['a snapshot that misses other schemas', () => planted({ touched: (sql) => touchedFunctions(sql).filter((f) => f.schema === 'public') })],
    ];
    for (const [label, run] of MUTANTS) {
      let r; try { r = await run(); } catch (e) { r = { ok: false, why: `threw: ${e.message}` }; }
      console.log(`  ${r.ok ? 'MISSED' : 'CAUGHT'} ${label}${r.ok ? '' : ` (${r.why.slice(0, 120)})`}`);
      if (r.ok) bad++;
    }
    console.log(bad ? `release-rollback --selftest: ${bad} failed` : `release-rollback --selftest: the planted rehearsal and the check clean, ${MUTANTS.length}/${MUTANTS.length} mutants caught`);
    return bad ? 1 : 0;
  }
  const p = await planted();
  console.log(`  ${p.ok ? 'ok ' : 'RED'} planted migration: ${p.why}`);
  const { tail, upTo, schemas, r, ms } = await real();
  console.log(`  replayed the chain to ${upTo}, then rehearsed ${tail.map((f) => f.name).join(', ')} (${Math.round(ms / 1000)} s; schemas ${schemas.join(', ')})`);
  const saved = r.snaps.reduce((n, s) => n + s.functions.length, 0);
  const bad = [];
  if (r.restoreError) bad.push(`the restore failed: ${r.restoreError}`);
  if (r.cmp.changed.length) bad.push(`not as saved after the restore: ${r.cmp.changed.join(', ')}`);
  if (r.cmp.gone.length) bad.push(`dropped by the tail and not back: ${r.cmp.gone.join(', ')}`);
  if (!saved) bad.push('no body was saved: the rehearsal proved nothing');
  console.log(`  ${bad.length ? 'RED' : 'ok '} ${saved} saved bod(ies) back as they stood (body, grants, owner, comment)${r.cmp.added.length ? `; left in place, new in the tail: ${r.cmp.added.join(', ')}` : ''}`);
  for (const b of bad) console.log(`      ${b}`);
  const kinds = [...new Map(r.kept.map((x) => [x.kind, x])).keys()];
  console.log(`  not rolled back by a body restore (the tail holds): ${kinds.join('; ') || 'nothing'}`);
  const ok = p.ok && !bad.length;
  console.log(ok ? 'release-rollback: the restore puts every saved body back, on the planted migration and on the real tail' : 'release-rollback: RED');
  return ok ? 0 : 1;
}

if (isMain(import.meta.url)) {
  try { process.exitCode = await main(); } catch (e) { console.error(e.harness ? `release-rollback: ${e.message}` : e); process.exitCode = 2; }
}
