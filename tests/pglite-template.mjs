// ════════════════════════════════════════════════════════════════════════
// tests/pglite-template.mjs — APPLY THE CHAIN ONCE, RESTORE IT A HUNDRED TIMES
//
// ── THE MEASUREMENT THAT MADE THIS NECESSARY (2026-09-07) ───────────────────
// A full replay of supabase/schema.sql + the whole ordered migration chain onto
// PGlite costs 20.6 s cold and ~9 s warm on the dev machine. About twenty-five
// CI steps are `--selftest` mutation harnesses, and every one of them replays
// that chain ONCE PER MUTATION — 9 to 45 mutations each. The chain is therefore
// rebuilt several HUNDRED times per CI run, and the b514 run hit
// `timeout-minutes: 50` and was CANCELLED: a red build with no failing
// assertion in it, which is the single most misleading way for a gate to fail.
//
// Almost all of that work is identical. A mutation patches ONE file, and every
// file BEFORE it in the apply order produces byte-identical state every time.
// So: apply the unpatched PREFIX once, snapshot the data directory
// (PGlite.dumpDataDir — a physical copy of the cluster, not a logical dump),
// and restore that snapshot for each mutation before applying the short patched
// TAIL. Measured: restoring a snapshot is ~1 s against ~9 s of replay.
//
// ── WHY A CACHE HERE IS DANGEROUS, AND WHAT MAKES IT SAFE ───────────────────
// A stale cache in a mutation harness is the worst defect this repo can ship:
// the guard would assert against a database that is not the one the repo
// builds, and every ✓ would be a lie — the "always-null probe" family, with a
// speedup as its motive. Three properties hold it closed, and none of them is
// optional:
//
//   1. CONTENT-ADDRESSED KEY. The key is a sha256 over the EXACT TEXT of every
//      SQL file in the prefix, in order, plus the fixture, the scaffold, the
//      session GUCs and a format version. Edit one character of one migration
//      and the key changes, so the old snapshot is unreachable rather than
//      merely out of date. There is no timestamp heuristic and no "invalidate
//      on demand" button to forget to press.
//   2. FINGERPRINT ON EVERY RESTORE. The snapshot is stored next to a
//      fingerprint of the database it was taken from — the full public
//      catalogue (relations, functions, policies, indexes, triggers,
//      constraints, columns, RLS state, table ACLs) plus a row count for every
//      base table. Every restore recomputes it and refuses to hand back a
//      database that does not match. A truncated file, a half-written
//      tarball or a corrupted gzip fails LOUDLY instead of quietly handing a
//      guard a database missing a catalogue seed.
//   3. THE FINGERPRINT IS A FRESH REPLAY'S. It is recorded at the moment the
//      prefix finishes applying, from the replay itself — so "equals the
//      snapshot's fingerprint" and "equals a fresh replay's fingerprint" are
//      the same statement. `node tests/pglite-template.mjs --verify` proves
//      that end to end on the real chain: it builds, restores, replays a THIRD
//      time with the cache disabled, requires all three fingerprints equal, and
//      then plants two corruptions (a flipped fingerprint, a truncated
//      snapshot) and requires each to be REFUSED. A cache whose rejection path
//      has never fired is not a cache, it is a hope.
//
// `HR_PGLITE_CACHE=0` disables the whole mechanism and restores the previous
// behaviour exactly (fresh replay, every time). Any guard that is ever
// suspected of caching trouble can be re-run that way in one word, and the
// answer is authoritative because the code path is the old one.
//
// NOTHING HERE CHANGES WHAT ANY GUARD ASSERTS. This file applies the same SQL,
// in the same order, to the same PostgreSQL; it only declines to apply the
// unchanged part of it a second time.
// ════════════════════════════════════════════════════════════════════════

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, readdir, stat, rm, rename, utimes } from 'node:fs/promises';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, normalize, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
/* Every replay's database serves now() to the microsecond, as production's does (tests/_pglite-clock.mjs). */
import { clockTag, clockReading, clockProblems } from './_pglite-clock.mjs';

export const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));

/* ── ONE CACHE FOR EVERY CHECKOUT (lane/c-ops-gates, 2026-11-19) ──────────────
   Every lane works in a linked worktree (.claude/worktrees/agent-<id>), and each
   one used to hold its own tests/.pglite-cache, so every new lane paid a cold
   replay of the whole chain on its first guard (measured: 84 s for
   schema-drift). The cache is CONTENT-ADDRESSED (property 1) and every restore
   is fingerprinted (property 2), so a snapshot is the same answer in every
   checkout of the same text: a linked worktree uses the MAIN checkout's
   directory (tests/run-ci-local.mjs already junctions its family checkouts to
   one cache on the same reasoning). HR_PGLITE_CACHE_DIR overrides it, which is
   how --verify's poisoning arm keeps its planted snapshots out of the shared
   one. Read at call time, not import time, so a child process and a test can
   point it elsewhere. */
export function cacheDir() {
  if (process.env.HR_PGLITE_CACHE_DIR) return normalize(process.env.HR_PGLITE_CACHE_DIR);
  try {
    // A linked worktree's .git is a FILE: "gitdir: <main>/.git/worktrees/<name>".
    const m = /^gitdir:\s*(.+?)\s*$/m.exec(readFileSync(join(ROOT, '.git'), 'utf8'));
    if (m) {
      const common = normalize(join(normalize(m[1]), '..', '..'));
      const main = dirname(common);
      if (basename(common) === '.git' && existsSync(join(main, 'tests'))) return join(main, 'tests', '.pglite-cache');
    }
  } catch { /* .git is a directory (the main checkout, CI) or absent: the local cache */ }
  return join(ROOT, 'tests', '.pglite-cache');
}

/* Bump when the snapshot format, the fingerprint query or the boot sequence
   changes. Part of the key, so an old snapshot becomes unreachable rather than
   wrong. */
const FORMAT = 'v1';

/* A prefix shorter than this is not worth snapshotting: the tarball round-trip
   costs ~0.4 s and a handful of small migrations cost less than that. */
const MIN_PREFIX_FILES = 5;

/* MEM holds whole 8 MB tarballs, so it is an LRU of FOUR: a guard whose
   mutations each patch a DIFFERENT file produces a different prefix every time,
   and an unbounded map would hold every one of them for the life of the
   process. Four covers the pattern that actually pays - many mutations against
   ONE file, which share a prefix. */
