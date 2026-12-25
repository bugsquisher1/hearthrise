// ════════════════════════════════════════════════════════════════════════
// tools/lib/whole-list.mjs — A WHOLE LIST NEVER ERASES WHAT IT DOES NOT KNOW.
//
// A generated catalogue empties its table and writes every row its own branch has. Two branches cut from one
// base each write such a file, and the one applied second erases the other's rows: items out of players' bags,
// Traits, a ground's chest (security read of S-361, 2026-12-24). Nothing said so, because each file is right on
// its own branch.
//
// guardLists(sql, file) wraps such a file: before its first whole delete it notes the key of every row each of
// those tables holds, and at its end it refuses (and so rolls the apply back) when a key is gone. A key the
// branch means to cut is named in the file's sidecar, supabase/migration-notes/<file>.json:
//
//   "cuts": { "hr_piece_bases": ["hobbs_fell/ring/silver_ring"] }      (the primary key's values, joined by "/")
//
// SOME ROWS HOLD A LIST THEMSELVES (INSIDE): hr_hunt_kill_bounds.drops, the items a kill may land. The row's key stays while an item leaves
// it, and then every hunt that finds the item is refused when it saves (security read of S-376, 2026-12-25: a list written before 2824 was
// known would have taken twelve first weapons back off ten creatures). Those are watched item by item, under a list named "table.column":
//
//   "cuts": { "hr_hunt_kill_bounds.drops": ["gray_whelp/klappas_club"] }       (the row's key, then the item)
//
// Never name a key just to get past the refusal. A key you did not cut yourself is another branch's: merge it,
// write the list again. The cuts are printed in the file, so the review reads them.
//
// FROM: files numbered below it were written before this rule, and an applied file never changes.
// tests/whole-list.mjs plays the refusal on a real database and holds every file from FROM on to the wrapper.
// ════════════════════════════════════════════════════════════════════════
import { ROOT, readSidecar, seqOfName } from './apply-order.mjs';

export const FROM = 2750;
/** The jsonb object a row of a list holds its own list in, and the first file number written under that rule. */
export const INSIDE = Object.freeze({ hr_hunt_kill_bounds: 'drops' });
export const INSIDE_FROM = 2830;
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
const MARK = '-- WHOLE-LIST GUARD';
const WHOLE = String.raw`^(?:delete from|truncate(?: table)?)\s+(?:only\s+)?public\.(\w+)`;

/** The tables a file empties, or empties but for some rows, at statement level (a function's own deletes are indented). */
export function listsOf(sql) {
  return [...new Set([...sql.matchAll(new RegExp(WHOLE, 'gim'))].map((m) => m[1].toLowerCase()))];
}

/** The lists inside the rows of the lists a file writes, as "table.column". */
export const insideOf = (lists) => lists.filter((t) => INSIDE[t]).map((t) => `${t}.${INSIDE[t]}`);

/** Every table the file's wrapper watches ([] when it has none). */
export function guardedLists(sql) {
  const m = /^-- WHOLE-LIST GUARD: (.*)$/m.exec(sql);
  return m ? m[1].split(', ') : [];
}

/** Does a file write this row? True when one insert into the list holds every value of the row's key on one line of it (an item inside a row
    as a key of that line's jsonb). */
function writesRow(sql, name, key) {
  const [list, inside] = name.split('.');
  const parts = key.split('/').map((p, i, all) => (inside && i === all.length - 1 ? { test: (l) => l.includes(`"${p}":`) } : /^-?\d+$/.test(p) ? new RegExp(`(^|[^\\w'.-])${p}(?![\\w'.])|${lit(p)}`) : { test: (l) => l.includes(lit(p)) }));
  return [...sql.matchAll(new RegExp(`^insert into public\\.${list}\\b`, 'gim'))]
    .some((m) => sql.slice(m.index).split(/;[ \t]*\r?$/m)[0].split('\n').some((l) => parts.every((p) => p.test(l))));
}

/**
 * Is this refusal the right answer to an older list run AGAIN after a newer one? True when every row it names is written by a file
 * that comes later (a whole list, or a ground pack's own rows): the older list must not take it back out. A new row on the same list
 * is not enough, the later file has to hold that row's key (second security read of S-361, 2026-12-24).
 * A refusal names eight rows a list. For the rest tests/_second-apply.mjs runs the file twice at its own place, which passes only when
 * the file holds every row that was there before it: what it would erase later came later.
 */
export function newerListHolds(message, laterSqls) {
  const m = /whole list: this file would erase rows it does not know\.(.*)/s.exec(message);
  const named = m ? [...m[1].matchAll(/([\w.]+): \d+ row\(s\) \(([^)]*)\)/g)] : [];
  return named.length > 0 && named.length === (m[1].match(/[\w.]+: \d+ row\(s\)/g) || []).length
    && named.every(([, list, keys]) => keys.split(', ').every((k) => laterSqls.some((sql) => writesRow(sql, list, k))));
}

