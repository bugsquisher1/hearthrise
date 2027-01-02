// ════════════════════════════════════════════════════════════════════════
// tests/schema-replay.mjs — CAN THE REPO REBUILD THE DATABASE?
//
// After cutover the database is the ONLY copy of every player's progression.
// Disaster recovery rests on one assumption — "we can rebuild the schema from
// the repo" — and on 2026-08-14 that assumption was FALSE and had no test.
//
// This file is the replay engine: it applies supabase/schema.sql plus every
// file in supabase/migrations/** to a real PostgreSQL (PGlite, WASM, in
// process — no Docker, no credentials, production untouched) and reports what
// came out. tests/schema-drift.mjs is the guard built on top of it.
//
// ── WHY A FULL CHAIN AND NOT tests/pglite-chain.mjs ─────────────────────────
// pglite-chain.mjs boots the CLAN domain and conservation-fuzz.mjs boots the
// PLAYER-STATE bundle; each applies the subset its own guards need, and each
// SCAFFOLDS what its subset is missing. pglite-chain.mjs scaffolds
// public.bug_reports, public.beta_invites and public.claim_beta_invite — which
// is precisely how the reconstruction gap stayed invisible. A fixture that
// papers over a replay failure is worse than no fixture, because it makes the
// chain LOOK replayable. This file scaffolds nothing that a migration should
// own, and that is the whole point of it.
//
// ── WHAT THE FIXTURE MAY LEGITIMATELY SUPPLY ───────────────────────────────
// Only things a real Supabase project has BEFORE any migration runs, and that
// no migration in this repo creates:
//   · tests/sql/pglite-fixture.sql — auth.users, auth.uid(), the four Supabase
//     roles, the pg_cron shim. (profiles is also stubbed there; schema.sql
//     creates the real one on top.)
//   · SCAFFOLD below — the platform's base table grants + default privileges,
//     three auth.users columns, and `publication supabase_realtime`.
// If you ever find yourself adding a `create table` here to make the chain
// pass, STOP: that is a missing migration, and adding it here hides exactly
// the failure this file exists to expose.
//
// ── ORDER: tools/lib/apply-order.mjs (each migration's sidecar) ──────────────
// FILENAME ORDER DOES NOT REPLAY. Measured 2026-08-14: 23 of 41 files apply,
// 18 fail — '2026-08-08-clan-seat-2.sql' sorts before '2026-08-08-clan-seat.sql'
// ('-' < '.'), and five 2026-08-11 files sort before the player-state
// foundation they depend on. Before that manifest existed, the order needed to
// rebuild the database was written down NOWHERE: two test files each held a
// hand-maintained const array covering a different subset. The order then lived in
// tests/schema-apply-order.json; since 2026-11-19 each migration carries it
// (supabase/migration-notes/<file>.sql.json for history, the NNNN- name for a
// new file; tools/lib/apply-order.mjs). This engine fails if any file on disk is
// unplaced or any placed file is missing — a new migration must say where it runs.
//
// ── WHAT THIS CANNOT SEE ────────────────────────────────────────────────────
//   · An object that exists in PRODUCTION and in no file. The replay cannot
//     know what production has. That needs a live query — see
//     tests/schema-drift.mjs's `production` baseline block and its --live mode.
//   · Data. This proves the SCHEMA rebuilds, not that any row survives.
//   · TRUE CONCURRENCY. PGlite is one backend.
//   · PostgreSQL VERSION skew. PGlite here is PG18; production is PG17. The
//     inventory deliberately excludes pg_constraint contype='n' rows, because
//     PG18 materialises NOT NULL as catalogued constraints and PG17 does not —
//     484 vs 164 is a version artefact, not drift. Any future field added to
//     the inventory must be checked for the same class of skew.
// ════════════════════════════════════════════════════════════════════════

import { readFile, readdir } from 'node:fs/promises';
import { basename, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bootChain, MIN_PREFIX_FILES } from './pglite-template.mjs';
import { isMain } from './_is-main.mjs';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';

export const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
// HR_MIGRATIONS_DIR points a replay at a COPY of the chain. It exists so a
// harness that needs to plant a probe in a migration can plant it in a copy
// instead of in the tracked file (Security review 2026-09-20, finding S-UM-1:
// tests/utc-midnight-replay.mjs wrote a `raise exception` INTO
// supabase/migrations/2026-09-01-kill-daily-credit.sql and restored it in a
// `finally` — which a SIGKILL, an OOM or a cancelled CI job does not run, on the
// one machine that also runs tools/apply-migration.mjs). Unset in every normal
// run, so the default is the tracked chain and nothing else changes.
const MIGDIR = process.env.HR_MIGRATIONS_DIR
  ? normalize(process.env.HR_MIGRATIONS_DIR)
  : join(ROOT, 'supabase', 'migrations');

/** The apply order, derived from the files (tools/lib/apply-order.mjs), in the old JSON's shape. */
export async function manifest() {
  return loadApplyOrder(ROOT);
}

