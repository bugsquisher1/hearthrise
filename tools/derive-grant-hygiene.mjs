#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/derive-grant-hygiene.mjs — hr_assert_grant_hygiene's NEXT BODY,
// EXTRACTED not retyped.
//
//   node tools/derive-grant-hygiene.mjs --check    (a preflight in run-smoke)
//   node tools/derive-grant-hygiene.mjs --write    splice the derived block in
//   node tools/derive-grant-hygiene.mjs --report   print the derivation + digests
//
// ── WHY THIS EXISTS ────────────────────────────────────────────────────
// `create or replace function` on a body you have not read is the single most
// destructive statement in this repo — and there is no body where that is
// truer than THE DETECTOR'S. hr_assert_grant_hygiene is nine checks long, it
// runs nightly on pg_cron, and its failures are the only automated signal that
// a privileged function has been born reachable. A migration that restated it
// from memory in order to add two allowlist entries could silently delete
// check (5), or (8), or the `prokind in ('f','p')` that makes a PROCEDURE
// visible — and every self-check in the file would still pass, because a
// self-check that tests only its own file's terms cannot detect a later file
// undoing an earlier one (the clan_members "join as self" defect).
//
// So 2026-08-16-engine-allowlist-claim-perks.sql's body is EXTRACTED from
// 2026-08-11-grant-hygiene.sql programmatically and patched at ONE named
// anchor. The patch is an INSERTION AT THE HEAD of the c_engine_allow array,
// deliberately: appending would have to rewrite the previous last entry to add
// a trailing comma, which is a MODIFIED line that PART 1f-ii would have to be
// told to expect. Inserting at the head removes nothing, so this chain's
// declared-removals list in tests/run-sql-tests.mjs is EMPTY — the strongest
// form that check can take. Order inside an allowlist carries no meaning:
// check (7) tests it with `<> all (...)`, which is a set test.
//
// The equivalent chains for hr_apply (four links), hr_rate_gate (four) and
// hr_perks_of (two) are graded by the same PART 1f-ii mechanism; the detector
// is the fourth object to join it.
// ════════════════════════════════════════════════════════════════════════

import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain as isEntryModule } from '../tests/_is-main.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const MIG = (f) => join(ROOT, 'supabase', 'migrations', f);

export const BASE_FILE = '2026-08-11-grant-hygiene.sql';
export const TARGET_FILE = '2026-08-16-engine-allowlist-claim-perks.sql';

/* ── THE CHAIN, 2026-08-16 ─────────────────────────────────────────────
   The detector now has TWO derived links, not one, and they are declared as a
   list rather than as a base/target pair so that adding a third is a data
   change. Each link's base is its predecessor's TARGET FILE — i.e. the body
   that is actually installed when the chain has been applied in order — so the
   entries a previous link recorded can never be silently dropped by the next
   one. tests/run-sql-tests.mjs PART 1f-ii grades the same sequence.

   ⚠ BASE_FILE / TARGET_FILE ABOVE STILL NAME LINK 1, because they are the
     names this module has exported since it was written and other callers read
     them. Link 1's derivation is byte-for-byte what it was; nothing about it
     moves here. */