export function guardLists(sql, file, { cuts = (readSidecar(ROOT, file) || {}).cuts || {}, from = FROM } = {}) {
  const seq = seqOfName(file);
  const lists = listsOf(sql);
  if (seq === null || seq < from || !lists.length) return sql;
  if (sql.includes(MARK)) throw new Error(`${file} is wrapped already`);
  const inside = seq < INSIDE_FROM ? [] : insideOf(lists), watched = [...lists, ...inside];
  for (const [t, keys] of Object.entries(cuts)) {
    if (!watched.includes(t)) throw new Error(`${file}: its sidecar cuts rows of ${t}, a list this file does not write`);
    if (!Array.isArray(keys) || !keys.length || !keys.every((k) => typeof k === 'string' && k)) throw new Error(`${file}: "cuts" wants the keys of ${t} as text`);
  }
  const at = sql.search(new RegExp(WHOLE, 'im'));
  const cutRows = Object.entries(cuts).flatMap(([t, keys]) => keys.map((k) => `(${lit(t)}, ${lit(k)})`));
  const cutText = `$cuts$${cutRows.length ? `values ${cutRows.join(', ')}` : 'select null::text, null::text where false'}$cuts$`;
  const head = `${MARK}: ${watched.join(', ')}
-- (tools/lib/whole-list.mjs). The keys these lists hold now; the end of the file refuses if one is gone and not named as cut.
create temp table if not exists whole_list_was (list text not null, cols text not null, k text not null);
do $wl$
declare
  v_t text; v_c text;
begin
  if exists (select 1 from pg_temp.whole_list_was) then raise exception 'whole list: this session still holds the keys of another file'; end if;
  foreach v_t in array array[${lists.map(lit).join(', ')}]::text[] loop
    if to_regclass('public.' || v_t) is null then continue; end if;
    select string_agg(format('%I::text', a.attname), ', ' order by k.ord) into v_c
      from pg_index i cross join lateral unnest(i.indkey::int2[]) with ordinality k(attnum, ord)
      join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
     where i.indrelid = to_regclass('public.' || v_t) and i.indisprimary;
    if v_c is null then raise exception 'whole list: public.% has no primary key, so its rows cannot be told apart', v_t; end if;
    execute format('insert into pg_temp.whole_list_was select %L, %L, concat_ws(''/'', %s) from public.%I', v_t, v_c, v_c, v_t);
  end loop;${inside.map((n) => { const [t, c] = n.split('.'); return `
  -- the items inside each row of ${n}
  if to_regclass('public.${t}') is not null then
    select w.cols into v_c from pg_temp.whole_list_was w where w.list = '${t}' limit 1;
    if v_c is not null then
      execute format('insert into pg_temp.whole_list_was select %L, %L, concat_ws(''/'', %s, i.item) from public.%I t cross join lateral jsonb_object_keys(t.${c}) i(item)', '${n}', v_c, v_c, '${t}');
    end if;
  end if;`; }).join('')}
end $wl$;

`;
  const tail = `
-- WHOLE-LIST GUARD, the end: every key the lists held is still there, or named here as cut.
do $wl$
declare
  r record; v_gone text[]; v_bad text := '';
begin
  for r in select distinct list, cols from pg_temp.whole_list_was${inside.length ? " where position('.' in list) = 0" : ''} order by list loop
    execute format('select array_agg(w.k order by w.k) from pg_temp.whole_list_was w where w.list = %L
        and not exists (select 1 from public.%I t where concat_ws(''/'', %s) = w.k)
        and (w.list, w.k) not in (%s)', r.list, r.list, r.cols, ${cutText}) into v_gone;
    if v_gone is not null then
      v_bad := v_bad || format(' %s: %s row(s) (%s)', r.list, cardinality(v_gone), array_to_string(v_gone[1:8], ', '));
    end if;
  end loop;${inside.map((n) => { const [t, c] = n.split('.'); return `
  -- an item gone from a row that is still there (a row gone whole is named above)
  for r in select distinct list, cols from pg_temp.whole_list_was where list = '${n}' loop
    execute format('select array_agg(w.k order by w.k) from pg_temp.whole_list_was w where w.list = %L
        and exists (select 1 from public.${t} t where starts_with(w.k, concat_ws(''/'', %s, '''')))
        and not exists (select 1 from public.${t} t cross join lateral jsonb_object_keys(t.${c}) i(item) where concat_ws(''/'', %s, i.item) = w.k)
        and (w.list, w.k) not in (%s)', r.list, r.cols, r.cols, ${cutText}) into v_gone;
    if v_gone is not null then
      v_bad := v_bad || format(' %s: %s row(s) (%s)', r.list, cardinality(v_gone), array_to_string(v_gone[1:8], ', '));
    end if;
  end loop;`; }).join('')}
  if v_bad <> '' then
    raise exception 'whole list: this file would erase rows it does not know.%', v_bad
      using hint = 'Another branch added them. Merge it and write the list again, or name a key you cut in the sidecar (tools/lib/whole-list.mjs).';
  end if;
end $wl$;
drop table pg_temp.whole_list_was;
`;
  return sql.slice(0, at) + head + sql.slice(at).replace(/\n*$/, '\n') + tail;
}