const MEM = new Map();      // key -> { bytes, fp, unlogged, sha }   (insertion-ordered LRU)
const MEM_MAX = 4;
const PRUNE_AFTER_MS = 7 * 24 * 3600 * 1000;
/* The on-disk cache is bounded too. The eviction is least-recently-USED first
   (a restore touches its files), because the snapshot a lane keeps restoring is
   the one it needs. 600 MB since the cache is shared by every worktree
   (2026-11-19): a whole-chain snapshot is ~31 MB gzip at 795 files, and every
   chain tip in flight holds two (the plain chain and schema-drift's seeded one).
   1,500 MB since 2027-01-02: a tip is 80 to 90 MB at 1,714 files, main shares four of them, and one replay from nothing keeps eight checkpoints. */
const DISK_MAX_BYTES = Number(process.env.HR_PGLITE_CACHE_MAX_MB || 1500) * 1024 * 1024;

function memPut(key, entry) {
  MEM.delete(key);
  MEM.set(key, entry);
  while (MEM.size > MEM_MAX) MEM.delete(MEM.keys().next().value);
}

export function cacheEnabled() {
  return process.env.HR_PGLITE_CACHE !== '0';
}

function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

/* The clock is an input (lane/us-clock-replay, 2026-12-04): a file's self-check passes or refuses by it and the rows it leaves
   carry its stamps, so a snapshot taken on PGlite's old whole-millisecond clock is unreachable from the microsecond one. */
export function templateKey(parts) {
  const h = createHash('sha256');
  h.update(FORMAT);
  h.update('\0'); h.update(clockTag());
  for (const p of parts) { h.update('\0'); h.update(String(p)); }
  return h.digest('hex').slice(0, 32);
}

// ── THE FINGERPRINT ───────────────────────────────────────────────────────
// Every field is a name, a type or a count — never an oid and never a
// timestamp, because those differ between two honest replays and a fingerprint
// that is unstable across identical inputs is a fingerprint nobody can trust.
const FP_CATALOGUE = `
select nm from (
  select 'rel '||c.relkind::text||' '||c.relname::text as nm
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','v','m','S','p')
  union all
  select 'fn  '||p.proname::text||'('||pg_get_function_identity_arguments(p.oid)||')'
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
  union all
  select 'pol '||tablename||' :: '||policyname from pg_policies where schemaname='public'
  union all
  select 'idx '||indexname::text from pg_indexes where schemaname='public'
  union all
  select 'trg '||c.relname::text||' :: '||t.tgname::text
    from pg_trigger t join pg_class c on c.oid=t.tgrelid
    join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and not t.tgisinternal
  union all
  select 'con '||c.relname::text||' :: '||co.conname::text
    from pg_constraint co join pg_class c on c.oid=co.conrelid
    join pg_namespace n on n.oid=co.connamespace
   where n.nspname='public' and co.contype <> 'n'
  union all
  select 'col '||c.relname::text||'.'||a.attname::text||' '
         ||format_type(a.atttypid, a.atttypmod)
         ||case when a.attnotnull then ' NOT NULL' else '' end
    from pg_attribute a join pg_class c on c.oid=a.attrelid
    join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','v','m')
     and a.attnum > 0 and not a.attisdropped
  union all
  select 'rls '||c.relname::text||' '||c.relrowsecurity::text||' '||c.relforcerowsecurity::text
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind='r'
  union all
  select 'acl '||c.relname::text||' '||coalesce(array_to_string(c.relacl, ','), '-')
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind='r'
) q order by nm`;

const FP_TABLES = `select c.relname::text as t
                     from pg_class c join pg_namespace n on n.oid=c.relnamespace
                    where n.nspname='public' and c.relkind='r' order by 1`;

/**
 * A stable fingerprint of everything a replay is supposed to have produced:
 * the whole public catalogue, plus the ROW COUNT of every base table — the
 * catalogue seeds (items, monsters, unlock ladders) are rows, and a snapshot
 * that lost them would pass a schema-only check while silently changing what
 * every economy guard measures.
 */
export async function fingerprint(db) {
  const cat = (await db.query(FP_CATALOGUE)).rows.map((r) => r.nm);
  const tables = (await db.query(FP_TABLES)).rows.map((r) => r.t);
  const counts = [];
  for (const t of tables) {
    const r = await db.query(`select count(*)::int as c from public."${t.replace(/"/g, '""')}"`);
    counts.push(`${t}=${r.rows[0].c}`);
  }
  const h = createHash('sha256');
  h.update(cat.join('\n'));
  h.update('\0rows\0');
  h.update(counts.join('\n'));
  return `${h.digest('hex').slice(0, 32)}/${cat.length}o/${counts.length}t`;
}

// ── UNLOGGED RELATIONS: THE ONE THING A PHYSICAL COPY DOES NOT CARRY ───────
// PostgreSQL truncates every UNLOGGED relation on recovery, and restoring a
// data directory IS a recovery. Measured 2026-09-07 on the real chain: the
// snapshot came back byte-identical in all 1,841 catalogue and row-count fields
// EXCEPT `hr_rate_counters` (unlogged, created by
// 2026-08-11-player-state.sql), which the migrations' own self-checks leave 9
// rows in and the restore left empty. That is not cosmetic — hr_rate_counters
// is what the rate gates read, so a guard restored from a snapshot would have
// started with a CLEANER rate budget than a replayed one, and the cached path
// would be quietly more permissive than the path it replaces.
//
// So the snapshot carries those rows beside the tarball and replays them on
// restore, and the fingerprint (which counts every base table, unlogged
// included) is what proves it worked.
const UNLOGGED_TABLES = `select c.relname::text as t
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relkind='r' and c.relpersistence='u' order by 1`;

async function captureUnlogged(db) {
  const out = {};
  for (const { t } of (await db.query(UNLOGGED_TABLES)).rows) {
    const r = await db.query(
      `select coalesce(json_agg(x), '[]'::json)::text as j from public."${t.replace(/"/g, '""')}" x`);
    const rows = JSON.parse(r.rows[0].j);
    if (rows.length) out[t] = rows;
  }
  return out;
}

async function replayUnlogged(db, payload) {
  for (const [t, rows] of Object.entries(payload || {})) {
    const q = `public."${t.replace(/"/g, '""')}"`;
    await db.query(
      `insert into ${q} select * from json_populate_recordset(null::${q}, $1::json)`,
      [JSON.stringify(rows)]);
  }
}

function diskPaths(key) {
  const dir = cacheDir();
  return {
    tar: join(dir, `${key}.tar.gz`),
    meta: join(dir, `${key}.json`),
  };
}

