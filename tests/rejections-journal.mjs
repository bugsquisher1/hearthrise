#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/rejections-journal.mjs — A REFUSAL LEAVES A TRACE, WITH ITS VERB,
//                                AND CHANGES NOTHING.
//                                GRADED AGAINST REAL POSTGRESQL.
//
//   node tests/rejections-journal.mjs             # the guard
//   node tests/rejections-journal.mjs --list      # the mutation catalogue
//   node tests/rejections-journal.mjs --selftest  # every mutation must be CAUGHT
//   node tests/rejections-journal.mjs --mutate=<id>
//
// EXIT CODES: 0 green · 1 a property failed / a mutation was missed ·
//             2 HARNESS FAULT (nothing was graded; re-run alone)
//
// Ships with: supabase/migrations/2026-09-12-hr-rejections-journal.sql
//
// ── WHAT THIS EXISTS TO STOP GOING BACK ─────────────────────────────────
// 2026-09-11, Paione: 4-8 taps to equip a staff, and stop-combat snapping back
// into the fight — version_conflict refusals during a fight. His hr_rejections
// row for that day reads
//       version_conflict | intent='accrue' | n=10 | 07:19 -> 17:34
// The equips are IN that n=10. They are unreadable, because the aggregate key
// is (user_id, slot, day, code) and `intent` is last-writer-wins: every verb
// refused with the same code that day collapses into one label and the last
// one to arrive wins. The count survived; "which verb" did not.
//
// And most refusals never reached the journal at all. Measured on
// nezapsylztqbbwuwembx 2026-09-11 (pg_get_functiondef): hr_farm_plant had 12
// refusal sites and 0 recorder calls; hr_farm_water 9/0; hr_farm_harvest 7/0;
// hr_farm_upgrade_plot 8/0; hr_bank_move 11/0; hr_worker_hire 4/0;
// hr_worker_assign 8/0 — plus every DOMAIN refusal of every gated wrapper.
// Farming sat at zero from 2026-08-27 to 2026-09-06 and nobody could see it.
//
// ── THE THREE PROPERTIES, IN PRIORITY ORDER ─────────────────────────────
//   1. THE JOURNAL CANNOT CHANGE A VERDICT. Every edit the migration makes to
//      a live body wraps an already-computed envelope in a pass-through. If
//      that is ever false, this change is worse than the blindness it fixes —
//      so P5 compares the envelope byte for byte and P1 compares the recorded
//      code against the code the PLAYER was given, not against a literal.
//   2. A REFUSAL IS ATTRIBUTABLE. Code, verb, slot, count.
//   3. IT CANNOT BECOME game_events. One row per (user, slot, day, code) no
//      matter how many verbs; at most 25 keys in the map no matter what a
//      caller sends; at most one occurrence per transaction, i.e. per request.
//
// ── WHAT IT DRIVES ──────────────────────────────────────────────────────
// The REAL migration chain from tests/schema-apply-order.json, applied verbatim
// into PGlite (real PostgreSQL, in process), then a real player through the
// REAL rate-gated RPCs as `authenticated` with a JWT subject set.
//
// ⚠ IT REPLAYS THE **WHOLE** CHAIN — no `upTo` — ON PURPOSE. The migration is a
//   PATCHER of 56 bodies it does not own. A later migration that restates any
//   of them from a template silently deletes the seam (the b484-b487 wave).
//   CHAIN END is the only position from which P6 can see that.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
//   · PRODUCTION's ACL, PostgREST, the pooler, or a real burst of concurrent
//     refusals. One PGlite backend is one backend.
//   · That anyone READS the journal. tools/vitals.mjs is the reader this change
//     ships; whether an operator runs it is an ops question.
//   · Cardinality at 100x players. The bound is structural (the key is a day
//     bucket and the map is capped), and P4 proves the cap on the real
//     function; it does not simulate 600 players.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-4, step "Rejections journal — a refusal is recorded, and nothing else moves"):
//  DOES A REFUSAL LEAVE A TRACE, WITH ITS VERB, AND CHANGE NOTHING?
//  2026-09-11: Paione needed 4-8 taps to equip a staff and stop-combat
//  snapped back into the fight — version_conflict refusals during a fight.
//  His hr_rejections row for the day read `version_conflict | accrue | n=10`
//  and the equips were IN that 10, unreadable: the aggregate key is (user,
//  slot, day, code) and `intent` was last-writer-wins. Worse, most refusals
//  never reached the journal at all — hr_farm_plant had 12 refusal sites and
//  0 recorder calls, and farming sat at zero for ten days with nobody able
//  to see it.
//
//  2026-09-12-hr-rejections-journal.sql fixes both by PATCHING 56 bodies it
//  does not own, so CHAIN END is the only place the property can be
//  asserted: a later migration restating any of them from a template
//  silently deletes the seam (the b484-b487 wave). This replays the WHOLE
//  chain and drives a real player through the REAL rate-gated RPCs.
//
//  The load-bearing assertion is not "a row appears". It is that the
//  envelope the PLAYER receives is byte-identical across the decorator, that
//  an ACCEPTED call writes nothing, and that the journal cannot become
//  game_events: one row per (user, slot, day, code) however many verbs, at
//  most 25 keys in the map however many a caller invents, at most one
//  occurrence per transaction, and — the four the security review found in
//  the first revision — rate_limited never journalled here (a 200-call
//  storm costs 63 writes, MEASURED with pg_stat_get_xact_*, not 203), a
//  client-chosen slot folded to -1 instead of multiplying rows in the
//  primary key, a caller-shaped code folded to malformed_code, and a
//  wrapper that does not return jsonb SKIPPED rather than decorated —
//  claim_beta_invite returns json, and json -> jsonb is an ASSIGNMENT cast,
//  so decorating it installs clean, passes every text sweep and kills the
//  signup door at first execution. That one is why P6c CALLS it.
//
//  2026-09-13-rejections-verb-map-2.sql adds the second half, and this step
//  grades both files in one replay: it RESTATES hr_record_rejection (chain
//  depth 1 -> 0), so P15 requires every one of the 29 catalogued Security
//  rulings in c_incident / c_escalating to survive the restatement - the
//  named reason the first file refused to restate that body. P14 and P19
//  prove bad_zone and buff_not_paid escalate on the COUNTER (each normal at
//  49, incident at 50, with a code on neither list still normal at 60;
//  buff_not_paid is ESCALATING and not c_incident because it is a release
//  code on an unwritten emitter, so the incident profile would make a
//  first-version missing-debit bug an alarm on every honest eat), P16 proves the new whys
//  breakdown splits buff_at_max's segment-budget fuse from its duration cap
//  in ONE row whose values sum to n and cap at 12 + (other), P17 proves the
//  code-to-verb fallback names the gesture under hr_apply's unattributable
//  'apply' label and NEVER overrides a real one, and P18 bounds the why
//  token. Note for the next person restating anything: cap_loosened went
//  MISSED the first time this landed because the cap literal moved files
//  with the restatement - re-run --selftest after any restatement.
//
//  --selftest plants twenty defects and requires each to be caught here.
//
//  No credentials; production untouched. Base AND selftest, per C4.
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { PRE_WALLET } from './wallet-fixture.mjs';
/* A mutant replays UP TO the newest file this guard stands on, never past it, so a
   newer migration's lock or self-check cannot refuse first: its fixture drives
   hr_farm_upgrade_plot(int, uuid, int), installed there. (tests/schema-replay.mjs
   replayScopeError). The plain run is the whole chain. */
const REPLAY_UPTO = '2026-10-04-expected-level-idempotency.sql';

const MIG = '2026-09-12-hr-rejections-journal.sql';
const MIG_PATH = join(ROOT, 'supabase', 'migrations', MIG);

/* The SECOND half of the journal, 2026-09-13 (arms P14-P18). It RESTATES
   hr_record_rejection — which is why P15 exists — adds the `whys` breakdown and
   the code->verb fallback, and puts `bad_zone` on the escalating list. Both
   files are graded in one run on purpose: the first one's properties are the
   ones the restatement could silently delete. */
const MIG2 = '2026-09-13-rejections-verb-map-2.sql';
const MIG2_PATH = join(ROOT, 'supabase', 'migrations', MIG2);

/* The THIRD half (arm P20): the classification of `bad_buff_shape`, the code
   2026-09-13-buff-shape-code.sql split out of bad_buff_item for the forged buff
   shape. It PATCHES the body MIG2 restated (chain 0 -> 1) rather than restating
   it again, so the interesting property is that a one-line regex on a 120-line
   severity catalogue left the other five rulings alone — which is why P15 grades
   the arrays after all three files, not after the restatement. */
const MIG3 = '2026-09-13-rejections-verb-map-3.sql';
const MIG3_PATH = join(ROOT, 'supabase', 'migrations', MIG3);

/* The FOURTH (2026-09-14): the refused KEY reaches the journal. It PATCHES the
   decorator MIG installed — `field` (non-printables stripped, cut to 120) and a
   `why` that falls back to it, so a forbidden_field row names which key was
   refused instead of aggregating 603 anonymous occurrences. It is the reason
   P8's grading of MIG had to invert: MIG RESTATES this decorator from its own
   text, so re-applying MIG would delete the splice. */
const MIG4 = '2026-09-14-rejection-field-detail.sql';
const MIG4_PATH = join(ROOT, 'supabase', 'migrations', MIG4);

/* ── P15's SECOND SOURCE OF TRUTH, AND WHY IT IS NOT A DUPLICATE ───────────
   The migration asserts "the restated catalogues are a superset of the INSTALLED
   ones" — which is the right check for an operator re-applying a file, and is
   blind to a template restatement that shipped with a code already missing,
   because then the installed set is already short. These are the codes four
   Security rulings put on the two lists, named here so that the question "did
   any ruling get dropped" is answered against the RULINGS and not against
   whatever happens to be installed. Adding a code here is how a new ruling gets
   pinned; removing one requires a new ruling in the commit message. */
export const SEVERITY_CATALOGUE = {
  incident: [
    'gold_clamp', 'gem_clamp', 'item_clamp', 'xp_clamp', 'progress_clamp',
    'too_many_item_kinds', 'too_many_equip_ops', 'too_many_farm_ops',
    'too_many_progress_ops', 'unknown_item', 'unknown_skill', 'unknown_activity',
    'unknown_crop', 'unknown_equip_slot', 'unknown_delta_key', 'wrong_slot',
    'requirement_not_met', 'activity_locked', 'bad_progress_state', 'overflow',
    'seller_unavailable', 'forbidden_impersonation', 'unknown_unlock',
    /* 2026-09-13, closing F3: the forged buff shape. FIRST-OCCURRENCE, because no
       honest client builds a buff_apply carrying magnitude/until, and a prober who
       sends five and moves on never reaches the per-(user, slot, day) threshold.
       Its honest sibling `bad_buff_item` must stay on NEITHER list — P20 grades
       that from both sides, because a split that leaks is worse than no split. */
    'bad_buff_shape',
  ],
  escalating: ['rate_limited', 'own_listing', 'intent_mismatch', 'missing_req_item', 'bad_zone',
    'buff_not_paid'],
};

/* The seven self-gating player verbs. Named here as well as in the migration on
   purpose: a body quietly dropped from the migration's own list still fails the
   chain-end sweep here. They are the same seven tests/intent-mismatch.mjs
   guards, for the same reason — they answer the client directly. */
export const SELF_GATING = [
  'public.hr_bank_move(int,text,bigint,text,uuid)',
  'public.hr_farm_harvest(int,int,uuid)',
  'public.hr_farm_plant(int,int,text,uuid)',
  'public.hr_farm_upgrade_plot(int,uuid,int)',   // (int,uuid,int) since 2026-10-04-expected-level-idempotency.sql
  'public.hr_farm_water(int,int,uuid)',
  'public.hr_worker_assign(int,text,text,text,uuid)',
  'public.hr_worker_hire(int,uuid)',
];

const problems = [];
const ok = (cond, msg) => { if (!cond) problems.push(msg); };

/* ── THE MUTATION CATALOGUE ─────────────────────────────────────────────────
   Each entry breaks ONE property of the change; `--selftest` requires every one
   of them to be caught. `pairs` states several anchored replacements at once,
   which the mutations that would otherwise be refused by the migration's OWN
   self-check need: without softening that assertion the run throws, which
   counts as caught and proves nothing about this guard. */