/**
 * The chain, in declared order, reconciled against what is actually on disk.
 *
 * THIS RECONCILIATION IS THE POINT. A manifest that is merely read would drift
 * from the directory the first time someone added a migration and forgot it —
 * and the rebuild would silently omit that migration forever while the guard
 * stayed green. So every discrepancy in EITHER direction is fatal:
 *   · a .sql on disk that the manifest does not mention  -> unplaced migration
 *   · a manifest entry with no file                      -> stale entry
 *   · a duplicate entry                                  -> ambiguous order
 */
export async function chainFiles() {
  const m = await manifest();
  const onDisk = (await readdir(MIGDIR)).filter((f) => f.endsWith('.sql')).sort();
  const excluded = Object.keys(m.excluded || {});
  const pre = m.pre_schema || [];
  const declared = [...pre, ...m.order, ...excluded];

  const problems = [];
  const seen = new Set();
  for (const f of declared) {
    if (seen.has(f)) problems.push(`declared twice in the manifest: ${f}`);
    seen.add(f);
    if (!onDisk.includes(f)) problems.push(`manifest names a file that is not on disk: ${f}`);
  }
  for (const f of onDisk) {
    if (!seen.has(f)) {
      problems.push(
        `${f} is in the migrations directory but the apply order (tools/lib/apply-order.mjs)\n`
        + '    places it nowhere. A migration that is not placed would be silently omitted\n'
        + '    from any rebuild. New files: node tools/new-migration.mjs <slug>.');
    }
  }
  if (problems.length) {
    const e = new Error('APPLY-ORDER MANIFEST IS OUT OF SYNC WITH supabase/migrations/\n  - '
      + problems.join('\n  - '));
    e.harness = true; throw e;
  }

  return [
    ...pre.map((f) => [f, join(MIGDIR, f)]),
    ['schema.sql', join(ROOT, 'supabase', 'schema.sql')],
    ...m.order.map((f) => [f, join(MIGDIR, f)]),
  ];
}

// Platform-owned, pre-migration state. See the header for the rule.
/* ⚠ `grant all`, NOT `grant select, insert, update, delete` (b354, Security C1).
   Supabase's real default ACL on `public` also carries TRUNCATE, REFERENCES and
   TRIGGER. A scaffold that granted only the four DML verbs made that whole class
   INVISIBLE to the replay: a migration whose lockdown says
   `revoke insert, update, delete` looked complete here and left three privileges
   behind on production — including TRUNCATE, which bypasses row-level security
   entirely, so RLS is not a backstop for it. Measured: with this widening,
   2026-08-16-unlock-buy.sql §3(d) RAISES against a three-verb revoke and passes
   against `revoke all`. Narrowing this back hides the class again.
   FUNCTIONS TOO (2026-10-11, Security #1 on name-moderation): production's
   default ACL hands every function `postgres` creates in public EXECUTE for
   service_role ({postgres=X, service_role=X}). Without this line a migration
   that revoked only public/anon/authenticated passed its own "service_role
   cannot execute" gate here and FAILED it on production. Proof:
   tests/name-moderation.mjs --mutate `service_role_kept` is caught only with
   this line in place. */
const SCAFFOLD = `
alter default privileges in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated, service_role;
alter default privileges in schema public
  grant execute on functions to service_role;
grant all on all tables in schema public
  to anon, authenticated, service_role;

create publication supabase_realtime;

alter table auth.users add column if not exists instance_id uuid;
alter table auth.users add column if not exists aud  text;
alter table auth.users add column if not exists role text;
`;

// GUCs come from the manifest — see its "gucs" block for why each is set.

/** upTo: LAST_PATCHED — stop at the newest file the replay patches (see replayScopeError). */
export const LAST_PATCHED = '@last-patched';

