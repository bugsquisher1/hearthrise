// tests/_second-apply.mjs — THE SECOND APPLY OF A RUN OF FILES, COMPARED (tests/schema-drift.mjs on the staged tail; tests/whole-list.mjs WL-8 on planted ones).
// mutant-anchors: none — a helper, no guard
import { inventory, CATEGORIES } from './schema-replay.mjs';
import { guardedLists, newerListHolds } from '../tools/lib/whole-list.mjs';

/* ONE CLASS OF COLUMN IS LEFT OUT, a write stamp: tests/schema-drift.mjs says why, above its own call */
const invText = (inv) => CATEGORIES.map((c) => `${c}\n${inv[c].join('\n')}`).join('\n--\n');
const STAMP_DEFAULT = /\b(now|clock_timestamp|statement_timestamp|transaction_timestamp)\s*\(|\bcurrent_(timestamp|date)\b|\blocaltimestamp\b/i;
async function stateDigest(db) {
  const fns = (await db.query(`select p.oid::regprocedure::text as k, md5(pg_get_functiondef(p.oid)) as v
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f', 'p') order by 1`)).rows;
  const cols = (await db.query(`select c.relname::text as t, a.attname::text as col, a.attnum,
         format_type(a.atttypid, a.atttypmod) as ty, pg_get_expr(d.adbin, d.adrelid) as def
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      left join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
     where n.nspname = 'public' and c.relkind = 'r' order by 1, 3`)).rows;
  const byTable = new Map();
  for (const r of cols) {
    const stamp = /^(timestamp|date)/.test(r.ty) && STAMP_DEFAULT.test(r.def || '');
    if (!byTable.has(r.t)) byTable.set(r.t, []);
    if (!stamp) byTable.get(r.t).push(`"${r.col.replace(/"/g, '""')}"`);
  }
  const rows = [];
  for (const [t, keep] of byTable) {
    const q = `public."${t.replace(/"/g, '""')}"`;
    const rowText = keep.length ? `row(${keep.map((c) => `x.${c}`).join(', ')})::text` : `''`;
    const r = (await db.query(`select count(*)::int as n, coalesce(md5(string_agg(${rowText}, E'\\n' order by ${rowText})), '') as h from ${q} x`)).rows[0];
    rows.push({ k: t, v: `${r.n}/${r.h}` });
  }
  return { fns, rows, inv: invText(await inventory(db)) };
}

/** What moved between two digests, in words; [] when nothing did. */
function moved(before, after) {
  const problems = [];
  if (after.inv !== before.inv) problems.push('the second apply moved the schema inventory');
  const diff = (label, a, b) => {
    const am = new Map(a.map((r) => [r.k, r.v])); const bm = new Map(b.map((r) => [r.k, r.v]));
    for (const [k, v] of am) if (bm.get(k) !== v) problems.push(`${label} ${k} ${bm.has(k) ? 'moved' : 'vanished'}${label === 'table' && bm.has(k) ? ` (rows ${v.split('/')[0]} -> ${bm.get(k).split('/')[0]})` : ''}`);
    for (const k of bm.keys()) if (!am.has(k)) problems.push(`${label} ${k} appeared`);
  };
  diff('function', before.fns, after.fns);
  diff('table', before.rows, after.rows);
  return problems;
}

/** One file, atomically; '' or why it was refused. */
async function apply(db, sql) {
  try { await db.exec(`begin;\n${sql}\ncommit;`); return ''; }
  catch (e) { await db.exec('rollback').catch(() => {}); return String(e && e.message || e); }
}

const END = '-- WHOLE-LIST GUARD, the end:';
/**
 * What the whole-list guard answers when a file's OWN self-check speaks first (2750's, 2026-12-25: "11 grant-source row(s) name an item missing
 * from hr_items", the items of a later list): the file's rows alone, then the guard's end, always rolled back. '' for a file with no guard, or
 * one that erases nothing: its refusal is its own and stands.
 */
async function listRefusal(db, sql) {
  const lists = guardedLists(sql);
  if (!lists.length || !sql.includes(END)) return '';
  const last = [...sql.matchAll(new RegExp(`^insert into public\\.(?:${lists.join('|')})\\b`, 'gim'))].pop();
  if (!last) return '';
  const stop = last.index + sql.slice(last.index).search(/;[ \t]*$/m) + 1;
  try { await db.exec(`begin;\n${sql.slice(0, stop)}\n${sql.slice(sql.indexOf(END))}`); return ''; }
  catch (e) { return String(e && e.message || e); }
  finally { await db.exec('rollback').catch(() => {}); }
}

/**
 * Run `steps` ([{ file, sql }], in order) again over `db`, which already holds them once. Answers what is wrong, [] when nothing is.
 * `at(file)`: a database holding the chain up to and with that file, run once. An older whole list refused because a later file's list
 * holds more is excused here, and so is run a second time there, where no later list hides what it does. `at` null leaves that part out
 * and `onExcused` is told which files it was owed (tests/schema-drift.mjs under the midnight clock).
 */
export async function secondApply(db, steps, { at, onExcused = () => {} }) {
  const before = await stateDigest(db);
  const problems = [], excused = [];
  for (const [i, { file, sql }] of steps.entries()) {
    const why = await apply(db, sql);
    if (!why) continue;
    const later = steps.slice(i + 1).map((s) => s.sql);
    if (newerListHolds(why, later) || newerListHolds(await listRefusal(db, sql), later)) excused.push({ file, sql });
    else problems.push(`${file}: the second apply RAISED: ${why.split('\n')[0].slice(0, 240)}`);
  }
  problems.push(...moved(before, await stateDigest(db)));
  onExcused(excused.map((x) => x.file));
  for (const { file, sql } of at ? excused : []) {
    const own = await at(file);
    try {
      const once = await stateDigest(own), why = await apply(own, sql);
      if (why) problems.push(`${file}, twice in a row at its own place: the second apply RAISED: ${why.split('\n')[0].slice(0, 240)}`);
      else problems.push(...moved(once, await stateDigest(own)).map((m) => `${file}, twice in a row at its own place: ${m}`));
    } finally { await own.close(); }
  }
  return problems;
}