export const LINKS = [
  { base: BASE_FILE, target: TARGET_FILE, patchIds: ['claim_perks'] },
  {
    base: TARGET_FILE,
    target: '2026-08-16-unlock-buy.sql',
    patchIds: ['unlock_buy'],
  },
  /* Link 3 is the FIRST patch in this chain that REPLACES lines rather than
     inserting them, so it is also the first with a non-empty declared-removals
     list in tests/run-sql-tests.mjs PART 1f-ii. It widens check (4): see the
     patch body for what it now catches and why the old four lines had to go
     rather than being added to. */
  {
    base: '2026-08-16-unlock-buy.sql',
    target: '2026-08-16-client-write-grant-sweep.sql',
    patchIds: ['client_write_no_policy'],
  },
  /* Link 4 (Security batch 5) — THE DETECTOR TAKEOVER. Its base is link 3's
     TARGET (batch 1's committed body, which production runs — verified by
     prosrc md5), so it cannot silently drop what link 3 recorded. It is the
     SECOND replacing link: it swaps check (4)'s whole information_schema query
     for a has_table_privilege query over the full PG17 vocabulary (so MAINTAIN
     becomes visible) and over every relkind including matviews (so
     leaderboard_ranked stops being a blind spot). Its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is this chain's second non-empty one. */
  {
    base: '2026-08-16-client-write-grant-sweep.sql',
    target: '2026-08-16-client-write-grant-sweep-5.sql',
    patchIds: ['client_write_full_vocab'],
  },
  /* Link 5 — market v2. Rebased onto batch 5's NOW-LIVE body (sweep-5) rather
     than the pre-batch-5 body it was first cut against: applied after batch 5,
     an older base would silently REVERT check (4)'s has_table_privilege rewrite
     (the MAINTAIN/matview visibility), the exact drift PART 1f-ii exists to
     catch. It records THREE engine grants at once (an INSERTION at the head of
     c_engine_allow) — the largest single widening since hr_apply — AND REMOVES
     the stale `market_expire(integer)` entry (Security M7): the function was
     renamed hr_market_expire and is asserted NOT engine-holdable (§11(e)), so
     the old name pre-approves a function that no longer exists. Insertion +
     removal only, so its declared-removals list is exactly those two lines. */
  {
    base: '2026-08-16-client-write-grant-sweep-5.sql',
    target: '2026-08-17-market-v2.sql',
    patchIds: ['market_v2', 'drop_market_expire'],
  },
  /* Link 6 — the live-progress read projections. Its base is market-v2's
     NOW-LIVE body (the fifth link), so it cannot silently revert market-v2's
     three engine grants or check (4)'s has_table_privilege rewrite. It records
     THREE engine grants at once (an INSERTION at the head of c_engine_allow) —
     the three dedicated READ projections hr_bestiary_of / hr_collection_of /
     hr_renown_of, all `stable sql`, one character, granted to hr_engine by
     2026-08-20-bestiary.sql / 2026-08-21-collection.sql / 2026-08-20-renown.sql
     but never recorded here, which is why the nightly detector's check (7) now
     RAISES engine_execute_outside_allowlist on all three. Insertion only, so its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. */
  {
    base: '2026-08-17-market-v2.sql',
    target: '2026-08-20-live-progress-engine-allow.sql',
    patchIds: ['live_progress_projections'],
  },
  /* Link 7 — the attended kill ledger. Its base is link 6's NOW-LIVE body, so it
     cannot silently revert market-v2's three engine grants, link 6's three read
     projections, or check (4)'s has_table_privilege rewrite. It records ONE
     grant (an INSERTION at the head of c_engine_allow) — hr_attended_kills,
     `stable sql`, one character, granted to hr_engine by
     2026-09-10-attended-loot-credit.sql. Insertion only, so its declared-removals
     list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. */
  {
    base: '2026-08-20-live-progress-engine-allow.sql',
    target: '2026-09-10-attended-loot-credit.sql',
    patchIds: ['attended_kill_ledger'],
  },
  /* Link 8 — the dungeon settle writer (docs/design/dungeon-settlement.md §2).
     ⚠ REBASED for b504: increment 2 was cut against b501 and made this link 7 on
     base 2026-08-20-live-progress-engine-allow.sql. b504 landed the attended kill
     ledger as link 7, so this now chains onto link 7's NOW-LIVE body
     (2026-09-10-attended-loot-credit.sql) — an older base would silently REVERT
     link 7's hr_attended_kills grant, the exact drift PART 1f-ii exists to catch.
     It records ONE engine grant (an INSERTION at the head of c_engine_allow) —
     hr_dungeon_settle, engine-only like hr_unlock_buy, granted to hr_engine by
     2026-09-10-dungeon-settle.sql, which the nightly detector's check (7) would
     otherwise RAISE engine_execute_outside_allowlist on. Insertion only, so its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. It is
     the new last toucher of hr_assert_grant_hygiene. */
  {
    base: '2026-09-10-attended-loot-credit.sql',
    target: '2026-09-10-dungeon-settle.sql',
    patchIds: ['dungeon_settle'],
  },
  /* Link 9 — the Quartermaster spend writer (docs/design/dungeon-settlement.md §4).
     Its base is link 8's NOW-LIVE body (dungeon-settle), so it cannot silently
     revert link 7's hr_attended_kills grant or link 8's hr_dungeon_settle grant.
     It records ONE engine grant (an INSERTION at the head of c_engine_allow) —
     hr_quartermaster_buy, engine-only like hr_dungeon_settle, granted to hr_engine
     by 2026-09-11-quartermaster-buy.sql, which the nightly detector's check (7)
     would otherwise RAISE engine_execute_outside_allowlist on. Insertion only, so
     its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. It
     is the new last toucher of hr_assert_grant_hygiene. */
  {
    base: '2026-09-10-dungeon-settle.sql',
    target: '2026-09-11-quartermaster-buy.sql',
    patchIds: ['quartermaster_buy'],
  },
  /* Link 10 — THE WORLD TICK'S SETTLE FENCE (WORLD_TICK_DESIGN.md §15c,
     milestone 1). Its base is link 9's NOW-LIVE body (quartermaster-buy), so it
     cannot silently revert links 7/8/9's three engine grants or check (4)'s
     has_table_privilege rewrite. It records ONE engine grant (an INSERTION at
     the head of c_engine_allow) — hr_tick_settle, granted to hr_engine by
     2026-09-21-world-tick-settle-fence.sql.

     ⚠ THIS LINK IS NOT OPTIONAL AND MUST NOT TRAIL ITS FENCE OVERNIGHT
       (Security M-2, 2026-09-21). `cron.job` carries
       `hr-grant-hygiene [50 4 * * *] select public.hr_assert_grant_hygiene(true)`.
       Between applying the fence and applying this file the nightly job RAISES
       — and the real cost is not the noise, it is that a detector which is
       EXPECTED to be red hides the next genuine regression, which is the exact
       class (an RPC handed to `authenticated`) this detector exists to catch.
     Insertion only, so its declared-removals list in tests/run-sql-tests.mjs
     PART 1f-ii is EMPTY. It is the new last toucher of hr_assert_grant_hygiene. */
  {
    base: '2026-09-11-quartermaster-buy.sql',
    target: '2026-09-21-engine-allowlist-tick-settle.sql',
    patchIds: ['tick_settle'],
  },
  /* Link 11 (M7, the Bestiary trophy ladder) — TWO ENGINE ENTRIES, one read and
     one writer, both hr_engine-only by the Game Designer's ruling
     (docs/design/BESTIARY_LADDER.md §4.2(1)) rather than client-callable. An
     INSERTION at the head again, so PART 1f-ii grades this link with an EMPTY
     declared-removals list.

     ⚠ REBASED 2026-09-22 (merge of set/b551): this link was cut as link 10 on
     base 2026-09-11-quartermaster-buy.sql. set/b551 landed the world tick's
     settle fence as link 10, APPLIED to production 2026-09-22 21:26 UTC, so
     this now chains onto link 10's NOW-LIVE body
     (2026-09-21-engine-allowlist-tick-settle.sql). Keeping the older base
     would silently REVERT link 10's hr_tick_settle grant — the exact drift
     PART 1f-ii exists to catch — and would leave the nightly detector RAISING
     engine_execute_outside_allowlist on a function the tick needs.
     It is the new last toucher of hr_assert_grant_hygiene. */
  {
    base: '2026-09-21-engine-allowlist-tick-settle.sql',
    target: '2026-09-22-trophy-claim.sql',
    patchIds: ['trophy_claim'],
  },
  /* Link 12 (M6 hunts, 2026-09-22) — TWO READS, AND NOTHING ELSE.
     The same "must not trail its own grants overnight" rule link 10's note
     states: hr_hunt_analyzer and hr_vigour_of are granted to hr_engine by
     2026-09-22-hunt-analyzer.sql and 2026-09-22-vigour-daily.sql, so between
     those applies and this one the nightly `hr-grant-hygiene` cron RAISES — and
     a detector that is EXPECTED to be red hides the next genuine regression.
     THIS FILE THEREFORE APPLIES IN THE SAME LANE-C BATCH as the two that create
     them, AFTER both. Insertion only, so its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY. It is the new last toucher of
     hr_assert_grant_hygiene.
     Caught by tests/run-smoke.mjs, not by review: the first draft of the M6
     lane granted both and recorded neither, and the suite answered
     `engine_execute_outside_allowlist: [hr_hunt_analyzer, hr_vigour_of]`.

     ⚠ RE-CUT AS LINK 12 ON 2026-09-22-trophy-claim.sql (Security S-5,
       2026-09-23). This link was cut as link 11 on
       2026-09-21-engine-allowlist-tick-settle.sql — the SAME base M7's
       trophy link was cut on, in a parallel lane. M7 applied first
       (2026-09-23 00:41:24 UTC), so production's installed detector already
       carries hr_trophy_of and hr_trophy_claim, and a body derived from the
       older base would silently REVERT both. It does not get the chance to:
       this file's own GATE(b) reads the INSTALLED grants and refuses the
       apply, which is the file failing closed and is exactly what Security
       measured in production's real order. Re-based here so the derived body
       is 23 entries + these two, and so the M6 four can leave the nightly
       detector GREEN rather than raising with no committed file able to clear
       it. Two lanes cutting a link off one base is invisible to `--check` on
       either branch and shows up only in the set — a guard that compares link
       bases against origin/next is owed (Security, R5). */
  {
    base: '2026-09-22-trophy-claim.sql',
    target: '2026-09-22-engine-allowlist-hunt-reads.sql',
    patchIds: ['hunt_reads'],
  },
  /* Link 13 (M3 shadow-state chain, 2026-09-23) — THE FIRST LINK IN THIS CHAIN
     THAT REPLACES AN ENGINE ENTRY RATHER THAN INSERTING ONE, so its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is NON-EMPTY
     and holds exactly the old nine-argument signature line.

     WHY A REMOVAL AT ALL. `c_engine_allow` is keyed on
     `p.oid::regprocedure::text` — deliberately, because keying on `proname`
     accepted ANY overload of an approved name and that is defect 2 in check
     (7)'s own header. 2026-09-23-world-tick-shadow-state-chain.sql gives
     hr_tick_settle a TENTH parameter (`p_shadow_state jsonb default null`),
     which is a different regprocedure string, so:
       · leaving the old line in place records a signature that no longer
         exists — check (7) reports it under `lost` and the REAL door is
         `engine_execute_outside_allowlist` on the nightly cron, every night;
       · adding the new line WITHOUT removing the old one records a door that
         is gone as though it were still open, which is the same lie in the
         other direction and is exactly what a set of "insertions only" links
         accumulates into.
     A replacement is therefore the honest edit and the removal is declared.

     ⚠ AND THE OLD SIGNATURE IS DROPPED, NOT LEFT ALONGSIDE. `create or replace`
       cannot replace a function whose argument list changed, so without an
       explicit `drop function` the nine-argument body would survive next to the
       ten-argument one: two doors to hr_apply where the fence's whole claim is
       that there is exactly one, the older of which chains nothing. It is also
       not merely untidy — a nine-argument call would then match both candidates
       and Postgres answers 42725 `function is not unique`, so every probe in
       the driver fails closed. The migration drops it in §2 and re-issues the
       revoke-then-grant, because a drop takes the grants with it. */
  {
    base: '2026-09-22-engine-allowlist-hunt-reads.sql',
    target: '2026-09-23-world-tick-shadow-state-chain.sql',
    patchIds: ['tick_settle_shadow_state'],
  },
  /* Link 14 (M8 S2 parties, 2026-09-23) — THE PARTY FENCE AND INVARIANT 7's
     PREDICATE. Two entries, INSERTIONS ONLY, so its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY.

     Its base is link 13's TARGET — the body production runs since the
     shadow-state chain applied at 20:06 UTC — so it cannot silently revert the
     ten-argument hr_tick_settle signature that link recorded, which is exactly
     the failure a re-cut off an older base produces (Security S-5's finding
     against the M6/M7 pair, three files up).

     ⚠ IT MUST NOT TRAIL ITS OWN GRANTS OVERNIGHT, the rule links 10 and 12
       both state. 2026-09-23-m8-parties-s2-1-hunt-tables.sql grants hr_partied
       to hr_engine and ...-s2-2-roster-settle.sql grants hr_party_tick_settle
       to hr_engine; between those applies and this one the nightly
       `hr-grant-hygiene` cron RAISES on `engine_execute_outside_allowlist`, and
       a detector expected to be red hides the next genuine regression. THE
       THREE FILES APPLY IN ONE SITTING, IN ORDER. */
  {
    base: '2026-09-23-world-tick-shadow-state-chain.sql',
    target: '2026-09-23-m8-parties-s2-3-engine-allowlist.sql',
    patchIds: ['party_settle'],
  },  /* Link 15 (T-5 residual, 2026-09-28) — hr_ops STAYS A SINK, ASSERTED IN THE
     DATABASE. 2026-09-28-tick-harvest-off-rpc-surface.sql moved the pg_net
     reader into the non-exposed schema hr_ops; tests/pg-net-queue-unreachable
     .mjs Q-5 guards that from the repo side only, so a grant typed anywhere
     else (dashboard, support, a platform migration) was invisible until now.
     Check (9) reports every client/engine role holding USAGE or CREATE on
     hr_ops, or EXECUTE on any routine in it, and the strict mode raises on it.
     FOUR anchors, all INSERTIONS (a declaration, the check, a report key, a
     strict-mode term), so its declared-removals list in tests/run-sql-tests.mjs
     PART 1f-ii is EMPTY. Its base is link 14's TARGET, the body production has
     run since the M8 S2 batch applied. It is the new last toucher. */
  {
    base: '2026-09-23-m8-parties-s2-3-engine-allowlist.sql',
    target: '2026-09-28-grant-hygiene-hr-ops.sql',
    patchIds: ['hr_ops_sink_decl', 'hr_ops_sink_check', 'hr_ops_sink_report', 'hr_ops_sink_strict'],
  },
  /* Link 16 (Security ruling 1, 2026-10-05) — THE SHADOW PARITY PROBE.
     2026-10-06-world-tick-parity-probe.sql grants hr_engine EXECUTE on the
     probe pair (hr_tick_probe_fetch, hr_tick_probe_commit). Two entries at the
     HEAD of c_engine_allow, an INSERTION, so its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 15's TARGET.
     The grants and this link land in ONE file, so the nightly detector is
     never red between them. It is the new last toucher. */
  {
    base: '2026-09-28-grant-hygiene-hr-ops.sql',
    target: '2026-10-06-world-tick-parity-probe.sql',
    patchIds: ['tick_probe'],
  },
  /* Link 17 (Game Designer ruling on B1, 2026-10-08) — THE PRESENCE HORIZON.
     2026-10-10-world-tick-presence-horizon.sql grants hr_engine EXECUTE on
     hr_accrue_cap_ms, the accrue span's horizon-aware cap the edge reads where
     it read hr_offline_cap_ms. One entry at the HEAD of c_engine_allow, an
     INSERTION, so its declared-removals list in tests/run-sql-tests.mjs PART
     1f-ii is EMPTY. Its base is link 16's TARGET. The grant and this link land
     in ONE file. It is the new last toucher. */
  {
    base: '2026-10-06-world-tick-parity-probe.sql',
    target: '2026-10-10-world-tick-presence-horizon.sql',
    patchIds: ['presence_horizon'],
  },
  /* Link 18 (ruling HR-2026-10-14, lane C2) — THE HUNT SETTLE.
     2026-10-22-hunt-sessions-settle.sql grants hr_engine EXECUTE on the three
     functions one hunt-session settle needs: hr_hunt_open_of (is a hunt open),
     hr_hunt_engine_read (the session, bag, bar and the keyed-seed secret) and
     hr_hunt_apply (hr_apply + hr_hunt_settle_session in one subtransaction).
     Three entries at the HEAD of c_engine_allow, plus hr_engine_closed (the
     edge's closed-mode answer, Security closed-mode review item 4), an
     INSERTION, so its declared-removals list in tests/run-sql-tests.mjs PART
     1f-ii is EMPTY. Its base is link 17's TARGET. The grants and this link
     land in ONE file. It is the new last toucher. */
  {
    base: '2026-10-10-world-tick-presence-horizon.sql',
    target: '2026-10-22-hunt-sessions-settle.sql',
    patchIds: ['hunt_settle'],
  },
  /* Link 19 (lane S1, HUNT_SCREEN_SPEC §1.3) — THE INSTANCE SETTLE.
     2026-10-23-hunt-world-state.sql grants hr_engine EXECUTE on the two
     functions one instance settle needs: hr_hunt_instance_read (the instance,
     its members and the keyed-seed secret) and hr_hunt_apply_instance (every
     member's hr_apply + session half in one subtransaction, then the world).
     Two entries at the HEAD of c_engine_allow, an INSERTION, so its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY (the
     dropped C2 entries stay as stale TEXT, which admits nothing that does not
     exist). Its base is link 18's TARGET. It is the new last toucher. */
  {
    base: '2026-10-22-hunt-sessions-settle.sql',
    target: '2026-10-23-hunt-world-state.sql',
    patchIds: ['hunt_instance'],
  },
  /* Link 20 (lane character-window, 2026-10-25) — THE CHARACTER SHEET.
     2026-10-25-character-sheet.sql grants hr_engine EXECUTE on the two
     functions the `sheet` verb needs: hr_character_sheet_inputs (the md5 of
     the sheet's inputs) and hr_character_sheet_put (a compare-and-set of
     display data). Two entries at the HEAD of c_engine_allow, an INSERTION,
     so its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is
     EMPTY. Its base is link 19's TARGET. It is the new last toucher. */
  {
    base: '2026-10-23-hunt-world-state.sql',
    target: '2026-10-25-character-sheet.sql',
    patchIds: ['character_sheet'],
  },
  /* Link 21 (lane c-market-account, 2026-10-24) — THE ACCOUNT MARKET.
     2027-01-12-market-account.sql re-keys the market on the account: the three
     write verbs change signature (source / max_each / deliver; cancel loses the
     version) and three names-free reads join them. Six entries at the HEAD of
     c_engine_allow, an INSERTION, so its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY (the dropped v2 signatures keep
     their stale TEXT, which admits nothing that does not exist). Its base is
     link 20's TARGET. It is the new last toucher. */
  {
    base: '2026-10-25-character-sheet.sql',
    target: '2027-01-12-market-account.sql',
    patchIds: ['market_account'],
  },
  /* Link 22 (lane/c-settle-cost-2, 2026-10-30) — THE ACCRUE READ. 2027-02-10-settle-reads.sql
     adds hr_accrue_read, the state term of index.ts's accrue read (a hunter's seven scalars,
     anyone else's envelope). One entry at the HEAD of c_engine_allow, an INSERTION, so its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link
     21's TARGET. It is the new last toucher. */
  {
    base: '2027-01-12-market-account.sql',
    target: '2027-02-10-settle-reads.sql',
    patchIds: ['settle_reads'],
  },
  /* Link 23 (lane/c-gm-tools, 2026-11-05) — THE GAME MASTER'S STOP. 2027-03-13-gm-tools.sql adds the engine's two
     questions for `gm_stop`. Two entries at the HEAD of c_engine_allow, an INSERTION, so its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 22's TARGET. It is the new last toucher. */
  {
    base: '2027-02-10-settle-reads.sql',
    target: '2027-03-13-gm-tools.sql',
    patchIds: ['gm_stop'],
  },
  /* Link 24 (lane/c-server-cost, 2026-11-19) — TWO INSERTIONS, ONE FILE. 1004-tick-pack-heroes.sql:
     (a) THE LIVE CLIENT WRITE SET: 1003-dead-client-writes.sql closes the last three dead client-writable tables
         (game_events, session_claims, clan_members); check (4) ARM 3 names any client INSERT/UPDATE/DELETE outside the one
         live pair (bug_reports:authenticated:INSERT) and hr_client_write_baseline, whatever its policies say. Arm 2 could not
         see a regrant on a table with a permissive policy, or with only the closed-mode RESTRICTIVE "for all" policy (which
         counted as a write policy). One UNION arm inserted after arm 2's last line.
     (b) THE DEFERRED LEASE: the engine's hr_hunt_lease_free at the HEAD of c_engine_allow.
     Both INSERTIONS, so its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. ONE staged file restates
     the detector, not two: the staged tail is re-applied in order by tests/schema-drift.mjs, and an earlier staged link
     re-applied over a later one would put the later's entries out. Its base is link 23's TARGET. It is the new last toucher. */
  {
    base: '2027-03-13-gm-tools.sql',
    target: '1004-tick-pack-heroes.sql',
    patchIds: ['client_write_live_set', 'hunt_lease_free'],
  },
  /* Link 25 (lane/c-approved-cuts, 2026-11-20) — TWO ENTRIES LEAVE, NOTHING ELSE MOVES. 1032-approved-cuts.sql drops the old
     dungeons and the scrip whole (Tyler 2026-11-20, the endgame dive 22-10, plan L10): hr_dungeon_settle and hr_quartermaster_buy
     are gone, so their c_engine_allow entries (and the claim comments above them) are REPLACED by a two-line note. A re-created
     function of either signature granted to hr_engine then reads engine_execute_outside_allowlist, the precedent of link 13
     (2026-09-23-world-tick-shadow-state-chain.sql dropped hr_tick_settle's old overload and its entry together). Its declared
     removals in tests/run-sql-tests.mjs PART 1f-ii are exactly the replaced block. Its base is link 24's TARGET. It is the new
     last toucher. */
  /* ...and (lane/c-settle-cost FB-4, 2026-11-21) ONE INSERTION in the same link: the narrow town read's engine entry
     (hr_tick_town_state, created and granted to hr_engine by 1048-narrow-town-read.sql) at the HEAD of c_engine_allow. It rides
     link 25 because ONE staged file restates the detector (link 24's rule: the staged tail is re-applied in order, and a staged
     link re-applied over a later one would put the later's entries out). Until 1048 applies, the entry names a function hr_engine
     cannot execute, which check (7) never reads as a finding. An insertion: link 25's declared removals do not move. */
  /* ...and (lane/watched-stamp, 2026-11-22) ONE INSERTION more, the same way: the watched stamp's engine entry
     (hr_hunt_watch_note, created and granted to hr_engine by 1060-watched-stamp.sql) at the HEAD of c_engine_allow. */
  /* ...and (lane/qa13-server2, 2026-12-03) ONE INSERTION more, the same way: a refused press's decision read
     (hr_press_decided, created and granted to hr_engine by 1121-press-key-first.sql) at the HEAD of c_engine_allow. */
  /* ...and (lane/sec-fix-b, 2026-12-04) ONE INSERTION more, the same way: unlock_buy's shown-price door
     (hr_unlock_buy's six-argument overload, created and granted to hr_engine by 1130-unlock-shown-price.sql) at the HEAD of c_engine_allow. */
  /* ...and (lane/sec-fix-d, 2026-12-04, Security part D D-1) ONE REPLACEMENT: check (4) arm 3's live client write set is emptied
     (bug_reports:authenticated:INSERT leaves it), because 1032 revokes that INSERT in the same file; its two removed lines join link 25's
     declared removals (tests/chain-removals/1032-approved-cuts.mjs). */
  {
    base: '1004-tick-pack-heroes.sql',
    target: '1032-approved-cuts.sql',
    patchIds: ['old_dungeons_cut', 'narrow_town_read', 'company_wear', 'hunt_watch_note', 'press_decided', 'unlock_shown_price', 'bug_reports_closed'],
  },
  /* Link 26 (lane/sec-fix-e, 2026-12-04; Security review part E-4) — FOUR INSERTIONS, NO REMOVAL. 1129-gm-wall-shared.sql adds check
     (10), gm_door_dead_names: every name on the Game Master's door list (hr_gm_wall_allow) must be a public function `authenticated`
     can execute, STRICT. The declaration, the check, its report key and its strict term, the shape of link 15's check (9). Its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. A NEW LINK, not a sixth patch on link 25: the check is strict,
     and between 1036 (which dropped hr_buy_hero_slot) and this file (which deletes its door row) every strict call would raise. So TWO
     staged files restate the detector: 1032's §0 accepts this link's image too (a retry of the staged tail re-applies 1032 over it, and
     the next file to restate is this one, which puts it back). Its base is link 25's TARGET. It is the new last toucher. */
  {
    base: '1032-approved-cuts.sql',
    target: '1129-gm-wall-shared.sql',
    patchIds: ['gm_door_decl', 'gm_door_check', 'gm_door_report', 'gm_door_strict'],
  },
  /* Link 27 (lane/market-pieces, 2026-12-15; S-118) — ONE INSERTION, NO REMOVAL. 1271-market-pieces.sql puts single pieces on the
     Weighhouse: three engine doors (list, buy, browse) at the HEAD of c_engine_allow. Its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 26's TARGET. It is the new last toucher. */
  {
    base: '1129-gm-wall-shared.sql',
    target: '1271-market-pieces.sql',
    patchIds: ['market_pieces'],
  },
  /* Link 28 (lane/hunt-recovery, 2026-12-17; engine audit finding 1) — ONE INSERTION, NO REMOVAL. 1275-hunt-engine-fault.sql gives
     the engine its fault report (hr_hunt_engine_fault) at the HEAD of c_engine_allow. Its declared-removals list in
     tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 27's TARGET. It is the new last toucher. */
  {
    base: '1271-market-pieces.sql',
    target: '1275-hunt-engine-fault.sql',
    patchIds: ['hunt_engine_fault'],
  },
  /* Link 29 (lane/market-wanted-server, 2026-12-20; Market release 1) — ONE INSERTION, NO REMOVAL. 1457-market-wanted.sql gives the
     engine the Wanted orders: three writes (place an item order, place a piece order, cancel) and two reads at the HEAD of
     c_engine_allow. Its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 28's TARGET. It is the
     new last toucher. */
  {
    base: '1275-hunt-engine-fault.sql',
    target: '1457-market-wanted.sql',
    patchIds: ['market_wanted'],
  },
  /* Link 30 (claude/project-thread-48w968, 2026-12-22; S-170) — ONE REPLACEMENT. 1550-market-trait-filter.sql gives hr_market_pieces two more
     arguments, so its entry in c_engine_allow names the new signature. The old entry is this link's one declared removal in
     tests/run-sql-tests.mjs PART 1f-ii. Its base is link 29's TARGET.
     It also INSERTS the engine read of 1565-talent-test.sql (claude/project-thread-8uknw7, S-177): two staged files that each restate the
     detector cannot both be applied twice (the first refuses the second's grant). */
  {
    base: '1457-market-wanted.sql',
    target: '1550-market-trait-filter.sql',
    patchIds: ['market_pieces_by_trait', 'talent_test'],
  },
  /* Link 31 (claude/project-thread-m4q94d, 2026-12-22) — ONE INSERTION, NO REMOVAL. 1618-hunt-look-ahead.sql gives the engine the watched
     hunt's look-ahead (its ask and its store) at the HEAD of c_engine_allow. Its declared-removals list in tests/run-sql-tests.mjs
     PART 1f-ii is EMPTY. Its base is link 30's TARGET. It is the new last toucher. */
  {
    base: '1550-market-trait-filter.sql',
    target: '1618-hunt-look-ahead.sql',
    patchIds: ['hunt_look'],
  },
  /* Link 32 (claude/project-thread-m03fem, 2026-12-24) — ONE INSERTION, NO REMOVAL. 2180-claude-spend.sql gives the engine the two doors every
     call to the Claude API passes (set the cost aside, report it), and names the two of 2181-bug-digest.sql at the HEAD of c_engine_allow.
     Its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 31's TARGET. It is the new last toucher. */
  {
    base: '1618-hunt-look-ahead.sql',
    target: '2180-claude-spend.sql',
    patchIds: ['claude_spend'],
  },
  /* Link 33 (claude/project-thread-eh27b3, 2026-12-24) — ONE INSERTION, NO REMOVAL. 2700-death-replay.sql gives the engine the door that keeps a
     death's last half minute at the HEAD of c_engine_allow. Its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is
     link 32's TARGET. It is the new last toucher. */
  {
    base: '2180-claude-spend.sql',
    target: '2700-death-replay.sql',
    patchIds: ['death_replay'],
  },
  /* Link 34 (claude/project-thread-nigdgf, 2026-12-26) — ONE INSERTION, NO REMOVAL. 3200-arena.sql gives the engine the arena's two doors at the
     HEAD of c_engine_allow. Its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link 33's TARGET. It was the last
     toucher until link 35. */
  {
    base: '2700-death-replay.sql',
    target: '3200-arena.sql',
    patchIds: ['arena'],
  },
  /* Link 35, Boss Trials (claude/project-thread-f658gq, 2026-12-26) — ONE INSERTION, NO REMOVAL: the engine's three doors at the HEAD of c_engine_allow. Its
     declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is the link above's TARGET. It was the last toucher until link 36. */
  {
    base: '3200-arena.sql',
    target: '3281-boss-trials.sql',
    patchIds: ['boss_trials'],
  },
  /* Link 36 (claude/project-thread-sgp481, 2026-12-31) — ONE INSERTION, NO REMOVAL. 3693-hunt-host-lease.sql gives the engine the always-on hunt
     program's two calls at the HEAD of c_engine_allow. Its declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is EMPTY. Its base is link
     35's TARGET. It is the new last toucher. */
  {
    base: '3281-boss-trials.sql',
    target: '3693-hunt-host-lease.sql',
    patchIds: ['hunt_host'],
  },
];

