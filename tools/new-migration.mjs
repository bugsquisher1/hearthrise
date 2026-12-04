#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/new-migration.mjs — NAME A NEW MIGRATION AND GIVE IT ITS APPLY NOTE (CLAUDE.md rule 12).
//
//   node tools/new-migration.mjs <slug> [--generated] [--note "<STAGED, NOT APPLIED (...) ...>"]
//        supabase/migrations/NNNN-<slug>.sql (a header stub; with --generated no .sql is written, the
//        generator writes it: set its OUT_NAME to the printed name) and its sidecar,
//        supabase/migration-notes/NNNN-<slug>.sql.json, holding the STAGED note.
//   node tools/new-migration.mjs --next                  print the next free sequence
//   node tools/new-migration.mjs --renumber <NNNN-x.sql> [--no-repin]  move a sequence-named file to the
//        next free sequence (tests/migration-names.mjs NAME-4: two lanes cut from one base wrote one
//        function) and re-derive every md5 pin of a body the rename moved (below)
//   node tools/new-migration.mjs --adopt <YYYY-MM-DD-x.sql> [--note "..."]
//        a date-named file written before the sidecars (a lane in flight on 2026-11-19): renamed to
//        the next sequence with its sidecar
//   node tools/new-migration.mjs --selftest
//
// NNNN is one more than the highest sequence on this tree, so a lane names its file after every
// file on its base, and the name is the file's place in the replay: no shared file is edited.
// --renumber and --adopt rewrite the old name wherever the repo spells it (tests/, tools/, src/,
// supabase/, .github/), exactly, so a guard's upTo or patch keeps pointing at the file.
//
// THE PINS A RENAME MOVES (2026-11-29). A staged file pins the bodies it writes by md5: its §0 pre
// and post images, an earlier file's "a retry finds X's image" list, a §4 "landed on its post pin".
// A body that spells its file's name ("-- PARTY-RULE (<its own file>.sql): ...") has a new image
// once the name changes, so the plain rewrite left every pin of it stale and the staged tail's
// second apply refused them: 1089-party-rule -> 1093 broke 1025, 1059 and 1093 (schema-drift red on
// set/v0.2.144). MEASURED that day on the replayed chain end: 63 of the 125 sequence-named files are
// named inside a function body (233 functions), so refusing such a rename would refuse half of them.
// --renumber re-derives instead. Before anything moves it replays the chain as it stands and, at
// every file boundary from the name's first mention, records each body that spells the old name in
// the three forms the files pin (prosrc, pg_get_functiondef, that folded on whitespace; carriage
// returns removed), each md5 beside the md5 of the same text spelling the new name. After the
// rewrite every such literal is replaced. A chain that does not replay as it stands moves nothing;
// --no-repin moves the name alone (a NAME-4 sibling whose body is re-derived by hand anyway) and
// says so. tests/live-hash-drift.baseline.json is the Coordinator's and is never re-pinned here.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-14, step "Apply-order honesty — the deployment record vs the measurement"):
//  ...AND DOES THE DEPLOYMENT RECORD AGREE WITH THAT MEASUREMENT?
//  The step above measures what production runs. The apply notes (one sidecar
//  per migration, supabase/migration-notes/, since 2026-11-19; before that
//  tests/schema-apply-order.json) are what an OPERATOR reads to decide what
//  still has to be run — and on
//  2026-09-06 its `_order_notes` said "STAGED, NOT APPLIED" for FOURTEEN
//  migrations that were measurably live, including three whose own notes
//  predicted the post-apply hash the baseline had already measured as the
//  LIVE one. Both records existed; nothing compared them. An operator acting
//  on the file would have re-applied all fourteen believing they were new;
//  every one happened to be anchor-guarded and idempotent, so they would have
//  failed closed — the next one might not.
//
//  Credential-free by construction: it reads the sidecars and the baseline and
//  nothing else, no replay and no database, so it costs milliseconds and can
//  sit next to the guard whose measurements it consumes. A file is called
//  APPLIED only when it is the LAST file in the apply order touching a
//  tracked body that production carries — "last" because a later restatement
//  already contains an earlier file's change, so anything short of that
//  proves nothing and the guard stays silent rather than accusing.
//  --selftest plants both directions (a STAGED note on a live migration, an
//  APPLIED note on a body the baseline measured as absent), a structural
//  drift between the two files, and two NEGATIVE CONTROLS that must stay
//  silent.
//
//  MIGRATION NAMES (CLAUDE.md rule 12, 2026-11-19): every migration has its
//  sidecar, a new one is NNNN-<slug>.sql from tools/new-migration.mjs, and two
//  same-sequence siblings (two lanes cut from one base) never write one
//  function. The tools that make and flip those files prove themselves here.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync, mkdtempSync, rmSync, readdirSync, statSync, cpSync } from 'node:fs';
import { join, normalize, basename } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { isMain } from '../tests/_is-main.mjs';
import {
  ROOT, MIG_DIR, NOTES_DIR, CHAIN_FILE, SLUG, nextSeq, nextMigrationName, registerNew, readSidecar, writeSidecar,
  noteFileOf, isSeqName, isHistoryName, sidecarText, loadApplyOrder, seqOfName,
} from './lib/apply-order.mjs';

