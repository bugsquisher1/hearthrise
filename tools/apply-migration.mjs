// ============================================================================
// tools/apply-migration.mjs — apply a staged migration to production from FILE
// BYTES, then verify what landed against the repo's own replay truth.
//
// Why this exists: the apply path was ad-hoc (node -e body build + curl), and
// an ad-hoc path is exactly what a permission classifier cannot recognise as
// routine. This script IS the routine: one named tool, one narrow allow rule.
//
//   node tools/apply-migration.mjs <migration-filename> [--verify-only]
//   node tools/apply-migration.mjs --restore <snapshot.json> [--go]
//
// What it does:
//   0. REFUSES a file a newer live one has ended (its note's "ends", tools/lib/ended-files.mjs).
//   1. Reads supabase/migrations/<file> — the exact committed bytes, nothing
//      hand-typed and nothing passing through a model's output.
//   2. SAVES WHAT IT REPLACES (lane/release-safety, 2026-12-17, audit finding
//      7): every function and procedure the file creates, replaces, alters or
//      drops, each overload with its definition, grants, owner and comment,
//      read from production into ~/.hearthrise/rollback/functions/<stamp>-<file>.json
//      (tools/lib/rollback.mjs). A snapshot that cannot be read or written
//      stops the apply: no apply without its way back. The line
//      "rollback snapshot: <path>" is what tools/ship-release.local.mjs reads.
//   3. POSTs it to api.supabase.com's database/query endpoint with the token
//      from ~/.supabase-token (never printed, never argv).
//   4. VERIFIES: re-reads md5(prosrc) of every function the file
//      creates-or-replaces from production and prints them, so the caller can
//      compare against the PGlite replay's values. A migration whose
//      self-checks raised will have been rolled back whole — this script
//      treats any HTTP error body as a hard failure and says so.
//
// --restore puts a snapshot's bodies back (one request, one transaction, a
// self-check that raises unless every saved md5 is back), dry-run unless --go:
// tools/rollback.local.mjs functions runs it, newest snapshot first. It cannot
// put back tables, columns, rows, triggers, policies or cron jobs; the dry run
// names what the snapshot's file did of those (docs/design/restore-runbook.md, R).
// tests/release-rollback.mjs rehearses the same snapshot and restore on the replay.
//
// The token file is read directly; the token never appears in output.
// ============================================================================
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { touchedFunctions, snapshotQuery, snapshotRecord, restoreSql, compareFunctions } from './lib/rollback.mjs';
import { NOTES_DIR, readTree } from './lib/apply-order.mjs';
import { endersOf, endedWhy, writtenBodies } from './lib/ended-files.mjs';

const PROJECT = 'nezapsylztqbbwuwembx';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SNAP_DIR = join(homedir(), '.hearthrise', 'rollback', 'functions');
const URL_Q = `https://api.supabase.com/v1/projects/${PROJECT}/database/query`;
const argv = process.argv.slice(2);
const restoreAt = argv.indexOf('--restore');
const file = restoreAt >= 0 ? null : argv[0];
const verifyOnly = argv.includes('--verify-only');
if (restoreAt < 0 && (!file || !/^[\w.-]+\.sql$/.test(file))) {
  console.error('usage: node tools/apply-migration.mjs <migration-filename>.sql [--verify-only]\n'
    + '       node tools/apply-migration.mjs --restore <snapshot.json> [--go]');
  process.exit(2);
}

const token = readFileSync(join(homedir(), '.supabase-token'), 'utf8').trim();

