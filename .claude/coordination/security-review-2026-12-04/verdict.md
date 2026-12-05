# The pre-release Security review: one verdict

The ONE full adversarial review CLAUDE.md §2 and §3.7 require before money and ranked surfaces move. Tyler approved starting it on 2026-12-04 ("Yes, start it"). Five security-engineer reviewers split the surface (parts A to E, reports beside this file); part E's gap sweep placed all 304 entry points (251 functions, 34 cron jobs, 19 edge verbs) with an owning part.

## Verdict: GO

Every part came back GO-WITH-CHANGES, nothing Critical. Every required change has landed on the set (`lane/bench-cut-assembled`, pushed to `next`), each with a regression test built from the reviewer's exploit that fails without the fix. The Coordinator checked each against its diff and its test's exit code on the merged set (§2: no second round unless a fix changed the design; none did).

| Part | Finding | Severity | Fix (lane, commit) | Test that proves it |
|---|---|---|---|---|
| A | Two NPC sale prices for 17 items (edge vs vendor table) | Medium | sec-fix-a 05494ca777 (one view; Catacomb dial) | vendor-one-price, --mutate 4/4 |
| A | hr_bank_move read its key before the lock (a racing resend moved twice) | Low | sec-fix-a (1129-press-keys-hold) | key-under-lock KL-BANK, --mutate 8/8 |
| A | hr_offer_send early key read leaked which heroes share an account | Low | sec-fix-a | player-offers PO-ORACLE, --mutate 21/21 |
| B | A job's output and a plot's yield read at settle (a catalogue change could be timed) | Medium | sec-fix-b a96b5b5e15 (1129-terms-at-start) | trade-jobs TJ-TERMS, farm-company FC-TERMS |
| B | Jobs/harvests past Storage and bag caps | Low | sec-fix-b (refuse at start/harvest) | TJ-ROOM, FC-ROOM |
| B | Shop and unlock buys charged the current price, not the shown one | Low | sec-fix-b (1130-unlock-shown-price; shop at the edge) | G-SHOWN, SG-SHOWN, U-SHOWN |
| C | A carry-in dodged a foreseen Bold death (LIVE since 2026-11-03) | High | sec-fix-c 15724860d6 + c2/c3/c4 (1129-carry-horizon: lands at hr_hunt_lever_at) | hunt-sessions-settle CARRY-HORIZON, CARRY-IN; hunt-carry-race R5/R6 (PG17) |
| C+E | "All come home", company line, item locks, loot plans and dark verbs written mid-hunt | Medium | sec-fix-c (1130-lever-sweep) | lever-horizon-sweep (finds writers by column), selftest 9/9 |
| C | Level XP ceiling read after the credit it bounds | Low | sec-fix-c | VALUE-CEILING (sec-c3 mutant 1/1) |
| C | hr_flame_stoke_set never replayed its key (dark) | Low | sec-fix-c | sweep play |
| D | Players could insert bug reports directly and backdate them past the daily cap | High | sec-fix-d 46625ec368 (1032 §5b) | bug-triage arm 4 |
| D | Clans could take staff names and tags | Medium | sec-fix-d (1129-clan-review-d hr_name_reserved); confusables qa16-server (1134) | social-layer SL-NAMES |
| D | Invite spam, an officer lifting a leader's ban, public clan ledgers | Low | sec-fix-d | SL-INVITE-NO, SL-BAN, SL-LEDGER |
| E | A GM's burned bones reached the world fire (every hero's XP rate) | Medium | sec-fix-e 4be340237c (1129-gm-wall-shared) | gm-tools GM-W-FIRE, --mutate 66/66 |
| E | Tally paid the catalogue's gold at collect, not at take | Low | sec-fix-b (1131-tally-terms-at-take) | tally-tasks TT-14 |
| E | A dead hr_buy_hero_slot row on the GM door list | Low | sec-fix-e (grant-hygiene check 10) | gm_door_dead_names, strict |
| E | GM actions had no daily cap | Low | sec-fix-e (caps + alerts) | gm-tools |
| A (class) | 56 keyed verbs read their key before their lock | Class | keys-under-lock 4ef2b547df (1130-keys-under-lock: hr_intent_replay holds the key) | key-under-lock KL-KEYED census + KL-RACE, --mutate 16/16 |

## Found by the fixes, fixed with them

- The engine built each settle window's hero at the window's starting Level, so a closed page played worse after a Level-up (settle-window-parity 3f09ca6a20; engine-parity window-cut arm; settle-properties now covers Level-ups).
- Three staged files compared millisecond-cut stored times with microsecond now() and failed only on PostgreSQL 17 (1120, 1129-carry-horizon, 1132). The class is closed: every local replay now runs on a microsecond clock (us-clock-replay 63c6bba511; pglite-template --verify clock arm).

## Accepted residual risk (stated, not blocking)

- GM MFA (aal2) is written as a switched-off spec (13-security-list N-16); it turns on after Tyler enrolls the GM accounts.
- The castle (3 stale catalogue rows, public clan tables) must be fixed before its switch lights (N-15). Hidden today.
- Plot upgrade, the replant's automatic seed buy and trait buys charge with no shown-price check (S-63); amounts are small and journalled.
- Offers' gold path: up to 2M out and 2M in per account per day, logged with both accounts, kept 180 days.
- True concurrency was judged on PostgreSQL 17 in CI and reasoned from lock order; the production dry run ran on one connection.
- Shared purse and bag can still force an early gold_out / bag_full end mid-window (S-58).

## Not covered by this review

Production drift and the live edge hash (no production access in the review; the apply re-measures live-hash with --live --write and checks the deployed payload_sha256 against pack-edge --hash). Crowns: no code exists yet, and no Crowns store ships before its own review.
