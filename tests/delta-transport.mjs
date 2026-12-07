#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/delta-transport.mjs — THE DELTA MUST REACH hr_apply AS A jsonb OBJECT.
//
// ── THE BUG THIS EXISTS FOR (P0, found 2026-08-15 by Tyler, in production) ──
// `hr_apply` had NEVER successfully applied a delta through the Edge Function.
// Every call answered:
//
//     HTTP 409  error:"bad_delta"  stage:"switch"
//
// which is hr_apply's FIRST guard: `jsonb_typeof(p_delta) <> 'object'`.
//
// THE MECHANISM, confirmed at the driver's source and reproduced below:
// postgres.js is configured `prepare: false` (mandatory in transaction pooler
// mode — a named prepared statement outlives the transaction that created it
// but not the backend). With `prepare:false`, `Connection.toBuffer` always
// takes the DESCRIBE-FIRST path: Parse with an UNSPECIFIED parameter type,
// Describe, wait. Postgres replies with a ParameterDescription carrying the
// type it RESOLVED from context — 3802 (jsonb) for `$5::jsonb` — and
// `ParameterDescription()` writes that into `query.statement.types` before
// Bind runs. `Bind()` then looks the type up in `options.serializers`, where
// 3802 maps to `JSON.stringify` (src/types.js, `types.json.from = [114, 3802]`).
// The delta was ALREADY `JSON.stringify`d at the call site, so it is encoded a
// SECOND time and arrives as a jsonb STRING SCALAR. `bad_delta`, every time,
// from the first deploy.
//
// THE FIX is one cast: `::text::jsonb`. Postgres then describes the parameter
// as text (25), whose serializer is `x => '' + x` — a passthrough — and the SQL
// cast does the parse. It is correct under BOTH driver typings, because an
// unspecified type (0) is a passthrough too; binding the raw object instead
// would work only while the driver keeps resolving the type to jsonb.
//
// ── WHY THIS FILE HAD TO BE WRITTEN, WHICH IS THE MORE IMPORTANT HALF ───────
// `tests/activity-intent.mjs` drives THE SAME MODULE BYTES that deploy — which
// is right, and it has caught real bugs — but it injects a **PGlite** `exec`
// (`db.query(text, params)`), while production runs **postgres.js +
// `tx.unsafe`**. Same bytes, different TRANSPORT, and the bug was in the
// transport. 27 mutations all passed against code that had never once worked.
// Instance #18 of the assertion-that-asserts-nothing family.
//
// So this guard changes exactly one thing about that harness: the wire. PGlite
// is exposed over the real PostgreSQL wire protocol
// (`@electric-sql/pglite-socket`) and the REAL `postgres@3.4.5` driver — the
// same version index.ts imports as `npm:postgres@3.4.5` — connects to it with
// the SAME pool options the Edge Function uses. The `exec` seam is a copy of
// index.ts:256-260 in behaviour, and `runSetActivity` is imported off disk.
// Nothing about the delta's journey is modelled.
//
// ── WHAT IT PROVES ─────────────────────────────────────────────────────────
//   T0  CONTROL — the double-encode is still observable with this driver. If a
//       pre-stringified JSON bound into a bare `$1::jsonb` no longer comes back
//       as a jsonb `string`, this guard can no longer see the production
//       failure and every assertion below it is vacuous. That is a FAILURE, not
//       a pass.
//   T1  index.ts — Node cannot import a Deno .ts file, so the cast is read out
//       of its BYTES and then EXECUTED through a real postgres.js tagged
//       template. Both halves matter: the byte read pins the shipped file, the
//       execution proves the shape actually survives the driver.
//   T2  index.ts and set-activity.js use the SAME shape. Two call sites that
//       disagree is how one of them rots unobserved.
//   T3  END TO END — the real `runSetActivity`, over the real driver, against
//       the real `hr_apply` from the real migration chain. Under today's
//       (unfixed) code this returns the verbatim production answer:
//       409 / bad_delta / stage "switch".
//   T4  The guard names the right enemy: hr_apply's first refusal really is
//       `jsonb_typeof(p_delta) <> 'object'`, read from the migration.
//   T5  The driver exercised here IS the driver index.ts deploys, read from its
//       own `npm:postgres@X` specifier. A version-specific claim proven against
//       a different version is the adjacent-proof failure, not a result.
//   T6  EVERY apply site in the payload, not the two this file knows by name.
//       T1/T2 grade two paths spelled as literals here, so the third call site —
//       the one a future verb adds — is exactly the site they cannot see, and it
//       would be written by copying one of the two that predate the fix. T6
//       walks the whole deployed directory, finds each `public.hr_apply(...)` by
//       balanced parens, and requires `::text::jsonb` on its last argument. Its
//       mutation PLANTS a new file rather than editing an old one, because a
//       mutation that edits a file T1/T2 already read proves nothing about T6.
//   T7  (retired with the claim_reward verb, closed rebuild lane C2: the verb
//       and claim-reward.js were deleted outright.)
//   T10 NO TYPE DISCOVERY (lane/c-settle-cost, 2026-10-28): the pool options
//       this harness runs are READ OUT OF index.ts and carry `fetch_types:
//       false`; every scalar type the payload reads parses identically with and
//       without discovery, side by side on the real driver; no payload SQL binds
//       a JS array into an array-typed parameter (a control proves the driver
//       would send `a,b`); tick.js's gather seed ladder runs on the deployed
//       driver and answers each label's own seed.
//   T9  PRECONDITION — THE CHAIN MUST BE PROD-SHAPED FOR `SEED_SQL`, asserted
//       before the socket server starts and with the function names READ OUT OF
//       set-activity.js. It exists because over pglite-socket a SQL error closes
//       the connection instead of returning one, so a function the chain does
//       not define reads as `harness/runtime failure: write CONNECTION_CLOSED`
//       — no test named, no statement named. That was b532's CI red for two
//       days, diagnosed as a memory leak. This file now boots the WHOLE apply
//       order (tests/schema-apply-order.json) and T9 says so by name.
//
// ── WHAT IT DOES NOT PROVE ─────────────────────────────────────────────────
//   · The SUPABASE POOLER. pgbouncer sits between the Edge Function and
//     Postgres in production and is not modelled here. It does not re-encode
//     parameters — it forwards the extended-protocol messages — but that is
//     reasoning, not measurement, and it is stated as such.
//   · THE 42883 FALLBACK LADDERS in set-activity.js / index.ts. They are
//     UNREACHABLE on this wire (see the seam note in T3) and nothing here
//     claims them; tests/activity-intent.mjs's PGlite `exec` is where a
//     catchable `undefined_function` exists at all.
//   · JWT, CORS, RLS, true concurrency. Owned by other guards.
//
// ── USAGE ───────────────────────────────────────────────────────────────
//   node tests/delta-transport.mjs               clean run
//   node tests/delta-transport.mjs --list        the mutation catalogue
//   node tests/delta-transport.mjs --selftest    every mutation must be CAUGHT
//   node tests/delta-transport.mjs --mutate=<id>
// A mutation nothing catches is reported as SLIPPED and exits 1.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-2, step "Delta transport — mutation proof (every apply site, every jsonb argument)"):
//  TWO MORE PROOFS ADOPTED (b569), both RED on origin/main and registered
//  nowhere (plain runs are in run-smoke). delta-transport --selftest died as
//  a HARNESS error: hr_tick_settle grew a 10th argument, so the tick-fence
//  anchor matched nothing — and T6 only graded the LAST argument, which is
//  no longer the delta; it now grades every bound jsonb argument.
//  skill-row-upsert --mutate: M2/M3 SLIPPED (they edited a body later
//  restated and patched forward) and M1 "caught" only a chain that would
//  not apply; M1-M3 now plant into the FINAL hr_apply after the replay.
//  Measured locally: 34 s and ~100 s.
// ════════════════════════════════════════════════════════════════════════

