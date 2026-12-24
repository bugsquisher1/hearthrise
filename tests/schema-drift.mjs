// ════════════════════════════════════════════════════════════════════════
// tests/schema-drift.mjs — THE GUARD.
//
// The two reconstruction migrations were a one-time catch-up. This is the part
// that keeps the repo and the database honest afterwards, and it is the more
// valuable half: the gap it closes had existed for weeks and was found by
// accident.
//
// Run:  node tests/schema-drift.mjs            (CI: no credentials needed)
//       node tests/schema-drift.mjs --write    (re-baseline, after a real change)
//       node tests/schema-drift.mjs --mutate   (prove the guard can see failure)
//       node tests/schema-drift.mjs --live-sql             (read-only SQL for prod)
//       node tests/schema-drift.mjs --live-compare r.json  (classify the result)
//
// ── WHAT THIS GUARD CAN SEE ─────────────────────────────────────────────────
//  1. THE REPO CANNOT REBUILD THE DATABASE. Every file applies, in the declared
//     order, to a real PostgreSQL. A migration that only worked because another
//     one happened to have run first, a self-check that now raises, a file that
//     depends on an object nobody creates — all caught, credential-free.
//  2. A MIGRATION LEFT OUT OF THE APPLY ORDER. Every .sql in
//     supabase/migrations/ must be placed by the apply order (its sidecar in
//     supabase/migration-notes/, tools/lib/apply-order.mjs).
//     A new file that nobody positioned fails the build rather than being
//     silently omitted from every future rebuild.
//  3. AN UNINTENDED SCHEMA CHANGE. The rebuilt schema is fingerprinted —
//     relations, functions, policies, indexes, triggers, constraints, COLUMNS
//     and event triggers — and compared to a committed baseline. Editing a
//     migration in a way that moves any object fails until the baseline is
//     deliberately rewritten, which is a reviewable diff.
//  4b. A SELF-CHECK THAT REACHES PAST ITS OWN PROBE ROWS. Added 2026-09-20,
//     after 2026-09-19-lifetime-facts-off-the-ledger.sql was refused by
//     production for running `delete from public.player_ledger where at <
//     now() - interval '1 day'` inside its section-4 block — every player's
//     money journal, deleted by a self-check. THIS GUARD WAS GREEN ON IT, and
//     structurally could not have been otherwise: the replay's player_ledger
//     holds nothing but the fixture rows the block itself wrote, so a blanket
//     delete and a probe-scoped one are indistinguishable. `BYSTANDERS` below
//     plants the missing half — two rows for a user no migration knows about,
//     one INSIDE the retention window and one outside it — immediately before
//     the tail files whose self-checks touch player_ledger, and requires both
//     to be there when the chain ends. The in-window row makes the trigger
//     refuse (the production error, reproduced); the aged one makes a silent
//     delete visible. Proven by the `selfcheck_global_prune`,
//     `selfcheck_silent_prune` and `selfcheck_global_prune_fn` mutations —
//     and MEASURED the same day with the seed removed, where the first two
//     apply cleanly and this guard reports OK. That is the negative control:
//     without the seed there is nothing here to catch them.
//  4. SILENT OBJECT LOSS FROM FILE ORDERING. This is not hypothetical: three
//     migrations each defined clan_members "join as self", and in filename
//     order the shortest sorted last, so a clean replay would have installed
//     one and silently deleted the other two — while all three self-checks
//     still passed, because each asserted only its own terms. A fingerprint of
//     the FINAL state is the only thing that sees that class of loss.
//
// ── WHAT THIS GUARD CANNOT SEE, STATED PLAINLY ──────────────────────────────
//  A. AN OBJECT THAT EXISTS IN PRODUCTION AND IN NO FILE. This is the exact
//     drift that motivated the whole exercise, and a credential-free replay is
//     structurally incapable of detecting it: the replay knows what the repo
//     builds and nothing about what the database holds. It needs a live query.
//     `known_production_delta` in the baseline records the last real
//     measurement and its date; `--live-sql` + `--live-compare` re-measure it
//     (two steps, because the credentials deliberately live outside this repo).
//     A stale delta block is a stale measurement, NOT a passing check, and the
//     guard says so on every run instead of letting silence read as health.
//     ⚠ Until 2026-08-30 this header promised a `--live` mode that had never
//     been implemented — the one instruction for closing the guard's only
//     structural blind spot pointed at nothing. Measured that day: production
//     agreed with the replay on 7 of 9 categories BYTE FOR BYTE, and the two
//     that disagreed are both recorded in `acknowledged` below.
//  B. DATA. This proves the SCHEMA rebuilds. It says nothing about whether any
//     row survives a restore. Only a real restore test proves that, and as of
//     2026-08-14 none has ever been run.
//  C. PRODUCTION'S FUNCTION BODIES. The fingerprint carries signatures, not
//     bodies, so a signature-identical / behaviour-different function is
//     invisible here. Deliberate: hashing bodies would fail on whitespace and
//     search_path rewrites and would be turned off within a week.
//     RE-MEASURED 2026-08-30 (the old note here — "hr_apply is a known stale
//     revision, 25,966 chars vs the file's 40,754" — was itself three revisions
//     stale, which is how a real warning becomes noise people scroll past):
//       hr_apply       production 82,410 chars vs replay 82,548. The whole
//                      138-char delta is ONE two-line comment ("rested-record
//                      (b437): the ABSOLUTE bank…") present in the file and not
//                      in the deployed body. Code identical, behaviour identical.
//       hr_rpc_gate    md5-identical to the replay (the hotfix restore was
//                      folded back into the repo correctly).
//       hr_cron_health md5-identical.
//     Spot-checked, not exhaustive: 3 of 261. Localising that delta cost two
//     queries (chunked md5 over prosrc, then one substr) — cheap enough to be
//     worth doing for any function whose behaviour is ever in question.
//  D. TRUE CONCURRENCY, and the PostgREST/gateway request path. PGlite is one
//     backend with no HTTP in front of it.
//  E. POSTGRES VERSION SKEW. PGlite is PG18; production is PG17.
//     tests/schema-replay.mjs excludes pg_constraint contype='n' for exactly
//     this reason. Any new fingerprint field must be checked for the same.
//
// ── THE MUTATION PROOF ──────────────────────────────────────────────────────
// This repo has shipped a guard that asserted nothing TWELVE times, so this one
// does not get to claim it works. `--mutate` plants real defects in the real
// migration text and requires each to be caught. It is not decoration attached
// to a passing test: `--mutate` FAILS (exit 1) if any planted defect slips
// through, and it fails as a HARNESS error (exit 2) if an anchor no longer
// matches — because a bug that was never planted is the same defect as a probe
// that is always null.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-16, step "Schema drift — the repo must rebuild the database"):
//  CAN THE REPO REBUILD THE DATABASE? After cutover the database is the ONLY
//  copy of every player's progression, and disaster recovery rests entirely
//  on "we can rebuild the schema from the repo". On 2026-08-14 that was
//  FALSE — 15 objects existed in production and in no file, and applying the
//  migrations in filename order got 23 of 41 files in — and there was no
//  test that could have said so. This replays supabase/schema.sql + every
//  migration onto a real in-process PostgreSQL in the order declared by
//  the apply order (tools/lib/apply-order.mjs), then fingerprints the result against a
//  committed baseline. It ALSO fails if a new migration is not placed in
//  that order, so a file cannot be silently omitted from a rebuild.
//  No credentials; production untouched.
//
//  --mutate plants seven real defects in the real migration text (a gutted
//  reconstruction, a vanished policy, a renamed column, RLS switched off on
//  a watched table AND on an unwatched one, a silent type change, and the
//  A11 lockdown GUC removed) and demands every one is caught. This repo has
//  shipped a guard that asserted nothing twelve times; this one does not get
//  to claim it works.
//
//  --live-selftest proves the PRODUCTION half can fail. That half cannot run
//  here (it needs a live database, and no credentials belong in CI), but the
//  classifier behind it can: it plants a prod-only table, a repo-only table,
//  a changed table, a changed category with no per-table breakdown, and a
//  partial paste, and requires each to be reported. From 2026-08-14 to
//  2026-08-30 the production delta was unfalsifiable prose that had been
//  measured exactly once; this is what stops it going back to that.
//
//  Its own job since 2026-11-28 (db-replay-16's header). It seeds bystander rows into its replay, so it never read
//  the snapshot db-replay's verify builds: a cold replay there and here alike.
// ════════════════════════════════════════════════════════════════════════

import { newerListHolds } from '../tools/lib/whole-list.mjs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, bootReplay, inventory, CATEGORIES, manifest, QUERIES, chainFiles, closeReplays } from './schema-replay.mjs';
import { CHAIN_FILE } from '../tools/lib/apply-order.mjs';

const BASELINE = join(ROOT, 'tests', 'schema-drift.baseline.json');
const argv = process.argv.slice(2);

// ── THE PRODUCTION HALF (--live-sql / --live-compare), added 2026-08-30 ─────
// Blind spot (A) in the header: a credential-free replay cannot see an object
// that exists in production and in no file. That was answered by `open` prose in
// the baseline, MEASURED ONCE on 2026-08-14 and never again — and prose does not
// go red. These two modes make the measurement a repeatable ritual instead:
//
//   node tests/schema-drift.mjs --live-sql            -> read-only SQL to run on prod
//   node tests/schema-drift.mjs --live-compare r.json -> classify what came back
//
// No credentials live in the repo and none are needed: the SQL is pasted into
// whatever read-only path the operator already has (Supabase SQL editor, the
// MCP execute_sql tool), and the JSON result is fed back. Every divergence must
// be named in the baseline's known_production_delta.acknowledged or the compare
// exits 1 — so a NEW hand-patch on production goes red the first time anyone
// looks, and an acknowledged one that got fixed also goes red, so the list
// cannot rot in the other direction.
//
// The SQL is BUILT FROM `QUERIES` in schema-replay.mjs, never copied. A
// hand-copied second version of these catalog queries is how the repo and its
// own remeasurement instructions drift apart.
// Categories whose names carry a table prefix, so a mismatch can be narrowed to
// one table without shipping every name over the wire. columns -> "tbl.col …",
// constraints -> "tbl :: name".
const PER_TABLE = ['columns', 'constraints'];
const tableOfSql = "case when cat='columns' then split_part(nm,'.',1) else split_part(nm,' :: ',1) end";
const tableOfJs = (cat, nm) => (cat === 'columns' ? nm.split('.')[0] : nm.split(' :: ')[0]);

