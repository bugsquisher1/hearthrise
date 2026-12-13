# Security review 2026-12-12: v0.3.10 (one kind of hunt: 1219 to 1227, S-89 addendum, S-107)

security-engineer, 2026-12-12. Tip reviewed: `origin/set/v0.3.10` at `61663a6cc3`, scope `git diff origin/release/v0.3.9...origin/set/v0.3.10` (169 files). Every v0.3.10 change that moves Level XP, gold, drops, prices or a gate: `1219` (the road's pick loses its party size; `hr_road_grounds.party` / `solo_from` dropped), `1220` to `1223` and `1226`, `1227` (Wickstead from Level 10: band, road, monster rows, coin ceiling, advice), `1224` (Level steps 16 to 20), `1225` (the per-hero costs, re-pinned on that curve), and the edge (`src/core/hunt/xp-share.js`, `src/data/core-model.js`, `danger.js`, `monsters.js`, `ground-pay.js`, `hunt-grounds.js`). Every file through 1218 is applied on production. House standard: `security-review-2026-12-12-v039.md`.

**What was attacked.** The final bodies on the replayed chain (PGlite), each file diffed against the applied file it follows, and production's image booted with the chain through 1218. Probes: `.claude/coordination/security-review-2026-12-12-v0310-probes/v10-probes.mjs` (8 probes; `--only=V10-n`; `--old=<a git archive of release/v0.3.9's src and supabase/functions>` for the old-edge arm). The window probe plays the real edge through the tick door, fours on Steady, on both database images. No production access, no write outside this worktree.

## Verdict: GO

No forged client value reaches Level XP, gold, an item, a price or a ranking: the release adds no client door and no client field. The ceilings hold every honest kill and are the engine's own most. The falling curve writes no player row and pays nothing for a rise. No code change is required. The order is a condition of the GO: **the edge first, then 1219 to 1227 at once, in order.**

| Question | Answer | Evidence |
|---|---|---|
| Can a client forge a value that reaches XP, gold, items, a price or a ranking? | No. The pick is reached only through `hr_keep_going_ground`, `hr_keep_going_press` and the cron sweep, none a client door; its Levels and pays are the server's sections. The set of functions a client may run is identical before and after | V10-7, V10-8 |
| Do the ceilings bound every honest kill and nothing more? | Yes. 1.38 million cells (every ground and step, 135 Levels from 1 to 400, one to four heroes): none over. Each `coin_pm_max` equals the engine's own most (Wickstead 27,212 of 27,212). A hero under the entry Level pays no more than one at it | V10-1 |
| Does the falling curve change a stored Level, points, refunds or rankings in a way that can be farmed? | Levels rise by 0 to 2 and never fall; Level XP, purse, ledger and talents are byte-identical after two applies. Talent points are a function of the Level, so a death and a climb back grant none twice. No price moves. The level board ranks raw Level XP, so no place changes | V10-5, V10-6 |
| Between the edge deploy and the applies, is an honest hunt refused or over-credited? | Over-credited: no. Refused: no kill; one kind of death, from Level 63 up (F-1) | V10-2, V10-3, V10-4 |
| Does dropping the columns break a reader? | No. No body or view reads them, no three-argument caller is left, and neither the v0.3.9 client nor edge names the table, the pick or the columns. The state sections keep their shape | V10-7, grep of `origin/release/v0.3.9` |
| Is the release-plan order right? | Yes: edge first, then 1219 to 1227. It refused at the start (six files unclassed); it exits 0 with the tokens below | `node tools/release-plan.mjs` |

## The edge order, file by file (landed in each sidecar)

| File | Class | Why |
|---|---|---|
| 1219, 1220, 1221 | either | No edge reader (already classed) |
| 1222 | either | Edge first, Wickstead's coin a kill is at most 354 gp under an old bound of 925; Level XP reads the hero's Level, not the row; every monster's item table is unchanged. Rows first only widens |
| 1223 | either | Two monsters' health, up 1; the engine reads its own bundle |
| 1224 | **after** | Rows first, the old edge keeps paying the old steps on thresholds that already fell (16,660 Level XP against 10,920 in the same five windows at 660,000 XP), and most deaths from Level 62 up are refused |
| 1225 | **after** | Its self-check is pinned on 1224's curve; no price moves |
| 1226 | either | Wickstead's coin ceiling falls 3%; headroom 3 holds either edge under either row |
| 1227 | either | Printed advice; the engine does not read it |

## Required changes

None in code. Landed on this branch, records only: the six EDGE-ORDER tokens; the stale file numbers in 1219's and 1221's notes; S-100's row, which a renumbering sweep had pointed at 1225 instead of the applied 1211; row S-107 and S-89's missing last cell.

## Findings, ranked

| ID | Surface, code path | Status | Trigger | Blast radius | Severity | Fix | Caught today? |
|---|---|---|---|---|---|---|---|
| F-1 | `hr_death_xp_mode_max` on the old curve against `levelDeathLoss` on the new one (`hr_hunt_apply_member`, `death_xp_over`) | CONFIRMED, numeric (V10-3) | Edge deployed, 1224 not yet applied; a Bold hero of Level 63 or more dies with Level XP between that Level's new and old start (about 5% of the XP from Level 60 to 100) | That hero: its settle is refused every time until 1224 lands, and the sixth refusal in a row forfeits the hunt. No value is minted | Low | Operational: apply 1219 to 1224 right after the deploy, without a pause | V10-3; no standing guard |
| F-2 | `1224` header, lines 31 to 33 (`tools/gen-level-curve.mjs:121`) | RECORD | Reading it at the apply | It says a Level 8 to 20 death may be refused once and then settles. Below Level 62 none is refused (the share of total XP is the lesser price on both curves), and a refused one repeats until the rows land. The sidecar now states the truth | Info | R-1 | No |
| F-3 | `xp-share.js` off the scale (boss halls, called rooms) | INFO | A party of one class in a boss room | Its Level XP a kill rises (a pair 880 to 1150 permille); a mixed party (1600 to 1700) and a lone hero (1150 to 1000) fall. Every share is under the kill's whole XP, so the bound holds by arithmetic | Info | None (the design) | `hunt-core/xp-share` |
| F-4 | `hr_talent_standing` and the `level_up` event | INFO | 1224 lifts a stored Level with no write | No level-up line for that rise; a hero on auto talents spends the points at its next Level. Nothing lost or doubled | Info | None | V10-5 |
| F-5 | `1219` drops a function a sweep may be running | PLAUSIBLE | The keep-going sweep mid-press as 1219 commits | One account's press fails inside its own handler, rolls back and runs again the next minute (a wait longer than ten minutes falls back, as today) | Info | None | Reasoned: `hr_hunt_after_sweep` reads |
| F-6 | `leaderboard_ranked.level` | INFO | Up to five minutes after 1224 | The board prints the old Level beside an unchanged place | Info | None | V10-5 refreshes it |

## Recommended (not blocking)

- **R-1 (F-2).** Correct the ORDER paragraph in `tools/gen-level-curve.mjs` at its next forward file. Not changed here: it would re-issue a staged file for a comment.
- **R-2 (F-1).** Before the deploy, the Coordinator can read whether any live hero holds over 37.8 million Level XP (Level 63 on the new curve). If none does, F-1 cannot occur. This review did not read production.

## Residual risk accepted

- Edge trust, as before (N-11, N-13): the party split and the Level share are the engine's; the database holds a window to three times the ceiling, journalled.
- A hero who passed Levels 16 to 20 on the old curve holds up to 196,000 more Level XP than one who passes them now for the same hours. It is fixed history, not repeatable.

## Guards run (exit codes seen)

`v10-probes.mjs --old=...` 0 (seven HELD, V10-3 INFO); `node tools/release-plan.mjs` 1 before the tokens, 0 after; every `tools/gen-*.mjs --check` 0; `node tests/schema-drift.mjs` 0; `node tests/apply-order-honesty.mjs` 0; `node tests/migration-names.mjs` 0; `node tests/keep-going.mjs` 0; `node tests/level-curve.mjs` 0; `node tests/level-costs.mjs` 0; `node tests/hunt-core/xp-share.mjs` 0; `node tests/party-pay.mjs` 0. The tests this branch's diff touches: `live-hash-drift`, `release-plan`, `selfcheck-no-global-dml`, `companion-codes-severity`, `one-town-work-cut` 0 each; `node tests/run-smoke.mjs` **1**: its edge payload guard reads the deployed v0.3.9 hr-accrue (8979bdb9) against this tree (29514293), which only the release's edge deploy clears. No guard was edited, so no mutation proof is owed.

**Not checked:** production data (whether a hero of Level 63 or more exists); true concurrency (PGlite is one backend, so F-5 is argued, not raced); a live death played through the window (V10-3 compares the engine's price with the server's bound); the v0.3.9 client run in a browser against the new rows (its source was searched); the balance tools, tests and workflow edits in the diff; pace and balance, which are the designer's.

## Addendum: S-43, the House (1228, the hall's works open with the House deed)

security-engineer, 2026-12-12. Tip reviewed: `origin/set/v0.3.10` at `8c6c165283`. Scope: `1228-works-open-with-the-house.sql`, `src/data/hall-works.js` (a comment), `src/shell/windows/house-works.js` (a comment), the refusal's words. Probe V10-9: the chain through 1227, the presses as clients, 1228 applied twice over it.

### Verdict: GO

| Question | Answer (V10-9 unless named) |
|---|---|
| Bought without the House deed? | No: `hall_incomplete`, nothing moved, also while another account holds one. A client can write neither a deed row nor a work row |
| At a wrong price? | No. Lower or 1 gp: `quote_changed`; 0, negative, null: `bad_quote`. The server's price is the same before and after the apply |
| Twice? | No. The same key answers `replayed`; a second key, and the account's other hero, `work_out_of_order`; the sixth work of the day `work_daily_cap` |
| By a non-owner? | No. The verb takes no account, only the caller's own; anon is denied. The deed is the account's, so either of its heroes may buy |
| Does anything else open by accident? | No. `hr_hall_missing` is read by the quote (the press, the plan and the section use it), the works card and its answer, nothing else. No perk, deed, room or Hall check reads it. The "Save for the next work" card now shows earlier, as designed; the apply switches no account's rule on |
| Still journalled and locked? | Yes. The purchase bodies are untouched: hero lock, account sink key, purse row last. Five works, five ledger rows, and gold paid = ledger = purse (4,245,003) |
| The window | Before the apply a House account is refused, pays nothing, and the same key buys once after it. The House hides the works until the server says `open`, so either client is safe on either side |
| EDGE-ORDER | `either`: no edge code reads the gate. Token landed in the sidecar |

**Required changes:** none. Landed: the token; the row's two missing cells.

**Info, accepted:** the price follows the top hero's Level, so a Level 10 company pays 184M for all 20 works where a Level 85 one pays 248M. The works give no power and the house rule prices by the hero's own hour, so this is the designer's.

**Guards (exit codes seen):** `v10-probes.mjs --only=V10-9` 0 (threw once on a cast in the probe, fixed); `hall-work-buy` 0, `hall-works-plan` 0, `hall-works-window` 0, `release-plan` 0, `apply-order-honesty` 0, `migration-names` 0. **Not checked:** two presses racing on a real Postgres (PGlite is one backend; the locks are 1099's, unchanged); the chaos tools merged beside it.

## Addendum: S-108, loot choices (1223, 1230, 1231 and the edge's Trait roll)

security-engineer, 2026-12-12. Tip reviewed: `origin/set/v0.3.10` at `5da858e3b0`, scope `git diff 226818944b...origin/set/v0.3.10` (Rares from Level 1 with ranks at 1/45/85, one in 15 h a hero priced at 40 h, twelve Traits re-homed under Level 45, the seat-fitted base, early carry parts, carry fee 650). Probes V10-10 to V10-12 beside the others; V10-10's old-edge arm reads a `git archive` of `origin/release/v0.3.9`'s src and supabase/functions. No production access.

### Verdict: GO-WITH-CHANGES (both landed on `lane/sec-v0310-loot`)

| Question | Answer | Evidence |
|---|---|---|
| Can a client pick or forge the seat, base, Trait or rank? | No. No client field and no client door: the land is reachable only from the settle, the table takes no client write. The seat fit reads the company's worn sets from the server's read and draws no die; a hero can only steer it the honest way, by what it wears in town | V10-11 (client doors 0) |
| Do the land's bounds cover every honest drop and nothing more? | Every honest drop, exactly: on all 11 grounds the engine's (Trait, slot, base) cells and the catalogue's are the same 83, every rank roll at every depth is inside the server's, each pity step is the honest most (alone, top depth, flame at its ceiling) rounded up. Nothing more of a lie: 20 forged lands on the Mill Cellar refused one lie at a time (rank 2, another ground's or slot's Trait, a rune or Level 80 base, a deeper step, a wrong depth, two Traits on a Rare, early, an extra key, twice, more than the kills, 33, pity one over). A forged ENGINE still lands what the bounds allow: up to 32 pieces a window and a Very Rare, which no engine rolls today (residual below) | V10-11 |
| A loop that makes gold or items from nothing? | None found. A piece cannot change hands (no body sets its owner; no market, trade or clan body reads the table), so an alt farm can only sell to the store: 20 a day an account, at most 12,931 gold each at Level 1. Carry then sell loses everywhere: the best is -12,214 (a Very Rare 1+1, Level 0 to 160), two carries -67,242. No carry part is gear. Overlevelled farming of an early ground: a Level 75 four at Wickstead kills 2.8x the reference, still about 0.3 Rares a hero-hour at the top depth, under its own ground's pay | V10-12; measured with `tools/settle-cost.mjs` (Mill Cellar at Level 1: one Rare per ~47 hero-hours at depth 1) |
| Carry parts and the fee, atomic, locked, journalled? | Yes, unchanged bodies (1144): hero lock, account carry key, depot, piece, then `hr_materials_take` and `hr_apply` in one block, one `shop` row with the parts. `tests/carry-over-db.mjs` green and its 24 mutants caught | carry-over-db |
| The window | **Refused as staged (F-7).** Fixed by the order: rows first, then the edge at once | V10-10 |
| Pieces that exist | Untouched: row, bid and pity byte-identical through the three files applied twice. A held First Rank now asks Wickstead parts (4) where it asked Muster's, and its fee rises 57,278 to 74,461 (the dial) | V10-12 |
| EDGE-ORDER | 1223-loot **before** (was 1229, after), 1230 and 1231 either. `node tools/release-plan.mjs` exit 0, no "?": the edge right after 1223-loot, before 1223-wickstead | release-plan |

### Required changes (landed here, each with its check)

- **C-1 (F-7), the order.** `1229-loot-choices-trait-pieces-catalogue.generated.sql` renamed `1223-loot-choices-trait-pieces-catalogue.generated.sql` (`tools/gen-trait-pieces.mjs` OUT_NAME, `--check` 0; sidecar EDGE-ORDER `before`; 1230's ORDER line). Same sequence as 1223-wickstead, different generator, no shared function (`migration-names` 0). The live-hash baseline's file name follows the rename; its two replay pins (`hr_piece_depth_of`, `hr_piece_top_rank`, which spell the file name) are the Coordinator's to re-seed (`--write --no-live`).
- **C-2 (F-8), the CO-7 proof.** Two of `tests/carry-over-db.mjs` CO-7's mutants measured nothing on this set: "a Level 20 Trait ground" inserts a row 1223 already has (HARNESS, exit 2) and "a base at Level 180" held (the edge there is 639). Replaced by the fee dial back at 500 (+17,060, the case the lane fixed) and a base at Level 240; `--mutate` 24/24.

### Findings

| ID | Surface | Status | Trigger | Blast radius | Severity | Fix | Caught today? |
|---|---|---|---|---|---|---|---|
| F-7 | `hr_trait_pieces_land` pity bound (`pity_step_rare` 0 on a ground with no rank) under the new edge | CONFIRMED, played (V10-10) | The edge deployed before the catalogue, as the sidecar said | Every hunt on every ground under Level 45, for every hero: each settle refused `pity_over` from its first kill (the edge now rolls there and adds pity), the sixth in a row forfeits it. Measured: 0 of 7 windows paid, the hunt ended `server`. Also every deep ground hunted alone (the old step is for 40 h). Nothing minted | High (availability) | C-1 | V10-10 only; no standing guard |
| F-8 | `tests/carry-over-db.mjs` CO-7 mutants | CONFIRMED | The release's proofs for this edited guard | The release gate red (HARNESS) | Medium | C-2 | It was the catch |
| F-9 | The land takes a Very Rare and 32 pieces a window | CONFIRMED (V10-11) | A compromised or bugged edge | That account: up to 20 store sales a day (a Very Rare 129,310 at Level 0) | Low, edge trust (N-11, N-13) | R-3 | No |
| F-10 | The carry fee's margin | INFO | A base above Level 160 ships | Carry then sell mints (a base at 180 holds only down to 639; at 240 it gains 31,845) | Info | CO-7 goes red on that content's row; the content lane raises the dial | CO-7 |
| F-11 | Rares everywhere, 2.7x as often | INFO | Normal play | More `rare_drop` world notices and store gold: about +6% of a Level 1 hero's coin, +4% on the deep grounds | Info | The designer's | EL-SINK |

### Recommended (not blocking)

- **R-3 (F-9).** Refuse `very_rare` in the land while `DROP_HOURS.rolls` lacks it (a `hr_piece_rules` column the generator writes), and hold the window's pieces to a multiple of its expected finds rather than 32.
- **R-4 (F-7).** A standing guard that plays the new edge on the chain without the staged catalogue for every 'after' or 'either' catalogue file, the shape of V10-10: this window class is not otherwise seen.

### Residual risk accepted

Edge trust as before, now on every ground; F-10 until a higher base ships.

### Guards run (exit codes seen)

`v10-probes.mjs --only=V10-10 --old=...` 0, `V10-11` 0, `V10-12` 0; `node tests/carry-over-db.mjs --mutate` 0 (24/24); `node tools/gen-trait-pieces.mjs --check` 0; `node tools/release-plan.mjs` 0; `node tests/migration-names.mjs` 0; `node tests/apply-order-honesty.mjs` 0; `node tests/live-hash-drift.mjs` 1 (the two replay pins above, Coordinator's); LANE DONE lists the rest.

**Not checked:** production (pieces or pity held there); two settles racing on a real Postgres; the client's piece and carry screens; the World notice rate; balance and the seat-fit's feel, which are the designer's.