/**
 * REPLAY SCOPE — a mutant stops at the files its guard owns.
 *
 * A guard's --mutate/--selftest plants a defect in ITS migration and asks ITS
 * arms (or its own self-check) to name it. Replayed over the whole chain, every
 * NEWER file is a second judge the guard never asked for: a later §0 md5 lock,
 * a grant-hygiene gate or a self-check refuses first, the chain aborts, and the
 * guard reads "refused for the WRONG reason" or a harness error. That class
 * broke CI five times by 2026-10-07 (world-tick-channel-arm, bounty-abandon-fee,
 * armed-cap, …), each time "fixed" with a per-file allowlist of downstream
 * refusals that went stale on the next migration.
 *
 * So a patched replay must say where it ends:
 *   upTo:      the LAST file the guard owns (its arms judge the state as of it;
 *              the chain before it is append-only, so that state never moves).
 *              LAST_PATCHED resolves to the newest patched file, and to the
 *              whole chain when nothing is patched (one call serves both runs).
 *              Use it ONLY when the arms need nothing newer than the patched
 *              file; when they drive an API a later file installed, name the
 *              newest file they stand on instead (measured 2026-10-07: 22
 *              rejections-journal mutants "caught" by a missing function).
 *              Prove a scope with HR_REPLAY_SCOPE_CONTROL (in bootReplay):
 *              =scoped drops the patches and keeps the scope, so every
 *              SQL-planted mutant must SURVIVE; =full drops both (the baseline);
 *   fullChain: a sentence saying why a LATER file is meant to catch this mutant
 *              by name (bounty-abandon-fee's DOWNSTREAM mutant, schema-drift's
 *              whole-chain replay). Exactly one of the two.
 * The plain run (no patches) is unaffected and replays the whole chain.
 * tests/replay-scope-guard.mjs is the standing meta-guard over every caller.
 *
 * A patch on a file AFTER upTo is legal: some guards carry one patch map into a
 * bounded boot and then apply the next file's (patched) text themselves
 * (companion-codes-severity's dual-shape arm), so order is not policed here.
 *
 * @param {{patches?:Map<string,any[]>, upTo?:string, fullChain?:string}} opts
 * @returns {string|null} the refusal, or null when the scope is honest.
 */
export function replayScopeError({ patches, upTo, fullChain } = {}) {
  const patched = patches ? [...patches.keys()].filter((k) => (patches.get(k) || []).length) : [];
  if (fullChain !== undefined) {
    if (typeof fullChain !== 'string' || fullChain.trim().length < 20) {
      return 'REPLAY-SCOPE: fullChain must be a sentence (>= 20 chars) naming the LATER file '
        + 'meant to catch this mutant — an empty opt-in is no opt-in.';
    }
    if (upTo !== undefined) return 'REPLAY-SCOPE: fullChain and upTo are exclusive — pick one.';
    if (!patched.length) return 'REPLAY-SCOPE: fullChain without patches — a plain replay is full-chain already.';
  }
  if (patched.length && upTo === undefined && fullChain === undefined) {
    return `REPLAY-SCOPE: a mutant replay (patches on ${patched.join(', ')}) must stop at the guard's own file.\n`
      + '  Pass  upTo: <the last migration this guard owns>  so a NEWER file\'s lock or\n'
      + '  self-check cannot refuse first and blind the arms, or  fullChain: "<why a later\n'
      + '  file is meant to catch it, by name>"  when that is the point (tests/schema-replay.mjs\n'
      + '  replayScopeError).';
  }
  return null;
}

const PLANTED = 'HR_PLANTED_MIGRATION';
/** The environment for a child that replays the chain while `file` (a migration) holds a planted fault on disk. */
export const plantedEnv = (file) => ({ ...process.env, [PLANTED]: basename(file) });

/* ── EVERY REPLAY IS CLOSED BY SOMEONE (lane/fix135-boss-call-db, 2026-11-17) ──
   A replay restored from a snapshot is NEVER garbage-collected: the itimer chain
   PGlite arms on `loadDataDir` (see bootTemplated's timer note) keeps the whole
   WASM instance reachable until db.close(). Measured on the dev machine: 8 boots
   dropped without a close grew RSS 790 -> 2,939 MB (~300 MB each, a forced GC
   took back none of it, and a WeakRef to each dropped db still derefs); the same
   8 boots closed held 593-722 MB. A --mutate loop that boots once per mutant and
   closes nothing therefore grows until the CI runner runs out of memory, and
   GitHub reports that as "The operation was canceled." with no timeout
   (tests/boss-call-db.mjs --mutate: all three v0.2.135 release runs were killed
   during the same mutant, its 37th, 2.8 to 4.3 min into the loop, one of them
   saying "The runner has received a shutdown signal"; the same loop measured on
   the dev machine reached 13 GB by that mutant and 17.5 GB at its 62nd, and
   1.7 GB at most with this). So every replay this process boots is registered
   here, and closeReplays() closes each one still open: a mutation loop calls it
   after each mutant, once nothing holds the db. The registry holds WEAK refs:
   an UNCACHED replay (no snapshot, so no timer) is collected once dropped
   (measured with HR_PGLITE_CACHE=0: 3 dropped boots, 1 still alive, RSS flat at
   738-741 MB), and a strong registry would pin it, so a guard that never calls
   closeReplays keeps exactly its old footprint. */
const BOOTED = [];

/**
 * Close every replay this process booted since the last call and has not
 * closed. Returns how many replays were booted since the last call (closed here,
 * closed by their guard, or already collected), so a loop can prove the
 * registry saw its boots. A close that throws is not swallowed (an instance that
 * cannot be closed is the leak this exists to end): every other replay is still
 * closed, then the first error is thrown.
 */
export async function closeReplays() {
  const seen = BOOTED.splice(0);
  let first = null;
  for (const ref of seen) {
    const d = ref.deref();
    if (!d || d.closed) continue;
    try { await d.close(); } catch (err) { first = first || err; }
  }
  if (first) { const e = new Error('closeReplays: a replay would not close: ' + (first.message || first)); e.harness = true; throw e; }
  return seen.length;
}