import { readFile, readdir, cp, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { bootReplay, ROOT } from './schema-replay.mjs';
/* The fuel runs left with the old skill (lane/cloud-retire-flame-skill); the artisan path is inert machinery until its own
   retirement, driven here by the fixture rows planted in the replayed catalogue and the loaded edge (tests/_fuel-runs.mjs). */
import { plantFuelRuns, plantEdgeDir, FIXTURE_FUEL_RUNS } from './_fuel-runs.mjs';
import { isMain as isEntryModule } from './_is-main.mjs';

const MIG = (f) => join(ROOT, 'supabase', 'migrations', f);
const FN = (f) => join(ROOT, 'supabase', 'functions', 'hr-accrue', f);

/* ── THE CHAIN: tests/schema-apply-order.json, WHOLE, NOT A HAND-PICKED SET ──
   This file used to append a 13-entry EXTRA list to the clan chain — the same
   literal tests/activity-intent.mjs keeps, copied here so that file's ordering
   could not silently change this one's. That was right about ORDER and wrong
   about COVERAGE, and b532 is the bill: the list ended at 2026-08-16, while
   `SEED_SQL` in set-activity.js grew a call to `hr_perks_of` (b349) and then to
   `hr_attended_kills` (b502). Neither function existed in the chain, and over
   pglite-socket that absence is not a 42883 the module's fallback ladder can
   catch — it is a CLOSED SOCKET (see the T3 seam note), reported for two days
   as a memory leak.

   A hand-maintained subset can only ever describe the database on the day it
   was written, and the transitive dependency closure of the attended read is
   ~135 of the 162 files in the manifest — so re-deriving it here would be the
   second copy of the apply order that tests/schema-replay.mjs's header was
   written about ("the order needed to rebuild the database was written down
   NOWHERE: two test files each held a hand-maintained const array covering a
   different subset"). `bootReplay()` replays the MANIFEST, which is the single
   source of that order, is reconciled against the directory on every boot, and
   is snapshot-cached, so this guard now runs against the shape production has
   and stays that shape as migrations land. T9 below is the assertion that says
   so out loud, by name, before the wire is opened. */

const UID = '00000000-0000-4000-b7d1-000000000001';
/* T8's account. A SECOND USER rather than a second slot on the first one:
   2026-09-08-hero-slot-buy.sql made slot > 0 an entitlement (`slot_not_owned`),
   so a fixture that creates slot 1 out of nothing describes a character no
   player can have. See the note at T8. */
const UID_T8 = '00000000-0000-4000-b7d1-000000000002';

const FIXTURE = `
insert into auth.users (id) values ('${UID}'), ('${UID_T8}') on conflict (id) do nothing;
create or replace function public.__b7d1_create(p_uid uuid, p_slot int)
returns jsonb language plpgsql as $$
declare v jsonb;
begin
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  v := public.hr_create_character(p_slot);
  perform set_config('request.jwt.claim.sub', '', true);
  return v;
end $$;
`;

/* ── THE MUTATION CATALOGUE ─────────────────────────────────────────────────
   The first two entries reinstate the P0 exactly as it shipped. `--selftest`
   demands each one turns the run RED; a guard that cannot demonstrate it sees
   the bug it was written for is decoration, and this whole file exists because
   a 27-mutation suite was decoration for this defect.

   The third is a different shape: it does not edit a file, it PLANTS one. An
   `edit` mutation is caught by T1/T2 whether or not T6 works, so it could never
   show T6 sees anything — the fixture-that-cannot-fail trap this program has
   already paid for. Only a call site in a file no assertion names by hand
   distinguishes them. */
const MUTATIONS = {
  bare_jsonb_set_activity: {
    file: FN('set-activity.js'),
    why: 'set-activity.js binds the pre-stringified delta into a bare $5::jsonb — the shipped P0. '
       + 'postgres.js re-serialises it and hr_apply answers bad_delta.',
    find: '$4::uuid, $5::text::jsonb) as res',
    repl: '$4::uuid, $5::jsonb) as res',
  },
  bare_jsonb_index: {
    file: FN('index.ts'),
    why: 'index.ts binds the pre-stringified delta into a bare ::jsonb — the shipped P0 on the '
       + 'accrue verb, which is the one that pays the night.',
    /* ANCHORED ON `intentId`, THE POINTER'S OWN APPLY. index.ts carried TWO
       apply sites from b532 (the crew/rested standalone settle, keyed
       `wIntentId`, then the pointer's own apply) until the rested bank's settle
       left on 2026-11-21 (S-9 c); now the pointer's apply is the only one, and
       it is the site `deltaCastOf` reads — the FIRST in the file — which is
       what T1 executes and what T8 builds its apply from, so this arm turns
       those red rather than only T6. A site added later is graded by T6's
       census, which is precisely the class `third_apply_site` proves T6 sees. */
    find: '${intentId}::uuid, ${JSON.stringify(delta)}::text::jsonb) as res',
    repl: '${intentId}::uuid, ${JSON.stringify(delta)}::jsonb) as res',
  },
  third_apply_site: {
    /* How the P0 comes back: not by anyone un-fixing these two lines, but by the
       next verb copying the shape that predates the fix into a new file. */
    plant: 'burn-charge.js',
    why: 'a THIRD apply site enters the payload binding a pre-stringified delta into a bare '
       + '$5::jsonb, in a file T1/T2 do not know by name.',
    text: '// a future verb, written by copying the shape that shipped broken\n'
        + 'export const APPLY_SQL = `\n'
        + '  select public.hr_apply($1::uuid, $2::int, $3::bigint, $4::uuid, $5::jsonb) as res`;\n',
  },
  /* ── T8's mutation. A THIRD shape again: it edits neither the payload nor a
     file this harness reads into `src`, but a VENDORED CORE MODULE in the
     staged tree — because the thing T8 grades that nothing else does is the
     PRICING of the span, and the price lives in src/core, three directories
     above the payload.

     Halving the derived action interval is the single highest-leverage forgery
     available against a town night (the Hearth's fuel run since the one-town-work
     cut): `n = floor(sliceMs / stepMs)` makes the interval a DIVISOR, so 640 ms →
     320 ms doubles the bones burnt and doubles the XP with nothing else in the
     delta looking wrong. It stays clear of
     MIN_ACTION_MS (500), so the clamp cannot mask it, and it does not touch the
     transport at all — which is the point: T3/T7 and T1/T2/T6 all still pass
     under it. Only an INDEPENDENTLY transcribed expectation can see it. */
  /* ── T9's mutation. A FOURTH shape: it edits no file at all. It drops
     `hr_perks_of` from the booted database AFTER the chain has applied — a
     database one migration behind the payload, the configuration
     `collectCurrentWindow`'s 42883 ladder was written for. Over pglite-socket
     that ladder cannot run (a SQL error closes the connection), so without T9
     this arm reproduces b532 verbatim: `harness/runtime failure: write
     CONNECTION_CLOSED`, naming no test, no function and no file. CAUGHT here
     means the guard now says which function is missing and which migration
     defines it, before it opens the wire. (Until lane C2 the dropped function
     was hr_attended_kills; the hunt sessions retired it and SEED_SQL's call to
     it, so the mutant moved to the read SEED_SQL still makes.) */
  chain_missing_perks_of: {
    dropFn: 'public.hr_perks_of(uuid, int)',
    why: 'the booted chain lacks a function SEED_SQL calls — the b532 red, which over pglite-socket '
       + 'surfaces as CONNECTION_CLOSED instead of 42883 and names nothing.',
  },
  bare_jsonb_tick_fence: {
    /* The P0 came back on 2026-09-22 exactly as T6 predicted — in a file this
       guard did not name, calling a function T6 did not census. tick.js bound
       the world tick's pre-stringified fence delta into a bare `$9::jsonb`;
       hr_tick_settle's first guard answered bad_delta on the watermark probe,
       every fire, every character, and the first shadow window on production
       never opened (edge response: skipped:1, reasons {bad_delta:1}). */
    stagedFile: 'supabase/functions/hr-accrue/tick.js',
    why: 'tick.js binds the pre-stringified fence delta into a bare $9::jsonb — the shipped P0 on '
       + 'the WORLD TICK. hr_tick_settle answers bad_delta on the watermark probe and shadow '
       + 'parity never starts.',
    /* Re-anchored b569: hr_tick_settle grew a tenth argument ($10::text::jsonb), so
       the old anchor ending `$9::text::jsonb) as res'` matched nothing and the
       whole --selftest died as a HARNESS error — registered nowhere, so unseen. */
    find: "$8::uuid, $9::text::jsonb,'",
    repl: "$8::uuid, $9::jsonb,'",
  },
  /* ── T10's mutations (lane/c-settle-cost): the option itself, and the one array bind it made unsafe. */
  fetch_types_on: {
    file: FN('index.ts'),
    why: 'index.ts drops `fetch_types: false` — every new edge connection runs the driver\'s array-type '
       + 'discovery query again before its first statement (397k of them on live since 08-17).',
    find: '      fetch_types: false,\n',
    repl: '',
  },
  bare_array_param: {
    stagedFile: 'supabase/functions/hr-accrue/tick.js',
    why: 'tick.js binds the seed ladder into a bare `$3::text[]` again — with no type discovery the '
       + 'driver has no array serialiser and every tick settle is refused 22P02.',
    find: "  + ' from jsonb_array_elements_text($3::text::jsonb) with ordinality l(ts, ord)';",
    repl: "  + ' from unnest($3::text[]) with ordinality l(ts, ord)';",
  },
  fuel_interval_halved: {
    stagedFile: 'src/core/artisan-sim.js',
    why: 'the fuel run\'s action interval is derived at HALF its honest value — a night burns twice the '
       + 'bones and pays twice the XP, with a perfectly well-formed delta and a 200 from hr_apply.',
    find: '  return actionIntervalMs(skill, (recipe && recipe.ms) || 3000, { bonus: ctx && ctx.bonus });',
    repl: '  return 0.5 * actionIntervalMs(skill, (recipe && recipe.ms) || 3000, { bonus: ctx && ctx.bonus });',
  },
};

// ── args ────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const argOf = (n, d) => {
  const hit = argv.find((a) => a.startsWith(`--${n}=`));
  return hit === undefined ? d : hit.slice(n.length + 3);
};
const has = (n) => argv.includes(`--${n}`);