function liveSqlLevel1() {
  const parts = CATEGORIES.map((c) => `  select '${c}'::text as cat, nm from (${QUERIES[c]}) q_${c}`);
  return `-- READ-ONLY. Generated by: node tests/schema-drift.mjs --live-sql
-- Run against production, then: node tests/schema-drift.mjs --live-compare <result.json>
with p as (
${parts.join('\n  union all\n')}
)
select 'cat'::text as kind, cat as name, count(*)::int as n,
       md5(string_agg(nm, chr(10) order by nm)) as sum
  from p group by cat
union all
select 'tbl', cat||' '||${tableOfSql},
       count(*)::int, md5(string_agg(nm, chr(10) order by nm))
  from p where cat in (${PER_TABLE.map((c) => `'${c}'`).join(',')}) group by 2
order by 1, 2;`;
}

function liveSqlLevel2(cat) {
  if (!CATEGORIES.includes(cat)) {
    const e = new Error(`unknown category "${cat}". One of: ${CATEGORIES.join(', ')}`);
    e.harness = true; throw e;
  }
  return `-- READ-ONLY. Full object list for the "${cat}" category.
select '${cat}'::text as kind, nm as name, 0::int as n, ''::text as sum
  from (${QUERIES[cat]}) q order by 2;`;
}

const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');

/** Local equivalent of the level-1 query, computed from a replay inventory. */
function localLevel1(inv) {
  const cat = new Map();
  const tbl = new Map();
  for (const c of CATEGORIES) {
    const list = [...inv[c]].sort();
    cat.set(c, [list.length, md5(list.join('\n'))]);
    if (!PER_TABLE.includes(c)) continue;
    const g = new Map();
    for (const nm of list) {
      const t = tableOfJs(c, nm);
      if (!g.has(t)) g.set(t, []);
      g.get(t).push(nm);
    }
    for (const [t, l] of g) tbl.set(`${c} ${t}`, [l.length, md5(l.sort().join('\n'))]);
  }
  return { cat, tbl };
}

/* THE BASELINE MERGES BY ITSELF (2026-12-24). It held a digest and a count of every list, two totals that every branch with a
   migration moved, so 37 of the 130 joins that conflicted in a day conflicted there, and each needed a replay to settle. The
   totals are derived here instead, the file is one object a line, and git keeps both sides' lines (.gitattributes merge=union;
   the empty last entry of each list keeps the commas whole). Nothing is trusted to the merge: the replay is compared with the
   merged list object by object, so a line a merge brought back, dropped or doubled wrongly is a difference, and red. */
const LIST_END = '';
const listOf = (list) => [...new Set(list || [])].filter((x) => x !== LIST_END).sort();
const digest = (inv) =>
  createHash('sha256')
    .update(CATEGORIES.map((c) => `${c}\n${listOf(inv[c]).join('\n')}`).join('\n--\n'))
    .digest('hex');

// The file's own bystander canary, planted away by the three self-check
// mutations below. It is the IN-MIGRATION half of the 2026-09-20 fix and it
// catches every one of them on its own — which is exactly why each mutation
// removes it first: what is being proved here is whether the REPLAY can see the
// class, not whether the migration can.
const DROP_CANARY = [
  `    -- (a5) THE CANARY READS BACK. The assertion that would have caught the
    --      2026-09-20 blanket delete on the database it was aimed at.
    select count(*) into v_byst1 from public.player_ledger
      where at < v_cut
        and user_id is distinct from v_uid and user_id is distinct from v_uid2;
    if v_byst1 <> v_byst0 then
      raise exception 'GATE(a5): the prune deleted % ledger row(s) belonging to REAL players (% -> %) - a self-check may not touch the money journal',
        v_byst0 - v_byst1, v_byst0, v_byst1;
    end if;`,
  '    -- (a5) removed by the mutation harness',
];

// ── A TRANSPORT THAT LIES ABOUT ROUND-TRIPPING ─────────────────────────────
// Seeded in front of 2026-09-23-frame-emit-from-apply.sql by the mutation
// `frame_control_transport_lies`. The credential-free replay has no realtime
// schema at all, so f10a/f10b/f10c/f10d are SKIPPED in every other run here —
// which means F1's new control had no coverage of the case that matters: a
// transport good enough to satisfy the control and not good enough to carry a
// frame. This is that transport. `realtime.send` lands the control's own
// throwaway topic and DROPS everything else, exactly as the real one behaves
// when the daily partition for the target topic is missing: it swallows, warns,
// and returns. The seed is a fixture for ONE mutation and is never part of the
// canonical chain, so it changes no fingerprint.
const LYING_TRANSPORT = `
create schema if not exists realtime;
create table if not exists realtime.messages (
  id          bigserial primary key,
  topic       text not null,
  event       text,
  payload     jsonb,
  private     boolean,
  extension   text,
  inserted_at timestamptz not null default now()
);
create or replace function realtime.send(payload jsonb, event text, topic text,
                                         private boolean default true)
returns void language plpgsql as $rt$
begin
  if topic like 'hr923-control:%' then
    insert into realtime.messages (topic, event, payload, private, extension)
    values (topic, event, payload, private, 'broadcast');
  end if;
end $rt$;
`;

// ── The DUPLICATING transport ───────────────────────────────────────────────
// Security RE-VERIFY 2026-09-23, N1 (SEC_PUSH_CHANNEL_M5_2026-09-23.md §2) —
// the OTHER direction of f10a's control, and the one its first form got wrong.
// This `realtime.send` is PRESENT and working in the only sense the control
// measured: it lands the control's throwaway topic. It simply lands everything
// TWICE. Read as `v_n <> 1`, f10a stood down and printed "an ABSENT transport"
// — on a transport that is there, and that f10c used to refuse outright as
// `the emitter armed sent 2 frame(s)`. f10a now RAISES on it. Same fixture
// shape as LYING_TRANSPORT above: one mutation only, never in the canonical
// chain, so it moves no fingerprint.
const DUPLICATING_TRANSPORT = `
create schema if not exists realtime;
create table if not exists realtime.messages (
  id          bigserial primary key,
  topic       text not null,
  event       text,
  payload     jsonb,
  private     boolean,
  extension   text,
  inserted_at timestamptz not null default now()
);
create or replace function realtime.send(payload jsonb, event text, topic text,
                                         private boolean default true)
returns void language plpgsql as $rt$
begin
  insert into realtime.messages (topic, event, payload, private, extension)
  values (topic, event, payload, private, 'broadcast');
  insert into realtime.messages (topic, event, payload, private, extension)
  values (topic, event, payload, private, 'broadcast');
end $rt$;
`;