/**
 * Apply the whole chain to a fresh in-process PostgreSQL.
 *
 * @param {object}  [opts]
 * @param {Map<string,[string,string][]>} [opts.patches] filename -> [[find,replace]]
 *        applied to that file's TEXT before execution. Every anchor must match
 *        EXACTLY ONCE and must change the text, or this throws — a planted bug
 *        that was never planted is decoration. Used by the mutation proof.
 * @param {boolean} [opts.tolerant] collect failures instead of throwing on the
 *        first one, so a diagnostic run reports the whole cascade.
 * @param {Map<string,string>} [opts.seedBefore] filename -> SQL executed
 *        IMMEDIATELY BEFORE that migration is applied, against the database the
 *        chain has built so far. It exists for ONE job: putting rows a real
 *        database would hold in front of a migration's self-check, so a block
 *        that reaches past its own probe rows is VISIBLE to a credential-free
 *        replay. (2026-09-20: a self-check pruned every player's player_ledger
 *        and schema-drift was green, because the replay's journal contained
 *        nothing but the block's own fixture.) A seeded file is treated exactly
 *        like a patched one for the snapshot prefix, so the seed always lands
 *        BEFORE its file runs and never inside the cached prefix.
 * @param {string}  [opts.upTo] STOP after applying this migration filename
 *        (inclusive). A batch's own guard uses this to validate the database as
 *        of ITS migration, isolated from a LATER GLOBAL batch that would mask its
 *        effect — e.g. 2026-08-16-client-write-grant-sweep-5.sql revokes MAINTAIN
 *        schema-wide, which would silently correct (and hide) a MAINTAIN-left-
 *        behind mutation planted in batch 2/3/4. Throws if the name is not in the
 *        chain, so a stale upTo cannot silently boot the whole thing.
 * @param {string}  [opts.fullChain] the REASON a patched (mutant) replay must run
 *        past its own file — only when a LATER file is the thing meant to catch
 *        the mutant, by name. Mutually exclusive with upTo. See replayScopeError.
 * @param {boolean} [opts.liveCalendar] keep the live events' switches as the
 *        chain left them (armed: 2027-05-14-arm-switches.sql), so the calendar's
 *        windows run on the wall clock. Default false: quietCalendar below.
 * @param {boolean} [opts.raw] hand back the chain end exactly as the files left
 *        it: none of the harness switches below.
 *        For tests/schema-drift.mjs's second apply, which compares the chain end
 *        with itself after the staged tail runs again.
 * @param {Function} [opts.onStep] bootChain's: called after each step this replay applies itself.
 * @returns {Promise<{db:any, applied:string[], failures:{file:string,error:string}[],
 *          cache:{restoredAt:number, of:number}}>}  cache: the steps restored from a
 *          snapshot (0 = a cold replay) out of the steps applied.
 */