const OPEN = 'create or replace function public.hr_assert_grant_hygiene(';
const CLOSE = '\nend $$;';

const BEGIN_MARK = '-- ⟦DERIVED hr_assert_grant_hygiene — tools/derive-grant-hygiene.mjs, do not hand-edit⟧';
const END_MARK = '-- ⟦/DERIVED hr_assert_grant_hygiene⟧';

const md5 = (s) => createHash('md5').update(s).digest('hex');
const norm = (s) => s.replace(/\r\n/g, '\n');

/** The whole `create or replace … end $$;` block for the detector in `sql`. */
export function extractBlock(sql) {
  const s = norm(sql);
  const i = s.indexOf(OPEN);
  if (i < 0) return null;
  const j = s.indexOf(CLOSE, i);
  if (j < 0) return null;
  return s.slice(i, j + CLOSE.length + 1);   // include the trailing newline
}

/** The plpgsql body only — i.e. exactly what Postgres stores in pg_proc.prosrc. */
export function innerBody(block) {
  const k = block.indexOf('$$');
  return block.slice(k + 2, block.lastIndexOf('$$'));
}

/* ── THE TWO ENTRIES, AND THE CLAIM EACH ONE MAKES ─────────────────────
   The file's own comment on c_engine_allow says adding an entry is a CLAIM:
   "read-only or self-validating, and it accepts no target the caller is not
   already authorised for." Both justifications below re-derive that claim
   rather than asserting it — see the migration header for the long form. */
export const PATCHES = [
  /* ── LINK 25, SIXTH PATCH — UNLOCK_BUY'S SHOWN PRICE (an insertion at the head of c_engine_allow) ── */
  {
    id: 'unlock_shown_price',
    name: 'the c_engine_allow array head (link 25, unlock_buy at the shown price)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-04 — UNLOCK_BUY AT THE SHOWN PRICE (lane/sec-fix-b, Security B-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1130-unlock-shown-price.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: the same caller-supplied surface as the
    -- five-argument hr_unlock_buy below (p_user the engine's VERIFIED subject,
    -- a slot it owns, a version, a key, an OFFER ID) plus p_price, the gold the
    -- player was SHOWN, which can only REFUSE: it is compared with the offer
    -- row's gold under the hero's lock and the row's FOR SHARE lock, and an
    -- equal price hands the call to the five-argument verb unchanged. It moves
    -- no value of its own and charges nothing a client names.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)',
`,
    where: 'after',
  },
  /* ── LINK 25, SIXTH PATCH — THE BUG REPORT TABLE TAKES NO CLIENT WRITE (Security part D, D-1, 2026-12-04) ──
     A REPLACING patch: check (4) arm 3's live client write set loses its one pair, bug_reports:authenticated:INSERT. 1032-approved-cuts.sql
     revokes that INSERT and drops the "bugs anyone submits" policy in the same file, so bug_report_submit (SECURITY DEFINER, the relay's
     RPC) is the table's only writer: the direct PostgREST insert let any account backdate created_at past the 40-a-day backstop, mark its
     rows fixed, and fill the disk. With the set empty, a regrant of that INSERT (or any client write) is a finding again. Its two removed
     lines are declared in tests/chain-removals/1032-approved-cuts.mjs. */
  {
    id: 'bug_reports_closed',
    name: "check (4)'s arm 3 live set, emptied (link 25, the bug report form's direct insert closed)",
    find: `       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- the bug report form: one row a press, its own policy ("bugs anyone submits")
             'bug_reports:authenticated:INSERT'])
`,
    add: `       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- EMPTY since 1032-approved-cuts.sql (Security part D, D-1): the bug report form's direct insert is closed, and
             -- bug_report_submit (SECURITY DEFINER) is the table's only writer, so no client write on any table is live
             ]::text[])