async function readDisk(key) {
  const { tar, meta } = diskPaths(key);
  try {
    const [bytes, metaText] = await Promise.all([readFile(tar), readFile(meta, 'utf8')]);
    const m = JSON.parse(metaText);
    if (!m || typeof m.fp !== 'string') return null;
    // A restore is a USE: the size cap evicts least-recently-used first (prune).
    const now = new Date();
    await Promise.all([utimes(tar, now, now), utimes(meta, now, now)]).catch(() => {});
    return { bytes, fp: m.fp, unlogged: m.unlogged || {}, sha: m.sha };
  } catch { return null; }
}

/** The keys whose snapshot is complete on disk (its metadata lands last, so a .json names a whole entry). */
async function diskKeys() {
  try {
    return new Set((await readdir(cacheDir())).filter((n) => /^[0-9a-f]{32}\.json$/.test(n)).map((n) => n.slice(0, 32)));
  } catch { return new Set(); }
}

async function writeDisk(key, entry) {
  const { tar, meta } = diskPaths(key);
  await mkdir(cacheDir(), { recursive: true });
  // Write to a per-process temp name and rename, so two guards running at once
  // can never hand each other half a tarball. The metadata lands AFTER the
  // tarball, so a torn write reads as "no entry" rather than as a good one; it is
  // renamed into place too, since the cache is shared by every worktree and two
  // lanes may write the same key at once.
  const tmp = `${tar}.${process.pid}.tmp`;
  await writeFile(tmp, entry.bytes);
  await rename(tmp, tar);
  const tmpMeta = `${meta}.${process.pid}.tmp`;
  await writeFile(tmpMeta, JSON.stringify(
    { fp: entry.fp, sha: entry.sha, unlogged: entry.unlogged }));
  await rename(tmpMeta, meta);
  await prune(key).catch(() => {});
}

async function prune(keep) {
  const now = Date.now();
  const dir = cacheDir();
  let names;
  try { names = await readdir(dir); } catch { return; }
  const live = [];
  for (const n of names) {
    if (n.startsWith(keep)) continue;
    const p = join(dir, n);
    const s = await stat(p).catch(() => null);
    if (!s) continue;
    if (now - s.mtimeMs > PRUNE_AFTER_MS) { await rm(p, { force: true }).catch(() => {}); continue; }
    // Another process's write in flight: never counted, never evicted.
    if (n.endsWith('.tmp')) continue;
    live.push({ p, size: s.size, mtime: s.mtimeMs });
  }
  // Size cap, least recently used first. A cache that can grow without limit is
  // a disk that fills on a machine nobody is watching.
  live.sort((a, b) => a.mtime - b.mtime);
  let total = live.reduce((n, f) => n + f.size, 0);
  for (const f of live) {
    if (total <= DISK_MAX_BYTES) break;
    total -= f.size;
    await rm(f.p, { force: true }).catch(() => {});
  }
}

/* ── THE ONE TIMER PGlite LEAVES BEHIND ────────────────────────────────────
   MEASURED 2026-09-07: `PGlite.create({ loadDataDir })` starts exactly ONE
   timer that is never unref'd, and a plain `PGlite.create()` does not. A guard
   that ends by falling off the end of its script (rather than calling
   process.exit) therefore finishes all its work, prints its verdict, and then
   NEVER EXITS - which in CI is a job that burns its whole timeout and reports
   as a red build with no failing assertion in it. That is the exact failure
   class this slice exists to remove, so a speedup that reintroduced it would
   be worse than no speedup. (Reproduced with tests/schema-drift.mjs: the work
   finished in 1.0 s and the process was still alive 400 s later.)

   The timers created DURING that one awaited call are collected and unref'd.
   unref does not stop a timer firing; it only stops it holding the event loop
   open, so nothing about the restored database changes. The window is a single
   awaited call inside this module, which is what keeps the wrapper honest. */
export function beginTimerCapture() {
  const oi = globalThis.setInterval;
  const ot = globalThis.setTimeout;

  /* A SELF-RESCHEDULING timer cannot be closed by unref-ing the first one:
     measured 2026-09-07, PGlite's post-restore timer arms the NEXT one from
     inside its own callback, and each new handle is ref'd again. (Unref-ing
     only the first looked like it worked in a script that exited in
     milliseconds and did not work in tests/restore-census.mjs --mutate, which
     runs for two minutes.) So the capture re-installs itself for the duration
     of every callback it wrapped: the successor is unref'd too, and the chain
     stays unref'd for the life of the process without this file ever touching
     a timer that some other code created. */
  const mk = (orig) => (fn, ...rest) => {
    const cb = typeof fn === 'function'
      ? (...args) => { const un = install(); try { return fn(...args); } finally { un(); } }
      : fn;
    const h = orig(cb, ...rest);
    try { h.unref?.(); } catch { /* not a Timeout (browser shim) */ }
    return h;
  };
  function install() {
    const pi = globalThis.setInterval;
    const pt = globalThis.setTimeout;
    globalThis.setInterval = mk(oi);
    globalThis.setTimeout = mk(ot);
    return () => { globalThis.setInterval = pi; globalThis.setTimeout = pt; };
  }

  const uninstall = install();
  let done = false;
  return () => { if (done) return 0; done = true; uninstall(); return 1; };
}


async function dropDisk(key) {
  const { tar, meta } = diskPaths(key);
  await rm(tar, { force: true }).catch(() => {});
  await rm(meta, { force: true }).catch(() => {});
}

/**
 * Boot a PGlite database that has `build` already applied, from a snapshot when
 * one is available for this exact input, and from a real replay otherwise.
 *
 * @param {object} o
 * @param {any}      o.PGlite   the imported class (the caller owns the import
 *                              and its "not installed" message).
 * @param {string[]} o.keyParts every input that determines the snapshot's
 *                              content. Miss one and the cache is wrong — so
 *                              callers pass SQL TEXT, never file paths.
 * @param {(db:any)=>Promise<void>} o.build   applies the prefix. Called only on
 *                              a cold boot; may throw (nothing is cached then).
 * @param {(db:any)=>Promise<void>} [o.session]  per-boot session state (GUCs).
 *                              Runs on BOTH paths, before build — set_config is
 *                              session-scoped and is NOT in the snapshot.
 * @param {boolean}  [o.enabled=true]
 * @param {boolean}  [o.persist=true]  write the snapshot to disk as well as to
 *                              memory. Callers pass FALSE for a PATCHED prefix:
 *                              a mutation harness plants its defect in a
 *                              different file each time, so those prefixes are
 *                              used once, and writing 8 MB per mutation would
 *                              cost more than it saves and churn the disk. The
 *                              canonical (unpatched) prefix is the one every
 *                              guard and every PROCESS shares, and that is what
 *                              persistence is for.
 * @returns {Promise<{db:any, cacheHit:boolean, fp:string, buildMs:number}>}
 */