export async function bootReplay({ patches, seedBefore, tolerant = false, upTo, fullChain,
                                   sessionTimeZone = 'UTC', keepClosed = false, liveCalendar = false, raw = false, onStep } = {}) {
  const scopeErr = replayScopeError({ patches, upTo, fullChain });
  if (scopeErr) { const e = new Error(scopeErr); e.harness = true; e.replayScope = true; throw e; }
  let PGlite;
  try { ({ PGlite } = await import('@electric-sql/pglite')); }
  catch {
    const e = new Error(
      '@electric-sql/pglite is not installed. This guard rebuilds a real\n'
      + '  PostgreSQL from the repo; without it there is nothing to assert against\n'
      + '  and a "pass" would be meaningless.  npm i -D @electric-sql/pglite');
    e.harness = true; throw e;
  }

  const files = await chainFiles();
  if (upTo === LAST_PATCHED) {
    /* The common scope: stop at the newest file this replay patches. With no
       patch at all (a guard's plain run through the same call) it is the whole
       chain, exactly as if upTo had not been passed. */
    const order = files.map(([n]) => n);
    const patched = patches ? [...patches.keys()].filter((k) => (patches.get(k) || []).length) : [];
    upTo = patched.length ? patched.reduce((a, b) => (order.indexOf(a) >= order.indexOf(b) ? a : b)) : undefined;
  }
  /* The scope's own control (see replayScopeError). Diagnostic only; unset in CI. */
  /* HR_MUTANT_CONTROL=1 is tests/mutant-control.mjs's switch: plant NOTHING,
     keep every scope, so an arm that still reads "caught" is caught by
     something other than its mutant. Same effect as =scoped for SQL patches;
     guards with JS mutants honour it in their own loaders. */
  if (process.env.HR_REPLAY_SCOPE_CONTROL === 'scoped' || process.env.HR_MUTANT_CONTROL) patches = undefined;
  if (process.env.HR_REPLAY_SCOPE_CONTROL === 'full') { patches = undefined; upTo = undefined; }
  const sources = new Map();
  for (const [name, path] of files) {
    // LF in memory only — the migrations are checked in with CRLF on Windows
    // and patch anchors are written with LF.
    sources.set(name, (await readFile(path, 'utf8')).replace(/\r\n/g, '\n'));
  }

  if (patches) {
    for (const [name, list] of patches) {
      let sql = sources.get(name);
      if (sql === undefined) {
        const e = new Error(`patch names a file not in the chain: "${name}"`);
        e.harness = true; throw e;
      }
      for (const [find, replace] of list) {
        const n = sql.split(find).length - 1;
        if (n !== 1) {
          const e = new Error(
            `patch anchor matched ${n} times in ${name} (need exactly 1).\n`
            + '  The migration text has moved. Fix the anchor rather than letting the\n'
            + '  mutation silently no-op.');
          e.harness = true; throw e;
        }
        // () => replace, NOT replace. A STRING replacement is interpreted:
        // `$$` in it means a literal `$`, and `$&`/`$1` mean matched text. Every
        // PL/pgSQL body in this repo is dollar-quoted, so a string replacement
        // silently turned `do $$` into `do $` and the mutation became a SYNTAX
        // ERROR — which the harness then reported as "caught via replay",
        // because a file that fails to apply looks the same either way.
        // Measured 2026-08-30: `weaken_rls` had been passing on
        // `syntax error at or near "$"` instead of on the RLS defect it plants.
        // A function replacement disables all `$` semantics. The assertion below
        // cannot see this class — the text DID change — so it is not a backstop.
        const after = sql.replace(find, () => replace);
        if (after === sql) {
          const e = new Error(`patch on ${name} produced identical SQL`);
          e.harness = true; throw e;
        }
        if (replace.includes('$') && !after.includes(replace)) {
          // The replacement went in mangled. Only reachable if the escaping
          // above regresses; a planted defect that is not the defect is the
          // exact failure this whole file exists to prevent.
          const e = new Error(
            `patch on ${name} did not land verbatim — the replacement was rewritten\n`
            + '  on the way in (check for `$` escaping in String.replace).');
          e.harness = true; throw e;
        }
        sql = after;
      }
      sources.set(name, sql);
    }
  }

  if (seedBefore) {
    for (const name of seedBefore.keys()) {
      if (!files.some(([n]) => n === name)) {
        const e = new Error(`seedBefore names a file not in the chain: "${name}"`);
        e.harness = true; throw e;
      }
    }
  }

  if (upTo !== undefined && !files.some(([name]) => name === upTo)) {
    const e = new Error(`bootReplay upTo names a file not in the chain: "${upTo}"`);
    e.harness = true; throw e;
  }

  const gucs = Object.entries((await manifest()).gucs || {}).filter(([k]) => !k.startsWith('_'));
  const fixture = await readFile(join(ROOT, 'tests', 'sql', 'pglite-fixture.sql'), 'utf8');
  // set_config(..., false) is SESSION state and is NOT inside a data-directory
  // snapshot. It runs on every boot, cached or not.
  const session = async (d) => {
    // TIME ZONE FIRST, BEFORE THE GUCS. PGlite inherits the MACHINE's zone, so
    // every `timestamptz` the replay renders comes out in it — and TZ in the
    // environment does not reach it. Production is UTC, and the combat driver's
    // seed label is the SERVER's own rendering of the window start
    // (`rosterWatermarkText`, Security T-2/S-3: a Date or the driver's text is
    // the thing that must never spell it). So a Coordinator on Chicago time read
    // `…T00:22:02.413-06:00` off the envelope and world-tick-hydration threw,
    // on code that is correct in production. Pinning the session to UTC makes
    // the replay render what the server renders, on any machine.
    await d.exec(`set time zone '${String(sessionTimeZone).replace(/'/g, "''")}'`);
    for (const [k, v] of gucs) {
      await d.exec(`select set_config('${k.replace(/'/g, "''")}','${String(v).replace(/'/g, "''")}',false)`);
    }
  };

  // ── THE SNAPSHOT CHAIN (tests/pglite-template.mjs bootChain) ─────────────
  // Every prefix of the chain has its own key: the exact TEXT of every step in
  // it, a step being its seed (if any) and its SQL. A run restores the longest
  // prefix a snapshot exists for and applies only the steps after it, so a new
  // migration costs one restore and one file, and a seeded chain (the
  // bystanders) caches like any other. A patched (mutant) step ends the
  // snapshot this run takes, and that one lives in memory only, as before.
  // `tolerant` opts out: that mode exists to REPORT a cascade of apply
  // failures, and a prefix that is skipped is a cascade nobody sees.
  const order = files.map(([n]) => n);
  const stopAt = upTo !== undefined ? order.indexOf(upTo) + 1 : files.length;
  const patchedNames = patches ? [...patches.keys()].filter((k) => (patches.get(k) || []).length) : [];
  /* A FAULT PLANTED IN THE FILE ITSELF (plantedEnv): the child that replays it sees one changed text and no patch, so it kept a 60 to 90 MB copy of its
     broken database at every checkpoint and at the end. Two faults filled the 600 MB and pushed out what every other test restores, so the
     next fault began from nothing: 17 faults took over 90 minutes beside two other tests (look 53184870241). Named, nothing past it is kept. */
  const planted = process.env[PLANTED] || '';
  if (planted && !order.includes(planted)) { const e = new Error(`${PLANTED} names a file not in the chain: "${planted}"`); e.harness = true; throw e; }
  if (planted) patchedNames.push(planted);
  const firstPatched = patchedNames.length ? Math.min(...patchedNames.map((n) => order.indexOf(n))) : files.length;
  const applied = [];
  const failures = [];
  // Closed once the tail is applied — see bootTemplated's timer note.
  let endCapture = () => 0;

  /* THE CLOCK SEAM (tests/_utc-clock-shim.mjs). A no-op unless that preload is
     loaded: it pins the database clock so file i of the chain begins its
     transaction at a chosen, load-independent instant. Called AFTER any seed and
     immediately before the file's own `begin`, so no file is ever applied on the
     real clock under the shim. */
  const fileIndex = new Map(files.map(([n], i) => [n, i]));
  const pinClock = (name) => {
    if (typeof globalThis.__HR_CLOCK_PIN__ === 'function') globalThis.__HR_CLOCK_PIN__(fileIndex.get(name), name);
  };

  // Wrapped, because that is how a file is applied on this project: atomically.
  // A self-check `raise` must abort the whole file, not leave half installed.
  // The seed is its OWN transaction, committed before the file runs: a seed
  // folded into the file's transaction would roll back with a failed apply and
  // the row it planted would vanish along with the evidence.
  const applyStep = async (d, i) => {
    const [name] = files[i];
    try {
      if (seedBefore && seedBefore.has(name)) await d.exec(seedBefore.get(name));
      pinClock(name);
      await d.exec(`begin;\n${sources.get(name)}\ncommit;`);
      applied.push(name);
    } catch (err) {
      await d.exec('rollback').catch(() => {});
      const rec = { file: name, error: String(err && err.message || err).split('\n')[0] };
      failures.push(rec);
      if (tolerant) return;
      const e = new Error(
        `THE REPO CANNOT REBUILD THE DATABASE.\n`
        + `  ${name} failed to apply: ${rec.error}\n`
        + '  A file that cannot replay is a hole in disaster recovery, not a test\n'
        + '  failure. Run  node tests/schema-replay.mjs --list  for the full cascade.');
      e.replay = true; e.failures = failures; throw e;
    }
  };
  const build0 = async (d) => { await d.exec(fixture); await d.exec(SCAFFOLD); };

  let db;
  let restoredAt = 0;
  if (!tolerant && stopAt >= MIN_PREFIX_FILES) {
    const boot = await bootChain({
      PGlite,
      baseParts: ['schema-replay', fixture, SCAFFOLD, gucs.map(([k, v]) => `${k}=${v}`).join(';')],
      steps: files.map(([name]) => ({
        name,
        text: `${seedBefore && seedBefore.has(name) ? seedBefore.get(name) : ''}\u0000${sources.get(name)}`,
      })),
      stopAt,
      firstPatched,
      keepPrefix: !!planted,
      session,
      build0,
      applyStep,
      onStep,
      onBoot: (d) => { db = d; BOOTED.push(new WeakRef(d)); },   // before anything can throw: closeReplays closes a failed boot too
    });
    db = boot.db;
    restoredAt = boot.restoredAt;
    endCapture = boot.endCapture || (() => 0);
    // The restored steps were applied by the run that took the snapshot.
    applied.unshift(...order.slice(0, restoredAt));
  } else {
    db = await PGlite.create();
    BOOTED.push(new WeakRef(db));
    await session(db);
    await build0(db);
    for (let i = 0; i < stopAt; i++) await applyStep(db, i);
  }
  // BEFORE endCapture: a timer PGlite starts during these statements must be
  // unref'd with the rest of the boot's, or it outlives the guard and Windows
  // libuv asserts at process.exit (measured 2026-10-14).
  if (!raw) {
    if (!keepClosed) await openTheGame(db);
    await premiumPerCharacter(db);
    await fixtureHeroDoor(db);
    await openRequestBudget(db);
    if (!liveCalendar) await quietCalendar(db);
  }
  endCapture();
  return { db, applied, failures, cache: { restoredAt, of: stopAt } };
}