const harness = (msg) => { const e = new Error(msg); e.harness = true; return e; };
const today = () => new Date().toISOString().slice(0, 10);
const firstLine = (e) => String(e && e.message || e).split('\n')[0].slice(0, 240);
const TEMPLATE_NOTE = (file) => `STAGED, NOT APPLIED (<lane>, <role>, ${today()}). <What moves and why.> `
  + `ORDER: ${file.replace(/-.*/, '')} in its name (after every file on this lane's base). EDGE: <none, or which hr-accrue and when>.`;
/** The Coordinator's measurement of production (CLAUDE.md §2): a re-pin never writes it. */
const LIVE_HASH_BASELINE = 'tests/live-hash-drift.baseline.json';

const stub = (file) => [
  '-- ════════════════════════════════════════════════════════════════════════',
  `-- supabase/migrations/${file} — <one line: what this migration does>`,
  '--',
  `-- STATUS: supabase/migration-notes/${noteFileOf(file)} (STAGED until the Coordinator applies it).`,
  '-- ORDER: the sequence in this file\'s name (CLAUDE.md rule 12): it runs after every file on its base.',
  '-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.',
  '-- ════════════════════════════════════════════════════════════════════════',
  '',
].join('\n');

/** Every text file under the dirs that may spell a migration's name. */
function textFiles(root) {
  const out = [];
  const SKIP = new Set(['node_modules', '.git', '.pglite-cache', '.ci-local', '.scratch', 'assets', 'icons3']);
  const walk = (rel) => {
    const abs = join(root, rel);
    if (!existsSync(abs)) return;
    for (const n of readdirSync(abs)) {
      if (SKIP.has(n)) continue;
      const p = rel ? `${rel}/${n}` : n;
      const st = statSync(join(root, p));
      if (st.isDirectory()) walk(p);
      else if (/\.(mjs|js|ts|sql|json|yml|yaml|md|sh|toml)$/.test(n) && st.size < 8 << 20) out.push(p);
    }
  };
  for (const d of ['tests', 'tools', 'src', 'supabase', '.github']) walk(d);
  return out;
}

/** The files a rename rewrites (as they will be named after it), or a refusal; reads only. */
function planRename(root, from, to) {
  if (!existsSync(join(root, MIG_DIR, from))) throw harness(`${MIG_DIR}/${from} does not exist`);
  if (existsSync(join(root, MIG_DIR, to))) throw harness(`${MIG_DIR}/${to} already exists`);
  /* A tree that already spells the new name would merge two files' references. */
  const hits = [];
  for (const p of textFiles(root)) {
    if (p.startsWith(`${NOTES_DIR}/`) && p !== CHAIN_FILE) continue;
    const text = readFileSync(join(root, p), 'utf8');
    if (text.includes(to)) throw harness(`${p} already spells ${to}; nothing moved`);
    if (text.includes(from)) hits.push(p === `${MIG_DIR}/${from}` ? `${MIG_DIR}/${to}` : p);
  }
  return hits;
}