export async function bootTemplated({ PGlite, keyParts, build, session, enabled = true,
  persist = true }) {
  const use = enabled && cacheEnabled();
  const key = templateKey(keyParts);
  /* ── THE ONE TIMER PGlite LEAVES BEHIND ──────────────────────────────────
     MEASURED 2026-09-07: `PGlite.create({ loadDataDir })` starts a timer that
     is never unref'd, and a plain `PGlite.create()` does not. A guard that ends
     by falling off the end of its script rather than calling process.exit
     therefore finishes all its work, prints its verdict, and NEVER EXITS - in
     CI, a job that burns its whole timeout and reports as a red build with no
     failing assertion in it, which is the exact failure class this slice
     exists to remove. (Reproduced with tests/schema-drift.mjs and
     tests/restore-census.mjs --mutate: work done in ~1 s, process alive 400 s
     later.)

     Every timer created between the restore and the moment the caller has
     finished applying its tail is therefore unref'd. unref does not stop a
     timer firing; it only stops it holding the event loop open, so nothing
     about the restored database changes. The caller closes the window by
     calling endCapture() - which is why it is returned rather than closed
     here: the tail SQL runs in the caller. */
  let endCapture = null;

  // HR_PGLITE_CACHE_NO_READ: build from a real replay but still STORE the
  // snapshot. Used by --verify so its "cold" arm is a genuine replay even when
  // a snapshot for this chain is already on disk.
  if (use && process.env.HR_PGLITE_CACHE_NO_READ !== '1') {
    let hit = MEM.get(key) || await readDisk(key);
    /* ── INTEGRITY BEFORE THE DECOMPRESSOR ──────────────────────────────────
       A half-written or truncated tarball does NOT come back as a catchable
       exception: PGlite streams it through zlib, and the Z_BUF_ERROR arrives as
       an UNHANDLED REJECTION that takes the whole process down with a stack
       trace nobody can attribute (measured 2026-09-07 while writing --verify's
       truncation arm). So the bytes are checked against a sha256 recorded when
       they were written, BEFORE anything tries to read them, and a mismatch is
       simply "no entry" - the guard replays for real and never notices. */
    if (hit && hit.sha && sha256(hit.bytes) !== hit.sha) {
      MEM.delete(key); await dropDisk(key);
      if (process.env.HR_PGLITE_CACHE_DEBUG) {
        console.error(`  pglite-cache: snapshot ${key} failed its integrity check; replaying`);
      }
      hit = null;
    }
    if (hit) {
      const t0 = Date.now();
      let db;
      try {
        endCapture = beginTimerCapture();
        db = await PGlite.create({ loadDataDir: new Blob([hit.bytes]) });
      } catch (err) {
        // A snapshot that will not load is a broken cache entry, not a broken
        // repo. Drop it and fall through to a real replay.
        if (endCapture) { endCapture(); endCapture = null; }
        MEM.delete(key); await dropDisk(key);
        db = null;
        if (process.env.HR_PGLITE_CACHE_DEBUG) {
          console.error(`  pglite-cache: snapshot ${key} failed to load (${err.message}); replaying`);
        }
      }
      if (db) {
        if (session) await session(db);
        try { await replayUnlogged(db, hit.unlogged); } catch (err) {
          if (endCapture) endCapture();
          MEM.delete(key); await dropDisk(key);
          const e = new Error(
            'PGLITE SNAPSHOT could not replay its unlogged rows — the entry has been\n'
            + `  deleted; re-run.  ${err.message}`);
          e.harness = true; throw e;
        }
        const fp = await fingerprint(db);
        if (fp !== hit.fp) {
          if (endCapture) endCapture();
          MEM.delete(key); await dropDisk(key);
          const e = new Error(
            'PGLITE SNAPSHOT FINGERPRINT MISMATCH — the cached database is not the one\n'
            + `  the repo builds.  key=${key}\n`
            + `    recorded: ${hit.fp}\n`
            + `    restored: ${fp}\n`
            + '  The entry has been deleted; re-run. If this repeats, run with\n'
            + '  HR_PGLITE_CACHE=0 (fresh replay, every time) and report it — a guard\n'
            + '  must never assert against a database it cannot identify.');
          e.harness = true;
          throw e;
        }
        memPut(key, hit);
        return { db, cacheHit: true, fp, buildMs: Date.now() - t0, endCapture };
      }
    }
  }

  if (endCapture) { endCapture(); endCapture = null; }
  const t0 = Date.now();
  const db = await PGlite.create();
  if (session) await session(db);
  await build(db);
  const buildMs = Date.now() - t0;
  const noop = () => 0;
  if (!use) return { db, cacheHit: false, fp: null, buildMs, endCapture: noop };

  const fp = await fingerprint(db);
  try {
    const unlogged = await captureUnlogged(db);
    const dump = await db.dumpDataDir('gzip');
    const bytes = Buffer.from(await dump.arrayBuffer());
    const entry = { bytes, fp, unlogged, sha: sha256(bytes) };
    memPut(key, entry);
    if (persist) await writeDisk(key, entry);
  } catch (err) {
    // Snapshotting is an optimisation. Failing to take one must never fail a
    // guard — the database in hand is a real replay and is what the caller
    // asked for.
    if (process.env.HR_PGLITE_CACHE_DEBUG) {
      console.error(`  pglite-cache: could not store snapshot (${err.message})`);
    }
  }
  return { db, cacheHit: false, fp, buildMs, endCapture: noop };
}

/**
 * The longest leading run of chain entries that no patch touches.
 * @param {[string, ...any][]} files  chain entries, [name, ...] in apply order
 * @param {Iterable<string>} patchedNames
 * @param {string} [upTo] stop-after filename (inclusive)
 */
export function prefixLength(files, patchedNames, upTo) {
  const patched = new Set(patchedNames || []);
  let cut = files.length;
  for (let i = 0; i < files.length; i++) {
    if (patched.has(files[i][0])) { cut = i; break; }
  }
  if (upTo !== undefined) {
    const ui = files.findIndex(([n]) => n === upTo);
    if (ui >= 0) cut = Math.min(cut, ui + 1);
  }
  return cut;
}