/* CLOSED MODE (supabase/migrations/2026-10-21-closed-mode.sql) lands the game
   CLOSED: only allowlisted accounts pass hr_rpc_gate / hr_rate_gate / the RLS
   restrictive policies. Every replay guard plays the GAME with fixture accounts
   that are on no allowlist, so after the chain the harness runs the one UPDATE
   an operator runs to open the game. It changes no schema object (the inventory
   and the fingerprint are names) and no row count. Closed mode itself is proven
   by tests/closed-rebuild.mjs, which boots upTo the file BEFORE it and applies
   it itself, so it never passes through this switch; a guard that needs the
   closed state passes keepClosed: true. Measured 2026-10-14: without this,
   market-intent (every guard driving the engine as a fixture player) read
   rate_limited from hr_rate_gate on its first call. */
async function openTheGame(db) {
  await db.exec(`do $open$ begin
    if to_regclass('public.hr_flags') is not null then
      update public.hr_flags set enabled = false where key = 'closed_mode' and enabled;
    end if;
  end $open$;`);
}

/* BETA PREMIUM (supabase/migrations/2026-12-17-beta-premium.sql) lands every
   character premium. The replay guards prove the PER-CHARACTER rules (a free
   hero rests to 8 h, reads the basic analyzer, is refused the login reward and
   premium outfits), so after the chain the harness turns the switch off, as the
   EA wipe will. No schema object or row count moves. The switch itself is
   proven by its own §4 and by tests/hunt-sessions-settle.mjs BETA, which turns
   it on inside its transaction. */