/** Rename a migration (and its sidecar) and rewrite every exact spelling of its old name. */
export function renameMigration(root, from, to, sc, hits = planRename(root, from, to)) {
  const migFrom = join(root, MIG_DIR, from);
  renameSync(migFrom, join(root, MIG_DIR, to));
  const oldNote = join(root, NOTES_DIR, noteFileOf(from));
  if (existsSync(oldNote)) rmSync(oldNote);
  writeSidecar(root, to, sc);
  for (const p of hits) {
    const abs = join(root, p);
    writeFileSync(abs, readFileSync(abs, 'utf8').split(from).join(to));
  }
  return hits;
}

// ── the pins a rename moves ─────────────────────────────────────────────────
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;
/** At one file boundary: every body that spells `from`, in each pinned form, old md5 -> renamed md5. */
export const probeSql = (from, to) => `create schema if not exists hr_repin;
create table if not exists hr_repin.images (old text primary key, new text not null, fn text not null);
with hit as materialized (
  select p.oid::regprocedure::text as fn, replace(p.prosrc, chr(13), '') as src, replace(pg_get_functiondef(p.oid), chr(13), '') as def
    from pg_proc p where p.prokind in ('f', 'p') and strpos(p.prosrc, ${lit(from)}) > 0)
insert into hr_repin.images (old, new, fn)
select f.old, f.new, h.fn from hit h cross join lateral (values
    (md5(h.src), md5(replace(h.src, ${lit(from)}, ${lit(to)}))),
    (md5(h.def), md5(replace(h.def, ${lit(from)}, ${lit(to)}))),
    (md5(regexp_replace(h.def, '[[:space:]]+', ' ', 'g')),
     md5(regexp_replace(replace(h.def, ${lit(from)}, ${lit(to)}), '[[:space:]]+', ' ', 'g')))) f(old, new)
on conflict (old) do nothing;`;

/**
 * The images of every body that spells `from`, read off ONE replay of the chain as it stands.
 * @param {[string, string][]} files  the chain in apply order, [name, text]
 * @param {(seedBefore: Map<string,string>) => Promise<any>} replay  applies the chain, running
 *        seedBefore's SQL before each named file, and resolves to the chain end's database
 * @returns {Promise<Map<string,{new:string, fn:string}>>}
 */
export async function imagesNaming(from, to, files, replay) {
  const first = files.findIndex(([, text]) => text.includes(from));
  if (first < 0) return new Map();
  const probe = probeSql(from, to);
  /* Before file i+1 is the boundary after file i; no image spells the name before its first mention. */
  const db = await replay(new Map(files.slice(first + 1).map(([n]) => [n, probe])));
  await db.exec(probe);
  const rows = (await db.query('select old, new, fn from hr_repin.images order by fn, old')).rows;
  return new Map(rows.map((r) => [r.old, { new: r.new, fn: r.fn }]));
}

/** This checkout's chain, replayed by tests/schema-replay.mjs (fixture, GUCs, the snapshot cache). */
async function replayedImages(root, from, to) {
  if (normalize(root) !== normalize(ROOT)) throw harness(`the replay reads this checkout (${ROOT}), not ${root}`);
  const { bootReplay, chainFiles, closeReplays } = await import('../tests/schema-replay.mjs');
  const files = (await chainFiles()).map(([n, p]) => [n, readFileSync(p, 'utf8')]);
  try {
    return await imagesNaming(from, to, files, async (seedBefore) => (await bootReplay({ seedBefore, raw: true })).db);
  } finally { await closeReplays(); }
}

