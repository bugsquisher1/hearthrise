// ════════════════════════════════════════════════════════════════════════
// tools/lib/rollback.mjs — WHAT A MIGRATION REPLACES, SAVED BEFORE IT LANDS, AND PUT BACK ON DEMAND.
//
// Pure text in, text out: the SQL that reads the prior bodies, the SQL that restores them, and the list of what a body restore
// cannot undo. Two callers run it against two databases:
//   tools/apply-migration.mjs           production, through the Management API: before every apply it saves the bodies the file
//                                       touches (a failed snapshot stops the apply); --restore <snapshot> puts them back
//   tests/release-rollback.mjs          the PGlite replay of the chain: the rehearsal, on the real last releases and on a planted
//                                       migration that does every hard thing (a new return type, a drop, a grant, a new function)
//
// WHY (lane/release-safety, 2026-12-17, audit finding 7). There was no rollback of anything: a bad body could only be fixed
// forward, by writing and applying another migration while players met the bug.
//
// WHAT A BODY RESTORE PUTS BACK: every function (and procedure) the file creates, replaces, alters or drops, in public or any
// other schema it names, each overload by its signature: the definition (pg_get_functiondef: language, SECURITY DEFINER,
// search_path, volatility), its grants, its owner and its comment. A function the file CREATES NEW is left in place and named
// (dropping it could take a trigger or a policy that now uses it with it). WHAT IT CANNOT: tables, columns, indexes, triggers,
// policies, types, table grants, cron jobs, and rows; notRolledBack names each kind the file holds. A dropped column's data is gone.
// ════════════════════════════════════════════════════════════════════════

const NAME = '[a-z_][a-z0-9_]*';
const QNAME = `(?:"?(${NAME})"?\\s*\\.\\s*)?"?(${NAME})"?`;

/**
 * The functions a migration's text creates, replaces, alters, drops, or grants or revokes the use of: [{ schema, name }], schema 'public' when unqualified.
 * Read from the raw text, comments and EXECUTE strings included: a name too many is one more body saved, a name too few is a
 * body that cannot come back. Pure.
 */
export function touchedFunctions(sql) {
  const out = new Map();
  const re = new RegExp(`\\b(?:create\\s+(?:or\\s+replace\\s+)?(?:function|procedure)|alter\\s+(?:function|procedure)|drop\\s+(?:function|procedure)(?:\\s+if\\s+exists)?)\\s+${QNAME}`, 'gi');
  for (const m of String(sql).matchAll(re)) {
    const schema = (m[1] || 'public').toLowerCase(); const name = m[2].toLowerCase();
    out.set(`${schema}.${name}`, { schema, name });
  }
  /* `drop function a(int), b(text)`: the names after the first */
  for (const m of String(sql).matchAll(/\bdrop\s+(?:function|procedure)(?:\s+if\s+exists)?\s+([^;]+);/gi)) {
    for (const part of m[1].split(/\)\s*,/)) {
      const n = new RegExp(`^\\s*${QNAME}\\s*\\(`, 'i').exec(part);
      if (n) out.set(`${(n[1] || 'public').toLowerCase()}.${n[2].toLowerCase()}`, { schema: (n[1] || 'public').toLowerCase(), name: n[2].toLowerCase() });
    }
  }
  /* `revoke execute on function a(int), b(text) from anon`: who may call it comes back with the body (1342, 1345 move only that) */
  for (const m of String(sql).matchAll(/\b(?:grant|revoke)\s+(?:all|execute)(?:\s+privileges)?\s+on\s+(?:function|procedure|routine)\s+([^;]+?)\s+(?:to|from)\s/gi)) {
    for (const part of m[1].split(/\)\s*,/)) {
      const n = new RegExp(`^\\s*${QNAME}\\s*\\(`, 'i').exec(part);
      if (n) out.set(`${(n[1] || 'public').toLowerCase()}.${n[2].toLowerCase()}`, { schema: (n[1] || 'public').toLowerCase(), name: n[2].toLowerCase() });
    }
  }
  /* a splice (`execute replace(pg_get_functiondef(...), find, repl)`) names what it rewrites only as a quoted signature, 'public.a(uuid,integer)'
     (1360 moved four bodies this way and none was saved): in a file that reads a definition, every quoted signature is saved */
  if (/\bpg_get_functiondef\s*\(/i.test(String(sql))) {
    for (const m of String(sql).matchAll(new RegExp(`'(${NAME})\\.(${NAME})\\([^()']*\\)'`, 'g'))) out.set(`${m[1]}.${m[2]}`, { schema: m[1], name: m[2] });
  }
  return [...out.values()].sort((a, b) => `${a.schema}.${a.name}`.localeCompare(`${b.schema}.${b.name}`));
}