async function premiumPerCharacter(db) {
  await db.exec(`do $beta$ begin
    if to_regclass('public.hr_flags') is not null then
      update public.hr_flags set enabled = false where key = 'beta_premium' and enabled;
    end if;
  end $beta$;`);
}

/* THE FIXTURES' HERO DOOR (supabase/migrations/1345-hero-slots-recruits.sql) takes hr_create_character, the hero with no
   name, from players. About 120 guards make their fixture heroes through it, many as the signed-in role, so after the chain
   the harness gives it back with its baseline row (hr_assert_grant_hygiene reads that). Production's shut door is proven on
   a `raw` boot, which skips every switch here: tests/prelaunch-server.mjs PS-HERO. */
async function fixtureHeroDoor(db) {
  await db.exec(`do $door$ begin
    if to_regclass('public.hr_gm_wall_allow') is not null and not has_function_privilege('authenticated', 'public.hr_create_character(integer)', 'execute') then
      grant execute on function public.hr_create_character(integer) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note)
        values ('hr_create_character', 'p_slot integer', 'authenticated', 'test harness only') on conflict do nothing;
      insert into public.hr_gm_wall_allow (rpc, why) values ('hr_create_character', 'test harness only') on conflict do nothing;
    end if;
  end $door$;`);
}

/* THE REQUEST BUDGET (supabase/migrations/3111-request-budget.sql) counts an account's requests by the minute on the server's clock. A guard
   that plays hours through the REST shim in seconds would run out of it, and a slow machine would not, so the harness turns its dial up. The
   budget itself is proven at its shipped size by tests/request-budget.mjs, which sets the dial back. */
async function openRequestBudget(db) {
  await db.exec(`do $budget$ begin
    if to_regclass('public.hr_call_config') is not null then
      update public.hr_call_config set calls_per_minute = 1000000;
    end if;
  end $budget$;`);
}

/* THE LIVE CALENDAR (2027-05-14-arm-switches.sql arms the live events for
   everyone). An event is live when its catalogue window holds the SERVER
   INSTANT, and PGlite's now() is this machine's wall clock: armed, a guard
   that reads Level XP or a Call out fee would read one number on a Wednesday
   evening (Open Halls) or a bonus weekend and another on a Tuesday, a red that
   comes and goes with the calendar. So after the chain the harness turns every
   event TYPE's switch back off (the switches the catalogue names, so a new
   type is covered by its row), as every guard was written against. Moves one
   column of a few rows: no schema object, no row count. The events are proven
   by their own: the arm's §2, tests/live-events.mjs (which sets its own
   windows and switches) and tests/arm-switches.mjs, which boot with
   `liveCalendar: true`; so does the QA world (tools/qa/local-world.mjs serve /
   smoke), which plays the calendar production plays. */
async function quietCalendar(db) {
  await db.exec(`do $cal$ begin
    if to_regclass('public.hr_live_event_types') is not null and to_regclass('public.hr_feature_switches') is not null then
      update public.hr_feature_switches f set scope = 'off', accounts = '{}'
       where f.scope <> 'off' and f.switch_id in (select t.switch_id from public.hr_live_event_types t);
    end if;
  end $cal$;`);
}