export { MIN_PREFIX_FILES };

// ── THE INCREMENTAL CHAIN: EVERY PREFIX HAS ITS OWN KEY (lane/c-ops-gates, 2026-11-19) ──
// bootTemplated keys ONE prefix on the text of every file in it, so a lane that
// adds one migration changes the key of the whole chain and replays all of it
// cold, and a seeded file ends the cacheable prefix. MEASURED 2026-11-19 on the
// dev machine: schema-drift 84 s cold and 68 s WARM, because its bystander seed
// sits before file 197 of 795, so the other 598 files replayed on every run;
// tools/qa/local-world.mjs smoke 117 s cold (75 s of it the chain), 41 s warm.
// bootChain keys EVERY prefix instead:
//
//   key[0]   = the base (fixture, scaffold, GUCs, the chain format)
//   key[i+1] = sha256(key[i], name of step i, TEXT of step i)   text = its seed + its SQL
//
// so the key of the first i steps is fixed by exactly those steps' text and by
// nothing after them. A run restores the LONGEST prefix it has a snapshot of and
// applies only the steps after it, then snapshots where it stopped: a new
// migration costs one restore and one file. A seed is part of its step's text,
// so a seeded chain (schema-drift's bystanders) caches like any other and never
// shares a key with an unseeded one from the seeded step on.
//
// The three properties in the header hold, per prefix:
//   1. an edit to step k changes key[k+1] and every key after it, so no snapshot
//      taken past k is reachable. --verify's POISON arm plants exactly that (an
//      early file edited under a warm cache) and requires the edit's effect in
//      the restored database, and its planted mutant (a key over the NAMES only,
//      HR_PGLITE_CACHE_KEY_MUTANT=names-only) must hand back the stale one;
//   2. every restore re-fingerprints and refuses a mismatch;
//   3. the fingerprint is recorded from the replay itself at the moment it is taken.
// HR_PGLITE_CACHE=0 is still the old path exactly; HR_PGLITE_CACHE_NO_READ=1
// (schema-drift --full) replays from zero and stores what it built.
const CHAIN_FORMAT = 'chain-v1';

/**
 * keys[i] identifies the database after the first i steps.
 * @param {string[]} baseParts  everything applied before step 0 (fixture, scaffold, GUCs) — TEXT, not paths
 * @param {{name:string, text:string}[]} steps
 */
export function chainKeys(baseParts, steps) {
  // The planted defect for --verify's POISON arm, never set otherwise: a key over the names only.
  const namesOnly = process.env.HR_PGLITE_CACHE_KEY_MUTANT === 'names-only';
  const keys = new Array(steps.length + 1);
  let k = templateKey([CHAIN_FORMAT, ...baseParts]);
  keys[0] = k;
  for (let i = 0; i < steps.length; i++) {
    const h = createHash('sha256');
    h.update(CHAIN_FORMAT); h.update('\0'); h.update(k); h.update('\0');
    h.update(String(steps[i].name)); h.update('\0');
    if (!namesOnly) h.update(String(steps[i].text));
    k = h.digest('hex').slice(0, 32);
    keys[i + 1] = k;
  }
  return keys;
}

const debug = (msg) => { if (process.env.HR_PGLITE_CACHE_DEBUG) console.error(`  pglite-cache: ${msg}`); };

/** Restore one snapshot, verified (integrity before zlib, fingerprint after). null = no usable entry (dropped). */
async function restoreSnapshot(PGlite, key, session) {
  const hit = MEM.get(key) || await readDisk(key);
  if (!hit) return null;
  if (hit.sha && sha256(hit.bytes) !== hit.sha) {
    MEM.delete(key); await dropDisk(key);
    debug(`snapshot ${key} failed its integrity check; trying a shorter prefix`);
    return null;
  }
  const t0 = Date.now();
  const endCapture = beginTimerCapture();
  let db;
  try { db = await PGlite.create({ loadDataDir: new Blob([hit.bytes]) }); }
  catch (err) {
    endCapture(); MEM.delete(key); await dropDisk(key);
    debug(`snapshot ${key} failed to load (${err.message}); trying a shorter prefix`);
    return null;
  }
  if (session) await session(db);
  try { await replayUnlogged(db, hit.unlogged); } catch (err) {
    endCapture(); MEM.delete(key); await dropDisk(key);
    const e = new Error('PGLITE SNAPSHOT could not replay its unlogged rows — the entry has been\n'
      + `  deleted; re-run.  ${err.message}`);
    e.harness = true; throw e;
  }
  const fp = await fingerprint(db);
  if (fp !== hit.fp) {
    endCapture(); MEM.delete(key); await dropDisk(key);
    const e = new Error(
      'PGLITE SNAPSHOT FINGERPRINT MISMATCH — the cached database is not the one\n'
      + `  the repo builds.  key=${key}\n    recorded: ${hit.fp}\n    restored: ${fp}\n`
      + '  The entry has been deleted; re-run. If this repeats, run with\n'
      + '  HR_PGLITE_CACHE=0 (fresh replay, every time) and report it — a guard\n'
      + '  must never assert against a database it cannot identify.');
    e.harness = true; throw e;
  }
  memPut(key, hit);
  return { db, fp, endCapture, ms: Date.now() - t0 };
}

/* Fixed checkpoints along the unpatched chain, persisted. Their keys depend only on the
   first N files, which history freezes, so one cold run writes them once for every lane
   after it, and a mutant that patches file p restores the nearest one below p instead of
   replaying from zero (the old prefix cache restored exactly up to p, in memory, per process). */
const CHECKPOINT_EVERY = 200;

/* SESSION STATE IS NOT IN A DATA DIRECTORY. A temp table lives in the backend that made
   it, so a snapshot taken while one exists would restore WITHOUT it, and a guard that reads
   it at the end (schema-drift's bystander record did, until 2026-11-19) would read a
   different database from the one it built. Measured that day: the restored chain end
   reported both bystander rows deleted. So a session holding a temp relation is never
   snapshotted; a seed that must survive a restore writes to a real table in its own schema. */
const SESSION_STATE = "select count(*)::int as n from pg_class where relpersistence = 't'";

