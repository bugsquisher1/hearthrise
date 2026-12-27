#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/run-sql-tests.mjs — the server tier's test gate
//
// Before this file the repo had no SQL test harness and zero test references
// to hr_apply, market_buy or pg_policies: every security property of the
// server was asserted by reading the migration. This is the minimum viable
// harness, and it is deliberately split in two so that the half which needs no
// database still runs on every push.
//
//   PART 1 — STATIC (no database, always runs, gates the build)
//     • catalogue drift: regenerate from src/data/*.js and diff
//     • grant hygiene:   every CREATE FUNCTION in the new migrations must be
//                        followed by a `revoke execute … from public` before
//                        any grant, and no migration may grant a privileged
//                        function to a client role
//     • rollback hygiene: no `return jsonb_build_object('ok', false …)` may
//                        appear after a DML statement inside hr_apply — that
//                        is exactly the S2 defect, and a lint is the only
//                        thing that will catch its reintroduction in review
//
//   PART 2 — BEHAVIOURAL (needs a database)
//     tests/sql/server-authority.test.sql, designed to run inside a
//     transaction that is rolled back. `--emit` prints the whole bundle
//     (migrations + suite, wrapped in begin/rollback) to stdout so it can be
//     piped at psql, `supabase db execute`, or pasted into a SQL console:
//
//       node tests/run-sql-tests.mjs --emit | psql "$DATABASE_URL"
//
//     ⚠ THIS BUNDLE IS *NOT* "SAFE AGAINST ANY DATABASE". (Review R9. An
//       earlier revision of this header claimed it was, which was wrong in two
//       specific ways that matter operationally:)
//
//       1. LOCKS. 2026-08-17-market-v2.sql does `drop table market_listings
//          cascade` and `create table market_listings`, so it holds ACCESS
//          EXCLUSIVE on the live market table for the ENTIRE run — every
//          statement of four migrations plus twenty test sections. Against a
//          production database with players trading, that is a stall, not a
//          no-op, even though nothing is committed. The emitted bundle
//          therefore sets `lock_timeout` so it FAILS FAST instead of queueing
//          in front of real traffic, and `statement_timeout` so a pathological
//          statement cannot sit there.
//       2. WORK. Rolled back is not free: the run writes and then discards
//          WAL, bloats catalogs, and leaves dead tuples for autovacuum.
//
//       So `--emit` now REFUSES to target production unless you say so:
//       pass `--allow-production` (and read the two points above first).
//       Without it the bundle carries a guard that aborts if it finds live
//       player data. The default is the safe one.
//
//     No Postgres driver is vendored on purpose: this repo is a static site
//     with one devDependency, and adding `pg` to run one script is a worse
//     trade than emitting SQL.
//
//     IF YOU HAVE NO psql AND NO DATABASE_URL (the usual case on Tyler's box),
//     the bundle can still be run against a live database through the Supabase
//     MCP `execute_sql` tool, which is worth writing down because two of the
//     obvious ways to do it are unsafe:
//
//       • Each execute_sql call is a SEPARATE backend and a separate implicit
//         transaction — verified: pg_backend_pid() changes per call and a temp
//         table does not survive. So you CANNOT chunk the bundle across calls
//         inside one `begin`. A chunked `begin` silently does not hold, and
//         market-v2's `drop table market_listings` would then be permanent.
//       • An explicit `begin; … rollback;` inside a SINGLE call IS honoured,
//         including for DDL, CREATE ROLE and CREATE EXTENSION — also verified.
//
//     The bundle is ~215 KB, which is too big for one call, so the trick is to
//     let Postgres fetch its own source: the migrations are served publicly at
//     https://hearthrise.net/<repo path>. One call, one transaction:
//
//       begin;
//       create extension if not exists http with schema extensions;
//       do $$ … for each file: http_get, CHECK ITS sha256, execute … $$;
//       rollback;
//
//     Verify the sha256 of every fetched file against the local working copy
//     before executing it — otherwise a CDN error page becomes something you
//     hand to EXECUTE. PL/pgSQL EXECUTE does accept a multi-statement string.
//
// Exit codes: 0 = clean · 1 = a check failed · 2 = harness problem.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-2, step "Server-tier static lints — grants, rate refusals, derivation chains, delta keys"):
//  THE SERVER TIER'S STATIC LINTS, REGISTERED 2026-11-10. tests/run-sql-tests.mjs
//  (grant hygiene, rate-limit refusals recorded, the hr_apply / hr_state_of
//  derivation chains, every delta key classified) ran in NO job: it sat red on
//  main with 77 fails for two weeks and four lanes reported it "pre-existing".
//  Read: 56 were the lint behind the schema (29 in-place restatements, 24 Game
//  Master journal, 1 undeclared chain line, 2 delta keys); 21 were 11 real
//  findings, pinned by name in its OPEN_SERVER_FINDINGS (printed every run,
//  stale pins fail). No database, about 2 s; --selftest plants 12 defects.
// ════════════════════════════════════════════════════════════════════════

import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as DELETE_AWAY_REMOVALS from './chain-removals/2026-10-22-hunt-sessions-delete-away.mjs';
import * as CORE_BODIES_REMOVALS from './chain-removals/2026-10-27-core-bodies.mjs';
import * as ACCOUNT_DEPOT_REMOVALS from './chain-removals/2026-11-27-account-depot.mjs';
import * as ACCOUNT_GOLD_REMOVALS from './chain-removals/2026-12-15-account-gold.mjs';
import * as DEAD_SURFACES_REMOVALS from './chain-removals/2027-01-18-dead-surfaces-cut.mjs';
import * as APPROVED_CUTS_REMOVALS from './chain-removals/1032-approved-cuts.mjs';
import * as RESTED_CUT_REMOVALS from './chain-removals/1040-rested-bank-cut.mjs';
import * as WORK_MIDNIGHT_REMOVALS from './chain-removals/1075-work-blocks-midnight.mjs';
import * as TOWN_WORK_CUT_REMOVALS from './chain-removals/1079-one-town-work-cut.mjs';
import { loadApplyOrder } from '../tools/lib/apply-order.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const MIG = (f) => join(ROOT, 'supabase', 'migrations', f);