// ── The mutation catalogue ─────────────────────────────────────────────────
// Each is a defect this repo could plausibly ship, planted in the real file.
// `expect` says which failure mode must fire: 'replay' (a file stops applying)
// or 'fingerprint' (everything applies but the resulting schema moved).
// `seedBefore` is the rare third shape: [[filename, sql]] committed immediately
// BEFORE that file runs, for a defect that lives in the ENVIRONMENT rather than
// in the repo — the property being proved is that the arm still bites in it.
const MUTATIONS = {
  drop_dr_table: {
    what: 'the bug_reports reconstruction is gutted — exactly the state the repo was in before 2026-08-14',
    expect: 'replay',
    patches: [['2026-08-10-dr-bug-reports-base.sql', [[
      'create table public.bug_reports (',
      'create table public.bug_reports_DECOY (',
    ]]]],
  },
  lose_a_policy: {
    what: 'a security policy silently vanishes from the rebuilt schema (the "join as self" class — a later file undoing an earlier one)',
    expect: 'fingerprint',
    patches: [['2026-08-10-dr-legacy-cloud-save.sql', [[
      'create policy "saves owner delete" on public.game_saves for delete using (auth.uid() = user_id);',
      '-- policy deleted by the mutation harness',
    ]]]],
  },
  rename_a_column: {
    what: 'a column name diverges from production — the defect that made game_events unrebuildable while every constraint NAME still matched',
    // Was 'fingerprint'. Re-measured 2026-08-30: the rename is now caught EARLIER,
    // as a replay failure, because the file's own self-check and then
    // 2026-08-23-game-events-bounds.sql both reference occurred_at/event_type. That
    // is stronger, not weaker — but it means this mutation no longer exercises the
    // `columns` fingerprint category. `silent_column_type` below still does, and is
    // the one to keep if these two are ever consolidated.
    expect: 'replay',
    patches: [['2026-08-10-dr-legacy-cloud-save.sql', [[
      '      occurred_at timestamptz not null default now()\n    );',
      '      created_at timestamptz not null default now()\n    );',
    ]]]],
  },
  weaken_rls: {
    what: 'a table ends the chain with row level security OFF — world-open while still carrying policies that make it look protected',
    expect: 'fingerprint',
    // Deliberately an explicit DISABLE, not a removed ENABLE. The first version
    // of this mutation removed `enable row level security` and SLIPPED, because
    // the ensure_rls event trigger silently re-enabled it — the backstop doing
    // its job. That was a true negative for the schema and a false pass for the
    // guard, and it is why the `rls` category exists at all. An explicit disable
    // is the defect ensure_rls cannot repair, and is the realistic shape: a
    // migration that turns RLS off, or a table that predates the trigger.
    patches: [['2026-08-13-drop-dead-leaderboard-views.sql', [[
      'do $$\ndeclare v_left text;\nbegin',
      'alter table public.player_state disable row level security;\ndo $$\ndeclare v_left text;\nbegin',
    ]]]],
  },
  rls_off_unwatched: {
    what: 'RLS turned off on a table no file-specific self-check asserts about (chat_blocks)',
    // Was 'fingerprint', on the reasoning that nothing else watched chat_blocks.
    // Re-measured 2026-08-30: 2026-08-23-client-grant-narrowing.sql now asserts
    // RLS is ON across the whole public schema and raises
    //   "RLS is OFF on chat_blocks — fix that FIRST; grants are the second lock"
    // so this is caught as a replay failure, by a check that fires DURING the
    // rebuild rather than after it. Strictly better coverage; the expectation is
    // corrected rather than the check weakened.
    //
    // THE `rls` FINGERPRINT CATEGORY IS STILL PROVEN — by `weaken_rls` above,
    // which lands after that global assertion and is caught via `fingerprint`.
    // Until 2026-08-30 it was NOT: a `$$`-mangling bug in the patcher turned that
    // mutation into a syntax error, so it passed as a replay catch and the `rls`
    // category had no live proof at all. If `weaken_rls` ever stops reporting
    // `via fingerprint`, the category is unproven again and needs a new arm.
    expect: 'replay',
    patches: [['2026-08-13-beta-invite-check-volatile.sql', [[
      'alter function public.beta_invite_check(text) volatile;',
      'alter function public.beta_invite_check(text) volatile;\nalter table public.chat_blocks disable row level security;',
    ]]]],
  },
  silent_column_type: {
    what: 'a column type changes with no self-check covering it — proves the `columns` category bites on its own, not only via a file self-check',
    expect: 'fingerprint',
    patches: [['2026-08-10-dr-legacy-cloud-save.sql', [[
      '      created_at timestamptz default now(),\n      primary key (blocker_id, blocked_id)',
      '      created_at date default now(),\n      primary key (blocker_id, blocked_id)',
    ]]]],
  },
  /* ── b353: THE DETECTOR'S OWN THREE ARMS ──────────────────────────────
     2026-08-16-engine-allowlist-claim-perks.sql restates hr_assert_grant_hygiene
     in order to record two reviewed engine grants. That is the one restatement
     in this repo whose damage is SILENT: a dropped check reads as a clean night.
     So each of its load-bearing arms gets a planted defect here, because "the
     migration applied" is not evidence that any of them can see failure. */
  blind_engine_pin: {
    what: 'the widened allowlist ships with check (7) neutered — the detector can no longer see ANY unlisted engine grant, which is what "stop the detector raising" looks like when it is done the wrong way',
    expect: 'replay', // §4(C)'s mutation arm raises DETECTOR IS BLIND
    patches: [['2026-08-16-engine-allowlist-claim-perks.sql', [[
      '       and p.oid::regprocedure::text <> all (c_engine_allow);',
      '       and false;   -- neutered by the mutation harness',
    ]]]],
  },
  allowlist_deletes_an_entry: {
    what: 'the LIVE detector carries an engine capability the new file does not, so applying it would silently delete a reviewed grant — the clan_members "join as self" defect aimed at the allowlist',
    expect: 'replay', // §1(a) refuses to install and names the entry
    patches: [['2026-08-11-grant-hygiene.sql', [[
      "    'hr_apply(uuid,integer,bigint,uuid,jsonb)',",
      "    'hr_apply(uuid,integer,bigint,uuid,jsonb)',\n    'hr_ghost_capability(uuid)',",
    ]]]],
  },
  allowlist_partial_hand_edit: {
    what: 'the LIVE detector already carries ONE of the two entries — somebody edited the allowlist by hand and the migration would overwrite that decision',
    expect: 'replay', // §1(c) refuses on exactly-one-of-two
    patches: [['2026-08-11-grant-hygiene.sql', [[
      "    'hr_rate_gate(uuid,integer,text)'\n  ];",
      "    'hr_rate_gate(uuid,integer,text)',\n    'hr_perks_of(uuid,integer)'\n  ];",
    ]]]],
  },
  /* ── 2026-09-20: THE CLASS THE BYSTANDER SEED EXISTS FOR ────────────────
     Three shapes of the same defect: the statement as it was actually written,
     the SILENT version of it, and the same thing one level down through a prune
     function that is global by construction. All three plant the file's own
     bystander canary away first — the canary is the in-migration half of the
     fix and would otherwise catch every one of them, hiding whether the REPLAY
     can see the class at all. Before the seed, mutation 1 applied cleanly and
     this guard reported OK. */
  selfcheck_global_prune: {
    what: 'a section-4 self-check prunes player_ledger with no owner predicate — the 2026-09-19 statement, restored verbatim, and the production 23514 with it',
    // The aged bystander is deletable; the LIVE one is inside the retention
    // window, so hr_ledger_immutable refuses it and the file stops applying.
    // That is the production failure, reproduced credential-free.
    expect: 'replay',
    patches: [['2026-09-19-lifetime-facts-off-the-ledger.sql', [
      DROP_CANARY,
      [`    delete from public.player_ledger
     where user_id in (v_uid, v_uid2) and at < v_cut;`,
       `    delete from public.player_ledger where at < now() - interval '1 day';`],
    ]]],
  },
  selfcheck_silent_prune: {
    what: 'a blanket delete on player_ledger in a self-check that is NOT inside the rolled-back subtransaction — it commits, nothing raises, and a real player\'s aged history is simply gone',
    // THE SHAPE THAT ACTUALLY COSTS ROWS. The verbatim 2026-09-19 statement sat
    // inside the block that HR_ROLLBACK_SENTINEL rolls back, so on a database
    // where the trigger permitted it the delete would have been undone — which
    // is why the house rule is "rolled back or not" rather than "unless it is
    // rolled back". This plants the same statement in the part of the same DO
    // block that COMMITS with the file (after the exception handler, beside the
    // leak check). The in-window bystander is untouched, so no trigger fires and
    // nothing in the chain raises: the only evidence that anything happened is
    // an aged row that is no longer there, and the seed is the only thing that
    // can see it.
    expect: 'bystander',
    patches: [['2026-09-19-lifetime-facts-off-the-ledger.sql', [[
      `  -- (z) THE LEAK CHECK - the fixture is gone, so every gate above ran inside the`,
      `  delete from public.player_ledger where at < v_cut;

  -- (z) THE LEAK CHECK - the fixture is gone, so every gate above ran inside the`,
    ]]]],
  },
  wipe_keeps_ledger: {
    what: 'the declared clean-slate wipe moves player_ledger from its WIPE list to its KEEP list — it applies, its own self-check has nothing to say about a kept table, and a money journal survives the clean slate',
    // The second half of the bystander property past the wipe (assertBystanders):
    // the rows were present immediately before the wipe and must be gone after.
    expect: 'bystander',
    patches: [['2026-10-21-closed-rebuild-wipe.sql', [
      ["'player_farm', 'player_intents', 'player_inventory', 'player_ledger',",
       "'player_farm', 'player_intents', 'player_inventory',"],
      ["'beta_invites', 'beta_signup_log', 'bug_reports', 'chat_blocks', 'profiles',",
       "'beta_invites', 'beta_signup_log', 'bug_reports', 'chat_blocks', 'profiles', 'player_ledger',"],
    ]]],
  },
  selfcheck_global_prune_fn: {
    what: 'a self-check calls the real retention prune — global by construction — without narrowing its reach to the probe first',
    // Caught by that file's own bystander canary (e10b), which is the layer
    // this mutation exists to keep honest: if e10b ever stops firing, this
    // arm reports `bystander` instead and the seed catches it one file later.
    expect: 'replay',
    patches: [['2026-09-18-ledger-rollup-currencies.sql', [[
      '    update public.hr_ledger_config set retain_days = 3650 where only_row;',
      '    -- scope narrowing removed by the mutation harness',
    ]]]],
  },
  selfcheck_rollback_not_asserted: {
    what: 'the ledger-rollup self-check stops rolling back, so its probe rows COMMIT into the money journal — the leak 2026-09-18 believed rather than asserted until GATE(z)',
    // Drop the sentinel and the subtransaction ends normally: every probe
    // player_ledger row, the rollup rows the prune wrote from them and the
    // widened retention window all commit. Before GATE(z) the file's own notice
    // still said "probe rows rolled back" and nothing contradicted it.
    expect: 'replay',
    patches: [['2026-09-18-ledger-rollup-currencies.sql', [[
      "    raise exception 'HR918_ROLLBACK_OK';",
      '    -- sentinel removed by the mutation harness: the block now COMMITS',
    ]]]],
  },
  selfcheck_backfill_scope_dropped: {
    what: 'the 2026-09-19 gate calls the backfill UNSCOPED again, so the self-check upserts player_progress for every character with a turn-in (S-LF-1)',
    // GATE(a6) reads the function's own reported row counts; v_uid2 also has a
    // turn-in, so an unscoped call reports 2 characters where the scope permits
    // exactly 1. This is the arm that makes the scope a measurement rather than
    // a comment.
    expect: 'replay',
    patches: [['2026-09-19-lifetime-facts-off-the-ledger.sql', [[
      `    v_bf := public.hr_backfill_lifetime_facts(v_uid);
    if coalesce((v_bf->>'finds')::bigint, 0) < 3 then`,
      `    v_bf := public.hr_backfill_lifetime_facts();
    if coalesce((v_bf->>'finds')::bigint, 0) < 3 then`,
    ]]]],
  },
  /* ── 2026-09-22, Security F1 on the Bestiary trophy ladder ─────────────
     hr_trophy_of parses `trophy:<monster>:<stage>` and casts the tail to int.
     The regex it shipped with, `^[1-9][0-9]*$`, admits an ELEVEN-digit tail,
     which the cast in the target list then overflows. The read runs on every
     accrual and its savepoint degrades on 42883 ONLY, so the 22003 rethrows
     and that character's progression reads are dead permanently. The file's
     §5(f2) arm inserts exactly that row under its own probe uuid and requires
     the projection to ANSWER; this mutation restores the unbounded class and
     requires the arm to catch it, because a self-check that has never been red
     is not a self-check. */
  trophy_stage_unbounded: {
    what: "hr_trophy_of's stage class is unbounded again, so an 11-digit key overflows the ::int on the read path every accrual takes",
    expect: 'replay', // §5(f2) raises: an out-of-range stage overflowed … 22003
    patches: [['2026-09-22-trophy-claim.sql', [[
      "     and split_part(pp.key, ':', 3) ~ '^[1-9][0-9]{0,2}$'",
      "     and split_part(pp.key, ':', 3) ~ '^[1-9][0-9]*$'",
    ]]]],
  },
  /* ── 2026-09-23, the M5 push channel's e4 arm ─────────────────────────
     The frame-push self-check asserts that hr_tick_settle's SHADOW branch
     pays nothing and pushes nothing, so a dry-run tick can never write
     player_state and can never hand a client a frame. Three mutations,
     because the arm has three ways to stop biting and they fail
     independently:

       · homes_on_nothing — it asked `to_regprocedure('public.hr_tick_settle
         (int)')` for the body, a one-argument form that has never existed
         (the fence's door takes nine), so the lookup answered NULL, the arm
         printed a NOTICE and skipped, and every apply since reported a
         property nothing had measured. The existence test is now by NAME and
         finding none RAISES (e4c); this spells a signature into the name
         again, exactly as the defect did.
       · shadow_emits_a_frame / shadow_pays — the arm no longer grades
         hr_tick_settle's source text (a `--` or `/*` inside a string literal
         hid a real hr_apply call site from it, and `return` matched inside a
         raise notice; Security RE-VERIFY 3, R5 and R6 — both reproduced).
         It EXECUTES a shadow settle and requires zero frames and an unmoved
         player_state, so these two plant exactly that: a shadow branch that
         writes player_state before returning, and one that moves gold before
         returning. Both are scoped to the frame-push file's OWN probe uuid,
         so the fence's e13 still sees an untouched shadow settle and the
         refusal is attributable to this arm and to nothing else. */
  frame_e4_homes_on_nothing: {
    what: "the frame-push e4 arm names an hr_tick_settle that pg_proc cannot match, so the shadow-branch claim is graded against no function at all",
    expect: 'replay', // e4c raises: no public.hr_tick_settle is installed …
    patches: [['2026-09-22-frame-push-channel.sql', [[
      "     where n.nspname = 'public' and p.proname = 'hr_tick_settle';",
      "     where n.nspname = 'public' and p.proname = 'hr_tick_settle(int)';",
    ]]]],
  },
  frame_e4_shadow_emits_a_frame: {
    what: "hr_tick_settle's shadow branch bumps player_state.version before returning, so a DRY-RUN tick pushes a frame and the client raises its floor to a payment that never happened",
    expect: 'replay', // e4b raises: a SHADOW settle emitted 1 frame(s) …
    patches: [['2026-09-21-world-tick-settle-fence.sql', [[
      "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
      "    if p_user = '00000000-0000-4000-8000-00000000fa3e'::uuid then\n"
      + "      update public.player_state set version = version + 1\n"
      + "       where user_id = p_user and slot = p_slot;\n"
      + "    end if;\n"
      + "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
    ]]]],
  },
  frame_e4_shadow_pays: {
    what: "hr_tick_settle's shadow branch moves gold before returning — no frame, because `version` did not move, so only the value assertion can see that a dry run paid",
    expect: 'replay', // e4d raises: a SHADOW settle moved player_state (gold …)
    patches: [['2026-09-21-world-tick-settle-fence.sql', [[
      "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
      "    if p_user = '00000000-0000-4000-8000-00000000fa3e'::uuid then\n"
      + "      update public.player_state set gold = gold + 1\n"
      + "       where user_id = p_user and slot = p_slot;\n"
      + "    end if;\n"
      + "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
    ]]]],
  },
  /* ── 2026-09-23, Security RE-VERIFY 4, R7 ────────────────────────────
     The three above plant a DIRECT `update public.player_state`, which
     bypasses hr_apply entirely — so they are green whether or not e4's
     probe settle runs as hr_engine, and `--mutate`'s green said nothing
     about the one line the arm's meaning rests on. This plants what a real
     regression looks like instead: the shadow branch reaches hr_apply and
     DISCARDS its answer (Security's case E′), so nothing returns an error
     for e4a to see and only the frame counter and the value compare are
     left. Called as the apply's role, hr_apply's impersonation seam answers
     forbidden_impersonation, writes nothing, and the chain APPLIES — the
     arm passing on a function that reached hr_apply. Called as hr_engine it
     pays, the trigger fires, and e4b (then e4d) refuse. Probe-scoped to
     e4's own uuid, so the fence's e13 sees an untouched shadow settle and
     the refusal is this arm's alone. */
  frame_e4_shadow_reaches_hr_apply: {
    what: "hr_tick_settle's shadow branch calls hr_apply for the probe and throws the answer away, so a dry-run tick pays and pushes a frame while still reporting mode=shadow",
    expect: 'replay', // e4b raises: a SHADOW settle emitted 1 frame(s) …
    patches: [['2026-09-21-world-tick-settle-fence.sql', [[
      "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
      "    if p_user = '00000000-0000-4000-8000-00000000fa3e'::uuid then\n"
      + "      perform public.hr_apply(p_user, p_slot, p_version, p_intent_id, p_delta);\n"
      + "    end if;\n"
      + "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
    ]]]],
  },
  /* ── 2026-09-23, the emit-from-apply seam ────────────────────────────
     2026-09-23-frame-emit-from-apply.sql moves the emit off the AFTER UPDATE
     trigger and into hr_apply, handing it the envelope hr_apply already
     built. Six mutations, one per EXECUTED property of its §9 self-check,
     because the six fail independently and five of them are invisible to any
     amount of reading:

       · reprojects        — f2. The property the whole file buys: ONE
         hr_state_of per accepted write. The call site asks for a FRESH
         projection instead of passing the envelope in hand, which is exactly
         the 9.4–9.7 ms p95 inside hr_apply's row lock that SEC §2.2 refused.
         Counted by the delegating stand-in over hr_state_of, not by a grep.
       · trigger_left_armed — f0/f7. The two drops are taken out, so the old
         trigger survives beside the new call site: two frames for one write,
         the second of which raises no floor and drops as a duplicate, and the
         second projection is back inside the lock.
       · shadow_emits      — f5. A dry-run tick reaches hr_apply, so it pays
         AND pushes; the client raises its floor to a version for a payment
         that was never made. Scoped to THIS file's probe uuid, so the
         frame-push file's own e4 and the fence's e13 still see an untouched
         shadow settle.
       · refusal_emits     — f6. The `ok` half of the gate is dropped. A
         version_conflict carries the row's real version in its payload, so
         the emitter fires on a call that wrote nothing at all.
       · synthesised       — f4. The call site doctors the version it hands
         the emitter. A frame the database did not stamp is a floor the
         client raises past the real frame at that version, which is then
         dropped as a duplicate — the failure is permanent and silent.
       · push_failure_fails_payment — f3. The call site's handler RE-RAISES
         instead of swallowing. `exception when others then` is still there,
         so f8b's source read stays green and only the executed arm sees it:
         the deliberately throwing probe emitter's failure escapes hr_apply
         and takes a committed, journalled payment with it. */
  frame_emit_reprojects: {
    what: "hr_apply hands the emitter a FRESH hr_state_of instead of the envelope it already computed, so every accepted write pays for two projections inside the row lock again",
    expect: 'replay', // f2 raises: one accepted write made 2 hr_state_of call(s), not 1
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "      perform public.hr_frame_send(v_uid, v_slot, v_out);",
      "      perform public.hr_frame_send(v_uid, v_slot, public.hr_state_of(v_uid, v_slot));",
    ]]]],
  },
  frame_trigger_left_armed: {
    what: "the AFTER UPDATE trigger and hr_frame_emit survive beside the new call site, so one accepted write emits two frames and re-reads the projection inside the lock",
    expect: 'replay', // f0 raises: the trigger hr_frame_push is still on player_state
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "drop trigger if exists hr_frame_push on public.player_state;\n"
      + "drop function if exists public.hr_frame_emit();",
      "-- (the trigger path is LEFT ARMED for the mutation proof)",
    ]]]],
  },
  frame_shadow_emits: {
    what: "hr_tick_settle's shadow branch reaches hr_apply for the emit-from-apply probe, so a DRY-RUN tick pays and pushes a frame while still reporting mode=shadow",
    expect: 'replay', // f5 raises: a SHADOW settle emitted 1 frame(s)
    patches: [['2026-09-21-world-tick-settle-fence.sql', [[
      "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
      "    if p_user = '00000000-0000-4000-8000-00000000fb3e'::uuid then\n"
      + "      perform public.hr_apply(p_user, p_slot, p_version, p_intent_id, p_delta);\n"
      + "    end if;\n"
      + "    return jsonb_build_object('ok', true, 'mode', 'shadow', 'paid', false,",
    ]]]],
  },
  frame_refusal_emits: {
    what: "the emit gate drops its `ok` half, so a REFUSED intent pushes a frame — a version_conflict carries the row's real version, and nothing was written",
    expect: 'replay', // f6 raises: a REFUSED intent emitted 1 frame(s)
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "  if coalesce(v_out->>'ok', 'false') = 'true'\n"
      + "     and (v_out->>'version')::bigint is distinct from p_version then",
      "  if (v_out->>'version')::bigint is distinct from p_version then",
    ]]]],
  },
  frame_synthesised_version: {
    what: "hr_apply hands the emitter a version one ahead of the row it wrote, so the client raises its floor past the real frame and drops it as a duplicate for the rest of the session",
    expect: 'replay', // f4 raises: the emitter was handed frame N+1 for a row at version N
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "      perform public.hr_frame_send(v_uid, v_slot, v_out);",
      "      perform public.hr_frame_send(v_uid, v_slot,\n"
      + "        jsonb_set(v_out, '{version}', to_jsonb((v_out->>'version')::bigint + 1)));",
    ]]]],
  },
  frame_push_failure_fails_payment: {
    what: "hr_apply's frame handler RE-RAISES instead of swallowing, so a transport failure rolls back a payment that is already computed, clamped and journalled — and f8b's source read stays green on it",
    expect: 'replay', // the probe's HR923_DELIBERATE_PUSH_FAILURE escapes hr_apply; f3's arm is what fires it
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "    exception when others then\n"
      + "      raise warning 'hr_apply: frame % for %/% not sent (%) — the write is committed anyway',\n"
      + "        v_out->>'version', v_uid, v_slot, sqlerrm;",
      "    exception when others then\n"
      + "      raise;",
    ]]]],
  },
  /* ── 2026-09-23, Security review of frame-emit-from-apply, F4 ─────────
     f7b is the arm the review asked for: the REPLAYED intent, EXECUTED
     rather than argued. This plants what it exists to see — the emit
     HOISTED ABOVE step (3)'s early return — so a second call on an
     intent_id the database has already answered pushes a duplicate frame
     at a version the client has applied, and the real frame at that
     version is dropped with it.

     IT IS PLANTED IN §5's PATCHER, NOT IN THE BODY hr_apply IS AUTHORED
     IN. A first draft edited 2026-09-14-hr-apply-restatement.sql and
     `--mutate` went green on it — but on that file's OWN §3(a) md5 pin
     ("the installed body is not the one this file states it installs"),
     nine files earlier, so f7b never ran and the arm was decoration
     wearing a pass. Hoisting it here is also the truer shape of the
     regression: a FUTURE PATCHER of hr_apply moving the call, which is
     exactly what F4 says no arm in this file would have seen.

     Spelled `hr_frame_send(` UNQUALIFIED on purpose. f0d refuses a body
     that carries more than one `public.hr_frame_send(`, and it would
     refuse this before f7b could grade it; hr_apply is
     `set search_path to 'public'`, so the unqualified call resolves to the
     same function and f0c/f0d/f8/f8b all still read the one real call
     site. Nothing else in the chain replays an intent under the probe's
     uuid, and this file is last in the order. */
  frame_replay_emits: {
    what: "a later patch hoists hr_apply's frame call above step (3)'s replay short-circuit, so a REPLAYED intent pushes a duplicate frame at a version the client has already applied",
    expect: 'replay', // f7b raises: a REPLAYED intent emitted 1 frame(s)
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "  v_def := replace(v_def, c_anchor, c_anchor || c_add);\n"
      + "  execute v_def;",
      "  v_def := replace(v_def, c_anchor, c_anchor || c_add);\n"
      + "  v_def := replace(v_def,\n"
      + "    $h$      return public.hr_state_of(v_uid, v_slot) || jsonb_build_object('replayed', true);$h$,\n"
      + "    $h$      begin perform hr_frame_send(v_uid, v_slot, public.hr_state_of(v_uid, v_slot));\n"
      + "      exception when others then null; end;\n"
      + "      return public.hr_state_of(v_uid, v_slot) || jsonb_build_object('replayed', true);$h$);\n"
      + "  execute v_def;",
    ]]]],
  },
  /* ── 2026-09-23, Security review of frame-emit-from-apply, F8 ─────────
     f1 proves the payload byte-identical on a write where `v_out` simply IS
     hr_state_of(...). f1g re-proves it on the branch where it is NOT: a
     hearthfind apply, where hr_apply jsonb_sets a receipt into the envelope
     AFTER the projection was taken. This plants the defect that branch can
     carry and that no other arm can see — the receipt folded into a
     PROJECTED key instead of alongside it, so a player who finds a trophy
     is pushed a frame that is not their row.

     f1/f1c cannot see it: the ordinary accepted write they grade never
     enters the branch. f1f/f1g2 cannot see it either: the key SET is
     unchanged — `state` is on both sides, and it is its CONTENT that stops
     being the row. Only a byte comparison taken ON THE BRANCH sees it.
     Planted through §5's patcher for the same reason frame_replay_emits
     is (2026-09-14-hr-apply-restatement.sql pins its own body's md5 nine
     files earlier, so a mutation there is graded by that pin and f1g never
     runs). */
  frame_hearthfind_receipt_folds_into_state: {
    what: "hr_apply edits the envelope's projected `state` key after the projection is taken, writing the hearthfind receipt into it, so on a find the frame the client applies is not the row the database holds",
    expect: 'replay', // f1g raises: on a HEARTHFIND apply the payload … is NOT the payload a fresh projection builds
    patches: [['2026-09-23-frame-emit-from-apply.sql', [[
      "  v_def := replace(v_def, c_anchor, c_anchor || c_add);\n"
      + "  execute v_def;",
      "  v_def := replace(v_def, c_anchor, c_anchor || c_add);\n"
      + "  v_def := replace(v_def,\n"
      + "    $h$      v_out := jsonb_set(v_out, '{hearthfind}', v_hf_out);$h$,\n"
      + "    $h$      v_out := jsonb_set(v_out, '{hearthfind}', v_hf_out);\n"
      + "      v_out := jsonb_set(v_out, '{state}', v_hf_out);$h$);\n"
      + "  execute v_def;",
    ]]]],
  },
  /* ── 2026-09-23, Security review of frame-emit-from-apply, F1 ─────────
     F1's fix adds f10a, a positive control that SKIPS f10b/f10c/f10d when
     realtime.send does not round-trip — because a swallowed transport
     error arrives at f10c as "the emitter sent 0 frames" and aborts a
     money-path apply with a message that reads like a property violation.
     The danger of that fix is that it becomes a bypass, so this plants the
     case that separates a control from an excuse: a transport that LIES —
     it round-trips f10a's throwaway topic and silently drops everything
     else, which is exactly the shape realtime.send has when the daily
     partition for the real topic is missing (it swallows and warns). f10a
     is satisfied, grading proceeds, and f10c must still REFUSE.

     It needs no patch: the defect is the ENVIRONMENT, and the property is
     that the arm still bites in it. So it is the one mutation that seeds
     instead of patching — a realtime schema in front of the file, which
     the credential-free replay otherwise does not have at all (which is
     why f10b is SKIPPED in every other run here, and why this class had no
     coverage until now). */
  frame_control_transport_lies: {
    what: "realtime.send round-trips f10a's control topic and silently drops the emitter's frame — a WORKING transport that lies, which f10a must not excuse and f10c must still refuse",
    expect: 'replay', // f10c raises: the emitter armed sent 0 frame(s), expected exactly 1
    patches: [],
    seedBefore: [['2026-09-23-frame-emit-from-apply.sql', LYING_TRANSPORT]],
  },
  /* ── 2026-09-23, Security RE-VERIFY of frame-emit-from-apply, N1 ───────
     The sibling above proves f10a does not become a bypass for a transport
     that DROPS. This proves it does not become one for a transport that
     DUPLICATES — the case F1's first, undirected `v_n <> 1` handed back to
     the skip branch, where a present-and-broken transport was reported as
     an absent one and the apply passed. It is the same arm and the other
     direction, so it is planted as its own mutation rather than folded in:
     `lies` is caught by f10c and `duplicates` must be caught by f10a
     ITSELF, before f10b/c/d are believed, and one seed cannot show both. */
  frame_control_transport_duplicates: {
    what: "realtime.send delivers every broadcast twice — a PRESENT, duplicating transport that f10a's control must REFUSE rather than excuse as absent (Security N1)",
    expect: 'replay', // f10a raises: the control send counted back 2 rows — this transport duplicates
    patches: [],
    seedBefore: [['2026-09-23-frame-emit-from-apply.sql', DUPLICATING_TRANSPORT]],
  },
  /* ── 2026-10-07, frame-emit-online-only (REL_M5_FLIP F4c, W2) ──────────
     §9 installs a PROBE realtime transport where the schema is absent, so
     its frame counts (v4–v9) EXECUTE in this replay rather than skipping.
     frame_send_skips_gate is the proof of that: the gate's text stays in
     front of the send (v0's source read is satisfied) and only the executed
     offline settle at v4 can see that it no longer drops anything. */
  frame_send_skips_gate: {
    what: "hr_frame_send keeps the gate's text but no longer acts on it, so every tick frame for an offline character goes out — 28,800 per character-month against a 2 M quota",
    expect: 'replay', // v4 raises: an OFFLINE character's tick settle sent 1 frame(s)
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "    if not public.hr_frame_wanted(p_user, p_slot) then return; end if;",
      "    if not public.hr_frame_wanted(p_user, p_slot) and false then return; end if;",
    ]]]],
  },
  frame_offline_tick_wanted: {
    what: "hr_frame_wanted answers true for a tick frame whoever is watching, so the gate is decoration",
    expect: 'replay', // v2c raises: a tick frame for a character that has NEVER heartbeat was wanted
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "  return v_seen is not null\n     and v_seen >  now() - c_ttl",
      "  return true or v_seen is not null\n     and v_seen >  now() - c_ttl",
    ]]]],
  },
  frame_http_gated: {
    what: "the gate stops distinguishing origins, so an HTTP-originated envelope for a character with no fresh heartbeat is dropped — the brief keeps HTTP unchanged",
    expect: 'replay', // v2a raises: a NON-tick frame for a never-seen character was suppressed
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "  if coalesce(current_setting('hr.frame_origin', true), '') <> 'tick' then\n    return true;\n  end if;",
      "  if false then\n    return true;\n  end if;",
    ]]]],
  },
  frame_ttl_widened: {
    what: "the online TTL is widened to an hour, so a tab closed 59 minutes ago still costs a frame every 90 s",
    expect: 'replay', // v2e raises: a 10-minute-old heartbeat counted as online
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "c_ttl  constant interval := interval '75 seconds';",
      "c_ttl  constant interval := interval '1 hour';",
    ]]]],
  },
  frame_future_stamp_online: {
    what: "a last_seen_at in the future reads as online, so one garbage stamp pins a character's frames on forever",
    expect: 'replay', // v2i raises: a heartbeat from the FUTURE counted as online
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "     and v_seen >  now() - c_ttl\n     and v_seen <= now() + interval '60 seconds';",
      "     and v_seen >  now() - c_ttl;",
    ]]]],
  },
  frame_tick_marker_lost: {
    what: "hr_tick_settle no longer marks its transaction, so the gate reads every tick frame as HTTP and sends it to offline characters",
    expect: 'replay', // v1 raises: tick writers reach hr_apply without first marking the transaction
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "  --         character with no live window (2026-10-07-frame-emit-online-only.sql).\n"
      + "  perform set_config('hr.frame_origin', 'tick', true);",
      "  --         character with no live window (2026-10-07-frame-emit-online-only.sql).\n"
      + "  perform 1;",
    ]]]],
  },
  frame_party_marker_lost: {
    what: "hr_party_tick_settle no longer marks its transaction, so a party fan-out pushes a frame to every offline member",
    expect: 'replay', // v1 / v1b / v3 raise
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "  --         with no live window (2026-10-07-frame-emit-online-only.sql).\n"
      + "  perform set_config('hr.frame_origin', 'tick', true);",
      "  --         with no live window (2026-10-07-frame-emit-online-only.sql).\n"
      + "  perform 1;",
    ]]]],
  },
  frame_heartbeat_pays: {
    what: "an online character is paid double by the tick — the heartbeat, a client-triggered stamp, becomes worth gold",
    expect: 'replay', // v7 raises: the same delta paid differently ONLINE than OFFLINE
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "  --         character with no live window (2026-10-07-frame-emit-online-only.sql).\n"
      + "  perform set_config('hr.frame_origin', 'tick', true);",
      "  --         character with no live window (2026-10-07-frame-emit-online-only.sql).\n"
      + "  perform set_config('hr.frame_origin', 'tick', true);\n"
      + "  if public.hr_frame_wanted(p_user, p_slot) then\n"
      + "    p_delta := jsonb_set(p_delta, '{gold}', to_jsonb(coalesce((p_delta->>'gold')::bigint, 0) * 2));\n"
      + "  end if;",
    ]]]],
  },
  slot_threshold_lowered: {
    what: "the slot detector's safe-WAL line drops to 38 MB, so it pages after Postgres has already invalidated the slot",
    expect: 'replay', // s1e raises: safe_wal_size one byte under 384 MB was not flagged
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "c_min_safe constant numeric := 384 * 1048576;",
      "c_min_safe constant numeric := 38 * 1048576;",
    ]]]],
  },
  slot_w3_stale_expectation: {
    what: "the W3 arm goes back to 'exactly one publication row', so the healthy production shape (chat_messages in supabase_realtime) pages forever",
    expect: 'replay', // s1a raises: the HEALTHY production shape raised frames_double_published
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "             where coalesce((e->>'all_tables')::boolean, false)\n"
      + "                or (e->>'schema' = 'realtime' and e->>'rel' = 'messages')) x;",
      "            ) x;",
    ]]]],
  },
  slot_alert_not_deduped: {
    what: "the alert writer loses its ref dedupe, so a red slot files a row every five minutes — and the second insert in an hour aborts the cron run",
    expect: 'replay', // s3c: the second call raises unique_violation on maintenance_alerts.ref
    patches: [['2026-10-07-frame-emit-online-only.sql', [[
      "    on conflict (ref) do nothing;\n    get diagnostics v_one = row_count;",
      "    ;\n    get diagnostics v_one = row_count;",
    ]]]],
  },
  reopen_a11: {
    what: 'the beta_invites lockdown GUC is unset, so a rebuild leaves every invite code world-readable',
    expect: 'replay', // live-market-rls §3b raises without it, by design
    patches: [],
    manifestPatch: (m) => { delete m.gucs['hearthrise.beta_invites_lockdown_ok']; return m; },
  },
};

