# Security review 2026-12-12: v0.3.9 (1206 to 1214, the loot way, S-98 to S-104)

security-engineer, 2026-12-12. Tip reviewed: `origin/set/v0.3.9` at `fd1383a8ec`, scope `git diff origin/set/v0.3.8...origin/set/v0.3.9` (148 files). Every v0.3.9 change that moves gold, items, drops or XP: `1206` (the Shop's armory), `1207-piece-drop-notice` (a piece is news; the Shop's Sell tab sells Rares), `1209` to `1211` (the newcomer pace), `1207-party-lead-give` (a new client verb), `1212` + `1213` (party pay, Bold's last line, the Ford's piece row), `1214` (the recruit's way pick), and the hr-accrue engine: `src/core/prize-fit.js` lootFitOf, `drops.js` rollDropTable `fits`, `hunt-rewards.js` payPersonal (S-104), `xp-share.js` / `danger.js` (S-102). Apply order (`node tools/release-plan.mjs`, exit 0): the hr-accrue edge first, then 1198 to 1214 (1206 EDGE-ORDER after, 1212 either). House standard: `security-review-2026-12-11-v038.md`.

**What was attacked.** The final bodies on the replayed chain (PGlite, the whole chain; each file's own §4 self-check executed in the boot), read from `pg_proc` (`dump-bodies.mjs`), the pre-1209 image booted with `upTo` for the edge-first window. Probes: `.claude/coordination/security-review-2026-12-12-v039-probes/v9-probes.mjs` (7 probes; `node <that file>`, `--only=V9-n`): pure probes over the shipped core and data, client presses as `authenticated` with the claim PostgREST sends, the trigger fed as the owner. `q.mjs` (one read-only query on the replay, `HR_UPTO` for a pre-image) and `armory-bids.mjs` are the reviewer's aids. No production access, no write anywhere but this worktree.

## Verdict: GO

No forged client value reaches gold, an item, XP, another account or a ranking; nothing is minted or duplicated; a refused door writes nothing; grant hygiene is quiet. Nothing Critical, High or Medium, and no change is required before the apply. One record fix (S-103's row had lost its last cell and S-99's read `open`) landed with this review.

| Row | Surface | Verdict | Why, in one line |
|---|---|---|---|
| S-98 | 1206 the armory | GO | 21,000 gp against a vendor bid of 45 to 70 (SQL) and 0 (edge); no recipe, salvage or collection credit consumes or counts a bought weapon; SQL and edge charge the same; `shown` can only refuse (V9-2) |
| S-99 | 1207 piece drop notice, Shop Sell Rares | GO | A client writes no event; an event naming another account's piece, a non-uuid, a missing piece or a number posts nothing; the line is the row's words even when the event lies (V9-5); the sale is 1072's `hr_piece_sell`, unchanged |
| S-100 | 1209 to 1211 newcomer pace | GO | Ceilings 1.8x at Levels 1 to 9, Level 10 up unchanged; in the edge-first window every new ceiling sits under the OLD bound x `value_headroom` 3 (V9-3), so no honest window is `value_over` and the refusal fuse ends no session |
| S-101 | 1207 party lead give | GO | Stranger, non-leader, own seat, emptied seat refused; a key reused for another seat `intent_mismatch`, crown unmoved; every writer of the crown (leave, kick, disband, drop through carry_on, pending_take, party_start, join_for, sweep) holds the party row lock, so give and a leave serialize (V9-4) |
| S-102 | 1212 + 1213 party pay | GO | A party share is lone x 1.15 / heroes, under the unchanged lone ceiling while partyPay < 2 (`gen-danger` refuses 2); the new rows are advice (`hr_ground_pay`, no client grant) and one piece chance lowered |
| S-103 | 1214 recruit way pick | GO | Unknown set, 2-D array, four sets refused with no hero made; the 2-argument door is gone; the pick is the same creation and kit a hand-made hero picks; once an account (V9-6) |
| S-104 | loot-way, edge only | GO | Over 648 ways x 357 drop rows, the fit lands a gear row only where `fitsWay` does; one die a row whatever is worn; a fitted roll never lands outside the unfitted; no weapon = unfiltered (V9-1). It only removes, so the DB's per-seat item bound holds unchanged |

## Required changes

None. (Landed with this review, record only: S-99's last cell `open` -> the review; S-103's missing last cell added; each of S-98 to S-104 names this review.)

## Findings, ranked

| ID | Surface, code path | Status | Trigger | Blast radius | Severity | Fix | Caught today? |
|---|---|---|---|---|---|---|---|
| F-1 | `hr_recruit_company(text[],uuid,text[])` (1214:211) revokes from `public, anon` only, so `service_role` keeps EXECUTE (as 1136 did) | INFO (pre-existing) | A caller holding the service key | None: the body reads `auth.uid()`, null under service_role -> `not_signed_in` | Info | R-1 | V9-7 names it |
| F-2 | S-104's fit is the engine's alone: the database bounds a seat's items by the UNFILTERED table (`hr_hunt_kill_bounds`, 1076) | INFO (by design, N-11/N-13 edge trust) | A forged engine ignoring the fit | That hero gets another way's pieces at the old pace: what it got before v0.3.9 | Info | None needed (accepted) | V9-1 proves the shipped engine |
| F-3 | `hr_danger_level_xp_max` x `value_headroom` 3 (1209, `hr_hunt_apply_member`) | INFO (pre-existing mechanism, 1.8x larger at Levels 1 to 9) | A forged engine at the cap every window | Level XP at most 3x the new ceiling (Level 5: 8,370 a kill), journalled, the refusal fuse beyond it | Info | None (the headroom is the house's) | V9-3 measures it |
| F-4 | `hr_world_notice_rare` (1207:381) journal key `(session, item, found_at)` | INFO | Two pieces of one base clamped to one instant in one window | The second piece is not announced (no value) | Info | None | No |
| F-5 | `hr_party_drop` reads the party without its own lock | INFO (every caller locks first today) | A future caller that does not | A crown on a hero outside the party (no value; the leader's Leave recovers) | Info | R-2 | Reasoned: callers read |

## Recommended (not blocking)

- **R-1 (F-1).** `1214-recruit-way-pick.sql` line 211: `revoke all ... from public, anon, service_role` (1207-party-lead-give's form), and the same in `tools/gen-catalogues.mjs` wherever it restates the grant.
- **R-2 (F-5).** `hr_party_drop`: `select ... for update` on the party row, so the helper is safe on its own and the crown's every writer is serialized by construction.

## What held

| Attack | Result | Evidence |
|---|---|---|
| Authority | `hr_party_lead_give` and `hr_recruit_company` the only client doors, both in the baseline; the land, the trigger, the danger, death, ground-pay and piece twins closed to anon and authenticated; every definer pins `search_path`; no catalogue readable to a client; `hr_assert_grant_hygiene(true)` quiet | V9-7, the files' §4 |
| Buy-then-sell (S-98) | Shop 21,000 vs bid at most 70; no recipe input; collection counts loot ops only (`hr_apply` `ev:loot:`) | V9-2, `hr_apply` |
| Forged news (S-99) | Client insert refused; four forged events, zero lines; the line names the row's rarity and Traits, not the event's | V9-5 |
| Edge-first window (S-100) | New ceiling <= old bound x 3 at Levels 1 to 12 (Level 5: 2,790 vs 4,650) | V9-3 |
| Party authority and races (S-101) | Refusals before any write; key replay bound to the seat; the party row lock orders every crown writer | V9-4, bodies |
| XP bound (S-102) | Lone ceiling unchanged; a party share below it by construction | `gen-danger` refusal, bound reads |
| Grant shape (S-103) | Refusals before budget or lock; once an account (`recruits_taken`) | V9-6, 1214 §4 |
| Loot stream (S-104) | Same draws, subset landings, no re-weighting | V9-1 |

## Residual risk accepted

- Edge trust, as before (N-11, N-13): the way fit (S-104), the party split (S-102) and Bold's break-off are the engine's; the database bounds the count, the table and the lone ceiling.
- A forged engine's Level XP at low Levels is 1.8x larger in absolute terms (F-3), still 3x the ceiling at most and journalled.

## Guards run (exit codes seen)

On the set (`fd1383a8ec`): `v9-probes.mjs` exit 1 on its first run (V9-4 and V9-5 harness: a two-seat party closes on a leave, the piece insert's columns), fixed in the probe; the whole file then exit 0, all seven HELD; `node tools/release-plan.mjs` 0; `node tests/schema-drift.mjs` 0 (the committed fingerprint, second apply of the 16-file staged tail byte-identical). Not run: the lanes' own guards (`personal-loot-play`, `trait-pieces-db`, `recruits`, `party-ui`, `hunt-core/danger`), already green on their lanes and judged by the set's GitHub run; no guard was edited, so no mutation proof is owed.

## Addendum: S-106, the coin re-cut (1217 + 1218, edge coinPm)

security-engineer, 2026-12-12. Tip reviewed: `origin/set/v0.3.9` at `dda702fedc`. Scope: `1217-pay-bands-coin-danger-catalogue.generated.sql` (EDGE-ORDER after: `hr_danger_grounds.coin_pm_max` rises on seven grounds), `1218-pay-bands-coin-ground-pay.generated.sql` (the advice's gold rows), `src/data/danger.js` coinPm and `src/data/ground-pay.js`. Probes V9-8 to V9-10 in the same file (`--only=V9-8` etc.).

### Verdict: GO

| Question | Answer | Evidence |
|---|---|---|
| Can the raised ceiling be reached by anything but an honest kill? | No client path. `coin_pm_max` is generated from the coinPm the engine reads (`gen-danger --check` exit 0), and each of the seven new values equals the engine's own most a kill pays, rerun over every step at the ground's entry Level; no verb, no client field, no client read. Only the edge's settle meets it; a forged engine's headroom (x3) rises with it (F-6) | V9-8, V9-9 |
| Edge-first window: are over-ceiling kills refused, not minted? | Not minted, and in fact **not refused either**: the lane's note was wrong on the mechanism. `hr_hunt_apply_member` holds a window's gold to kills x the ground's largest gold row x `coin_pm_max`/1000 x `value_headroom` 3. The largest rise is x1.286 (Muster 6,105 -> 7,849; the others x1.05 to x1.16), so the new edge's honest pay lands under the old bound with room. No `value_over`, no refusal fuse, no delayed pay. The window is safe in either order | V9-8 (old ceilings read on the chain up to 1215) |
| Does anything else read these rows as a gold grant? | No. `coin_pm_max`'s one reader is `hr_danger_bound`; its `coin_pm` is read only by `hr_hunt_apply_member`'s value bound (it widens a refusal line, it pays nothing). The 1218 rows feed `hr_ground_pay` -> `hr_gold_estimate_view` / `hr_keep_going_ground` (state sections, display), none of which writes the ledger or a purse; no client role runs any of them; the old `hr_gold_estimate` door is dropped | V9-9, 1218 §4 (e) |
| Ledger rows intact? | Yes. Neither file touches `player_ledger` or `account_wallet`; a second apply of both over a chain holding a hero's ledger row leaves ledger, purses, heroes and accounts byte-identical; 1218's in-file probe rolls back (`ROLLBACK_PROBE`, VERIFY(i)) | V9-10 |

| ID | Surface | Status | Trigger | Blast radius | Severity | Fix |
|---|---|---|---|---|---|---|
| F-6 | `coin_pm_max` x `value_headroom` 3 (1217, `hr_hunt_apply_member`) | INFO (pre-existing mechanism, at most 1.29x larger on seven grounds) | A forged engine at the cap every window | Coin at most 3x the new ceiling, journalled; the same class as F-3 | Info | None (the headroom is the house's) |
| F-7 | 1217's staged note and S-106's row said a window kill over the old ceiling is "refused and rolled back" (it lands, headroom 3), and the row named 1215 for 1217 | RECORD | Reading the apply note | None (the truth is safer than the claim) | Info | Landed with this addendum: the sidecar note and S-106's row corrected |

Guards run (exit codes seen): `v9-probes.mjs --only=V9-8`, `V9-9`, `V9-10` exit 0 each, all HELD (V9-8 and V9-10 threw on their first runs, harness only: the generator reads `HUNT_GROUNDS`, the purse is `account_wallet`, a ledger kind the check allows; fixed in the probe); `node tools/gen-danger.mjs --check` 0; `node tools/gen-gold-estimate.mjs --check` 0; `node tools/release-plan.mjs` 0 (after the note edit). No guard edited, so no mutation proof is owed. No production access.