/** Replace every md5 literal of a moved image with its renamed image, in every text file the rename reads. */
export function repinImages(root, images) {
  const out = [];
  if (!images.size) return out;
  const keys = [...images.keys()];
  for (const p of textFiles(root)) {
    const abs = join(root, p);
    const text = readFileSync(abs, 'utf8');
    if (!keys.some((k) => text.includes(k))) continue;
    const found = [];
    const next = text.replace(/\b[0-9a-f]{32}\b/g, (h) => {
      const m = images.get(h);
      if (!m) return h;
      found.push({ file: p, old: h, new: m.new, fn: m.fn, left: p === LIVE_HASH_BASELINE });
      return m.new;
    });
    if (!found.length) continue;
    if (p !== LIVE_HASH_BASELINE) writeFileSync(abs, next);
    out.push(...found);
  }
  return out;
}

/** Lines of the rewritten files that still say the old sequence without the file name ("at 1089's image"). */
function bareMentions(root, touched, from) {
  const re = new RegExp(`(^|[^0-9A-Za-z_])${seqOfName(from)}(?![0-9A-Za-z_]|-[a-z])`);
  const out = [];
  for (const p of touched) {
    readFileSync(join(root, p), 'utf8').split('\n').forEach((line, i) => { if (re.test(line)) out.push(`${p}:${i + 1}`); });
  }
  return out;
}

/**
 * Move a sequence-named file to the next free sequence; by default also re-pin every body image the
 * rename moved (header). `images` reads the chain as it stands; the selftest plants its own.
 */
export async function renumber(root, file, { repin = true, images = replayedImages } = {}) {
  if (!isSeqName(file)) throw harness(`${file} is not sequence-named; --renumber moves a NNNN-<slug>.sql`);
  const sc = readSidecar(root, file) || {};
  const to = file.replace(/^\d+/, String(nextSeq(root)));
  const hits = planRename(root, file, to);   // refuse before the replay, not after it
  let map = null;
  if (repin) {
    try { map = await images(root, file, to); }
    catch (e) {
      /* the replay's own first line is its banner; the file that stopped it is in its failures */
      const why = e.failures && e.failures.length ? `${e.failures.at(-1).file}: ${e.failures.at(-1).error}` : firstLine(e);
      throw harness(`nothing moved: re-deriving the pins a rename moves needs the chain to replay as it stands, and it stops:\n  ${why}\n`
        + `  Fix the replay (node tests/schema-drift.mjs), or, when ${file} must move BECAUSE it stops there (a NAME-4 sibling\n`
        + '  wrote its function), pass --no-repin: the name moves alone and every md5 pin of a body that spelled it is yours to re-derive.');
    }
  }
  const touched = renameMigration(root, file, to, sc, hits);
  const repinned = map ? repinImages(root, map) : [];
  return { to, touched, repinned, repin: Boolean(map), stale: bareMentions(root, touched, file) };
}

export function adopt(root, file, note) {
  if (!isHistoryName(file)) throw harness(`${file} is not date-named; --adopt is for a pre-sidecar YYYY-MM-DD-*.sql`);
  if (readSidecar(root, file)) throw harness(`${file} already has a sidecar: it is history, not a straggler`);
  const slug = file.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/(\.generated)?\.sql$/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  const name = nextMigrationName(root, /^[a-z]/.test(slug) ? slug : `m-${slug}`, { generated: /\.generated\.sql$/.test(file) });
  return { to: name, touched: renameMigration(root, file, name, { note: note || TEMPLATE_NOTE(name) }) };
}

export function create(root, slug, { generated = false, note } = {}) {
  if (!SLUG.test(slug)) throw harness(`slug "${slug}": lower-case words ([a-z0-9_]) joined by single hyphens, starting with a letter`);
  const file = nextMigrationName(root, slug, { generated });
  mkdirSync(join(root, NOTES_DIR), { recursive: true });
  if (!generated) writeFileSync(join(root, MIG_DIR, file), stub(file));
  registerNew(root, file, note || TEMPLATE_NOTE(file));
  return file;
}