/** Snapshot the database in hand under `key`. An optimisation: a failure is logged, never thrown. */
async function storeSnapshot(db, key, persist) {
  try {
    const t0 = Date.now();
    if ((await db.query(SESSION_STATE)).rows[0].n) {
      debug(`not storing ${key}: the session holds temp tables a restore would not carry`);
      return;
    }
    const fp = await fingerprint(db);
    const unlogged = await captureUnlogged(db);
    const dump = await db.dumpDataDir('gzip');
    const bytes = Buffer.from(await dump.arrayBuffer());
    const entry = { bytes, fp, unlogged, sha: sha256(bytes) };
    memPut(key, entry);
    if (persist) await writeDisk(key, entry);
    debug(`stored ${key} (${(bytes.length / 1048576).toFixed(1)} MB${persist ? '' : ', memory only'}) in ${Date.now() - t0}ms`);
  } catch (err) {
    debug(`could not store snapshot (${err.message})`);
  }
}

/** The fingerprints of a folder of snapshots: { key: fp }. An entry whose .json cannot be read is null, and holds no replay. */
export function fingerprintsIn(dir) {
  let names = [];
  try { names = readdirSync(dir); } catch { return {}; }
  return Object.fromEntries(names.filter((n) => /^[0-9a-f]{32}\.json$/.test(n)).map((n) => {
    try { return [n.slice(0, 32), JSON.parse(readFileSync(join(dir, n), 'utf8')).fp || null]; } catch { return [n.slice(0, 32), null]; }
  }));
}

/**
 * Boot a chain of steps from the longest snapshot this exact text has, then apply the rest.
 *
 * @param {object} o
 * @param {any}      o.PGlite
 * @param {string[]} o.baseParts   key of the empty database's setup (build0's inputs, as TEXT)
 * @param {{name:string, text:string}[]} o.steps  every step's name and FULL text (seed + SQL)
 * @param {number}   [o.stopAt]    apply steps [0, stopAt)
 * @param {number}   [o.firstPatched]  index of the first mutant-patched step: the snapshot this run
 *                                 takes stops there and lives in memory only (a mutant's prefix is
 *                                 reused by its own loop, not by the next process)
 * @param {boolean}  [o.keepPrefix] ...unless the loop runs each mutant in a process of its own: what stands before
 *                                 the first patched step is the real chain, and it is kept on disk for the next one
 * @param {(db:any)=>Promise<void>} o.build0      fixture + scaffold on a fresh database
 * @param {(db:any, i:number)=>Promise<void>} o.applyStep  apply step i; throws on failure
 * @param {(db:any)=>Promise<void>} [o.session]   per-boot session state (runs on both paths)
 * @param {(db:any)=>void} [o.onBoot]  called with the database as soon as it exists (a failed
 *                                 step still leaves it to be closed)
 * @param {(key:string, n:number, db:any)=>Promise<void>} [o.onStep]  called after step n is applied (never for a
 *                                 restored one), with the key of the first n steps (tools/shared-db.mjs --hold)
 * @returns {Promise<{db:any, restoredAt:number, endCapture:()=>number, restoreMs:number, applyMs:number}>}
 */
export async function bootChain({ PGlite, baseParts, steps, stopAt = steps.length,
  firstPatched = steps.length, keepPrefix = false, build0, applyStep, session, onBoot, onStep }) {
  const use = cacheEnabled();
  const keys = chainKeys(baseParts, steps);
  const snapAt = Math.min(stopAt, firstPatched);
  const persist = firstPatched >= stopAt || keepPrefix;
  let db = null; let restoredAt = 0; let endCapture = () => 0; let restoreMs = 0;
  const onDisk = use ? await diskKeys() : new Set();
  if (use && process.env.HR_PGLITE_CACHE_NO_READ !== '1') {
    for (let i = stopAt; i >= MIN_PREFIX_FILES; i--) {
      if (!MEM.has(keys[i]) && !onDisk.has(keys[i])) continue;
      const r = await restoreSnapshot(PGlite, keys[i], session);
      if (!r) continue;
      ({ db, endCapture } = r); restoredAt = i; restoreMs = r.ms;
      break;
    }
  }
  const t0 = Date.now();
  if (!db) {
    db = await PGlite.create();
    if (onBoot) onBoot(db);
    if (session) await session(db);
    await build0(db);
  } else if (onBoot) onBoot(db);
  for (let i = restoredAt; i < stopAt; i++) {
    await applyStep(db, i);
    const n = i + 1;
    if (onStep) await onStep(keys[n], n, db);
    if (!use) continue;
    if (n === snapAt && snapAt >= MIN_PREFIX_FILES) await storeSnapshot(db, keys[n], persist);
    else if (n < snapAt && n % CHECKPOINT_EVERY === 0 && !onDisk.has(keys[n]) && !MEM.has(keys[n])) {
      await storeSnapshot(db, keys[n], true);
    }
  }
  const applyMs = Date.now() - t0;
  debug(`chain ${restoredAt ? `restored ${restoredAt}/${stopAt} in ${restoreMs}ms` : `cold 0/${stopAt}`}, `
    + `applied ${stopAt - restoredAt} in ${applyMs}ms`);
  return { db, restoredAt, endCapture, restoreMs, applyMs };
}