const problems = [];
class Red extends Error {}
function ok(cond, msg) { if (!cond) { problems.push(msg); throw new Red(msg); } }
function note(cond, msg) { if (!cond) problems.push(msg); }

function freePort() {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}

/* The delta the failure was found with: the shape `activityDelta` produces plus
   a value transfer, so a jsonb string scalar cannot be mistaken for anything
   benign. */
const PROBE_DELTA = { gold: 4, xp: { attack: 26 }, items: { rat_tail: 1 } };

/**
 * Read the sources under test, applying a mutation if one is named. JS/TS text
 * is returned; an importable copy of the whole function directory is produced
 * only when a JS module actually has to be mutated (Node cannot import a
 * string, and set-activity.js imports its siblings by relative path).
 */
async function loadSources(mutate) {
  const src = {
    index: (await readFile(FN('index.ts'), 'utf8')).replace(/\r\n/g, '\n'),
    setActivity: (await readFile(FN('set-activity.js'), 'utf8')).replace(/\r\n/g, '\n'),
    applyEngine: (await readFile(MIG('2026-08-11-apply-engine.sql'), 'utf8')).replace(/\r\n/g, '\n'),
  };
  let importDir = FN('');
  let tempBase = null;

  /** Copy the whole payload (and `src/`, which accrual.js reaches via
   *  ../../../) to the SAME depth under a temp root, so a mutated or planted
   *  module still resolves its siblings. */
  const stage = async () => {
    tempBase = await mkdtemp(join(tmpdir(), 'hr-b7d1-'));
    const dir = join(tempBase, 'supabase', 'functions', 'hr-accrue');
    await cp(FN(''), dir, { recursive: true });
    await cp(join(ROOT, 'src'), join(tempBase, 'src'), { recursive: true });
    return dir;
  };

  /* A mutation that edits a VENDORED CORE MODULE rather than a payload file.
     Nothing in `src` is re-read for it and no assertion above T8 changes: the
     staged copy of src/core is what the staged accrual.js imports (it reaches
     it by `../../../src/...`, which is why `stage()` copies both trees to the
     same relative depth), so only code that actually RUNS the engine can see
     it. That is exactly the coverage claim T8 makes. */
  if (mutate && MUTATIONS[mutate] && MUTATIONS[mutate].stagedFile) {
    const m = MUTATIONS[mutate];
    const dir = await stage();
    const target = join(tempBase, ...m.stagedFile.split('/'));
    const before = (await readFile(target, 'utf8')).replace(/\r\n/g, '\n');
    const n = before.split(m.find).length - 1;
    if (n !== 1) {
      const e = new Error(`mutation "${mutate}" anchor matched ${n} times (need exactly 1) in ${m.stagedFile}`);
      e.harness = true; throw e;
    }
    await writeFile(target, before.replace(m.find, m.repl), 'utf8');
    return { src, importDir: dir, tempBase };
  }

  /* A `dropFn` mutation changes no source at all — it removes a function from
     the booted DATABASE (see the catalogue entry and `run`). The payload is
     read and staged exactly as in a clean run, which is the point: the only
     difference between this arm and the control is the shape of the chain. */
  if (mutate && MUTATIONS[mutate] && MUTATIONS[mutate].dropFn) {
    return { src, importDir, tempBase };
  }

  if (mutate && MUTATIONS[mutate] && MUTATIONS[mutate].plant) {
    const m = MUTATIONS[mutate];
    const dir = await stage();
    await writeFile(join(dir, m.plant), m.text, 'utf8');
    /* The planted file is never imported — nothing must change about T1–T5, or
       a RED run would not tell us WHICH assertion did the catching. */
    return { src, importDir: dir, tempBase };
  }

  if (mutate) {
    const m = MUTATIONS[mutate];
    if (!m) { const e = new Error(`unknown mutation "${mutate}"`); e.harness = true; throw e; }
    /* file → the `src` key AND the on-disk basename, in one table, so adding a
       fourth mutable module is a row rather than a ternary that quietly routes
       an unknown file to set-activity.js and mutates the wrong bytes. */
    const FILE_KEYS = {
      [FN('index.ts')]: ['index', 'index.ts'],
      [FN('set-activity.js')]: ['setActivity', 'set-activity.js'],
    };
    const entry = FILE_KEYS[m.file];
    if (!entry) {
      const e = new Error(`mutation "${mutate}" names ${m.file}, which this harness does not read`);
      e.harness = true; throw e;
    }
    const [key, basename] = entry;
    const before = src[key];
    const n = before.split(m.find).length - 1;
    if (n !== 1) {
      const e = new Error(`mutation "${mutate}" anchor matched ${n} times (need exactly 1) in ${m.file}`);
      e.harness = true; throw e;
    }
    const after = before.replace(m.find, m.repl);
    if (after === before) {
      const e = new Error(`mutation "${mutate}" produced identical text`); e.harness = true; throw e;
    }
    src[key] = after;

    if (key !== 'index') {
      /* A .ts file is never imported here (Node cannot), so only the JS modules
         need a staged, importable copy. */
      const dir = await stage();
      await writeFile(join(dir, basename), after, 'utf8');
      importDir = dir;
    }
  }
  return { src, importDir, tempBase };
}

/** index.ts's postgres.js pool options, read out of its bytes: the object literal handed to
 *  `postgres(DB_URL, { ... })`. Literals and the `onnotice` arrow only; anything else is refused. */
function poolOptionsOf(text) {
  const m = /postgres\(DB_URL,\s*(\{[\s\S]*?\})\s*\)/.exec(text);
  if (!m) { const e = new Error('index.ts no longer constructs `postgres(DB_URL, { ... })` — T10 cannot read the pool options'); e.harness = true; throw e; }
  const body = m[1];
  if (!/^\{(\s*[a-z_]+:\s*(true|false|\d+|\(\) => \{\}),?)*\s*\}$/.test(body)) {
    const e = new Error(`index.ts's pool options are not plain literals: ${body.replace(/\s+/g, ' ')}`); e.harness = true; throw e;
  }
  return new Function(`return (${body});`)();
}

/** The cast applied to the delta argument of an `hr_apply(...)` call, read out
 *  of real source text. Returns e.g. '::text::jsonb'. */
function deltaCastOf(text, label) {
  const call = /public\.hr_apply\(([\s\S]{0,400}?)\)\s*as\s+res/.exec(text);
  if (!call) return { error: `${label}: no \`public.hr_apply(...) as res\` call found — this guard is `
    + 'pointed at a file that no longer contains the site it grades' };
  const args = call[1];
  const m = /(?:\$5|\$\{JSON\.stringify\(delta\)\})((?:::[a-z]+)+)\s*$/.exec(args.trim());
  if (!m) return { error: `${label}: could not read the cast on the delta argument of hr_apply — `
    + `the call reads \`${args.replace(/\s+/g, ' ').trim().slice(-90)}\``  };
  return { cast: m[1] };
}

/* ── T6's scanner ──────────────────────────────────────────────────────────
   Deliberately NOT a regex over the whole call. `hr_apply(...)` spans lines and
   its last argument can itself contain parentheses and braces
   (`${JSON.stringify(delta)}`), so the arguments are taken by balanced-paren
   scan and split on TOP-LEVEL commas only. A regex that got this subtly wrong
   would find zero sites and report GREEN — the exact failure this file exists
   to stop, so the "at least two sites" floor below is load-bearing. */

/** Every `public.hr_apply(...)` and `public.hr_tick_settle(...)` argument list
 *  in one file's text, as `{ fn, args }`. Both take the delta LAST and both open
 *  with `jsonb_typeof(p_delta) <> 'object' → bad_delta`, so both are the same
 *  transport hazard. The fence joined the census on 2026-09-22, after the world
 *  tick shipped the P0 through it (see `bare_jsonb_tick_fence`). */
function applyArgLists(text) {
  const out = [];
  const re = /public\.(hr_apply|hr_tick_settle)\s*\(/g;
  let m;
  while ((m = re.exec(text))) {
    let i = m.index + m[0].length, depth = 1;
    while (i < text.length && depth > 0) {
      const c = text[i];
      if (c === '(') depth++; else if (c === ')') depth--;
      i++;
    }
    out.push({ fn: m[1], args: depth === 0 ? text.slice(m.index + m[0].length, i - 1) : null });
  }
  return out;
}

/** Every top-level argument of an argument list, trimmed. */
function topArgs(args) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < args.length; i++) {
    const c = args[i];
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') depth--;
    else if (c === ',' && depth === 0) { out.push(args.slice(start, i).trim()); start = i + 1; }
  }
  out.push(args.slice(start).trim());
  return out;
}