`,
    where: 'replace',
  },
  /* ── LINK 26 — THE GAME MASTER'S DOOR NAMES ONLY LIVE CLIENT VERBS (Security part E-4; four insertions, no removal) ── */
  {
    id: 'gm_door_decl',
    name: 'the declare block (link 26: v_gm_door)',
    find: '  v_ops_reach     jsonb;   -- T-5: the pg_net sink hr_ops reachable by a client/engine role\n',
    add: '  v_gm_door       jsonb;   -- E-4: names on the Game Master\'s door list no client can call\n',
    where: 'after',
  },
  {
    id: 'gm_door_check',
    name: 'check (10), before the report is built (link 26)',
    find: '  v_report := jsonb_build_object(\n',
    add: `  -- (10) E-4 — THE GAME MASTER'S DOOR NAMES ONLY LIVE CLIENT VERBS (Security
  --      review part E, 2026-12-04). hr_access_check admits a walled account to
  --      an RPC BY NAME from hr_gm_wall_allow, so a name whose function was
  --      dropped is a standing pre-approval of whatever a later file re-creates
  --      under it, unreviewed (hr_buy_hero_slot sat there after 1036 dropped
  --      it). Every listed name must be a public function some overload of
  --      which \`authenticated\` can execute: a file that drops or closes a
  --      listed verb deletes its row in the same file. A database with no GM
  --      tools has no door, so nothing to read.
  if to_regclass('public.hr_gm_wall_allow') is not null then
    select coalesce(jsonb_agg(a.rpc order by a.rpc), '[]'::jsonb) into v_gm_door
      from public.hr_gm_wall_allow a
     where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and p.proname = a.rpc
                          and has_function_privilege('authenticated', p.oid, 'execute'));
  else
    v_gm_door := '[]'::jsonb;
  end if;

`,
    where: 'before',
  },
  {
    id: 'gm_door_report',
    name: 'the report object (link 26: gm_door_dead_names)',
    find: "    'ungated_client_rpcs',             v_ungated);\n",
    add: "    'gm_door_dead_names',              v_gm_door,\n",
    where: 'before',
  },
  {
    id: 'gm_door_strict',
    name: 'the strict-mode raise condition (link 26)',
    find: '                or jsonb_array_length(v_ungated) > 0) then\n',
    add: '                or jsonb_array_length(v_gm_door) > 0\n',
    where: 'before',
  },
  /* ── LINK 34 — THE ARENA (an insertion at the head of c_engine_allow) ── */
  {
    id: 'arena',
    name: 'the c_engine_allow array head (link 34, the arena)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-26 — ARENA (3200-arena.sql) ─────────────────────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES. The first answers the
    -- named account's own heroes' looks and other saved parties by an opaque id
    -- (hero names and looks, no account); it writes that account's rate counters.
    -- The second stores that account's party and a fight the engine just judged,
    -- its newest ten.
    'hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)',
    'hr_arena_put(uuid,jsonb,jsonb,uuid)',
`,
    where: 'after',
  },
  /* ── LINK 36 — THE ALWAYS-ON HUNT PROGRAM'S LEASE (an insertion at the head of c_engine_allow) ── */
  {
    id: 'hunt_host',
    name: 'the c_engine_allow array head (link 36, who saves the hunts)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-31 — HUNT-HOST (3693-hunt-host-lease.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES: the first renews one
    -- lease and names the hunts due, the second lets that lease go. Neither
    -- can turn the program on; the switch is the owner's.
    'hr_hunt_host_due(text,integer)',
    'hr_hunt_host_leave(text)',
`,
    where: 'after',
  },
  /* ── BOSS TRIALS (an insertion at the head of c_engine_allow) ── */
  {
    id: 'boss_trials',
    name: 'the c_engine_allow array head (Boss Trials)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-26 — BOSS-TRIALS (3281-boss-trials.sql) ────────────
    -- At the HEAD, an INSERTION. NO VALUE MOVES. SELF-VALIDATING: the first
    -- spends the named account's own try and answers its own hero, the second
    -- scores a try that account opened, once, inside its week, and the third
    -- answers that account's own best. A score and two titles, never gold,
    -- XP, an item or power.
    'hr_trial_open(uuid,integer,text,uuid)',
    'hr_trial_close(uuid,uuid,bigint,jsonb,jsonb)',
    'hr_trial_saved(uuid,text)',
`,
    where: 'after',
  },
  /* ── LINK 33 — A DEATH'S LAST HALF MINUTE IS KEPT (an insertion at the head of c_engine_allow) ── */
  {
    id: 'death_replay',
    name: 'the c_engine_allow array head (link 33, the replay of a death)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-24 — DEATH-REPLAY (2700-death-replay.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES: a clip of blows and
    -- tiles for a hunt instance the engine just settled, bounded in size, count
    -- and age; no reader but the read that proves the caller hunted there.
    'hr_death_replay_put(uuid,jsonb)',
`,
    where: 'after',
  },
  /* ── LINK 32 — THE CLAUDE API'S SPENDING DOORS (an insertion at the head of c_engine_allow) ── */
  {
    id: 'claude_spend',
    name: 'the c_engine_allow array head (link 32, what a Claude API call may cost)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-24 — CLAUDE-SPEND (2180-claude-spend.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES and no account is named:
    -- the first sets a call's dearest cost aside under the owner's caps, the
    -- second replaces it by the tokens used, priced by the server's own table.
    'hr_ai_reserve(text,text,integer,integer)',
    'hr_ai_settle(bigint,text,integer,integer,text)',
    -- (2181-bug-digest.sql) SELF-VALIDATING: a waiting summary's id. The first
    -- answers its reports once, scrubbed, with no account or name; the second
    -- stores the checked summary for the Game Master page and nothing else.
    'hr_bug_digest_take(bigint)',
    'hr_bug_digest_put(bigint,text,bigint,jsonb)',
`,
    where: 'after',
  },
  /* ── LINK 31 — A WATCHED HUNT'S LOOK-AHEAD (an insertion at the head of c_engine_allow) ── */
  {
    id: 'hunt_look',
    name: 'the c_engine_allow array head (link 31, a watched hunt\'s look-ahead)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-22 — HUNT-LOOK (1618-hunt-look-ahead.sql) ──────────
    -- At the HEAD, an INSERTION. The ask moves value only by handing a save the
    -- engine itself stored to hr_hunt_apply_instance, which proves it as it proves
    -- every save; the store writes the one disposable row an instance has.
    'hr_hunt_look(uuid,integer,text,bigint)',
    'hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)',
`,
    where: 'after',
  },
  /* ── LINK 30 — TESTING A TALENT BUILD (an insertion at the head of c_engine_allow) ── */
  {
    id: 'talent_test',
    name: 'the c_engine_allow array head (link 30, testing a talent build)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-22 — TALENT-TEST (1565-talent-test.sql) ────────────
    -- At the HEAD, an INSERTION. NO VALUE MOVES: it answers the named account's
    -- own heroes to the engine; it writes that account's rate counters and a
    -- rate-limited press's sampled refusal row.
    'hr_talent_test_read(uuid,integer,jsonb)',
`,
    where: 'after',
  },
  /* ── LINK 30 — THE RARES BROWSE READS A TRAIT (the one entry's new signature) ── */
  {
    id: 'market_pieces_by_trait',
    name: 'the c_engine_allow hr_market_pieces signature (link 30)',
    find: `    'hr_market_pieces(uuid,integer,text,text,text,integer)',\n`,
    add: `    -- RESTATED 2026-12-22 (1550-market-trait-filter.sql): two more filters, a
    -- Trait id and a lowest rank. The same rows, narrowed: nothing more is told.
    'hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)',
`,
    where: 'replace',
  },
  /* ── LINK 29 — WANTED ORDERS ON THE MARKET (an insertion at the head of c_engine_allow) ── */
  {
    id: 'market_wanted',
    name: 'the c_engine_allow array head (link 29, Wanted orders on the Market)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-20 — MARKET-WANTED (1457-market-wanted.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 29's declared
    -- removals are EMPTY. Each claim:
    --
    -- SELF-VALIDATING, a cross-account transfer: an item, a quantity and a MAX
    -- price. The item's band (the shop's bid to its ceiling) and every cap are
    -- the server's; the gold left resting is debited from the caller's OWN purse
    -- with a burned fee; what fills on arrival takes the LOCKED listings' asks
    -- (other accounts only, never a reserved one), both purses locked in account
    -- order LAST, the day's spend and proceeds caps read under them, conserved
    -- and journalled both sides. NO NEW TARGET: every seller is read off a
    -- locked row, never named by the caller.
    'hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
    -- SELF-VALIDATING, the same for one piece: a slot, Traits and a rank the
    -- server's piece catalogue knows, a rarity and a MAX between the store's bid
    -- and the day's caps. A fill takes a LOCKED listing's piece at its ask
    -- (another account's, held for that listing, inside its own band, never a
    -- twin of the caller's hero's); else the max rests, held from the purse.
    'hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
    -- SELF-VALIDATING, it moves only the caller's own gold home: an order id
    -- the caller's account owns; the delete is the arbiter; exactly the held
    -- gold returns to that account's purse (the fee stays burned), journalled.
    'hr_market_want_cancel(uuid,integer,uuid,uuid)',
    -- READ-ONLY, anonymous: at most 50 item ids; the best price, units and
    -- count of OTHER accounts' open orders. No id, account or name.
    'hr_market_wants(uuid,integer,text[])',
    -- READ-ONLY: at most 50 piece ids, answered only for the caller's OWN
    -- pieces (the best order max inside each piece's band, and a count).
    'hr_market_piece_wants(uuid,integer,uuid[])',
`,
    where: 'after',
  },
  /* ── LINK 28 — A HUNT'S ENGINE FAULT IS COUNTED (an insertion at the head of c_engine_allow) ── */
  {
    id: 'hunt_engine_fault',
    name: 'the c_engine_allow array head (link 28, the hunt engine fault report)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-17 — HUNT-ENGINE-FAULT (1275-hunt-engine-fault.sql) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 28's declared
    -- removals are EMPTY. The claim:
    --
    -- SELF-VALIDATING, it moves no value: the caller names an instance, the
    -- committed point its failed read saw (settled_to, world_swing), a short
    -- code and its door. A report whose point is not the instance's own under
    -- its lock is not counted; one count per 25 s per instance; held while many
    -- instances fail at once. Only 20 counts over 15 min with no commit act,
    -- and then the world restarts (world = null at the unmoved point) or the
    -- hunt ends through hr_hunt_forfeit at its last commit (gold 0). No new
    -- target: every seat it can end is one of the named instance's own.
    'hr_hunt_engine_fault(uuid,bigint,bigint,text,text)',
`,
    where: 'after',
  },
  /* ── LINK 27 — SINGLE PIECES ON THE MARKET (an insertion at the head of c_engine_allow) ── */
  {
    id: 'market_pieces',
    name: 'the c_engine_allow array head (link 27, single pieces on the Market)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-15 — MARKET-PIECES (1271-market-pieces.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 27's declared
    -- removals are EMPTY. Each claim re-derived (S-118):
    --
    -- SELF-VALIDATING: the caller names a slot, a key, a PIECE id and an ASK.
    -- The piece must be a free Rare, Very Rare or Signature row of the caller's
    -- OWN account (trait_pieces, locked FOR UPDATE), not worn, not escrowed. The
    -- floor is the store's bid and the ceiling the config's multiple of the
    -- generated book value, both read under the lock; the fee, the TTL and the
    -- list caps are server config, read under the account's Storage lock. The
    -- piece's own row is escrowed in place, never copied.
    'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)',
    -- SELF-VALIDATING, a cross-account transfer: a listing id and a MAX price.
    -- The price comes off the LOCKED listing; the same account is refused; both
    -- purses lock in user order, LAST; the per-account spend and proceeds caps
    -- are read under those locks; conserved (buyer -ask, seller +ask-cut, cut
    -- burned) and journalled both sides. The piece's row moves to the buyer
    -- unworn and unescrowed. NO NEW TARGET: p_user and p_slot are the hr_apply
    -- pair; the seller is read off the locked row, never named by the caller.
    'hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
    -- read-only in value (it spends a read counter): open piece listings by
    -- slot and rarity, cheapest first, <= 50 a call, no account id or name.
    'hr_market_pieces(uuid,integer,text,text,text,integer)',
`,
    where: 'after',
  },
  /* ── LINK 25, FIFTH PATCH — A REFUSED PRESS'S DECISION (an insertion at the head of c_engine_allow) ── */
  {
    id: 'press_decided',
    name: 'the c_engine_allow array head (link 25, a refused press decision)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-12-03 — A REFUSED PRESS'S DECISION (lane/qa13-server2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1121-press-key-first.sql's.
    -- READ-ONLY, the strongest form an entry here can take: stable sql, one
    -- primary-key read of player_intents, no row written, so it cannot be
    -- replayed into a gain. NO NEW TARGET: p_user and p_slot are the engine's
    -- VERIFIED subject (the pair it passes to hr_apply), p_idem the request's
    -- own key, and it answers only that account's stored decision for that
    -- hero and that very request name (an account not admitted reads null).
    'hr_press_decided(uuid,integer,uuid,text)',
`,
    where: 'after',
  },
  /* ── LINK 25, FOURTH PATCH — THE WATCHED STAMP (an insertion at the head of c_engine_allow) ── */
  {
    id: 'hunt_watch_note',
    name: 'the c_engine_allow array head (link 25, the watched stamp)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-11-22 — THE WATCHED STAMP (lane/watched-stamp, AR-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1060-watched-stamp.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_user and p_slot are the engine's VERIFIED
    -- subject (the viewed ask's own), the same pair it already passes to
    -- hr_hunt_instance_read. It writes ONE row, that hero's own hunt_watch mark,
    -- from that hero's own server rows (Level XP, the open session's tally, a
    -- trained skill) and the server clock, and refuses every client role and
    -- hr_tick by its body. It moves no value: the mark is display only, the
    -- away card's baseline, and can only make that hero's own card say less.
    'hr_hunt_watch_note(uuid,integer)',
`,
    where: 'after',
  },
  /* ── LINK 25, SECOND PATCH — THE NARROW TOWN READ (an insertion at the head of c_engine_allow) ── */
  {
    id: 'narrow_town_read',
    name: 'the c_engine_allow array head (link 25, the narrow town read)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-11-21 — THE NARROW TOWN READ (lane/c-settle-cost FB-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1048-narrow-town-read.sql's.
    --
    -- READ-ONLY: a STABLE projection of ONE character the caller names, each field
    -- by hr_state_of's own definition (which hr_engine already reads whole for the
    -- same character): the town engine's inputs, the pointer and the version. It
    -- writes nothing and refuses every client role and hr_tick by its body too.
    'hr_tick_town_state(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'company_wear',
    name: 'the c_engine_allow array head (link 25, the company\'s wear)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-11-22 — "WEAR UPGRADES", THE SERVER'S PICK (lane/c-company FB-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1051-company-start.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_uid is the engine's VERIFIED subject, the
    -- same parameter it already passes to hr_apply, and every line names one of
    -- that account's own heroes. Each hero's lines go on as ONE hr_apply equip
    -- delta (ownership, slot, requirement, two hands, under the hero's lock),
    -- only in town and idle; a pass between two of the account's own idle heroes
    -- goes through its Storage (hr_bank_move_stack, journalled). It mints
    -- nothing: a piece only moves from one own bag to an own body.
    'hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
`,
    where: 'after',
  },
  /* ── LINK 25 — THE OLD DUNGEONS AND THE SCRIP LEAVE (a replacement of one block, two entries) ── */
  {
    id: 'old_dungeons_cut',
    name: 'the Quartermaster and dungeon-settle entries of c_engine_allow (link 25)',
    find: `    -- ── ADDED 2026-09-11 — THE QUARTERMASTER SPEND WRITER ───────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a version, an
    -- idempotency uuid, and an OFFER ID (a primary key in the generated,
    -- client-unwritable hr_qm_offers). No item, no qty, no price and no scrip
    -- amount cross. The PRICE and the ITEM come from hr_qm_offers; the scrip
    -- balance is the character's OWN player_state row read under the SAME advisory
    -- lock hr_apply takes; the debit is bounded by that balance
    -- (insufficient_scrip). NO NEW TARGET: p_user is the parameter the engine
    -- already passes to hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT:
    -- dungeon scrip is server-of-record and its SPEND (the Quartermaster) must be
    -- one server transaction with the item grant, or the b372 half-undo returns —
    -- and NO other RPC debits player_state.dungeon_scrip, so without this the only
    -- writer of the spend is the client.
    'hr_quartermaster_buy(uuid,integer,bigint,uuid,text)',
    -- ── ADDED 2026-09-10 — THE DUNGEON SETTLE WRITER ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a version, an
    -- idempotency uuid, a DUNGEON ID (a primary key in the generated,
    -- client-unwritable hr_dungeons), a MODE (auto|manual|scavenger), and a
    -- p_quality CLAMPED server-side to [0,1] that scales SELF-ONLY scrip and
    -- touches NO loot. No item, no qty, no chance, no price and no timestamp
    -- cross. Every number it writes comes from hr_dungeons / hr_dungeon_loot or
    -- the character's OWN row read under the SAME advisory lock hr_apply takes;
    -- loot is rolled by the server hr_seed PRNG (never a client value); the entry
    -- KEY is debited from the caller's own player_inventory (the load-bearing
    -- gate); the cooldown and the per-day scrip cap read now() and the
    -- append-only ledger. NO NEW TARGET: p_user is the parameter the engine
    -- already passes to hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT:
    -- dungeon scrip + run loot are server-of-record (dungeon-settlement.md
    -- §1/§2) and NO other RPC writes player_state.dungeon_scrip, so without this
    -- the only writer of the currency is the client.
    'hr_dungeon_settle(uuid,integer,bigint,uuid,text,text,numeric)',
`,
    add: `    -- (hr_quartermaster_buy and hr_dungeon_settle left this list 2026-11-20 with the old dungeons and the scrip, plan L10:
    --  the approved cuts (lane/c-approved-cuts) drop both, so either re-created and granted to hr_engine reads
    --  engine_execute_outside_allowlist.)
`,
    where: 'replace',
  },
  {
    id: 'hunt_lease_free',
    name: 'the c_engine_allow array head (link 24)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-11-19 — THE DEFERRED LEASE (lane/c-server-cost) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING, and it moves no value: it only ENDS leases (lease_until just
    -- before now()) of the hunt body whose holder it derives server-side from p_body, of
    -- the sessions named (at most 500), still live. A lease only keeps a second body
    -- off an instance while one may be settling it; hr_hunt_apply_instance's swing
    -- and version CAS decide whether any settle lands, so a lease freed too early
    -- (even by a compromised engine) costs a refused race, never a double credit.
    'hr_hunt_lease_free(integer,uuid[])',
`,
    where: 'after',
  },
  {
    id: 'client_write_live_set',
    name: "check (4)'s arm 3, the live client write set (link 24)",
    /* AN INSERTION after arm 2's last line (its baseline exemption), inside the same `( ... ) x` union: nothing is
       removed, so arm 1 and arm 2 read exactly as before and arm 3 only adds findings. */
    find: `       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
`,
    add: `    -- ARM 3 (1003-dead-client-writes.sql, 2026-11-19) — THE LIVE CLIENT WRITE SET. Any
    --       INSERT/UPDATE/DELETE an anon or authenticated client holds on a table, WHATEVER ITS
    --       POLICIES SAY, unless it is one of the live pairs below or recorded in
    --       hr_client_write_baseline. Arm 2 exempts a table with any write policy, and the
    --       closed-mode RESTRICTIVE "for all" policy counted as one, so a regrant on game_events,
    --       session_claims or clan_members (or a re-applied old file carrying its permissive
    --       policy) was invisible to it. The live set is a CLAIM: a client writes the table
    --       directly, under a policy written for that, and no RPC could do it instead.
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and has_table_privilege(gg, c.oid, pv)
       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- the bug report form: one row a press, its own policy ("bugs anyone submits")
             'bug_reports:authenticated:INSERT'])
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
`,
    where: 'after',
  },
  {
    id: 'gm_stop',
    name: 'the c_engine_allow array head (link 23)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2027-03-05 — THE GAME MASTER'S STOP (lane/c-gm-tools) ───────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING: p_gm is the engine's VERIFIED subject, and both refuse unless
    -- it holds a row of hr_gm_accounts, which only a migration writes. The gate ends a
    -- hunt by the statement hr_hunt_leave runs and journals; it moves no value. The
    -- result journals one row. A town job's stop is then the player's own
    -- runSetActivity on that hero: collect, then switch.
    'hr_gm_stop_gate(uuid,uuid,integer,text,uuid)',
    'hr_gm_stop_result(uuid,uuid,integer,text)',
`,
    where: 'after',
  },
  {
    id: 'settle_reads',
    name: 'the c_engine_allow array head (link 22)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2027-02-10 — THE ACCRUE READ (lane/c-settle-cost-2) ─────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- READ-ONLY: index.ts's accrue read for the VERIFIED subject's own hero (the
    -- slot is a row the caller owns). With no open hunt it is hr_state_of, the
    -- envelope the engine already reads; with one, seven of that envelope's own
    -- scalars (the pointer, the version, the clock, the rested bank). It writes
    -- nothing, takes no value, names no other player.
    'hr_accrue_read(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'market_account',
    name: 'the c_engine_allow array head (link 21)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2027-01-12 — THE ACCOUNT MARKET (lane c-market-account) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. The v2 entries below keep their
    -- stale TEXT (their functions are dropped). Each claim re-derived:
    --
    -- SELF-VALIDATING, the v2 claim on the account: the caller names a slot, a
    -- key, a version, a source (bag|storage), an item, a count and an ASK about
    -- its OWN goods. Listable comes from the generated catalogues (hr_market_items),
    -- the floor is the shop's bid, the ceiling the config's; the fee, the TTL and
    -- every cap are server config; the per-account caps are read under the
    -- account's Storage lock. Moves the account's own goods into escrow and burns
    -- a fee through hr_purse_move. Target (p_user, p_slot), the hr_apply pair.
    'hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
    -- SELF-VALIDATING: a listing id of the caller's OWN account (refused
    -- not_yours otherwise); the delete is the arbiter and the units return to the
    -- account's Storage. No price, no count, no target beyond (p_user, p_slot).
    'hr_market_cancel(uuid,integer,uuid,uuid)',
    -- SELF-VALIDATING, the one cross-account transfer: a listing id, a count, a
    -- MAX price and a destination. The price comes off the LOCKED row; the same
    -- account (any hero) is refused; both purses lock in user order, LAST; the
    -- buyer's spend and the seller's proceeds are capped per ACCOUNT per day under
    -- those locks; conserved (buyer -gross, seller +net, cut burned), journalled
    -- with no counterparty in any client-readable row (market_sales holds both).
    -- A compromised engine names both sides only inside those caps.
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
    -- read-only in value (it spends a rate counter): per-item summaries of open
    -- asks and sales, no account id or name; <= 50 items a call; switch-gated.
    'hr_market_browse(uuid,integer,text[],text,integer)',
    -- read-only in value: one item's cheapest 50 asks (listing ids only; "mine"
    -- marks the caller's own account), its daily line and its last 10 sales.
    'hr_market_item(uuid,integer,text)',
    -- read-only in value: the caller's OWN account's listings, 30-day market
    -- history from its own ledger rows and today's cap usage.
    'hr_market_mine(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'character_sheet',
    name: 'the c_engine_allow array head (link 20)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-10-25 — THE CHARACTER SHEET (lane character-window) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the md5 of the character's skill levels, worn set,
    -- combat style, active buffs and hr_perks_of — values hr_state_of and
    -- hr_perks_of already answer the engine. Target (p_user, p_slot), the
    -- hr_state_of pair.
    'hr_character_sheet_inputs(uuid,integer)',
    -- SELF-VALIDATING: writes ONE display row (hr_character_sheets) for the
    -- (p_user, p_slot) the engine already reads, only when the fingerprint it
    -- is handed equals the current one, stamped with the calling engine's
    -- payload hash, bounded (an object, <= 2 KB). No fight,
    -- price, gate or other player reads the row; it moves no value. Answers
    -- hr_state_of, which the engine already holds.
    'hr_character_sheet_put(uuid,integer,text,text,jsonb)',
`,
    where: 'after',
  },
  {
    id: 'hunt_instance',
    name: 'the c_engine_allow array head (link 19)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-10-23 — THE INSTANCE SETTLE (lane S1, HUNT_SCREEN_SPEC §1.3) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the instance the caller's OPEN session hunts in — its
    -- clock, world, the keyed-seed secret hr_seed(null, 0, 'hunt:' || instance)
    -- — and every OPEN member's session and hr_state_of. Its target argument is
    -- (p_user, p_slot), the hr_state_of pair; the members it adds are characters
    -- the engine already reads and settles (it holds hr_state_of / hr_apply).
    'hr_hunt_instance_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: under the instance lock and its
    -- world_swing CAS, with the member set held to the instance's open sessions,
    -- it CALLS hr_apply (every invariant of each member's value half, under that
    -- member's character lock) and the session applier (swing CAS, window, bag,
    -- per-lane use caps, falls journalled, every end re-proved), plus the kill
    -- bound, the value bound, the store's catalogue prices, the stamina bound
    -- and the world's shape and byte bound — in ONE subtransaction; a refusal
    -- anywhere rolls every member back. It pays nothing hr_apply would refuse.
    'hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'hunt_settle',
    name: 'the c_engine_allow array head (link 18)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-10-22 — THE HUNT SETTLE (ruling HR-2026-10-14, lane C2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only: the id of the character's OPEN session or null. Same target
    -- argument as hr_state_of (p_user, p_slot), one indexed row.
    'hr_hunt_open_of(uuid,integer)',
    -- read-only (STABLE): one open session — clock, bag, action bar — and the
    -- session secret hr_seed(user, slot, 'hunt:' || id), i.e. a value the
    -- engine could already ask hr_seed for. Accepts no target the engine is
    -- not already authorised for (the hr_apply/hr_state_of pair).
    'hr_hunt_engine_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: it CALLS hr_apply (which re-checks
    -- every invariant of the value half under its own version CAS) and
    -- hr_hunt_settle_session (swing CAS, window, bag, use caps, presses only
    -- shrink, falls journalled, every end re-proved), in ONE subtransaction —
    -- a refusal in either half rolls both back. Its own writes are the press
    -- (validated as hr_hunt_use validates one) and a buff queue admitted only
    -- when this window's bag uses paid for every new segment. It pays nothing
    -- hr_apply would refuse.
    'hr_hunt_apply(uuid,integer,uuid,bigint,uuid,jsonb,jsonb,jsonb,jsonb,boolean)',
    -- NOT READ-ONLY, bounded: the CLOSED-MODE answer for a refused edge call
    -- (Security, closed-mode review item 4). Asked only after hr_rate_gate
    -- refused (p_user, p_slot) — the pair the engine already passes it. It
    -- reads hr_admitted for that user and, when not admitted, writes ONE
    -- hr_rejections aggregate upsert (code 'closed') for that user; it moves
    -- no value and names no other target.
    'hr_engine_closed(uuid,integer,text)',
`,
    where: 'after',
  },
  {
    id: 'presence_horizon',
    name: 'the c_engine_allow array head (link 17)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-10-10 — THE PRESENCE HORIZON (Game Designer ruling on B1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING: the caller names
    -- only (p_user, p_slot), the pair it already passes to hr_state_of. The
    -- answer is hr_offline_cap_ms bounded by the character's own
    -- hr_return_anchor; its ONE write is a forfeit of an absence whose horizon
    -- is spent and past, made THROUGH hr_apply (version CAS, journalled
    -- intent horizon_forfeit, key derived from the anchor) and moving only
    -- accrued_to forward to now(). It can pay nothing: no gold, no item, no XP.
    'hr_accrue_cap_ms(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'claim_perks',
    name: 'the c_engine_allow array head',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-08-16 — TWO REVIEWED ENGINE READS ────────────────────
    -- At the HEAD, not appended: this array is DERIVED from
    -- 2026-08-11-grant-hygiene.sql by tools/derive-grant-hygiene.mjs, and an
    -- append would have to rewrite the previous last entry to add a comma —
    -- a MODIFIED line. An insertion removes nothing, which is why this chain's
    -- declared-removals list in PART 1f-ii is empty. Position carries no
    -- meaning here: check (7) tests membership with \`<> all (...)\`.
    --
    -- read-only (STABLE, and 2026-08-16-claim-reward.sql §4 asserts the
    -- declaration rather than trusting it) claim lookup for ONE character.
    -- SELF-VALIDATING in the dimension that matters: the period keys it reads
    -- are the server's own hr_utc_day_key(now()), never an argument, so the
    -- row set is structurally bounded to '' + today + yesterday and no call
    -- can widen it into a history scan. It adds NO TARGET the engine could
    -- not already reach — the engine already holds hr_apply(uuid,…) and
    -- hr_state_of(uuid,int), both of which take the same p_user — so this is
    -- strictly a narrower read of data hr_state_of's envelope is the peer of.
    'hr_claim_lookup(uuid,integer,text,text)',
    -- read-only permanent-capability read for one character: rooms, plots,
    -- property tier and unlocked recipes. Writes nothing and calls nothing
    -- that writes. On the list for the same reason hr_offline_cap_ms is —
    -- a perk multiplies a whole night's grant, so the engine must be TOLD its
    -- capabilities rather than compute them. Same target argument as above:
    -- p_user is a parameter the engine already passes to hr_apply.
    'hr_perks_of(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'unlock_buy',
    name: 'the c_engine_allow array head (link 2)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-08-16 — THE FIRST WRITER ADDED SINCE hr_apply ────────
    -- At the HEAD again, and for the same reason as the link above: an
    -- insertion removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ NOT READ-ONLY, and the claim is made on the OTHER clause. It writes
    -- one player_progress unlock row, one player_state gold/version update and
    -- one player_ledger row. SELF-VALIDATING is what admits it, and concretely:
    -- its whole caller-supplied surface is ONE OFFER ID (a primary key in the
    -- generated, client-unwritable hr_unlock_offers) — no price, no quantity,
    -- no item, no rung, no timestamp; every number it writes comes from that
    -- table or from the character's own row read under the SAME advisory lock
    -- hr_apply takes; the row it writes is independently policed by the
    -- player_progress_unlock_guard trigger, which refuses an off-ladder rung, a
    -- regression and a mis-filed kind whatever this function proposes; and it
    -- is clamped per call (one rung) and per DAY (20 unlocks, counted from the
    -- append-only ledger), which is the dimension a rate limit does not bound.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT: hr_apply structurally
    -- cannot write a level ('unlock' is deliberately absent from its delta
    -- allowlist), so without this the only writer of a permanent capability is
    -- the client.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text)',
`,
    where: 'after',
  },
  {
    id: 'tick_settle',
    name: 'the c_engine_allow array head (link 10)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-21 — THE WORLD TICK'S ONE DOOR ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived.
    -- hr_tick_settle is the FENCE in front of hr_apply for the world tick, and
    -- it is the ONLY route the tick has to player value: the roster WITHDREW
    -- the tick's raw hr_apply grant and this function replaced it. Its whole
    -- caller-supplied surface is a holder name, a (user, slot, channel), a
    -- version, a window [from,to), an idempotency uuid and a delta — and every
    -- one of those is CHECKED AGAINST THE DATABASE before a value moves:
    --   * THE LEASE. The caller must name a character the ROSTER handed it, in
    --     its own holder name, inside the lease window. hr_tick_roster is
    --     executable by \`hr_tick\` and by NOTHING ELSE, and hr_engine is
    --     asserted NOT to hold it (fence e19), so a settling role structurally
    --     cannot stamp its own lease. "Choose whose world ticks" is closed one
    --     level deeper than a grant.
    --   * THE WATERMARK CAS, under \`select ... for update\` on player_state
    --     taken BEFORE any comparison: a window at or after the settled mark is
    --     accepted, a window behind it is refused whatever its version and
    --     whatever its key. This holds against a client accrue, a client
    --     collect, a second tick process and a replay of the same call.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE
    --     (\`p_delta->>'accrued_to' = p_window_to\`), so a caller cannot name
    --     ten seconds and hand over an hour.
    --   * THE VERSION, and then hr_apply re-validates every invariant regardless
    --     of caller — ONE call site, after every check, no tick-specific clamp
    --     and no fast path.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this is strictly NARROWER than what it already has.
    -- WHY THE ENGINE NEEDS IT: hr_apply's impersonation seam tests
    -- \`v_role = 'hr_engine'\` literally, so the tick cannot reach hr_apply as
    -- \`hr_tick\` at all (S-1, proved by execution); the edge arrives as
    -- hr_engine and this is the door it knocks on. Granted to hr_engine ONLY —
    -- fence e18c asserts \`hr_tick\` does NOT hold it, because that would be
    -- a door that cannot open and would journal a forgery alert every fire.
    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb)',
`,
    where: 'after',
  },
  {
    id: 'hunt_reads',
    name: 'the c_engine_allow array head (link 11)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-22 — THE HUNT'S TWO READS (M6) ───────────────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with \`<> all (...)\`.
    --
    -- ⚠ BOTH ARE READ-ONLY, WHICH IS THE WHOLE CLAIM, and it is the strongest
    -- form an entry on this list can take: neither writes a row, so neither can
    -- be replayed into a gain, and a forged call returns another shape of data
    -- the caller can already reach. Both are asserted STABLE and both are
    -- asserted free of INSERT/UPDATE/DELETE by their own migrations' section-4
    -- gates, which run at apply time and refuse to install a body that grew a
    -- write.
    --
    -- NO NEW TARGET. Each takes (p_user, p_slot) — the SAME pair the engine
    -- already passes to hr_state_of and hr_apply, both of which it already
    -- holds. The holder of hr_apply can already WRITE any character it names;
    -- these are strictly NARROWER than what it already has, and they exist so
    -- the ONE envelope the client renders carries the hunt readout rather than
    -- the browser growing a second read of its own (HUNT_ANALYZER_UI.md §6).
    --
    -- WHY THE ENGINE NEEDS THEM: hr_state_of calls both, and hr_state_of is
    -- itself engine-only. They are granted to hr_engine ONLY — no client role
    -- holds either, which tests/hunt-analyzer.mjs A5 and the vigour guard both
    -- assert by executing has_function_privilege rather than by reading a grant
    -- line.
    'hr_hunt_analyzer(uuid,integer)',
    'hr_vigour_of(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'client_write_no_policy',
    name: "check (4)'s grant query",
    /* A REPLACEMENT, and the only one in this chain. The old query could not be
       widened by insertion: it is a single SELECT whose WHERE clause IS the
       rule, and the new rule is a UNION of two different populations. Its four
       lines are therefore declared removals in PART 1f-ii — the first non-empty
       list this chain has had, which is precisely why it is spelled out. */
    find: `  select coalesce(jsonb_agg(distinct table_name), '[]'::jsonb) into v_client_trunc
    from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon','authenticated','PUBLIC')
     and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER');
`,
    add: `  --     b354 (Security C3) — WIDENED, and the second half is the interesting
  --     one. A client WRITE grant on a table that has RLS ON and NO WRITE
  --     POLICY AT ALL is a grant nothing intends to use: the only thing between
  --     it and the table is row-level security, and one \`create policy\` — or
  --     one \`alter table ... disable row level security\` typed during an
  --     incident — turns it into a client-writable table. Security found six of
  --     them live (hr_castle_*, hr_hunt_*): pure content catalogues carrying
  --     anon/authenticated INSERT/UPDATE/DELETE.
  --     WHY IT IS A BASELINE AND NOT A BAN: 21 further tables were in this class
  --     when the check was written (clan_*, world_event_*, raid_*, maintenance_*,
  --     display_names, leaderboard_meta) — all written only by SECURITY DEFINER
  --     RPCs, all dead grants, and none of them safe to sweep in the same change
  --     that introduced the detector. They are RECORDED in
  --     hr_client_write_baseline, which makes each one a claim somebody has to
  --     justify, and makes anything NEW fatal.
  --     service_role is deliberately NOT in the grantee list: Supabase's platform
  --     default grants it every privilege on every table in public, so including
  --     it would report all 40-odd tables and the check could never be strict.
  --     That is a platform posture and a separate program; stated here so its
  --     absence is a decision rather than an oversight.
  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select table_name as g
      from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon','authenticated','PUBLIC')
       and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')
    union all
    select g.table_name || ':' || g.grantee || ':' || g.privilege_type
      from information_schema.role_table_grants g
      join pg_class c on c.relname = g.table_name
                     and c.relnamespace = 'public'::regnamespace
     where g.table_schema = 'public' and g.grantee in ('anon','authenticated','PUBLIC')
       and g.privilege_type in ('INSERT','UPDATE','DELETE')
       and c.relrowsecurity
       and not exists (select 1 from pg_policies p
                        where p.schemaname = 'public' and p.tablename = g.table_name
                          and p.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline b
                        where b.table_name = g.table_name and b.grantee = g.grantee)
  ) x;
`,
    where: 'replace',
  },
  {
    id: 'client_write_full_vocab',
    name: "check (4)'s grant query (the has_table_privilege takeover)",
    /* THE SECOND REPLACEMENT in this chain, and the reason it must be a
       replacement: the instrument itself is wrong. information_schema.role_table_
       grants reports SQL-standard privileges only — it cannot see MAINTAIN (PG17)
       and it omits MATERIALIZED VIEWS entirely — so a single-line widening cannot
       reach the two populations this file exists to make visible. The whole
       two-arm SELECT is swapped for a has_table_privilege query over pg_class.
       Its removed lines are declared in tests/run-sql-tests.mjs PART 1f-ii. */
    find: `  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select table_name as g
      from information_schema.role_table_grants
     where table_schema = 'public' and grantee in ('anon','authenticated','PUBLIC')
       and privilege_type in ('TRUNCATE','REFERENCES','TRIGGER')
    union all
    select g.table_name || ':' || g.grantee || ':' || g.privilege_type
      from information_schema.role_table_grants g
      join pg_class c on c.relname = g.table_name
                     and c.relnamespace = 'public'::regnamespace
     where g.table_schema = 'public' and g.grantee in ('anon','authenticated','PUBLIC')
       and g.privilege_type in ('INSERT','UPDATE','DELETE')
       and c.relrowsecurity
       and not exists (select 1 from pg_policies p
                        where p.schemaname = 'public' and p.tablename = g.table_name
                          and p.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline b
                        where b.table_name = g.table_name and b.grantee = g.grantee)
  ) x;
`,
    add: `  --     b350 (Security batch 5) — THE DETECTOR TAKEOVER. This query no longer
  --     reads information_schema.role_table_grants, which reports SQL-standard
  --     privileges ONLY: it cannot see MAINTAIN (the PG17 VACUUM/ANALYZE/CLUSTER/
  --     REINDEX/REFRESH privilege) and it OMITS materialized views entirely. Both
  --     are exactly where dead client write grants hid — 28 MAINTAIN pairs and the
  --     leaderboard_ranked matview were invisible to every nightly run.
  --     has_table_privilege over pg_class sees the full PG17 vocabulary AND every
  --     relkind. Two arms, the same meaning check (4) has always had:
  --       ARM 1 — a verb NO CLIENT EVER NEEDS, on ANY relation (table, partition
  --               or MATVIEW): TRUNCATE, REFERENCES, TRIGGER, and now MAINTAIN. A
  --               write policy is no defence against any of these, so the grant is
  --               a finding wherever it lives.
  --       ARM 2 — INSERT/UPDATE/DELETE on a table with RLS ON and NO write policy,
  --               minus hr_client_write_baseline. Unchanged. Matviews carry no RLS
  --               and cannot be written through any path, so an i/u/d bit on one is
  --               inert and deliberately NOT arm 2's business.
  --     PUBLIC is not enumerated separately: a grant to PUBLIC makes
  --     has_table_privilege true for anon AND authenticated, so it surfaces under
  --     both without a third grantee.
  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select c.relname || ':' || gg || ':' || pv as g
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','m')
       and has_table_privilege(gg, c.oid, pv)
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and c.relrowsecurity
       and has_table_privilege(gg, c.oid, pv)
       and not exists (select 1 from pg_policies pp
                        where pp.schemaname = 'public' and pp.tablename = c.relname
                          and pp.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
  ) x;
`,
    where: 'replace',
  },
  {
    id: 'market_v2',
    name: 'the c_engine_allow array head (link 5)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-08-17 — THE THREE MARKET WRITERS ─────────────────────
    -- At the HEAD, an insertion, for the same reason as links 1 and 2: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ THE LARGEST SINGLE WIDENING SINCE hr_apply: three writers at once, and
    -- ONE OF THEM MOVES VALUE BETWEEN TWO PLAYERS. The c_engine_allow claim is
    -- "read-only or SELF-VALIDATING, and it accepts no target the caller is not
    -- already authorised for". None of these is read-only, so the whole claim
    -- rests on the other two clauses, re-derived rather than asserted:
    --
    --   SELF-VALIDATING. The entire caller-supplied surface of the three is a
    --   character slot, an idempotency uuid, a version, and then: an ITEM ID +
    --   COUNT + ASK (list), a LISTING ID (cancel), a LISTING ID + COUNT (buy).
    --   No price crosses on a buy — ask_each is read off the listing row under
    --   its own lock — no timestamp, no name, no fee rate, no counterparty. The
    --   item must be \`tradeable\` in the generated, client-unwritable hr_items;
    --   the tax rate and every ceiling come from hr_market_config; the seller
    --   name is derived from profiles; every clock is now(). Each function
    --   re-reads its listing FOR UPDATE and re-validates under hr_apply's own
    --   advisory lock, refuses a stale version, and is clamped per call (a gross
    --   ceiling) AND per DAY (list churn; gold sent; gold received) from the
    --   append-only ledger — the dimension a rate limit does not bound.
    --
    --   THE TARGET CLAUSE, STATED HONESTLY (Security M2). The earlier draft
    --   claimed "the engine cannot select a victim". That is FALSE and is the
    --   correction: the engine holds hr_market_list(p_user, …) for ANY user, so a
    --   compromised engine can open a listing FOR a victim it names and then
    --   settle it to itself with hr_market_buy — it can choose both sides of a
    --   trade. What admits these three is therefore NOT "no victim" but BOUNDED
    --   BLAST RADIUS: every path is a CONSERVED transfer of TRADEABLE items
    --   (buyer -gross, seller +net, tax burned — nothing minted, nothing an
    --   honest player did not already own), the item must be \`tradeable\` in the
    --   client-unwritable hr_items, BOTH SIDES ARE JOURNALLED (transfer +
    --   self_trade in meta), and the flows are CLAMPED PER DAY off the
    --   append-only ledger on three dimensions the engine cannot widen: escrowed
    --   item quantity (list), gold sent (buy) and gold received (buy).
    --   ⚠ THOSE CLAMPS ARE THE MARKET'S OWN, NOT hr_day_budget_check. A market
    --   transfer is conserved, so it is deliberately absent from the mint
    --   budget's qty dimension — charging a sale to the seller's daily inflow
    --   would let a stranger drain their accrual (the griefing vector in
    --   hr_market_buy's header). So the item-drain and gold-move ceilings live
    --   here and only here. p_user is the parameter the engine already passes to
    --   hr_apply.
    --
    --   WHY THE ENGINE NEEDS THEM: hr_apply is single-character by construction
    --   — one lock, one version, one journal target — so a delta shape that
    --   could move a second player's gold would be the most dangerous key in the
    --   engine's vocabulary. Without these three, the only writer of a
    --   cross-player transfer is the client, which is the hole this whole
    --   program was opened to close.
    'hr_market_list(uuid,integer,bigint,uuid,text,bigint,bigint)',
    'hr_market_cancel(uuid,integer,bigint,uuid,uuid)',
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint)',
`,
    where: 'after',
  },
  {
    id: 'live_progress_projections',
    name: 'the c_engine_allow array head (link 6)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-08-20 — THE THREE LIVE-PROGRESS READ PROJECTIONS ─────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2 and 5:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- All three are READ-ONLY (\`stable sql\`) dedicated projections for ONE
    -- character, added by 2026-08-20-bestiary.sql / 2026-08-21-collection.sql /
    -- 2026-08-20-renown.sql. hr_state_of stopped serving the ev:kill_monster:%
    -- and ev:loot:% populations (2026-08-21-streak-state.sql) because together
    -- they approach its 1000-row envelope cap, so the engine reads them through
    -- these instead. SELF-VALIDATING and NO NEW TARGET, the same claim
    -- hr_state_of / hr_perks_of make: each takes (p_user, p_slot) — the exact
    -- pair the engine already passes to hr_apply and hr_state_of — reads a
    -- STRICT SUBSET of what hr_state_of's envelope used to carry, writes nothing,
    -- calls nothing that writes, and exposes no target the holder of hr_apply
    -- could not already reach.
    'hr_bestiary_of(uuid,integer)',
    'hr_collection_of(uuid,integer)',
    'hr_renown_of(uuid,integer)',
`,
    where: 'after',
  },
  {
    id: 'attended_kill_ledger',
    name: 'the c_engine_allow array head (link 7)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-10 — THE ATTENDED KILL LEDGER PROJECTION ──────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2, 5 and
    -- 6: it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- READ-ONLY: \`language sql\`, \`stable\` — three CTEs over hr_kill_credit_log
    -- and player_state and a jsonb_build_object. No PL/pgSQL body through which a
    -- later edit could smuggle a write without the language keyword changing,
    -- which is the same strongest-available shape the three link-6 projections
    -- carry. The authoring migration's GATE(b) asserts that shape rather than
    -- describing it.
    -- SELF-VALIDATING: fixed output, its own per-target and per-key ceilings, and
    -- it sums \`credit\` (what hr_bounty_kill_cap allowed) and never \`claimed\`
    -- (what the client sent). GATE(e2) executes that distinction.
    -- NO NEW TARGET: (p_user, p_slot) — the exact pair the engine already hands
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this lets it READ one integer per monster for one of
    -- them, out of a table hr_engine holds no privilege on (GATE(c)). The third
    -- argument, p_upto, is the engine's own hr_state_of now() and is CLAMPED with
    -- least(p_upto, now()), so it can only ever SHRINK the projected window —
    -- Security condition C6, executed by that migration's GATE(e6).
    -- WHY THE ENGINE NEEDS IT: the settle is the ONE writer of loot and gold, and
    -- it priced attended windows by re-simulating them as unattended — measured
    -- 9 kills against 15 the server had already accepted, i.e. 38% of a session's
    -- drops confiscated. See docs/design/attended-loot-credit.md.
    'hr_attended_kills(uuid,integer,timestamp with time zone)',
`,
    where: 'after',
  },
  {
    id: 'dungeon_settle',
    name: 'the c_engine_allow array head (link 8)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-10 — THE DUNGEON SETTLE WRITER ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a version, an
    -- idempotency uuid, a DUNGEON ID (a primary key in the generated,
    -- client-unwritable hr_dungeons), a MODE (auto|manual|scavenger), and a
    -- p_quality CLAMPED server-side to [0,1] that scales SELF-ONLY scrip and
    -- touches NO loot. No item, no qty, no chance, no price and no timestamp
    -- cross. Every number it writes comes from hr_dungeons / hr_dungeon_loot or
    -- the character's OWN row read under the SAME advisory lock hr_apply takes;
    -- loot is rolled by the server hr_seed PRNG (never a client value); the entry
    -- KEY is debited from the caller's own player_inventory (the load-bearing
    -- gate); the cooldown and the per-day scrip cap read now() and the
    -- append-only ledger. NO NEW TARGET: p_user is the parameter the engine
    -- already passes to hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT:
    -- dungeon scrip + run loot are server-of-record (dungeon-settlement.md
    -- §1/§2) and NO other RPC writes player_state.dungeon_scrip, so without this
    -- the only writer of the currency is the client.
    'hr_dungeon_settle(uuid,integer,bigint,uuid,text,text,numeric)',