// The server-authority foundation, in apply order. Order is load-bearing:
// files 3 and 4 fail closed without file 2.
const BUNDLE = [
  '2026-08-11-player-state.sql',
  '2026-08-11-catalogue.generated.sql',
  // The C5/X3 daily budget. BEFORE apply-engine because apply-engine's §0 now
  // fails closed without hr_day_budget_check — the order in this list is the
  // order the migration bundle is applied in, and getting it wrong is a refused
  // migration rather than a subtle degradation.
  '2026-08-11-daily-budget.sql',
  '2026-08-11-apply-engine.sql',
  /* ⚠ market-v2 LEFT THIS BUNDLE ON 2026-08-17, and it is a real narrowing, so
     it is stated rather than quietly done. The 2026-08-11 file could be applied
     on top of these four; 2026-08-17-market-v2.sql cannot, because its §0 fails
     closed without hr_utc_day_key (clan-seat), hr_client_write_baseline
     (client-write-grant-sweep) and an hr_apply carrying the b346 slot/mismatch/
     key-release terms (the four-file hr_apply chain). Adding all of those to a
     "foundation bundle" would make it the whole chain under another name.
     WHAT REPLACED THE COVERAGE: tests/market-v2.mjs boots the REAL ordered
     chain through tests/schema-replay.mjs `bootReplay()` and drives two real
     characters through it — strictly more than a six-file subset could see. The
     file is still in ALSO_LINTED, so every grant lint and PART 1d/1e/1f check
     below still reads it. */
];
// Shipped and reviewed separately, so these are linted but are not part of the
// foundation bundle. Anything that creates a function in `public` belongs here:
// the grant-hygiene lints below are the repo's only static defence against a
// new SECURITY DEFINER function being born reachable, and a file that is not
// listed is a file that defence does not cover.
const ALSO_LINTED = [
  '2026-08-11-chat-name-authority.sql',
  '2026-08-11-anon-execute-lockdown.sql',
  '2026-08-11-grant-hygiene.sql',
  '2026-08-11-telemetry-retention.sql',
  '2026-08-11-clan-write-policy-pin.sql',
  '2026-08-11-authenticated-surface-lockdown.sql',
  '2026-08-11-live-market-rls.sql',
  '2026-08-11-clan-membership-authority.sql',
  // O1/O2 on the v1 market_buy_offers + a volume bound on both market tables.
  // Behaviourally proven, with controls and mutations, by
  // tests/market-offers-guard.mjs on PGlite. It deliberately does NOT fix M1
  // (listing an item you do not own) — see that file's header.
  '2026-08-12-market-offers-authority.sql',
  // F5's other half: hr_clan_browser replaces the world-readable
  // clan_leaderboard view, and leaderboard_ranked stops being client-selectable.
  // Behaviourally proven, with controls and mutations, by
  // tests/leaderboard-lockdown-guard.mjs on a fully replayed PGlite chain.
  '2026-08-14-leaderboard-view-lockdown.sql',
  /* ⚠ THE 2026-08-15 FILES WERE NOT ON THIS LIST, and the comment above says
     plainly that they should have been: all four `create or replace` a
     SECURITY DEFINER function in `public`, and `create or replace` PRESERVES an
     ACL — so a file that restates a 47 KB body and forgets its revoke/grant
     block leaves whatever the previous ACL was, silently, which is precisely
     the failure this lint is the only static defence against. They were added
     on 2026-08-15 with the tool-carry work; all four pass unchanged, which
     means this is a coverage fix and not a behaviour change. */
  '2026-08-15-auto-eat.sql',
  '2026-08-15-activity-intent.sql',
  '2026-08-15-intent-key-hygiene.sql',
  /* The two other links of the hr_rate_gate chain. They are here so `sources`
     holds them for PART 1f-ii's derivation walk AND so the grant lints see
     them: both `create or replace` a SECURITY DEFINER function in `public`,
     which is the shape those lints are the only static defence against. */
  '2026-08-11-accrue-gate.sql',
  '2026-08-15-gold-intents.sql',
  /* b348 — the gathering tool carry. Replaces BOTH hr_apply and hr_state_of. */
  '2026-08-15-tool-carry.sql',
  /* b351 — the gem daily budget (Security's blocking condition 1). Replaces
     hr_apply and all three daily-budget functions. It is the CURRENT last
     toucher of hr_apply; PART 1f-ii below pins that chain. */
  '2026-08-15-gem-daily-budget.sql',
  /* b349 — the grant intent. `create or replace`s hr_rate_gate and creates
     hr_claim_lookup, which takes p_user as an ARGUMENT and is SECURITY DEFINER —
     i.e. it reads any player's claim history for anyone who can call it. That is
     precisely the shape this lint is the only static defence against. It is the
     CURRENT last toucher of hr_rate_gate; PART 1f-ii below pins that chain too. */
  '2026-08-16-claim-reward.sql',
  /* b352 — the artisan progress model, plus the perk-channel file its
     hr_perks_of is DERIVED from. Between them they `create or replace` three
     SECURITY DEFINER functions in `public` (hr_perks_of twice, hr_unlock_levels
     once) and create a trigger function — exactly the shapes these grant lints
     are the only static defence against. artisan-progress-model is the CURRENT
     last toucher of hr_perks_of; PART 1f-ii below pins that chain, as a third
     object. */
  '2026-08-15-perk-channel.sql',
  '2026-08-16-artisan-progress-model.sql',
  /* b353 — the engine capability allowlist. It `create or replace`s THE
     DETECTOR itself, which is the one body where a blind restatement is worst:
     a silently deleted check looks exactly like a clean night. Listed here so
     the grant lints see it AND so PART 1f-ii can walk its derivation. */
  '2026-08-16-engine-allowlist-claim-perks.sql',
  /* b354 — the unlock purchase. It creates a SECURITY DEFINER function that
     WRITES four player tables and grants it to hr_engine, and it is the CURRENT
     last toucher of hr_assert_grant_hygiene; PART 1f-ii below pins that chain
     as a third link. Exactly the shape these grant lints are the only static
     defence against. */
  '2026-08-16-unlock-buy.sql',
  /* b354 / Security C3 — the dead-client-write-grant sweep. It revokes on six
     content catalogues and `create or replace`s the detector to widen check (4). */
  '2026-08-16-client-write-grant-sweep.sql',
  /* b350 (Security batch 5) — the detector TAKEOVER. It `create or replace`s
     hr_assert_grant_hygiene to move check (4) onto has_table_privilege (so
     MAINTAIN and matviews stop being blind spots). PART 1f-ii walks it as the
     fourth link; market-v2 (below) then takes over as the fifth and last. */
  '2026-08-16-client-write-grant-sweep-5.sql',
  /* market v2 — three SECURITY DEFINER functions that WRITE player state, one
     of which writes a SECOND player's row, plus a `create or replace` of the
     detector to record them (rebased onto batch 5's now-live body). It is the
     CURRENT last toucher of hr_assert_grant_hygiene; PART 1f-ii pins that chain
     as the fifth link. It is also the file PART 1e's destructive-migration
     interlocks read. */
  '2026-08-17-market-v2.sql',
  /* Phase 0 of live settlement — the in-flight fight becomes server state. It
     replaces BOTH hr_apply and hr_state_of and is the CURRENT last toucher of
     hr_apply; PART 1f-ii pins that chain as its fourth link. Both bodies are
     GENERATED by tools/derive-fight-carry.mjs, which the smoke suite re-runs
     with --check, so a hand-edit of either is a build failure. */
  '2026-08-17-fight-carry.sql',
  /* Phase 2 of live settlement, part 1 — the equip verb's refusals join the
     intent-key release class. It `create or replace`s hr_apply and is the
     CURRENT last toucher of it; PART 1f-ii pins that chain as its fifth link.
     The body is GENERATED by tools/derive-equip-release.mjs, which the smoke
     suite re-runs with --check, so a hand-edit is a build failure. */
  '2026-08-18-equip-release-codes.sql',
  /* b370 — the permanent fix for the `unknown_skill` incident. It `create or
     replace`s hr_apply and is the CURRENT last toucher of it; PART 1f-ii pins
     that chain as its sixth link. The body is GENERATED by
     tools/derive-skill-row-upsert.mjs, which the smoke suite re-runs with
     --check, so a hand-edit is a build failure. */
  '2026-08-18-skill-row-upsert.sql',
  /* ELEMENTS/ENCHANTING v1 — the server half. It `create or replace`s BOTH
     hr_apply (the enchant delta key + block + §S5 stamp + ledger kind + release
     code) AND hr_state_of (the `enchant` projection), so it is the CURRENT last
     toucher of BOTH; PART 1f-ii pins it as the eighth link of HR_APPLY_CHAIN and
     the fifth of HR_STATE_OF_CHAIN. The bodies are GENERATED by
     tools/derive-enchant.mjs, which the smoke suite re-runs with --check, so a
     hand-edit is a build failure. Here so `sources` holds it for the derivation
     walk and the grant lints. */
  '2026-08-18-enchant.sql',
  /* b366 / Security P0 — the clan Storehouse's ownership debit. It `create or
     replace`s public.clan_deposit__ungated, i.e. a SECURITY DEFINER body that
     writes four shared-surface tables, which is exactly the shape the grant
     lints below are the only static defence against. It is in NO derivation
     chain (it touches none of the four graded bodies); PART 1h grades it. */
  '2026-08-18-clan-deposit-ownership.sql',
  /* Live-progress Slices 2+3 — the SHARED hr_state_of change. It `create or
     replace`s BOTH hr_apply (the daily settle streak) AND hr_state_of (project
     the streak + EXCLUDE the ev:kill_monster:% / ev:loot:% populations), so it
     is the CURRENT last toucher of BOTH; PART 1f-ii pins it as the ninth link of
     HR_APPLY_CHAIN and the sixth of HR_STATE_OF_CHAIN. GENERATED by
     tools/derive-live-progress.mjs, re-run with --check in the smoke suite. */
  '2026-08-21-streak-state.sql',
  /* inventory-flip Step B1 — the server-stamped `inventory_complete` signal. It
     `create or replace`s hr_state_of to add ONE additive top-level boolean, so it
     is the CURRENT last toucher of hr_state_of; PART 1f-ii pins it as the seventh
     link of HR_STATE_OF_CHAIN. GENERATED by tools/derive-inventory-complete.mjs,
     re-run with --check in the smoke suite. Listed here so `sources` holds it for
     the derivation walk and the grant lints see its create-or-replace. */
  '2026-08-24-inventory-complete.sql',
  /* worker-settlement slice — the LAST TOUCHER of BOTH hr_apply and hr_state_of.
     It `create or replace`s both (the `workers` xp sub-delta + watermark key +
     `worker` ledger kind in hr_apply; the crew/watermark projection + the
     completeness third arm in hr_state_of) AND creates two client-callable
     SECURITY DEFINER RPCs (hr_worker_hire / hr_worker_assign). GENERATED by
     tools/derive-workers.mjs, re-run with --check in the smoke suite. Listed here
     so `sources` holds it for BOTH derivation walks and the grant lints see its
     create-or-replaces + the two new RPC grants. */
  '2026-08-25-workers.sql',
  /* Link 6 of HR_GRANT_HYGIENE_CHAIN — the live-progress read projections. It
     `create or replace`s THE DETECTOR to record three reviewed engine grants
     (hr_bestiary_of / hr_collection_of / hr_renown_of), which the nightly run
     raises on until they are allowlisted. GENERATED by tools/derive-grant-hygiene.mjs
     (LINKS[5]) from market-v2's body, insertions only. Listed here so the grant
     lints see it AND PART 1f-ii can walk its derivation; it is the CURRENT last
     toucher of hr_assert_grant_hygiene. */
  '2026-08-20-live-progress-engine-allow.sql',
  /* Link 7 of HR_GRANT_HYGIENE_CHAIN — the attended kill ledger. It creates the
     SECURITY DEFINER read projection hr_attended_kills (revoked from every client
     role, granted to hr_engine only) AND `create or replace`s THE DETECTOR to
     record that one grant, which the nightly run raises on until it is
     allowlisted. GENERATED by tools/derive-grant-hygiene.mjs (LINKS[6]) from
     link 6's body, insertions only. Listed here so the grant lints see it AND
     PART 1f-ii can walk its derivation; it is the NEW last toucher of
     hr_assert_grant_hygiene. */
  '2026-09-10-attended-loot-credit.sql',
  /* Slice 4 of live settlement — the server-derived renown score. It creates a
     SECURITY DEFINER projection (hr_renown_of) AND `create or replace`s
     hr_perks_of to wire the renownAllXp channel, so it is the CURRENT last
     toucher of hr_perks_of; PART 1f-ii pins that chain as its third link. Listed
     here so `sources` holds it for the derivation walk and the grant lints. */
  '2026-08-20-renown.sql',
  /* The equipped-companion channel — the CURRENT last toucher of hr_perks_of
     (HR_PERKS_OF_CHAIN link 4). It `create or replace`s hr_perks_of (a faithful
     superset of renown's body + the companion field) AND creates a SECURITY
     DEFINER RPC hr_companion_equip, so it is here for the derivation walk and
     the grant lints. */
  '2026-08-20-companion-model.sql',
  /* Tempering: the CURRENT last toucher of hr_perks_of (HR_PERKS_OF_CHAIN link 5), lines added only. */
  '2027-02-27-tempering.sql',
  /* SERVER-FARMING slice 1 — the hr_farm_plant / hr_farm_harvest RPC pair. Both
     are client-callable (authenticated) SECURITY DEFINER money RPCs, so PART
     1b-ii (A9) must see them and confirm each references a rate gate. It was
     SILENTLY SKIPPED before this line, which is why the missing gate (F1) was
     not caught at build time. It touches none of the graded bodies (hr_apply /
     hr_state_of / hr_perks_of / hr_rate_gate / hr_assert_grant_hygiene), so it
     is on no derivation chain — the farm rate buckets live in hr_rpc_gate's
     last toucher (2026-08-23-bounty.sql), not here. */
  '2026-08-20-server-farming.sql',
  /* FARM RECONCILE (b435) — the merged last-toucher of every farm RPC
     (hr_farm_plant/harvest/water/upgrade_plot + hr_farm_growth_hours) and the
     new hr_rpc_gate last toucher (adds farm_water). Listed here so the grant
     lints see its create-or-replaces + new RPC grants. It patches hr_state_of
     programmatically (pg_get_functiondef), so it is NOT an HR_STATE_OF_CHAIN
     member. */
  '2026-08-22-server-farming-complete.sql',
  /* BOUNTY MARKS server-of-record (b436). It STATICALLY create-or-replaces
     hr_state_of (the marks scalar) — HR_STATE_OF_CHAIN link 9, GENERATED by
     tools/derive-marks.mjs from workers — AND creates hr_bounty_spend/__ungated
     + restates hr_rpc_gate. MUST be here so `sources` holds it for the
     derivation walk (else the chain-9 body cannot be extracted) and the grant
     lints see the new RPC. */
  '2026-08-26-marks-record.sql',
  /* BANK item store server-of-record (b438). Creates hr_bank_move (client
     SECURITY DEFINER RPC) + restates hr_rpc_gate (adds bank_move). Patches
     hr_state_of programmatically (pg_get_functiondef → bank map projection), so
     NOT an HR_STATE_OF_CHAIN member. Listed here for the grant lints. */
  '2026-08-27-bank-store.sql',
  /* CLIENT_STATE home for the non-authority residue (b439). Creates
     hr_put_client_state (client SECURITY DEFINER RPC) + patches hr_rpc_gate
     (adds client_state_put) and hr_state_of (projects client_state) BOTH
     PROGRAMMATICALLY (pg_get_functiondef), so NOT an HR_STATE_OF_CHAIN / rate-
     gate-chain member. Listed here so the grant lints see the new RPC's grants. */
  '2026-08-28-client-state.sql',
  /* CLIENT_STATE deny-list (security hardening of the above). create-or-replaces
     hr_put_client_state__ungated to reject authority keys (gold/skills/inventory/
     …) in the patch. Listed here so the grant lints confirm the create-or-replace
     preserves the ACL (authenticated-only wrapper, __ungated shut out). */
  '2026-08-22-client-state-denylist.sql',
  /* NON-SHOP companion grant. Creates a client-callable (authenticated) SECURITY
     DEFINER RPC hr_companion_grant that writes a companion:<id> ownership row for a
     legitimate non-shop acquisition, plus the allowlist catalogue hr_companion_grants
     it gates on. Listed here so the grant lints see the create + revoke/grant block,
     PART 1b-ii (A9) confirms it references a rate gate (hr_rate_ok), and it is checked
     against CLIENT_CALLABLE. It touches none of the graded bodies (hr_apply/
     hr_state_of/hr_perks_of/hr_rate_gate/hr_assert_grant_hygiene), so it is on no
     derivation chain. GENERATED by tools/gen-companion-grants.mjs from
     src/data/companions.js (drift-guarded; run-smoke preflight). */
  '2026-08-22-companion-grant.sql',
  /* P0 ACCESS CONTROL — the closed-beta invite gate (2026-08-23). Creates five
     functions in `public`, NONE of them client-callable: hr_beta_code_norm,
     hr_beta_gate_reason, hr_beta_gate_message, hr_signup_gate (granted only to
     supabase_auth_admin, as the before-user-created auth hook) and the two
     trigger bodies hr_beta_gate_on_auth_user / hr_beta_signup_log_immutable.
     Listed here because that is exactly the case this list exists for: a new
     SECURITY DEFINER function is born PUBLIC=EXECUTE unless the file revokes,
     and the grant lints below are the repo's only static defence against it.
     It is on no derivation chain and touches none of the graded bodies. */
  '2026-08-23-beta-invite-gate.sql',
  /* P0 — DAILY-TASK ELIGIBILITY (2026-08-23). Creates three functions in
     `public` (hr_daily_task_eligible, hr_daily_task_set_caps,
     hr_daily_task_set_for — the last SECURITY DEFINER and taking p_user as an
     ARGUMENT, i.e. the shape a stray grant turns into "read anyone's room
     ladder") and `create or replace`s hr_claim_daily__ungated, a SECURITY
     DEFINER body that credits gold. Exactly the case this list exists for: a
     create-or-replace PRESERVES an ACL, so the file must restate its own revoke
     and the lint is the only static thing that checks it did. On no derivation
     chain — it touches none of the graded bodies. */
  '2026-08-29-daily-task-eligibility.sql',
  /* AUTO-EAT TIERS (2026-08-23). `create or replace`s hr_set_auto_eat — which is
     on CLIENT_CALLABLE, so PART 1b-ii (A9) must confirm the restated body still
     references a rate gate, and PART 1c-iii that its rejection is still recorded
     AND sampled — plus two new privileged helpers (hr_auto_eat_tier /
     hr_auto_eat_max_pct) that decide an entitlement and must reach no client. */
  '2026-08-29-auto-eat-tiers.sql',
  /* BOUNTY FIRST-CONTRACT BRACKET (2026-08-23). `create or replace`s
     hr_accept_bounty__ungated (a SECURITY DEFINER body that fixes a gold+Marks
     reward and its required kill count) and creates two helpers that decide the
     clamp floor. None client-callable; the rate-gated wrapper in
     2026-08-23-bounty.sql §9 is untouched, which is precisely why the inner
     body's revoke has to be restated here rather than inherited. */
  '2026-08-29-bounty-first-contract.sql',
  /* b461 — THE QUEST MODAL'S third goal system gets a server credit path. It
     creates two client-callable SECURITY DEFINER RPCs (hr_claim_goal, which
     credits gold + gems + XP + items, and the read-only hr_goal_state) plus
     four privileged helpers that must reach no client (hr_iso_week_key,
     hr_goal_week_days, hr_goal_period_start, and the two __ungated inners).
     Exactly the case this list exists for: a new SECURITY DEFINER function is
     born PUBLIC=EXECUTE unless the file revokes, and the grant lints below are
     the repo's only static defence against it. It patches hr_rpc_gate and
     hr_farm_plant PROGRAMMATICALLY (pg_get_functiondef + a guarded replace, the
     2026-08-28-client-state.sql idiom), so it carries no literal
     create-or-replace header for either and is on NO derivation chain. */
  '2026-08-23-modal-goal-claims.sql',
  /* OPEN BETA (2026-08-23) — the invite gate becomes a switch. It `create or
     replace`s THREE b457 SECURITY DEFINER bodies (hr_beta_gate_reason,
     hr_signup_gate, hr_beta_gate_on_auth_user) and creates three more
     (hr_beta_gate_is_open, hr_beta_signup_message, hr_settings_touch). Exactly
     the case this list exists for, twice over: a NEW function in `public` is
     born PUBLIC=EXECUTE unless the file revokes, and a `create or replace`
     PRESERVES whatever ACL was there — so a restatement that forgot its
     revoke/grant block would silently keep or widen it, and these lints are the
     only static defence against both. Its new per-IP account brake is also a
     `if not public.hr_rate_ok(…)` block, which PART 1c-iii/S6 must see. On no
     derivation chain — it touches none of the graded bodies. */
  '2026-08-23-open-beta.sql',
  /* P0 (live) — the permanent-TRAIT purchase verb. It creates one client-callable
     SECURITY DEFINER RPC (hr_trait_buy, which debits the server-owned Bounty-Marks
     balance and writes the kind='flag' trait:<id> ownership row) plus its
     __ungated inner, which must reach no client. Exactly the case this list
     exists for: a new SECURITY DEFINER function is born PUBLIC=EXECUTE unless the
     file revokes, and the grant lints below are the repo's only static defence
     against it. PART 1b-ii (A9) must see the wrapper and confirm it references a
     rate gate. It patches hr_rpc_gate and hr_state_of PROGRAMMATICALLY
     (pg_get_functiondef + a guarded exactly-once anchor replace, the
     2026-08-28-client-state.sql idiom), so it carries no literal create-or-replace
     header for either and is on NO derivation chain. */
  '2026-08-23-trait-buy.sql',
  /* P0 (live) — the COMBAT STYLE becomes server state. It creates one
     client-callable SECURITY DEFINER RPC (hr_set_style, which writes
     player_state.combat_style — the value the accrual engine reads to decide
     WHICH SKILL every combat XP grant lands in) plus its __ungated inner, which
     must reach no client, and it must reach hr_engine LESS than most: the engine
     reads this column, so a grant would let it choose which skill it pays. PART
     1b-ii (A9) must see the wrapper and confirm it references a rate gate; PART
     1c-iii that its refusals are recorded AND sampled. It patches hr_rpc_gate and
     hr_state_of PROGRAMMATICALLY (pg_get_functiondef + a guarded exactly-once
     anchor replace, the 2026-08-28-client-state.sql idiom), so it carries no
     literal create-or-replace header for either and is on NO derivation chain. */
  '2026-08-24-combat-style.sql',
  /* THE KILL → DAILY-GOAL CREDIT (2026-09-01). It `create or replace`s TWO
     SECURITY DEFINER functions — hr_credit_kills__ungated (which now also stamps
     the daily ev:kill_any counter FIVE gold/gem claims are graded on, and accepts
     a credit with NO active bounty) and hr_kill_credit_prune (a wider retention
     floor) — which is exactly the shape PART 1b's revoke-before-grant lint is the
     only static defence against, and `create or replace` PRESERVES an ACL, so a
     restated body that forgot its revoke/grant block would silently keep whatever
     the previous ACL was. The client wrapper hr_credit_kills is unchanged in
     signature and stays authenticated-only. It touches hr_rpc_gate / hr_state_of /
     hr_apply NOT AT ALL (the hr_credit_kills bucket already exists in the live
     gate), so it is on NO derivation chain and takes over no last-toucher role.
     ⚠ Its predecessors 2026-08-30-bounty-kill-credit.sql and
     2026-08-31-combat-xp-credit.sql are NOT on this list — a pre-existing coverage
     gap, raised for the Coordinator rather than closed here, because widening the
     list can surface findings in files this change does not own. */
  '2026-09-01-kill-daily-credit.sql',
  /* THE RENOWN KILL-FAUCET CLOSURE (2026-09-02, Security R5). It `create or
     replace`s hr_renown_of — a SECURITY DEFINER function that takes an ARBITRARY
     uuid and must therefore reach no client role at all — and PATCHES
     hr_credit_kills__ungated programmatically at a guarded anchor (so it carries
     no literal create-or-replace header for it and takes over no last-toucher
     role for the credit verb). It DOES become hr_renown_of's new last toucher;
     that function had exactly one before (2026-08-20-renown.sql) and is on no
     derivation chain. Listed here so PART 1b's revoke-before-grant lint sees the
     restated body: `create or replace` PRESERVES an ACL, and a restatement that
     forgot its revoke/grant block would silently keep whatever was there — which
     on a function that scores ANY player's renown from a uuid argument is the
     exact shape this lint is the only static defence against. */
  '2026-09-02-renown-kill-faucet.sql',
  /* ONE IDEMPOTENCY KEY, ONE INTENT (2026-09-03, security finding #7). It creates
     ONE function — hr_intent_replay, which takes a uuid ARGUMENT and must
     therefore reach no role at all, i.e. exactly the shape PART 1b is the only
     static defence against — and PATCHES twelve bodies programmatically at
     guarded exactly-once anchors, so it carries no literal create-or-replace for
     any of them and takes over NO last-toucher role. It touches none of the
     graded bodies (hr_apply / hr_state_of / hr_perks_of / hr_rate_gate /
     hr_assert_grant_hygiene) and is on no derivation chain. */
  '2026-09-03-intent-mismatch-class.sql',
  /* THE intent_mismatch ESCALATION (2026-09-03, Security condition C2). It
     PATCHES hr_record_rejection programmatically at a guarded exactly-once anchor
     (so no literal create-or-replace header and no last-toucher role) to move
     'intent_mismatch' into the c_escalating array. Listed here because the patch
     re-executes a SECURITY DEFINER body that writes hr_rejections for an
     ARBITRARY user id: `create or replace` PRESERVES an ACL, and a restatement
     that lost its revoke block would leave a way to forge another player's abuse
     record. The file asserts the ACL is byte-identical across the replace; this
     lint is the static half of the same claim. On no derivation chain. */
  '2026-09-03-intent-mismatch-escalates.sql',
  /* THE GENERALIZED CRON-HEALTH DETECTOR (2026-09-03). Operator-only telemetry.
     It creates two SECURITY DEFINER functions (hr_db_sample, hr_cron_health_ex —
     the second reads pg_stat_activity and writes two maintenance tables) and
     `create or replace`s hr_cron_health, which is the case this list exists for
     twice over: a NEW definer function is anon-callable until it is revoked, and
     a create-or-replace PRESERVES whatever ACL was there. Nothing here is
     client-callable, so it must appear in no CLIENT_CALLABLE entry. On no
     derivation chain. */
  '2026-09-03-cron-health-generalized.sql',
  /* C6 — THE COMPANION-GRANT REFUSAL CODES JOIN THE SEVERITY TAXONOMY
     (2026-08-31, Security). Same shape as intent-mismatch-escalates one entry
     up, and here for the same reason: it PATCHES hr_record_rejection at two
     guarded exactly-once anchors (no literal create-or-replace header, no
     last-toucher role) to put `unknown_unlock` in c_incident and
     `missing_req_item` in c_escalating, and the patch RE-EXECUTES a SECURITY
     DEFINER body that writes hr_rejections for an ARBITRARY user id.
     `create or replace` PRESERVES an ACL, so a restatement that lost its revoke
     block would leave a way to forge another player's abuse record; the file
     asserts the ACL and the OWNER are byte-identical across the replace and
     this lint is the static half of the same claim. On no derivation chain. */
  '2026-09-07-companion-codes-severity.sql',
  /* §1 of the dungeon settlement — Dungeon Scrip becomes server-of-record. It
     PATCHES hr_state_of programmatically (pg_get_functiondef + a guarded
     exactly-once anchor, no literal create-or-replace header, no last-toucher
     role) to project player_state.dungeon_scrip beside marks, and restates the
     hr_state_of revoke/grant explicitly. On no derivation chain. */
  '2026-09-10-dungeon-scrip.sql',
  /* §2 of the dungeon settlement — hr_dungeon_settle. It creates an ENGINE-ONLY
     SECURITY DEFINER writer of player_state.dungeon_scrip / player_inventory and
     `create or replace`s THE DETECTOR (hr_assert_grant_hygiene) to admit the one
     new engine grant, so it is the CURRENT last toucher of the detector; PART
     1f-ii pins that chain as its EIGHTH link. ⚠ REBASED for b504 (increment 2 cut
     it as link 7 on live-progress; b504's attended kill ledger is now link 7, so
     this chains onto 2026-09-10-attended-loot-credit.sql). GENERATED by
     tools/derive-grant-hygiene.mjs (LINKS[7]) from attended-loot-credit's body,
     insertions only. Listed here so `sources` holds it for the derivation walk
     and the grant lints see its create-or-replaces + the new engine grant. */
  '2026-09-10-dungeon-settle.sql',
  /* §4 of the dungeon settlement (increment 3) — hr_quartermaster_buy. It creates
     an ENGINE-ONLY SECURITY DEFINER writer of the scrip SPEND (debits
     player_state.dungeon_scrip, credits player_inventory) and `create or replace`s
     THE DETECTOR to admit the one new engine grant, so it is the CURRENT last
     toucher of the detector; PART 1f-ii pins that chain as its NINTH link.
     GENERATED by tools/derive-grant-hygiene.mjs (LINKS[8]) from dungeon-settle's
     body, insertions only. Listed here so `sources` holds it for the derivation
     walk and the grant lints see its create-or-replace + the new engine grant. */
  '2026-09-11-quartermaster-buy.sql',
  /* The world tick's settle fence (set/b551, APPLIED 2026-09-22 21:26 UTC). It
     `create or replace`s THE DETECTOR to admit hr_tick_settle, so it is a link
     of the derivation chain — tools/derive-grant-hygiene.mjs LINKS[9]. It was
     not on this list when b551 wrote it, which left PART 1f-ii walking straight
     from quartermaster-buy to the next restatement and therefore unable to see
     this body at all; the walk cannot grade a file `sources` does not hold. */
  '2026-09-21-engine-allowlist-tick-settle.sql',
  /* M7, the Bestiary trophy ladder (docs/design/BESTIARY_LADDER.md §4). It creates
     an ENGINE-ONLY SECURITY DEFINER read (hr_trophy_of) and an ENGINE-ONLY writer
     (hr_trophy_claim, which writes one collection row and one ZERO-valued ledger
     row and mints nothing), and `create or replace`s THE DETECTOR to admit those
     two engine grants — so it is the CURRENT last toucher of the detector; PART
     1f-ii pins that chain as its ELEVENTH link. ⚠ REBASED 2026-09-22 on the
     merge of set/b551: cut as the tenth link on quartermaster-buy, it is now
     GENERATED by tools/derive-grant-hygiene.mjs (LINKS[10]) from the settle
     fence's NOW-LIVE body, because an older base would silently revert the
     hr_tick_settle grant. Insertions only. Listed here so `sources` holds it for
     the derivation walk and the grant lints see its create-or-replaces + the two
     new engine grants. */
  '2026-09-22-trophy-claim.sql',
  /* Link 13 of HR_GRANT_HYGIENE_CHAIN — the M3 shadow-state chain. It
     `create or replace`s THE DETECTOR to restate hr_tick_settle's allowlist
     entry at its new ten-argument signature, and DROPS the nine-argument
     overload — which is why this link is a REPLACEMENT and not an insertion.
     GENERATED by tools/derive-grant-hygiene.mjs (LINKS[12]). Listed here so the
     grant lints see §3's re-issued revoke-then-grant (a dropped function takes
     its ACL with it, so those lines are load-bearing, not belt-and-braces) AND
     so PART 1f-ii can walk its derivation. It is the CURRENT last toucher of
     hr_assert_grant_hygiene. */
  '2026-09-23-world-tick-shadow-state-chain.sql',
  /* M8 SLICE 2 — the three party files. All three create functions in `public`
     (hr_partied, hr_party_hunt_live's real body, hr_party_roster,
     hr_party_tick_settle) and all three carry revoke-then-grant lines, so the
     grant lints below are exactly the defence they need; the third is
     GENERATED by tools/derive-grant-hygiene.mjs (LINKS[13]) and is listed so
     PART 1f-ii can walk its derivation. It is the CURRENT last toucher of
     hr_assert_grant_hygiene. */
  '2026-09-23-m8-parties-s2-1-hunt-tables.sql',
  '2026-09-23-m8-parties-s2-2-roster-settle.sql',
  '2026-09-23-m8-parties-s2-3-engine-allowlist.sql',
  /* Link 15 of HR_GRANT_HYGIENE_CHAIN — check (9), hr_ops stays a sink (the
     T-5 residual). GENERATED by tools/derive-grant-hygiene.mjs (LINKS[14]);
     listed so PART 1f-ii can walk its derivation. Its self-check creates one
     probe function in hr_ops (not public, so the PROBE lint does not apply)
     inside a subtransaction that is always discarded. */
  '2026-09-28-grant-hygiene-hr-ops.sql',
  /* Link 16 of HR_GRANT_HYGIENE_CHAIN — the shadow PARITY PROBE (Security
     ruling 1, 2026-10-05). Creates hr_tick_probe and the probe pair
     (hr_tick_probe_fetch / hr_tick_probe_commit, hr_engine only) plus the
     un-granted prune, with revoke-then-grant lines the lints below read; the
     detector is GENERATED by tools/derive-grant-hygiene.mjs (LINKS[15]). It is
     the PREVIOUS last toucher of hr_assert_grant_hygiene. */
  '2026-10-06-world-tick-parity-probe.sql',
  /* Link 17 of HR_GRANT_HYGIENE_CHAIN — the PRESENCE HORIZON (Game Designer
     ruling on B1, 2026-10-08). Creates hr_return_anchor, hr_tick_horizon_log,
     the stamp trigger, hr_accrue_cap_ms (hr_engine only) and restates
     hr_tick_settle with (8d), all with revoke-then-grant lines the lints below
     read; the detector is GENERATED by tools/derive-grant-hygiene.mjs
     (LINKS[16]). It is the CURRENT last toucher of hr_assert_grant_hygiene. */
  '2026-10-10-world-tick-presence-horizon.sql',
  /* The PRESENCE SIGNAL (Game Designer precondition B3). Creates one trigger
     function, hr_return_anchor_presence (SECURITY DEFINER, granted to no role),
     with the revoke lines the grant lints read. Not a hygiene-chain link: it
     grants nothing and does not touch hr_assert_grant_hygiene. */
  '2026-10-14-world-tick-presence-signal.sql',
  /* SLICE 7 - the hr_apply restatement. Listed here so sources holds it for the
     derivation walk (it is HR_APPLY_CHAIN's last link) and so the grant lints
     see its create-or-replace and its revoke-then-grant. */
  '2026-09-14-hr-apply-restatement.sql',
  /* SLICE 7 - the hr_state_of restatement (chain depth 24 -> 0). Listed here so
     `sources` holds it for the derivation walk (it is HR_STATE_OF_CHAIN's last
     link, and until it was listed the last-toucher check could not even SEE it:
     tests/live-settlement.mjs SETTLE-SQL has been red on main since b2eb9943
     for exactly that) and so the grant lints see its create-or-replace and its
     revoke-then-grant. */
  '2026-09-14-hr-state-of-restatement.sql',
  /* W0 (2026-10-16). login-reward creates five privileged helpers (none client-
     reachable) and patches hr_apply at one anchor; goal-board-retire creates
     the client read hr_tally_state and drops the board's two RPCs. Both are
     here so the grant lints read their revoke-then-grant. */
  '2026-10-16-login-reward.sql',
  '2026-10-16-goal-board-retire.sql',
  /* restates hr_claim_daily__ungated (daily_harvest pays); revoke restated. */
  '2026-10-16-daily-harvest-credit.sql',
  '2026-10-16-daily-harvest-eligibility.sql',
  /* THE ACCOUNT WALLET (2026-10-19). Restates hr_state_of WHOLE (gems +
     hearth_tokens projected from public.account_wallet) — HR_STATE_OF_CHAIN's
     new last link — and creates the hr_wallet_* choke point. Listed so the
     derivation walk can extract its body and the grant lints see it. */
  '2026-10-19-account-wallet.sql',
  /* HUNT SESSIONS (ruling HR-2026-10-14), lane C2. The settle file creates the
     engine reads, the one applier hr_hunt_apply, the fence trigger and the tick
     roster, and is link 18 of HR_GRANT_HYGIENE_CHAIN (lane S1's world-state
     file is link 19). The arm and delete-away files grant nothing
     new; they are listed so a later edit that does is linted. The closed-mode
     ungated-RPC splice re-grants the six RPCs it restates, so it is linted too.
     ⚠ NOT LISTED: C1's 2026-10-21-hunt-sessions.sql (APPLIED 2026-10-14). It
     revokes in a format() loop these regex lints cannot read (31 false FAILs)
     and its self-check uses a named dollar tag; its ACL is asserted executed by
     its own §8 and by tests/hunt-sessions-db.mjs instead.
     The C2 FORWARD CATALOGUE (generated; tables + rows + a self-check, no
     function) is listed so its revoke-all and RLS lines are linted too. */
  '2026-10-22-hunt-sessions-catalogue.generated.sql',
  '2026-10-22-hunt-sessions-settle.sql',
  '2026-10-22-hunt-sessions-arm.sql',
  '2026-10-22-hunt-sessions-delete-away.sql',
  '2026-10-22-closed-mode-ungated-rpcs.sql',
  /* THE HUNT INSTANCE SETTLE (lane S1, 2026-10-17). The forward catalogue, the
     premium column and login reward, the per-hero settings, the supply ledger,
     the analyzer, the world-state settle (link 19 of HR_GRANT_HYGIENE_CHAIN, the
     CURRENT last toucher of hr_assert_grant_hygiene) and the party verbs: listed
     so the grant lints read every revoke-then-grant they make. */
  '2026-10-23-hunt-sessions-catalogue.generated.sql',
  '2026-10-25-hunt-sessions-catalogue.generated.sql',
  '2026-10-25-action-conditions.sql',
  '2026-10-23-character-premium.sql',
  '2026-10-23-premium-login-reward.sql',
  '2026-10-23-hunt-settings-options.sql',
  '2026-10-23-hunt-supply-ledger.sql',
  '2026-10-23-hunt-analyzer-v2.sql',
  '2026-10-23-hunt-world-state.sql',
  '2026-10-23-hunt-party.sql',
  /* LANE S2 (2026-10-18): the S2 settle hooks restate hr_apply whole (HR_APPLY_CHAIN's last link). */
  '2026-10-25-settle-hooks.sql',
  /* THE CHARACTER WINDOW (lane character-window, 2026-10-25): the outfit write,
     the sheet's engine pair and link 20 of HR_GRANT_HYGIENE_CHAIN. */
  '2026-10-25-outfits-catalogue.generated.sql',
  '2026-10-25-character-sheet.sql',
  /* SERVER-PERF (lane/c-server-perf, 2026-10-24): restates hr_rate_gate whole (the
     accrue budget per hero) — HR_RATE_GATE_CHAIN's new last link — plus both hunt
     rosters and the cron detector, each revoked from PUBLIC first. */
  '2027-01-01-server-perf.sql',
  /* THE ACCOUNT MARKET (lane c-market-account, 2026-10-24): the market verbs re-keyed on the
     account (engine-only), hr_bank_move restated, and link 21 of HR_GRANT_HYGIENE_CHAIN. */
  '2027-01-12-market-account.sql',
  /* THE SETTLE READS (lane/c-settle-cost-2, 2026-10-30): hr_accrue_read (engine-only) and link 22 of
     HR_GRANT_HYGIENE_CHAIN, so the grant lints read its revoke-then-grant. */
  '2027-02-10-settle-reads.sql',
  /* THE GAME MASTER TOOLS (lane/c-gm-tools, 2026-11-05): ten client RPCs, two engine functions and link 23 of
     HR_GRANT_HYGIENE_CHAIN, so the grant lints read every revoke-then-grant. */
  '2027-03-13-gm-tools.sql',
  /* THE DEAD CLIENT WRITES (lane/c-server-cost, 2026-11-19): three tables' client grants revoked, so the grant lints read
     its revokes (the detector's arm 3 that makes a regrant fatal is 1004-tick-pack-heroes.sql's link 24). */
  '1003-dead-client-writes.sql',
  /* THE HUNT BODIES BY HEROES (lane/c-server-cost, 2026-11-19): the packer restated, hr_hunt_lease_free (engine-only, its
     revoke-then-grant linted here) and link 24 of HR_GRANT_HYGIENE_CHAIN. */
  '1004-tick-pack-heroes.sql',
  /* LINKS OF HR_APPLY_CHAIN / HR_STATE_OF_CHAIN that were never listed (2026-10-24, lane b-ci-speed):
     the derivation walk reads `sources`, so an unlisted link read as '' and failed "cannot extract the
     body" (4 of the 16 static reds since 2026-10-27), and the c_delta_keys lint read nothing (1 more). */
  '2026-10-27-core-bodies.sql',
  '2026-11-27-account-depot.sql',
  '2026-12-15-account-gold.sql',
  /* THE DEAD SURFACES CUT (lane c-dead-surfaces, 2026-10-24): HR_STATE_OF_CHAIN's link before the approved cuts; its revokes
     (the crew doors dropped, the 23 clan doors closed) are linted here. */
  '2027-01-18-dead-surfaces-cut.sql',
  /* THE APPROVED CUTS (lane/c-approved-cuts, 2026-11-20; build plan L10): the newest link of HR_STATE_OF_CHAIN and link 25 of
     HR_GRANT_HYGIENE_CHAIN; its revokes (hr_state_of, hr_server_now, the detector) are linted here. */
  '1032-approved-cuts.sql',
  /* THE RESTED BANK CUT (lane/c-formula-steps, 2026-11-21; Tyler S-9 c): HR_APPLY_CHAIN's newest link (the chain end read
     back, minus the bank) and hr_accrue_read restated; its drops are linted here. */
  '1040-rested-bank-cut.sql',
  /* THE NARROW TOWN READ (lane/c-settle-cost FB-4, 2026-11-21): the engine grant
     (hr_tick_town_state, hr_engine only; the detector entry is 1032's link 25) and its revokes are linted here. */
  '1048-narrow-town-read.sql',
  /* THE WATCHED STAMP (lane/watched-stamp, 2026-11-22): the engine grant (hr_hunt_watch_note, hr_engine only; the detector entry is
     1032's link 25), the section's and the gap's revokes and the table's are linted here. */
  '1060-watched-stamp.sql',
  /* A WORK WINDOW ACROSS MIDNIGHT (lane/work-blocks-midnight, 2026-11-27): HR_APPLY_CHAIN's newest link (the chain end read back,
     one call changed), hr_work_state restated (a SECURITY DEFINER, its ACL kept) and the helper's and the fold's revokes. */
  '1075-work-blocks-midnight.sql',
  /* ONE TOWN WORK (lane/bench-cut-server, 2026-11-28): HR_APPLY_CHAIN's newest link (the chain end read back, the bench tax and the
     bench's Storage take out), the hearth's owner-only bridge hr_hearth_fuel_of, the farm verbs restated (ACLs kept) and the bench
     tax's, the bench inputs' and the recipe verbs' drops. */
  '1079-one-town-work-cut.sql',
  /* THE GM WALL ON SHARED NUMBERS (lane/sec-fix-e, 2026-12-04; Security review part E): link 26 of HR_GRANT_HYGIENE_CHAIN, the fold,
     the weekly actives and the GM door restated owner-only, and the count view's revokes are linted here. */
  '1129-gm-wall-shared.sql',
  /* SINGLE PIECES ON THE MARKET (lane/market-pieces, 2026-12-15; S-118): link 27 of HR_GRANT_HYGIENE_CHAIN, the two piece tables and
     their five functions (three engine doors, the band, the restated cancel/expire/mine/place/prune bodies) are linted here. */
  '1271-market-pieces.sql',
  /* A HUNT'S ENGINE FAULT IS COUNTED (lane/hunt-recovery, 2026-12-17; engine audit finding 1): link 28 of HR_GRANT_HYGIENE_CHAIN, the
     fault table and its engine report (hr_engine only): their revokes are linted here. */
  '1275-hunt-engine-fault.sql',
  /* THE TICK'S ALARMS SEE HUNTS (lane/hunt-recovery, 2026-12-17; engine audit findings 3 and 4): the tick summary, harvest and watch
     restated owner-only: their revokes are linted here. */
  '1276-tick-alarms-see-hunts.sql',
  /* WANTED ORDERS (lane/market-wanted-server, 2026-12-20; Market release 1): link 29 of HR_GRANT_HYGIENE_CHAIN, the order table and its
     ten functions (five engine doors, four owner-only fill helpers, the trigger function) and the restated bodies: their revokes. */
  '1457-market-wanted.sql',
  /* THE RARES BY TRAIT (claude/project-thread-48w968, 2026-12-22): link 30 of HR_GRANT_HYGIENE_CHAIN, the browse's new signature and its revokes. */
  '1550-market-trait-filter.sql',
  /* TESTING A TALENT BUILD (claude/project-thread-8uknw7, 2026-12-22): the engine's one read: its revokes. */
  '1565-talent-test.sql',
  /* A WATCHED HUNT'S LOOK-AHEAD (claude/project-thread-m4q94d, 2026-12-22): link 31 of HR_GRANT_HYGIENE_CHAIN, the server-only row and the
     engine's two doors: their revokes. */
  '1618-hunt-look-ahead.sql',
  /* WHY A HERO DIED (claude/why-did-we-die-179810266415807, 2026-12-24): one client read, its revokes. */
  '2200-death-why.sql',
  /* WHAT A CLAUDE API CALL MAY COST (claude/project-thread-m03fem, 2026-12-24): link 32 of HR_GRANT_HYGIENE_CHAIN, four server-only tables and
     the engine's two doors: their revokes. */
  '2180-claude-spend.sql',
  /* THE REPLAY OF A DEATH (claude/project-thread-eh27b3, 2026-12-24): link 33 of HR_GRANT_HYGIENE_CHAIN, the server-only clips, the engine's door and
     the client's read: their revokes. */
  '2700-death-replay.sql',
  /* THE ARENA (claude/project-thread-nigdgf, 2026-12-26): link 34 of HR_GRANT_HYGIENE_CHAIN, two server-only tables, the engine's two doors and the
     client's read: their revokes. */
  '3200-arena.sql',
  /* THE ARENA'S LADDER (the same thread): two server-only tables, 3200's engine doors restated and the client's read: their revokes. */
  '3201-arena-ladder.sql',
  /* BOSS TRIALS (claude/project-thread-f658gq, 2026-12-26): a link of HR_GRANT_HYGIENE_CHAIN, four server-only tables, the engine's three doors and the
     client's read: their revokes. */
  '3231-boss-trials.sql',
];