/** The last top-level argument of an argument list — the delta. */
function lastArg(args) {
  let depth = 0, start = 0;
  for (let i = 0; i < args.length; i++) {
    const c = args[i];
    if (c === '(' || c === '{' || c === '[') depth++;
    else if (c === ')' || c === '}' || c === ']') depth--;
    else if (c === ',' && depth === 0) start = i + 1;
  }
  return args.slice(start).trim();
}

/** Which migration file DEFINES a given function, read off disk rather than
 *  remembered. Used only to make T9's refusal actionable: "hr_attended_kills is
 *  missing, and 2026-09-10-attended-loot-credit.sql is the file that creates
 *  it" is a fix; "CONNECTION_CLOSED" is an afternoon. */
async function definersOf(names) {
  const dir = join(ROOT, 'supabase', 'migrations');
  const out = new Map(names.map((n) => [n, []]));
  for (const f of (await readdir(dir)).filter((f) => f.endsWith('.sql'))) {
    const text = (await readFile(join(dir, f), 'utf8')).replace(/\r\n/g, '\n');
    for (const n of names) {
      if (new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+public\\.${n}\\s*\\(`, 'i').test(text)) {
        out.get(n).push(f);
      }
    }
  }
  return out;
}

/** Every .js/.ts/.mjs file in the deployed payload directory, recursively. */
async function payloadFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { out.push(...await payloadFiles(p)); continue; }
    if (/\.(js|mjs|ts)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** A real postgres.js tagged-template invocation built from a strings array we
 *  own — `sql(strings, ...args)` IS what the parser desugars a tagged template
 *  to, so this exercises `stringify()`/`handleValue()`, not `unsafe()`. */
function tagged(sql, parts, ...args) {
  const strings = parts.slice();
  strings.raw = parts.slice();
  return sql(strings, ...args);
}

async function run(mutate) {
  problems.length = 0;
  const { src, importDir, tempBase } = await loadSources(mutate);

  /* ── T5. THE DRIVER UNDER TEST MUST BE THE DRIVER IN PRODUCTION. ─────────
     This whole guard is a claim about ONE library's parameter binding. If the
     devDependency drifts away from the `npm:postgres@X` index.ts imports, the
     run still goes green while proving something about a driver nobody ships —
     the adjacent-proof failure this program has already paid for once (the
     local `deno bundle` that passed while the hosted bundler 400'd). Hence the
     EXACT pin in package.json, asserted here against the SHIPPED import
     specifier rather than against a second copy of the number. */
  {
    const want = (/from\s+'npm:postgres@([0-9.]+)'/.exec(src.index) || [])[1];
    note(!!want, 'T5: index.ts no longer imports `npm:postgres@<version>` — this guard cannot tell '
      + 'whether the driver it is exercising is the one that deploys');
    if (want) {
      /* Resolve postgres through Node's own module resolution rather than a
         hardcoded `ROOT/node_modules` join. A git worktree has no node_modules
         of its own; resolution walks up from this file and finds the main
         checkout's copy (the worktree is nested under it), so the guard runs in
         a worktree instead of aborting the whole suite at exitCode 2 — the
         papercut that cost five agents their suite tally. postgres blocks
         './package.json' in its exports map, so resolve the entry point and walk
         up to the package root (the segment ending in node_modules/postgres). */
      const entry = createRequire(import.meta.url).resolve('postgres');
      const marker = `${sep}node_modules${sep}postgres${sep}`;
      const pgRoot = entry.slice(0, entry.lastIndexOf(marker) + marker.length);
      const have = JSON.parse(await readFile(join(pgRoot, 'package.json'), 'utf8')).version;
      note(have === want,
        `T5: the Edge Function deploys postgres@${want} but this harness is exercising `
        + `postgres@${have}. The binding behaviour under test is version-specific (the serializer `
        + 'lookup in Bind), so a green run here would say nothing about production. Pin the '
        + 'devDependency in package.json to the version index.ts imports.');
    }
  }

  // ── T4. The guard must name the real enemy. ─────────────────────────────
  note(/jsonb_typeof\s*\(\s*p_delta\s*\)\s*<>\s*'object'/.test(src.applyEngine),
    "T4: apply-engine.sql no longer refuses on `jsonb_typeof(p_delta) <> 'object'` — this guard is "
    + 'grading a failure mode the database no longer has, so its RED and GREEN mean nothing');

  // ── T1/T2. The named call sites, from their bytes. ──────────────────────
  const idx = deltaCastOf(src.index, 'index.ts');
  const sa = deltaCastOf(src.setActivity, 'set-activity.js');
  for (const r of [idx, sa]) if (r.error) problems.push(r.error);
  {
    /* Every named site must state the SAME shape. Two that disagree is how one
       of them rots unobserved — and with three verbs the odds of a copy from
       the wrong one go up, not down. */
    const casts = [['index.ts', idx.cast], ['set-activity.js', sa.cast]]
      .filter(([, c]) => !!c);
    const distinct = [...new Set(casts.map(([, c]) => c))];
    note(distinct.length <= 1,
      'T2: the apply sites bind the delta differently — '
      + casts.map(([f, c]) => `${f} uses \`${c}\``).join(', ')
      + '. One shape or the other will rot unobserved; every call site must state the same '
      + 'constraint.');
  }

  /* ── T6. EVERY apply site in the payload, including ones added later. ─────
     T1/T2 name two files. The site that reintroduces this P0 will be the third,
     written by copying a shape from before the fix, in a file nothing here
     spells. So census the directory that actually deploys. */
  {
    const seen = [];
    for (const file of await payloadFiles(importDir)) {
      const rel = file.slice(importDir.length + 1).replace(/\\/g, '/');
      /* Grade the SAME bytes T1/T2 graded for the two files they read, so the
         census can never disagree with the assertions above it. */
      const text = rel === 'index.ts' ? src.index
                 : rel === 'set-activity.js' ? src.setActivity
                 : (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');
      for (const { fn, args } of applyArgLists(text)) {
        if (args === null) {
          problems.push(`T6: ${rel} contains an unbalanced \`public.${fn}(\` — this scanner `
            + 'cannot read its delta argument, so it cannot vouch for it');
          continue;
        }
        seen.push(`${rel}:${fn}`);
        /* EVERY jsonb argument, not just the last (b569). hr_tick_settle grew
           p_shadow_state AFTER p_delta, so "the delta is last" stopped being
           true and a bare `$9::jsonb` delta slipped this census. A bound jsonb
           argument of either function is the same transport hazard. */
        const bare = topArgs(args).find((a) => /::jsonb$/.test(a) && !/::text::jsonb$/.test(a));
        const delta = bare || lastArg(args);
        if (bare || !/::text::jsonb$/.test(delta)) {
          problems.push(`T6: ${rel} binds ${fn}'s delta as \`${delta.replace(/\s+/g, ' ')}\` — `
            + 'it must end `::text::jsonb`. A pre-stringified delta bound into a bare `::jsonb` is '
            + 'described to postgres.js as type 3802, whose serialiser is JSON.stringify, so the '
            + `value is encoded twice and reaches ${fn} as a jsonb STRING SCALAR — bad_delta, `
            + 'every call, silently, exactly as it shipped on 2026-08-15 (hr_apply) and again on '
            + '2026-09-22 (hr_tick_settle: the world tick\'s first shadow fire on production).');
        }
      }
    }
    note(seen.length >= 4 && seen.some((s) => s.endsWith(':hr_tick_settle')),
      `T6: the payload census found ${seen.length} delta-taking call site(s) [${seen.join(', ')}], `
      + 'expected at least four (index.ts, set-activity.js and the verb modules on '
      + 'hr_apply; tick.js on hr_tick_settle). Either the '
      + 'scanner stopped matching the real syntax or the apply '
      + 'sites moved out of the deployed directory — either way this assertion is now vacuous and '
      + 'a green run means nothing.');
  }

  let db = null, server = null, sql = null, poolOpts = null, sqlPort = 0;
  try {
    ({ db } = await bootReplay());
    await db.exec(FIXTURE);
    await plantFuelRuns(db);

    /* A `dropFn` mutation models a database ONE MIGRATION BEHIND the payload —
       the real production configuration the 42883 ladder in
       `collectCurrentWindow` exists for — rather than a corrupted migration
       file. It is planted here, after the chain has applied honestly, because
       that is the only shape that reproduces what b532 actually hit. */
    if (mutate && MUTATIONS[mutate] && MUTATIONS[mutate].dropFn) {
      await db.exec(`drop function ${MUTATIONS[mutate].dropFn}`);
    }
    const made = (await db.query('select public.__b7d1_create($1,0) as v', [UID])).rows[0].v;
    ok(made.ok === true, `harness: hr_create_character returned ${JSON.stringify(made)}`);

    /* ── T9. PRECONDITION: THE DATABASE MUST BE PROD-SHAPED FOR `SEED_SQL`. ──
       THE FAILURE THIS REPLACES (b532, every candidate ff2c60ac..828996a3):
       `✗ harness/runtime failure: write CONNECTION_CLOSED 127.0.0.1:<port>`,
       with no test named, no function named and no file named — read for two
       days as a memory leak in the page harness.

       WHAT IT ACTUALLY WAS: `SEED_SQL` calls four server functions, and this
       harness's chain defined only two of them. Over pglite-socket a SQL error
       does not come back as an ErrorResponse — it CLOSES THE CONNECTION (see
       the seam note in T3) — so `collectCurrentWindow`'s 42883 ladder, which
       handles exactly this absence in production, cannot run here and the
       missing function surfaces as a dead socket instead of `42883`. Before
       b531 removed `collectCurrentWindow`'s sub-ACCRUE_MIN_MS exit, a fresh
       character never reached `SEED_SQL` at all and the gap was invisible.

       So the chain is asserted BEFORE the wire is opened, and the names are
       READ OUT OF `SEED_SQL` rather than listed here: the fifth function the
       next verb adds is covered the day it is added, which is the only version
       of this assertion that does not rot. `--mutate=chain_missing_perks_of`
       is the proof it bites — it renames hr_perks_of out of its migration and
       requires this legible refusal, not CONNECTION_CLOSED. */
    {
      const seedSql = (/const SEED_SQL\s*=\s*`([\s\S]*?)`/.exec(src.setActivity) || [])[1];
      ok(!!seedSql,
        'T9: set-activity.js no longer declares `const SEED_SQL = `...`` — this precondition reads '
        + 'the function names out of that literal, so it can no longer tell whether the chain '
        + 'booted below can answer the collect at all');
      const named = [...new Set([...seedSql.matchAll(/public\.(hr_\w+)\s*\(/g)].map((m) => m[1]))];
      /* Exact, not a count: since lane C2 the literal makes two reads (the
         attended-kill read went with the attended top-up), and both are named. */
      ok(named.length >= 2 && named.includes('hr_seed') && named.includes('hr_perks_of'),
        `T9: SEED_SQL names ${named.length} server function(s) (${named.join(', ') || 'none'}), `
        + 'expected hr_seed and hr_perks_of — the extractor has stopped matching the real syntax, so this '
        + 'precondition is vacuous and the next missing function is a CONNECTION_CLOSED again');
      const missing = [];
      for (const fn of named) {
        const [r] = (await db.query(
          'select count(*)::int as n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace '
          + 'where ns.nspname = $1 and p.proname = $2', ['public', fn])).rows;
        if (!r || Number(r.n) === 0) missing.push(fn);
      }
      if (missing.length) {
        const defs = await definersOf(missing);
        ok(false,
          `T9: the booted chain is missing ${missing.length} of the ${named.length} function(s) `
          + `SEED_SQL calls — ${missing.map((n) => `${n} (defined by `
            + `${defs.get(n).join(', ') || 'NO migration in supabase/migrations/ — it exists only in '
              + 'production'})`).join('; ')}. `
          + 'T3 would drive the real collect into that absence, and over pglite-socket a SQL error '
          + 'closes the connection instead of returning 42883, so the failure would read as '
          + '`harness/runtime failure: write CONNECTION_CLOSED` and name nothing. Add the migration '
          + 'to the apply order this file boots (supabase/migration-notes, tools/lib/apply-order.mjs).');
      }
    }

    const port = await freePort();
    sqlPort = port;
    const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
    server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 4 });
    await server.start();

    /* THE REAL DRIVER, THE REAL OPTIONS. `prepare: false` is not a detail: it
       is what puts every statement on the describe-first path where the driver
       learns the resolved parameter type, which is the whole bug. These are
       index.ts's pool options, READ OUT OF ITS BYTES (T10a): a hand copy here is
       how `fetch_types` could change in the payload and never in this harness. */
    const { default: postgres } = await import('postgres');
    poolOpts = poolOptionsOf(src.index);
    sql = postgres(`postgres://postgres@127.0.0.1:${port}/postgres`, poolOpts);

    // ── T0. THE CONTROL. ──────────────────────────────────────────────────
    {
      /* TWO PARAMETERS, NOT ONE USED TWICE. Postgres resolves a parameter's
         type ONCE for the whole statement, so `jsonb_typeof($1::jsonb)` in the
         same statement as `jsonb_typeof($1::text::jsonb)` forces $1 to jsonb
         and the second reading is a lie. Cost me a false red writing this. */
      const [r] = await sql.unsafe(
        'select jsonb_typeof($1::jsonb) as bare, jsonb_typeof($2::text::jsonb) as viatext',
        [JSON.stringify(PROBE_DELTA), JSON.stringify(PROBE_DELTA)]);
      ok(r.bare === 'string',
        `T0-CONTROL: binding a pre-stringified delta into a bare $1::jsonb produced jsonb_typeof `
        + `'${r.bare}', not 'string'. The double-encode this guard exists to catch is no longer `
        + 'reproducible with this driver, so every assertion below passes for free. Do not delete '
        + 'the ::text::jsonb casts on the strength of a green run — find out what changed first.');
      ok(r.viatext === 'object',
        `T0-CONTROL: $1::text::jsonb produced '${r.viatext}', not 'object' — the fix itself does `
        + 'not hold on this driver, and nothing below can be trusted');
    }

    // ── T1. index.ts's cast, EXECUTED. ────────────────────────────────────
    if (idx.cast) {
      const [r] = await tagged(sql, ['select jsonb_typeof(', `${idx.cast}) as t`],
        JSON.stringify(PROBE_DELTA));
      ok(r.t === 'object',
        `T1: index.ts binds the delta as \`\${JSON.stringify(delta)}${idx.cast}\`, and through the `
        + `real postgres driver that arrives at hr_apply as a jsonb '${r.t}', not an 'object'. `
        + "hr_apply's first guard refuses it as bad_delta — the accrue verb pays NOTHING, ever. "
        + 'A `::jsonb`-described parameter makes postgres.js re-serialise a pre-stringified value; '
        + 'cast to ::text first.');
    }

    // ── T3. END TO END, over the wire, through the real module bytes. ─────
    {
      await plantEdgeDir(importDir);
      const { runSetActivity } = await import(
        pathToFileURL(join(importDir, 'set-activity.js')).href + `?t=${Date.now()}${Math.random()}`);

      /* index.ts:256-260, verbatim in behaviour: one statement, its own
         transaction, `set local role hr_engine` re-issued inside it. This is
         the seam the intent modules are written against, and it is the ONE
         thing tests/activity-intent.mjs substitutes.

         ⚠ ONE PROPERTY OF THIS WIRE THAT PRODUCTION DOES NOT HAVE, AND IT COST
           TWO DAYS (b532): over @electric-sql/pglite-socket, A SQL ERROR CLOSES
           THE CONNECTION instead of coming back as an ErrorResponse. Against
           real Postgres (and against a PGlite `exec`, which is what
           tests/activity-intent.mjs injects) a `42883 undefined_function` is a
           catchable error with a `code`, which is exactly what
           `collectCurrentWindow`'s three-rung SEED_SQL fallback ladder — and
           index.ts's copy of it — is built on. HERE that ladder is UNREACHABLE:
           the socket dies on the first statement and the run reports
           `harness/runtime failure: write CONNECTION_CLOSED 127.0.0.1:<port>`,
           with no test, no statement and no function named. So:
             · this harness can only ever exercise the TOP rung, which is why
               the chain it boots must be the whole manifest and why T9 asserts
               that before the server starts;
             · the 42883 FALLBACKS themselves are not testable on this wire and
               are not claimed here — tests/activity-intent.mjs's PGlite `exec`
               is where that ladder is exercised;
             · a CONNECTION_CLOSED from this file is a MISSING or FAILING
               statement, never a memory leak. Read the SQL, not the heap. */
      const exec = async (text, params) => await sql.begin(async (tx) => {
        await tx`set local role hr_engine`;
        return await tx.unsafe(text, params);
      });

      const res = await runSetActivity({
        exec, user: UID, slot: 0,
        intentId: crypto.randomUUID(),
        /* A FUEL RUN declaration (the Hearth's; a gather one until the one-town-work cut): `combat` is
           answered hunt_required on shape (a fight is a hunt session now) and would never reach the wire this
           arm exists for. */
        activity: { kind: 'artisan', id: 'fuel_bones' },
      });

      /* The refusal envelope carries a whole hr_state_of, so a raw dump buries
         the three fields that name the fault. Report those first. */
      const verdict = res.body?.ok === true
        ? 'ok'
        : `error=${JSON.stringify(res.body?.error)} stage=${JSON.stringify(res.body?.stage)} `
          + `detail=${JSON.stringify(res.body?.detail)}`;
      ok(res.status === 200 && res.body?.ok === true,
        `T3: the real set_activity intent, over the real postgres driver, answered `
        + `${res.status} ${verdict}. `
        + "409/bad_delta at stage 'switch' is the verbatim production P0: the delta reached "
        + 'hr_apply as a jsonb string scalar because postgres.js re-serialised a value that was '
        + 'already JSON.stringify-d. Cast the parameter ::text::jsonb.');

      const [st] = (await db.query(
        'select active_kind, active_id, version from public.player_state where user_id=$1 and slot=0',
        [UID])).rows;
      ok(st && st.active_kind === 'artisan' && st.active_id === 'fuel_bones',
        `T3: hr_apply reported success but the pointer is ${st && st.active_kind}/${st && st.active_id} `
        + '— the write did not land, so the 200 above is not evidence of anything');
      ok(Number(st.version) === 1,
        `T3: player_state.version is ${st.version} after exactly one apply from a fresh character `
        + '(expected 1) — the version did not advance, so nothing was committed');
    }

    /* ── T8. THE ACCRUE VERB, THE HEARTH'S FUEL RUN, END TO END OVER THE REAL DRIVER. ────
       (A gathering night until the one-town-work cut retired gathering; the town night the accrue verb pays
       now is the fuel run, and every claim below is the same claim about it.)
       The gap this closes is narrow and load-bearing, so it is worth naming
       precisely what covered what before it existed:

         tests/accrual-engine.mjs   calls computeAccrual directly and proves the
                                    town PRICE matches the client's own replay
                                    for the same seed. It never opens a database.
         tests/activity-intent.mjs  drives a town collect through the real
                                    hr_apply — but over a PGlite `exec`, and via
                                    the set_activity verb.
         T1 above                   executes index.ts's cast, but only far enough
                                    to read `jsonb_typeof`. Nothing is applied.

       So the ACCRUE verb — the one that pays the night — has never been driven
       end to end over the transport it deploys on. It cannot be imported (it is
       Deno .ts), so this reproduces index.ts's flow with its OWN bytes where it
       matters: the read is index.ts's read, the engine is the real
       `computeAccrual` off disk, and the apply is built from `idx.cast`, the
       cast READ OUT OF index.ts. The `bare_jsonb_index` mutation therefore
       turns this RED end to end rather than at a `jsonb_typeof` probe.

       ⚠ AND IT ASSERTS THE PRICE, NOT ONLY THE 200. A delta that transports
         perfectly and prices wrong is a 200 with the wrong number of logs in it,
         and every assertion in T1–T7 passes on it — they all compare the engine
         against itself. The pin below is derived from the AUTHORED NODE and the
         pacing dials, never from the simulation, which is what lets it see the
         `fuel_interval_halved` mutation that nothing else in this file can. */
    {
      /* A SECOND ACCOUNT AT SLOT 0 — not a second slot on the first one.
         2026-09-08-hero-slot-buy.sql made every slot above 0 an ENTITLEMENT:
         hr_create_character answers `slot_not_owned` unless the player bought
         it. The old fixture created slot 1 out of nothing, which only worked
         because this file booted a chain that stopped at 2026-08-16 — i.e. the
         fixture described a character no player can have. Every account owns
         slot 0, so a SECOND USER is the shape a real player has, and nothing is
         fabricated to get it. */
      const USER = UID_T8;
      const SLOT = 0;
      const SPAN_H = 4;
      /* fuel_bones: one bone an action, no roll at all, so the expected count of bones burnt is the action count
         exactly. The bag holds far more than the window can burn, so the run never stops on its fuel. */
      const NODE = { id: 'fuel_bones', ms: 400, product: 'bones', skill: 'inner_flame' };
      const STOCK = 100000;

      const made1 = (await db.query('select public.__b7d1_create($1,$2) as v', [USER, SLOT])).rows[0].v;
      ok(made1.ok === true, `T8: hr_create_character(slot ${SLOT}) returned ${JSON.stringify(made1)}`);

      /* The fixture: 3,000 Inner Flame XP and a bag of nothing but bones (a fuel run has no tool, so the
         transcription below is the plain interval). */
      await db.query(
        "insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, 'inner_flame', 3000) "
        + 'on conflict (user_id, slot, skill_id) do update set xp = 3000', [USER, SLOT]);
      await db.query('delete from public.player_inventory where user_id=$1 and slot=$2', [USER, SLOT]);
      await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)',
        [USER, SLOT, NODE.product, STOCK]);
      await db.query(
        "update public.player_state set active_kind='artisan', active_id=$3, "
        + "accrued_to = now() - ($4 || ' hours')::interval, "
        + "active_since = now() - ($4 || ' hours')::interval "
        + 'where user_id=$1 and slot=$2', [USER, SLOT, NODE.id, String(SPAN_H)]);

      // ── index.ts's READ, over the real driver, in the engine role. ────────
      const read = await sql.begin(async (tx) => {
        await tx`set local role hr_engine`;
        const [r] = await tx`
          select public.hr_state_of(${USER}::uuid, ${SLOT}::int)       as state,
                 public.hr_offline_cap_ms(${USER}::uuid, ${SLOT}::int) as cap_ms,
                 now()                                                as now`;
        return r;
      });
      const env = read?.state;
      ok(env && env.ok === true, `T8: hr_state_of answered ${JSON.stringify(env)?.slice(0, 200)}`);
      const st = env.state;
      ok(st.active_kind === 'artisan' && st.active_id === NODE.id,
        `T8: the fixture pointer reads ${st.active_kind}/${st.active_id} — nothing below is a `
        + 'fuel run test');

      /* THE SEED, from the server. `hr_seed` mixes a 256-bit secret held in a
         table with RLS on and no client grant, so this also proves the engine
         role can reach it — the determinism half of the contract is only worth
         anything if the seed is server-derived. */
      const seedRow = await sql.begin(async (tx) => {
        await tx`set local role hr_engine`;
        const [r] = await tx`
          select (public.hr_seed(${USER}::uuid, ${SLOT}::int,
                                 ${'accrue:' + String(st.accrued_to)}) & 4294967295)::bigint as seed`;
        return r;
      });
      ok(Number(seedRow?.seed) > 0,
        `T8: hr_seed returned ${JSON.stringify(seedRow)} — a zero/absent seed makes every roll `
        + 'below run off the engine default rather than off server state, and the determinism '
        + 'claim would be about a constant');

      // ── The engine, off disk, exactly as index.ts calls it. ───────────────
      const bust = `?t=${Date.now()}${Math.random()}`;
      const CORE = (rel) => pathToFileURL(join(importDir, '..', '..', '..', rel)).href + bust;
      const { computeAccrual } = await import(
        pathToFileURL(join(importDir, 'accrual.js')).href + bust);
      const FUEL_RUNS = FIXTURE_FUEL_RUNS;   // the retired runs: the edge's own index is empty
      const { ITEMS } = await import(CORE('src/data/items.js'));
      const { MONSTERS } = await import(CORE('src/data/monsters.js'));
      const { PACE, MIN_ACTION_MS } = await import(CORE('src/core/pacing.js'));

      const skills = {};
      for (const k of Object.keys(env.skills || {})) skills[k] = Number(env.skills[k].xp) || 0;
      const nowMs = new Date(read.now).getTime();

      /* THE FIXTURE'S OWN VACUITY CHECK: the bag the engine is handed holds the fuel and nothing else. */
      ok(JSON.stringify(env.inventory || {}) === JSON.stringify({ [NODE.product]: STOCK }),
        `T8: the fixture bag is ${JSON.stringify(env.inventory)}, not ${STOCK} ${NODE.product} alone`);

      const out = computeAccrual({
        userId: USER,
        slot: SLOT,
        nowMs,
        accruedToMs: st.accrued_to ? new Date(st.accrued_to).getTime() : nowMs,
        activeSinceMs: st.active_since ? new Date(st.active_since).getTime() : null,
        activeKind: st.active_kind,
        activeId: st.active_id,
        capMs: Number(read.cap_ms) || 0,
        seed: Number(seedRow?.seed) || 0,
        hp: Number(st.hp) || 0,
        maxHp: Number(st.max_hp) || 0,
        gold: Number(st.gold) || 0,
        skills,
        equipment: env.equipment || {},
        inventory: env.inventory || {},
        perks: null,
        items: ITEMS,
        monsters: MONSTERS,
        recipes: FUEL_RUNS,
      });
      ok(out.accrued === true,
        `T8: the engine refused a ${SPAN_H}h fuel window with reason '${out.reason}'. `
        + "`unsupported_activity` means 'artisan' left PAYABLE_KINDS, which silently returns every "
        + 'Hearth run to a zero night.');
      ok(out.delta?.journal?.kind === 'craft',
        `T8: the delta is journalled as '${out.delta?.journal?.kind}', expected 'craft' — a `
        + 'fuel night filed under another kind is unauditable');

      /* ── THE PRICING PIN, TRANSCRIBED FROM THE AUTHORED NODE. ──────────────
         Deliberately a SECOND EXPRESSION of the interval, not a call to
         `actionIntervalMs`: every other assertion in this file compares the
         engine's output against the engine's own arithmetic, so none of them
         can see a mispriced span. This one can.

         The DIALS are imported (PACE.actionMs, MIN_ACTION_MS) and the
         EXPRESSION is written out, which is the boundary that matters: a
         Designer re-tuning `PACE.actionMs` moves both sides together and this
         stays green, while a change to how the SIMULATION derives or consumes
         the interval moves only one side and turns it red. With no perk stack,
         no tool and no buff, `speedClamp(0) === 1`, so the honest interval is
         `max(500, floor(400 * 1.60)) = 640 ms` and the honest burn is one bone
         per action, exactly. */
      const intervalMs = Math.max(MIN_ACTION_MS, Math.floor(NODE.ms * PACE.actionMs));
      const expectedQty = Math.floor(Number(out.grantMs) / intervalMs);
      ok(expectedQty > 1000,
        `T8: the fixture budgets only ${expectedQty} actions — too few for a rounding error to be `
        + 'distinguishable from a pricing error');
      ok(out.delta.items && out.delta.items[NODE.product] === -expectedQty,
        `T8 PRICING: ${SPAN_H}h on ${NODE.id} proposed `
        + `${JSON.stringify(out.delta.items)}, but ${out.grantMs} ms at the authored `
        + `${NODE.ms} ms x PACE.actionMs ${PACE.actionMs} = ${intervalMs} ms per action is exactly `
        + `${expectedQty} ${NODE.product} burnt. The action interval is a DIVISOR of elapsed time and the `
        + 'largest single lever in the grant (design section 3), so a wrong one is a silent mint or '
        + 'a silent confiscation with a perfectly well-formed delta.');

      // ── index.ts's APPLY, with index.ts's OWN cast, over the real driver. ─
      const beforeLedger = Number((await db.query(
        'select count(*) as n from public.player_ledger where user_id=$1 and slot=$2',
        [USER, SLOT])).rows[0].n);
      /* The renown high-water BEFORE the night. From 2026-09-12 to 2027-03-30
         `hr_apply` raised `player_state.renown_high` from `hr_renown_of` on every
         apply and journalled one `renown`/`renown_ratchet` row a raise, as the
         audit trail of the rank claim. The claim was cut on 2026-12-02 and
         2027-03-30-dead-writes.sql stopped both writes (14.9% of the live ledger,
         read by nothing). The mark is read on both sides so the assertion below
         states that: it does not move, and no renown row is journalled. */
      const renownBefore = Number((await db.query(
        'select coalesce(renown_high, 0) as r from public.player_state where user_id=$1 and slot=$2',
        [USER, SLOT])).rows[0]?.r ?? 0);
      const applied = await sql.begin(async (tx) => {
        await tx`set local role hr_engine`;
        const [r] = await tagged(tx,
          ['select public.hr_apply(', '::uuid, ', '::int, ', '::bigint, ', '::uuid, ',
            `${idx.cast || '::text::jsonb'}) as res`],
          USER, SLOT, env.version, crypto.randomUUID(), JSON.stringify(out.delta));
        return r;
      });
      const res = applied?.res;
      ok(res && res.ok === true,
        `T8: the accrue apply answered ${JSON.stringify(res)?.slice(0, 240)}. `
        + "`bad_delta` here is the verbatim production P0 on the verb that PAYS THE NIGHT: "
        + 'index.ts binds a pre-stringified delta and postgres.js re-serialises it into a jsonb '
        + 'string scalar unless the parameter is described as text. Cast it ::text::jsonb.');

      // ── THE MONEY. A receipt without a balance change proves nothing. ─────
      const gotQty = Number((await db.query(
        'select qty from public.player_inventory where user_id=$1 and slot=$2 and item_id=$3',
        [USER, SLOT, NODE.product])).rows[0]?.qty ?? 0);
      ok(gotQty === STOCK - expectedQty,
        `T8: hr_apply reported success but player_inventory holds ${gotQty} ${NODE.product}, not `
        + `the ${STOCK - expectedQty} left after the ${expectedQty} the engine priced — the 200 above is not evidence that anything landed`);

      const gotXp = Number((await db.query(
        'select xp from public.player_skills where user_id=$1 and slot=$2 and skill_id=$3',
        [USER, SLOT, NODE.skill])).rows[0]?.xp ?? 0);
      ok(gotXp === 3000 + Number(out.delta.xp?.[NODE.skill] ?? 0),
        `T8: ${NODE.skill} XP is ${gotXp} after a night the delta priced at `
        + `+${out.delta.xp?.[NODE.skill]} from 3000`);

      const [after] = (await db.query(
        'select version, accrued_to, coalesce(renown_high, 0) as renown_high '
        + 'from public.player_state where user_id=$1 and slot=$2',
        [USER, SLOT])).rows;
      ok(Number(after.version) === Number(env.version) + 1,
        `T8: player_state.version is ${after.version} (was ${env.version}) — the apply did not commit`);
      ok(new Date(after.accrued_to).getTime() > new Date(st.accrued_to).getTime(),
        'T8: accrued_to did not advance, so the same four hours can be collected again');

      /* ── THE DAILY BUDGET'S QTY DIMENSION, MEASURED. ───────────────────────
         `hr_apply` stamps gold_in/xp_in/qty_in itself, from the same three
         variables `hr_day_budget_check` was called with, so the ledger row is
         the only honest evidence of what the day was CHARGED. Asserting it here
         answers the question by measurement rather than by reading the SQL: a
         fuel run grants no item, so it charges the XP dimension and no other.

         ONE ROW, not one per action — a 4h night is 2,250 actions, and
         `game_events` reaching 1.6M rows / 229 MB from six players in four days
         is the receipt for what per-action journalling costs. */
      const rows = (await db.query(
        'select kind, intent, gold_in, xp_in, qty_in from public.player_ledger '
        + 'where user_id=$1 and slot=$2 order by at', [USER, SLOT])).rows.slice(beforeLedger);
      const byKind = {};
      for (const r of rows) byKind[r.kind] = (byKind[r.kind] || 0) + 1;
      const kindCensus = JSON.stringify(byKind);
      const accrual = rows.filter((r) => r.intent === 'accrue');
      const ratchet = rows.filter((r) => r.kind === 'renown' && r.intent === 'renown_ratchet');
      const strays = rows.filter((r) => !accrual.includes(r) && !ratchet.includes(r));
      ok(accrual.length === 1,
        `T8: the accrual wrote ${accrual.length} intent='accrue' ledger rows for one night `
        + `(expected exactly 1). Rows by kind: ${kindCensus}. The journal is an AGGREGATE by `
        + 'contract; a row per action is the failure that took the database to 229 MB on six '
        + 'players — read the census above for WHICH kind multiplied.');
      ok(strays.length === 0,
        `T8: the night wrote ${strays.length} ledger row(s) that are neither the accrual aggregate `
        + `nor the renown ratchet: ${JSON.stringify(strays.map((r) => `${r.kind}/${r.intent}`))}. `
        + `Rows by kind: ${kindCensus}. Every kind hr_apply journals is a ceiling the day budget is `
        + 'derived from, so an unaccounted row is either a second aggregate or a per-action log.');
      /* NO RATCHET, NO JOURNAL ROW (2027-03-30-dead-writes.sql). The two go
         together, which is Security's C2 the other way round: a mark that rose
         with no row would be an unjournalled raise for whatever claim came next,
         and a row with no reader is the per-settle log this arm exists to refuse. */
      ok(ratchet.length === 0 && Number(after.renown_high) === renownBefore,
        `T8: renown_high went ${renownBefore} -> ${after.renown_high} across the night and the `
        + `ledger holds ${ratchet.length} renown/renown_ratchet row(s) (expected no move and no row). `
        + 'hr_apply stopped raising and journalling renown on 2027-03-30: nothing reads either, and '
        + `the rows were 14.9% of the live ledger. Rows by kind: ${kindCensus}.`);
      const led = accrual[0];
      ok(led.kind === 'craft' && led.intent === 'accrue',
        `T8: the ledger row is ${led.kind}/${led.intent}, expected craft/accrue`);
      ok(Number(led.qty_in) === 0,
        `T8 BUDGET: the ledger stamped qty_in=${led.qty_in} for a night that granted no item — `
        + 'spent fuel is not a grant, and charging it would refuse an honest Hearth night against the units ceiling.');
      ok(Number(led.xp_in) === Number(out.delta.xp?.[NODE.skill] ?? 0),
        `T8 BUDGET: the ledger stamped xp_in=${led.xp_in} against a delta of `
        + `${JSON.stringify(out.delta.xp)}`);
      ok(Number(led.gold_in) === 0,
        `T8 BUDGET: a fuel night stamped gold_in=${led.gold_in} — the Hearth mints no gold, so `
        + "a non-zero here is another kind's value being charged to this window");
    }

    /* ── T10. NO TYPE DISCOVERY, AND NOTHING READ DIFFERENTLY FOR IT (lane/c-settle-cost). ──
       index.ts runs postgres.js with `fetch_types: false`: the array-type query every NEW connection
       made (397,270 times since 08-17 on live, a reconnect after each 20 s idle) is gone. What the
       option changes is exactly one thing — the driver learns no ARRAY type — so:
         (a) the deployed options carry it (read from index.ts's bytes, the options this harness runs);
         (b) every scalar type the payload reads parses to the SAME JS value with and without it
             (jsonb/json objects and scalars, int2/4/8, numeric, float8, timestamptz, timestamp, date,
             bool, text, uuid, null), on the real driver, side by side;
         (c) no payload SQL binds a JS array into an array-typed parameter (`$n::<type>[]` with no
             `::text` before it): without discovery the driver sends `a,b` (the control proves it);
         (d) the one site that did — tick.js's seed ladder — runs on the deployed driver and
             answers every label's seed, each equal to hr_seed of that label alone. */
    {
      ok(poolOpts && poolOpts.fetch_types === false,
        `T10a: index.ts's pool options are ${JSON.stringify(poolOpts)} — no \`fetch_types: false\`, so every `
        + 'new edge connection runs the driver\'s array-type discovery query before its first statement');
      const PROBE = `select '{"a":1,"b":[2,"x"],"c":{"d":null},"e":12345678901234}'::jsonb as jb, '"s"'::jsonb as jbs,
                            '{"k":true}'::json as js, 9007199254740993::int8 as i8, 42::int4 as i4, 7::int2 as i2,
                            12.5000::numeric as num, 0.25::float8 as f8, '2026-10-28 01:02:03.456789+00'::timestamptz as tz,
                            '2026-10-28 01:02:03.5'::timestamp as ts, '2026-10-28'::date as d, true as b, 'txt'::text as t,
                            '00000000-0000-4000-8000-0000000c5d01'::uuid as u, null::jsonb as nul,
                            to_jsonb('2026-10-28 01:02:03.456789+00'::timestamptz) #>> '{}' as tztext`;
      const withTypes = postgres(`postgres://postgres@127.0.0.1:${sqlPort}/postgres`, { ...poolOpts, fetch_types: true });
      try {
        const [a] = await sql.unsafe(PROBE, []);
        const [b] = await withTypes.unsafe(PROBE, []);
        const norm = (r) => JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) =>
          [k, v instanceof Date ? ['Date', v.getTime()] : [typeof v, v]])));
        ok(norm(a) === norm(b),
          `T10b: a type the payload reads parses differently without type discovery: ${norm(a)} vs ${norm(b)}`);
        ok(typeof a.jb === 'object' && a.jb.e === 12345678901234 && a.jbs === 's' && a.js.k === true
           && a.i8 === '9007199254740993' && a.i4 === 42 && a.num === '12.5000' && a.tz instanceof Date && a.b === true
           && a.nul === null,
          `T10b: the deployed driver reads ${norm(a)} — not jsonb as objects, int8/numeric as exact strings, `
          + 'timestamptz as a Date: the shapes every reader in the payload is written against');
      } finally { await withTypes.end({ timeout: 5 }).catch(() => {}); }

      const census = [];
      for (const file of await payloadFiles(importDir)) {
        const rel = file.slice(importDir.length + 1).replace(/\\/g, '/');
        const raw = rel === 'index.ts' ? src.index : (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');
        /* the code, not its prose: block comments and whole-line `//` comments out (a comment may name the hazard) */
        const text = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        for (const m of text.matchAll(/\$\d+::(?!text::)[a-z_][a-z0-9_ ]*\[\]/gi)) census.push(`${rel}: ${m[0]}`);
      }
      ok(census.length === 0,
        `T10c: the payload binds ${census.length} array-typed parameter(s) [${census.join('; ')}]. With `
        + '`fetch_types: false` postgres.js has no serialiser for an array type and sends a JS array as '
        + '`a,b` (22P02). Bind it as `$n::text::jsonb` (JSON.stringify) or a `$n::text::<type>[]` literal.');

      const TK = await import(pathToFileURL(join(importDir, 'tick.js')).href + `?t=${Date.now()}${Math.random()}`);
      ok(typeof TK.SEED_LADDER_SQL === 'string',
        'T10d: tick.js no longer exports SEED_LADDER_SQL — this arm cannot execute the seed ladder');
      const labels = ['2026-10-28 01:02:03.456789+00', '2026-10-28 01:03:33.456789+00'];
      const rows = await sql.begin(async (tx) => {
        await tx`set local role hr_engine`;
        return await tx.unsafe(TK.SEED_LADDER_SQL, [UID, 0, JSON.stringify(labels)]);
      });
      const single = await Promise.all(labels.map((ts) => sql.begin(async (tx) => {
        await tx`set local role hr_engine`;
        const [r] = await tx.unsafe(`select (public.hr_seed($1::uuid, $2::int, ${TK.SEED_LABEL_EXPR.replace('l.ts', '$3::text')}) & 4294967295)::bigint as seed`,
          [UID, 0, ts]);
        return r.seed;
      })));
      ok(rows.length === 2 && rows.every((r, i) => Number(r.ord) === i + 1 && String(r.seed) === String(single[i])),
        `T10d: the seed ladder answered ${JSON.stringify(rows)} for ${labels.length} labels on the deployed driver, `
        + `not their single seeds ${JSON.stringify(single)} in order`);

      /* THE CONTROL: on the deployed options a JS array bound into `$1::text[]` really is refused. If the driver
         ever learns array types without discovery, (c) is guarding nothing and must be re-derived. */
      const ctl = postgres(`postgres://postgres@127.0.0.1:${sqlPort}/postgres`, { ...poolOpts, max: 1 });
      let refused = false;
      try { await ctl.unsafe('select array_length($1::text[], 1) as n', [['x', 'y']]); } catch { refused = true; }
      finally { await ctl.end({ timeout: 5 }).catch(() => {}); }
      ok(refused, 'T10-CONTROL: the deployed driver bound a JS array into $1::text[] without type discovery — '
        + 'T10c no longer names a hazard; find out what changed in the driver before trusting it');
    }
  } catch (e) {
    if (e.harness) throw e;
    if (!(e instanceof Red)) problems.push(`harness/runtime failure: ${e.message}`);
  } finally {
    try { if (sql) await sql.end({ timeout: 5 }); } catch { /* closing */ }
    try { if (server) await server.stop(); } catch { /* closing */ }
    try { if (db) await db.close(); } catch { /* closing */ }
    if (tempBase) await rm(tempBase, { recursive: true, force: true }).catch(() => {});
  }
  return problems.slice();
}