// ── THE BYSTANDER SEED (header item 4b) ────────────────────────────────────
// A user no migration has ever heard of, holding two ordinary combat rows. It
// is seeded immediately before the first tail migration whose self-check writes
// to player_ledger, so every later self-check runs against a journal that looks
// like production's rather than like an empty table.
//   · the AGED row is outside any retention window, i.e. DELETABLE by
//     hr_ledger_immutable — which is what makes a blanket prune silent.
//   · the LIVE row is inside it, so the trigger refuses, which is the exact
//     production error (23514) the 2026-09-20 apply took.
// Neither row is kind='hearthfind' and neither carries a probe_% item_id, so no
// existing gate's counts move: the seed is a bystander, not a fixture.
const BYSTANDER_UID = '00000000-0000-4000-b000-0000000b57a4';
const BYSTANDER_AT = '2026-09-18-ledger-rollup-currencies.sql';
const BYSTANDERS = `
insert into public.player_ledger (user_id, slot, kind, intent, gold, meta, at) values
  ('${BYSTANDER_UID}', 0, 'combat', 'bystander_aged', 12, '{}'::jsonb,
   now() - interval '400 days'),
  ('${BYSTANDER_UID}', 0, 'combat', 'bystander_live', 34, '{}'::jsonb,
   now() - interval '2 days');
`;