// ── THE hr_apply DERIVATION CHAIN ────────────────────────────────────────
// Every file here restates the WHOLE of hr_apply, and each one was derived from
// its predecessor by extracting the text programmatically and patching it at
// named anchors. The chain is [older, …, CURRENT LAST TOUCHER]; PART 1f-ii
// re-derives each link and requires the result to be byte-identical.
//
// A new file that replaces hr_apply is appended here AND to
// tests/schema-apply-order.json, in the same commit. If it is not, PART 1f-ii's
// last-toucher check fails by name — which is the whole point: this repo has
// already had three migrations each defining one policy, with filename order
// silently installing the wrong one and every self-check still passing.
const HR_APPLY_CHAIN = [
  '2026-08-11-apply-engine.sql',
  '2026-08-15-intent-key-hygiene.sql',
  '2026-08-15-tool-carry.sql',
  '2026-08-15-gem-daily-budget.sql',
  '2026-08-17-fight-carry.sql',
  '2026-08-18-equip-release-codes.sql',
  '2026-08-18-skill-row-upsert.sql',
  // ELEMENTS/ENCHANTING v1. Restates the WHOLE of hr_apply to add the enchant
  // delta key + block + the §S5 stamp + the enchant ledger kind + the bad_enchant
  // release code. GENERATED by tools/derive-enchant.mjs from skill-row-upsert.
  '2026-08-18-enchant.sql',
  // LIVE-PROGRESS Slices 2+3. Restates the WHOLE of hr_apply to advance the
  // daily settle streak from now() on any accrual delta. INSERTIONS ONLY (the
  // scratch declares, the streak computation, two SET-clause columns), so its
  // declared-removals list is EMPTY. GENERATED by tools/derive-live-progress.mjs
  // from enchant.
  '2026-08-21-streak-state.sql',
  // worker-settlement slice. Restates the WHOLE of hr_apply to add the `workers`
  // per-worker xp sub-delta + the `workers_accrued_to` watermark key + the
  // `worker` ledger kind. INSERTIONS ONLY except the two terminator lines
  // (c_delta_keys, c_ledger_kinds) — its declared removals below. GENERATED by
  // tools/derive-workers.mjs from streak-state. It is the new last toucher.
  '2026-08-25-workers.sql',
  /* SLICE 7 — THE HONEST RESTATEMENT. Not derived from ONE predecessor by one
     tools/derive-*.mjs, which is what every link above is: it is the chain-end
     body READ BACK with pg_get_functiondef after the repo chain was replayed,
     i.e. workers.sql plus the 44 anchored patches thirteen later files spliced
     into it. That is why it is the last link and why its declared removals are
     the lines those 44 patches REPLACED. */
  '2026-09-14-hr-apply-restatement.sql',
  /* LANE C2 — THE DEMOLITION (ruling HR-2026-10-14). The chain-end body read
     back with pg_get_functiondef, minus the away receipt, the Retreat counter
     and the death row's auto_eat_enabled. Its declared removals are FROZEN in
     tests/chain-removals/2026-10-22-hunt-sessions-delete-away.mjs, classified
     there line class by line class. */
  '2026-10-22-hunt-sessions-delete-away.sql',
  /* LANE S2 — THE SETTLE HOOKS (the S2 architecture check: no body patched at
     apply time). The chain-end body read back with pg_get_functiondef by
     tools/build-settle-hooks.mjs, plus ONE inserted block: a vendor_sell(_many)
     debit of a locked item is refused item_locked (hook hr_item_locked).
     INSERTIONS ONLY, so it declares no removals. It is the new last toucher. */
  '2026-10-25-settle-hooks.sql',
  /* THE CORE REBUILD (2026-10-19). The chain-end body read back with pg_get_functiondef, with the core
     model's edits: level_xp (the hunt settle only), the derived max HP, no recovery line, one death row.
     Its declared removals are FROZEN in tests/chain-removals/2026-10-27-core-bodies.mjs. */
  '2026-10-27-core-bodies.sql',
  /* THE RESTED BANK CUT (lane/c-formula-steps, 2026-11-21; Tyler S-9 c). The chain-end body read back with
     pg_get_functiondef (core-bodies plus the 18 anchored splices since, 1026-job-counts' four included), minus the rested
     bank's two delta keys and two SET lines. Chain depth 0 again. Its declared removals are FROZEN in
     tests/chain-removals/1040-rested-bank-cut.mjs, split there into the splices' replacements and the bank. */
  '1040-rested-bank-cut.sql',
  /* A WORK WINDOW ACROSS MIDNIGHT COUNTS EACH UTC DAY'S OWN BOUGHT BLOCKS (lane/work-blocks-midnight, 2026-11-27). The chain-end
     body read back with pg_get_functiondef (1040 plus 1059's four WORK-DAY edits and 1072's PIECE-VERBS edit) with ONE changed
     call, the work fold's (a 1059 line). Chain depth 0 again. Its declared removals, the lines those two splices replaced, are
     FROZEN in tests/chain-removals/1075-work-blocks-midnight.mjs. */
  '1075-work-blocks-midnight.sql',
  /* ONE TOWN WORK (lane/bench-cut-server, 2026-11-28; 09-crafting.md 4.17). The chain-end body read back with pg_get_functiondef
     (1075's image) with the bench tax and the bench's Storage take out: the take serves the Great Hearth's fuel run. Chain depth 0
     again. Its declared removals are FROZEN in tests/chain-removals/1079-one-town-work-cut.mjs. */
  '1079-one-town-work-cut.sql',
];

// ── THE hr_state_of DERIVATION CHAIN ─────────────────────────────────────
// The FIFTH object, added with ELEMENTS v1 — and the one whose ABSENCE was the
// hole. hr_state_of is restated by four historic files (auto-eat, tool-carry,
// fight-carry) plus this one, each adding ONE projection to the envelope, and
// until now nothing diffed link against link. tests/live-settlement.mjs banned
// ANY post-fight-carry hr_state_of replacement outright FOR THAT REASON — "there
// is no derivation chain for hr_state_of, so a later toucher would silently
// delete the `fight` projection". This chain is that missing derivation, so the
// ban becomes membership (mirroring the hr_apply arm): a later toucher is
// allowed iff it is here and PART 1f-ii proves its body is the predecessor's
// plus insertions. enchant adds `enchant` next to `equipment` — ZERO removals.
//
// A new file that replaces hr_state_of is appended here AND to
// tests/schema-apply-order.json, in the same commit.
const HR_STATE_OF_CHAIN = [
  '2026-08-11-apply-engine.sql',
  '2026-08-15-auto-eat.sql',
  '2026-08-15-tool-carry.sql',
  '2026-08-17-fight-carry.sql',
  '2026-08-18-enchant.sql',
  // LIVE-PROGRESS Slices 2+3. Restates the WHOLE of hr_state_of to project the
  // streak (next to `fight`) and EXCLUDE the ev:kill_monster:% / ev:loot:%
  // populations from the generic read. The `fight` terminator gains the streak
  // fields, so that ONE line changes (its declared removal below); everything
  // else is insertion. GENERATED by tools/derive-live-progress.mjs from enchant.
  '2026-08-21-streak-state.sql',
  // inventory-flip Step B1. Restates the WHOLE of hr_state_of to add ONE additive
  // top-level `inventory_complete` boolean after `total_level`. The `total_level`
  // terminator gains a comma — that ONE line changes (its declared removal below);
  // everything else is insertion. GENERATED by tools/derive-inventory-complete.mjs
  // from streak-state. It is the new last toucher of hr_state_of.
  '2026-08-24-inventory-complete.sql',
  // worker-settlement slice. Restates the WHOLE of hr_state_of to project the
  // crew watermark + the crew array, and to AND a THIRD ARM into
  // inventory_complete (crew non-empty + open window => incomplete). INSERTIONS
  // ONLY except the inventory_complete `case` line, which gains an outer paren —
  // its one declared removal below. GENERATED by tools/derive-workers.mjs from
  // inventory-complete. It is the new last toucher of hr_state_of.
  '2026-08-25-workers.sql',
  // Bounty-Marks server-of-record. Restates the WHOLE of hr_state_of to project the
  // `marks` scalar (beside gold/gems). INSERTION ONLY — no declared removal.
  // GENERATED by tools/derive-marks.mjs from workers. New last toucher of hr_state_of.
  '2026-08-26-marks-record.sql',
  // SLICE 7, THE HONEST RESTATEMENT. hr_state_of's chain depth was 24 anchored
  // patches across 23 files since marks-record; this file is pg_get_functiondef
  // taken AT CHAIN END (the whole repo chain replayed, the installed text read
  // back) with comment-only cleanup, so it restates the WHOLE body and takes the
  // depth to 0. It is the new last toucher of hr_state_of. Its three declared
  // removals are below and every one is an object terminator that GAINED a key —
  // in particular the `fight` projection, the streak fields, the crew array and
  // the FULL waterings array all survive verbatim, which is the property this
  // chain exists to prove.
  '2026-09-14-hr-state-of-restatement.sql',
  // THE ACCOUNT WALLET. The restatement's body VERBATIM plus the wallet read:
  // gems and hearth_tokens are projected from public.account_wallet (one balance
  // per account, identical on every slot). Its declared replacements below are
  // the banner line and the two scalar lines that now read the wallet.
  '2026-10-19-account-wallet.sql',
  // LANE C2 — THE DEMOLITION. The wallet body minus the auto-eat, Retreat,
  // stance/stop, receipt, hunt-analyzer and vigour keys; its removals are FROZEN
  // in tests/chain-removals/2026-10-22-hunt-sessions-delete-away.mjs.
  '2026-10-22-hunt-sessions-delete-away.sql',
  // THE CORE REBUILD (2026-10-19): Level, vitals and the derived max HP; no recovery line or combat
  // style; removals FROZEN in tests/chain-removals/2026-10-27-core-bodies.mjs.
  '2026-10-27-core-bodies.sql',
  // THE ACCOUNT DEPOT (2026-10-22): core-bodies' body with `bank` read from the account's depot;
  // removals FROZEN in tests/chain-removals/2026-11-27-account-depot.mjs.
  '2026-11-27-account-depot.sql',
  // ACCOUNT GOLD (2026-10-23): the chain-end body (account-depot's + the later anchored splices, last
  // shared-farm's) with `gold` read from the account purse and `gold_v` beside it; removals FROZEN in
  // tests/chain-removals/2026-12-15-account-gold.mjs.
  '2026-12-15-account-gold.sql',
  // THE DEAD SURFACES CUT (2026-10-24): account-gold's body (= live, md5 05067547) minus the crew watermark, the
  // crew array, the per-plot `farm` array and inventory_complete's crew arm; removals FROZEN in
  // tests/chain-removals/2027-01-18-dead-surfaces-cut.mjs.
  '2027-01-18-dead-surfaces-cut.sql',
  // THE APPROVED CUTS (2026-11-20, build plan L10): dead-surfaces' body (= live, md5 e0a71bfe) minus dungeon_cooldowns,
  // state.dungeon_scrip, state.hearth_tokens and gem_unlocks; removals FROZEN in tests/chain-removals/1032-approved-cuts.mjs.
  '1032-approved-cuts.sql',
];

// ── THE hr_rate_gate DERIVATION CHAIN ────────────────────────────────────
// Same rule, same mechanism, a second object — added 2026-08-16 after a real
// near-miss, which is the only honest reason to generalise a guard.
//
// 2026-08-16-claim-reward.sql was branched from the pre-`shop` gate in
// 2026-08-15-activity-intent.sql. 2026-08-15-gold-intents.sql then landed the
// `shop` arm and was APPLIED TO PRODUCTION. Merged as written, claim-reward
// would have restated the gate WITHOUT `shop` — and because an unknown bucket
// fails closed, every shop_buy and vendor_sell would have answered 429 having
// read and written nothing, with claim-reward's own self-check reporting
// success, because it asserted only its own arm. That is the clan_members
// "join as self" defect exactly, and the ordering rule in
// schema-apply-order.json would only have caught the REVERSE order.
//
// So the gate is now derived link by link like hr_apply is, and PART 1f-ii
// grades both. A new file that replaces hr_rate_gate is appended here AND to
// tests/schema-apply-order.json, in the same commit, and its body is extracted
// from its predecessor's rather than retyped.
// ── THE hr_perks_of DERIVATION CHAIN ─────────────────────────────────────
// The third object, added 2026-08-16 with the artisan progress model, for the
// same reason and by the same mechanism. 2026-08-15-perk-channel.sql
// introduces hr_perks_of; 2026-08-16-artisan-progress-model.sql restates the
// WHOLE body in order to add ONE key (`unlockedRecipes`, the artisan gate).
//
// Its body is extracted from perk-channel's by tools/derive-perks-of.mjs and
// patched at four named anchors — INSERTIONS ONLY, which is why the artisan
// link's declared-removals list below is EMPTY. An empty declared-removals list
// is the strongest form this check can take: nothing of the base body may go.
//
// 2026-08-20-renown.sql is the THIRD link: it wires the `renownAllXp` channel
// from the server-derived score. A first draft of that file derived its
// restatement from perk-channel (the SECOND-to-last body) and thereby SILENTLY
// DROPPED the artisan model's `unlockedRecipes` projection — breaking every
// crafting-recipe unlock server-side, exactly the class this chain exists to
// catch. The corrected body is artisan-progress-model's VERBATIM plus the renown
// wiring, so it removes only TWO lines (the renownAllXp value and the
// sources.renown census entry both genuinely change) — both declared below. Had
// this link existed when renown was first written, the dropped `unlockedRecipes`
// lines would have been UNDECLARED removals and failed the build.
//
// A new file that replaces hr_perks_of is appended here AND to
// tests/schema-apply-order.json, in the same commit.
const HR_PERKS_OF_CHAIN = [
  '2026-08-15-perk-channel.sql',
  '2026-08-16-artisan-progress-model.sql',
  '2026-08-20-renown.sql',
  // FOURTH link: the equipped-companion channel. A faithful SUPERSET of renown's
  // body — the whole artisan gate + the renown channel carried verbatim — that
  // INSERTS the companion read + the `companion` returned field and changes ONLY
  // the sources.companions census line (blocked → derived), its sole declared
  // removal below.
  '2026-08-20-companion-model.sql',
  // FIFTH link: Tempering (2027-02-27-tempering.sql). A superset of the companion body: the rungs' read, the `temper`
  // field and its census line, inserted. Insertions only, so nothing is declared removed.
  '2027-02-27-tempering.sql',
];

// ── THE hr_assert_grant_hygiene DERIVATION CHAIN ─────────────────────────
// The FOURTH object, added 2026-08-16, and the one with the worst failure mode
// of the four. 2026-08-11-grant-hygiene.sql had been the SOLE definer of the
// detector since it was written; 2026-08-16-engine-allowlist-claim-perks.sql
// takes over, in order to record two reviewed engine grants
// (hr_claim_lookup, hr_perks_of) that the nightly pg_cron run raises on.
//
// Why this body more than the other three: hr_apply going wrong is a broken
// feature and someone notices within an hour. THE DETECTOR going wrong is
// SILENCE — a restatement that dropped check (5), or check (8), or the
// `prokind in ('f','p')` that makes a PROCEDURE visible, would read as a clean
// night for as long as nobody looked. So its body is EXTRACTED from
// grant-hygiene's by tools/derive-grant-hygiene.mjs and patched at ONE anchor
// (the head of c_engine_allow) — INSERTIONS ONLY, which is why this chain's
// declared-removals list below is EMPTY.
//
// A new file that replaces hr_assert_grant_hygiene is appended here AND to
// tests/schema-apply-order.json, in the same commit.
// b354 adds a THIRD link and the first WRITER the engine allowlist has taken
// since hr_apply: 2026-08-16-unlock-buy.sql records hr_unlock_buy. Its body is
// engine-allowlist-claim-perks' — extracted by tools/derive-grant-hygiene.mjs
// (LINKS[1]) and patched at the same single anchor, insertions only — so the
// declared-removals list for this chain stays EMPTY.
const HR_GRANT_HYGIENE_CHAIN = [
  '2026-08-11-grant-hygiene.sql',
  '2026-08-16-engine-allowlist-claim-perks.sql',
  '2026-08-16-unlock-buy.sql',
  // b354 / Security C3. The first link in this chain that REPLACES lines — see
  // DECLARED_REMOVALS below, which is this chain's first non-empty list.
  '2026-08-16-client-write-grant-sweep.sql',
  // b350 / Security batch 5 — THE DETECTOR TAKEOVER, and the SECOND replacing
  // link. It swaps check (4)'s whole information_schema query for a
  // has_table_privilege query over pg_class (full PG17 vocabulary + every
  // relkind), so MAINTAIN and matviews become permanently visible. Its removed
  // lines are the second non-empty entry in DECLARED_REMOVALS below.
  '2026-08-16-client-write-grant-sweep-5.sql',
  // market v2 — link 5, rebased onto batch 5's now-live body: an INSERTION
  // (three engine grants at the head of c_engine_allow) AND one REMOVAL (the
  // stale market_expire(integer) entry, Security M7), so its declared-removals
  // list below is NON-empty.
  '2026-08-17-market-v2.sql',
  // link 6 — the live-progress read projections. An INSERTION (three engine
  // grants at the head of c_engine_allow: hr_bestiary_of / hr_collection_of /
  // hr_renown_of, each granted to hr_engine by its own migration but never
  // recorded, so the nightly detector raises on all three). Insertions only, so
  // its declared-removals list below stays EMPTY. It is the new last toucher.
  '2026-08-20-live-progress-engine-allow.sql',
  // link 7 — the attended kill ledger. An INSERTION (one engine grant at the head
  // of c_engine_allow: hr_attended_kills, `stable sql`, one character, granted by
  // 2026-09-10-attended-loot-credit.sql). The settle is the ONE writer of loot and
  // gold and it priced attended windows as unattended — measured 9 kills against
  // 15 the server had already accepted and clamped. Insertions only, so its
  // declared-removals list below stays EMPTY. It is the new last toucher.
  '2026-09-10-attended-loot-credit.sql',
  // link 8 — the dungeon settle writer. ⚠ REBASED for b504: increment 2 cut this
  // as link 7 on base 2026-08-20-live-progress-engine-allow.sql; b504 landed the
  // attended kill ledger as link 7, so this now chains onto it (its base in
  // tools/derive-grant-hygiene.mjs LINKS[7] is 2026-09-10-attended-loot-credit.sql)
  // — an earlier base would silently revert link 7's hr_attended_kills grant. An
  // INSERTION (one engine grant at the head of c_engine_allow: hr_dungeon_settle,
  // granted to hr_engine by 2026-09-10-dungeon-settle.sql, which the nightly
  // detector's check (7) would otherwise raise engine_execute_outside_allowlist
  // on). Insertions only, so its declared-removals list below stays EMPTY. It is
  // the new last toucher.
  '2026-09-10-dungeon-settle.sql',
  // link 9 — the Quartermaster spend writer. Chains onto link 8's NOW-LIVE body
  // (dungeon-settle; its base in tools/derive-grant-hygiene.mjs LINKS[8] is
  // 2026-09-10-dungeon-settle.sql), so it cannot silently revert link 7's
  // hr_attended_kills or link 8's hr_dungeon_settle grant. An INSERTION (one
  // engine grant at the head of c_engine_allow: hr_quartermaster_buy, engine-only
  // like hr_dungeon_settle, granted to hr_engine by 2026-09-11-quartermaster-buy.sql,
  // which the nightly detector's check (7) would otherwise raise
  // engine_execute_outside_allowlist on). Insertions only, so its declared-removals
  // list below stays EMPTY. It is the new last toucher.
  '2026-09-11-quartermaster-buy.sql',
  // link 10 — the world tick's settle fence (set/b551, APPLIED 2026-09-22 21:26
  // UTC). An INSERTION (one engine grant at the head of c_engine_allow:
  // hr_tick_settle, granted to hr_engine by 2026-09-21-world-tick-settle-fence
  // .sql). Insertions only, so its declared-removals list below stays EMPTY.
  '2026-09-21-engine-allowlist-tick-settle.sql',
  // link 11 — the Bestiary trophy pair (docs/design/BESTIARY_LADDER.md §4).
  // ⚠ REBASED 2026-09-22 on the merge of set/b551: cut as link 10 on base
  // 2026-09-11-quartermaster-buy.sql, it now chains onto link 10's NOW-LIVE body
  // (its base in tools/derive-grant-hygiene.mjs LINKS[10] is
  // 2026-09-21-engine-allowlist-tick-settle.sql), so it cannot silently revert
  // link 10's hr_tick_settle grant or links 7-9. An INSERTION (TWO engine grants at
  // the head of c_engine_allow: hr_trophy_of, a STABLE per-character read that is
  // now the ONLY door to the trophy population — 2026-09-22-state-of-trophy-prefix
  // .sql took it out of hr_state_of's 1000-row envelope — and hr_trophy_claim, a
  // writer whose whole caller-supplied surface is a slot, a catalogued monster id,
  // a bounded stage and an idem uuid, with NO kill-count parameter and NOTHING
  // minted). Both are granted to hr_engine by that file, which the nightly
  // detector's check (7) would otherwise raise engine_execute_outside_allowlist on
  // — and did, in the in-page suite, before this link was written. Insertions
  // only, so its declared-removals list below stays EMPTY. It is the new last
  // toucher.
  '2026-09-22-trophy-claim.sql',
  // link 13 — the M3 shadow-state chain, and THE FIRST REPLACING LINK of this
  // chain. 2026-09-23-world-tick-shadow-state-chain.sql gives hr_tick_settle a
  // tenth parameter (`p_shadow_state jsonb default null`) so a SHADOW window is
  // seeded from where the last one left the character instead of from the frozen
  // player_state row, and DROPS the nine-argument overload. c_engine_allow is
  // keyed on `regprocedure`, so the changed signature is a DIFFERENT STRING: the
  // old line is REMOVED (declared below — this chain's first non-empty list) and
  // the ten-argument one inserted in its place. Leaving the old line would record
  // a door that no longer exists while the real one raises
  // `engine_execute_outside_allowlist` on the nightly cron every night.
  //
  // ⚠ ITS BASE IN tools/derive-grant-hygiene.mjs IS LINKS[11]'s TARGET,
  //   2026-09-22-engine-allowlist-hunt-reads.sql, WHICH THIS FILE DOES NOT NAME
  //   AT ALL — not in this chain and not in ALSO_LINTED. Pre-existing and not
  //   introduced here: link 12 applied to production on 2026-09-23 06:25 UTC and
  //   was never registered with these lints. The declaration below is correct
  //   either way, because hunt-reads is insertions-only and the only line this
  //   file removes from EITHER predecessor's body is the nine-argument signature
  //   — but the walk grades a two-link jump and link 12's own body is ungraded.
  //   Reported to the Coordinator rather than fixed here: it is a one-line
  //   change in somebody else's lane, and making it silently in this one would
  //   hide how long the hunt link has gone unlinted.
  '2026-09-23-world-tick-shadow-state-chain.sql',
  // link 14 (M8 S2 parties) — the party fence and invariant 7's predicate. An
  // INSERTION (two engine grants at the head of c_engine_allow:
  // hr_party_tick_settle, granted by 2026-09-23-m8-parties-s2-2-roster-settle
  // .sql, and hr_partied, granted by ...-s2-1-hunt-tables.sql), so its
  // declared-removals list below stays EMPTY. Its base is link 13's TARGET —
  // the body production has run since 20:06 UTC — so it cannot revert the
  // ten-argument hr_tick_settle signature that link recorded; the file's own
  // §1 reads the INSTALLED detector for that signature and refuses the apply
  // if it is not there. It is the new last toucher.
  '2026-09-23-m8-parties-s2-3-engine-allowlist.sql',  // link 15 (T-5 residual, 2026-09-28) — check (9) hr_ops_reachable: no
  // client/engine role holds USAGE/CREATE on the pg_net sink hr_ops or EXECUTE
  // on anything in it. FOUR insertions (declaration, check, report key, strict
  // term), so its declared-removals list below stays EMPTY. Its base is link
  // 14's TARGET.
  '2026-09-28-grant-hygiene-hr-ops.sql',
  // link 16 (Security ruling 1, 2026-10-05) — the shadow parity probe's two
  // engine grants (hr_tick_probe_fetch, hr_tick_probe_commit), INSERTED at the
  // head of c_engine_allow, so its declared-removals list below stays EMPTY.
  // Its base is link 15's TARGET.
  '2026-10-06-world-tick-parity-probe.sql',
  // link 17 (Game Designer ruling on B1, 2026-10-08) — the presence horizon's
  // one engine grant (hr_accrue_cap_ms), INSERTED at the head of
  // c_engine_allow, so its declared-removals list below stays EMPTY. Its base
  // is link 16's TARGET.
  '2026-10-10-world-tick-presence-horizon.sql',
  // link 18 (hunt sessions, lane C2) — three engine grants (hr_hunt_open_of,
  // hr_hunt_engine_read, hr_hunt_apply), INSERTED at the head of c_engine_allow,
  // so its declared-removals list below stays EMPTY. Its base is link 17's
  // TARGET. It is the new last toucher. (hr_attended_kills' entry is kept: the
  // drop file removes the function after this link applies, and a stale TEXT
  // entry admits nothing that does not exist.)
  '2026-10-22-hunt-sessions-settle.sql',
  // link 19 (lane S1, the hunt instance settle) — two engine grants
  // (hr_hunt_instance_read, hr_hunt_apply_instance), INSERTED at the head of
  // c_engine_allow by tools/derive-grant-hygiene.mjs, so its declared-removals
  // list stays EMPTY. Its base is link 18's TARGET. It is the new last toucher.
  // (hr_hunt_engine_read / hr_hunt_apply keep their stale TEXT entries, as
  // link 18 kept hr_attended_kills': the file drops both functions.)
  '2026-10-23-hunt-world-state.sql',
  // link 20 (lane character-window) — the character sheet's two engine grants
  // (hr_character_sheet_inputs, hr_character_sheet_put), INSERTED at the head of
  // c_engine_allow, so its declared-removals list stays EMPTY. Its base is link
  // 19's TARGET.
  '2026-10-25-character-sheet.sql',
  // link 21 (lane c-market-account) — the account market's six engine entries (three
  // re-keyed writers, three names-free reads), INSERTED at the head of c_engine_allow,
  // so its declared-removals list stays EMPTY (the dropped v2 signatures keep their stale
  // TEXT). Its base is link 20's TARGET.
  '2027-01-12-market-account.sql',
  // link 22 (lane/c-settle-cost-2) — the accrue read's one engine entry (hr_accrue_read), INSERTED at the head of
  // c_engine_allow, so its declared-removals list stays EMPTY. Its base is link 21's TARGET.
  '2027-02-10-settle-reads.sql',
  // link 23 (lane/c-gm-tools) — the Game Master's stop: two engine entries, INSERTED at the head of c_engine_allow, so
  // its declared-removals list stays EMPTY. Its base is link 22's TARGET.
  '2027-03-13-gm-tools.sql',
  // link 24 (lane/c-server-cost) — two INSERTIONS in one staged file: check (4) arm 3, the live client write set (one UNION
  // arm after arm 2's last line), and the deferred lease's engine entry (hr_hunt_lease_free at the head of c_engine_allow),
  // so its declared-removals list stays EMPTY. Its base is link 23's TARGET.
  '1004-tick-pack-heroes.sql',
  // link 25 (lane/c-approved-cuts) — the old dungeons and the scrip leave: ONE block of c_engine_allow (hr_quartermaster_buy and
  // hr_dungeon_settle with their claim comments; the file drops both functions) is REPLACED by a two-line note. Its declared
  // removals are FROZEN in tests/chain-removals/1032-approved-cuts.mjs. Its base is link 24's TARGET. It is the new last toucher.
  // (lane/c-settle-cost FB-4 adds one INSERTION to the same link: hr_tick_town_state at the head of c_engine_allow, for
  // 1048-narrow-town-read.sql; ONE staged file restates the detector, so its removals do not move.)
  '1032-approved-cuts.sql',
  // link 26 (lane/sec-fix-e, Security review part E-4) — check (10), gm_door_dead_names: every name on the Game Master's door list is a
  // live client verb, STRICT. FOUR insertions (declaration, check, report key, strict term), the shape of link 15, so its
  // declared-removals list stays EMPTY. Its base is link 25's TARGET.
  '1129-gm-wall-shared.sql',
  // link 27 (lane/market-pieces, S-118) — single pieces on the Market: three engine entries (list, buy, browse) INSERTED at the head
  // of c_engine_allow, so its declared-removals list stays EMPTY. Its base is link 26's TARGET.
  '1271-market-pieces.sql',
  // link 28 (lane/hunt-recovery, engine audit finding 1) — the hunt engine fault report: one engine entry INSERTED at the head of
  // c_engine_allow, so its declared-removals list stays EMPTY. Its base is link 27's TARGET.
  '1275-hunt-engine-fault.sql',
  // link 29 (lane/market-wanted-server, Market release 1) — Wanted orders: five engine entries (three writes, two reads) INSERTED at the
  // head of c_engine_allow, so its declared-removals list stays EMPTY. Its base is link 28's TARGET.
  '1457-market-wanted.sql',
  // link 30 (claude/project-thread-48w968, 2026-12-22) — hr_market_pieces by Trait: its entry REPLACED by the new signature (one declared removal
  // below), and the engine read of 1565-talent-test.sql INSERTED. Its base is link 29's TARGET.
  '1550-market-trait-filter.sql',
  // link 31 (claude/project-thread-m4q94d, 2026-12-22) — a watched hunt's look-ahead: two engine entries INSERTED at the head of c_engine_allow, so its
  // declared-removals list stays EMPTY. Its base is link 30's TARGET. It is the new last toucher.
  '1618-hunt-look-ahead.sql',
  // link 32 (claude/project-thread-m03fem, 2026-12-24) — the Claude API's spending doors and the bug summary's two: four engine entries INSERTED at the
  // head of c_engine_allow, so its declared-removals list stays EMPTY. Its base is link 31's TARGET..
  '2180-claude-spend.sql',
  // link 33 (claude/project-thread-eh27b3, 2026-12-24) — the replay of a death: one engine entry INSERTED at the head of c_engine_allow, so its
  // declared-removals list stays EMPTY. Its base is link 32's TARGET.
  '2700-death-replay.sql',
  // link 34 (claude/project-thread-nigdgf, 2026-12-26) — the arena: two engine entries INSERTED at the head of c_engine_allow, so its declared-removals
  // list stays EMPTY. Its base is link 33's TARGET. It is the new last toucher.
  '3200-arena.sql',
  // Boss Trials (claude/project-thread-f658gq, 2026-12-26) — three engine entries INSERTED at the head of c_engine_allow, so its declared-removals list
  // stays EMPTY. Its base is the TARGET above. It is the new last toucher.
  '3231-boss-trials.sql',
];