`,
    where: 'after',
  },
  {
    id: 'quartermaster_buy',
    name: 'the c_engine_allow array head (link 9)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-11 — THE QUARTERMASTER SPEND WRITER ───────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a version, an
    -- idempotency uuid, and an OFFER ID (a primary key in the generated,
    -- client-unwritable hr_qm_offers). No item, no qty, no price and no scrip
    -- amount cross. The PRICE and the ITEM come from hr_qm_offers; the scrip
    -- balance is the character's OWN player_state row read under the SAME advisory
    -- lock hr_apply takes; the debit is bounded by that balance
    -- (insufficient_scrip). NO NEW TARGET: p_user is the parameter the engine
    -- already passes to hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT:
    -- dungeon scrip is server-of-record and its SPEND (the Quartermaster) must be
    -- one server transaction with the item grant, or the b372 half-undo returns —
    -- and NO other RPC debits player_state.dungeon_scrip, so without this the only
    -- writer of the spend is the client.
    'hr_quartermaster_buy(uuid,integer,bigint,uuid,text)',
`,
    where: 'after',
  },
  {
    id: 'trophy_claim',
    name: 'the c_engine_allow array head (link 10)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-22 — THE BESTIARY TROPHY PAIR ─────────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with \`<> all (...)\`.
    --
    -- read-only (STABLE) projection of the CLAIMED trophy rows for ONE
    -- character: kind='collection', period_key='', key like 'trophy:%'. It
    -- writes nothing and calls nothing that writes. SELF-VALIDATING: the row
    -- set is bounded STRUCTURALLY by the key prefix and by (user, slot) — there
    -- is no parameter through which a caller can widen it. WHY THE ENGINE NEEDS
    -- IT: 2026-09-22-state-of-trophy-prefix.sql removed the trophy population
    -- from hr_state_of's generic envelope (it would breach the 1000-row cap and
    -- silently truncate a player's quest state), so this is now the ONLY door
    -- to it — the same position hr_bestiary_of and hr_collection_of are in.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of.
    'hr_trophy_of(uuid,integer)',
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a MONSTER ID
    -- (validated against hr_activities kind='combat', the generated,
    -- client-unwritable catalogue), a STAGE (bounded 1..4 against the server's
    -- own ladder) and an idempotency uuid. THERE IS NO KILL-COUNT PARAMETER —
    -- the threshold is judged against a counter the function reads itself from
    -- player_progress, under the SAME advisory lock hr_apply takes — so a
    -- forged count is not refused, it is unrepresentable.
    -- ⚠ AND IT MINTS NOTHING: no gold, no gems, no items, no XP, no multiplier.
    -- It writes ONE flag row (value 1, on conflict do nothing, so a replay is a
    -- refusal) and ONE zero-valued ledger row. The trophy's power is DERIVED
    -- from the kill counters on every read (src/core/trophies.js) and is
    -- already on before this is called, so there is no value here for a forged
    -- or replayed call to move — which is why the CLAUDE.md §1 target property
    -- holds by construction rather than by a clamp. Measured, not asserted:
    -- the migration's §5(e) compares gold/gems/xp/inventory AND accrued_to
    -- across a real claim. NO NEW TARGET: p_user again.
    'hr_trophy_claim(uuid,integer,text,integer,text)',
`,
    where: 'after',
  },
  {
    id: 'drop_market_expire',
    name: "the stale market_expire(integer) allowlist entry",
    /* A REMOVAL (Security M7). `market_expire(integer)` was the pre-market-v2
       name; the function is now hr_market_expire(int) and is asserted NOT
       engine-holdable (§11(e) refuses it to hr_engine), so the old name
       pre-approves a function that does not exist. Its two lines are the
       declared removals for this link in tests/run-sql-tests.mjs PART 1f-ii. */
    find: `    -- writes, but only the "return the lapsed seller's own goods" path, capped at 200
    'market_expire(integer)',
`,
    add: '',
    where: 'replace',
  },
  {
    id: 'tick_settle_shadow_state',
    name: "the c_engine_allow hr_tick_settle signature (link 13)",
    find: `    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb)',\n`,
    add: `    -- ── RESTATED 2026-09-23 — THE TENTH ARGUMENT (M3 shadow-state chain) ─
    -- A REPLACEMENT, not an insertion: this chain's first, and the removed
    -- line is declared in tests/run-sql-tests.mjs PART 1f-ii. The entry is
    -- keyed on \`regprocedure\`, so a signature change is a DIFFERENT string
    -- and the old one now names a function that does not exist — reported
    -- under \`lost\` while the real door raises
    -- \`engine_execute_outside_allowlist\` on the nightly cron every night.
    --
    -- ⚠ THE CLAIM IS UNCHANGED, AND IT IS RE-DERIVED RATHER THAN CARRIED.
    -- The tenth argument is \`p_shadow_state jsonb\`, and it is the ONLY
    -- caller-supplied value on this function that is neither checked against
    -- the database nor handed to hr_apply. It does not need to be, because it
    -- cannot reach player value at all:
    --   * IT IS WRITTEN ONLY ON THE SHADOW BRANCH, the branch with no
    --     hr_apply call in it, under the same row lock as the watermark it
    --     chains. On the ARMED branch a non-null one is REFUSED
    --     (\`shadow_state_while_armed\`) before hr_apply is reached — never
    --     ignored, because a carrier silently dropped on the branch that pays
    --     is how a stale proposal would be believed.
    --   * IT IS STORED VERBATIM AND READ BACK BY THE SAME ROLE that wrote it,
    --     into \`hr_tick_ownership.shadow_state\` — a column on an operator
    --     table that no client role can read or write, bounded by its own
    --     CHECK constraint, and CLEARED together with \`shadow_accrued_to\`
    --     the moment an armed settle succeeds.
    --   * NOTHING READS IT TO DECIDE A NUMBER A PLAYER CAN SPEND. Its only
    --     consumer is the next SHADOW window, whose entire output is
    --     \`hr_tick_shadow\` — classified \`operational\` +
    --     \`player_value_exempt\` in tests/restore-census.baseline.json on
    --     exactly the basis that losing every row of it costs a measurement
    --     and not a progression.
    -- NO NEW TARGET: p_user is still the parameter the engine already passes
    -- to hr_apply and hr_state_of, and every other check of the fence — the
    -- lease, the watermark CAS under \`for update\`, the declared-window
    -- binding, the version — is untouched and runs in the same order.
    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb,jsonb)',\n`,
    where: 'replace',
  },
  {
    id: 'tick_probe',
    name: 'the c_engine_allow array head (link 16)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-10-06 — THE SHADOW PARITY PROBE (Security ruling 1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with \`<> all (...)\`.
    --
    -- READ-ONLY (STABLE): the fetch returns ONE open probe row of ONE
    -- character, and only to the holder the ROSTER leased that character to,
    -- inside the lease. Its payload is a snapshot the engine itself built from
    -- hr_state_of, which hr_engine already reads for any character it names.
    -- NO NEW TARGET: (p_user, p_slot) is the pair the engine already passes to
    -- hr_state_of and hr_tick_settle.
    'hr_tick_probe_fetch(text,uuid,integer,text)',
    -- NOT READ-ONLY, and the claim rests on its WRITE TARGET: its only write
    -- is the operator table the probe owns (RLS forced, no policy, no client
    -- or engine grant, classified operational + player_value_exempt). It
    -- writes no player_state, no ledger, no inventory, no hr_tick_ownership
    -- (it takes no row lock either), no shadow row and no frame — proved by
    -- execution over EVERY user table's transaction tuple counters in its
    -- migration's p3. SELF-VALIDATING: the caller names a holder, a character
    -- and a window, and the window must be the character's journalled SHADOW
    -- CHAIN HEAD under a lease the roster stamped — so it can only measure a
    -- span the fence actually tiled, never invent one, and an armed channel
    -- cannot reach it at all. Nothing reads its rows to decide a number a
    -- player can spend, rank or trade. NO NEW TARGET.
    'hr_tick_probe_commit(text,uuid,integer,text,timestamp with time zone,timestamp with time zone,text,bigint,jsonb,jsonb)',
`,
    where: 'after',
  },
  {
    id: 'party_settle',
    name: 'the c_engine_allow array head (link 14)',
    find: '  c_engine_allow constant text[] := array[\n',
    add: `    -- ── ADDED 2026-09-23 — THE PARTY FENCE AND ITS PREDICATE (M8 S2) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with \`<> all (...)\`.
    --
    -- ⚠ hr_party_tick_settle IS NOT READ-ONLY, and the claim rests on
    -- SELF-VALIDATING, re-derived rather than carried across from
    -- hr_tick_settle's entry. It is the world tick's ONE door to player value
    -- for a PARTY, and its whole caller-supplied surface is a holder name, a
    -- party id, a window [from,to), an idempotency uuid and an array of 1..4
    -- member objects — every one of which is CHECKED AGAINST THE DATABASE
    -- before a value moves:
    --   * THE LEASE, at party grain. The caller must name a party the ROSTER
    --     handed it, in its own holder name, inside the lease window.
    --     hr_party_roster is executable by \`hr_tick\` and by NOTHING ELSE, and
    --     hr_engine is asserted NOT to hold it, so a settling role
    --     structurally cannot stamp its own lease.
    --   * THE PARTY LOCK, taken FIRST, which is what serialises a settle
    --     against a join, a leave and a kick.
    --   * THE WATERMARK CAS, the PARTY's, computed once under that lock and
    --     byte-identical in every term to hr_tick_settle's own.
    --   * INVARIANT 8, PER MEMBER: \`player_state.accrued_to\` must EQUAL the
    --     party watermark. An inequality either way is a broken invariant and
    --     the whole call is refused — there is no branch that reconciles.
    --   * THE LIVE MEMBER SET, re-counted UNDER THE LOCK and asserted equal to
    --     the declared set with no member named twice. A subset is a partial
    --     settle, which pays some members a split computed from all of them —
    --     a mint, and the one defect that cannot be recovered after the fact.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE per member
    --     (\`delta->>'accrued_to' = p_window_to\`), and the delta's top-level
    --     key set is asserted to be a solo combat settle's, so attribution
    --     cannot ride in the delta and no unknown key can reach hr_apply.
    --   * AND THEN hr_apply RE-VALIDATES EVERY INVARIANT regardless of caller.
    --     It is the only money writer; this function computes and fences and
    --     never moves a value except through it, once per member, inside ONE
    --     transaction whose savepoint rolls the whole fan-out back if any
    --     member cannot be paid.
    -- NO NEW TARGET: the members it names are (user, slot) pairs the engine
    -- already passes to hr_apply and hr_state_of. The holder of hr_apply can
    -- already WRITE any character it names; this is strictly NARROWER.
    --
    -- ⚠ hr_partied IS READ-ONLY, which is the strongest form an entry here can
    -- take: \`stable sql\`, one EXISTS over party_member joined to party_hunt,
    -- no row written, so it cannot be replayed into a gain. NO NEW TARGET —
    -- (p_user, p_slot), the same pair again. WHY THE ENGINE NEEDS IT: it is
    -- invariant 8's fence at the intent door. A partied character's own
    -- \`accrue\` is refused \`party_settle_required\` and every other
    -- collectsFirst verb \`party_hunt_running\`, because the timing of an
    -- ordinary client intent would otherwise re-price a window three other
    -- players are paid from — CLAUDE.md §1's target property failing by timing
    -- rather than by number. No client role holds it: a client-callable
    -- membership predicate is an oracle it can sweep.
    'hr_party_tick_settle(text,uuid,timestamp with time zone,timestamp with time zone,uuid,jsonb)',
    'hr_partied(uuid,integer)',
`,
    where: 'after',
  },  /* ── LINK 15 — hr_ops STAYS A SINK (four insertions, no removal) ─────── */
  {
    id: 'hr_ops_sink_decl',
    name: 'the declare block (link 15: v_ops_reach)',
    find: '  v_ungated       jsonb;   -- A9: client-callable SECURITY DEFINER with no rate gate\n',
    add: '  v_ops_reach     jsonb;   -- T-5: the pg_net sink hr_ops reachable by a client/engine role\n',
    where: 'after',
  },
  {
    id: 'hr_ops_sink_check',
    name: 'check (9), before the report is built (link 15)',
    find: '  v_report := jsonb_build_object(\n',
    add: `  -- (9) T-5 — hr_ops STAYS A SINK (2026-09-28). hr_ops holds the operator-only
  --     routines that read net._http_response, a table PUBLIC can read and our
  --     roles cannot revoke. Keeping hr_ops out of PostgREST's exposed list is
  --     half the property; the other half is that no client or engine role can
  --     USE the schema, CREATE in it, or EXECUTE anything in it — reachability
  --     is the arming condition. tests/pg-net-queue-unreachable.mjs Q-5 guards
  --     the repo; this asks the CATALOGUE, so a grant typed in the dashboard, by
  --     support or by a platform migration is a finding by the next nightly run.
  --     The roles are the six the sink was built against — PUBLIC, anon,
  --     authenticated, service_role, hr_engine, hr_tick — and the two LOGIN
  --     roles those are reached through before SET ROLE: authenticator
  --     (PostgREST) and hr_engine_login (the edge); both are NOINHERIT, so only
  --     a DIRECT grant to them reads here (Security, 2026-09-28). Superusers
  --     and pg_read_all_data (USAGE on every schema, no EXECUTE) are the owner
  --     class and are out of scope by construction. A role that does not
  --     exist is skipped (this file must stand alone), and so is a database
  --     with no hr_ops at all: no sink, nothing to reach. prokind is NOT
  --     filtered — a procedure or an aggregate in hr_ops is reachable too.
  if exists (select 1 from pg_namespace where nspname = 'hr_ops') then
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_ops_reach from (
      select 'schema:' || r.role || ':' || pv as g
        from (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
        cross join unnest(array['USAGE','CREATE']) pv
       where (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_schema_privilege(r.role, 'hr_ops', pv)
      union all
      select p.oid::regprocedure::text || ':' || r.role
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
       where n.nspname = 'hr_ops'
         and (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_function_privilege(r.role, p.oid, 'execute')) x;
  else
    v_ops_reach := '[]'::jsonb;
  end if;

`,
    where: 'before',
  },
  {
    id: 'hr_ops_sink_report',
    name: 'the report object (link 15: hr_ops_reachable)',
    find: "    'ungated_client_rpcs',             v_ungated);\n",
    add: "    'hr_ops_reachable',                v_ops_reach,\n",
    where: 'before',
  },
  {
    id: 'hr_ops_sink_strict',
    name: 'the strict-mode raise condition (link 15)',
    find: '                or jsonb_array_length(v_ungated) > 0) then\n',
    add: '                or jsonb_array_length(v_ops_reach) > 0\n',
    where: 'before',
  },
];