async function q(query, readOnly = false) {
  const r = await fetch(URL_Q, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(readOnly ? { query: `begin read only; ${query};`, read_only: true } : { query }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${text.slice(0, 800)}`);
  return text;
}
/* The Management API answers a select as a JSON array of rows; the snapshot query returns one row, one json column (read in a
   READ ONLY transaction, as tools/hunt-health.local.mjs reads; measured on production 2026-12-17: [{ snap: [...] }]). */
const snapRows = async (sql) => { const out = JSON.parse(await q(sql, true)); const v = out?.[0]?.snap; return typeof v === 'string' ? JSON.parse(v) : v || []; };

/* A LOCK WAIT IS BOUNDED (lane/c-reliability-basics, 2026-10-30). The file runs as ONE implicit
   transaction, so `set local` holds for every statement in it and ends with it. Without a bound, a
   statement that wants ACCESS EXCLUSIVE on a hot table (player_state, hunt_sessions) queues behind the
   settles in flight, and every settle after it queues behind the migration: the world stalls for as
   long as the wait lasts. 2026-10-29 08:37 UTC an apply deadlocked with the world tick on player_state /
   hunt_sessions (cron.job_run_details, hr-tick-run). Settle transactions hold their locks well under a
   second (live: hr_hunt_apply_instance 0.36-0.46 s), so 5 s only refuses a wait that was going to stall
   players; the file is then rolled back whole (lock_not_available) and re-applied a minute later. */
const LOCK_BOUND = "set local lock_timeout = '5s';\n";

/* A NEWER FILE REWROTE WHAT THIS ONE WRITES (tools/lib/ended-files.mjs): once that one is live, this one would undo it without a word. */
async function refuseEnded() {
  const { sidecars } = readTree(ROOT);
  const enders = endersOf(file, sidecars).map((by) => ({ by, note: sidecars.get(by), sql: readFileSync(join(ROOT, 'supabase', 'migrations', by), 'utf8') }));
  if (!enders.length) return;
  const names = [...new Set(enders.flatMap((e) => [...writtenBodies(e.sql).keys()]))];
  const rows = JSON.parse(await q(`select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (${names.map((n) => `'${n}'`).join(',')})`, true));
  const why = endedWhy(file, enders, new Map(rows.map((r) => [r.proname, r.prosrc])));
  if (why) throw new Error(why + `. Nothing was sent. (${NOTES_DIR}, "ends")`);
}

async function apply() {
  const sql = readFileSync(join(ROOT, 'supabase', 'migrations', file), 'utf8');
  // Which functions does this file create-or-replace? Parsed from the file's own
  // bytes, so the verification list cannot drift from the payload.
  const uniq = [...new Set([...sql.matchAll(/create\s+or\s+replace\s+function\s+(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1]))];
  console.log(`${file}: ${sql.length} bytes, replaces ${uniq.length} function(s): ${uniq.join(', ') || '(none)'}`);
  if (!verifyOnly) {
    await refuseEnded();
    const fns = touchedFunctions(sql);
    const rows = await snapRows(snapshotQuery(fns));
    const at = new Date().toISOString();
    const record = snapshotRecord({ file, sha256: createHash('sha256').update(sql).digest('hex'), project: PROJECT, at, fns, rows, sql });
    mkdirSync(SNAP_DIR, { recursive: true });
    const path = join(SNAP_DIR, `${at.replace(/[:.]/g, '-')}-${file}.json`);
    writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`);
    console.log(`rollback snapshot: ${path} (${rows.length} bod(ies) of ${fns.length} name(s) saved; ${fns.length && !rows.length ? 'all new' : 'restore with tools/rollback.local.mjs functions'})`);
    const res = await q(LOCK_BOUND + sql);
    console.log('apply result:', res.slice(0, 300) || '[] (clean)');
  }
  if (uniq.length) {
    const list = uniq.map((f) => `'${f}'`).join(',');
    const md5s = await q(
      `select p.proname, md5(p.prosrc) as body_md5, length(p.prosrc) as len
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname in (${list}) order by p.proname`,
    );
    console.log('landed bodies:', md5s);
  }
}

async function restore() {
  const path = argv[restoreAt + 1];
  if (!path) throw new Error('--restore wants the snapshot file');
  const snap = JSON.parse(readFileSync(path, 'utf8'));
  if (snap.project !== PROJECT) throw new Error(`the snapshot is of project ${snap.project}, not ${PROJECT}`);
  const fns = snap.functions || [];
  const now = await snapRows(snapshotQuery(snap.touched.map((t) => { const [schema, name] = t.split('.'); return { schema, name }; })));
  const cmp = compareFunctions(fns, now);
  console.log(`${basename(path)}: saved before ${snap.file} at ${snap.at}`);
  console.log(`  bodies to put back: ${fns.length} (${cmp.changed.length} changed since, ${cmp.gone.length} dropped since, ${fns.length - cmp.changed.length - cmp.gone.length} as saved already)`);
  /* a new overload of a name that comes back: a call that fits both is "not unique" after the restore, so it is said apart */
  const saved = new Set(fns.map((f) => `${f.schema}.${f.name}`));
  const overloads = cmp.added.filter((s) => saved.has(s.slice(0, s.indexOf('('))));
  const fresh = cmp.added.filter((s) => !overloads.includes(s));
  if (fresh.length) console.log(`  left in place (new in ${snap.file}; drop by hand only if nothing uses it): ${fresh.join(', ')}`);
  if (overloads.length) console.log(`  NEW OVERLOAD left beside a restored body (a call that fits both fails as "not unique": drop it by hand after the restore): ${overloads.join(', ')}`);
  for (const k of snap.notRolledBack || []) console.log(`  NOT rolled back (${k.kind}): ${k.objects.slice(0, 8).join(', ')}${k.objects.length > 8 ? ` +${k.objects.length - 8}` : ''}`);
  if (!argv.includes('--go')) { console.log('Dry run. Add --go to restore these bodies (one transaction; it refuses whole unless every saved md5 comes back).'); return; }
  if (!fns.length) { console.log('Nothing saved to put back.'); return; }
  const res = await q(LOCK_BOUND + restoreSql(snap));
  console.log('restore result:', res.slice(0, 300) || '[] (clean)');
  const after = compareFunctions(fns, await snapRows(snapshotQuery(snap.touched.map((t) => { const [schema, name] = t.split('.'); return { schema, name }; }))));
  if (after.changed.length || after.gone.length) throw new Error(`restored, but not as saved: ${[...after.changed, ...after.gone].join(', ')}`);
  console.log(`RESTORED and verified: ${fns.length} bod(ies) read back as saved (body, grants, owner, comment)`);
}

(restoreAt >= 0 ? restore() : apply()).catch((e) => { console.error('FAILED:', e.message); process.exit(1); });