const HR_RATE_GATE_CHAIN = [
  '2026-08-11-accrue-gate.sql',
  '2026-08-15-activity-intent.sql',
  '2026-08-15-gold-intents.sql',
  '2026-08-16-claim-reward.sql',
  /* 2026-10-21-closed-mode.sql restated the gate too (claim-reward's body + the
     admitted line, insertions only) but is not in `sources` (its format() revoke
     loops are unreadable to the grant lints), so this link is graded against
     claim-reward's body; the closed-mode line it carries is asserted EXECUTED by
     the file's own §4 s1h. */
  '2027-01-01-server-perf.sql',
];

// Functions created only to PROVE a check works, inside that check's own
// self-verification block. They are granted a privilege on purpose and must be
// dropped in the same file — which is asserted, so this is not an escape hatch.
const PROBE = /^hr__/;

// ⚠ WITH --emit, STDOUT IS THE SQL BUNDLE AND NOTHING ELSE.
// The documented gate is `node tests/run-sql-tests.mjs --emit | psql "$DATABASE_URL"`, and the
// progress lines below used to go to stdout — so the very command in the header piped
// `── catalogue drift` and thirty `ok …` lines straight into psql ahead of `begin;`. Every one of
// them is a syntax error, and the ones after `begin;` would have aborted the transaction. Found
// 2026-08-11 while re-running the gate. All human-facing output now goes to stderr, which is also
// where it belongs when the tool's product is a stream.
const EMIT = process.argv.includes('--emit');
const say = (msg) => (EMIT ? process.stderr : process.stdout).write(msg + '\n');
let failures = 0;
const fail = (msg) => { failures++; process.stderr.write(`  FAIL  ${msg}\n`); };
const pass = (msg) => say(`  ok    ${msg}`);

// ── --selftest — THE PLANTED DEFECTS (2026-11-10, lane/a-sql-tests-red) ───
// This file sat red on main for two weeks (77 fails) and four lanes called it
// "pre-existing" without reading it, because nothing ran it. It is in
// .github/workflows/smoke.yml now, so it carries its proof: each entry plants ONE
// defect in an in-memory copy of ONE migration and the run must exit 1 naming it.
// `from` occurs exactly once in `file` (tests/mutant-anchors.mjs checks that too).
const SQL_MUTANTS = [
  { name: 'a function is born in a restatement file',
    file: 'supabase/migrations/2026-10-27-core-bodies.sql',
    from: 'CREATE OR REPLACE FUNCTION public.hr_inspect(p_target text, p_slot integer)',
    to: 'CREATE OR REPLACE FUNCTION public.hr_inspect_two(p_target text, p_slot integer)',
    expect: 'hr_inspect_two() is created but never revoked from PUBLIC' },
  { name: 'a restatement changes the arguments',
    file: 'supabase/migrations/2026-10-27-core-bodies.sql',
    from: 'CREATE OR REPLACE FUNCTION public.hr_inspect(p_target text, p_slot integer)',
    to: 'CREATE OR REPLACE FUNCTION public.hr_inspect(p_target text, p_slot integer, p_deep boolean)',
    expect: 'hr_inspect() is created but never revoked from PUBLIC' },
  { name: 'a restatement drops the function first',
    file: 'supabase/migrations/2026-10-27-core-bodies.sql',
    from: 'CREATE OR REPLACE FUNCTION public.hr_inspect(p_target text, p_slot integer)',
    to: 'drop function if exists public.hr_inspect(text, integer);\nCREATE OR REPLACE FUNCTION public.hr_inspect(p_target text, p_slot integer)',
    expect: 'hr_inspect() is created but never revoked from PUBLIC' },
  { name: 'the earlier file never revoked it from PUBLIC',
    file: 'supabase/migrations/2026-10-25-social.sql',
    from: "from public, anon, service_role', f);",
    to: "from anon, service_role', f);",
    expect: 'hr_inspect() is created but never revoked from PUBLIC' },
  { name: 'a second function is granted to service_role',
    file: 'supabase/migrations/2026-12-15-account-gold.sql',
    from: 'revoke all on function public.hr_trait_buy__ungated(text, integer, uuid) from public, anon, authenticated, service_role;',
    to: 'revoke all on function public.hr_trait_buy__ungated(text, integer, uuid) from public, anon, authenticated;\n'
      + 'grant execute on function public.hr_trait_buy__ungated(text, integer, uuid) to service_role;',
    expect: 'hr_trait_buy__ungated() granted to service_role' },
  { name: 'a Game Master verb rate-limits before the Game Master check',
    file: 'supabase/migrations/2027-03-13-gm-tools.sql',
    from: "v_no := public.hr_gm_open(v_uid, 'online', null, null, null, null);",
    to: 'v_no := null;',
    expect: 'hr_gm_online() journals a \'gm:read\' rate refusal' },
  { name: 'a Game Master refusal skips the journal',
    file: 'supabase/migrations/2027-03-13-gm-tools.sql',
    from: "return public.hr_gm_close(v_uid, 'online', null, null, null, null, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;",
    to: "return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;",
    expect: 'hr_gm_online() refuses \'gm:read\' as rate_limited without hr_record_rejection (C2)' },
  { name: 'a new rate limit is refused unrecorded',
    file: 'supabase/migrations/2026-10-27-core-bodies.sql',
    from: "if not public.hr_rate_ok(v_uid, 'inspect', 30, interval '1 minute') then",
    to: "if not public.hr_rate_ok(v_uid, 'inspect_deep', 30, interval '1 minute') then",
    expect: 'hr_inspect() refuses \'inspect_deep\' as rate_limited without hr_record_rejection (C2)' },
  { name: 'a pinned finding is fixed and still pinned',
    file: 'supabase/migrations/2026-10-27-core-bodies.sql',
    from: "if not public.hr_rate_ok(v_uid, 'inspect', 30, interval '1 minute') then",
    to: "if not public.hr_rate_ok(v_uid, 'inspect', 30, interval '1 minute') then\n"
      + "    if public.hr_rate_sample_weight(1) > 0 then perform public.hr_record_rejection(v_uid, p_slot, 'inspect', 'rate_limited'); end if;",
    expect: 'OPEN_SERVER_FINDINGS pins "unrecorded|2026-10-27-core-bodies.sql|hr_inspect|inspect"' },
  { name: 'hr_apply loses a line nobody declared',
    file: 'supabase/migrations/2026-10-27-core-bodies.sql',
    from: "perform public.hr_reject('requirement_not_met', jsonb_build_object('item_id', v_item));",
    to: "perform public.hr_reject('requirement_met', jsonb_build_object('item_id', v_item));",
    expect: '2026-10-27-core-bodies.sql: its hr_apply DROPS 1 line(s)' },
  /* The PART 1g lint reads HR_APPLY_CHAIN's LAST link, so these two plant into it (1079-one-town-work-cut.sql since 2026-11-28;
     planted into 1040, an earlier link, they would grade a body production no longer runs). */
  { name: 'hr_apply accepts a delta key nobody classified',
    file: 'supabase/migrations/1079-one-town-work-cut.sql',
    from: "\n    'level_xp',\n",
    to: "\n    'level_xp', 'free_gold',\n",
    expect: 'hr_apply accepts the delta key "free_gold"' },
  { name: 'a classified delta key leaves hr_apply',
    file: 'supabase/migrations/1079-one-town-work-cut.sql',
    from: "\n    'level_xp',\n",
    to: '\n',
    expect: 'DELTA_KEY_CLASS classifies "level_xp" but hr_apply no longer accepts it' },
];
const MUTANT_NAME = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice('--mutant='.length);
const ACTIVE_MUTANT = MUTANT_NAME ? SQL_MUTANTS.find((m) => m.name === MUTANT_NAME) : null;
if (MUTANT_NAME && !ACTIVE_MUTANT) { console.error(`  harness: no mutant named "${MUTANT_NAME}"`); process.exit(2); }
/* Every migration this file reads goes through here, so a planted defect is seen by every lint. */
const planted = (f, sql) => {
  if (!ACTIVE_MUTANT || ACTIVE_MUTANT.file !== `supabase/migrations/${f}`) return sql;
  const lf = sql.replace(/\r\n/g, '\n');
  if (lf.split(ACTIVE_MUTANT.from).length !== 2) {
    console.error(`  harness: mutant "${ACTIVE_MUTANT.name}" anchors ${lf.split(ACTIVE_MUTANT.from).length - 1} time(s) in ${f}, not once`);
    process.exit(2);
  }
  return lf.replace(ACTIVE_MUTANT.from, () => ACTIVE_MUTANT.to);
};
if (process.argv.includes('--selftest')) {
  const self = fileURLToPath(import.meta.url);
  const run = (args) => spawnSync(process.execPath, [self, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let red = 0;
  const clean = run([]);
  if (clean.status === 0) console.log('  ok    the clean tree passes (the floor every mutant is measured against)');
  else { red++; console.error(`  FAIL  the clean tree exits ${clean.status}: no mutant below proves anything`); }
  for (const m of SQL_MUTANTS) {
    const r = run([`--mutant=${m.name}`]);
    if (r.status === 1 && (r.stderr || '').includes(m.expect)) console.log(`  ok    caught: ${m.name}`);
    else {
      red++;
      console.error(`  FAIL  MISSED: ${m.name} (exit ${r.status}; wanted exit 1 naming "${m.expect}")`);
    }
  }
  console.log(red ? `${red} selftest arm(s) failed.` : `All ${SQL_MUTANTS.length} planted defects caught, each by its own line.`);
  process.exit(red ? 1 : 0);
}

// ── OPEN SERVER FINDINGS — read, judged real, NOT fixed here ─────────────
// A lint that is red on main for a reason everybody knows is ignored, and then it
// is ignored for the next reason too. Each key below is one finding this file
// raised that is RIGHT about the schema: the fix is a migration, which is not a
// tests lane's to write. It prints as KNOWN on every run and does not fail the
// build; anything else of the same shape still fails, and a key whose finding is
// gone fails as stale, so the list can only shrink. Filed in
// .claude/coordination/DISCOVERIES.md (2026-11-10).
const UNRECORDED_SOCIAL = 'a rate-limited chat, whisper or inspect call returns rate_limited and writes no '
  + 'hr_rejections row, so vitals --refusals cannot see spam or scraping (C2). Origin: 2026-10-25-chat-channels.sql, '
  + '2026-10-25-social.sql; restated here. Owner: backend-architect; P3, not player-visible';
const OPEN_SERVER_FINDINGS = new Map([
  ['service_role|2026-12-15-account-gold.sql|clan_contribute__ungated',
    'restates the ACL 2026-08-27-clan-economy-sinks.sql left (revoked from public, anon, authenticated; never from '
    + 'service_role). The clan doors are closed and service_role is the server key, so nothing a player holds reaches '
    + 'it. Owner: security-engineer, for the Early Access review; P4'],
  ['unrecorded|2026-10-27-core-bodies.sql|hr_chat_send|chat:burst', UNRECORDED_SOCIAL],
  ['unrecorded|2026-10-27-core-bodies.sql|hr_chat_send|chat:send', UNRECORDED_SOCIAL],
  ['unrecorded|2026-10-27-core-bodies.sql|hr_whisper_send|whisper:burst', UNRECORDED_SOCIAL],
  ['unrecorded|2026-10-27-core-bodies.sql|hr_whisper_send|whisper:send', UNRECORDED_SOCIAL],
  ['unrecorded|2026-10-27-core-bodies.sql|hr_inspect|inspect', UNRECORDED_SOCIAL],
  ['unrecorded|2026-10-27-core-bodies.sql|hr_town_walkers|town_walk', UNRECORDED_SOCIAL],
  ['unrecorded|2027-03-13-gm-tools.sql|hr_chat_send|chat:burst', UNRECORDED_SOCIAL],
  ['unrecorded|2027-03-13-gm-tools.sql|hr_chat_send|chat:send', UNRECORDED_SOCIAL],
  ['unrecorded|2027-03-13-gm-tools.sql|hr_whisper_send|whisper:burst', UNRECORDED_SOCIAL],
  ['unrecorded|2027-03-13-gm-tools.sql|hr_whisper_send|whisper:send', UNRECORDED_SOCIAL],
]);
const findingsSeen = new Set();
const openFinding = (key, msg) => {
  if (!OPEN_SERVER_FINDINGS.has(key)) return false;
  findingsSeen.add(key);
  say(`  KNOWN ${msg} [open server finding, not fixed]`);
  return true;
};

// ── PART 1a — catalogue drift ────────────────────────────────────────────
say('── catalogue drift');
{
  const r = spawnSync(process.execPath, [join(ROOT, 'tools', 'gen-catalogues.mjs'), '--check'],
    { encoding: 'utf8' });
  if (r.status === 0) pass((r.stdout || '').trim() || 'catalogue in sync');
  else fail(`catalogue drift\n${(r.stdout || '') + (r.stderr || '')}`);
}

// ── PART 1b — grant hygiene ──────────────────────────────────────────────
// Postgres grants EXECUTE to PUBLIC on every new function, and Supabase's
// default ACL additionally grants it to anon, authenticated and service_role.
// A new SECURITY DEFINER function with no revoke is therefore anon-callable
// the moment it is created — which is exactly what the review found on six of
// them. The rule this enforces: revoke before you grant, every time.
say('── grant hygiene (revoke before grant)');
const sources = new Map();
for (const f of [...BUNDLE, ...ALSO_LINTED]) {
  try { sources.set(f, planted(f, await readFile(MIG(f), 'utf8'))); }
  catch { console.error(`  harness: cannot read ${f}`); process.exit(2); }
}

// ⚠ THE GRANT LINTS READ `code`, NOT `sources`. `code` is the same SQL with
//   `--` comments removed. Until 2026-08-11 they read the raw text, which meant
//   a migration could FAIL ITS OWN LINT for a sentence in its reversibility
//   notes: the §6 "to undo, run `grant execute … to authenticated`" line in
//   2026-08-11-authenticated-surface-lockdown.sql was read as an actual grant,
//   and a `create or replace function public.clan_deposit(…)` used to ILLUSTRATE
//   the footgun was read as an actual definition with no revoke. Both were
//   false, both were fatal, and the pressure a false-positive lint creates is
//   to stop writing the comment — i.e. it taxes exactly the documentation this
//   codebase depends on. The stripper is the same one PART 1c-ii already used;
//   it has simply been moved above its first consumer.
const stripComments = (sql) => sql.split('\n').map((line) => {
  let q = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "'") q = !q;
    else if (!q && line[i] === '-' && line[i + 1] === '-') return line.slice(0, i);
  }
  return line;
}).join('\n');
const code = new Map([...sources].map(([f, sql]) => [f, stripComments(sql)]));