const MUTATIONS = {
  seam_dropped_from_farm_water: {
    why: 'THE DEFECT ITSELF for one verb: hr_farm_water is dropped from the seven, so every '
       + 'empty_plot / still_watered / water_capped refusal a farmer sees goes back to leaving no '
       + 'trace. P1 and P6 must both catch it; P6 is the one that also catches a FUTURE migration '
       + 'restating the body from a template.',
    pairs: [
      // out of the patch list...
      ["    'public.hr_farm_water(int,int,uuid)',\n    'public.hr_worker_assign(int,text,text,text,uuid)',\n"
        + "    'public.hr_worker_hire(int,uuid)'];\n  c_verbs",
        "    'public.hr_worker_assign(int,text,text,text,uuid)',\n"
        + "    'public.hr_worker_hire(int,uuid)'];\n  c_verbs"],
      // ...and out of the parallel verb list, so the remaining six keep their labels
      ["    'farm_water', 'worker_assign', 'worker_hire'];", "    'worker_assign', 'worker_hire'];"],
      // ...and out of the migration's OWN coverage assertion, so the file still
      // applies and THIS guard has to be the thing that notices.
      ["    'public.hr_farm_water(int,int,uuid)',\n    'public.hr_worker_assign(int,text,text,text,uuid)',\n"
        + "    'public.hr_worker_hire(int,uuid)'];\nbegin",
        "    'public.hr_worker_assign(int,text,text,text,uuid)',\n"
        + "    'public.hr_worker_hire(int,uuid)'];\nbegin"],
    ],
  },
  wrapper_family_partly_skipped: {
    why: 'the wrapper sweep quietly skips every hr_claim_* verb — the shape a "let us not touch the '
       + 'claim verbs in the same change" note takes. Every daily, quest, rank, milestone and bounty '
       + 'claim goes back to refusing invisibly, which is the class that hid a broken goal board for '
       + 'a week. P1b (executed) and P6 (chain-end sweep) must both catch it.',
    pairs: [
      ["    v_src := replace(pg_get_functiondef(r.oid), chr(13), '');\n"
        + "    if position('hr_note_rejection' in v_src) > 0 then",
        "    v_src := replace(pg_get_functiondef(r.oid), chr(13), '');\n"
        + "    if r.proname like 'hr_claim%' then continue; end if;\n"
        + "    if position('hr_note_rejection' in v_src) > 0 then"],
      ['  if v_bad is not null then\n'
        + "    raise exception 'GATE(i): gated wrapper(s) without exactly one seam: %', v_bad;\n"
        + '  end if;', '  if false then null; end if;'],
    ],
  },
  cap_loosened: {
    /* ⚠ THE CAP MOVED FILES ON 2026-09-13 and this entry moved with it. It used
       to anchor on `c_cap constant text := '24';` in MIG — the cap the S4 patch
       spliced into hr_record_rejection — and that anchor went DEAD the moment
       2026-09-13-rejections-verb-map-2.sql RESTATED the recorder later in the
       chain: the patch still installs 24 and the restatement overwrites it with
       its own literal, so mutating MIG's copy is unobservable at chain end and
       this mutation was MISSED (measured, not guessed). That is the patch-chain
       lesson in its smallest form — a restatement silently relocates a property
       and a guard that names the OLD location goes quietly blind — and it is the
       reason this guard replays to chain end rather than `upTo` a file. */
    file: MIG2,
    why: 'the verb-map cap is raised from 24 to 100000 in the RESTATED recorder, so a caller that can '
       + 'get 10,000 distinct verb labels refused in a day writes a 10,000-key jsonb into one row. '
       + 'That is game_events again, one column over — unbounded growth driven by a string the client '
       + 'influences. P4 must catch it.',
    find: '  c_verb_cap constant int := 24;',
    repl: '  c_verb_cap constant int := 100000;',
  },
  decorator_edits_the_envelope: {
    why: 'the decorator appends a key to the envelope it was asked to journal. This is the ONE '
       + 'thing this change must never do — a journal that can change a verdict is not a journal — '
       + 'and it is the shape a well-meaning "let the client know it was logged" patch takes. P5 '
       + 'must catch it (the migration\'s own GATE(b) is neutered here so the guard has to).',
    pairs: [
      ['    v_uid := auth.uid();\n    if v_uid is null then return p_result; end if;',
        '    v_uid := auth.uid();\n    if v_uid is null then return p_result; end if;\n'
        + "    p_result := p_result || jsonb_build_object('journalled', true);"],
      ["  if public.hr_note_rejection('probe', 0, '{\"ok\":false,\"error\":\"insufficient_gold\",\"need\":9}'::jsonb)\n"
        + "       is distinct from '{\"ok\":false,\"error\":\"insufficient_gold\",\"need\":9}'::jsonb then",
        '  if false then'],
    ],
  },
  accepted_calls_are_journalled: {
    why: 'the ok-check is inverted into "record everything", so every SUCCESSFUL call writes a row '
       + 'too. The journal stops meaning "refused", the incident index fills with normal play, and '
       + 'the write rate goes from "a refusal" to "a request". P2 must catch it.',
    find: "  if p_result is null or coalesce(p_result ->> 'ok', 'true') <> 'false' then\n    return p_result;\n  end if;",
    repl: '  if p_result is null then return p_result; end if;',
  },
  verbs_not_maintained_on_conflict: {
    why: 'the map is written on INSERT but not on the conflict path, so the first verb of the day '
       + 'is recorded and every later one is silently dropped — exactly Paione\'s row, which is the '
       + 'defect this change exists to fix, wearing a new column. P3 must catch it.',
    pairs: [
      ["  v_new := replace(v_new, c_a4,\n    c_a4 || chr(10)\n"
        + "    || '        verbs = public.hr_verb_bump(r.verbs, public.hr_rejection_verb(excluded.intent),'\n"
        + "    || ' greatest(1, coalesce(p_count, 1)), ' || c_cap || '),');",
        '  v_new := v_new;'],
      ["    if coalesce((v_row.verbs ->> 'accrue')::bigint, 0) <> 6\n"
        + "    or coalesce((v_row.verbs ->> 'equip:weapon')::bigint, 0) <> 4 then",
        '    if false then'],
    ],
  },
  service_role_revoke_dropped: {
    why: 'the four-role revoke on the decorator is narrowed to three, leaving service_role. '
       + 'MEASURED ON PRODUCTION 2026-08-30: pg_default_acl for FUNCTIONS owned by `postgres` in '
       + 'public is {postgres=X, service_role=X}, so a new function IS born service_role-executable '
       + 'there, while the PGlite fixture\'s default ACL is narrower and cannot show it. P7 (a '
       + 'static read of the migration text) is the only thing that can catch this class.',
    find: 'revoke execute on function public.hr_note_rejection(text, int, jsonb)\n'
        + '  from public, anon, authenticated, service_role;',
    repl: 'revoke execute on function public.hr_note_rejection(text, int, jsonb)\n'
        + '  from public, anon, authenticated;',
  },
  journal_readable_by_players: {
    why: 'a policy and a grant are added so a signed-in client can read its own hr_rejections rows. '
       + 'It buys a player nothing — the refusal already arrived in the envelope of the call they '
       + 'made — and it hands an attacker a live view of which probes are being recorded and at '
       + 'what SEVERITY, i.e. a feedback channel on the anomaly detector itself. P9 must catch it.',
    /* TWO files. 2026-09-13-rejections-verb-map-2.sql's GATE(b) asserts the same
       property (it adds a column to this table, so it re-checks who can read
       it), and it runs LATER in the chain — so without softening it too the
       mutation aborts the apply and P9 is never reached. Softened here rather
       than weakened there: the gate is correct, it is just not the thing under
       test. */
    files: { [MIG2]: [
      ["  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hr_rejections') then",
        '  if false then'],
      ["  if v_bad is not null then\n"
        + "    raise exception 'GATE(b): hr_rejections is reachable by a client role (%)', v_bad; end if;",
      '  if false then null; end if;'],
    ], [MIG]: [
      ['alter table public.hr_rejections\n  add column if not exists verbs jsonb not null default \'{}\'::jsonb;',
        "alter table public.hr_rejections\n  add column if not exists verbs jsonb not null default '{}'::jsonb;\n"
        + 'do $mut$ begin\n'
        + "  if exists (select 1 from pg_roles where rolname = 'authenticated') then\n"
        + '    execute $g$grant select on public.hr_rejections to authenticated$g$;\n'
        + '    execute $g$drop policy if exists hr_rejections_own on public.hr_rejections$g$;\n'
        + '    execute $g$create policy hr_rejections_own on public.hr_rejections for select '
        + 'to authenticated using (user_id = auth.uid())$g$;\n'
        + '  end if;\nend $mut$;'],
      ["  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hr_rejections') then",
        '  if false then'],
      ["  if exists (select 1 from information_schema.role_table_grants\n"
        + "              where table_schema = 'public' and table_name = 'hr_rejections'\n"
        + "                and grantee in ('anon', 'authenticated', 'PUBLIC')) then",
        '  if false then'],
    ] },
  },
  /* R1-R4 — the four defects the security review found in the first revision.
     Each one SHIPPED in 9a29ce71 and each one is now a mutation, because a fix
     with no failing test behind it is a fix that comes back. The shared second
     pair neuters the migration's own HR840 self-check so that THIS guard has to
     be the thing that notices; `raise` -> `null` on one handler is the smallest
     edit that does it. */
  rate_limited_decorated: {
    why: 'R1 REGRESSED: the decorator journals rate_limited again. hr_rpc_gate SAMPLES that code '
       + 'because a rate-limit storm is the one refusal a client produces as fast as it can open '
       + 'sockets; decorating it makes the server do MORE durable work the harder it is hammered, '
       + 'all serialised on one tuple, and double-counts against the gate. MEASURED: 200 gate-tripped '
       + 'hr_farm_water calls go from 63 writes to ~203. P11 must catch it.',
    pairs: [
      ["  -- R1: hr_rpc_gate owns this code, and it samples it. See the header.\n"
        + "  if p_result ->> 'error' = 'rate_limited' then\n    return p_result;\n  end if;\n", ''],
      ["    when sqlstate 'HR840' then raise;", "    when sqlstate 'HR840' then null;"],
    ],
  },
  slot_unfolded: {
    why: 'R2 REGRESSED: p_slot goes back to coalesce(p_slot, 0). It is part of the PRIMARY KEY and '
       + 'the client chooses it, so hr_farm_water(99999,…), hr_bank_move(2147483647,…) and '
       + 'hr_claim_daily(…,-7) each file a NEW row before the body refuses them — a row multiplier '
       + 'reachable from a browser, and every impossible slot blamed on slot 0. P12 must catch it.',
    pairs: [
      ['    v_slot := case when p_slot between 0 and 5 then p_slot else -1 end;      -- R2',
        '    v_slot := coalesce(p_slot, 0);'],
      ["    when sqlstate 'HR840' then raise;", "    when sqlstate 'HR840' then null;"],
    ],
  },
  code_unbounded: {
    blindMig4: true,
    why: 'R3 REGRESSED: `error` is written to the key column verbatim. It is server-authored today, '
       + 'so this is latent — until one body leaks sqlerrm into it and writes a 385-character primary '
       + 'key, or an `error` that is a number or an object becomes a key. A defect in an error path '
       + 'must not be able to grow the table. P13 must catch it.',
    pairs: [
      ["    v_code := case when v_err ~ '^[a-z0-9_]{1,64}$' then v_err else 'malformed_code' end;",
        "    v_code := coalesce(nullif(v_err, ''), 'unlabelled_refusal');"],
      ["    when sqlstate 'HR840' then raise;", "    when sqlstate 'HR840' then null;"],
    ],
  },
  non_jsonb_wrapper_patched: {
    why: 'R4 REGRESSED: the jsonb predicate is removed, so claim_beta_invite (json/json) is decorated. '
       + 'json -> jsonb is an ASSIGNMENT cast and PL/pgSQL resolves a call at FIRST EXECUTION, so the '
       + 'body installs, passes the length arithmetic, passes every static sweep — and the signup door '
       + 'raises "function hr_note_rejection(unknown, integer, json) does not exist" for the next '
       + 'player who claims an invite. P6b and P6c (the only executed probe) must catch it.',
    pairs: [
      ["    if r.ret is distinct from 'jsonb' or r.twin_ret is distinct from 'jsonb' then",
        '    if false then'],
      ["  if v_bad is not null then\n    raise exception 'GATE(i2)",
        "  if false then\n    raise exception 'GATE(i2)"],
    ],
  },
  once_per_transaction_dropped: {
    why: 'the transaction-local flag is never set, so a body that already recorded its own specific '
       + 'refusal is recorded AGAIN by its wrapper under a second code. Counts inflate, the '
       + 'escalation threshold (50) fires on honest play, and the write rate doubles on exactly the '
       + 'paths that refuse most. P10 must catch it.',
    pairs: [
      ["  if coalesce(current_setting('hearthrise.rejection_noted', true), '') = '1' then\n"
        + '    return p_result;\n  end if;', ''],
      // the migration's own GATE(g) would otherwise refuse the file, and a
      // mutation caught by the thing it mutates proves nothing about this guard
      ['    if v_n <> 2 then\n'
        + "      raise exception using errcode = 'HR840',\n"
        + "        message = format('GATE(g): the decorator double-counted a refusal the body had already '\n"
        + "                         'recorded (n=%s, expected 2)', v_n);\n"
        + '    end if;', '    if false then null; end if;'],
    ],
  },

  // ── 2026-09-13-rejections-verb-map-2.sql ────────────────────────────────
  bad_zone_never_escalates: {
    file: MIG2,
    why: 'THE G1 DEFECT ITSELF: bad_zone comes off c_escalating, so sustained enumeration of '
       + 'hr_town_of zone names — the cheapest untracked probe on the presence surface, refused '
       + 'before the wrapper reads anything — stays severity "normal" at any n and never appears in '
       + '"show me every incident this week". P14 must catch it on the COUNTER, not on the array.',
    pairs: [
      ["    'rate_limited','own_listing','intent_mismatch','missing_req_item','bad_zone',\n"
        + "    'buff_not_paid'];",
      "    'rate_limited','own_listing','intent_mismatch','missing_req_item',\n"
        + "    'buff_not_paid'];"],
      // the file's own GATE(a) loop would otherwise refuse to install, and a
      // mutation caught by the thing it mutates proves nothing about this guard
      ["    if position('''' || v_bad || '''' in\n"
        + "                substring(v_src from 'c_escalating constant text\\[\\] := array\\[([^\\]]*)\\]')) = 0 then",
      '    if false then'],
      // ...and so would the executed half
      ["    if v_row.n <> 50 or v_row.severity <> 'incident' then\n"
        + "      raise exception 'GATE(f3): the 50th bad_zone left n=% severity=% — sustained zone enumeration is '",
      "    if false then\n      raise exception 'unused % % — sustained zone enumeration is '"],
    ],
  },
  // ── 2026-09-13-rejections-verb-map-3.sql ────────────────────────────────
  shape_never_incident: {
    file: MIG3,
    why: 'bad_buff_shape comes off c_incident, so a hand-built buff_apply naming a buff’s magnitude '
       + 'and expiry — the one thing the buff program exists to make impossible, and a shape no code '
       + 'path in the repo can produce — is filed as an ordinary refusal and alarms on nothing. A '
       + 'threshold would not help either: c_escalate_at counts per (user, slot, day), so a prober who '
       + 'sends five forged shapes and moves on never reaches fifty. P20 must catch it on the ROW, '
       + 'having asked for exactly one refusal.',
    pairs: [
      ["    || '    ''bad_buff_shape''];');", "    || '    ''zzz_never_matched''];');"],
      // the file's own GATE(b)/(d) would otherwise refuse to install, and a
      // mutation caught by the thing it mutates proves nothing about this guard
      ["  if position('''bad_buff_shape''' in v_inc) = 0 then", '  if false then'],
      ["    if v_row.severity <> 'incident' then\n"
        + "      raise exception 'GATE(d): the FIRST bad_buff_shape is severity % — a hand-built buff delta is the '",
      "    if false then\n      raise exception 'unused % — a hand-built buff delta is the '"],
    ],
  },
  buff_not_paid_never_escalates: {
    file: MIG2,
    why: "Security's GO-WITH-CHANGES condition is reverted: buff_not_paid comes off c_escalating, so "
       + 'fifty attempts in one day to get a buff WITHOUT spending the item — the exact thing '
       + '2026-09-13-buff-apply-coupling.sql exists to refuse — stay severity "normal" and never reach '
       + '"show me every incident this week". P19 must catch it on the COUNTER. The TWIN mistake is '
       + 'covered by P15, which fails if the code lands in c_incident instead: it is a RELEASE code on '
       + 'an emitter that does not exist yet, so a first-version eat path with a missing debit would '
       + 'make the FIRST honest eat an incident for every player at once.',
    pairs: [
      ["    'rate_limited','own_listing','intent_mismatch','missing_req_item','bad_zone',\n"
        + "    'buff_not_paid'];",
      "    'rate_limited','own_listing','intent_mismatch','missing_req_item','bad_zone'];"],
      /* the file's own GATE(a) loop and §5(f3b) would otherwise refuse to install
         and "catch" this with the thing being mutated. */
      ["    if position('''' || v_bad || '''' in\n"
        + "                substring(v_src from 'c_escalating constant text\\[\\] := array\\[([^\\]]*)\\]')) = 0 then",
      '    if false then'],
      ["    if v_row.severity <> 'normal' then\n"
        + "      raise exception 'GATE(f3b): buff_not_paid was promoted at n=49 — it is a RELEASE code on an '",
      "    if false then\n      raise exception 'unused — it is a RELEASE code on an '"],
      ["    if v_row.n <> 50 or v_row.severity <> 'incident' then\n"
        + "      raise exception 'GATE(f3b): the 50th buff_not_paid left n=% severity=% — fifty attempts in one '",
      "    if false then\n      raise exception 'unused % % — fifty attempts in one '"],
    ],
  },
  catalogue_ruling_dropped: {
    file: MIG2,
    why: 'the restatement ships with forbidden_impersonation missing from c_incident — the exact '
       + 'failure the previous lane refused to restate this body over (the b484-b487 class on a '
       + 'severity catalogue). A forged acting-user would then be filed as an ordinary refusal. The '
       + "migration's own superset check is neutered too, because it compares against the INSTALLED "
       + 'set and is blind to a restatement that was already short; P15 compares against the '
       + 'RULINGS.',
    pairs: [
      ["    'seller_unavailable','forbidden_impersonation',", "    'seller_unavailable',"],
      ["  if v_missing is not null then\n"
        + "    raise exception 'GATE(a): the restated c_incident DROPPED %. Each of those is a Security ruling '\n"
        + "                    'and this is the b484-b487 class on the severity catalogue.', v_missing;\n"
        + '  end if;', '  if false then null; end if;'],
    ],
  },
  whys_breakdown_dropped: {
    blindMig4: true,
    /* TWO files. MIG3's GATE(a) positive-control sweep re-reads the installed
       recorder for 'hr_rejection_why', so it would refuse the apply and "catch"
       this with a LATER file's gate instead of with P15/P16. Its list keeps the
       other four names — only the one under test is dropped — so the sweep is
       softened, not deleted. Expressed as `pairs` + `mig3Pairs` rather than as a
       `files` map only because the MIG2 half is long and stays readable in place;
       mutationFileMap() assembles both. */
    file: MIG2,
    why: 'the whys map is never maintained, so buff_at_max goes back to folding the SEGMENT BUDGET '
       + 'fuse and the MINIMUM-GAIN/duration-cap fuse into one number whose only discriminator lives '
       + 'in last_detail, which is last-writer-wins. That is the G2 defect. P16 must catch it by '
       + 'reading the row, not the column list.',
    pairs: [
      ['          public.hr_verb_bump(\'{}\'::jsonb, public.hr_rejection_why(p_detail),\n'
        + '                              greatest(1, coalesce(p_count, 1)), c_why_cap))',
      "          '{}'::jsonb)"],
      ['        whys  = public.hr_verb_bump(r.whys, public.hr_rejection_why(p_detail),\n'
        + '                                    greatest(1, coalesce(p_count, 1)), c_why_cap),',
      "        whys  = r.whys,"],
      ["    if coalesce((v_row.whys ->> 'segment_budget')::bigint, 0) <> 2\n"
        + "       or coalesce((v_row.whys ->> '(none)')::bigint, 0) <> 1 then",
      '    if false then'],
      ['    if (select sum(value::bigint) from jsonb_each_text(v_row.whys)) <> v_row.n then\n'
        + "      raise exception 'GATE(f1): the whys map sums to % but n is % — the breakdown is not exact',",
      "    if false then\n      raise exception 'unused %, %',"],
      ['    if (select count(*) from jsonb_object_keys(v_row.whys)) > 13 then', '    if false then'],
      ['    if (select sum(value::bigint) from jsonb_each_text(v_row.whys)) <> v_row.n then\n'
        + "      raise exception 'GATE(f4): past the cap the map stopped summing to n (% vs %) — overflow must be '",
      "    if false then\n      raise exception 'unused (% %) '"],
      ["      if v_row.whys ->> '(none)' is null then", '      if false then'],
      /* …and the file's own positive control on the restatement, which would
         otherwise refuse to install and "catch" this mutation with the thing
         being mutated. P16 has to be the one that notices. */
      ["  if position('hr_rejection_verb_for' in v_src) = 0 or position('hr_rejection_why' in v_src) = 0 then",
        "  if position('hr_rejection_verb_for' in v_src) = 0 then"],
    ],
    mig3Pairs: [
      ["  for v_bad in select unnest(array['hearthrise.rejection_noted', 'hr_detail_bound',\n"
        + "                                   'hr_rejection_verb_for', 'hr_rejection_why', 'c_escalate_at']) loop",
      "  for v_bad in select unnest(array['hearthrise.rejection_noted', 'hr_detail_bound',\n"
        + "                                   'hr_rejection_verb_for', 'c_escalate_at']) loop"],
      // …and MIG3's own executed whys assertion, same reason.
      ["    if coalesce((v_row.whys ->> 'forbidden_key')::bigint, 0) <> 1 then", '    if false then'],
    ],
  },
  verb_map_overrides_a_real_label: {
    /* ⚠ RELOCATED 2026-09-13, for the second time in this file's life and for
       the same reason as `cap_loosened`: it used to anchor on MIG2's
       hr_rejection_verb_for, and it went MISSED (measured) the moment MIG3
       RESTATED that function later in the chain. MIG3 is the last toucher, so
       the live `when v in (...)` guard is MIG3's copy and MIG2's is dead text.
       If a fourth file ever restates this function, expect another MISSED and
       move the anchor again — that is what replaying to chain end is for. */
    files: { [MIG3]: [
      ["    when v in ('(none)', 'apply') then coalesce(", '    when true then coalesce('],
      ["  if public.hr_rejection_verb_for('bad_buff_shape', 'eat:roast_pie') <> 'eat:roast_pie'\n"
        + "     or public.hr_rejection_verb_for('no_character', 'apply') <> 'apply'\n"
        + "     or public.hr_rejection_verb_for('bad_zone', 'hr_town_of') <> 'hr_town_of' then",
      '  if false then'],
    ], [MIG2]: [
      /* MIG2's §5(c) still EXECUTES against the installed (MIG3) function, so it
         would refuse the apply and "catch" this with the thing being mutated. */
      ["  if public.hr_rejection_verb_for('bad_zone', 'hr_town_of') <> 'hr_town_of'\n"
        + "     or public.hr_rejection_verb_for('forbidden_field', 'hr_put_client_state')\n"
        + "        <> 'hr_put_client_state'\n"
        + "     or public.hr_rejection_verb_for('buff_at_max', 'eat:roast_carrot') <> 'eat:roast_carrot' then",
      '  if false then'],
      ["    if not (v_row.verbs ? 'eat:roast_carrot') then", '    if false then'],
    ] },
    why: 'the code->verb map stops being a FALLBACK and fires unconditionally. Every bad_zone is '
       + 'then filed under hr_town_of even when some future verb answers it, and — the measurable '
       + 'one — a buff refusal that arrived with a REAL gesture label (eat:roast_carrot) is '
       + 'relabelled buff_apply, destroying exactly the resolution the verbs map was added for. P17 '
       + 'must catch it.',
  },
  why_token_unbounded: {
    blindMig4: true,
    file: MIG2,
    why: 'hr_rejection_why stops filtering and stops truncating. The `why` becomes a jsonb MAP KEY '
       + 'built from a detail that is not always server-authored, so a 400-character or '
       + 'control-character why lands in a column an operator reads in a terminal — the log-injection '
       + 'surface hr_rejection_verb was bounded against, re-opened one column over. P18 must catch '
       + 'both halves.',
    pairs: [
      ["      select nullif(left(regexp_replace(\n"
        + "               lower(coalesce(case when jsonb_typeof(p_detail) = 'object'\n"
        + "                                   then p_detail ->> 'why' end, '')),\n"
        + "               '[^a-z0-9_.-]', '', 'g'), 24), '') as w",
      "      select nullif(coalesce(case when jsonb_typeof(p_detail) = 'object'\n"
        + "                                 then p_detail ->> 'why' end, ''), '') as w"],
      ["  if public.hr_rejection_why('{\"why\":\"Vault''; DROP TABLE x --\"}'::jsonb) <> 'vaultdroptablex--' then",
        '  if false then'],
      ["  if length(public.hr_rejection_why(jsonb_build_object('why', repeat('a', 400)))) <> 24 then",
        '  if false then'],
    ],
  },

  // ── 2026-09-14-rejection-field-detail.sql, and MIG's guard against it ────
  restatement_reverts_the_field_seam: {
    why: 'MIG loses the §0 precondition that refuses once a later file has added to hr_note_rejection, '
       + 'so re-applying it RESTATES the decorator from its own text and silently deletes the '
       + 'refused-key splice (measured: md5(prosrc) back to d377f7f8…, every forbidden_field row back '
       + 'to last_detail {}). This is the b484-b487 class on the one function that decides what every '
       + 'refusal in the database records about itself, and nothing else in the chain would notice: '
       + 'the file still applies, still reports success, and the journal just stops naming keys. P8 '
       + 'must catch it on the REFUSAL, not on the text.',
    find: "  if to_regprocedure('public.hr_note_rejection(text,int,jsonb)') is not null\n"
        + "     and position($fld$p_result ->> 'field'$fld$ in",
    repl: "  if false\n"
        + "     and position($fld$p_result ->> 'field'$fld$ in",
  },
  field_splice_not_reentrant: {
    file: MIG4,
    why: 'the splice loses its skip-if-present check, so a second apply of the LAST toucher inserts '
       + '`field`/`why` into the detail a SECOND time. An operator re-running it to repair the seam '
       + 'after a restatement would double the keys rather than restore them, and the length '
       + 'arithmetic cannot see it (the body really is the original plus one insertion, twice over). '
       + 'P8 must catch it on the fingerprint.',
    find: "  if strpos(v_def, $q$p_result ->> 'field'$q$) > 0 then",
    repl: '  if false then',
  },
};