/** The suite entry point, matching the other node guards run-smoke.mjs wires in. */
export async function runAll() {
  const found = await run(null);
  return {
    problems: found,
    note: 'the real postgres@3.4.5 driver binds the delta to hr_apply as a jsonb OBJECT at both '
      + 'call sites, end to end through runSetActivity — with a control proving the double-encode '
      + 'is still visible',
  };
}

// ── CLI ─────────────────────────────────────────────────────────────────
const isMain = isEntryModule(import.meta.url);
if (isMain) {
  if (has('list')) {
    for (const [id, m] of Object.entries(MUTATIONS)) console.log(`  ${id.padEnd(26)} ${m.why}`);
    process.exitCode = 0;
  } else if (has('selftest')) {
    let bad = 0;
    const clean = await run(null);
    if (clean.length) {
      console.log('CLEAN RUN IS RED — the selftest cannot distinguish a planted bug from the baseline:');
      for (const p of clean) console.log(`  ✗ ${p}`);
      bad++;
    } else {
      console.log('clean run: GREEN (control)');
    }
    for (const id of Object.keys(MUTATIONS)) {
      const found = await run(id);
      if (found.length) {
        console.log(`  CAUGHT  ${id} — ${found[0].split(':')[0]}`);
      } else {
        console.log(`  SLIPPED ${id} — ${MUTATIONS[id].why}`);
        bad++;
      }
    }
    console.log(bad ? `\n${bad} problem(s).` : '\nEvery mutation caught.');
    process.exitCode = bad ? 1 : 0;
  } else {
    const mutate = argOf('mutate', null);
    const found = await run(mutate);
    if (found.length) {
      console.log(`delta-transport guard${mutate ? ` [--mutate=${mutate}]` : ''} — RED:`);
      for (const p of found) console.log(`  ✗ ${p}`);
      process.exitCode = mutate ? 0 : 1;
    } else {
      console.log(`delta-transport guard${mutate ? ` [--mutate=${mutate}]` : ''} — GREEN`);
      process.exitCode = mutate ? 1 : 0;
    }
  }
}