const patchById = (id) => {
  const p = PATCHES.find((x) => x.id === id);
  if (!p) throw new Error(`derive-grant-hygiene: no patch with id "${id}"`);
  return p;
};

/**
 * Apply `patchIds` to the detector block extracted from `baseSql`.
 * `patchIds` defaults to link 1's, so the historical one-argument call — which
 * other modules make — behaves exactly as it did.
 */
export function derive(baseSql, patchIds = LINKS[0].patchIds, baseName = BASE_FILE) {
  const block = extractBlock(baseSql);
  if (!block) throw new Error(`could not extract hr_assert_grant_hygiene from ${baseName}`);
  let out = block;
  for (const id of patchIds) {
    const p = patchById(id);
    const n = out.split(p.find).length - 1;
    if (n !== 1) {
      throw new Error(
        `anchor "${p.name}" matched ${n} times in ${baseName}'s hr_assert_grant_hygiene (need exactly 1).\n`
        + '  The base body moved. Fix the anchor rather than letting the derivation\n'
        + '  silently no-op — a patch that did not apply is a fix that did not land.');
    }
    out = out.replace(
      p.find,
      p.where === 'after' ? p.find + p.add
        : p.where === 'replace' ? p.add
          : p.add + p.find);
  }
  return out;
}

/**
 * The derived body for one link, taking its base from the base file's COMMITTED
 * derived block when that base is itself a derived target. Link 2's base is
 * link 1's output, so the chain cannot drop what link 1 recorded.
 */