const UUID = () => crypto.randomUUID();
const mutationPairs = (id) => MUTATIONS[id].pairs || [[MUTATIONS[id].find, MUTATIONS[id].repl]];
const mutationFile = (id) => MUTATIONS[id].file || MIG;
/** file -> pairs. A mutation normally edits ONE migration; `files` lets it edit
 *  several, which is needed as soon as two files in the chain assert the same
 *  property. journal_readable_by_players is the case: adding a policy to
 *  hr_rejections is refused by BOTH migrations' own self-checks, and unless both
 *  are softened the mutation is "caught" by the thing it mutates and P9 — the
 *  standing guard that has to survive every future file — is never graded. */
const mutationFileMap = (id) => {
  if (MUTATIONS[id].files) return new Map(Object.entries(MUTATIONS[id].files));
  const m = new Map([[mutationFile(id), mutationPairs(id)]]);
  /* `mig3Pairs` is sugar for "…and soften the same assertion in MIG3", which is
     needed whenever MIG3's positive-control sweep re-reads a property MIG2
     installs. Kept separate from `pairs` so the primary file's edit list stays
     readable where it is written. */
  if (MUTATIONS[id].mig3Pairs) m.set(MIG3, MUTATIONS[id].mig3Pairs);
  /* `blindMig4` is the same sugar for the LAST toucher of hr_note_rejection, and
     it exists because that file's §2 is a GOOD detector of things that are not
     its business. MEASURED 2026-09-14: code_unbounded, whys_breakdown_dropped
     and why_token_unbounded all made MIG4 refuse to apply, so --selftest scored
     them CAUGHT while the P-arms that are the standing guard were never graded —
     a mutation caught by a later migration's gate proves nothing about THIS
     guard. Blinded NARROWLY (its §2 alone; §0 and the patch itself still run) so
     the tick lands where it is earned. Same rule as tests/buff-queue.mjs's
     BLIND map. */
  if (MUTATIONS[id].blindMig4) {
    m.set(MIG4, [['  -- (a) THE PATCH INSTALLED AND ATE NOTHING. A patch that replaced the detail',
      '  return;  -- §2 SHORT-CIRCUITED FOR THE MUTATION PROOF (tests/rejections-journal.mjs)\n'
      + '  -- (a) THE PATCH INSTALLED AND ATE NOTHING. A patch that replaced the detail']]);
  }
  return m;
};