// Functions that are allowed to be reachable by a client role, and by WHICH
// roles. Everything else must be revoked from all four.
// (Was a name→role Map; became name→role[] on 2026-08-11 because
// beta_invite_check is legitimately anon-callable — the invite modal checks a
// code BEFORE sign-up — and a single-role map could only express that by
// weakening the anon rule for everybody.)
const CLIENT_CALLABLE = new Map([
  /* THE ARENA (3200-arena.sql, 3201-arena-ladder.sql; claude/project-thread-nigdgf, 2026-12-26): two reads. The caller's own arena party and last ten
     fights with three other saved parties by an opaque id; its own rating and record with the fifty highest. No account named, nothing written. */
  ['hr_arena', ['authenticated']],
  ['hr_arena_ranked', ['authenticated']],
  ['hr_load', ['authenticated']],
  /* WHY A HERO DIED (2200-death-why.sql): a read of the caller's own hunt, on the hunt gate. */
  ['hr_death_facts', ['authenticated']],
  /* ...AND THE HALF MINUTE BEFORE IT (2700-death-replay.sql): the same read, the same gate. */
  ['hr_death_replay', ['authenticated']],
  /* BOSS TRIALS (3231-boss-trials.sql): the week's boss, a board's best heroes by name and look, the caller's own scores and tries. A read. */
  ['hr_boss_trials', ['authenticated']],
  /* THE GAME MASTER (2027-03-13-gm-tools.sql): each refuses everyone without the row only a migration writes. */
  ['hr_gm_online', ['authenticated']],
  ['hr_gm_hero', ['authenticated']],
  ['hr_gm_mute', ['authenticated']],
  ['hr_gm_unmute', ['authenticated']],
  ['hr_gm_ban', ['authenticated']],
  ['hr_gm_unban', ['authenticated']],
  ['hr_gm_say', ['authenticated']],
  ['hr_gm_grant_gold', ['authenticated']],
  ['hr_gm_grant_item', ['authenticated']],
  ['hr_gm_grant_level', ['authenticated']],
  ['hr_create_character', ['authenticated']],
  // Both lose their `authenticated` grant in
  // 2026-08-11-authenticated-surface-lockdown.sql §2 (Group 1) and keep only
  // hr_engine. Left on the list because the four foundation files still grant
  // them at creation time and the lockdown revokes afterwards.
  ['hr_xp_for_level', ['authenticated']],
  ['hr_level_from_xp', ['authenticated']],
  ['market_list', ['authenticated']],
  ['market_cancel', ['authenticated']],
  ['market_buy', ['authenticated']],
  ['hr_server_now', ['authenticated']],
  ['beta_invite_check', ['anon', 'authenticated']],
  /* 2240-discord-bot.sql: the Discord bot has no player behind it, so its four reads (the online count, the live events, one hero's page, the leaderboard) are
     anon's. Refused without the bot's own key, whose sha256 is hr_bot_key's one row, then rate-limited. It writes nothing but that counter. */
  ['hr_bot_ask', ['anon']],
  /* 2241 and 2242: the bot's other three doors, each behind the same key: the feed's next moments, a player's /link code, the server roles owed */
  ['hr_bot_feed_take', ['anon']],
  ['hr_bot_link', ['anon']],
  ['hr_bot_roles_take', ['anon']],
  /* the player's own: may Discord name my heroes, a linking code for my account, end my link */
  ['hr_discord_show_set', ['authenticated']],
  ['hr_discord_code_new', ['authenticated']],
  ['hr_discord_unlink', ['authenticated']],
  // 2026-08-11-clan-membership-authority.sql — S-CAP-1 / S-KICK. These are the
  // server-side join/kick path that `clan-write-policy-pin.sql` recorded as
  // "QUEUED, NOT DONE". All eight are player actions, all eight are gated
  // through hr_rpc_gate, and none is reachable by anon.
  ['clan_create', ['authenticated']],
  ['clan_join', ['authenticated']],
  ['clan_leave', ['authenticated']],
  ['clan_kick', ['authenticated']],
  ['clan_invite', ['authenticated']],
  ['clan_invite_revoke', ['authenticated']],
  ['clan_invites_list', ['authenticated']],
  ['clan_join_policy_set', ['authenticated']],
  // 2026-08-14-leaderboard-view-lockdown.sql — F5. The clan browser's feed,
  // replacing a view that `anon` could read. authenticated only, on purpose:
  // you must be signed in to join a hold, so an anonymous browse was never a
  // feature, only an enumeration surface.
  ['hr_clan_browser', ['authenticated']],
  /* 2026-08-15-auto-eat.sql. The player's own Auto-Eat settings — a client
     action by definition, and deliberately NOT reachable by hr_engine (the
     engine must never switch on a 100-Bounty-Mark trait for somebody).
     SURFACED BY WIDENING `ALSO_LINTED` above, and it is the reason widening was
     worth doing: the DATABASE-side detector already knew about this grant
     (2026-08-15-auto-eat-baseline.sql records it in hr_client_rpc_baseline
     precisely because hr_assert_grant_hygiene check (2) raised on it), while
     this STATIC list had never been told. Two baselines, one of them stale, is
     how the next deliberate grant gets waved through by the check that still
     agrees with it. */
  ['hr_set_auto_eat', ['authenticated']],
  /* The companion equip toggle — the player owns which companion is equipped.
     Ownership-gated + version-bumping + collect-first-guarded (the hr_set_auto_eat
     pattern), deliberately NOT granted to hr_engine (2026-08-20-companion-model.sql
     §5 records the matching hr_client_rpc_baseline row; §6 re-runs the detector). */
  ['hr_companion_equip', ['authenticated']],
  /* The NON-SHOP companion grant — writes a companion:<id> ownership row for a
     legitimate drop/quest/hatch/skill/boss acquisition so it survives the capstone
     arm's reconcileCompanions rebuild. Allowlist-gated (hr_companion_grants — a
     shop or forged id is refused 'not_grantable'), owned-once, rate-gated
     (companion_grant bucket via hr_rate_ok), deliberately NOT granted to hr_engine
     (2026-08-22-companion-grant.sql §4 records the hr_client_rpc_baseline row). */
  ['hr_companion_grant', ['authenticated']],
  /* 2026-08-20-server-farming.sql — the plant/harvest intent pair. Both are
     player actions (the player owns their own plots), version-bumping,
     seed-debit / yield-credit / farming-XP all server-derived, day-budget
     clamped, and rate-gated (farm_plant / farm_harvest buckets). Deliberately
     NOT granted to hr_engine — the accrual engine never plants or harvests for
     anyone. The migration's §6 records both in hr_client_rpc_baseline and §6b
     re-runs hr_assert_grant_hygiene(true) strict. */
  ['hr_farm_plant',   ['authenticated']],
  ['hr_farm_harvest', ['authenticated']],
  /* worker-settlement slice — the hire/assign INTENTS. hr_worker_hire debits gold
     server-side and writes the crew; hr_worker_assign gates a worker onto a gather
     node re-checked against the player's OWN server level. Both are player actions,
     both rate-gated (worker_hire / worker_assign buckets), NO qty/rate/price
     crosses, and deliberately NOT granted to hr_engine — the engine settles the
     crew's output but never hires or assigns for anyone. §6 records both in
     hr_client_rpc_baseline. */
  ['hr_worker_hire',   ['authenticated']],
  ['hr_worker_assign', ['authenticated']],
  /* 2026-08-22-server-farming-complete.sql — the reconciled farm RPC set adds
     watering and the plot-tier deed upgrade. Both are player actions on the
     player's OWN plots/homestead (server-derived watering window, water XP, and
     the (tier+1)*2 property cap), version-bumping, rate-gated (farm_water bucket
     + the shared farm buckets), NOT granted to hr_engine. */
  ['hr_farm_water',        ['authenticated']],
  ['hr_farm_upgrade_plot', ['authenticated']],
  /* 2026-08-26-marks-record.sql — the bounty-Marks SPEND intent. Server derives
     the reroll cost (5 + paid-rerolls-today*5 from the append-only ledger) and
     abandon fee, clamps to holdings, journals kind='bounty', idempotent, rate-
     gated (bounty_spend bucket). NOT granted to hr_engine. */
  ['hr_bounty_spend',  ['authenticated']],
  /* 2026-08-27-bank-store.sql — the bank move intent (bag<->bank). Value-neutral
     server-side move clamped to holdings, idempotent, journalled kind='bank',
     rate-gated (bank_move bucket). NOT granted to hr_engine. */
  ['hr_bank_move',     ['authenticated']],
  /* 2027-04-13-bank-move-many.sql — many whole stacks in ONE all-or-nothing
     call (the single verb's rule a stack through hr_bank_move_stack, one ledger
     row a stack, one `bank_move` token) and many locks in one (`hunt` bucket,
     hr_item_rule_put). Idempotent, journalled. NOT granted to hr_engine. */
  ['hr_bank_move_many', ['authenticated']],
  ['hr_item_lock_many', ['authenticated']],
  /* 2026-08-28-client-state.sql — the verbatim self-only client_state MERGE.
     Shallow jsonb merge under the per-character lock, idempotent, size-bounded
     (256KiB), rate-gated (client_state_put bucket). NOT authority (a forged value
     is self-only), NOT journalled to player_ledger, NOT granted to hr_engine. */
  ['hr_put_client_state', ['authenticated']],
  /* 1183-presence-batch.sql: ONE put an account (every open hero's patch of a burst), the same rules carried whole, the same
     gate; the per-hero verb above is dropped there. NOT granted to hr_engine. */
  ['hr_put_client_states', ['authenticated']],
  /* 2026-08-24-combat-style.sql — the player's own combat-style choice. A player
     action by definition (it is a free, mutually-exclusive toggle on the combat
     screen), validated against the server catalogue public.hr_combat_styles,
     version-bumping, collect-first-guarded, idempotent, rate-gated
     (hr_set_style bucket, 30/min). Deliberately NOT reachable by hr_engine — the
     accrual engine READS player_state.combat_style to decide which skill it
     pays, so a write grant there would let it choose its own answer. §7 records
     the matching hr_client_rpc_baseline row; §8(b) re-asserts the whole ACL. */
  ['hr_set_style', ['authenticated']],
  /* 2026-08-23-modal-goal-claims.sql (b461) — the quest MODAL's Daily/Weekly
     claim, and the read the modal renders from. hr_claim_goal verifies
     completion from the server's own player_progress counters (or the ledger,
     for the gold-earned goals), consumes a once-per-period guard row, then
     credits gold + gems + XP + items in one transaction; the goal id and the
     slot are the only client values that cross, and both are looked up in a
     server catalogue. hr_goal_state is read-only and self-scoped. Both are
     rate-gated (hr_claim_goal 12/min, hr_goal_state 120/min) and deliberately
     NOT granted to hr_engine — the accrual engine never claims for anyone. §8b
     records both in hr_client_rpc_baseline. */
  ['hr_claim_goal', ['authenticated']],
  ['hr_goal_state', ['authenticated']],
  /* 2026-10-16-goal-board-retire.sql (W0) — the two entries above are DROPPED
     at the chain end (the goals board is cut; older files still grant them at
     creation, which is why they stay listed). Their replacement is the one
     read of the server's period counters for the daily-quest sheet and Home's
     Your week card: own character only, rate-gated (hr_tally_state 120/min),
     baselined, NOT granted to hr_engine. 2026-12-02-old-rewards-cut.sql drops it
     at the chain end with the daily goals (Tyler 2026-10-22); its creating files
     still grant it, so it stays listed like the two above. */
  ['hr_tally_state', ['authenticated']],
  /* 2026-08-23-trait-buy.sql — the permanent-TRAIT purchase. The caller sends a
     trait id and a slot and NOTHING else: price, currency and prerequisite are
     read from the server-side public.hr_traits catalogue, the balance from the
     character's own row under the SAME per-character advisory lock hr_apply
     takes. Idempotent (p_idem caches the SUCCESS envelope; refusals deliberately
     are not cached), journalled kind='trait', rate-gated (hr_trait_buy bucket,
     12/min). It does NOT write the auto_eat columns — it calls hr_set_auto_eat,
     which stays their single writer. Deliberately NOT granted to hr_engine: the
     accrual engine must never buy a paid trait for anybody. §7 records the
     hr_client_rpc_baseline row. */
  ['hr_trait_buy', ['authenticated']],
  /* 2026-10-22-hunt-sessions-settle.sql §6b (lane C2) restates the live combat XP
     credit, a baselined client door since 2026-08-31-combat-xp-credit.sql (whose
     files predate this list being read for them), so it refuses a character
     with an OPEN hunt session: a hunter's XP is the session settle's alone.
     Rate-gated as before; the ACL is re-stated revoke-first. */
  ['hr_credit_combat_xp', ['authenticated']],
  /* 2026-10-22-hunt-sessions-settle.sql §4d (lane C2, Tyler 2026-10-14):
     an action set's target mode and pull count. Catalogue values only
     (hr_hunt_target_modes, the pull limits rows), refused never clamped,
     rate-gated ('hunt' bucket), idempotent, baselined in §4d. Writes no value. */
  ['hr_action_set_options', ['authenticated']],
  ['hr_action_set_copy', ['authenticated']],   // lane action-engine: copy hunt settings between the caller's own characters
  /* LANE S1 (2026-10-23-*). Each is the caller's own character only, rate-gated,
     idempotent where it writes, and baselined in hr_client_rpc_baseline by its
     file: the stored bar and per-hero options (hr_action_set_put, refused never
     clamped), the preset a running hunt reads (hr_hunt_set_preset), the premium
     analyzer read, the premium-only login claim (one quest-ledger row from the
     server catalogue), entering a hunt (the bag from the character's own stock;
     no ground = no_ground) and the party verbs (membership only — no value). */
  ['hr_action_set_put', ['authenticated']],
  ['hr_hunt_set_preset', ['authenticated']],
  ['hr_hunt_analyzer', ['authenticated']],
  ['hr_login_claim', ['authenticated']],
  ['hr_hunt_enter', ['authenticated']],
  ['hr_hunt_change', ['authenticated']],
  ['hr_hunt_party_create', ['authenticated']],
  ['hr_hunt_party_join', ['authenticated']],
  ['hr_hunt_party_leave', ['authenticated']],
  ['hr_hunt_party_kick', ['authenticated']],
  ['hr_hunt_party_finder', ['authenticated']],
  /* 2026-10-25-character-sheet.sql §5 (the character window): wear an owned outfit with dye indices. The
     caller's own character, cosmetic (no value), idempotent, rate-gated (outfit bucket), and recorded in
     hr_client_rpc_baseline by the same file. */
  ['hr_outfit_set', ['authenticated']],
]);

// ── THE ACL A RESTATEMENT KEEPS (2026-11-10) ─────────────────────────────
// `create or replace function` on an EXISTING function with the SAME argument
// types keeps its owner and its ACL (PostgreSQL: "the ownership and permissions
// of the function do not change"). 2026-10-27-core-bodies.sql and
// 2026-11-27-account-depot.sql restate 29 bodies that way and restate no revoke,
// which read here as 29 functions "never revoked from PUBLIC" for two weeks. None
// was: each is revoked by an earlier file of the apply order. So the lint now
// reads the chain instead of only the file, and the rule it keeps is the one that
// matters: a function is revoked from PUBLIC in the file that makes it NEW.
//   carried  = no `drop function` of that name in this file, AND every argument
//              list it is created with here already exists at this point of
//              tests/schema-apply-order.json, revoked from PUBLIC since it was
//              last created new.
//   NOT carried, so the file must revoke: a new name, a changed argument list
//              (a new object, born PUBLIC), a drop-then-create, a function whose
//              earlier revoke this lint cannot read (a format() over a catalogue
//              query). It fails closed: unreadable is "not revoked".
// What production's ACLs ARE is hr_assert_grant_hygiene's to say, executed by
// every replay; this is the static half, as it always was.
const APPLY_ORDER = loadApplyOrder(ROOT).order;
const chainCodeCache = new Map();
const chainCode = async (f) => {
  if (code.has(f)) return code.get(f);
  if (!chainCodeCache.has(f)) {
    let sql = '';
    try { sql = stripComments(planted(f, await readFile(MIG(f), 'utf8'))); } catch { sql = ''; }
    chainCodeCache.set(f, sql);
  }
  return chainCodeCache.get(f);
};
const normType = (t) => t.toLowerCase().replace(/\s+/g, ' ').trim()
  .replace(/\bpublic\./g, '').replace(/\btimestamp with time zone\b/g, 'timestamptz')
  .replace(/\binteger\b|\bint4\b/g, 'int').replace(/\bint8\b/g, 'bigint').replace(/\bbool\b/g, 'boolean');
/* The text between the `(` at `open` and its matching `)`, or null. */
const argsAt = (sql, open) => {
  let depth = 0, q = false;
  for (let i = open; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'") q = !q;
    else if (q) continue;
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return sql.slice(open + 1, i);
  }
  return null;
};
const splitTop = (s) => {
  const out = []; let depth = 0, q = false, cur = '';
  for (const c of s) {
    if (c === "'") q = !q;
    if (!q && (c === '(' || c === '[')) depth++;
    if (!q && (c === ')' || c === ']')) depth--;
    if (!q && depth === 0 && c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  if (cur.trim()) out.push(cur);
  return out;
};
/* A definition's argument list as its types (names and defaults dropped); null when it cannot be read. */
const defTypes = (args) => {
  const types = [];
  for (const p of splitTop(args)) {
    let t = p.replace(/\s+/g, ' ').trim().replace(/ (default |= ?)[\s\S]*$/i, '').replace(/^(in|variadic) /i, '');
    if (/^(out|inout) /i.test(t)) return null;
    const toks = t.split(' ');
    if (toks.length > 1 && !/^(timestamp|double|character|time|bit|interval)$/i.test(toks[0])) t = toks.slice(1).join(' ');
    types.push(normType(t));
  }
  return types.join(',');
};
const refTypes = (args) => splitTop(args).map(normType).join(',');
/* `foreach f in array array['public.x(..)', …] loop execute format('revoke … on function %s from public…', f)`:
   every signature in the literal is revoked from PUBLIC (2026-10-25-character-sheet.sql §5, 2026-10-25-social.sql). */
const loopRevokes = (sql) => {
  const out = [];
  for (const m of sql.matchAll(/foreach\s+([a-z_][a-z0-9_]*)\s+in\s+array\s+array\[([^\]]*)\]\s+loop([\s\S]*?)end\s+loop/gi)) {
    if (!new RegExp(`execute\\s+format\\(\\s*'revoke\\s+(?:execute|all)\\s+on\\s+function\\s+%s\\s+from\\s+public\\b[^']*'\\s*,\\s*${m[1]}\\s*\\)`, 'i').test(m[3])) continue;
    for (const s of m[2].matchAll(/'public\.([a-z0-9_]+)\(([^']*)\)'/gi)) out.push({ at: m.index, fn: s[1], sig: refTypes(s[2]) });
  }
  /* The same loop over a NAMED list: `c_revoke text[] := array[…]; … foreach r in array c_revoke loop execute
     format('revoke execute on function %s from public, …', r)` (2026-08-11-authenticated-surface-lockdown.sql). */
  for (const m of sql.matchAll(/foreach\s+([a-z_][a-z0-9_]*)\s+in\s+array\s+([a-z_][a-z0-9_]*)\s+loop([\s\S]*?)end\s+loop/gi)) {
    if (!new RegExp(`execute\\s+format\\(\\s*'revoke\\s+(?:execute|all)\\s+on\\s+function\\s+%s\\s+from\\s+public\\b[^']*'\\s*,\\s*${m[1]}\\s*\\)`, 'i').test(m[3])) continue;
    const decl = sql.match(new RegExp(`\\b${m[2]}\\s+(?:constant\\s+)?text\\[\\]\\s*:=\\s*array\\[([^\\]]*)\\]`, 'i'));
    if (!decl) continue;
    for (const s of decl[1].matchAll(/'public\.([a-z0-9_]+)\(([^']*)\)'/gi)) out.push({ at: m.index, fn: s[1], sig: refTypes(s[2]) });
  }
  return out;
};
/* What a file does to one function's ACL, in the order it does it. */
const aclEvents = (sql, fn) => {
  const ev = [];
  const F = `public\\.${fn}\\s*\\(`;
  for (const m of sql.matchAll(new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+${F}`, 'gi'))) {
    const args = argsAt(sql, m.index + m[0].length - 1);
    ev.push({ at: m.index, kind: 'create', sig: args === null ? null : defTypes(args) });
  }
  for (const m of sql.matchAll(new RegExp(`drop\\s+function\\s+(?:if\\s+exists\\s+)?public\\.${fn}\\b`, 'gi'))) {
    ev.push({ at: m.index, kind: 'drop' });
  }
  for (const m of sql.matchAll(new RegExp(`(revoke\\s+(?:execute|all(?:\\s+privileges)?)|grant\\s+(?:execute|all(?:\\s+privileges)?))\\s+on\\s+function\\s+${F}`, 'gi'))) {
    const open = m.index + m[0].length - 1;
    const args = argsAt(sql, open);
    if (args === null) continue;
    const end = sql.indexOf(';', open);
    const tail = sql.slice(open + args.length + 2, end < 0 ? sql.length : end);
    if (!/\bpublic\b/i.test(tail)) continue;
    ev.push({ at: m.index, kind: /^revoke/i.test(m[1]) ? 'revoke' : 'grant-public', sig: refTypes(args) });
  }
  for (const r of loopRevokes(sql)) if (r.fn === fn) ev.push({ at: r.at, kind: 'revoke', sig: r.sig });
  return ev.sort((a, b) => a.at - b.at);
};
/* The earlier file whose revoke this restatement keeps, or null. */
const aclCarried = async (file, fn) => {
  const idx = APPLY_ORDER.indexOf(file);
  if (idx < 0) return null;
  const here = aclEvents(code.get(file), fn);
  if (here.some((e) => e.kind === 'drop')) return null;
  const sigs = here.filter((e) => e.kind === 'create').map((e) => e.sig);
  if (!sigs.length || sigs.includes(null)) return null;
  const state = new Map();   // argument types -> the file that revoked it from PUBLIC, or false
  for (let i = 0; i < idx; i++) {
    const sql = await chainCode(APPLY_ORDER[i]);
    if (!sql.includes(fn)) continue;
    for (const e of aclEvents(sql, fn)) {
      if (e.kind === 'drop' || (e.kind === 'create' && e.sig === null)) state.clear();
      else if (e.kind === 'create') { if (!state.has(e.sig)) state.set(e.sig, false); }
      else if (state.has(e.sig)) state.set(e.sig, e.kind === 'revoke' ? APPLY_ORDER[i] : false);
    }
  }
  const by = sigs.map((s) => state.get(s));
  return by.every(Boolean) ? by[by.length - 1] : null;
};

for (const [file, sql] of code) {
  // Every `create or replace function public.NAME(` in the file.
  const created = [...sql.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(/gi)]
    .map((m) => m[1]);
  /* THE LOOP-DRIVEN REVOKE (2026-10-25-character-sheet.sql §5): `foreach f in array array['public.x(..)', …]
     loop execute format('revoke execute on function %s from public', f); …`. Every signature in that array
     literal is revoked from PUBLIC; until 2026-10-24 this lint could not read it (8 false FAILs). */
  const loopRevoked = new Set();
  for (const m of sql.matchAll(/foreach\s+([a-z_][a-z0-9_]*)\s+in\s+array\s+array\[([^\]]*)\]\s+loop([\s\S]*?)end\s+loop/gi)) {
    if (!new RegExp(`execute\\s+format\\(\\s*'revoke\\s+(?:execute|all)\\s+on\\s+function\\s+%s\\s+from\\s+public'\\s*,\\s*${m[1]}\\s*\\)`, 'i').test(m[3])) continue;
    for (const s of m[2].matchAll(/'public\.([a-z0-9_]+)\(/gi)) loopRevoked.add(s[1]);
  }
  for (const fn of new Set(created)) {
    if (PROBE.test(fn)) {
      // A probe may hold a grant; what it may NOT do is survive the migration.
      if (new RegExp(`drop\\s+function\\s+if\\s+exists\\s+public\\.${fn}\\s*\\(`, 'i').test(sql)) {
        pass(`${file}: ${fn}() is a self-check probe and is dropped in-file`);
      } else {
        fail(`${file}: ${fn}() looks like a self-check probe but is never dropped — it would be left behind, granted`);
      }
      continue;
    }
    /* `revoke all` on a function is its one privilege, EXECUTE (2026-12-15-account-gold.sql §6). */
    const revoked = loopRevoked.has(fn) || new RegExp(
      `revoke\\s+(?:execute|all(?:\\s+privileges)?)\\s+on\\s+function\\s+public\\.${fn}\\s*\\([^)]*\\)[\\s\\S]{0,200}?from[^;]*\\bpublic\\b`,
      'i').test(sql);
    const keptFrom = revoked ? null : await aclCarried(file, fn);
    if (revoked) pass(`${file}: ${fn}() revoked from PUBLIC`);
    else if (keptFrom) pass(`${file}: ${fn}() is restated in place (same arguments, no drop) and keeps the ACL ${keptFrom} revoked from PUBLIC`);
    else fail(`${file}: ${fn}() is created but never revoked from PUBLIC`);

    // A privileged function must not be granted to a client role.
    const grants = [...sql.matchAll(
      new RegExp(`grant\\s+execute\\s+on\\s+function\\s+public\\.${fn}\\s*\\([^)]*\\)\\s*to\\s+([^;]+);`, 'gi'))]
      .flatMap((m) => m[1].split(',').map((s) => s.trim()));
    const allowed = CLIENT_CALLABLE.get(fn) || [];
    for (const g of grants) {
      if (g === 'service_role' && !openFinding(`service_role|${file}|${fn}`, `${file}: ${fn}() granted to service_role`)) {
        fail(`${file}: ${fn}() granted to service_role`);
      }
      if ((g === 'anon' || g === 'authenticated') && !allowed.includes(g)) {
        fail(`${file}: ${fn}() granted to ${g} but is not on the client-callable list for that role`);
      }
    }
  }
}

// ── PART 1b-ii — A9: every client-callable SECURITY DEFINER RPC is gated ─
// The standing rule "rate-limit every player-callable RPC" was met on 2 of 43
// when the `authenticated`-surface audit measured it. The retrofit lives in
// 2026-08-11-authenticated-surface-lockdown.sql; THIS is the thing that stops
// it decaying, and the Security Engineer was explicit that the lint is the more
// valuable half of the fix. A retrofit is a one-day event; a lint is a policy.
//
// The rule, stated exactly: a `create or replace function public.X(...)` that
// is SECURITY DEFINER and is granted to anon or authenticated (or is on
// CLIENT_CALLABLE) must reference a rate gate in its own body.
//
// ⚠ WHAT THIS CANNOT SEE, said out loud so nobody mistakes green for total
//   coverage: the A9 retrofit builds its 35 wrappers with dynamic SQL inside a
//   `do $$` block, so no `create or replace function public.<name>` literal
//   exists for them and this lint is silent about all 35. That half is covered
//   at RUNTIME by check (8) inside hr_assert_grant_hygiene(), which runs at
//   every migration and nightly via pg_cron. Two halves, neither sufficient:
//   the lint catches a NEW hand-written RPC before it merges; the runtime check
//   catches a wrapper that a re-applied older migration silently overwrote.
say('── A9: client-callable SECURITY DEFINER RPCs reference a rate gate');
{
  const GATE = /hr_rpc_gate|hr_rate_gate|hr_rate_ok/;
  let checked = 0;
  for (const [file, sql] of code) {
    const defs = [...sql.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(/gi)];
    for (let i = 0; i < defs.length; i++) {
      const fn = defs[i][1];
      if (PROBE.test(fn)) continue;
      // The body is everything up to the next `create or replace function`.
      const body = sql.slice(defs[i].index, i + 1 < defs.length ? defs[i + 1].index : sql.length);
      const header = body.slice(0, body.indexOf('$$') < 0 ? 400 : body.indexOf('$$'));
      if (!/security\s+definer/i.test(header)) continue;
      const grantedToClient = new RegExp(
        `grant\\s+execute\\s+on\\s+function\\s+public\\.${fn}\\s*\\([^)]*\\)\\s*to\\s+[^;]*\\b(anon|authenticated)\\b`,
        'i').test(sql);
      if (!grantedToClient && !CLIENT_CALLABLE.has(fn)) continue;
      checked++;
      if (!GATE.test(body)) {
        fail(`${file}: ${fn}() is SECURITY DEFINER and client-callable but references no rate gate. `
           + 'Add `if not public.hr_rpc_gate(\'<bucket>\') then return … rate_limited … end if;` as its '
           + 'first statement and add the bucket to hr_rpc_gate\'s `case` in '
           + '2026-08-11-authenticated-surface-lockdown.sql §2b. A player-callable RPC with no rate '
           + 'limit is a free denial-of-service against the whole project (A9).');
      }
    }
  }
  if (!failures) pass(`${checked} client-callable SECURITY DEFINER RPC(s) reference a rate gate`);
}

// hr_apply in particular: exactly one grantee, and it must be hr_engine.
{
  const sql = sources.get('2026-08-11-apply-engine.sql') || '';
  const grants = [...sql.matchAll(/grant\s+execute\s+on\s+function\s+public\.hr_apply\s*\([^)]*\)\s*to\s+([^;]+);/gi)]
    .flatMap((m) => m[1].split(',').map((s) => s.trim()));
  if (grants.length === 1 && grants[0] === 'hr_engine') pass('hr_apply is granted to hr_engine and nothing else');
  else fail(`hr_apply grantees are [${grants.join(', ')}] — must be exactly [hr_engine]`);
}