// ── --selftest: planted trees, and today's case on a planted chain in PGlite ──
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const plantedFiles = (root) => loadApplyOrder(root).order.map((f) => [f, readFileSync(join(root, MIG_DIR, f), 'utf8')]);
async function freshDb() { const { PGlite } = await import('@electric-sql/pglite'); return PGlite.create(); }
/** Each file atomically, its seed first, as tests/schema-replay.mjs applies the real chain. */
async function applyFiles(db, files, seedBefore = new Map()) {
  for (const [f, sql] of files) {
    if (seedBefore.has(f)) await db.exec(seedBefore.get(f));
    try { await db.exec(`begin;\n${sql}\ncommit;`); }
    catch (e) { await db.exec('rollback').catch(() => {}); throw new Error(`${f} failed to apply: ${firstLine(e)}`); }
  }
}
async function plantedImages(root, from, to) {
  const files = plantedFiles(root);
  const db = await freshDb();
  try { return await imagesNaming(from, to, files, async (seedBefore) => { await applyFiles(db, files, seedBefore); return db; }); }
  finally { await db.close(); }
}
const fnDigest = async (db) => (await db.query(`select coalesce(md5(string_agg(p.oid::regprocedure::text || '=' || md5(p.prosrc), ','
  order by p.oid::regprocedure::text)), '') as h from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)).rows[0].h;
/** tests/schema-drift.mjs's second apply in small: the chain once, then its staged (sequence-named) files again. */
async function applyTwice(root) {
  const files = plantedFiles(root);
  const db = await freshDb();
  try {
    await applyFiles(db, files);
    const before = await fnDigest(db);
    const raised = [];
    for (const [f, sql] of files.filter(([n]) => isSeqName(n))) {
      try { await db.exec(`begin;\n${sql}\ncommit;`); }
      catch (e) { await db.exec('rollback').catch(() => {}); raised.push(`${f}: ${firstLine(e)}`); }
    }
    return { raised, same: before === await fnDigest(db) };
  } finally { await db.close(); }
}

/* TODAY'S CASE, planted (2026-11-29): 1000 plays 1025 (an earlier file whose retry accepts the later file's image of
   the view), 1001-party-rule plays 1093 (restates a history helper and splices the view, both bodies spelling its
   own name, with pre and post pins), and 1001-shop-seed-gate is the sibling it is renumbered past. */
const H_RULE_SRC = ' select false ';
const A_VIEW_SRC = '\nbegin\n  -- VIEW (1000-heroes-apart.sql)\n  return p;\nend\n';
const B_RULE_SRC = "\nbegin\n  -- RULE (1001-party-rule.sql): the leader's line.\n  return true;\nend\n";
const B_SPLICE = "  -- RULE (1001-party-rule.sql): each seat's own end.\n  return p + 1;";
const B_VIEW_SRC = A_VIEW_SRC.replace('  return p;', B_SPLICE);
function plantPinChain(d) {
  for (const sub of [MIG_DIR, NOTES_DIR, 'tests']) mkdirSync(join(d, sub), { recursive: true });
  writeFileSync(join(d, CHAIN_FILE), JSON.stringify({ history: { last_seq: 1 } }));
  writeFileSync(join(d, MIG_DIR, '2026-08-08-a.sql'), `create function public.hr_rule() returns boolean language sql as $fn$${H_RULE_SRC}$fn$;\n`);
  writeFileSync(join(d, NOTES_DIR, noteFileOf('2026-08-08-a.sql')), sidecarText({ seq: 1, note: 'APPLIED 2026-08-08' }));
  const files = {
    '1000-heroes-apart.sql': `do $mig$
declare v_md5 text;
begin
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_view(integer)');
  -- A RETRY AFTER 1001-party-rule.sql (staged after this file) finds the view at 1001's image.
  if v_md5 is not null and v_md5 is distinct from '${md5(A_VIEW_SRC)}' and v_md5 is distinct from '${md5(B_VIEW_SRC)}' then
    raise exception 'PIN: public.hr_view(integer) moved: md5 %', v_md5; end if;
end $mig$;
create or replace function public.hr_view(p int) returns int language plpgsql as $fn$${A_VIEW_SRC}$fn$;
`,
    '1001-shop-seed-gate.sql': 'create or replace function public.hr_shop() returns int language sql as $fn$ select 1 $fn$;\n',
    '1001-party-rule.sql': `do $mig$
declare v_r record; v_md5 text;
begin
  for v_r in select * from (values
    ('public.hr_rule()', '${md5(H_RULE_SRC)}', '${md5(B_RULE_SRC)}'),
    ('public.hr_view(integer)', '${md5(A_VIEW_SRC)}', '${md5(B_VIEW_SRC)}')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither % nor its own %: md5 %', v_r.fn, v_r.pre, v_r.post, v_md5; end if;
  end loop;
end $mig$;
create or replace function public.hr_rule() returns boolean language plpgsql as $fn$${B_RULE_SRC}$fn$;
do $mig$
declare v_def text;
begin
  v_def := replace(pg_get_functiondef('public.hr_view(integer)'::regprocedure), chr(13), '');
  if position($b$-- RULE (1001-party-rule.sql)$b$ in v_def) = 0 then
    execute replace(v_def, $a$  return p;$a$, $b$${B_SPLICE}$b$);
  end if;
end $mig$;
`,
  };
  for (const [f, sql] of Object.entries(files)) { writeFileSync(join(d, MIG_DIR, f), sql); registerNew(d, f, 'STAGED, NOT APPLIED (selftest)'); }
}

async function selftest() {
  let bad = 0;
  const ok = (c, m, x = '') => { console.log(`  ${c ? 'ok ' : 'x  '} ${m}${c ? '' : `\n     ${x}`}`); if (!c) bad += 1; };
  const tmp = (tag) => mkdtempSync(join(tmpdir(), `hr-new-migration-${tag}-`));
  const dirs = [];
  try {
    const d = tmp('names'); dirs.push(d);
    mkdirSync(join(d, MIG_DIR), { recursive: true });
    mkdirSync(join(d, NOTES_DIR), { recursive: true });
    mkdirSync(join(d, 'tests'), { recursive: true });
    writeFileSync(join(d, CHAIN_FILE), JSON.stringify({ history: { last_seq: 1 } }));
    writeFileSync(join(d, MIG_DIR, '2026-08-08-a.sql'), 'select 1;\n');
    writeFileSync(join(d, NOTES_DIR, noteFileOf('2026-08-08-a.sql')), sidecarText({ seq: 1, note: 'APPLIED 2026-08-08' }));
    ok(nextSeq(d) === 1000, 'an empty new range starts at 1000', String(nextSeq(d)));
    const a = create(d, 'first-thing');
    const b = create(d, 'second-thing', { generated: true });
    ok(a === '1000-first-thing.sql' && b === '1001-second-thing.generated.sql', 'consecutive names, the generated one without a .sql', `${a} ${b}`);
    writeFileSync(join(d, MIG_DIR, b), '-- Generated by tools/gen-x.mjs\n');
    const m = loadApplyOrder(d);
    ok(m.order.join(',') === '2026-08-08-a.sql,1000-first-thing.sql,1001-second-thing.generated.sql', 'history first, then the sequences', m.order.join(','));
    ok(/^STAGED, NOT APPLIED/.test(m._order_notes[a]), 'the new sidecar carries a STAGED note');
    writeFileSync(join(d, 'tests', 'probe.mjs'), `bootReplay({ upTo: '${a}' });\n`);
    const r = await renumber(d, a, { images: plantedImages });
    ok(r.to === '1002-first-thing.sql' && readFileSync(join(d, 'tests', 'probe.mjs'), 'utf8').includes(r.to)
      && !existsSync(join(d, MIG_DIR, a)) && existsSync(join(d, NOTES_DIR, noteFileOf(r.to))) && !existsSync(join(d, NOTES_DIR, noteFileOf(a)))
      && r.repin && r.repinned.length === 0,
    '--renumber moves the file, its sidecar and every spelling of its name (no body spells it: nothing to re-pin)', JSON.stringify(r));
    writeFileSync(join(d, MIG_DIR, '2027-06-06-straggler.sql'), 'select 2;\n');
    const s = adopt(d, '2027-06-06-straggler.sql', 'STAGED, NOT APPLIED (lane/y)');
    const m2 = loadApplyOrder(d);
    ok(s.to === '1003-straggler.sql' && m2.order.at(-1) === s.to && m2._order_notes[s.to] === 'STAGED, NOT APPLIED (lane/y)', '--adopt names a straggler at the next sequence', JSON.stringify(s));
    let refused = null;
    try { create(d, '2027-bad'); } catch (e) { refused = e.message; }
    ok(refused && /slug/.test(refused), 'a date-looking slug is refused', refused || 'accepted');
    writeFileSync(join(d, 'tests', 'ahead.mjs'), `// '1004-first-thing.sql' is spelled before it exists\n`);
    refused = null;
    try { await renumber(d, r.to, { repin: false }); } catch (e) { refused = e.message; }
    ok(refused && /already spells/.test(refused) && existsSync(join(d, MIG_DIR, r.to)), 'a rename onto a name the tree already spells moves nothing', refused || 'moved');

    // ── today's case: 1089-party-rule -> 1093 (2026-11-29) ──
    const base = tmp('pins'); dirs.push(base);
    plantPinChain(base);
    writeFileSync(join(base, LIVE_HASH_BASELINE), JSON.stringify({ planted: md5(B_VIEW_SRC) }));
    const control = await applyTwice(base);
    ok(!control.raised.length && control.same, 'control: the planted chain applies twice byte-identically before any rename', JSON.stringify(control));
    const copy = (tag) => { const t = tmp(tag); dirs.push(t); cpSync(base, t, { recursive: true }); return t; };
    const FROM = '1001-party-rule.sql';
    const TO = '1002-party-rule.sql';
    const renamedRule = md5(B_RULE_SRC.split(FROM).join(TO));
    const renamedView = md5(B_VIEW_SRC.split(FROM).join(TO));

    const old = copy('bug');
    const rb = await renumber(old, FROM, { repin: false });
    const bug = await applyTwice(old);
    ok(rb.to === TO && bug.raised.some((x) => x.startsWith('1000-heroes-apart.sql: PIN'))
      && bug.raised.some((x) => x.startsWith(`${TO}: PIN`)),
    'the bug, reproduced: a rename alone breaks the second apply, in the earlier file\'s retry pin and the file\'s own post pin', JSON.stringify(bug));

    const fixed = copy('fix');
    const rf = await renumber(fixed, FROM, { images: plantedImages });
    const fix = await applyTwice(fixed);
    ok(!fix.raised.length && fix.same, '--renumber re-pins: the renamed chain applies twice byte-identically', JSON.stringify(fix));
    const moved = rf.repinned.filter((x) => !x.left).map((x) => `${x.file} ${x.old}>${x.new}`).sort();
    const want = [
      `${MIG_DIR}/1000-heroes-apart.sql ${md5(B_VIEW_SRC)}>${renamedView}`,
      `${MIG_DIR}/${TO} ${md5(B_RULE_SRC)}>${renamedRule}`,
      `${MIG_DIR}/${TO} ${md5(B_VIEW_SRC)}>${renamedView}`,
    ].sort();
    ok(JSON.stringify(moved) === JSON.stringify(want),
      'exactly the moved images are re-pinned (each = md5 of its text spelling the new name); the pre pins stand', JSON.stringify(moved));
    ok(rf.repinned.some((x) => x.left && x.file === LIVE_HASH_BASELINE)
      && readFileSync(join(fixed, LIVE_HASH_BASELINE), 'utf8').includes(md5(B_VIEW_SRC)), 'the live-hash baseline is the Coordinator\'s: named, never written');
    ok(rf.stale.some((x) => x.startsWith(`${MIG_DIR}/1000-heroes-apart.sql:`)), 'prose that says the old sequence bare ("1001\'s image") is named', JSON.stringify(rf.stale));

    /* A re-pin of the renamed file alone (the earlier file's retry pin left behind) is still red: each half bites. */
    const half = copy('half');
    await renumber(half, FROM, { images: plantedImages });
    const heroes = join(half, MIG_DIR, '1000-heroes-apart.sql');
    writeFileSync(heroes, readFileSync(heroes, 'utf8').split(renamedView).join(md5(B_VIEW_SRC)));
    const halfRun = await applyTwice(half);
    ok(halfRun.raised.length === 1 && halfRun.raised[0].startsWith('1000-heroes-apart.sql: PIN'), 'mutant: only the renamed file re-pinned, the earlier file\'s retry pin refuses', JSON.stringify(halfRun));

    const broken = copy('stops');
    const rule = join(broken, MIG_DIR, FROM);
    writeFileSync(rule, readFileSync(rule, 'utf8').replace(md5(H_RULE_SRC), '0'.repeat(32)));
    refused = null;
    try { await renumber(broken, FROM, { images: plantedImages }); } catch (e) { refused = e.message; }
    ok(refused && /nothing moved/.test(refused) && /--no-repin/.test(refused) && existsSync(rule) && !existsSync(join(broken, MIG_DIR, TO)),
      'a chain that does not replay as it stands moves nothing and names --no-repin', refused || 'moved');
  } finally { for (const x of dirs) rmSync(x, { recursive: true, force: true }); }
  if (bad) { console.error(`\n${bad} case(s) failed.`); process.exit(1); }
  console.log('\nnew-migration --selftest: names, sidecars, renumber (with its re-pin) and adopt behave');
}

async function main(argv) {
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  if (argv.includes('--selftest')) return selftest();
  if (argv.includes('--next')) { console.log(nextSeq(ROOT)); return; }
  if (argv.includes('--renumber')) {
    const file = basename(String(opt('--renumber') || ''));
    const r = await renumber(ROOT, file, { repin: !argv.includes('--no-repin') });
    console.log(`renumbered to ${r.to}; rewrote its name in ${r.touched.length} file(s)${r.touched.length ? `: ${r.touched.join(', ')}` : ''}`);
    const fns = [...new Set(r.repinned.map((x) => x.fn))];
    if (r.repin) console.log(`re-pinned ${r.repinned.filter((x) => !x.left).length} md5 literal(s) of ${fns.length} body image(s) the rename moved`);
    for (const x of r.repinned) console.log(`  ${x.fn}  ${x.old} -> ${x.new}  ${x.file}${x.left ? '  (Coordinator-only: left as is)' : ''}`);
    if (!r.repin) console.log(`NOT RE-PINNED (--no-repin): a body that spelled ${file} has a new md5; re-derive every pin the second apply names.`);
    if (r.stale.length) console.log(`still say ${seqOfName(file)} without the file name (prose, by hand if it means this file): ${r.stale.join(', ')}`);
    console.log('next: node tests/schema-drift.mjs (its second apply proves the pins)');
    return;
  }
  if (argv.includes('--adopt')) {
    const { to, touched } = adopt(ROOT, opt('--adopt'), opt('--note'));
    console.log(`adopted as ${to}; rewrote its name in ${touched.length} file(s)${touched.length ? `: ${touched.join(', ')}` : ''}`);
    if (touched.some((p) => p.startsWith(`${MIG_DIR}/`))) console.log('a body that spelled the old name has a new md5: node tests/schema-drift.mjs names every pin to re-derive');
    return;
  }
  const slug = argv.find((a) => !a.startsWith('--') && a !== opt('--note'));
  if (!slug) throw harness('usage: node tools/new-migration.mjs <slug> [--generated] [--note "..."] | --next | --renumber <file> [--no-repin] | --adopt <file>');
  const file = create(ROOT, slug, { generated: argv.includes('--generated'), note: opt('--note') });
  console.log(`${file}  (sidecar: ${NOTES_DIR}/${noteFileOf(file)}${argv.includes('--generated') ? '; set the generator\'s OUT_NAME to this name' : ''})`);
  console.log(`sequence ${seqOfName(file)}: it runs after every migration on this tree. Complete its note before the lane is done.`);
}

if (isMain(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.harness ? `new-migration: ${e.message}` : e); process.exit(2); });
}