/** One end-to-end run against a freshly replayed database. */
async function run(mutate) {
  const patches = mutate ? mutationFileMap(mutate) : undefined;
  /* NO `upTo` — see the header. The property must hold at the END of the chain. */
  // Plain run at PRE_WALLET: P8 re-applies files whose own §4 fixtures insert
  // player_state.gems, which 2026-10-19-account-wallet.sql drops (tests/wallet-fixture.mjs).
  const { db } = await bootReplay(patches ? { patches, upTo: REPLAY_UPTO } : { upTo: PRE_WALLET });

  const q = async (sql, p) => (await db.query(sql, p)).rows;
  /* SESSION-SCOPED (`is_local = false`): PGlite runs each query in its own
     implicit transaction, so a `set local` GUC is gone by the next statement
     and auth.uid() would read NULL. */
  const asUser = async (uid, sql, p) => {
    await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
    await q('set role authenticated');
    try { return (await db.query(sql, p)).rows[0]?.r; }
    finally { await db.query('reset role').catch(() => {}); }
  };
  const gate = () => q('delete from public.hr_rate_counters');

  // ── FIXTURE: one real player, one real character ──────────────────────
  const uid = (await q('select gen_random_uuid() as i'))[0].i;
  await q('insert into auth.users (id, instance_id, aud, role, email) '
    + "values ($1,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',$2)",
  [uid, 'rej@probe.invalid']);
  await q('insert into public.profiles (id) values ($1) on conflict do nothing', [uid]);
  await gate();
  {
    const cr = await asUser(uid, 'select public.hr_create_character(0) as r');
    if (cr?.ok !== true) {
      const e = new Error(`FIXTURE: hr_create_character(0) refused: ${JSON.stringify(cr)}`);
      e.harness = true; throw e;
    }
  }
  /* The character bootstrap itself may refuse something on its way in (it is a
     real verb on a real gate). Start the measurement from a clean sheet so
     every count below is about the probe that produced it. */
  await q('delete from public.hr_rejections where user_id = $1', [uid]);

  const rows = () => q('select slot, code, severity, intent, n::text as n, verbs '
    + 'from public.hr_rejections where user_id = $1 order by code', [uid]);

  const obs = {};

  // ── P1/P5. A REFUSED SELF-GATING VERB: one row, the player's own code,
  //           and an envelope that did not move. ─────────────────────────
  await gate();
  obs.p1_envelope = await asUser(uid, 'select public.hr_farm_water(0, 0, $1) as r', [UUID()]);
  obs.p1_rows = await rows();

  // ── P1b. A REFUSED GATED WRAPPER ──────────────────────────────────────
  //    The wrapper family is decorated by a DIFFERENT edit from the seven, and
  //    plpgsql resolves a body's identifiers on FIRST CALL, not at creation —
  //    so a wrapper whose `p_slot` reference were wrong would compile, install,
  //    pass every static sweep, and blow up at runtime on the refusal path. It
  //    has to be executed, not read.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await gate();
  obs.p1b_envelope = await asUser(uid,
    'select public.hr_claim_daily($1, 0) as r', ['__no_such_task__']);
  obs.p1b_rows = await rows();

  // ── P2. AN ACCEPTED CALL WRITES NOTHING ───────────────────────────────
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await gate();
  obs.p2_envelope = await asUser(uid, 'select public.hr_put_client_state(0, $1::jsonb, $2) as r',
    [JSON.stringify({ ui: { tab: 'home' } }), UUID()]);
  obs.p2_rows = await rows();

  // ── P3. THE PAIONE CASE: two VERBS, one CODE, one day ─────────────────
  //    hr_farm_water and hr_farm_harvest both answer `empty_plot` on an empty
  //    plot. Before this change they shared one row and the later one erased
  //    the earlier one's label.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await gate();
  obs.p3_water = await asUser(uid, 'select public.hr_farm_water(0, 0, $1) as r', [UUID()]);
  await gate();
  obs.p3_harvest = await asUser(uid, 'select public.hr_farm_harvest(0, 0, $1) as r', [UUID()]);
  obs.p3_rows = await rows();

  // ── P4. THE MAP CAP, driven through the REAL RECORDER ─────────────────
  //    The cap is what makes it safe to key a map on a token that part of a
  //    client string can reach. It is exercised through hr_record_rejection
  //    rather than by calling hr_verb_bump with a cap of this guard's own
  //    choosing: the number that matters is the one BAKED INTO THE RECORDER by
  //    the migration, and a probe that supplies its own cap would stay green
  //    while the installed one was raised to 100,000.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await db.exec(`do $probe$ declare i int; begin
    for i in 1 .. 200 loop
      perform public.hr_record_rejection('${uid}'::uuid, 0, 'verb' || i::text,
        'version_conflict', '{}'::jsonb, 1);
    end loop;
  end $probe$;`);
  obs.p4cap = (await q(`
    select (select count(*) from jsonb_object_keys(verbs))::text as keys,
           (select coalesce(sum(value::bigint), 0) from jsonb_each_text(verbs))::text as total,
           (verbs ? '(other)') as has_other,
           n::text as n
      from public.hr_rejections where user_id = $1 and code = 'version_conflict'`, [uid]))[0];

  // ── P11. R1: THE §6c-ii WRITE AMPLIFIER MUST NOT COME BACK ────────────
  //    hr_rpc_gate SAMPLES its rate_limited records precisely because a
  //    rate-limit storm is the one refusal a client can produce as fast as it
  //    can open sockets. The S7 sweep decorated the seven verbs' `rate_limited`
  //    early return and re-created the amplifier on hr_bank_move and the four
  //    farm verbs. This is measured, not read: 200 calls with the gate tripped,
  //    inside ONE transaction so pg_stat_get_xact_* gives an EXACT write count
  //    (the once-flag is cleared between calls, which is what N separate
  //    requests do). Nothing here is typed: the gate's limit is derived from
  //    how many real refusals got through, and the expected sampled total from
  //    the server's own hr_rate_sample_weight.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await gate();
  await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  const STORM = 200;
  /* A DELTA, not an absolute. MEASURED 2026-09-12: PGlite does not reset the
     pg_stat_get_xact_* counters between transactions the way a server backend
     does, so reading them once after the storm charges it with every write the
     earlier probes made (P4 alone does 200). A guard that reports 267 writes
     for a 63-write storm is a guard that fires on its own bookkeeping. */
  await db.exec(`begin;
    create temp table __storm0 as
      select (pg_stat_get_xact_tuples_inserted(c.oid)
            + pg_stat_get_xact_tuples_updated(c.oid))::bigint as w
        from pg_class c where c.oid = 'public.hr_rejections'::regclass;
    do $storm$ declare i int; begin
      for i in 1 .. ${STORM} loop
        perform set_config('hearthrise.rejection_noted', '', true);
        perform public.hr_farm_water(0, 0, gen_random_uuid());
      end loop;
    end $storm$;
    create temp table __storm as
      select (pg_stat_get_xact_tuples_inserted(c.oid)
            + pg_stat_get_xact_tuples_updated(c.oid)
            - (select w from __storm0))::bigint as w
        from pg_class c where c.oid = 'public.hr_rejections'::regclass;
    commit;`);
  obs.p11 = (await q(`
    select (select w::text from __storm) as writes,
           (select coalesce(sum(n), 0)::text from public.hr_rejections
             where user_id = $1 and code = 'rate_limited') as n_rate_limited,
           (select coalesce(sum(n), 0)::text from public.hr_rejections
             where user_id = $1 and code <> 'rate_limited') as n_passed,
           (select coalesce(sum(public.hr_rate_sample_weight(i)), 0)::text
              from generate_series(1, greatest(0, ${STORM}
                   - (select coalesce(sum(n), 0)::int from public.hr_rejections
                       where user_id = $1 and code <> 'rate_limited'))) i) as expected_sampled`,
  [uid]))[0];
  await q('drop table if exists __storm');
  await q('drop table if exists __storm0');

  // ── P12. R2: p_slot IS AN AGGREGATE KEY AND THE CLIENT CHOOSES IT ─────
  //    Driven through the REAL RPC, with the slot the client would send.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await gate();
  obs.p12_env = await asUser(uid, 'select public.hr_farm_water(99999, 0, $1) as r', [UUID()]);
  await gate();
  await asUser(uid, 'select public.hr_farm_water(2147483647, 0, $1) as r', [UUID()]);
  await gate();
  await asUser(uid, 'select public.hr_farm_water(-7, 0, $1) as r', [UUID()]);
  obs.p12_rows = await rows();

  // ── P13. R3: SO IS `code`, AND ONE DAY A BODY WILL LEAK sqlerrm INTO IT
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  await db.exec(`begin;
    select set_config('hearthrise.rejection_noted', '', true);
    select public.hr_note_rejection('farm_water', 0,
      jsonb_build_object('ok', false, 'error', repeat('E', 385)));
    commit;`);
  obs.p13_long = (await q(
    'select code, n::text as n, last_detail from public.hr_rejections where user_id = $1', [uid]))[0];
  await db.exec(`begin;
    select set_config('hearthrise.rejection_noted', '', true);
    select public.hr_note_rejection('farm_water', 0,
      jsonb_build_object('ok', false, 'error', jsonb_build_object('a', 1)));
    commit;`);
  await db.exec(`begin;
    select set_config('hearthrise.rejection_noted', '', true);
    select public.hr_note_rejection('farm_water', 0,
      '{"ok":false,"error":"Vault; DROP TABLE x --"}'::jsonb);
    commit;`);
  await db.exec(`begin;
    select set_config('hearthrise.rejection_noted', '', true);
    select public.hr_note_rejection('farm_water', 0,
      '{"ok":false,"error":"insufficient_seed"}'::jsonb);
    commit;`);
  obs.p13_rows = await rows();

  // ── P6. CHAIN-END SWEEP ───────────────────────────────────────────────
  //    The jsonb predicate is R4's: hr_note_rejection takes and returns jsonb,
  //    json -> jsonb is an ASSIGNMENT cast, and PL/pgSQL resolves a call at
  //    first EXECUTION — so a json wrapper (claim_beta_invite) decorated here
  //    installs clean, passes every text sweep, and kills the signup door the
  //    first time a player claims an invite. Those wrappers must be SKIPPED,
  //    and P6b asserts the skip from both sides.
  obs.p6_wrappers_missing = (await q(`
    select coalesce(string_agg(p.proname, ', ' order by p.proname), '') as r
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and exists (select 1 from pg_proc q2 join pg_namespace m on m.oid = q2.pronamespace
                    where m.nspname = 'public' and q2.proname = p.proname || '__ungated')
       and pg_get_function_result(p.oid) = 'jsonb'
       and coalesce((select pg_get_function_result(q2.oid) from pg_proc q2
                       join pg_namespace m on m.oid = q2.pronamespace
                      where m.nspname = 'public' and q2.proname = p.proname || '__ungated' limit 1), '')
           = 'jsonb'
       and (select count(*) from regexp_matches(p.prosrc, 'hr_note_rejection\\(', 'g')) <> 1`))[0].r;
  obs.p6b_non_jsonb_decorated = (await q(`
    select coalesce(string_agg(p.proname, ', ' order by p.proname), '') as r
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and position('hr_note_rejection' in p.prosrc) > 0
       and exists (select 1 from pg_proc q2 join pg_namespace m on m.oid = q2.pronamespace
                    where m.nspname = 'public' and q2.proname = p.proname || '__ungated')
       and (pg_get_function_result(p.oid) <> 'jsonb'
         or coalesce((select pg_get_function_result(q2.oid) from pg_proc q2
                        join pg_namespace m on m.oid = q2.pronamespace
                       where m.nspname = 'public' and q2.proname = p.proname || '__ungated' limit 1), '')
             <> 'jsonb')`))[0].r;
  /* POSITIVE CONTROL. If claim_beta_invite ever returns jsonb the R4 predicate
     stops being exercised by anything, and P6b would go green by covering
     nothing — the always-null-probe family. Name it, so that day is loud. */
  obs.p6b_control = (await q(
    "select pg_get_function_result(oid) as r from pg_proc where oid = 'public.claim_beta_invite(text)'::regprocedure"))[0]?.r;
  /* AND THE RUNTIME PROOF, which is the only thing that could have caught this:
     call the json wrapper for real. A decorated body raises 42883 "function
     hr_note_rejection(unknown, integer, json) does not exist" HERE and nowhere
     earlier. */
  /* Called as the OWNER, not as `authenticated`: the PGlite fixture does not
     reproduce the platform's grant on this verb (`permission denied for
     function claim_beta_invite`), and the defect being probed is CALL
     RESOLUTION, which does not care about the caller's role. */
  await gate();
  await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  obs.p6c_json_call = await db.query('select public.claim_beta_invite($1) as r', ['__no_such_code__'])
    .then((r) => ({ ok: true, r: r.rows[0]?.r }))
    .catch((e) => ({ ok: false, err: String(e?.message || e) }));
  obs.p6_wrapper_count = Number((await q(`
    select count(*)::text as r
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and exists (select 1 from pg_proc q2 join pg_namespace m on m.oid = q2.pronamespace
                    where m.nspname = 'public' and q2.proname = p.proname || '__ungated')`))[0].r);
  obs.p6_seven = {};
  for (const sig of SELF_GATING) {
    const r = (await q(
      "select position('hr_note_rejection' in p.prosrc) > 0 as seam,"
      + " (p.prosrc ~ 'return jsonb_build_object\\(''ok'', false') as bare,"
      + " (p.prosrc ~ '''intent_mismatch'' then return v_[a-z_]+;') as bare_mismatch"
      + ' from pg_proc p where p.oid = $1::regprocedure', [sig]))[0];
    obs.p6_seven[sig] = r || null;
  }

  // ── P9. THE JOURNAL IS NOT CLIENT-REACHABLE ───────────────────────────
  obs.p9 = (await q(`
    select
      (select count(*) from pg_policies
        where schemaname='public' and tablename='hr_rejections')::text as policies,
      (select count(*) from information_schema.role_table_grants
        where table_schema='public' and table_name='hr_rejections'
          and grantee in ('anon','authenticated','PUBLIC'))::text as grants,
      (select c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
        where n.nspname='public' and c.relname='hr_rejections') as rls,
      (select count(*)::text from unnest(array[
         'public.hr_note_rejection(text,int,jsonb)',
         'public.hr_rejection_verb(text)',
         'public.hr_verb_bump(jsonb,text,bigint,int)',
         'public.hr_detail_bound(jsonb)']) f
        where has_function_privilege('authenticated', f, 'execute')
           or has_function_privilege('anon', f, 'execute')) as fn_reachable`))[0];

  // ── P10. ONE OCCURRENCE PER TRANSACTION ───────────────────────────────
  //    A body that recorded its own specific code must not be recorded a
  //    second time by its wrapper in the same request.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
  await db.exec(`begin;
    select public.hr_record_rejection('${uid}'::uuid, 0, 'farm_water', 'still_watered', '{}'::jsonb, 1);
    select public.hr_note_rejection('farm_water', 0, '{"ok":false,"error":"still_watered"}'::jsonb);
    commit;`);
  obs.p10_same_txn = Number((await q(
    "select coalesce(sum(n),0)::text as r from public.hr_rejections where user_id=$1 and code='still_watered'",
    [uid]))[0].r);
  /* …and the suppression is TRANSACTION-scoped, not permanent: the next request
     records again. A flag that never cleared would be a silent blindfold. */
  await db.exec(`begin;
    select public.hr_note_rejection('farm_water', 0, '{"ok":false,"error":"still_watered"}'::jsonb);
    commit;`);
  obs.p10_next_txn = Number((await q(
    "select coalesce(sum(n),0)::text as r from public.hr_rejections where user_id=$1 and code='still_watered'",
    [uid]))[0].r);

  // ══ 2026-09-13-rejections-verb-map-2.sql — P14..P18 ═══════════════════
  //    Everything below is driven through the REAL recorder on a REAL player.
  //    The arrays are read out of the INSTALLED body rather than out of the file
  //    so that a mutation which edits the text but not the database (or the
  //    reverse) cannot pass.
  const installed = (await q(
    'select replace(pg_get_functiondef($1::regprocedure), chr(13), \'\') as d',
    ['public.hr_record_rejection(uuid,int,text,text,jsonb,bigint)']))[0].d;
  obs.p15 = {
    incident: [...installed.matchAll(/c_incident constant text\[\] := array\[([^\]]*)\]/g)]
      .flatMap((m) => [...m[1].matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1])),
    escalating: [...installed.matchAll(/c_escalating constant text\[\] := array\[([^\]]*)\]/g)]
      .flatMap((m) => [...m[1].matchAll(/'([a-z0-9_]+)'/g)].map((x) => x[1])),
    /* POSITIVE CONTROLS on the restatement: the body must still carry the three
       properties the FIRST migration installed. A restatement is the one edit
       that can delete them all at once and still look clean. */
    once_flag: installed.includes('hearthrise.rejection_noted'),
    detail_bound: installed.includes('hr_detail_bound'),
    calls_resolvers: installed.includes('hr_rejection_verb_for') && installed.includes('hr_rejection_why'),
  };

  // ── P14. bad_zone ESCALATES AT 50 AND NOT AT 49 ───────────────────────
  //    On the COUNTER, through the recorder, because "it is in the array" is a
  //    different claim from "the severity moves".
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await db.exec(`do $zone$ declare i int; begin
    for i in 1 .. 49 loop
      perform public.hr_record_rejection('${uid}'::uuid, 0, 'hr_town_of', 'bad_zone',
        jsonb_build_object('zone', 'probe' || i::text), 1);
    end loop;
  end $zone$;`);
  obs.p14_at49 = (await q(
    "select n::text as n, severity from public.hr_rejections where user_id=$1 and code='bad_zone'",
    [uid]))[0];
  await q("select public.hr_record_rejection($1::uuid, 0, 'hr_town_of', 'bad_zone', '{}'::jsonb, 1)",
    [uid]);
  obs.p14_at50 = (await q(
    "select n::text as n, severity from public.hr_rejections where user_id=$1 and code='bad_zone'",
    [uid]))[0];
  /* THE CONTROL: a code on NEITHER list must still be 'normal' at 50, or this
     arm would go green on a recorder that escalated everything. */
  await db.exec(`do $ctl$ declare i int; begin
    for i in 1 .. 60 loop
      perform public.hr_record_rejection('${uid}'::uuid, 0, 'farm_water', 'empty_plot', '{}'::jsonb, 1);
    end loop;
  end $ctl$;`);
  obs.p14_control = (await q(
    "select n::text as n, severity from public.hr_rejections where user_id=$1 and code='empty_plot'",
    [uid]))[0];

  // ── P20. bad_buff_shape IS AN INCIDENT ON CALL ONE, AND ITS HONEST
  //         SIBLING IS NOT ──────────────────────────────────────────────
  //    The forged shape (a buff_apply carrying magnitude / until) alarms
  //    immediately; an item that simply carries no buff — a Trout — must stay
  //    ordinary, in its OWN row. Both halves, because a split that leaks in
  //    either direction is worse than no split: leak one way and every Trout is
  //    an incident, leak the other and the forgery is silent.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await db.exec(`begin;
    select set_config('hearthrise.rejection_noted', '', true);
    select public.hr_record_rejection('${uid}'::uuid, 0, 'apply', 'bad_buff_shape',
      '{"why":"forbidden_key","keys":["magnitude","until"]}'::jsonb, 1);
    select public.hr_record_rejection('${uid}'::uuid, 0, 'apply', 'bad_buff_item',
      '{"item":"trout"}'::jsonb, 1);
    commit;`);
  obs.p20 = {
    rows: Number((await q(
      'select count(*)::text as r from public.hr_rejections where user_id = $1', [uid]))[0].r),
    shape: (await q('select n::text as n, severity, verbs, whys from public.hr_rejections'
      + " where user_id=$1 and code='bad_buff_shape'", [uid]))[0] || null,
    item: (await q('select n::text as n, severity, verbs from public.hr_rejections'
      + " where user_id=$1 and code='bad_buff_item'", [uid]))[0] || null,
    /* The map entry, and the emitter. If hr_apply stops raising the code the
       classification is a rule that alarms on nothing, which is what §0 of the
       migration fails closed on — graded here too, because the migration's check
       only runs at apply time. */
    verb_for: (await q(
      "select public.hr_rejection_verb_for('bad_buff_shape','apply') as fallback,"
      + " public.hr_rejection_verb_for('bad_buff_shape','eat:roast_pie') as real"))[0],
    emitter: Number((await q(
      "select count(*)::text as r from pg_proc p join pg_namespace n on n.oid = p.pronamespace"
      + " where n.nspname='public' and p.prokind='f'"
      + " and p.proname not in ('hr_record_rejection','hr_rejection_verb_for')"
      + " and p.prosrc like '%''bad_buff_shape''%'"))[0].r),
  };

  // ── P19. buff_not_paid ESCALATES AT 50 AND NOT AT 49 ──────────────────
  //    Security's GO-WITH-CHANGES condition on 2026-09-13-rejections-verb-map-2.
  //    hr_apply refuses a buff_apply that is not paid for with items[<food>] = -1
  //    in the SAME delta; fifty of those on one character in one day is a
  //    deliberate attempt at a free buff. The 49 is graded as hard as the 50:
  //    this is a RELEASE code on an emitter that does not exist yet, so the
  //    c_incident profile would have made the first honest eat of a buggy
  //    first-version eat path an incident for every player at once.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await db.exec(`do $bnp$ declare i int; begin
    for i in 1 .. 49 loop
      perform public.hr_record_rejection('${uid}'::uuid, 0, 'apply', 'buff_not_paid',
        '{"item":"roast_carrot","need":-1}'::jsonb, 1);
    end loop;
  end $bnp$;`);
  obs.p19_at49 = (await q(
    'select n::text as n, severity, verbs from public.hr_rejections'
    + " where user_id=$1 and code='buff_not_paid'", [uid]))[0];
  await q("select public.hr_record_rejection($1::uuid, 0, 'apply', 'buff_not_paid',"
    + " '{\"item\":\"roast_carrot\",\"need\":-1}'::jsonb, 1)", [uid]);
  obs.p19_at50 = (await q(
    'select n::text as n, severity from public.hr_rejections'
    + " where user_id=$1 and code='buff_not_paid'", [uid]))[0];

  // ── P16. THE whys BREAKDOWN: two fuses of ONE code, ONE row, exact ─────
  //    buff_at_max is raised by hr_apply from the segment budget (why=
  //    'segment_budget') and from the minimum-gain/duration cap (NO why). The
  //    aggregate key cannot tell them apart; the map must.
  await q('delete from public.hr_rejections where user_id = $1', [uid]);
  await db.exec(`begin;
    select public.hr_record_rejection('${uid}'::uuid, 0, 'apply', 'buff_at_max',
      '{"type":"gather_speed","why":"segment_budget","segments":8}'::jsonb, 1);
    select public.hr_record_rejection('${uid}'::uuid, 0, 'apply', 'buff_at_max',
      '{"type":"gather_speed","why":"segment_budget","segments":8}'::jsonb, 1);
    select public.hr_record_rejection('${uid}'::uuid, 0, 'apply', 'buff_at_max',
      '{"type":"gather_speed","cap":3600000,"gain_ms":12}'::jsonb, 1);
    commit;`);
  obs.p16 = (await q(`
    select count(*)::text as rows, max(n)::text as n,
           (select whys from public.hr_rejections where user_id=$1 and code='buff_at_max') as whys,
           (select verbs from public.hr_rejections where user_id=$1 and code='buff_at_max') as verbs,
           (select coalesce(sum(value::bigint),0)::text from public.hr_rejections h,
                   lateral jsonb_each_text(h.whys)
             where h.user_id=$1 and h.code='buff_at_max') as why_total
      from public.hr_rejections where user_id=$1 and code='buff_at_max'`, [uid]))[0];
  /* THE CAP, through the real recorder with the real baked-in number — the P4
     argument one column over. 30 distinct whys, 12 + (other) allowed, and the
     total must still equal n or the overflow was DROPPED rather than counted. */
  await db.exec(`do $wcap$ declare i int; begin
    for i in 1 .. 30 loop
      perform public.hr_record_rejection('${uid}'::uuid, 0, 'hr_town_of', 'whycap',
        jsonb_build_object('why', 'w' || i::text), 1);
    end loop;
  end $wcap$;`);
  obs.p16_cap = (await q(`
    select (select count(*) from jsonb_object_keys(whys))::text as keys,
           (select coalesce(sum(value::bigint),0) from jsonb_each_text(whys))::text as total,
           (whys ? '(other)') as has_other, n::text as n
      from public.hr_rejections where user_id=$1 and code='whycap'`, [uid]))[0];

  // ── P17. THE VERB FALLBACK IS A FALLBACK ──────────────────────────────
  //    A buff code under hr_apply's unattributable 'apply' label must resolve to
  //    the gesture; a REAL label must survive, on the conflict path too.
  obs.p17_map = (await q(`
    select public.hr_rejection_verb_for('buff_at_max', 'apply')            as buff_apply_label,
           public.hr_rejection_verb_for('buff_not_paid', null)             as buff_no_label,
           public.hr_rejection_verb_for('bad_buff_item', 'eat:roast_pie')  as buff_real_label,
           public.hr_rejection_verb_for('bad_zone', 'hr_town_of')          as zone_real_label,
           public.hr_rejection_verb_for('version_conflict', 'apply')       as unmapped,
           public.hr_rejection_verb_for('no_character', 'apply')           as generic`))[0];
  obs.p17_row = obs.p16.verbs;
  await q("select public.hr_record_rejection($1::uuid, 0, 'eat:roast_carrot', 'buff_at_max',"
    + " '{\"why\":\"segment_budget\"}'::jsonb, 1)", [uid]);
  obs.p17_after_real = (await q(
    "select verbs from public.hr_rejections where user_id=$1 and code='buff_at_max'", [uid]))[0].verbs;

  // ── P18. THE why TOKEN IS BOUNDED BY CONSTRUCTION ─────────────────────
  obs.p18 = (await q(`
    select public.hr_rejection_why(null)                                   as nul,
           public.hr_rejection_why('{}'::jsonb)                            as empty,
           public.hr_rejection_why('[1,2]'::jsonb)                         as arr,
           public.hr_rejection_why('{"why":"segment_budget"}'::jsonb)      as real,
           public.hr_rejection_why($1::jsonb)                              as hostile,
           length(public.hr_rejection_why($2::jsonb))::text                as long_len`,
  [JSON.stringify({ why: "Vault'; DROP TABLE x --" }),
    JSON.stringify({ why: 'a'.repeat(400) })]))[0];
  /* The second half of P9 for the second half of the journal: the two new
     resolvers are privileged by the same argument as the recorder. */
  obs.p18_reachable = Number((await q(`
    select count(*)::text as r from unnest(array[
        'public.hr_rejection_why(jsonb)',
        'public.hr_rejection_verb_for(text,text)']) f
     where has_function_privilege('authenticated', f, 'execute')
        or has_function_privilege('anon', f, 'execute')`))[0].r);

  // ── P8. A SECOND APPLY IS A NO-OP (byte-identical) ────────────────────
  const fingerprint = async () => (await q(
    "select md5(string_agg(p.proname || ':' || md5(p.prosrc), ',' order by p.proname, p.oid)) as r"
    + ' from pg_proc p join pg_namespace n on n.oid = p.pronamespace'
    + " where n.nspname = 'public'"))[0].r;
  /* ⚠ THE PROPERTY IS NOT "ALL THREE ARE NO-OPS", AND FINDING THAT OUT IS WHAT
     THIS ARM IS FOR. MEASURED 2026-09-13, the first run after MIG3 landed:
     re-applying MIG2 onto the finished chain RAISED
         GATE(a): the restated c_incident DROPPED bad_buff_shape
     — because MIG2 RESTATES hr_record_rejection from its own text, and MIG3 has
     since added a ruling to the catalogue inside it. That is not a defect; it is
     MIG2's own superset guard refusing to silently revert a Security ruling (the
     b484-b487 class), which is the single most valuable thing that file does.
     But it means a RESTATEMENT is only re-appliable until the next file adds to
     the body, and an operator who re-runs the wrong one must be TOLD rather than
     quietly rolled back a ruling.
     So the honest property, and the one graded here, is two-sided:
       · the LAST toucher of each body re-applies as a byte-identical no-op;
       · an EARLIER restatement FAILS LOUDLY and changes nothing.
     Each file is therefore applied in its OWN transaction and its outcome
     recorded separately. A single loop could not tell an expected refusal from a
     broken file, and an `error ?? null` assertion would have gone green on
     either. */
  const reapply = async (name, path) => {
    let sql = (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
    for (const [find, repl] of patches?.get(name) || []) sql = sql.split(find).join(repl);
    const at = await fingerprint();
    try {
      await db.exec(`begin;\n${sql}\ncommit;`);
      return { error: null, before: at, after: await fingerprint() };
    } catch (e) {
      /* WITHOUT this the connection is left in an aborted transaction and every
         later read throws "current transaction is aborted" — which the selftest
         would report as CAUGHT while grading nothing. A guard that passes by
         crashing is the always-null-probe family. */
      await db.exec('rollback').catch(() => {});
      return { error: String(e && e.message || e), before: at, after: await fingerprint() };
    }
  };
  const before = await fingerprint();
  /* ORDER MATTERS: the no-op files first, so that an expected refusal cannot be
     the thing that hid a real failure in one of them.
     ⚠ MIG MOVED SIDES ON 2026-09-14 and this is the same lesson as MIG2's, one
     file along: MIG restates hr_note_rejection from its own text, and
     2026-09-14-rejection-field-detail.sql has since spliced the refused key into
     that body. Measured before the fix: re-applying MIG put the decorator back
     to md5(prosrc) d377f7f8… and the journal stopped naming the key. So MIG now
     carries a §0 precondition that REFUSES once the later splice is installed,
     and it is graded with MIG2 — as an EARLIER restatement that must fail loudly
     and move nothing — while MIG4, the new last toucher, joins the no-ops. */
  obs.p8_mig3 = await reapply(MIG3, MIG3_PATH);
  obs.p8_mig4 = await reapply(MIG4, MIG4_PATH);
  obs.p8_mig = await reapply(MIG, MIG_PATH);
  obs.p8_mig2 = await reapply(MIG2, MIG2_PATH);
  obs.p8 = { before, after: await fingerprint() };

  await db.close?.();
  return obs;
}

function grade(obs, migText, mig2Text, mig3Text) {
  // ── P1. a refused verb leaves exactly one row, carrying the player's code
  const env = obs.p1_envelope;
  ok(env && env.ok === false, `P1: hr_farm_water on an empty plot did not refuse: ${JSON.stringify(env)}`);
  ok(obs.p1_rows.length === 1,
    `P1: a refused farm_water wrote ${obs.p1_rows.length} hr_rejections row(s), expected exactly 1`);
  if (obs.p1_rows.length === 1) {
    const r = obs.p1_rows[0];
    ok(r.code === env?.error,
      `P1: the journal recorded code="${r.code}" but the PLAYER was told "${env?.error}" — the trace `
      + 'must be the reason the player got, never a paraphrase');
    ok(Number(r.slot) === 0, `P1: the refusal was filed under slot ${r.slot}, not the character it happened on`);
    ok(Number(r.n) === 1, `P1: n=${r.n} for a single refusal`);
    ok(r.verbs && Number(r.verbs.farm_water) === 1,
      `P1: the verb was not recorded (verbs=${JSON.stringify(r.verbs)}) — this is the whole point`);
  }
  // ── P5. the envelope did not move
  ok(env && Object.keys(env).length === 2 && 'ok' in env && 'error' in env,
    `P5: the refusal envelope grew or lost keys across the decorator: ${JSON.stringify(env)}`);

  // ── P1b. a refused GATED WRAPPER, executed
  const envB = obs.p1b_envelope;
  ok(envB && envB.ok === false,
    `P1b: hr_claim_daily on an unknown task did not refuse: ${JSON.stringify(envB)}`);
  ok(obs.p1b_rows.length === 1,
    `P1b: a refused gated wrapper wrote ${obs.p1b_rows.length} row(s), expected exactly 1 — the `
    + 'wrapper family is decorated by a different edit from the seven and has to be executed');
  if (obs.p1b_rows.length === 1) {
    const r = obs.p1b_rows[0];
    ok(r.code === envB?.error,
      `P1b: the journal recorded "${r.code}" but the player was told "${envB?.error}"`);
    ok(r.verbs && Number(r.verbs.hr_claim_daily) === 1,
      `P1b: the wrapper's verb was not recorded (verbs=${JSON.stringify(r.verbs)})`);
  }

  // ── P2. an accepted call writes nothing
  ok(obs.p2_envelope && obs.p2_envelope.ok === true,
    `P2: the fixture's accepted call did not succeed: ${JSON.stringify(obs.p2_envelope)}`);
  ok(obs.p2_rows.length === 0,
    `P2: an ACCEPTED call wrote ${obs.p2_rows.length} rejection row(s) — the journal stops meaning `
    + '"refused" and the write rate becomes one per request');

  // ── P3. two verbs, one code, ONE row, both counted
  ok(obs.p3_water?.error === obs.p3_harvest?.error,
    `P3: the probe needs two verbs answering ONE code; got ${obs.p3_water?.error} and `
    + `${obs.p3_harvest?.error}`);
  ok(obs.p3_rows.length === 1,
    `P3: two verbs of one code produced ${obs.p3_rows.length} rows — the aggregate shape is gone and `
    + 'this is game_events again (1.6M rows / 229 MB from six players in four days)');
  if (obs.p3_rows.length === 1) {
    const r = obs.p3_rows[0];
    ok(Number(r.n) === 2, `P3: n=${r.n}, expected 2`);
    ok(Number(r.verbs?.farm_water) === 1 && Number(r.verbs?.farm_harvest) === 1,
      `P3: verbs=${JSON.stringify(r.verbs)} — Paione's row (one label, last writer wins) is NOT fixed`);
  }

  // ── P4. the cap bites and the total stays exact
  const cap = obs.p4cap;
  ok(cap && Number(cap.keys) <= 25,
    `P4: 200 distinct verbs produced ${cap?.keys} keys in ONE row — the cap the recorder actually `
    + 'uses does not bite, and the map is a growth vector driven by a string the client influences');
  ok(cap && cap.has_other === true, 'P4: the overflow was DROPPED instead of counted under (other)');
  ok(cap && Number(cap.total) === 200 && Number(cap.n) === 200,
    `P4: the map totals ${cap?.total} and n is ${cap?.n} of 200 refusals — the two disagree, so the `
    + 'breakdown cannot be trusted against the count');

  // ── P11. R1 — the rate-limit storm, measured
  const st = obs.p11;
  const writes = Number(st?.writes);
  const passed = Number(st?.n_passed);
  ok(passed > 0 && passed < 200,
    `P11: the storm produced ${passed} gate-passing refusals out of 200 — the gate did not trip, so `
    + 'nothing about rate_limited was measured');
  ok(writes <= passed + 3,
    `P11: 200 gate-tripped calls made ${writes} durable writes to hr_rejections (budget ${passed + 3} `
    + `= ${passed} real refusals + the gate's 3 sampled records). The §6c-ii write amplifier is back: `
    + 'a client can drive one tuple as fast as it can open sockets');
  ok(Number(st?.n_rate_limited) === Number(st?.expected_sampled),
    `P11: rate_limited counts ${st?.n_rate_limited}, but hr_rate_sample_weight accounts for `
    + `${st?.expected_sampled}. The journal is double-counting against the gate's own sampled record, `
    + 'so the number an operator reads is wrong in the one place it is easiest to flood');

  // ── P12. R2 — a client-chosen slot cannot multiply rows
  ok(obs.p12_env && obs.p12_env.ok === false,
    `P12: hr_farm_water on slot 99999 did not refuse: ${JSON.stringify(obs.p12_env)}`);
  ok(obs.p12_rows.length === 1,
    `P12: three out-of-range slots produced ${obs.p12_rows.length} rows — p_slot is part of the `
    + 'primary key and the client picks it, so this is a row multiplier reachable from a browser');
  ok(obs.p12_rows[0] && Number(obs.p12_rows[0].slot) === -1,
    `P12: an impossible slot was filed as ${obs.p12_rows[0]?.slot} — either stored verbatim, or `
    + 'silently blamed on slot 0, which attributes a refusal to a character that did not make it');

  // ── P13. R3 — a caller-shaped code cannot become an unbounded key
  ok(obs.p13_long?.code === 'malformed_code',
    `P13: a 385-character error was stored as the primary key ("${String(obs.p13_long?.code).slice(0, 40)}…")`);
  ok(String(obs.p13_long?.last_detail?.raw_error ?? '').length === 120,
    `P13: the raw error was carried into the detail as `
    + `${String(obs.p13_long?.last_detail?.raw_error ?? '').length} characters, expected 120 — `
    + 'bounded, and kept, so the bucket stays diagnosable');
  {
    const mal = obs.p13_rows.find((r) => r.code === 'malformed_code');
    ok(obs.p13_rows.length === 2,
      `P13: three malformed codes and one good one produced ${obs.p13_rows.length} rows, expected 2 `
      + '(one malformed_code bucket + insufficient_seed)');
    ok(mal && Number(mal.n) === 3,
      `P13: the malformed bucket counts ${mal?.n} of 3 — folding lost occurrences`);
    ok(obs.p13_rows.some((r) => r.code === 'insufficient_seed'),
      'P13: a legitimate machine code was eaten by the shape test');
  }

  // ── P6. chain-end sweep
  ok(obs.p6_wrappers_missing === '',
    `P6: gated wrapper(s) without exactly one seam at CHAIN END: ${obs.p6_wrappers_missing} — a later `
    + 'migration restated the body and deleted the journalling (the b484-b487 class). Re-apply '
    + `supabase/migrations/${MIG}`);
  ok(obs.p6_wrapper_count >= 40,
    `P6: only ${obs.p6_wrapper_count} gated wrappers exist — discovery is broken or the client surface `
    + 'shrank unnoticed (49 measured 2026-09-11)');

  // ── P6b/P6c. R4 — a wrapper that does not return jsonb is SKIPPED
  ok(obs.p6b_non_jsonb_decorated === '',
    `P6b: non-jsonb wrapper(s) carry the decorator: ${obs.p6b_non_jsonb_decorated}. json → jsonb is an `
    + 'ASSIGNMENT cast, so that body installs, passes every text sweep, and then raises "function '
    + 'hr_note_rejection(unknown, integer, json) does not exist" the first time a player calls it');
  ok(obs.p6b_control === 'json',
    `P6b: claim_beta_invite now returns "${obs.p6b_control}", not json — it was the ONLY non-jsonb `
    + 'wrapper measured (2026-09-11) and therefore the only thing exercising the R4 predicate. '
    + 'Find another control or this check is covering nothing');
  ok(obs.p6c_json_call?.ok === true,
    `P6c: calling the json wrapper claim_beta_invite RAISED: ${obs.p6c_json_call?.err}. This is the `
    + 'only probe that can see R4 — the signup door is dead and every static sweep was green');
  for (const [sig, r] of Object.entries(obs.p6_seven)) {
    ok(r && r.seam === true, `P6: ${sig} carries no seam at CHAIN END`);
    ok(r && r.bare === false, `P6: ${sig} still returns a refusal that nothing records`);
    ok(r && r.bare_mismatch === false,
      `P6: ${sig}'s intent_mismatch early return is undecorated — the most likely automated-retry `
      + 'refusal of a money verb stays invisible');
  }

  // ── P7. static: revoke-before-grant, four roles, on every new function
  for (const sig of ['public.hr_note_rejection(text, int, jsonb)',
    'public.hr_rejection_verb(text)',
    'public.hr_verb_bump(jsonb, text, bigint, int)',
    'public.hr_detail_bound(jsonb)']) {
    const re = new RegExp('revoke execute on function ' + sig.replace(/[().*+?[\]\\|^$]/g, '\\$&')
      + '\\s*\\n?\\s*from public, anon, authenticated, service_role;');
    ok(re.test(migText),
      `P7: ${sig} is not revoked from all four of public/anon/authenticated/service_role in the `
      + 'migration text. Production\'s default ACL grants service_role EXECUTE on a new function '
      + '(measured 2026-08-30); PGlite\'s is narrower and cannot show it, so this static read is '
      + 'the only thing that can');
  }
  ok(!/create\s+policy[\s\S]{0,200}hr_rejections/i.test(migText),
    'P7: the migration creates a policy on hr_rejections — the journal is ops-only by design');

  // ── P9. the journal is not client-reachable
  ok(Number(obs.p9.policies) === 0,
    `P9: ${obs.p9.policies} policy/policies on hr_rejections — a client read of the anomaly `
    + 'detector is a feedback channel for whoever is probing it');
  ok(Number(obs.p9.grants) === 0, `P9: ${obs.p9.grants} client grant(s) on hr_rejections`);
  ok(obs.p9.rls === true, 'P9: RLS is OFF on hr_rejections');
  ok(Number(obs.p9.fn_reachable) === 0,
    `P9: ${obs.p9.fn_reachable} of the new functions are client-executable — a recorder that a `
    + 'client can call is a recorder a client can flood');

  // ── P10. one occurrence per transaction, and the flag clears
  ok(obs.p10_same_txn === 1,
    `P10: a refusal recorded by a body and then handed to its wrapper counted ${obs.p10_same_txn} `
    + 'times in ONE transaction — counts inflate, the 50-hit escalation fires on honest play, and '
    + 'the write rate doubles on the paths that refuse most');
  ok(obs.p10_next_txn === 2,
    `P10: the NEXT transaction recorded nothing (total still ${obs.p10_next_txn}) — the suppression `
    + 'flag is not transaction-scoped and is now a permanent blindfold');

  // ══ P14..P18 — 2026-09-13-rejections-verb-map-2.sql ════════════════════

  // ── P14. bad_zone has the ESCALATING profile, measured on the counter
  ok(obs.p14_at49 && Number(obs.p14_at49.n) === 49,
    `P14: 49 bad_zone refusals counted ${obs.p14_at49?.n}`);
  ok(obs.p14_at49?.severity === 'normal',
    'P14: bad_zone was promoted to incident at n=49 — it must have the escalating profile, not the '
    + 'incident one; a first-occurrence alarm on a zone typo is an alarm nobody reads');
  ok(obs.p14_at50 && Number(obs.p14_at50.n) === 50 && obs.p14_at50.severity === 'incident',
    `P14: the 50th bad_zone left n=${obs.p14_at50?.n} severity=${obs.p14_at50?.severity} — sustained `
    + 'enumeration of hr_town_of zone names is the cheapest untracked probe on the presence surface '
    + 'and is still invisible to "show me every incident this week"');
  ok(obs.p14_control?.severity === 'normal',
    `P14: a code on NEITHER severity list reached ${obs.p14_control?.severity} at n=`
    + `${obs.p14_control?.n} — the recorder is escalating everything, so P14's green means nothing`);

  // ── P20. the forged buff shape alarms on call one; the Trout does not
  ok(obs.p20.shape && Number(obs.p20.shape.n) === 1,
    `P20: one bad_buff_shape refusal produced n=${obs.p20.shape?.n}`);
  ok(obs.p20.shape?.severity === 'incident',
    `P20: the FIRST bad_buff_shape is severity ${obs.p20.shape?.severity} — a hand-built buff_apply `
    + 'naming a magnitude and an expiry is the one thing the buff program exists to make impossible, '
    + 'no code path in the repo can produce that shape, and a threshold cannot help because '
    + 'c_escalate_at counts per (user, slot, day)');
  ok(obs.p20.item?.severity === 'normal',
    `P20: an item that simply carries no buff is severity ${obs.p20.item?.severity} — the honest arm `
    + 'followed the forgery into c_incident and every player who ate a Trout now rings the alarm');
  ok(obs.p20.rows === 2,
    `P20: the two codes produced ${obs.p20.rows} row(s) — they must NOT share an aggregate, which is `
    + 'the entire reason 2026-09-13-buff-shape-code.sql split the code');
  ok(obs.p20.shape?.verbs && 'buff_apply' in obs.p20.shape.verbs
     && obs.p20.item?.verbs && 'buff_apply' in obs.p20.item.verbs,
  `P20: a buff code lost its gesture (shape=${JSON.stringify(obs.p20.shape?.verbs)}, `
    + `item=${JSON.stringify(obs.p20.item?.verbs)})`);
  ok(obs.p20.shape?.whys && Number(obs.p20.shape.whys.forbidden_key) === 1,
    `P20: the bad_buff_shape whys reads ${JSON.stringify(obs.p20.shape?.whys)} — the split kept `
    + 'why=forbidden_key for continuity with the code it came from');
  ok(obs.p20.verb_for.fallback === 'buff_apply' && obs.p20.verb_for.real === 'eat:roast_pie',
    `P20: the map entry for bad_buff_shape is wrong (${JSON.stringify(obs.p20.verb_for)}) — it must `
    + 'resolve under an unattributable label and never override a real one');
  ok(obs.p20.emitter === 1,
    `P20: bad_buff_shape is named by ${obs.p20.emitter} emitting body/bodies, not 1 — at 0 the `
    + 'classification is a rule that passes every static read and alarms on nothing; above 1 the '
    + 'code->verb fallback would file two verbs under one name');

  // ── P19. buff_not_paid has the ESCALATING profile, on the counter
  ok(obs.p19_at49 && Number(obs.p19_at49.n) === 49,
    `P19: 49 buff_not_paid refusals counted ${obs.p19_at49?.n}`);
  ok(obs.p19_at49?.severity === 'normal',
    'P19: buff_not_paid was promoted to incident at n=49 — it is a RELEASE code on an emitter that '
    + 'does not exist yet, so the incident profile makes the FIRST honest eat of a first-version eat '
    + 'path with a missing debit an alarm for every player at once');
  ok(obs.p19_at49?.verbs && 'buff_apply' in obs.p19_at49.verbs,
    `P19: the buff_not_paid row names ${JSON.stringify(obs.p19_at49?.verbs)} instead of the gesture — `
    + "hr_apply's 'apply' label is unattributable and this code has one emitter");
  ok(obs.p19_at50 && Number(obs.p19_at50.n) === 50 && obs.p19_at50.severity === 'incident',
    `P19: the 50th buff_not_paid left n=${obs.p19_at50?.n} severity=${obs.p19_at50?.severity} — fifty `
    + 'attempts in one day to get a buff without spending the item is the signature '
    + '2026-09-13-buff-apply-coupling.sql exists to refuse, and it is still invisible to "show me '
    + 'every incident this week"');

  // ── P15. the RESTATEMENT kept every ruling, and every property
  for (const code of SEVERITY_CATALOGUE.incident) {
    ok(obs.p15.incident.includes(code),
      `P15: c_incident no longer contains '${code}' — hr_record_rejection was RESTATED and a Security `
      + 'ruling went with it (the b484-b487 class on the severity catalogue). The installed-vs-'
      + 'installed superset check in the migration cannot see this; SEVERITY_CATALOGUE can');
  }
  for (const code of SEVERITY_CATALOGUE.escalating) {
    ok(obs.p15.escalating.includes(code),
      `P15: c_escalating no longer contains '${code}' — see above`);
  }
  ok(!obs.p15.incident.includes('bad_zone'),
    'P15: bad_zone reached c_incident — that classification was considered and REJECTED; it would '
    + 'make a stale bookmark an incident on its first occurrence');
  ok(obs.p15.once_flag,
    'P15: the restated recorder no longer sets hearthrise.rejection_noted — a body that recorded its '
    + 'own specific refusal would be recorded AGAIN by its wrapper, counts inflate and the 50-hit '
    + 'threshold fires on honest play');
  ok(obs.p15.detail_bound,
    'P15: the restated recorder no longer bounds last_detail — an unbounded diagnostic on a table a '
    + 'client can write to by being refused');
  ok(obs.p15.calls_resolvers,
    'P15: the installed recorder does not call hr_rejection_verb_for / hr_rejection_why — the '
    + 'restatement did not take, or a later migration reverted it');

  // ── P16. the whys breakdown is exact, and bounded
  ok(Number(obs.p16.rows) === 1,
    `P16: three occurrences of one code produced ${obs.p16.rows} rows — the aggregate stopped folding `
    + 'and this change just rebuilt game_events inside the journal');
  ok(Number(obs.p16.n) === 3, `P16: the folded row counts ${obs.p16.n} of 3 occurrences`);
  ok(obs.p16.whys && Number(obs.p16.whys.segment_budget) === 2
     && Number(obs.p16.whys['(none)']) === 1,
  `P16: the whys breakdown reads ${JSON.stringify(obs.p16.whys)} — buff_at_max's SEGMENT BUDGET fuse `
    + 'and its MINIMUM-GAIN/duration-cap fuse are still one number whose only discriminator lives in '
    + 'last_detail, which is last-writer-wins');
  ok(Number(obs.p16.why_total) === Number(obs.p16.n),
    `P16: the whys map sums to ${obs.p16.why_total} but n is ${obs.p16.n} — the breakdown is not `
    + 'exact, which is the only reason (none) is a real key instead of a missing one');
  ok(Number(obs.p16_cap.keys) <= 13,
    `P16: 30 distinct whys produced ${obs.p16_cap.keys} map keys — the cap baked into the recorder is `
    + 'not 12 + (other)');
  ok(obs.p16_cap.has_other === true,
    'P16: past the cap nothing landed under (other) — the overflow was dropped');
  ok(Number(obs.p16_cap.total) === Number(obs.p16_cap.n),
    `P16: past the cap the map sums to ${obs.p16_cap.total} of n=${obs.p16_cap.n} — overflow must be `
    + 'COUNTED, not discarded, or the breakdown silently understates');

  // ── P17. the code->verb map is a FALLBACK, both directions
  ok(obs.p17_map.buff_apply_label === 'buff_apply' && obs.p17_map.buff_no_label === 'buff_apply',
    `P17: a buff code under an unattributable label resolved to ${JSON.stringify(obs.p17_map)} — `
    + 'hr_apply labels a delta with no journal.intent "apply", which names the RPC and not the '
    + 'gesture, so vitals --refusals cannot say what the player was doing');
  ok(obs.p17_map.buff_real_label === 'eat:roast_pie'
     && obs.p17_map.zone_real_label === 'hr_town_of',
  `P17: a REAL verb label was OVERRIDDEN by the code map (${JSON.stringify(obs.p17_map)}) — the map `
    + 'must be fallback-only, or it destroys the resolution the verbs column was added for');
  ok(obs.p17_map.unmapped === 'apply' && obs.p17_map.generic === 'apply',
    `P17: the map invented a verb for an unmapped code (${JSON.stringify(obs.p17_map)}) — `
    + 'no_character alone is answered by a dozen verbs');
  ok(obs.p17_row && obs.p17_row.buff_apply === 3 && !('apply' in obs.p17_row),
    `P17: the recorded row names ${JSON.stringify(obs.p17_row)} — the fallback did not reach the `
    + 'insert path');
  ok(obs.p17_after_real && 'eat:roast_carrot' in obs.p17_after_real,
    `P17: a real label did not survive the CONFLICT path (${JSON.stringify(obs.p17_after_real)}) — `
    + 'the two paths derive the verb from different expressions');

  // ── P18. the why token is bounded by construction
  ok(obs.p18.nul === '(none)' && obs.p18.empty === '(none)' && obs.p18.arr === '(none)',
    `P18: a detail with no usable why did not fold to (none) (${JSON.stringify(obs.p18)}) — the map `
    + 'would stop summing to n and the unlabelled fuse would have to be inferred by subtraction');
  ok(obs.p18.real === 'segment_budget', `P18: the real why did not survive: ${obs.p18.real}`);
  ok(obs.p18.hostile === 'vaultdroptablex--',
    `P18: a hostile why was not character-filtered (-> ${obs.p18.hostile}) — it becomes a jsonb MAP `
    + 'KEY an operator reads in a terminal, which is the log-injection surface hr_rejection_verb is '
    + 'bounded against');
  ok(Number(obs.p18.long_len) === 24,
    `P18: a 400-character why became a ${obs.p18.long_len}-character map key on a table an attacker `
    + 'can write to by being refused');
  ok(obs.p18_reachable === 0,
    `P18: ${obs.p18_reachable} of the new resolvers are client-executable — the code->verb map is the `
    + "detector's shape and a client grant on it is a read of what is being watched");
  for (const sig of ['public.hr_rejection_why(jsonb)',
    'public.hr_rejection_verb_for(text, text)',
    'public.hr_record_rejection(uuid, int, text, text, jsonb, bigint)']) {
    const re = new RegExp('revoke execute on function ' + sig.replace(/[().*+?[\]\\|^$]/g, '\\$&')
      + '\\s*\\n?\\s*from public, anon, authenticated, service_role;');
    ok(re.test(mig2Text),
      `P18: ${sig} is not revoked from all four roles in ${MIG2}. Production's default ACL grants `
      + "service_role EXECUTE on a new function (measured 2026-08-30); PGlite's is narrower and "
      + 'cannot show it, so this static read is the only thing that can');
  }
  ok(!/create\s+policy[\s\S]{0,200}hr_rejections/i.test(mig2Text),
    `P18: ${MIG2} creates a policy on hr_rejections — the journal is ops-only by design`);
  /* Same static read for MIG3. It `create or replace`s two privileged functions,
     and create-or-replace PRESERVES an ACL — so PGlite's narrower default ACL
     cannot show a missing revoke that production would (measured 2026-08-30:
     production grants service_role EXECUTE on a new function). */
  for (const sig of ['public.hr_rejection_verb_for(text, text)',
    'public.hr_record_rejection(uuid, int, text, text, jsonb, bigint)']) {
    const re = new RegExp('revoke execute on function ' + sig.replace(/[().*+?[\]\\|^$]/g, '\\$&')
      + '\\s*\\n?\\s*from public, anon, authenticated, service_role;');
    ok(re.test(mig3Text),
      `P20: ${sig} is not revoked from all four roles in ${MIG3}`);
  }
  ok(!/create\s+policy|grant\s+(select|insert|update|delete|all)/i.test(mig3Text),
    `P20: ${MIG3} creates a policy or a table grant — it is a two-token severity ruling and must move `
    + 'no surface at all');

  // ── P8. re-applying the LAST toucher is a no-op; re-applying an EARLIER
  //        RESTATEMENT fails loudly and changes nothing. See the observation
  //        block for why this is two assertions and not one.
  ok(obs.p8_mig4.error === null,
    `P8: re-applying ${MIG4} — the LAST toucher of hr_note_rejection — FAILED: ${obs.p8_mig4.error}. `
    + 'Its patch is anchored and re-entrant; the file an operator re-runs to restore the splice after '
    + 'a restatement must be the one that works.');
  ok(obs.p8_mig4.before === obs.p8_mig4.after,
    `P8: re-applying ${MIG4} changed a function body — its skip-if-present check does not hold, so a `
    + 'second apply splices the refused key into the detail TWICE');
  ok(obs.p8_mig.error !== null && /has been ADDED TO since this file was written/.test(obs.p8_mig.error),
    `P8: re-applying ${MIG} after ${MIG4} did NOT refuse (error=${obs.p8_mig.error}). It RESTATES `
    + 'hr_note_rejection from its own text, so it would SILENTLY REVERT the refused-key splice and '
    + 'every forbidden_field row would go back to last_detail {} — the b484-b487 class on the one '
    + 'function that decides what every refusal records about itself.');
  ok(obs.p8_mig.before === obs.p8_mig.after,
    `P8: the refused re-apply of ${MIG} still MOVED a function body — the refusal must fire before `
    + 'anything is touched, or a mistaken re-run leaves the database half-reverted');
  ok(obs.p8_mig3.error === null,
    `P8: re-applying ${MIG3} — the LAST toucher of hr_record_rejection — FAILED: ${obs.p8_mig3.error}. `
    + 'The file an operator re-runs to repair a reverted seam must be the one that works.');
  ok(obs.p8_mig3.before === obs.p8_mig3.after,
    `P8: re-applying ${MIG3} changed a function body — its skip-if-present check does not hold, so a `
    + 'second apply would insert the ruling comment twice');
  ok(obs.p8_mig2.error !== null && /DROPPED bad_buff_shape/.test(obs.p8_mig2.error),
    `P8: re-applying ${MIG2} after ${MIG3} did NOT refuse (error=${obs.p8_mig2.error}). It restates `
    + 'hr_record_rejection from its own text, so it would SILENTLY REVERT the bad_buff_shape ruling — '
    + "the b484-b487 class. Its own §5(a) superset guard is the control and it must bite here.");
  ok(obs.p8_mig2.before === obs.p8_mig2.after,
    `P8: the refused re-apply of ${MIG2} still MOVED a function body — the abort did not roll back, so `
    + 'a loud failure left the database half-reverted, which is worse than a silent one');
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--list')) {
    console.log('rejections-journal mutations:\n');
    for (const [id, m] of Object.entries(MUTATIONS)) console.log(`  ${id}\n      ${m.why}\n`);
    return 0;
  }
  const one = argv.find((a) => a.startsWith('--mutate='))?.slice('--mutate='.length);

  if (argv.includes('--selftest')) {
    let missed = 0;
    for (const id of Object.keys(MUTATIONS)) {
      problems.length = 0;
      let threw = null;
      try {
        await runGraded(id);
      } catch (e) {
        if (e?.harness) { console.error(`HARNESS FAULT during ${id}: ${e.message}`); return 2; }
        threw = String(e?.message || e);
      }
      const caught = problems.length > 0 || threw !== null;
      console.log(`  ${caught ? 'CAUGHT ' : 'MISSED '} ${id}`
        + (threw ? `  (raised: ${threw.slice(0, 110)})` : `  (${problems.length} failure(s))`));
      if (!caught) missed += 1;
    }
    console.log(missed === 0
      ? `\nrejections-journal --selftest: ${Object.keys(MUTATIONS).length}/${Object.keys(MUTATIONS).length} mutations CAUGHT`
      : `\nrejections-journal --selftest: ${missed} mutation(s) MISSED`);
    return missed === 0 ? 0 : 1;
  }

  problems.length = 0;
  try {
    await runGraded(one);
  } catch (e) {
    if (e?.harness) { console.error(`HARNESS FAULT: ${e.message}`); return 2; }
    console.error(`rejections-journal: the run threw: ${e?.message || e}`);
    return 1;
  }
  if (problems.length) {
    console.error('rejections-journal: RED\n');
    for (const p of problems) console.error(`  x ${p}`);
    return 1;
  }
  console.log('rejections-journal: OK — a refusal leaves one attributable row with its verb, an '
    + 'accepted call leaves none, two verbs of one code stay one row with both counted, the map is '
    + 'capped at 25 keys with an exact total, every JSONB gated wrapper and all seven self-gating '
    + 'verbs carry the seam at chain end while the json one is skipped and still callable, a '
    + '200-call rate-limit storm costs 63 writes and leaves the gate\'s sampled count exact, an '
    + 'out-of-range slot folds to -1 and a caller-shaped code to malformed_code, the envelope is '
    + 'byte-identical across the decorator, one occurrence per transaction, and each body\'s LAST '
    + 'toucher re-applies byte-identically while both EARLIER restatements refuse loudly and move '
    + 'nothing; and for the 2026-09-13 half: the restated recorder keeps all 30 catalogued Security '
    + 'rulings plus the once-flag and the detail bound, bad_zone and buff_not_paid are each normal '
    + 'at 49 and an incident at 50 while an unlisted code stays normal at 60, two buff_at_max fuses '
    + 'break out as '
    + 'segment_budget / (none) in one row whose whys map sums to n and caps at 12 + (other), the '
    + 'code->verb fallback names the gesture under an unattributable label and never overrides a '
    + 'real one on either path, the why token is filtered and cut to 24 characters, and the FIRST '
    + 'bad_buff_shape is an INCIDENT naming buff_apply with why=forbidden_key while the honest '
    + 'bad_buff_item sibling stays NORMAL in its own row.');
  return 0;
}

/** One replay + one grading pass. A mutation is applied to BOTH the database
 *  (through bootReplay's patcher, which requires the anchor to match exactly
 *  once) and to the migration TEXT the static half of grade() reads, so a
 *  mutation cannot be caught by one half while silently no-opping in the other. */
async function runGraded(mutate) {
  const obs = await run(mutate);
  /* Read both files here rather than once in main(): a mutation targets ONE of
     them (MUTATIONS[id].file) and must be applied to that one's text only, so
     that a text-only mutation cannot be "caught" by corrupting the other half's
     static read. */
  const texts = {};
  for (const [name, path] of [[MIG, MIG_PATH], [MIG2, MIG2_PATH], [MIG3, MIG3_PATH]]) {
    let t = (await readFile(path, 'utf8')).replace(/\r\n/g, '\n');
    for (const [find, repl] of (mutate ? mutationFileMap(mutate).get(name) : null) || []) {
      t = t.split(find).join(repl);
    }
    texts[name] = t;
  }
  grade(obs, texts[MIG], texts[MIG2], texts[MIG3]);
  return obs;
}

process.exit(await main());