/* THE ONE DECLARED WIPE (Tyler 2026-10-14/15, supabase/migrations/
   2026-10-21-closed-rebuild-wipe.sql) truncates player_ledger ON PURPOSE, so
   "the bystanders survive to the end of the chain" stops being the property
   past that file. The property becomes two halves, both still checked:
     · every file BEFORE the wipe leaves both bystanders in place — captured by
       a seed that runs immediately before the wipe file, into a table of the
       harness's own schema `replay_probe` (not public, so no public inventory
       and no wipe classification sees it). Until 2026-11-19 these were TEMP
       tables: a temp table is session state, not in a data-directory snapshot,
       so the seeded chain end could not be cached and its last 598 files
       replayed on every run (tests/pglite-template.mjs SESSION_STATE);
     · the wipe itself removes them — a wipe that skipped the ledger would leave
       a player's money journal behind on a clean slate.
   A chain without the wipe file is judged exactly as before. */
const WIPE_FILE = '2026-10-21-closed-rebuild-wipe.sql';
const BYSTANDERS_PRE_WIPE = `
create schema if not exists replay_probe;
create table if not exists replay_probe.bystanders_pre_wipe (intent text);
insert into replay_probe.bystanders_pre_wipe
  select intent from public.player_ledger where user_id = '${BYSTANDER_UID}';
`;
/* ...and "gone after it" is read IMMEDIATELY after the wipe file (seeded before the next file), not at the chain
   end: the core rebuild's own wipe (2026-10-27-core-wipe.sql) truncates the ledger again later, and a chain-end
   read let it mask a 10-21 wipe that kept the ledger (schema-drift --mutate wipe_keeps_ledger SLIPPED). */