// ── CLI: --verify — the proof that the cache cannot pass a stale database ──
if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const run = async () => {
    if (!argv.includes('--verify')) {
      console.log('usage: node tests/pglite-template.mjs --verify');
      process.exit(2);
    }
    const { bootReplay } = await import('./schema-replay.mjs');
    const fails = [];
    const ok = (label, cond, detail) => {
      console.log(`  ${cond ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
      if (!cond) fails.push(label);
    };

    console.log('PGLITE SNAPSHOT CACHE — verification against a real replay of the real chain\n');

    // 1. A cold build (a genuine replay) and the fingerprint it records.
    delete process.env.HR_PGLITE_CACHE;
    MEM.clear();
    process.env.HR_PGLITE_CACHE_NO_READ = '1';
    const t0 = Date.now();
    const cold = await bootReplay();
    const coldMs = Date.now() - t0;
    delete process.env.HR_PGLITE_CACHE_NO_READ;
    const fpCold = await fingerprint(cold.db);
    ok('cold replay applied the whole chain', cold.applied.length > 100,
      `${cold.applied.length} files, ${(coldMs / 1000).toFixed(1)}s`);

    // 2. A warm boot — same inputs, so it must come from the snapshot.
    const t1 = Date.now();
    const warm = await bootReplay();
    const warmMs = Date.now() - t1;
    const fpWarm = await fingerprint(warm.db);
    ok('warm boot fingerprint == cold replay fingerprint', fpWarm === fpCold,
      `${(warmMs / 1000).toFixed(1)}s  ${fpWarm}`);
    ok('warm boot is faster than the replay it replaces', warmMs < coldMs,
      `${(warmMs / 1000).toFixed(1)}s vs ${(coldMs / 1000).toFixed(1)}s`);
    ok('warm boot reports the same applied file list',
      warm.applied.join('|') === cold.applied.join('|'));

    // 3. A THIRD database, built with the cache switched off entirely, so the
    //    comparison is against code that has never seen a snapshot.
    // NOT MEM.clear() — HR_PGLITE_CACHE=0 bypasses the cache entirely, and the
    // stored entry is what arm 4 corrupts.
    process.env.HR_PGLITE_CACHE = '0';
    const t2 = Date.now();
    const fresh = await bootReplay();
    const freshMs = Date.now() - t2;
    const fpFresh = await fingerprint(fresh.db);
    delete process.env.HR_PGLITE_CACHE;
    ok('HR_PGLITE_CACHE=0 replay fingerprint == snapshot fingerprint', fpFresh === fpCold,
      `${(freshMs / 1000).toFixed(1)}s  ${fpFresh}`);

    // 3b. THE CLOCK (tests/_pglite-clock.mjs): each of the three databases serves now() to the microsecond, as production's does.
    const clocks = [];
    for (const [label, d] of [['cold', cold.db], ['restored', warm.db], ['uncached', fresh.db]]) {
      const p = clockProblems(await clockReading(d));
      if (p.length) clocks.push(`${label}: ${p.join('; ')}`);
    }
    ok('every replay serves now() to the microsecond (cold, restored, uncached)', !clocks.length, clocks.join(' | '));

    // 4. THE REJECTION PATH. Both corruptions must be refused, loudly.
    // The chain END's key: the warm boot (2) restored it last, and MEM is an LRU,
    // so it is the newest entry (the cold build also stored the 200-step checkpoints).
    const key = [...MEM.keys()].pop();
    if (!key) {
      ok('a snapshot was stored to corrupt', false, 'no in-memory entry — cache never engaged');
    } else {
      const good = MEM.get(key);

      MEM.set(key, { ...good, fp: 'deadbeef/0o/0t' });
      let caught = null;
      try { await bootReplay(); } catch (e) { caught = e; }
      ok('a snapshot whose fingerprint does not match the database is REFUSED',
        !!caught && /FINGERPRINT MISMATCH/.test(caught.message || ''),
        caught ? String(caught.message).split('\n')[0] : 'no error thrown');

      // The sha stays the GOOD one on purpose: that is exactly what a torn
      // file on disk looks like, and it must be refused before zlib sees it.
      MEM.set(key, { ...good, bytes: good.bytes.subarray(0, Math.floor(good.bytes.length / 2)) });
      let survived = false;
      try { const r = await bootReplay(); survived = !!r.db; } catch { survived = false; }
      // A truncated tarball either fails to load (fall through to a real replay,
      // which is correct) or loads short and fails the fingerprint. Either way
      // the caller must NOT receive the truncated database.
      let fpAfter = null;
      if (survived) { const r2 = await bootReplay(); fpAfter = await fingerprint(r2.db); }
      ok('a truncated snapshot never reaches the caller',
        !survived || fpAfter === fpCold, fpAfter ? fpAfter : 'load refused');
      MEM.clear();
    }

    await verifyIncremental(ok);
    verifyClock(ok);
    verifyAlarm(ok);

    console.log(`\n  ${fails.length ? `${fails.length} FAILED` : 'all checks green'}`);
    process.exit(fails.length ? 1 : 0);
  };
  if (argv.includes('--probe')) probe(Number(argv[argv.indexOf('--probe') + 1]))
    .catch((e) => { console.error(e.stack || e.message); process.exit(2); });
  else if (argv.includes('--clock-probe')) clockProbe().catch((e) => { console.error(e.stack || e.message); process.exit(2); });
  else if (argv.includes('--alarm-probe')) alarmProbe().catch((e) => { console.error(e.stack || e.message); process.exit(2); });
  else run().catch((e) => { console.error(e.stack || e.message); process.exit(2); });
}

/* --clock-probe: a short replay (three files, the uncached path) in a child, its clocks read as tests/_pglite-clock.mjs reads them. */
async function clockProbe() {
  const { bootReplay, chainFiles } = await import('./schema-replay.mjs');
  const files = await chainFiles();
  const r = await bootReplay({ upTo: files[2][0], raw: true });
  console.log(`CLOCK ${JSON.stringify(await clockReading(r.db))}`);
  await r.db.close();
  process.exit(0);
}

/* 6. THE CLOCK'S PROOF (lane/us-clock-replay, 2026-12-04): the arm above can go red. A replay on the clock truncated to whole
      milliseconds (HR_PGLITE_CLOCK_MUTANT=ms, PGlite's own clock before that lane: the 1120, 1129 and 1132 self-checks passed
      here and refused on PostgreSQL 17) and one whose wasm import was never wrapped (=unbound, a PGlite that renamed it) must
      each read whole milliseconds, while the same probe unplanted reads microseconds. */
function verifyClock(ok) {
  const strip = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'HR_PGLITE_CLOCK_MUTANT'));
  const probeAt = (mutant) => {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--clock-probe'],
      { env: mutant ? { ...strip, HR_PGLITE_CLOCK_MUTANT: mutant } : strip, encoding: 'utf8', timeout: 120000 });
    const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('CLOCK '));
    if (!line) return { harness: `--clock-probe${mutant ? ` (${mutant})` : ''} produced no reading (exit ${r.status}): ${String(r.stderr || '').slice(-300)}` };
    return { problems: clockProblems(JSON.parse(line.slice(6))) };
  };
  console.log('\n  the replay clock and its mutants');
  const c = probeAt('');
  ok('CONTROL: a short replay in a child serves now() to the microsecond', !c.harness && !c.problems.length, c.harness || c.problems.join('; '));
  for (const [m, what] of [['ms', 'the clock truncated to whole milliseconds'], ['unbound', 'the wasm clock import never wrapped']]) {
    const r = probeAt(m);
    ok(`MUTANT ${m} (${what}): the clock arm goes red`, !r.harness && r.problems.length > 0, r.harness || r.problems.join('; ') || 'it read microseconds');
  }
}

/* --alarm-probe: a short replay in a child whose database sets a 5 s alarm; it prints its last line and ends by itself, never by process.exit. */
async function alarmProbe() {
  const { bootReplay, chainFiles } = await import('./schema-replay.mjs');
  const files = await chainFiles();
  const r = await bootReplay({ upTo: files[2][0], raw: true });
  await r.db.exec("set statement_timeout = '5s'; select 1");
  const done = Date.now();
  process.on('exit', () => console.log(`ALARM ${Date.now() - done}`));
}

/* 7. THE ALARM (2026-12-25): a guard that has printed its last line ends, whatever alarm its database left set. PGlite's own (HR_PGLITE_CLOCK_MUTANT=held) keeps the
      process until it rings, and PostgreSQL's start-up alarm sets itself again for ever: db-replay-11 ran out of time in three of six release runs. */
function verifyAlarm(ok) {
  const strip = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'HR_PGLITE_CLOCK_MUTANT'));
  const waited = (mutant) => {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--alarm-probe'],
      { env: mutant ? { ...strip, HR_PGLITE_CLOCK_MUTANT: mutant } : strip, encoding: 'utf8', timeout: 120000 });
    const m = /^ALARM (\d+)$/m.exec(String(r.stdout || ''));
    return m ? { ms: Number(m[1]) } : { harness: `--alarm-probe${mutant ? ` (${mutant})` : ''} never said it ended (exit ${r.status}): ${String(r.stderr || '').slice(-300)}` };
  };
  console.log('\n  the database\'s alarm and its mutant');
  const c = waited(''), h = waited('held');
  ok('a guard ends after its last line with a 5 s alarm still set', !c.harness && c.ms < 2500, c.harness || `${c.ms} ms`);
  ok('MUTANT held (the alarm left as PGlite made it): the process waits for it', !h.harness && h.ms >= 2500, h.harness || `${h.ms} ms`);
}

/* --probe <i>: one boot of the chain up to step i, in a child process, so every arm below starts
   with an empty in-memory cache and its own environment (chain copy, cache directory, mutant). */
async function probe(i) {
  const { bootReplay, chainFiles } = await import('./schema-replay.mjs');
  const files = await chainFiles();
  const t0 = Date.now();
  const r = await bootReplay({ upTo: files[i][0], raw: true });
  const planted = (await r.db.query("select to_regclass('public.hr_cache_poison_probe') is not null as p")).rows[0].p;
  const fp = await fingerprint(r.db);
  console.log(`PROBE ${JSON.stringify({ restoredAt: r.cache.restoredAt, of: r.cache.of, planted, fp, ms: Date.now() - t0 })}`);
  process.exit(0);
}

// 5. THE INCREMENTAL CHAIN (bootChain) AND ITS POISONING PROOF, on a COPY of the chain
//    (HR_MIGRATIONS_DIR) with its own cache directory (HR_PGLITE_CACHE_DIR), so nothing planted
//    here can reach the real cache or the tracked files, whatever kills this process.
async function verifyIncremental(ok) {
  const { mkdtempSync, cpSync, readFileSync: rd, writeFileSync: wr, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { spawnSync } = await import('node:child_process');
  const { chainFiles } = await import('./schema-replay.mjs');
  const files = await chainFiles();
  const migDir = join(ROOT, 'supabase', 'migrations');
  const tmp = mkdtempSync(join(tmpdir(), 'hr-chain-verify-'));
  const mig = join(tmp, 'migrations');
  try {
    cpSync(migDir, mig, { recursive: true, filter: (src) => src === migDir || src.endsWith('.sql') });
    // E: an early file of the ordered chain (after schema.sql, so it lives in the copy).
    const E = files.findIndex(([n]) => n === 'schema.sql') + 3;
    const U1 = E + 15; const U2 = E + 20;
    const ePath = join(mig, files[E][0]);
    const eText = rd(ePath, 'utf8');
    const POISON = '\ncreate table if not exists public.hr_cache_poison_probe (x int);\n';
    const strip = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^HR_PGLITE_CACHE/.test(k)));
    const child = (env, i) => {
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--probe', String(i)],
        { env: { ...strip, HR_MIGRATIONS_DIR: mig, ...env }, encoding: 'utf8', timeout: 300000 });
      const line = String(r.stdout || '').split('\n').find((l) => l.startsWith('PROBE '));
      if (!line) {
        const e = new Error(`--probe ${i} produced no result (exit ${r.status}): ${String(r.stderr || '').slice(-400)}`);
        e.harness = true; throw e;
      }
      return JSON.parse(line.slice(6));
    };
    const c1 = { HR_PGLITE_CACHE_DIR: join(tmp, 'cache-honest') };
    const c2 = { HR_PGLITE_CACHE_DIR: join(tmp, 'cache-mutant'), HR_PGLITE_CACHE_KEY_MUTANT: 'names-only' };
    console.log(`\n  incremental chain on a copy: E=${files[E][0]} (step ${E + 1}), U1=${U1 + 1} steps, U2=${U2 + 1} steps`);

    const a = child(c1, U1);
    ok('a cold chain stores its end', a.restoredAt === 0 && !a.planted, `${a.restoredAt}/${a.of} in ${a.ms} ms`);
    const b = child(c1, U2);
    ok('INCREMENTAL: a longer chain restores the shorter one and applies only the rest',
      b.restoredAt === U1 + 1, `${b.restoredAt}/${b.of} restored, ${b.of - b.restoredAt} applied, ${b.ms} ms`);
    const c = child({ ...c1, HR_PGLITE_CACHE: '0' }, U2);
    ok('restored + tail == a fresh replay of the same chain (HR_PGLITE_CACHE=0)', b.fp === c.fp, `${b.fp} vs ${c.fp}`);
    const d = child(c1, U1);
    ok('CONTROL: the unchanged chain restores its snapshot (the cache engages)', d.restoredAt === U1 + 1 && !d.planted,
      `${d.restoredAt}/${d.of}`);

    wr(ePath, eText + POISON);
    const e = child(c1, U1);
    ok('POISON: an early file edited under a warm cache is APPLIED, never restored past',
      e.planted && e.restoredAt <= E, `planted=${e.planted}, restored ${e.restoredAt}/${e.of}`);
    wr(ePath, eText);

    // THE PLANTED MUTANT: a key over the names only. The same edit must now come back STALE,
    // which is what proves the POISON arm above can go red.
    child(c2, U1);
    wr(ePath, eText + POISON);
    const f = child(c2, U1);
    ok('MUTANT names-only key: the POISON arm would go red (stale snapshot handed back)',
      !f.planted && f.restoredAt === U1 + 1, `planted=${f.planted}, restored ${f.restoredAt}/${f.of}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