/* Each kind of statement a body restore leaves as it is, with the words that find it. */
const KINDS = [
  ['a new table', /\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?([\w."]+)/gi],
  ['a changed table (columns, constraints, RLS)', /\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?([\w."]+)/gi],
  ['a dropped table', /\bdrop\s+table\s+(?:if\s+exists\s+)?([\w."]+)/gi],
  ['rows written', /\b(?:insert\s+into|update|delete\s+from|truncate(?:\s+table)?)\s+(?:only\s+)?([\w."]+)/gi],
  ['an index', /\b(?:create|drop)\s+(?:unique\s+)?index\s+(?:concurrently\s+)?(?:if\s+(?:not\s+)?exists\s+)?([\w."]+)/gi],
  ['a trigger', /\b(?:create(?:\s+or\s+replace)?|drop)\s+trigger\s+(?:if\s+exists\s+)?([\w."]+)/gi],
  ['a policy', /\b(?:create|alter|drop)\s+policy\s+(?:if\s+exists\s+)?("[^"]+"|[\w.]+)/gi],
  ['a type', /\b(?:create|alter|drop)\s+type\s+(?:if\s+(?:not\s+)?exists\s+)?([\w."]+)/gi],
  ['a view', /\b(?:create(?:\s+or\s+replace)?|drop)\s+(?:materialized\s+)?view\s+(?:if\s+(?:not\s+)?exists\s+)?([\w."]+)/gi],
  ['a table grant', /\b(?:grant|revoke)\s+[\w\s,]+?\s+on\s+(?:table\s+|all\s+tables\s+in\s+schema\s+)?(?!function\b|procedure\b|all\s+functions\b|schema\b|sequence\b)([\w."]+)/gi],
  ['a cron job', /\bcron\.(?:schedule|unschedule|alter_job)\s*\(\s*'([^']+)'/gi],
  ['a sequence', /\b(?:create|alter|drop)\s+sequence\s+(?:if\s+(?:not\s+)?exists\s+)?([\w."]+)/gi],
];

/** What a body restore leaves as the file made it: [{ kind, objects }], each kind once, objects deduplicated. Pure. */
export function notRolledBack(sql) {
  const text = String(sql).replace(/--[^\n]*/g, '');
  const out = [];
  for (const [kind, re] of KINDS) {
    const objects = [...new Set([...text.matchAll(re)].map((m) => m[1].replace(/"/g, '').toLowerCase()))].filter((o) => !/^(select|set|from|on|as)$/.test(o));
    if (objects.length) out.push({ kind, objects });
  }
  return out;
}

const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
/** The query that reads every overload of `fns` as it stands: one row, one json column `snap`. Pure. */
export function snapshotQuery(fns) {
  for (const f of fns) if (!new RegExp(`^${NAME}$`).test(f.schema) || !new RegExp(`^${NAME}$`).test(f.name)) throw new Error(`not a function name: ${f.schema}.${f.name}`);
  const pairs = fns.length ? fns.map((f) => `(${lit(f.schema)}, ${lit(f.name)})`).join(', ') : "('', '')";
  return `select coalesce(json_agg(t order by t.sig), '[]'::json) as snap from (
  select case when p.oid::regprocedure::text like quote_ident(n.nspname) || '.%' then p.oid::regprocedure::text
              else quote_ident(n.nspname) || '.' || p.oid::regprocedure::text end as sig, n.nspname as schema, p.proname as name, pg_get_functiondef(p.oid) as def,
         md5(p.prosrc) as md5, pg_get_userbyid(p.proowner) as owner, obj_description(p.oid, 'pg_proc') as comment,
         p.proacl is null as default_acl,
         coalesce((select json_agg(json_build_object('grantee', case when a.grantee = 0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,
                   'privilege', a.privilege_type) order by 1) from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a), '[]'::json) as acl
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where p.prokind in ('f', 'p') and (n.nspname, p.proname) in (${pairs})
) t`;
}

/** The query that reads every function of the given schemas, the way snapshotQuery does (the rehearsal's before and after). Pure. */
export function everyFunctionQuery(schemas = ['public']) {
  return snapshotQuery([]).replace("(n.nspname, p.proname) in (('', ''))", `n.nspname in (${schemas.map(lit).join(', ')})`);
}

/** A dollar-quote tag that does not occur in `text`. */
function tagFor(text, base) {
  for (let i = 0; ; i++) { const t = `$${base}${i}$`; if (!text.includes(t)) return t; }
}
const ident = (s) => `"${String(s).replace(/"/g, '""')}"`;

/**
 * The SQL that puts a snapshot back, as ONE script that runs in one transaction (the Management API runs a request as one; PGlite's
 * exec does too): each saved function re-created from its definition (dropped first only when the file changed what create or
 * replace cannot, its return type or argument names), its grants made exactly the saved ones, its owner and comment set back; then
 * a check that every saved body's md5 is back, which raises (and so rolls the whole restore back) when one is not.
 * `k` names each step, so tests/release-rollback.mjs --selftest can take one out. Pure.
 */
export const RESTORE_STEPS = Object.freeze({ define: true, dropOnConflict: true, grants: true, owner: true, comment: true, check: true });
export function restoreSql(snapshot, k = {}) {
  const K = { ...RESTORE_STEPS, ...k };
  const fns = snapshot.functions || [];
  const out = ['set local check_function_bodies = false;'];
  for (const f of fns) {
    const sig = f.sig;
    const d = tagFor(f.def, 'hrdef');
    const b = tagFor(f.def + sig, 'hrblk');
    if (K.define) {
      out.push(`do ${b} begin
  begin
    execute ${d}${f.def}${d};
  exception when invalid_function_definition or wrong_object_type or duplicate_function then
    ${K.dropOnConflict ? `execute ${lit(`drop routine ${sig}`)};
    execute ${d}${f.def}${d};` : 'raise;'}
  end;
end ${b};`);
    }
    if (K.grants) {
      out.push(`do ${b} declare r record; begin
  for r in select distinct case when a.grantee = 0 then 'PUBLIC' else quote_ident(pg_get_userbyid(a.grantee)) end as who
           from pg_proc p, aclexplode(p.proacl) a where p.oid = ${lit(sig)}::regprocedure and a.grantee <> p.proowner loop
    execute 'revoke all on routine ' || ${lit(sig)} || ' from ' || r.who;
  end loop;
  execute 'revoke all on routine ' || ${lit(sig)} || ' from PUBLIC';
end ${b};`);
      /* acl is the effective list (a default ACL read through acldefault): every grant but the owner's own */
      const grants = (f.acl || []).filter((a) => a.grantee !== f.owner);
      for (const a of grants) out.push(`grant ${a.privilege === 'EXECUTE' ? 'execute' : a.privilege.toLowerCase()} on routine ${sig} to ${a.grantee === 'PUBLIC' ? 'public' : ident(a.grantee)};`);
    }
    if (K.owner && f.owner) {
      out.push(`do ${b} begin
  if (select pg_get_userbyid(proowner) from pg_proc where oid = ${lit(sig)}::regprocedure) is distinct from ${lit(f.owner)} then
    execute ${lit(`alter routine ${sig} owner to ${ident(f.owner)}`)};
  end if;
end ${b};`);
    }
    if (K.comment) out.push(`comment on routine ${sig} is ${f.comment == null ? 'null' : `${tagFor(f.comment, 'hrc')}${f.comment}${tagFor(f.comment, 'hrc')}`};`);
  }
  if (K.check && fns.length) {
    const want = fns.map((f) => `(${lit(f.sig)}, ${lit(f.md5)})`).join(', ');
    out.push(`do $hrcheck$ declare bad text; begin
  select string_agg(w.sig, ', ') into bad from (values ${want}) as w(sig, md5)
   where (select md5(p.prosrc) from pg_proc p where p.oid = to_regprocedure(w.sig)) is distinct from w.md5;
  if bad is not null then raise exception 'rollback: % did not come back as saved; nothing was restored', bad; end if;
end $hrcheck$;`);
  }
  return out.join('\n');
}

/** A snapshot record: what apply-migration writes to ~/.hearthrise/rollback/functions before an apply. Pure. */
export function snapshotRecord({ file, sha256, project, at, fns, rows, sql }) {
  return { file, sha256, project, at, touched: fns.map((f) => `${f.schema}.${f.name}`), functions: rows, notRolledBack: notRolledBack(sql) };
}

/**
 * Compare two reads of the same functions (everyFunctionQuery rows): { changed, gone, added } by signature, where changed means
 * the body, the grants or the owner differ. Pure.
 */
export function compareFunctions(before, after) {
  const a = new Map(before.map((f) => [f.sig, f]));
  const b = new Map(after.map((f) => [f.sig, f]));
  /* the effective grants: a default ACL and the same grants written out are the same access */
  const key = (f) => JSON.stringify([f.md5, f.owner, [...(f.acl || [])].map((x) => `${x.grantee}:${x.privilege}`).sort(), f.comment ?? null]);
  const changed = [...a.keys()].filter((s) => b.has(s) && key(a.get(s)) !== key(b.get(s)));
  const gone = [...a.keys()].filter((s) => !b.has(s));
  const added = [...b.keys()].filter((s) => !a.has(s));
  return { changed, gone, added };
}