export async function derivedFor(link) {
  const sql = await readFile(MIG(link.base), 'utf8');
  const isDerivedBase = LINKS.some((l) => l.target === link.base);
  const baseBlock = isDerivedBase ? committedBlock(sql) : null;
  if (isDerivedBase && baseBlock === null) {
    throw new Error(`${link.base} has no ⟦DERIVED hr_assert_grant_hygiene⟧ block, so ${link.target} `
      + 'cannot be derived from it. Re-derive the earlier link first.');
  }
  return derive(isDerivedBase ? baseBlock : sql, link.patchIds, link.base);
}

export async function derived() {
  return derive(await readFile(MIG(BASE_FILE), 'utf8'));
}

/** The block currently committed inside the target migration, between markers. */
export function committedBlock(targetSql) {
  const s = norm(targetSql);
  const i = s.indexOf(BEGIN_MARK);
  const j = s.indexOf(END_MARK);
  if (i < 0 || j < 0) return null;
  return s.slice(i + BEGIN_MARK.length + 1, j);
}

// ── CLI ──────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const isMain = isEntryModule(import.meta.url);

export async function checkDerivation() {
  const problems = [];
  /* ⚠ THE LINKS ARE WALKED IN ORDER and each one's base is read from disk, so a
     hand edit to link 1's committed block is reported BY LINK 1 and then again
     as a mismatch in link 2 — loudly, twice, rather than silently absorbed. */
  for (const link of LINKS) {
    let want;
    try { want = await derivedFor(link); }
    catch (e) { problems.push(e.message); continue; }
    let targetSql;
    try { targetSql = await readFile(MIG(link.target), 'utf8'); }
    catch { problems.push(`${link.target} is missing — the derivation has nothing to grade.`); continue; }
    const have = committedBlock(targetSql);
    if (have === null) {
      problems.push(`${link.target} has no ⟦DERIVED hr_assert_grant_hygiene⟧ block — the derivation `
        + `markers are gone, so nothing is checking that its restated detector came from ${link.base}'s.`);
      continue;
    }
    if (norm(have) !== norm(want)) {
      problems.push(
        `${link.target}'s hr_assert_grant_hygiene is NOT ${link.base}'s body + the declared patch.\n`
        + `    committed md5 ${md5(norm(have))}\n`
        + `    derived   md5 ${md5(norm(want))}\n`
        + '    Either the base moved (re-derive: node tools/derive-grant-hygiene.mjs --write) or the\n'
        + '    committed block was hand-edited — which, on THE DETECTOR, means a check may have been\n'
        + '    deleted while every self-check in the file still passed.');
    }
  }
  return problems;
}