const BYSTANDERS_POST_WIPE = `
create schema if not exists replay_probe;
create table if not exists replay_probe.bystanders_post_wipe (n int);
insert into replay_probe.bystanders_post_wipe
  select count(*)::int from public.player_ledger where user_id = '${BYSTANDER_UID}';
`;

/**
 * Both bystander rows must still be there when the chain ends (or, on a chain
 * that carries the declared wipe, immediately before it — and gone after it). A
 * missing row is not a schema finding — it is a self-check that deleted a real
 * player's money history — so it is raised with its own flag and reported in
 * its own words.
 */
async function assertBystanders(db) {
  const wiped = (await db.query(`select to_regclass('replay_probe.bystanders_pre_wipe') is not null as t`)).rows[0].t;
  const { rows } = await db.query(
    wiped ? 'select intent from replay_probe.bystanders_pre_wipe order by intent'
          : 'select intent from public.player_ledger where user_id = $1 order by intent',
    wiped ? [] : [BYSTANDER_UID]);
  if (wiped) {
    const post = (await db.query(`select to_regclass('replay_probe.bystanders_post_wipe') is not null as t`)).rows[0].t;
    const left = post
      ? (await db.query('select coalesce(max(n), 0)::int as n from replay_probe.bystanders_post_wipe')).rows[0].n
      : (await db.query('select count(*)::int as n from public.player_ledger where user_id = $1',
        [BYSTANDER_UID])).rows[0].n;
    if (left !== 0) {
      const e = new Error(`THE DECLARED WIPE (${WIPE_FILE}) LEFT ${left} LEDGER ROW(S) BEHIND.\n`
        + '  It truncates player_ledger by ruling; a ledger row that survives it is a money journal\n'
        + '  on a clean slate.');
      e.bystander = true;
      throw e;
    }
  }
  const seen = rows.map((r) => r.intent);
  const missing = ['bystander_aged', 'bystander_live'].filter((i) => !seen.includes(i));
  if (!missing.length) return;
  const e = new Error(
    'A SELF-CHECK DELETED A ROW IT DID NOT CREATE.\n'
    + `  player_ledger rows missing after the chain: ${missing.join(', ')}\n`
    + `  They belong to ${BYSTANDER_UID}, a user no migration knows about, and were\n`
    + `  seeded before ${BYSTANDER_AT}. Some DO-block below that point prunes,\n`
    + '  deletes or updates player_ledger without scoping the statement to the rows\n'
    + '  it wrote itself. On production that statement is every player\'s money\n'
    + '  journal. See tests/selfcheck-no-global-dml.mjs for which file.');
  e.bystander = true;
  throw e;
}

async function fingerprint(patches, extraSeeds) {
  return (await chainEnd(patches, extraSeeds)).inv;
}

async function chainEnd(patches, extraSeeds, { raw = false } = {}) {
  // The bystander seed is unconditional (header item 4b); a mutation may add
  // its own, and two seeds on the SAME file concatenate rather than one
  // silently replacing the other.
  const seedBefore = new Map([[BYSTANDER_AT, BYSTANDERS]]);
  const chain = (await chainFiles()).map(([n]) => n);
  const wi = chain.indexOf(WIPE_FILE);
  if (wi >= 0) {
    seedBefore.set(WIPE_FILE, BYSTANDERS_PRE_WIPE);
    if (wi + 1 < chain.length) seedBefore.set(chain[wi + 1], BYSTANDERS_POST_WIPE);
  }
  for (const [file, sql] of extraSeeds || []) {
    seedBefore.set(file, (seedBefore.get(file) || '') + sql);
  }
  /* WHOLE chain on purpose: the fingerprint is the chain-end inventory. */
  const { db, cache } = await bootReplay(patches && patches.size
    ? { patches, seedBefore, fullChain: 'the fingerprint is the CHAIN-END inventory; every file judges it' }
    : { patches, seedBefore, raw });
  await assertBystanders(db);
  return { db, cache, inv: await inventory(db) };
}