// ── The inventory: what a rebuilt database actually contains ───────────────
// Every field is a SORTED list of NAMES, so a diff names the object rather than
// reporting "count changed from 71 to 70" and leaving someone to find it.
export const QUERIES = {
  relations: `select c.relkind::text||' '||c.relname::text as nm
                from pg_class c join pg_namespace n on n.oid=c.relnamespace
               where n.nspname='public' and c.relkind in ('r','v','m','S') order by 1`,
  functions: `select p.proname::text||'('||pg_get_function_identity_arguments(p.oid)||')' as nm
                from pg_proc p join pg_namespace n on n.oid=p.pronamespace
               where n.nspname='public' order by 1`,
  policies:  `select tablename||' :: '||policyname as nm
                from pg_policies where schemaname='public' order by 1`,
  indexes:   `select indexname::text as nm from pg_indexes where schemaname='public' order by 1`,
  triggers:  `select c.relname::text||' :: '||t.tgname::text as nm
                from pg_trigger t join pg_class c on c.oid=t.tgrelid
                join pg_namespace n on n.oid=c.relnamespace
               where n.nspname='public' and not t.tgisinternal order by 1`,
  // contype <> 'n': PG18 catalogues NOT NULL as a constraint row, PG17 does not.
  // Including them would diff 484 against 164 on a version difference alone.
  constraints: `select c.relname::text||' :: '||co.conname::text as nm
                  from pg_constraint co
                  join pg_class c on c.oid=co.conrelid
                  join pg_namespace n on n.oid=co.connamespace
                 where n.nspname='public' and co.contype <> 'n' order by 1`,

  // ── COLUMNS. Added 2026-08-14 because the name-only inventory above REPORTED
  // game_saves AND game_events AS IDENTICAL between the repo and production
  // while production had event_type/occurred_at and the repo had kind/created_at,
  // and while production keyed game_saves on (id) and the repo on (user_id,slot).
  // A constraint keeps its NAME when the column beneath it changes, so
  // game_events_pkey, game_events_user_id_fkey and game_events_retention_idx all
  // matched across a total divergence. An inventory of names is an assertion that
  // asserts almost nothing about a table; this is the field that gives it teeth.
  columns: `select c.relname::text||'.'||a.attname::text||' '
                   ||format_type(a.atttypid, a.atttypmod)
                   ||case when a.attnotnull then ' NOT NULL' else '' end
                   ||case when a.attgenerated <> '' then ' GENERATED' else '' end as nm
              from pg_attribute a
              join pg_class c on c.oid = a.attrelid
              join pg_namespace n on n.oid = c.relnamespace
             where n.nspname='public' and c.relkind in ('r','v','m')
               and a.attnum > 0 and not a.attisdropped order by 1`,

  // ── RLS STATE. Added 2026-08-14 after the mutation proof caught the guard
  // missing: `--mutate weaken_rls` stripped `enable row level security` from a
  // reconstructed table and NOTHING noticed, because the fingerprint recorded
  // which tables and policies exist but never whether RLS was actually ON. A
  // table with policies and RLS disabled reads as fully protected in every
  // other category here while being world-open — the worst possible defect to
  // be blind to, on a database that is about to be the only copy of every
  // player's progression.
  rls: `select c.relname::text||' rls='||c.relrowsecurity::text
                ||' force='||c.relforcerowsecurity::text as nm
          from pg_class c join pg_namespace n on n.oid=c.relnamespace
         where n.nspname='public' and c.relkind='r' order by 1`,

  // Event triggers are NOT in the `public` schema — they are cluster-scoped — so
  // every other category here is blind to them. `ensure_rls` (the DDL trigger
  // that enables RLS on every new public table) lived in production and in no
  // file, and nothing in this repo could have noticed. Platform-owned triggers
  // (supabase_admin) are excluded; only ones this project owns are our problem.
  event_triggers: `select et.evtname::text||' on '||et.evtevent::text as nm
                     from pg_event_trigger et
                    where pg_get_userbyid(et.evtowner) not in ('supabase_admin')
                    order by 1`,
};

export const CATEGORIES = Object.keys(QUERIES);

/** @returns {Promise<Record<string,string[]>>} */
export async function inventory(db) {
  const out = {};
  for (const [k, sql] of Object.entries(QUERIES)) {
    out[k] = (await db.query(sql)).rows.map((r) => r.nm);
  }
  return out;
}

// ── CLI: diagnostics ───────────────────────────────────────────────────────
if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  const run = async () => {
    if (argv.includes('--list')) {
      const { applied, failures } = await bootReplay({ tolerant: true });
      const files = await chainFiles();
      for (const [name] of files) {
        const bad = failures.find((f) => f.file === name);
        console.log(bad ? `FAIL  ${name}\n        ${bad.error}` : `ok    ${name}`);
      }
      console.log(`\n${applied.length}/${files.length} applied`);
      for (const [f, why] of Object.entries((await manifest()).excluded || {})) {
        console.log(`skip  ${f}\n        ${why}`);
      }
      process.exit(failures.length ? 1 : 0);
    }
    const { db } = await bootReplay();
    const inv = await inventory(db);
    if (argv.includes('--json')) console.log(JSON.stringify(inv, null, 1));
    else for (const k of CATEGORIES) console.log(`${k.padEnd(12)} ${inv[k].length}`);
    process.exit(0);
  };
  run().catch((e) => {
    console.error(e.message);
    process.exit(e.harness ? 2 : 1);
  });
}