// ── PART 1c — rollback hygiene (the S2 lint) ─────────────────────────────
// Inside hr_apply's protected block, a bare `return` after a write commits the
// write. Every rejection there must go through hr_reject(), which raises.
say('── rollback hygiene (no bare return after a write in hr_apply)');
{
  const sql = sources.get('2026-08-11-apply-engine.sql') || '';
  const start = sql.indexOf('THE PROTECTED BLOCK');
  const end = sql.indexOf('when sqlstate \'HR000\' then', start);
  if (start < 0 || end < 0) fail('could not locate hr_apply\'s protected block — has the shape changed?');
  else {
    const body = sql.slice(start, end);
    const bad = [...body.matchAll(/^\s*return\s+jsonb_build_object\s*\(\s*'ok'\s*,\s*false/gim)];
    if (bad.length) fail(`${bad.length} bare rejection return(s) inside the protected block — use hr_reject()`);
    else pass('every rejection in the protected block raises');
    if (!/perform\s+public\.hr_reject\(/.test(body)) fail('the protected block never calls hr_reject()');
    else pass(`hr_reject() is used ${[...body.matchAll(/perform\s+public\.hr_reject\(/g)].length} times`);
  }
}

// ── PART 1c-ii — to_regproc must never be handed an argument list ────────
// to_regproc takes a bare NAME. It returns NULL for "missing" AND for
// "ambiguous", and it does not parse an argument list at all — so
// `to_regproc('cron.schedule(text,text,text)')` is NULL on every database in
// the world. Two preconditions were written that way, which meant
// player-state.sql and market-v2.sql aborted on EVERY apply. Nobody caught it
// in three reviews because reading it looks right; it was found the first time
// the file was actually executed (branch run, 2026-08-11). The arg-typed form
// is to_regprocEDURE.
// Both lints below read CODE, not prose: a `--` comment that quotes the wrong
// form (this file's own explanations do exactly that) must not trip them. The
// stripper only removes a `--` that is not inside a string literal, judged by
// the parity of unescaped quotes ahead of it on the line — enough for SQL we
// control, and it fails toward keeping text rather than dropping it.
// (`stripComments` and `code` moved above PART 1b on 2026-08-11 so the GRANT
//  lints get the same treatment — see the note there.)

say('── to_regproc vs to_regprocedure');
{
  let bad = 0;
  for (const [file, sql] of code) {
    for (const m of sql.matchAll(/to_regproc\s*\(\s*'([^']*)'/gi)) {
      if (m[1].includes('(')) { fail(`${file}: to_regproc('${m[1]}') is ALWAYS NULL — use to_regprocedure`); bad++; }
    }
  }
  if (!bad) pass('no to_regproc() call is given an argument list');
}

// ── PART 1c-iii — every rate-limit rejection must be recorded (review C2) ─
// The rate limit returns before the intent claim, so without an explicit
// hr_record_rejection the loudest automation signal the server produces
// vanishes: no ledger row, no intent row, nothing. Same defect class as R4.
say('── rate-limit rejections are observable (C2) and sampled (S6)');
{
  let bad = 0, seen = 0, gm = 0, known = 0;
  for (const [file, sql] of code) {
    const defs = [...sql.matchAll(/create\s+or\s+replace\s+function\s+public\.([a-z0-9_]+)\s*\(/gi)];
    // Each `if not …hr_rate_ok(…) then … end if;` block must mention
    // hr_record_rejection before it returns.
    for (const m of sql.matchAll(/if\s+not\s+public\.hr_rate_ok\([\s\S]*?end if;/gi)) {
      seen++;
      const def = defs.filter((d) => d.index < m.index).pop();
      const next = defs.find((d) => d.index > m.index);
      const fn = def ? def[1] : '?';
      const bucket = (m[0].match(/hr_rate_ok\(\s*[a-z_]+\s*,\s*'([^']+)'/i) || [null, '?'])[1];
      const before = def ? sql.slice(def.index, m.index) : '';
      const after = sql.slice(m.index + m[0].length, next ? next.index : sql.length);
      /* THE GAME MASTER JOURNAL (2027-03-13-gm-tools.sql, read 2026-11-10). A GM verb answers every
         outcome through hr_gm_close, which writes one hr_gm_log row: that IS the durable trace C2
         asks for, in the journal a GM's actions belong in. It is one row per refused call, which S6
         forbids for a player, so it holds only where hr_gm_open ran first: that refuses everyone
         without an hr_gm_accounts row before this line is reached, and rate-bounds its own refusal. */
      if (/public\.hr_gm_close\(/.test(m[0])) {
        if (/public\.hr_gm_open\(/.test(before)) gm++;
        else {
          fail(`${file}: ${fn}() journals a '${bucket}' rate refusal through hr_gm_close before hr_gm_open has `
             + 'proven the caller a Game Master: one unsampled row per refused call, from anyone (S6)');
          bad++;
        }
        continue;
      }
      /* The bound ON the journal write itself (hr_gm_stop_result): a bare `return;` after the
         hr_gm_accounts check and ahead of the function's own hr_gm_log insert. Recording that the
         record was not written would be the write it exists to bound. */
      if (/^if\s+not\s+public\.hr_rate_ok\([^;]*\)\s*then\s+return;\s*end if;$/i.test(m[0])
          && /public\.hr_gm_accounts\b/.test(before) && /insert\s+into\s+public\.hr_gm_log\b/i.test(after)) {
        gm++;
        continue;
      }
      if (!/hr_record_rejection/.test(m[0])) {
        const msg = `${file}: ${fn}() refuses '${bucket}' as rate_limited without hr_record_rejection (C2)`;
        if (openFinding(`unrecorded|${file}|${fn}|${bucket}`, msg)) known++;
        else { fail(msg); bad++; }
        continue;
      }
      // S6: …and it must be SAMPLED. An unconditional write on the rate-limit
      // path means a retry storm costs a row lock and a WAL record per request,
      // all serialised on one tuple — the server doing more durable work the
      // harder it is hammered. The gate is hr_rate_sample_weight() > 0.
      if (!/hr_rate_sample_weight/.test(m[0])) {
        fail(`${file}: ${fn}() records a '${bucket}' rate refusal unconditionally — gate it on hr_rate_sample_weight() (S6)`);
        bad++;
      }
    }
  }
  if (!bad) {
    pass(`${seen} rate-limit refusals: ${seen - gm - known} recorded and sampled, ${gm} in the Game Master journal, `
       + `${known} unrecorded and pinned as open server findings`);
  }
}

// ── PART 1c-iv — no migration may control its own transaction (review S5) ─
// 2026-08-11-telemetry-retention.sql shipped with a top-level `begin;`/`commit;`
// and was therefore UNAPPLIABLE by every transactional tool in the toolchain
// (Supabase MCP apply_migration, `supabase db push`, `psql -1`, every migration
// runner) — each of those already wraps the file, so the nested `begin` is an
// error or a no-op and the `commit` closes the OUTER transaction early, leaving
// the rest of the file running unprotected. The retention fix sat undeployed
// for a day while reading as shipped. A migration is a sequence of statements;
// its runner owns the transaction. Atomic sections go in a `do $$ … $$` block.
say('── no top-level transaction control in a migration (S5)');
{
  let bad = 0;
  for (const [file, sql] of code) {
    sql.split('\n').forEach((line, i) => {
      // Column 0 ONLY, and `end;` is deliberately not in the list. Every
      // PL/pgSQL block in these files is indented inside a `do $$`, and a
      // nested block legitimately closes with an indented `end;` — matching
      // those would make this lint noise, and a noisy lint gets deleted.
      if (/^(begin|commit|rollback|start\s+transaction)\s*;\s*$/i.test(line)) {
        fail(`${file}:${i + 1}: top-level \`${line.trim()}\` — a migration must not control its own transaction (S5)`);
        bad++;
      }
    });
  }
  if (!bad) pass('no migration opens or closes a transaction');
}

// ── PART 1c-iii — ONE OWNER FOR clan_members."join as self" ──────────────
// On 2026-08-11 two parallel security passes defined this one policy within an
// hour of each other. `raid-claim-authority` (R4) pinned `joined_at`, which is
// an authorisation input for raid_claim's joined_after_kill /
// joined_after_declare and for clan-seat's 72h alt gate.
// `clan-membership-authority` (S-CAP-1) added the invite-only door plus the
// cp_at / last_seen pins. `c` sorts before `r`, so a replay of the migrations
// in filename order would have run R4's shorter definition LAST and silently
// deleted the door — while R4's own assertion still passed, because it only
// checks that `joined_at` appears.
//
// This is the same hazard 2026-08-11-authenticated-surface-lockdown.sql §2b
// names about hr_rpc_gate's `case`, in a place where the two owners cannot be
// split into separate objects. So the rule is enforced statically instead:
// exactly ONE migration may define this policy, and that definition must carry
// every term the live policy is relied upon for. A file that reintroduces a
// second definition fails the build rather than the game.
say('── one owner for clan_members."join as self"');
{
  const DEF = /create\s+policy\s+"join as self"/i;
  // COMMENTS MUST BE STRIPPED FIRST. The two files that ceded ownership each
  // say so in a comment that quotes the statement they removed — and without
  // this, that sentence re-registers them as owners and the check reports a
  // conflict that does not exist. Caught by running it, not by reading it.
  const uncommented = (sql) => sql.replace(/--[^\n]*/g, '');
  const owners = [...sources.entries()]
    .filter(([, sql]) => DEF.test(uncommented(sql))).map(([f]) => f);
  if (owners.length !== 1) {
    fail(`clan_members."join as self" is defined in ${owners.length} migration(s) [${owners.join(', ')}] — `
       + 'exactly one file may own it. Whichever applies second silently deletes the other\'s terms; '
       + 'that is how the invite-only door (S-CAP-1) gets dropped without any assertion noticing.');
  } else {
    const sql = sources.get(owners[0]);
    // Everything the live policy is depended on for, by the system that depends
    // on it. Each term is here because something else would break without it.
    const TERMS = [
      ['auth.uid() = user_id', /auth\.uid\(\)\s*=\s*user_id/,          'a caller could insert somebody else'],
      ['joined_at',            /joined_at\s+between/i,                  'R4: raid_claim / the 72h alt gate read it'],
      ['cp_at',                /cp_at\s+between/i,                      'a future cp_at makes CP immune to decay'],
      ['last_seen',            /last_seen\s+is\s+null/i,                'rested-XP charges are keyed on it'],
      ['join_policy',          /join_policy\s*=\s*'open'/i,             'S-CAP-1: the invite-only door'],
      ['contributed',          /contributed\s*=\s*0/i,                  'a forged contribution ranks on the clan board'],
      ['cp',                   /\bcp\s*=\s*0/i,                         'CP is castle standing'],
      ['charge',               /charge\s+is\s+null/i,                   'a forged charge is an officer commission'],
    ];
    let bad = 0;
    for (const [name, re, why] of TERMS) {
      if (!re.test(sql)) { bad++; fail(`${owners[0]}: the join policy no longer pins \`${name}\` — ${why}`); }
    }
    if (!bad) pass(`${owners[0]} is the sole owner of "join as self" and pins all ${TERMS.length} load-bearing terms`);
  }
}

// ── PART 1d — the migrations must be self-verifying ──────────────────────
say('── self-verification blocks');
for (const [file, sql] of sources) {
  /* any dollar tag: core-bodies and account-gold self-check in `do $mig$` (a `$$` only lint failed them) */
  if (/raise\s+exception/i.test(sql) && /\bdo\s+\$[a-z_]*\$/i.test(sql)) pass(`${file}: has assertions`);
  else fail(`${file}: no self-verifying do-block`);
}

// ── PART 1e — the destructive-migration interlocks must still be there ───
// These are the two properties that stop a migration from being a footgun. A
// lint is the only thing that notices when someone "simplifies" one away.
say('── destructive-migration interlocks');
{
  const mv2 = sources.get('2026-08-17-market-v2.sql') || '';
  if (/hearthrise\.market_wipe_ok/.test(mv2) && /REFUSING TO WIPE THE MARKET/.test(mv2)) {
    pass('market-v2: drop is gated on hearthrise.market_wipe_ok, not on a comment');
  } else {
    fail('market-v2: the DROP TABLE has no wipe gate — a prose warning is not an interlock');
  }
  if (/drop table if exists public\.market_listings cascade/i.test(mv2)
      && !/create table if not exists public\.market_listings/i.test(mv2)) {
    pass('market-v2: re-runnability comes from the drops (documented coupling holds)');
  } else if (/create table if not exists public\.market_listings/i.test(mv2)) {
    pass('market-v2: creates are if-not-exists, so the drops are no longer load-bearing');
  }
  // R1: the escrow-destroying cron job must be removed BY THE MIGRATION.
  if (/trim-expired-listings/.test(mv2) && /hr_cron_drop\('trim-expired-listings'\)/.test(mv2)) {
    pass('market-v2: unschedules trim-expired-listings in-file (R1)');
  } else {
    fail('market-v2: does NOT unschedule trim-expired-listings — applying it ARMS a nightly job that deletes escrow');
  }
  // C-c: …and it must do so BEFORE it creates the column that arms the job.
  // §9(h) asserts the end state, which cannot distinguish "disarmed first" from
  // "disarmed 650 lines later" — and only the first is safe if the apply is not
  // transactional (psql without -1, a tool that splits on `;`, an apply that
  // dies halfway). Deleting the ordering dependency beats documenting it, so
  // the order is a lint rather than a paragraph.
  {
    const drop = mv2.indexOf("hr_cron_drop('trim-expired-listings')");
    const create = mv2.search(/create\s+table\s+public\.market_listings/i);
    if (drop >= 0 && create >= 0 && drop < create) {
      pass('market-v2: the escrow-destroying job is disarmed BEFORE market_listings.expires_at exists (C-c)');
    } else {
      fail('market-v2: hr_cron_drop(\'trim-expired-listings\') must appear BEFORE `create table public.market_listings` '
         + '— otherwise a non-transactional apply leaves a window where the nightly delete is armed against live escrow (C-c)');
    }
    if (/hearthrise\.market_cron_disarmed/.test(mv2)) {
      pass('market-v2: §9 asserts the disarm actually ran in this session (C-c)');
    } else {
      fail('market-v2: nothing asserts that the §0c disarm ran — deleting it would be silent (C-c)');
    }
  }
  if (/hr_cron_ensure\('hr-market-expire'/.test(mv2)) pass('market-v2: schedules market_expire (R1)');
  else fail('market-v2: market_expire is never scheduled — expiry is assumed, not wired');
  if (/hr_cron_drop\('trim-market-sales'\)/.test(mv2)) pass('market-v2: retires the broken sold_at job (R2)');
  else fail('market-v2: trim-market-sales is left erroring nightly (R2)');
}

// ── PART 1f — every unbounded table ships its retention policy ───────────
// The rule, and the reason it is a lint: game_events had a prune function and
// no schedule, and reached 1.6M rows / 229 MB from six players in 3.45 days.
say('── retention policies are wired');
{
  const ps = sources.get('2026-08-11-player-state.sql') || '';
  const mv2 = sources.get('2026-08-17-market-v2.sql') || '';
  const all = ps + mv2;
  for (const job of ['hr-ledger-prune', 'hr-intents-prune', 'hr-progress-prune',
                     'hr-rejections-prune', 'hr-market-expire', 'hr-market-sales-prune']) {
    if (new RegExp(`hr_cron_ensure\\('${job}'`).test(all)) pass(`${job} is scheduled in-migration`);
    else fail(`${job} is not scheduled — a retention policy that is a runbook step does not exist`);
  }
  // RL2: the ledger must be deletable at all, or retention is impossible.
  if (/before update or delete on public\.player_ledger/i.test(ps)
      && /tg_op = 'DELETE'/.test(ps) && /retention window/.test(ps)) {
    pass('player_ledger: UPDATE always refused, DELETE refused only inside the retention window');
  } else {
    fail('player_ledger: the immutability trigger must allow deletes OUTSIDE the retention window (RL2)');
  }
  if (/primary key \(at, id\)/.test(ps)) pass('player_ledger PK is (at, id) — partitionable without a rebuild');
  else fail('player_ledger PK does not lead with `at` (RL2d)');
}

// ── PART 1f-ii — a RESTATED BODY is DERIVED, not retyped, and one file is last ─
// FOUR objects are graded here by ONE mechanism: `hr_apply` (four migrations now
// restate the whole 47-56 KB body), `hr_rate_gate` (four restate the whole
// gate), `hr_perks_of` (two) and `hr_assert_grant_hygiene` (two — THE DETECTOR,
// added 2026-08-16). Each link was built by extracting its predecessor's text
// programmatically and patching it at named anchors — because retyping it is how
// a fix that landed last week silently disappears, and because `create or
// replace` on a body you have not read is the single most destructive statement
// in this repo. The migrations each assert this at APPLY time against pg_proc;
// this is the STATIC half, and it is the only one that runs without a database.
//
// The check: every line of a predecessor's body must survive into its
// successor's, except a small list of lines the successor DECLARES it replaced.
// An undeclared removal is a fix that vanished. A declared removal that is no
// longer there means the anchor moved and the derivation was re-done by hand.
//
// ⚠ WHY IT GRADES TWO OBJECTS AS OF 2026-08-16. It was written for hr_apply, and
//   the gate then produced the identical near-miss: 2026-08-16-claim-reward.sql
//   restated hr_rate_gate from the PRE-`shop` body, so applying it after
//   2026-08-15-gold-intents.sql (which production runs) would have deleted the
//   `shop` arm and answered every shop_buy and vendor_sell 429 forever, with
//   claim-reward's own self-check green because it asserted only its own arm.
//   A guard that grades one object is not a guard against the defect class; it
//   is a guard against the instance that produced it.
//
// ⚠ AND WHY IT GRADES THE DETECTOR ITSELF. 2026-08-16-engine-allowlist-claim-
//   perks.sql restates hr_assert_grant_hygiene to record two reviewed engine
//   grants. Every other body on this list fails LOUDLY when it is damaged — a
//   broken hr_apply is a broken game within the hour. A damaged DETECTOR fails
//   SILENTLY, and reads as a clean night for as long as nobody looks. That
//   asymmetry is the argument for grading it here rather than trusting review.
const DERIVED_BODIES = [
  {
    fn: 'hr_apply',
    open: 'create or replace function public.hr_apply(',
    chain: HR_APPLY_CHAIN,
    chainName: 'HR_APPLY_CHAIN',
  },
  {
    fn: 'hr_state_of',
    open: 'create or replace function public.hr_state_of(',
    chain: HR_STATE_OF_CHAIN,
    chainName: 'HR_STATE_OF_CHAIN',
  },
  {
    fn: 'hr_rate_gate',
    open: 'create or replace function public.hr_rate_gate(',
    chain: HR_RATE_GATE_CHAIN,
    chainName: 'HR_RATE_GATE_CHAIN',
  },
  {
    fn: 'hr_perks_of',
    open: 'create or replace function public.hr_perks_of(',
    chain: HR_PERKS_OF_CHAIN,
    chainName: 'HR_PERKS_OF_CHAIN',
  },
  {
    fn: 'hr_assert_grant_hygiene',
    open: 'create or replace function public.hr_assert_grant_hygiene(',
    chain: HR_GRANT_HYGIENE_CHAIN,
    chainName: 'HR_GRANT_HYGIENE_CHAIN',
  },
];

for (const SPEC of DERIVED_BODIES) {
say(`── ${SPEC.fn} derivation chain (each body derived from the last, nothing retyped)`);
{
  const applyBody = (file) => {
    const sql = (sources.get(file) || '').replace(/\r\n/g, '\n');
    /* Case-insensitive, and any dollar tag: a body restated from
       pg_get_functiondef reads `CREATE OR REPLACE FUNCTION … AS $function$`
       and closes `end $function$;`. Before lane C2 only the lowercase `$$`
       shape was readable, so such a file was a definer the walk could not
       grade (it failed "cannot extract", never silently passed). */
    const i = sql.toLowerCase().indexOf(SPEC.open.toLowerCase());
    if (i < 0) return null;
    const tagM = /\$[A-Za-z_]*\$/.exec(sql.slice(i));
    if (tagM && tagM[0] !== '$$') {
      const tag = tagM[0];
      const start = i + tagM.index + tag.length;
      const tagEnds = [sql.indexOf(`\nend ${tag};\n`, start), sql.indexOf(`\n${tag};\n`, start)].filter((x) => x >= 0);
      if (!tagEnds.length) return null;
      return sql.slice(start, Math.min(...tagEnds));
    }
    /* The body ends at `\nend $$;\n` OR at its dollar-quote's own close
       `\n$$;\n`, whichever is FIRST. A `$$`-quoted body cannot contain either
       inside it, so the first one is this function's end. Before 2026-10-19 only
       the first form was searched, and a body closed as `end \n$$;` (the 09-14
       restatement's shape) ran on into its file's revokes and §3 self-check —
       which then sat in every comparison as lines nobody wrote in the body. */
    const ends = [sql.indexOf('\nend $$;\n', i), sql.indexOf('\n$$;\n', i)].filter((x) => x >= 0);
    if (!ends.length) return null;
    const j = Math.min(...ends);
    const fn = sql.slice(i, j);
    return fn.slice(fn.indexOf('$$') + 2);
  };

  /* Lines a link is ALLOWED to remove, and why. Anything else removed is a
     silent regression; anything here that is no longer removed means the
     derivation drifted and this list is stale. Both directions are fatal.

     Keyed by successor filename across BOTH chains — the filenames are unique,
     and no file appears in both chains (a file that restated hr_apply AND
     hr_rate_gate would need its removals split, and is not a thing that exists). */
  const DECLARED_REMOVALS = {
    /* LANE C2's demolition of hr_apply — frozen and classified in its own
       module (336 lines: whole features, so too long to inline here). */
    '2026-10-22-hunt-sessions-delete-away.sql': DELETE_AWAY_REMOVALS.HR_APPLY,
    '2026-10-27-core-bodies.sql': CORE_BODIES_REMOVALS.HR_APPLY,
    '1040-rested-bank-cut.sql': RESTED_CUT_REMOVALS.HR_APPLY,
    '1075-work-blocks-midnight.sql': WORK_MIDNIGHT_REMOVALS.HR_APPLY,
    '1079-one-town-work-cut.sql': TOWN_WORK_CUT_REMOVALS.HR_APPLY,
    /* hr_assert_grant_hygiene: 2026-09-23-world-tick-shadow-state-chain.sql is
       THE FIRST LINK OF THAT CHAIN THAT REPLACES AN ENGINE ENTRY. It carries
       its predecessor's body verbatim — every check and every other allowlist
       entry — and changes exactly ONE line: hr_tick_settle's signature, which
       gained a tenth parameter (`p_shadow_state jsonb`) and is therefore a
       different `regprocedure` string. The removal is the OLD nine-argument
       line, and the migration DROPS that overload in the same file — so leaving
       the line here would record a door that does not exist while the real one
       raises `engine_execute_outside_allowlist` nightly. Anything else it
       dropped would be undeclared and fail. */
    '2026-09-23-world-tick-shadow-state-chain.sql': [
      "    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb)',",
    ],
    /* hr_assert_grant_hygiene: link 25 (1032-approved-cuts.sql) drops hr_quartermaster_buy and hr_dungeon_settle with the old
       dungeons and the scrip, and REPLACES their c_engine_allow block (entries and claim comments) by a two-line note, the
       precedent above (a door that does not exist leaves the list with it). Frozen in its own module. */
    '1032-approved-cuts.sql': APPROVED_CUTS_REMOVALS.HR_ASSERT_GRANT_HYGIENE,
    /* hr_perks_of: 2026-08-20-renown.sql restates artisan-progress-model's body
       to wire the renown channel. It is a faithful SUPERSET — the whole artisan
       gate (v_recipes + its select + the 'recipes' source line + unlockedRecipes)
       is carried verbatim — and changes exactly TWO lines: the renownAllXp value
       (0 -> v_renown_allxp) and the sources.renown census entry (blocked -> derived).
       Anything else it drops (e.g. the unlockedRecipes projection, the bug this
       chain was extended to catch) would be an UNDECLARED removal and fail. */
    '2026-08-20-renown.sql': [
      "    'renownAllXp', 0,",
      "      'renown',     'blocked:no_server_renown_score',",
    ],
    /* hr_perks_of: 2026-08-20-companion-model.sql restates renown's body to add
       the equipped-companion channel. It is a faithful SUPERSET — the artisan
       gate, the renown channel and every other source line are carried verbatim
       — and INSERTS the companion read + the `companion` returned field (both
       additive). The ONLY line it removes is the companions census entry, whose
       value changes from blocked to derived. */
    '2026-08-20-companion-model.sql': [
      "      'companions', 'blocked:no_server_pet_model')",
    ],
    '2026-08-15-intent-key-hygiene.sql': [
      // C3: the replay lookup and its comparison also read `slot`.
      '  select result, intent into v_prev, v_prev_intent from public.player_intents',
      '    if v_prev_intent is distinct from v_this_intent then',
      "        jsonb_build_object('stored', v_prev_intent, 'sent', v_this_intent));",
      // C1: step (5) becomes a branch — release on version_conflict, else store.
      '  update public.player_intents',
      "     set result = case when coalesce(v_out->>'ok','false') = 'true'",
      "                       then jsonb_build_object('ok', true)",
      '                       else v_out end',
      '   where user_id = v_uid and intent_id = p_intent_id;',
    ],
    '2026-08-15-tool-carry.sql': [
      // c_delta_keys gains 'tool_carry' on its last line.
      "    'farm','progress','progress_claim','journal'];",
    ],
    '2026-08-15-gem-daily-budget.sql': [
      // The budget call gains a sixth argument…
      '    v_bud := public.hr_day_budget_check(v_uid, v_slot, v_gold_in, v_xp_in, v_qty_in);',
      // …and the ledger insert gains gems_in, in both its column and value list.
      '      (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)',
      '       v_gold_in, v_xp_in, v_qty_in,',
    ],
    /* ── Phase 0, live settlement. TWO replacements, both named. Everything
       else in this link is an insertion (the declares, the (4a-iii) validation
       block, two lines in the UPDATE's CASE, the post-state void).
         · c_delta_keys' terminator, which gains 'fight'.
         · step (5)'s intent-key release predicate, which widens from the single
           literal 'version_conflict' to `any (c_release_codes)` — Security F3,
           2026-08-16: a bad_fight_hp rejection moves neither the watermark nor
           the version, so the accrual engine re-derives a byte-identical key
           and replays the stored rejection for up to 25 hours. The long comment
           block above that branch is UNCHANGED and correctly not listed.
       A third removal here would be a silent regression. */
    /* ── SLICE 7, THE HONEST RESTATEMENT. Not one derivation but forty-four:
       this body is workers.sql's PLUS every anchored patch thirteen later files
       spliced into it, read back with pg_get_functiondef at chain end. The
       remarkable — and load-bearing — result is that only TWO of workers.sql's
       lines did not survive, and both are ARRAY TERMINATORS that later files
       extended rather than rules anybody dropped:
         · c_delta_keys' terminator, which gained 'rested_xp'/'rested_at' and
           then eleven more keys (buff_apply, hearthfind, consec_falls,
           last_away_receipt, recovering_until, deaths, …).
         · c_release_codes' 'version_conflict' line, which was reflowed when the
           list grew past one line.
       A THIRD removal here would mean the restatement lost a rule, which is the
       one thing a restatement must never do and the reason this chain grades it
       at all. The migration's own §3(a) is the behavioural half of the same
       question, with one derived section-unique marker per section. */
    '2026-09-14-hr-apply-restatement.sql': [
      "    'workers', 'workers_accrued_to'];",
      "    'version_conflict',",
    ],
    '2026-08-17-fight-carry.sql': [
      "    'tool_carry'];",
      "     and v_out->>'error' = 'version_conflict' then",
    ],

    /* ── b366, Phase 2 — ONE declared replacement, and it is the terminator of
       the c_release_codes array literal. Everything else in this link is
       INSERTION: the comment block explaining why the equip block's refusals
       belong on the list, and the five new codes.

       ⚠ THE ONE THING THIS LINK MUST NOT DO IS SHORTEN THE LIST. A patch that
         REPLACED the array instead of extending it would drop
         'unknown_skill' / 'unknown_item' / 'unknown_activity' and bring the
         b361 accrual-key brick back through the fix for it — so the migration's
         own §3(b) reads the landed literal and asserts all thirteen codes by
         name, and this entry pins the fact that exactly one line changed. */
    '2026-08-18-equip-release-codes.sql': [
      "    'unknown_skill', 'unknown_item', 'unknown_activity'];",
    ],

    /* ── b370 — the permanent fix for the `unknown_skill` incident. THREE
       declared removals, and they are the whole of the old XP write: the
       UPDATE, its WHERE, and the row-count read. Everything else in this link
       is INSERTION — the comment block, the true-unknown check against
       hr_skills, and the upsert.

       ⚠ WHAT SURVIVES VERBATIM AND IS THEREFORE CORRECTLY *NOT* LISTED is the
         `perform public.hr_reject('unknown_skill', …)` call and its closing
         `end if;`. The code is still raised — for a genuinely stale catalogue
         instead of for a missing row — and a FIFTH removal here would mean it
         stopped being raised at all, i.e. a client string could mint a
         player_skills row, because there is no FK from player_skills.skill_id
         to hr_skills. The guard predicate above it changes (`if v_rows <> 1
         then` -> `if not exists (select 1 from public.hr_skills …) then`), so
         the old line is a real removal and is listed. */
    '2026-08-18-skill-row-upsert.sql': [
      '        update public.player_skills set xp = xp + v_n',
      '          where user_id = v_uid and slot = v_slot and skill_id = k;',
      '        get diagnostics v_rows = row_count;',
      '        if v_rows <> 1 then',
    ],

    /* ── ELEMENTS/ENCHANTING v1 — FOUR declared replacements in hr_apply, and
       every one is a terminator or a condition that GAINS a term. Everything
       else in this link is INSERTION: the v_enchant_el declare, the whole
       enchant block before BANK CAP, and the extended comment. A fifth removal
       would be a silent regression.
         · c_delta_keys' terminator gains 'enchant'.
         · the §S5 stamp condition gains `or p_delta ? 'enchant'` (so an enchant
           closes the accrual window — the collect-before-enchant order).
         · c_ledger_kinds' terminator gains 'enchant' (journal.kind:'enchant').
         · c_release_codes' terminator gains 'bad_enchant' (shape refusal, like
           bad_equip; insufficient_item stays OFF — the ownership check). */
    '2026-08-18-enchant.sql': [
      "    'fight'];",
      "    if p_delta ? 'equip' or p_delta ? 'activity' then",
      "    'quest','equip','admin','iap','clan','raid'];",
      "    'too_many_equip_ops'];",
    ],

    /* ── worker-settlement slice — TWO declared replacements in hr_apply, and
       both are array terminators that GAIN a term. Everything else in this link
       is INSERTION: the c_max_worker_ops declare, the whole (4a-iv) worker
       validation block before the daily budget, and the workers_accrued_to line
       in the UPDATE's SET clause. A third removal would be a silent regression.
         · c_delta_keys' terminator gains 'workers' + 'workers_accrued_to'.
         · c_ledger_kinds' terminator gains 'worker' (journal.kind:'worker'). */
    '2026-08-25-workers.sql': [
      "    'enchant'];",
      "    'quest','equip','admin','iap','clan','raid','enchant'];",
    ],

    /* ── hr_rate_gate's two HISTORIC links ────────────────────────────────
       Both removals are cosmetic and both are REAL: they are what a human
       retyping a 40-line body does, and they are exactly why this check now
       covers the gate. Declared rather than normalised away — a whitespace-
       insensitive comparison would also stop seeing a limit changed from 30 to
       3,000 by an editor's re-indent, and the point of the check is that a line
       which changed at all is a line somebody has to account for. */
    '2026-08-15-activity-intent.sql': [
      // The `accrue` arm was re-ALIGNED (one space -> three) when the `activity`
      // arm was added under it. Same limit, same window, same bucket.
      "    when 'accrue' then v_limit := 30; v_window := interval '1 minute';",
    ],
    '2026-08-15-gold-intents.sql': [
      // Prose only: "Server-owned, both of them" -> "all of them", once the
      // second bucket became a third.
      '  -- THE ALLOWLIST AND THE LIMITS. Server-owned, both of them. An unknown bucket',
    ],
    /* SERVER-PERF: the counter KEY is v_key (per hero for `accrue`), so the two
       lines that named the counter by p_bucket change; the limit, the window,
       the bucket arms and the sampled record's p_bucket intent are untouched. */
    '2027-01-01-server-perf.sql': [
      '  if public.hr_rate_ok(p_user, p_bucket, v_limit, v_window) then',
      '  v_weight := public.hr_rate_sample_weight(public.hr_rate_over(p_user, p_bucket) - v_limit);',
    ],

    /* ── hr_assert_grant_hygiene's ONE replacing link (b354, Security C3) ──
       The first two links are pure insertions (allowlist entries), which is why
       this chain had an empty list until now. Check (4) could not be widened by
       insertion: it is a single SELECT whose WHERE clause IS the rule, and the
       new rule is a UNION of two populations — the historical
       TRUNCATE/REFERENCES/TRIGGER scan, plus "a client write grant on a table
       with RLS on and NO write policy", minus hr_client_write_baseline. These
       four lines are that SELECT. A fifth removal is a silent regression. */
    '2026-08-16-client-write-grant-sweep.sql': [
      "  select coalesce(jsonb_agg(distinct table_name), '[]'::jsonb) into v_client_trunc",
      '    from information_schema.role_table_grants',
      "   where table_schema = 'public' and grantee in ('anon','authenticated','PUBLIC')",
      "     and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER');",
    ],

    /* ── hr_assert_grant_hygiene's SECOND replacing link (b350, Security batch 5)
       — THE DETECTOR TAKEOVER. Batch 1 could only widen the VERB LIST; it stayed
       on information_schema, which reports SQL-standard privileges (no MAINTAIN)
       and omits matviews. Batch 5 replaces the whole two-arm SELECT with a
       has_table_privilege query over pg_class. The fifteen lines below are batch
       1's information_schema query; the shared lines (`select coalesce(... into
       v_client_trunc from (`, `union all`, `and c.relrowsecurity`, `) x;`)
       survive into the new body and are correctly NOT listed. A sixteenth removal
       would be a silent regression. */
    '2026-08-16-client-write-grant-sweep-5.sql': [
      '    select table_name as g',
      '      from information_schema.role_table_grants',
      "     where table_schema = 'public' and grantee in ('anon','authenticated','PUBLIC')",
      "       and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')",
      "    select g.table_name || ':' || g.grantee || ':' || g.privilege_type",
      '      from information_schema.role_table_grants g',
      '      join pg_class c on c.relname = g.table_name',
      "                     and c.relnamespace = 'public'::regnamespace",
      "     where g.table_schema = 'public' and g.grantee in ('anon','authenticated','PUBLIC')",
      "       and g.privilege_type in ('INSERT','UPDATE','DELETE')",
      '       and not exists (select 1 from pg_policies p',
      "                        where p.schemaname = 'public' and p.tablename = g.table_name",
      "                          and p.cmd in ('INSERT','UPDATE','DELETE','ALL'))",
      '       and not exists (select 1 from public.hr_client_write_baseline b',
      '                        where b.table_name = g.table_name and b.grantee = g.grantee)',
    ],

    /* ── market v2, link 5 (Security M7), rebased onto batch 5's body ────────
       An insertion (three engine grants at the head of c_engine_allow) PLUS one
       removal: the stale `market_expire(integer)` entry, whose function was
       renamed hr_market_expire and is asserted NOT engine-holdable. Its comment
       line and its entry line are these two declared removals; anything else this
       link drops is a silent regression. */
    '2026-08-17-market-v2.sql': [
      '    -- writes, but only the "return the lapsed seller\'s own goods" path, capped at 200',
      "    'market_expire(integer)',",
    ],
    /* link 30: hr_market_pieces took a Trait and a lowest rank, so its entry names another signature */
    '1550-market-trait-filter.sql': ["    'hr_market_pieces(uuid,integer,text,text,text,integer)',"],
  };

  /* ── PER-FUNCTION DECLARED REMOVALS ──────────────────────────────────────
     The flat map above is keyed by successor filename and worked while no file
     restated two chained bodies. hr_state_of breaks that: 2026-08-15-tool-carry,
     2026-08-17-fight-carry AND 2026-08-18-enchant each restate BOTH hr_apply and
     hr_state_of, so the SAME filename has DIFFERENT removals in the two chains.
     A flat entry would report the hr_apply removals as "unused" against the
     hr_state_of body (and vice versa). So hr_state_of gets its own map, and the
     lookup below prefers a per-fn map when one exists for SPEC.fn — the flat map
     is then hr_apply's/hr_rate_gate's/… as before, untouched. */
  const DECLARED_REMOVALS_BY_FN = {
    hr_state_of: {
      '2026-10-22-hunt-sessions-delete-away.sql': DELETE_AWAY_REMOVALS.HR_STATE_OF,
      '2026-10-27-core-bodies.sql': CORE_BODIES_REMOVALS.HR_STATE_OF,
      '2026-11-27-account-depot.sql': ACCOUNT_DEPOT_REMOVALS.HR_STATE_OF,
      '2026-12-15-account-gold.sql': ACCOUNT_GOLD_REMOVALS.HR_STATE_OF,
      '2027-01-18-dead-surfaces-cut.sql': DEAD_SURFACES_REMOVALS.HR_STATE_OF,
      '1032-approved-cuts.sql': APPROVED_CUTS_REMOVALS.HR_STATE_OF,
      /* auto-eat inserts the three auto_eat_* keys after `accrued_to` — so the
         `accrued_to)` terminator gains a comma (a real line change), and the
         "server clock" and "BOUNDED (RL4)" comment blocks were reflowed/moved as
         the object grew. All comments or a terminator; nothing structural. */
      '2026-08-15-auto-eat.sql': [
        '    -- The server clock, so the client renders countdowns without ever',
        '    -- consulting its own.',
        "      'active_since', v_st.active_since, 'accrued_to', v_st.accrued_to),",
        '    -- BOUNDED (reliability RL4). Revision 2 read every player_progress row a',
        '    -- character had ever accumulated, on every session start, with no filter',
        '    -- and no limit — and player_progress mints a permanent row per counter per',
        '    -- PERIOD. At 6 dailies that is +2,190 rows/player/year that this query',
        '    -- would keep dragging across the wire forever.',
        '    --   • period rows are filtered to the SAME window hr_progress_prune keeps',
        "    --     (31 days), so the read and the retention policy cannot disagree;",
        "    --   • permanent rows (period_key = '') are unfiltered — they are bounded by",
        '    --     content, and dropping one would hide a completed quest;',
        '    --   • a hard LIMIT is the backstop, and `progress_truncated` tells the',
        '    --     client the truth instead of silently shortening its world.',
      ],
      // tool-carry inserts `tool_carry` after the auto_eat block — the last
      // auto_eat key's terminator gains a comma.
      '2026-08-15-tool-carry.sql': [
        "      'auto_eat_pct', v_st.auto_eat_pct),",
      ],
      // fight-carry inserts `fight` after tool_carry — that terminator gains a comma.
      '2026-08-17-fight-carry.sql': [
        "      'tool_carry', v_st.tool_carry),",
      ],
      // ELEMENTS v1 inserts `enchant` after `equipment` — the equipment lines are
      // preserved verbatim, so this link removes NOTHING. An empty list is the
      // strongest form: nothing of fight-carry's hr_state_of may go.
      '2026-08-18-enchant.sql': [],
      /* live-progress Slices 2+3 inserts the streak fields directly after the
         `fight` projection, so the `'fight', v_st.fight)` terminator gains the
         two streak keys — that ONE line changes (`),` -> `,`). The two
         prefix-exclusion patches are pure insertions into the progress subquery.
         So this link removes exactly the old fight terminator; anything else it
         drops is a silent regression (e.g. the `fight` projection vanishing). */
      '2026-08-21-streak-state.sql': [
        "      'fight', v_st.fight),",
      ],
      /* inventory-flip Step B1 inserts `inventory_complete` directly after the
         `total_level` field, so the `total_level` terminator gains a trailing
         comma — that ONE line changes. Everything else (the whole streak/enchant/
         fight/exclusion body) is carried verbatim; anything else it drops is a
         silent regression. */
      '2026-08-24-inventory-complete.sql': [
        "    'total_level', public.hr_total_level(p_user, v_st.slot)",
      ],
      /* worker-settlement slice ANDs a THIRD ARM onto inventory_complete. The
         pointer `(case…end)` is already a parenthesised boolean, so the third arm
         is appended with ` and (…)` — no line changes. The crew-watermark
         projection and the crew array are likewise pure insertions. An empty list
         is the strongest form: nothing of the inventory-complete body may go. */
      '2026-08-25-workers.sql': [],
      /* Bounty-Marks record inserts `'marks', v_st.marks,` on its OWN new line
         directly after the `'gems', v_st.gems,` line (which already ends in a comma
         and is carried verbatim). Pure insertion — an empty list is the strongest
         form: nothing of the workers body may go. */
      '2026-08-26-marks-record.sql': [],
      /* ── SLICE 7, THE HONEST RESTATEMENT. Not one derivation but twenty-four:
         this body is marks-record's PLUS every anchored patch twenty-three later
         files spliced into it, read back with pg_get_functiondef at chain end
         (144 lines -> 782). THREE of marks-record's lines did not survive, and
         all three are jsonb_build_object TERMINATORS that later files EXTENDED —
         not one rule anybody dropped:
           · the `streak_day_key` terminator, which gained combat_style and the
             thirteen state keys after it (`),` -> `,`);
           · the worker object's `xp`/`acc_ms` terminator, which gained
             `hired_at` (2026-09-12-worker-hired-at-projection.sql, the 24h
             first-hire backlog fix);
           · the farm plot's `planted_at`/`watered_at` terminator, which gained
             the FULL `waterings` array (Q-5, 2026-09-06-state-of-farm-projection).

         ⚠ A FOURTH REMOVAL HERE MEANS THE RESTATEMENT LOST A PROJECTION, and the
           one this chain was built for is `fight`: the accrual window carries the
           in-progress monster's HP in state.fight, so a restatement that dropped
           it would start every window with a fresh monster at full HP and no
           self-check in the file would notice. `'fight', v_st.fight,` and the
           streak / crew / waterings / inventory_complete lines are carried
           verbatim and are therefore correctly NOT listed. */
      '2026-09-14-hr-state-of-restatement.sql': [
        "      'streak_day_key', v_st.streak_day_key),",
        "                                          'xp', xp, 'acc_ms', acc_ms)",
        "                                          'planted_at', planted_at, 'watered_at', watered_at)",
      ],
      /* THE ACCOUNT WALLET. Its body is the CHAIN-END text (pg_get_functiondef
         after every file in the apply order — md5 888304fc, measured equal on
         production 2026-10-11) plus the wallet read, so it carries what the
         ANCHORED patches after 09-14 changed, which this static chain never saw.
         Six replaced lines, every one accounted for:
           · the banner, which gains the second restatement's note;
           · the gems and hearth_tokens scalars, now read from account_wallet
             (`coalesce(v_w.gems, 0)` / `coalesce(v_w.hearth_tokens, 0)`);
           · the companion projection's two terminators, extended by
             2026-10-12-companion-xp-frac.sql's anchored patch (live since);
           · `end ` — 09-14 closes as `end \n$$;`, this file as `end $$;`. */
      '2026-10-19-account-wallet.sql': [
        '-- hr_state_of restated 2026-09-14 (2026-09-14-hr-state-of-restatement.sql) — chain depth 0.',
        "      'slot', v_st.slot, 'gold', v_st.gold, 'gems', v_st.gems,",
        "      'hearth_tokens', v_st.hearth_tokens,",
        "               'xp', xp, 'level', public.hr_level_from_xp(xp)))",
        "           and pp.key like 'companion_xp:%'), '{}'::jsonb)),",
        'end ',
      ],
    },
  };

  let chainOk = true;
  for (let k = 1; k < SPEC.chain.length; k++) {
    const from = SPEC.chain[k - 1];
    const to = SPEC.chain[k];
    const a = applyBody(from);
    const b = applyBody(to);
    if (!a || !b) {
      fail(`${SPEC.fn} derivation: cannot extract the body from ${!a ? from : to} — has the shape changed?`);
      chainOk = false;
      continue;
    }
    const have = new Map();
    for (const line of b.split('\n')) have.set(line, (have.get(line) || 0) + 1);
    const removed = [];
    for (const line of a.split('\n')) {
      const c = have.get(line) || 0;
      if (c > 0) have.set(line, c - 1);
      else removed.push(line);
    }
    const perFn = DECLARED_REMOVALS_BY_FN[SPEC.fn];
    const declared = perFn ? (perFn[to] || []) : (DECLARED_REMOVALS[to] || []);
    const undeclared = removed.filter((l) => !declared.includes(l));
    const unused = declared.filter((l) => !removed.includes(l));
    if (undeclared.length) {
      chainOk = false;
      fail(`${to}: its ${SPEC.fn} DROPS ${undeclared.length} line(s) of ${from}'s body that it does not `
         + 'declare. A restatement that loses a line loses whatever that line was defending, and the '
         + 'migration\'s own §0 can only check the terms somebody remembered to list. First:\n'
         + undeclared.slice(0, 3).map((l) => `            ${JSON.stringify(l)}`).join('\n'));
    }
    if (unused.length) {
      chainOk = false;
      fail(`${to}: DECLARED_REMOVALS lists ${unused.length} line(s) that are not actually removed from `
         + `${from}'s body — the anchor moved, so this list is documenting a derivation that no longer `
         + 'happened. First: ' + JSON.stringify(unused[0]));
    }
    if (!undeclared.length && !unused.length) {
      pass(`${to}: ${SPEC.fn} is ${from}'s body + insertions, with ${declared.length} declared replacement(s)`);
    }
  }

  // ONE LAST TOUCHER, and the apply order must agree with this file about who it
  // is. Two lists that disagree is exactly the clan_members "join as self"
  // defect: filename order installs the wrong one and every self-check passes.
  const last = SPEC.chain[SPEC.chain.length - 1];
  const DEF_RE = new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.${SPEC.fn}\\s*\\(`, 'i');
  const definers = [...sources.entries()]
    .filter(([, sql]) => DEF_RE.test(stripComments(sql)))
    .map(([f]) => f).sort();
  if (definers.join('|') !== [...SPEC.chain].sort().join('|')) {
    fail(`the files that replace ${SPEC.fn} are [${definers.join(', ')}] but ${SPEC.chainName} says `
       + `[${[...SPEC.chain].sort().join(', ')}]. A file that restates ${SPEC.fn} and is not in the `
       + 'chain is a body nobody has proven is derived from the one it replaces.');
    chainOk = false;
  }
  {
    const order = loadApplyOrder(ROOT).order;
    const positions = SPEC.chain.map((f) => order.indexOf(f));
    if (positions.some((p) => p < 0)) {
      fail(`a ${SPEC.fn} file is missing from the apply order's chain (supabase/migration-notes): `
         + SPEC.chain.filter((_, i) => positions[i] < 0).join(', '));
      chainOk = false;
    } else if (Math.max(...positions) !== order.indexOf(last)) {
      fail(`${last} is the last file in ${SPEC.chainName} but the apply order applies another `
         + `${SPEC.fn} file AFTER it. Whichever applies last wins, and it would silently delete this `
         + "one's change while every self-check still passed.");
      chainOk = false;
    } else if (chainOk) {
      pass(`${last} is the last toucher of ${SPEC.fn}, in this file and in the apply order`);
    }
  }
}
}

// ── PART 1f-iii — NO MIGRATION MAY MAKE A LEVEL UNLOCK ADDITIVE ─────────
// `kind='unlock'` is deliberately ABSENT from hr_apply's progress allowlist.
// That absence is the entire mechanism by which a room rung cannot be climbed
// by the additive `value = value + add` merge — buying the 500-gold Hearthstone
// twice would otherwise yield room:kitchen = 2, i.e. the 2,000-gold Iron Stove
// for 1,000 gold.
//
// It is an ABSENCE, and an absence has no self-check anywhere: a future
// hr_apply revision that widened the list would pass its own §0, pass every
// grant lint, and pass the derivation chain above (widening a list is an
// insertion, not a removal). So the guard is here, static, over every migration
// in the tree.
//
// ⚠ SCOPED TO THE PROGRESS-KIND LIST, not to the word 'unlock' anywhere — the
//   artisan model's own files contain that word hundreds of times. The anchor
//   is hr_apply's literal kind list, which PART 1f-ii already proves is
//   carried verbatim from link to link.
// (Inherited from the parked economy-substrate branch, which wrote this lint
//  first; re-derived here against the current chain.)
say('── the progress-kind allowlist (a level unlock must stay unwritable by hr_apply)');
{
  const KIND_LIST = /not\s+in\s*\n?\s*\(\s*'quest'[^)]*\)/g;
  let sawOne = false;
  for (const [file, sql] of sources.entries()) {
    if (!/create\s+or\s+replace\s+function\s+public\.hr_apply\s*\(/i.test(stripComments(sql))) continue;
    const lists = stripComments(sql.replace(/\r\n/g, '\n')).match(KIND_LIST) || [];
    if (!lists.length) {
      fail(`${file} restates hr_apply but its progress-kind allowlist could not be located. The `
         + 'anchor moved, so this lint is now blind on the one file it exists to grade.');
      continue;
    }
    for (const list of lists) {
      sawOne = true;
      if (/'unlock'/.test(list)) {
        fail(`${file} ADDS 'unlock' to hr_apply's progress-kind allowlist: ${list.replace(/\s+/g, ' ')}\n`
           + '    Its merge is `value = value + add`, so every room rung and property tier becomes '
           + 'additive — two cheap rungs buy an expensive one. If a MAX-merged write through '
           + 'hr_apply is genuinely needed, add a SEPARATE delta key with its own merge; do not '
           + 'widen the additive one.');
      }
      if (!/'flag'/.test(list)) {
        fail(`${file} REMOVES 'flag' from hr_apply's progress-kind allowlist: ${list.replace(/\s+/g, ' ')}\n`
           + '    unlockedRecipes is stored as a flag row precisely so the accrual engine can grant '
           + 'a recipe scroll its own drop roll produced. Without it the artisan gate can never '
           + 'open server-side.');
      }
    }
  }
  /* The lint's own control: if it stopped finding ANY kind list, every check
     above passes vacuously on a tree where hr_apply's allowlist says anything
     at all. Four files restate hr_apply today. */
  if (!sawOne) {
    fail('the progress-kind allowlist lint found NO kind list in any hr_apply file — it is blind, '
       + 'and a blind lint reports a clean bill on a broken tree.');
  } else {
    pass("no migration adds 'unlock' to (or removes 'flag' from) hr_apply's progress kinds");
  }
}

// ── PART 1g — EVERY CURRENCY THE ENGINE CAN WRITE HAS A DAILY CEILING ────
// Security's ruling, 2026-08-15, after the gem finding: "A delta key the engine
// can write must have both a per-call clamp and a per-day ledger-derived ceiling
// before the first intent that writes it ships. If a currency has no `*_in`
// column on player_ledger and no dimension in hr_day_budget_limits(), no intent
// may put it in a delta."
//
// The finding it came from: gems had a 100,000/call clamp and NO daily ceiling,
// so a probe minted 1,200,000 gems in 12 calls with zero refusals while the
// byte-identical gold loop was refused at call 6. One dimension was missing.
// Nobody noticed because nothing anywhere related the delta-key list to the
// budget-dimension list — so this lint relates them, by name.
//
// It is deliberately a CLASSIFICATION rather than a heuristic: every key in
// hr_apply's c_delta_keys must be classified below, and an UNCLASSIFIED key
// fails the build. That is the property that matters — a new delta key cannot
// ship without somebody deciding, in writing, whether it moves value.
say('── every currency delta key has a per-call clamp AND a daily ceiling (Security 2026-08-15)');
{
  const LAST = HR_APPLY_CHAIN[HR_APPLY_CHAIN.length - 1];
  const applySql = (sources.get(LAST) || '').replace(/\r\n/g, '\n');

  // key -> [class, note]. 'currency' means "a scalar balance hr_apply adds to";
  // those need the full treatment. Everything else states WHY it does not.
  const DELTA_KEY_CLASS = {
    gold:  ['currency', 'the economy'],
    gems:  ['currency', 'premium; b351 — the ruling that produced this lint'],
    xp:    ['budgeted', 'not a balance but ledger-budgeted as `xp` (per-skill clamp)'],
    items: ['budgeted', 'not a balance but ledger-budgeted as `qty` (per-item clamp)'],
    hp:    ['bounded',  'clamped into [0, max_hp] by the UPDATE itself; not tradeable, not rankable'],
    equip: ['conserved', 'a TRANSFER between player_inventory and player_equipment; totals conserved'],
    activity: ['pointer', 'names an activity; validated against hr_activities + the skill gate'],
    accrued_to: ['clock', 'clamped into [old, now()] by the server; never a value'],
    progress: ['bounded', 'kind allowlisted, add clamped, "claimed" unreachable'],
    progress_claim: ['bounded', 'requires an already-done row; row_count is the check'],
    journal: ['metadata', 'kind allowlisted, intent is a label'],
    tool_carry: ['bounded', 'b348 — an ABSOLUTE fraction per skill, range-refused in hr_apply'],
    /* ── THE KEYS THE RESTATEMENT BRINGS ONTO THIS LIST. Every one was already
       live; none had ever reached this classification, because the chain's last
       link was workers.sql and these arrived by anchored patch. Each is stated
       here because the rule is that somebody decides IN WRITING whether a key
       moves value — not that the key is new. */
    buff_apply: ['pointer', 'names ONE item; the type, magnitude, duration and expiry are resolved '
      + 'server-side from hr_item_buffs and now(). An object carrying any other key is refused '
      + 'bad_buff_shape, and the buff must be PAID for in the same delta (buff_not_paid)'],
    hearthfind: ['pointer', 'names an item; the trophy, its legitimacy, the pairing, the day count '
      + 'and the instant are all re-derived from hr_hearthfind_items/_sources. At most one per '
      + 'apply, three per character per UTC day, and it cannot be minted through `items`'],
    /* LANE C2 (2026-10-22-hunt-sessions-delete-away.sql): consec_falls and
       last_away_receipt left hr_apply with the Retreat and the away receipt.
       xp_frac and companion_xp_frac reached THIS list then, not when they went
       live — they arrived by anchored patch, invisible to a static chain whose
       last link was the 09-14 restatement. */
    xp_frac: ['bounded', '2026-10-09 — an ABSOLUTE per-skill remainder in [0,1), the tool_carry '
      + 'shape; range-refused (bad_xp_frac), at most c_max_carry_skills keys. It moves no balance: '
      + 'a whole XP point only ever reaches player_skills through the clamped, budgeted `xp` key'],
    companion_xp_frac: ['bounded', '2026-10-12 — the equipped companion remainder in [0,1), the xp_frac '
      + 'shape; range-refused, keyed to an equipped companion only. Moves no balance'],
    /* THE CORE REBUILD (2026-10-27-core-bodies.sql; classified 2026-11-10, two weeks late: this file
       ran nowhere). recovering_until left hr_apply with the knockout. level_xp arrived: the character's
       Level XP, additive and RANKED, so it is stated plainly that it is NOT ledger-budgeted. Its three
       bounds are all in that file: a non-negative integer no larger than c_max_xp_delta per call
       (xp_clamp); refused level_xp_outside_hunt unless hr_hunt_apply_member set hr.hunt_session; and
       that wrapper refuses value_over above the journalled kills x the ground's best per-kill XP.
       Whether a ranked key also wants a daily dimension is the Early Access Security review's call. */
    level_xp: ['bounded', '2026-10-27 — Level XP, monotonic. Per-call clamp c_max_xp_delta, the hunt settle '
      + 'only (level_xp_outside_hunt), and at most kills x the catalogue per-kill XP (value_over in '
      + 'hr_hunt_apply_member). No *_in column and no daily dimension: flagged for the EA Security review'],
    deaths: ['metadata', 'rev. 2 N3 — an array of server-derived death records fanned out to one '
      + 'ledger row each. Audit only: the rows carry no gold_in/xp_in/qty_in, so they enter no '
      + 'conservation sum and there is nothing here to clamp, only to refuse'],
    /* Two keys the splices since core-bodies added, read by this lint from 2026-11-21 (1040-rested-bank-cut.sql restates
       the chain end, so the LAST link is the body production runs again). Neither moves a balance. */
    active_left: ['bounded', '2026-12-01 bench count / 1026 job counts: a stored job\'s count, only ever counted DOWN on an '
      + 'accrual of the hero\'s own gathering or bench pointer (never above the stored value); moves no balance'],
    /* (bench_tax, the bench tax's count of a window's crafts, left hr_apply with the bench: 1079-one-town-work-cut.sql) */
    /* Phase 0, live settlement. NOT a currency and NOT budgeted, and here is the
       one line the lint demands. `fight` is an ABSOLUTE checkpoint of the fight
       in flight — `{monster, hp, kills}` — and it moves no balance: no gold, no
       item, no XP, nothing tradeable, rankable or contributable. What it CAN do
       is change how much a LATER window pays, which is why its bound is a
       re-derivation rather than a clamp: `hp` must be an integer in
       [1, hr_activities.max_hp] for the monster it names, looked up server-side
       under the row lock, and it is REFUSED rather than clamped when it is not.
       An activity change voids the whole thing unconditionally, so the largest
       value a forged one could be worth is one fight's worth of damage on the
       target the character is ALREADY on — bounded by the monster's own HP.
       Reviewed against Security's 2026-08-15 rule and deliberately not given a
       ledger dimension: there is no quantity here to sum. */
    fight: ['bounded', 'Phase 0 — an ABSOLUTE fight checkpoint; hp re-derived against '
      + 'hr_activities.max_hp and refused out of range; voided by any activity change; moves no '
      + 'balance, so no *_in column and no daily dimension'],
    /* ELEMENTS/ENCHANTING v1. NOT a currency and NOT budgeted, and here is the
       one line the lint demands. The `enchant` key does two things, neither of
       which moves a tradeable/rankable/contributable balance:
         · it DEBITS exactly ONE rune from the player's OWN player_inventory —
           the ownership check, bounded at 1 per call and impossible to mint
           (it can only destroy the player's own item), so it needs no per-call
           clamp, no *_in ledger column and no daily dimension: there is no
           quantity to sum and no way to gain from it. NOT routed through the
           budgeted `items` key precisely because it is a fixed-one consumption,
           not a client-named quantity.
         · it SETS an ABSOLUTE element string (player_state.enchant[slot]),
           RESOLVED server-side from hr_runes under the row lock — never a client
           value. Like `fight`, what it can change is how much a LATER window
           pays (the weapon's element vs the monster's weakness), which is
           bounded by the accrual engine's own caps, not by this key.
       Reviewed against Security's 2026-08-15 rule and deliberately given no
       ledger dimension. */
    enchant: ['bounded', 'ELEMENTS v1 — debits exactly ONE owned rune (bounded, the ownership '
      + 'check, cannot mint) and sets an ABSOLUTE element resolved server-side from hr_runes; moves '
      + 'no tradeable/rankable balance, so no *_in column and no daily dimension'],
    /* worker-settlement slice. NEITHER key moves a tradeable/rankable balance,
       and here are the one-liners the lint demands:
         · `workers` credits PER-WORKER xp into player_workers.xp — a private
           efficiency multiplier internal to worker production, NOT player xp and
           NOT a player_skills row. Each uid is re-validated against the caller's
           OWN crew; each op is clamped per-worker at c_max_xp_delta (same clamp as
           a player-skill op). It is not tradeable/rankable/contributable, so it
           needs no *_in column and no daily dimension. The worker OUTPUT (items)
           does NOT ride this key — it rides the budgeted `items` map, which stamps
           qty_in and is counted against the day budget, so the economic effect IS
           budgeted; only the private xp lives here.
         · `workers_accrued_to` is a CLOCK, exactly like `accrued_to`: the crew's
           own watermark, set to now() server-side on presence (the value is
           ignored), never a balance. */
    workers: ['bounded', 'per-worker xp into player_workers.xp (private efficiency multiplier, uid '
      + 'validated against the caller own crew, clamped at c_max_xp_delta); worker OUTPUT rides the '
      + 'budgeted `items` key, so this xp moves no tradeable/rankable balance — no *_in column, no daily dimension'],
    workers_accrued_to: ['clock', 'the crew watermark; set to now() server-side on presence, never a value'],
    /* 1059-company-trades.sql (WORK-DAY), read by this lint from 2026-11-27 (1075-work-blocks-midnight.sql restates the chain end,
       so the LAST link is the body production runs again). */
    work_to: ['clock', '1059 work day: the instant a town window\'s work ended, engine output only, held into [old watermark, the '
      + 'new watermark] and refused bad_delta unless an instant beside an accrual; it can only SHORTEN what a window spends of the '
      + 'hero\'s day, never pay more (payment is the window\'s own budgeted keys)'],
  };

  const m = applySql.match(/c_delta_keys constant text\[\] := array\[([\s\S]*?)\];/);
  if (!m) {
    fail(`could not read c_delta_keys out of ${LAST} — this lint would be vacuous, which is the `
       + 'always-null-probe failure the whole SQL tier is organised around.');
  } else {
    const keys = [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
    if (keys.length < 5) {
      fail(`c_delta_keys parsed to ${keys.length} key(s) — the parser has stopped matching reality`);
    }
    const unclassified = keys.filter((k) => !DELTA_KEY_CLASS[k]);
    const stale = Object.keys(DELTA_KEY_CLASS).filter((k) => !keys.includes(k));
    for (const k of unclassified) {
      fail(`hr_apply accepts the delta key "${k}" and DELTA_KEY_CLASS in tests/run-sql-tests.mjs does `
         + 'not classify it. If it moves a balance, it needs a per-call clamp, a `*_in` column on '
         + 'player_ledger stamped by hr_apply, and a dimension in hr_day_budget_limits() — all three, '
         + 'before the first intent that writes it ships (Security, 2026-08-15). If it does not, say '
         + 'so here in one line.');
    }
    for (const k of stale) {
      fail(`DELTA_KEY_CLASS classifies "${k}" but hr_apply no longer accepts it — a stale entry means `
         + 'this lint is describing a contract that has moved.');
    }

    /* The currencies, in full.

       ⚠ THE DIMENSIONS ARE READ FROM WHOEVER DECLARES THEM LAST, NOT FROM THE
         hr_apply FILE. This used to be `const budgetSql = applySql` with the
         comment "§2 of the same file declares the limits", which was true when
         2026-08-15-gem-daily-budget.sql was last of BOTH — and it was already
         only true by luck: 2026-08-16-day-budget-artisan.sql took over
         hr_day_budget_limits months before anything took over hr_apply, and
         this lint kept passing because gem-daily-budget's now-superseded copy
         still contained the text. It went red the moment a file restated
         hr_apply without also restating the budget, reporting "gold has NO
         DIMENSION" about a ceiling that is live and correct — a lint that
         answers a question about file B by reading file A. Now it walks the
         apply order and takes the LAST file that actually declares the
         function, which is the same last-toucher discipline PART 1f-ii
         enforces. */
    const budgetSql = await (async () => {
      const order = loadApplyOrder(ROOT).order;
      let last = '';
      for (const f of order) {
        let sql = sources.get(f);
        if (sql === undefined) { try { sql = await readFile(MIG(f), 'utf8'); } catch { continue; } }
        if (/create or replace function public\.hr_day_budget_limits/.test(sql)) last = sql;
      }
      if (!last) {
        fail('no file in the apply order declares hr_day_budget_limits — this lint would report every '
           + 'currency as unbudgeted, which is the always-null-probe failure inverted');
      }
      return last;
    })();
    for (const k of keys.filter((x) => (DELTA_KEY_CLASS[x] || [])[0] === 'currency')) {
      const col = `${k}_in`;
      const clamp = new RegExp(`c_max_${k.replace(/s$/, '')}_delta\\s+constant bigint`);
      /* BOTH halves of the INSERT, inside the one statement. The column list
         alone is not the stamp: `(… gems_in, meta) values (… v_qty_in, meta)`
         parses, inserts NULL, and leaves a ceiling checked against a sum that
         can never grow — which is the shape mutation `apply_stamps_null` in
         tests/gem-daily-budget.mjs plants and this lint must be able to see. */
      const insertStmt = (applySql.match(
        /insert into public\.player_ledger[\s\S]*?\)\);/) || [''])[0];
      const stampedHere = new RegExp(`\\b${col}\\b`).test(insertStmt)
        && new RegExp(`\\bv_${col}\\b`).test(insertStmt);
      /* THE ACCOUNT WALLET (2026-10-19): gems live per ACCOUNT, so hr_apply
         stamps its own row's gems_in as 0 and hands the credit to
         hr_wallet_credit, which journals the SAME amount as its own
         kind='wallet' row with gems_in = p_gems. That is the stamp, one hop
         away — and both halves are required: hr_apply must pass v_new_<k> to
         the wallet, AND the wallet's insert must stamp <k>_in from p_<k>.
         Either half missing is the "sum that cannot grow" this lint is for. */
      const walletSql = [...sources.values()].filter((sql) =>
        /create or replace function public\.hr_wallet_credit\s*\(/i.test(sql)).pop() || '';
      const walletFn = (walletSql.match(/create or replace function public\.hr_wallet_credit[\s\S]*?\nend \$\$;/i) || [''])[0];
      const walletInsert = (walletFn.match(/insert into public\.player_ledger[\s\S]*?\)\);/) || [''])[0];
      const walletValues = walletInsert.split(/\bvalues\b/i)[1] || '';
      const stampedByWallet = new RegExp(`public\\.hr_wallet_credit\\([^;]*\\bv_new_${k}\\b`).test(applySql)
        && new RegExp(`\\b${col}\\b`).test(walletInsert)
        && new RegExp(`\\bp_${k}\\b`).test(walletValues);
      const stamped = stampedHere || stampedByWallet;
      const dimension = new RegExp(`'${k}',\\s*c_day_${k}_budget`).test(budgetSql);
      const column = [...sources.values()].some((sql) =>
        new RegExp(`alter table public\\.player_ledger add column if not exists ${col}\\b`, 'i').test(sql));

      if (!clamp.test(applySql)) fail(`currency "${k}" has no per-call clamp (c_max_*_delta) in ${LAST}`);
      else if (!column) fail(`currency "${k}" has no player_ledger.${col} column created by any migration `
        + '— the daily ceiling would have nothing to sum');
      else if (!stamped) fail(`currency "${k}" is never stamped into player_ledger.${col} by hr_apply — `
        + 'the ceiling would be checked against a sum that cannot grow, which is a control that reads '
        + 'as a control and is not one');
      else if (!dimension) fail(`currency "${k}" has NO DIMENSION in hr_day_budget_limits(). This is the `
        + 'exact defect Security blocked the gold-grant intent on: a per-call clamp with no daily '
        + 'ceiling is a speed bump measured in seconds (hr_apply allows 240 applies/minute).');
      else pass(`currency "${k}": per-call clamp + player_ledger.${col} + stamped by hr_apply + a `
        + `c_day_${k}_budget dimension`);
    }
    if (!unclassified.length && !stale.length) {
      pass(`all ${keys.length} delta keys are classified (${keys.filter((x) => DELTA_KEY_CLASS[x][0] === 'currency').length} currencies)`);
    }
  }
}

// ── PART 1h — THE CLAN STOREHOUSE MAY NEVER ACCEPT AN ITEM NOBODY OWNS ───
// Security P0, b366. `clan_deposit` validated the item against hr_castle_items,
// clamped it by gold value, journalled it — and never debited the depositor.
// `clan_deposit(clan, '{"keystone":100000}')` from a devtools console therefore
// minted materials into clan_stores, castle_tier, contribution points and the
// clan_power leaderboard: four surfaces that all cross to other players.
//
// The fix is 2026-08-18-clan-deposit-ownership.sql. This is the static half of
// the guard that stops it decaying (the behavioural half is
// tests/clan-deposit-ownership.mjs, which drives it on real PostgreSQL). It
// grades four properties, and each one is here because losing it silently
// restores the hole or opens another:
//
//   (i)   ONE OWNER for public.clan_deposit__ungated — the clan_members
//         "join as self" rule applied to a body. Two files defining it means
//         filename order picks one, and the loser's ownership debit is deleted
//         while every self-check still passes.
//   (ii)  THE ONE-WAY DOOR. No file that applies AFTER the A9 retrofit may
//         `create or replace function public.clan_deposit(...)`: the public name
//         is the rate-gated WRAPPER, and replacing it installs an ungated body
//         beside a now-orphaned __ungated twin (2026-08-11-authenticated-surface-
//         lockdown.sql §6 names this exact footgun).
//   (iii) THE DEBIT ITSELF, all four parts — it reads player_inventory, it reads
//         it `for update`, it refuses `insufficient_item`, and it refuses by
//         RAISING through hr_reject rather than returning (a bare `return
//         ok:false` mid-loop commits the rows already written, which with a
//         debit in the same loop is a committed half-transfer).
//   (iv)  THE CLAMPS AND THE LEDGER SURVIVED. This was a possession fix, not a
//         rebalance, and the per-day cap is READ FROM clan_ledger — so a body
//         that stopped journalling would also stop capping.
say('── the clan Storehouse debits the depositor (Security P0, b366)');
{
  const OWNER = '2026-08-18-clan-deposit-ownership.sql';
  const INNER = /create\s+or\s+replace\s+function\s+public\.clan_deposit__ungated\s*\(/i;
  // The PUBLIC name, and NOT the __ungated one: `\s*\(` after the name is what
  // separates `clan_deposit(` from `clan_deposit__ungated(`.
  const OUTER = /create\s+or\s+replace\s+function\s+public\.clan_deposit\s*\(/i;
  const order = loadApplyOrder(ROOT).order;

  // (i) ONE OWNER.
  const inners = [...code.entries()].filter(([, sql]) => INNER.test(sql)).map(([f]) => f);
  if (inners.length !== 1 || inners[0] !== OWNER) {
    fail(`public.clan_deposit__ungated is defined in [${inners.join(', ') || 'nothing'}] — exactly one `
       + `file may own it and it must be ${OWNER}. Whichever applies last wins, and the loser's `
       + 'ownership debit is deleted with every self-check still green.');
  } else {
    pass(`${OWNER} is the sole owner of clan_deposit__ungated`);
  }

  // (ii) THE ONE-WAY DOOR. 2026-08-08-clan-seat.sql legitimately defines the
  //      public name — it wrote the body BEFORE the rename existed. Anything
  //      after the retrofit does not.
  const LOCKDOWN = '2026-08-11-authenticated-surface-lockdown.sql';
  const iLock = order.indexOf(LOCKDOWN);
  const late = [...code.entries()]
    .filter(([f, sql]) => OUTER.test(sql) && order.indexOf(f) > iLock)
    .map(([f]) => f);
  if (late.length) {
    fail(`${late.join(', ')} does \`create or replace function public.clan_deposit(...)\` and applies `
       + `AFTER ${LOCKDOWN}. That replaces the A9 rate-gated WRAPPER with an ungated body while `
       + 'clan_deposit__ungated survives beside it — the RPC becomes ungated and there are two live '
       + 'copies. Replace the __ungated twin instead.');
  } else {
    pass('no post-retrofit migration replaces the public clan_deposit wrapper');
  }

  // (iii) + (iv) THE BODY.
  const body = code.get(OWNER) || '';
  const TERMS = [
    ['public.player_inventory', /from\s+public\.player_inventory/i,
      'the debit has nothing to read — this is the P0 itself'],
    ['for update', /where\s+user_id\s*=\s*v_uid[\s\S]{0,120}?for update/i,
      'two concurrent deposits could each see the same stock and both succeed'],
    ['insufficient_item', /hr_reject\('insufficient_item'/i,
      'it reads the inventory and does not act on it — a check that is not one'],
    ['delete from public.player_inventory', /delete\s+from\s+public\.player_inventory/i,
      'player_inventory checks qty > 0, so an exact-zero debit must DELETE, not update'],
    ['hr_reject', /perform\s+public\.hr_reject\(/i,
      'a mid-loop `return ok:false` COMMITS the rows already written — a half-transfer'],
    ['HR000 handler', /exception\s+when\s+sqlstate\s+'HR000'\s+then/i,
      'without it every refusal escapes the RPC as a 500'],
    ['clan_ledger', /insert into public\.clan_ledger/i,
      'the per-member per-day cap is READ FROM the ledger, so losing it also loses the cap'],
    ['c_call_clamp 1000000', /c_call_clamp\s+constant bigint\s*:=\s*1000000;/,
      'the per-call gold-value ceiling was relaxed by a possession fix'],
    ['c_day_clamp 5000000', /c_day_clamp\s+constant bigint\s*:=\s*5000000;/,
      'the per-member per-day ceiling was relaxed by a possession fix'],
    ['c_qty_clamp 100000', /c_qty_clamp\s+constant bigint\s*:=\s*100000;/,
      'the per-item-per-call ceiling was relaxed by a possession fix'],
  ];
  if (!body) {
    fail(`${OWNER} is not readable — PART 1h would pass vacuously, which is the always-null-probe `
       + 'failure the whole SQL tier is organised around');
  } else {
    let bad = 0;
    for (const [name, re, why] of TERMS) {
      if (!re.test(body)) { bad++; fail(`${OWNER}: lost \`${name}\` — ${why}`); }
    }
    if (!bad) pass(`${OWNER} carries all ${TERMS.length} load-bearing terms of the ownership debit`);
  }

  // The order dependency, stated where it is checked rather than only in prose.
  for (const dep of [LOCKDOWN, '2026-08-11-player-state.sql', '2026-08-11-apply-engine.sql',
                     '2026-08-08-clan-seat.sql']) {
    if (order.indexOf(OWNER) < 0 || order.indexOf(dep) < 0 || order.indexOf(dep) > order.indexOf(OWNER)) {
      fail(`${OWNER} must apply AFTER ${dep} — its §0 fails closed without it`);
    }
  }
}

// ── PART 2 — emit the behavioural bundle ─────────────────────────────────
if (process.argv.includes('--emit')) {
  const allowProd = process.argv.includes('--allow-production');
  const suite = await readFile(join(ROOT, 'tests', 'sql', 'server-authority.test.sql'), 'utf8');
  const parts = [
    '-- GENERATED by tests/run-sql-tests.mjs --emit. Runs and rolls back.\n',
    `-- production target: ${allowProd ? 'EXPLICITLY ALLOWED (--allow-production)' : 'refused (default)'}\n`,
    'begin;\n',
    // R9: market-v2 takes ACCESS EXCLUSIVE on market_listings for the whole
    // run. Fail fast rather than queue in front of live traffic.
    "set local lock_timeout = '5s';\n",
    "set local statement_timeout = '300s';\n",
    // RL6: the bundle DOES wipe the market tables. Inside begin/rollback that
    // is harmless, and stating it here is what makes it a decision.
    "set local hearthrise.market_wipe_ok = 'yes';  -- rolled back; see market-v2.sql §0b\n",
  ];
  if (!allowProd) {
    parts.push(`
-- ── PRODUCTION GUARD (review R9) ─────────────────────────────────────────
-- Without --allow-production the bundle refuses a database that is carrying
-- live players. Rolled back is not the same as harmless: this run holds ACCESS
-- EXCLUSIVE on market_listings from here to the rollback.
do $$
declare v_saves bigint := 0;
begin
  if to_regclass('public.game_saves') is not null then
    execute 'select count(*) from public.game_saves' into v_saves;
  end if;
  if v_saves > 0 then
    raise exception 'REFUSING: this looks like production (% game_saves rows). '
      'This bundle drops and recreates market_listings/market_sales and holds ACCESS '
      'EXCLUSIVE on the live market for its whole run. Re-emit with --allow-production '
      'if you have read tests/run-sql-tests.mjs'' header and accept that.', v_saves;
  end if;
end $$;
`);
  }
  for (const f of BUNDLE) parts.push(`\n-- ══ ${f} ══\n${sources.get(f)}\n`);
  parts.push(`\n-- ══ tests/sql/server-authority.test.sql ══\n${suite}\n`);
  parts.push('\nrollback;\n');
  process.stdout.write(parts.join(''));
  if (allowProd) {
    process.stderr.write('\n⚠ emitted WITHOUT the production guard (--allow-production).\n'
      + '  market-v2 holds ACCESS EXCLUSIVE on market_listings for the whole run.\n'
      + '  lock_timeout is 5s so it fails fast instead of blocking players.\n\n');
  }
  process.exit(failures ? 1 : 0);
}

// ── the open server findings: every pin still points at a live finding ───
say('── open server findings (pinned, printed, not fixed)');
for (const [key, why] of OPEN_SERVER_FINDINGS) {
  if (findingsSeen.has(key)) say(`  KNOWN ${key}: ${why}`);
  else fail(`OPEN_SERVER_FINDINGS pins "${key}" but no lint raises it any more: the finding is fixed or has moved. `
          + 'Delete the pin, so the same defect cannot come back under it.');
}

say('');
if (failures) {
  console.error(`${failures} static check(s) failed.`);
  console.error('The behavioural suite is tests/sql/server-authority.test.sql —');
  console.error('run it with:  node tests/run-sql-tests.mjs --emit | psql "$DATABASE_URL"');
  process.exit(1);
}
say('static server-tier checks passed.');
say('Behavioural suite (needs a database):');
say('  node tests/run-sql-tests.mjs --emit | psql "$DATABASE_URL"');
say('  (no psql? see the header for the single-call begin/rollback');
say('   recipe that runs the same bundle through Supabase MCP)');