// ── THE SECOND APPLY (CLAUDE.md §4, TESTING.md) ─────────────────────────────
// Both documents said this guard replays the chain "with a byte-identical second
// apply". Until 2026-11-19 no line of it applied any file twice: the promise
// pointed at nothing (found by lane/c-ops-gates while caching the replay). Now it
// does, on THE STAGED TAIL: the contiguous run of files at the END of the apply
// order whose note claims STAGED (tests/apply-order-honesty.mjs claimOf). Those
// are the files the Coordinator applies next and the only ones an operator ever
// runs twice (a retried apply, an apply after a partial failure); an applied file
// is never re-run. The tail is read from the notes, never from what this machine
// had cached, so the check means the same on a warm run, a cold one and --full.
//
// "Byte-identical" is measured, not asserted: the chain end is digested (every
// public function's full definition, every public table's rows as text, the
// inventory), the tail is applied again in order (each file atomically, self-check
// included), and the digest must not move. A file whose self-check refuses its own
// post-image, a catalogue that appends instead of rewriting, a counter that
// advances on every apply: each is red here, named by file and object.
//
// ONE CLASS OF COLUMN IS LEFT OUT: a WRITE STAMP, a time-typed column whose
// default is the clock (now(), current_timestamp, ...). It records when its row
// was written, and a second write honestly records a second time. MEASURED on the
// first run (2026-11-19, 18-file tail): the only two movements were stamps,
// hr_client_rpc_baseline.added_at (2027-05-28-faction-swap-cancel.sql) and
// hr_catalogue_meta's stamp (2027-06-05-harder-monsters-items-catalogue). A time
// column WITHOUT a clock default (an event's starts_at, a crop's planted_at) is
// hashed like any other, so a re-apply that restarts a window is still red.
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
  return { fns, rows, inv: digest(await inventory(db)) };
}

async function stagedTail() {
  const { claimOf } = await import('./apply-order-honesty.mjs');
  const m = await manifest();
  const tail = [];
  for (let i = m.order.length - 1; i >= 0; i--) {
    if (claimOf((m._order_notes || {})[m.order[i]]).kind !== 'staged') break;
    tail.unshift(m.order[i]);
  }
  return tail;
}