if (isMain) {
  if (argv.includes('--report')) {
    for (const link of LINKS) {
      const want = await derivedFor(link);
      console.log(`${link.base}  →  ${link.target}`);
      console.log(`  derived block   ${want.length} bytes  md5 ${md5(norm(want))}`);
      console.log(`  derived prosrc  ${innerBody(want).length} bytes  md5 ${md5(innerBody(want))}`);
      for (const id of link.patchIds) console.log(`  + ${patchById(id).name}`);
    }
    process.exit(0);
  }
  if (argv.includes('--write')) {
    /* IN ORDER, because link 2's base is link 1's committed block: writing them
       out of order would derive link 2 from a stale link 1. */
    for (const link of LINKS) {
      const want = await derivedFor(link);
      const path = MIG(link.target);
      const targetSql = norm(await readFile(path, 'utf8'));
      const i = targetSql.indexOf(BEGIN_MARK);
      const j = targetSql.indexOf(END_MARK);
      if (i < 0 || j < 0) {
        console.error(`${link.target} has no ⟦DERIVED hr_assert_grant_hygiene⟧ / ⟦/DERIVED …⟧ markers`);
        process.exit(1);
      }
      const next = targetSql.slice(0, i + BEGIN_MARK.length + 1) + want + targetSql.slice(j);
      await writeFile(path, next, 'utf8');
      console.log(`spliced hr_assert_grant_hygiene into ${link.target} (md5 ${md5(norm(want))})`);
    }
    process.exit(0);
  }
  const ps = await checkDerivation();
  if (ps.length) { for (const p of ps) console.error('  x ' + p); process.exit(1); }
  console.log(`hr_assert_grant_hygiene derivation in sync (${LINKS.length} links, `
    + `${PATCHES.length} patches)`);
}