async function secondApply(db, tail) {
  const files = new Map(await chainFiles());
  const before = await stateDigest(db);
  const problems = [];
  const texts = [];
  for (const f of tail) texts.push((await readFile(files.get(f), 'utf8')).replace(/\r\n/g, '\n'));
  for (const [i, f] of tail.entries()) {
    const sql = texts[i];
    try { await db.exec(`begin;\n${sql}\ncommit;`); }
    catch (e) {
      await db.exec('rollback').catch(() => {});
      /* AN OLDER WHOLE LIST AFTER A NEWER ONE is refused on purpose (tools/lib/whole-list.mjs), and the refusal rolled back; tests/whole-list.mjs
         WL-3 plays the retry an operator really makes, the same file straight again */
      if (newerListHolds(String(e && e.message || e), texts.slice(i + 1))) continue;
      problems.push(`${f}: the second apply RAISED: ${String(e && e.message || e).split('\n')[0].slice(0, 240)}`);
    }
  }
  const after = await stateDigest(db);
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

/**
 * Pure classifier: production's rows vs a replay inventory. No IO, no exit — so
 * --live-selftest can plant divergences and require each to be reported.
 * @returns {{findings:{key:string,detail:string}[], provenCats:string[]}}
 */
function classifyLive(rows, inv) {
  const local = localLevel1(inv);
  const findings = [];          // {key, detail}

  const catRows = rows.filter((r) => r.kind === 'cat');
  const tblRows = rows.filter((r) => r.kind === 'tbl');
  const objRows = rows.filter((r) => CATEGORIES.includes(r.kind));

  // Level 1, per category. A category whose count AND hash match is proven
  // identical to production — no names needed.
  const badCats = new Set();
  for (const r of catRows) {
    const l = local.cat.get(r.name);
    if (!l) { findings.push({ key: `cat ${r.name}`, detail: 'category exists on production, not in the replay' }); continue; }
    if (l[0] !== Number(r.n) || l[1] !== r.sum) badCats.add(r.name);
  }
  for (const c of CATEGORIES) {
    if (!catRows.some((r) => r.name === c)) {
      findings.push({ key: `cat ${c}`, detail: 'the live result carries no row for this category — partial measurement' });
    }
  }

  // Level 1, per table — narrows a bad category to the tables responsible.
  const explained = new Set();
  for (const r of tblRows) {
    const key = `tbl ${r.name}`;
    const l = local.tbl.get(r.name);
    const [cat] = r.name.split(' ');
    if (!l) { findings.push({ key, detail: `on production with ${r.n} ${cat}, absent from the replay` }); explained.add(cat); continue; }
    if (l[0] !== Number(r.n) || l[1] !== r.sum) {
      findings.push({ key, detail: `production ${r.n}/${r.sum.slice(0, 8)} vs repo ${l[0]}/${l[1].slice(0, 8)}` });
      explained.add(cat);
    }
  }
  for (const [name, l] of local.tbl) {
    const key = `tbl ${name}`;
    if (tblRows.length && !tblRows.some((r) => r.name === name)) {
      findings.push({ key, detail: `built by the repo with ${l[0]} entries, absent on production` });
      explained.add(name.split(' ')[0]);
    }
  }

  // Level 2, exact names, for whatever categories were fetched in detail.
  const byCat = {};
  for (const r of objRows) (byCat[r.kind] = byCat[r.kind] || []).push(r.name);
  for (const [cat, names] of Object.entries(byCat)) {
    const prod = new Set(names);
    const repo = new Set(inv[cat]);
    for (const x of prod) if (!repo.has(x)) findings.push({ key: `obj ${cat} ${x}`, detail: 'on production, built by no file in the repo' });
    for (const x of repo) if (!prod.has(x)) findings.push({ key: `obj ${cat} ${x}`, detail: 'built by the repo chain, ABSENT on production' });
    explained.add(cat);
  }

  // A category that disagrees and that nothing above accounted for is an
  // UNRESOLVED measurement, not a pass — say so and name the drill-down.
  for (const c of badCats) {
    if (explained.has(c)) continue;
    findings.push({
      key: `cat ${c}`,
      detail: `disagrees with production and has no per-table breakdown — re-run with `
        + `\`node tests/schema-drift.mjs --live-sql=${c}\` and compare again`,
    });
  }

  return {
    findings,
    provenCats: CATEGORIES.filter((c) => !badCats.has(c) && catRows.some((r) => r.name === c)),
  };
}

/**
 * Classify what production returned against a fresh replay of the repo.
 * Exit 1 on any divergence that is not acknowledged in the baseline, and on any
 * acknowledged divergence that is no longer there (the list must not rot).
 */
async function liveCompare(file) {
  let rows;
  try {
    const raw = JSON.parse(await readFile(file, 'utf8'));
    // Accept either the bare array or {result:[…]} / {rows:[…]} wrappers, since
    // different consoles hand it back differently.
    rows = Array.isArray(raw) ? raw : (raw.result || raw.rows);
    if (!Array.isArray(rows)) throw new Error('not an array of rows');
  } catch (e) {
    const err = new Error(`could not read live result "${file}": ${e.message}\n`
      + '  Expected the JSON rows from  node tests/schema-drift.mjs --live-sql');
    err.harness = true; throw err;
  }

  const base = JSON.parse(await readFile(BASELINE, 'utf8'));
  const ack = new Map(
    ((base.known_production_delta || {}).acknowledged || []).map((a) => [a.key, a]));
  const inv = await fingerprint();
  const { findings, provenCats } = classifyLive(rows, inv);

  console.log('repo-vs-production, measured against the replay of this working tree');
  console.log(`  categories proven byte-identical: ${provenCats.join(', ') || '(none)'}`);

  let unacked = 0; let resolved = 0;
  for (const f of findings) {
    const a = ack.get(f.key);
    if (a) { console.log(`  acknowledged  ${f.key}\n                  ${f.detail}\n                  → ${a.why}`); }
    else { console.error(`  UNACKNOWLEDGED  ${f.key}\n                  ${f.detail}`); unacked++; }
  }
  for (const [key, a] of ack) {
    if (findings.some((f) => f.key === key)) continue;
    console.error(`  RESOLVED  ${key} is no longer divergent — remove it from`);
    console.error(`            known_production_delta.acknowledged in the baseline.`);
    console.error(`            It was: ${a.why}`);
    resolved++;
  }

  if (unacked || resolved) {
    console.error(`\n${unacked} unacknowledged divergence(s), ${resolved} stale acknowledgement(s).`);
    console.error('An object that exists in production and in no file is the drift this');
    console.error('guard cannot otherwise see. Explain it, fix it, or acknowledge it in');
    console.error('the baseline with a reason and a date — silence is not a measurement.');
    process.exit(1);
  }
  console.log(`\nlive delta: ${findings.length} divergence(s), all acknowledged. Record the date in`);
  console.log('known_production_delta.measured.');
}

/**
 * --live-selftest: PROVE the production comparison can see failure.
 *
 * This repo has shipped a guard that asserted nothing twelve times, and the
 * production delta in particular sat as unfalsifiable prose from 2026-08-14 to
 * 2026-08-30. A comparison that has only ever been run against a database that
 * agrees with it is not evidence. So: synthesize the result a production
 * IDENTICAL to the repo would return, plant one real divergence at a time, and
 * require each to be reported. Needs no credentials — it runs in CI.
 */
async function liveSelftest() {
  const inv = await fingerprint();
  const local = localLevel1(inv);
  const clean = [
    ...[...local.cat].map(([name, [n, sum]]) => ({ kind: 'cat', name, n, sum })),
    ...[...local.tbl].map(([name, [n, sum]]) => ({ kind: 'tbl', name, n, sum })),
  ];

  // Sanity: an identical production must produce ZERO findings, or every case
  // below would "pass" on the noise floor rather than on the planted defect.
  const base = classifyLive(clean, inv);
  if (base.findings.length) {
    const e = new Error(
      `--live-selftest: a production identical to the repo produced ${base.findings.length}\n`
      + `  finding(s) — the comparison has a false-positive floor and every case below\n`
      + `  would pass for the wrong reason. First: ${base.findings[0].key}`);
    e.harness = true; throw e;
  }
  if (base.provenCats.length !== CATEGORIES.length) {
    const e = new Error('--live-selftest: an identical production did not prove every category');
    e.harness = true; throw e;
  }

  const anyTbl = clean.find((r) => r.kind === 'tbl');
  const CASES = {
    prod_only_table: {
      what: 'a table exists in production and in NO file — the exact drift that motivated this guard',
      expect: 'tbl columns hr_forgotten_hotfix',
      rows: () => [...clean, { kind: 'tbl', name: 'columns hr_forgotten_hotfix', n: 3, sum: 'f'.repeat(32) }],
    },
    repo_only_table: {
      what: 'a table the repo chain builds is ABSENT on production — a migration that never actually applied',
      expect: `tbl ${anyTbl.name}`,
      rows: () => clean.filter((r) => r !== anyTbl),
    },
    changed_table: {
      what: 'a table whose shape diverges — the hand-patched-column class (hr_crops nullability)',
      expect: `tbl ${anyTbl.name}`,
      rows: () => clean.map((r) => (r === anyTbl ? { ...r, sum: '0'.repeat(32) } : r)),
    },
    changed_unbreakdownable_category: {
      what: 'a category with no per-table breakdown disagrees (a policy or function on production and in no file) — must NOT read as a pass',
      expect: 'cat policies',
      rows: () => clean.map((r) => (r.kind === 'cat' && r.name === 'policies' ? { ...r, sum: '0'.repeat(32) } : r)),
    },
    partial_measurement: {
      what: 'the operator pasted back an incomplete result — silence about a category must not read as agreement',
      expect: 'cat functions',
      rows: () => clean.filter((r) => !(r.kind === 'cat' && r.name === 'functions')),
    },
  };

  let slipped = 0;
  for (const [name, c] of Object.entries(CASES)) {
    const { findings } = classifyLive(c.rows(), inv);
    const hit = findings.find((f) => f.key === c.expect);
    if (hit) console.log(`caught   ${name.padEnd(32)} ${hit.key}\n           ${c.what}`);
    else {
      console.error(`SLIPPED  ${name}\n           ${c.what}\n`
        + `           expected a finding keyed "${c.expect}"; got: `
        + `${findings.map((f) => f.key).join(', ') || '(nothing)'}`);
      slipped++;
    }
  }
  if (slipped) {
    console.error(`\n${slipped} planted production divergence(s) went unreported.`);
    process.exit(1);
  }
  console.log(`\nall ${Object.keys(CASES).length} planted production divergences reported`);
}

async function main() {
  // ── --live-selftest: prove the production comparison can fail ────────────
  if (argv.includes('--live-selftest')) { await liveSelftest(); return; }

  // ── --live-sql[=category]: emit the read-only measurement query ──────────
  const sqlArg = argv.find((a) => a === '--live-sql' || a.startsWith('--live-sql='));
  if (sqlArg) {
    console.log(sqlArg.includes('=') ? liveSqlLevel2(sqlArg.split('=')[1]) : liveSqlLevel1());
    return;
  }

  // ── --live-compare <file>: classify what production returned ─────────────
  const cmpAt = argv.indexOf('--live-compare');
  if (cmpAt !== -1) {
    const file = argv[cmpAt + 1];
    if (!file) {
      const e = new Error('--live-compare needs the JSON file produced by running --live-sql on production');
      e.harness = true; throw e;
    }
    await liveCompare(file);
    return;
  }

  // ── --mutate: prove the guard sees failure ───────────────────────────────
  if (argv.includes('--mutate')) {
    const base = JSON.parse(await readFile(BASELINE, 'utf8'));
    let slipped = 0;
    for (const [name, m] of Object.entries(MUTATIONS)) {
      let caught = null;
      try {
        if (m.manifestPatch) {
          // Mutating the manifest means mutating a file on disk: the chain's own
          // config (the GUCs live there since the sidecars, tools/lib/apply-order.mjs).
          // Restored in `finally`; a manifestPatch touches only what the chain file holds.
          const path = join(ROOT, CHAIN_FILE);
          const original = await readFile(path, 'utf8');
          try {
            await writeFile(path, JSON.stringify(m.manifestPatch(JSON.parse(original)), null, 2));
            const inv = await fingerprint();
            if (digest(inv) !== digest(base.inventory)) caught = 'fingerprint';
          } catch (e) {
            caught = e.replay || e.harness ? 'replay' : 'replay';
          } finally {
            await writeFile(path, original);
          }
        } else {
          const patches = new Map(m.patches);
          const inv = await fingerprint(patches, m.seedBefore);
          if (digest(inv) !== digest(base.inventory)) caught = 'fingerprint';
        }
      } catch (e) {
        if (e.harness && !e.replay) {
          console.error(`HARNESS  ${name}: ${e.message}`);
          process.exit(2);
        }
        // A bystander row that a self-check deleted is its own finding, and it
        // must not be reported as a replay failure: the two are caught by
        // different halves of this guard and only one of them is new.
        caught = e.bystander ? 'bystander' : 'replay';
      }
      if (!caught) {
        console.error(`SLIPPED  ${name}\n           ${m.what}\n           This guard does not see it. It is decoration until it does.`);
        slipped++;
      } else {
        const note = caught === m.expect ? '' : `  (caught as ${caught}, expected ${m.expect})`;
        console.log(`caught   ${name.padEnd(16)} via ${caught}${note}\n           ${m.what}`);
      }
    }
    if (slipped) {
      console.error(`\n${slipped} planted defect(s) slipped past the guard.`);
      process.exit(1);
    }
    console.log(`\nall ${Object.keys(MUTATIONS).length} planted defects caught`);
    return;
  }

  // ── the guard proper ─────────────────────────────────────────────────────
  // --full: replay from zero (no snapshot read; what it builds is still stored).
  // CI is always --full in effect: a runner starts with no cache.
  if (argv.includes('--full')) process.env.HR_PGLITE_CACHE_NO_READ = '1';
  const t0 = Date.now();
  const end = await chainEnd(undefined, undefined, { raw: !argv.includes('--write') });
  const inv = end.inv;
  const d = digest(inv);
  console.log(`replayed ${end.cache.of} files in ${((Date.now() - t0) / 1000).toFixed(1)} s `
    + `(${end.cache.restoredAt ? `${end.cache.restoredAt} restored from a snapshot, ${end.cache.of - end.cache.restoredAt} applied` : 'from zero'})`);

  if (argv.includes('--write')) {
    let prev = {};
    try { prev = JSON.parse(await readFile(BASELINE, 'utf8')); } catch { /* first run */ }
    const out = {
      _readme: [
        'Fingerprint of the schema that supabase/schema.sql + supabase/migrations/**',
        'produce when replayed in the apply order (tools/lib/apply-order.mjs).',
        'Regenerate ONLY with `node tests/schema-drift.mjs --write`, and only when the',
        'schema change was intended — the diff of this file is the review surface.',
        'What it can and cannot see is documented in the header of tests/schema-drift.mjs.',
        'Two branches merge here by themselves (.gitattributes merge=union). If the merged list is not',
        'what the merged migrations build, the check says which object, and --write settles it.',
      ],
      known_production_delta: prev.known_production_delta || null,
      inventory: Object.fromEntries(CATEGORIES.map((c) => [c, [...inv[c], LIST_END]])),
    };
    await writeFile(BASELINE, `${JSON.stringify(out, null, 1)}\n`);
    console.log(`baseline written: ${d}`);
    for (const c of CATEGORIES) console.log(`  ${c.padEnd(15)} ${inv[c].length}`);
    return;
  }

  let base;
  try { base = JSON.parse(await readFile(BASELINE, 'utf8')); }
  catch {
    console.error('no readable baseline — run: node tests/schema-drift.mjs --write');
    process.exit(2);
  }

  if (d === digest(base.inventory)) {
    console.log(`schema-drift: OK — repo rebuilds to the committed fingerprint (${d.slice(0, 12)}…)`);
    const tail = await stagedTail();
    const t1 = Date.now();
    const bad = await secondApply(end.db, tail);
    if (bad.length) {
      console.error(`\nSECOND APPLY NOT BYTE-IDENTICAL on the staged tail (${tail.length} file(s), CLAUDE.md §4):`);
      for (const b of bad) console.error(`  - ${b}`);
      console.error('\nA staged migration must be safe to apply twice: an operator retries an apply.');
      process.exit(1);
    }
    console.log(`second apply: byte-identical on the staged tail, ${tail.length} file(s) `
      + `(${tail[0] || '-'} .. ${tail[tail.length - 1] || '-'}) in ${((Date.now() - t1) / 1000).toFixed(1)} s`);
  } else {
    console.error('SCHEMA DRIFT: the repo no longer rebuilds to the committed baseline.\n');
    let n = 0;
    for (const c of CATEGORIES) {
      const was = new Set(listOf(base.inventory[c]));
      const now = new Set(inv[c]);
      const gone = [...was].filter((x) => !now.has(x));
      const added = [...now].filter((x) => !was.has(x));
      for (const x of gone)  { console.error(`  - ${c}: ${x}`); n++; }
      for (const x of added) { console.error(`  + ${c}: ${x}`); n++; }
    }
    console.error(`\n${n} difference(s). If this change was INTENDED, re-baseline with`);
    console.error('  node tests/schema-drift.mjs --write');
    console.error('and let the baseline diff be reviewed. If it was not intended, a migration');
    console.error('just changed the schema in a way nobody asked for.');
    process.exit(1);
  }

  // ── the half this cannot check: production ───────────────────────────────
  const delta = base.known_production_delta;
  if (!delta) {
    console.log('\nNOTE: no production delta has ever been recorded. This guard has NOT');
    console.log('checked the repo against the live database and cannot. See --live.');
  } else {
    const age = Math.round((Date.now() - Date.parse(delta.measured)) / 86400000);
    console.log(`\nrepo-vs-production delta last MEASURED ${delta.measured} (${age} days ago), against`);
    console.log(`project ${delta.project}. This run did not re-check it — a credential-free`);
    console.log('replay cannot see an object that exists in production and in no file.');
    for (const line of delta.open) console.log(`  · ${line}`);
    if (age > 30) {
      console.log('\n  ⚠ That measurement is over 30 days old. Before any restore test or');
      console.log('    cutover step, re-measure with the SQL in the baseline\'s "how_to_remeasure".');
    }
  }
  /* A GREEN RUN EXITS (lane/c-settle-flush, 2026-11-22): a replay restored whole from the snapshot keeps PGlite's itimer chain alive until
     db.close() (schema-replay.mjs closeReplays), so a fully cached chain printed its verdict and never exited (six runs across lanes hung
     for hours on one machine; a cold CI runner applies files and was spared). Every replay this run booted is closed here. */
  await closeReplays();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(e.harness ? 2 : 1);
});
