# Release state: handover (2026-12-20, 9:15 PM Central)

The open beta has been live since 2026-12-19 at noon Central. Real players are on it: no heavy reads on the live database.

## Live
- **v0.3.34 "Stick Together" is live** (shipped 1:52 PM CT, 2026-12-20). The release commit is 580a6f2816. main recorded it at 2e19318381 (the migration notes and the re-measured live-hash baseline).
- Production has migrations applied **through 1389** (1388-own-party-stays, 1389-trade-fast-start). The edge function hr-accrue is deployed from d314a1e26828, and the rollback copy is 4d3c870b94a9.
- After the ship, the site served 0.3.34, and the logs showed no 5xx and no Postgres errors.
- main is now 00b90e4a9f: v0.3.34 plus Tyler's visual-quality brief (CLAUDE.md §10 and HEARTHRISE-UI-OVERHAUL.md), docs only.

## Next release: v0.3.35 "Better Finds" (NOT shipped)
- The branches `release/v0.3.35` and `lane/v0335` are both at **b042cb39f1**, pushed. Worktree: `R:\the game\the game\.claude\worktrees\v0335`.
- CHANGELOG.md and build-info are already at 0.3.35 "Better Finds".
- **Its own full push run, 50716849957 on b042cb39f1, was still queued when the handover began.** Runs 1 to 4 found reds, all fixed in the commits since. Most were tests that didn't know the new features yet. Before shipping, confirm the b042cb39f1 run is green (or use the test-only path; see below).
- **The nightly gate:** the release run's client-guards step `mutant-gate --nightly-gate` is BLOCKED until a main sweep has seen main's head 00b90e4a9. I started that sweep with `gh workflow run smoke.yml --ref main` (run 50694601339), and it was still queued in the runner queue 5 hours later: check whether runner capacity is stuck. If it finished red or was cancelled, start another sweep on main first.

### What v0.3.35 holds
- carry-rank: Carry over ranks. Carried Traits take the new gear's rank.
- hunt-drops Release 1: Rares more often, early grounds' Traits, Fine gear, Break down, Banded armor at Level 20, armor of every weight, and bigger differences between cuts.
- hunt-drops balance fix (lane/drops-balance-fix 939a7eec25): the EL-SINK ledger model and lootFitOf in src/core/prize-fit.js.
- working-heroes (1425): heroes at work show as working.
- playtest-loop up to loop 13 (Stamina to keep, Tamsin's free first task, a clearer Burning Tower, a beaten boss says what he dropped, and "Depth 1 pays less").
- work-window-tidy and job-walk-home.
- rat-king-call-low (1450, which Tyler approved): a called Rat King is Level 16, and his Drain Rats are Level 14.
- Every Fine item now has its own description, in en, pl-PL and pt-BR. Read receipts are signed as v0335 and v0335b.
- Security review: S-138 (Break down) GO and S-135 (Carry over) GO. Its F1 finding (a Rare with a paid upgrade could still be given) is closed by 1410.

### Taken out of v0.3.35, on purpose
- **item-tip-uses** was reverted with `git revert -m 1` of its two merges. It was missing pl/pt for the item.use_* and bar.* rows, and it had typecheck and IS-4 reds. It also committed a tracked `node_modules` symlink, which wiped node_modules checkouts. `.gitignore` now ignores node_modules: **never track it again.**
- **The steadier level curve (1390–1392)** waits for v0.3.36. It is lane/level-curve-v0336 (32c4fc681d, on lane/v0335 e64cd8438e). level-curve C7 is still red there (mill_cellar 2.54x against 2.08x). The levers row `level.curve` in tools/balance-program/levers/combat.mjs must come back with it (17 brackets).

### v0.3.35's apply order (release-plan marks every one as before the engine)
1378, 1379, 1393, 1394, 1395, 1396, 1397, 1398, 1399, 1400, 1401, 1402, 1403, 1404, 1405, 1406, 1407, 1408, 1409, 1410, 1420, 1425, 1450 (1450 must follow 1404). Then deploy hr-accrue.

### Ship procedure
Run from `R:\the game\ship-0328` (it is detached at main; check out the release branch first):
1. `git fetch origin refs/heads/release/v0.3.35:refs/remotes/origin/release/v0.3.35 refs/heads/main:refs/remotes/origin/main`
2. `git checkout -q -- supabase/.temp`
3. `git checkout -q -B release/v0.3.35 origin/release/v0.3.35`
4. `node tools/ship-release.local.mjs 0.3.35` as a dry run, then `--go`.

A release ships on either:
- A green push run of its commit.
- The test-only path: a commit whose push run COMPLETED red only on tests, followed by a test-only fix commit whose own push run has started and is not red or cancelled.

After the ship:
1. `node tools/migration-note.mjs applied <file> "<evidence>"` for each migration.
2. `node tests/live-hash-drift.mjs --live --write`, then `--no-live`.
3. `migration-names`, then `apply-order-honesty`.
4. Commit to main and push.
5. Check `query_logs` for 5xx and Postgres errors.
6. Start a main sweep (see memory release-gate-sweep).

### Standing release steps (2026-12-23, from v0.3.39)
- **Freeze on the release branch itself.** The frozen commit is `release/vX.Y.Z` with the version bump, the build-info date and the CHANGELOG entry already in it, so ONE push run judges the exact commit that ships. v0.3.38 froze on the set, ran a full dispatch there, then needed a second full run on the release commit of the same tree.
- **Start a main sweep right after every ship** (`gh api -X POST repos/bugsquisher1/hearthrise/actions/workflows/smoke.yml/dispatches -f ref=main`). The next release's Nightly gate then already covers its base, instead of a sweep and a release run sharing the runners on ship night.

## v0.3.36 intake (none of it is merged yet)
Build it on release/v0.3.35 once that ships, or on its head if it doesn't.

### Migration numbers
- 1390–1392 belong to the level curve.
- **market-wanted, practice-sell and ammo-clear all use 1390 and must be renumbered above it** with `node tools/new-migration.mjs --renumber`.
- practice-sell and ammo-clear are both whole items-catalogue replaces. Regenerate whichever lands second on top of the other, so the later file carries both price changes.
- Numbers already taken: hunt-drops Release 2 uses 1430–1434, Release 3 uses 1435–1438, chat-trade uses 1440, rat-king uses 1450, tower-pays uses 1452–1453, temper-early uses 1454–1455, and give-to-hero uses 1456.

### Lanes, with their heads
| Lane | Head | Migrations and order | Notes |
|---|---|---|---|
| level-curve-v0336 | 32c4fc681d | 1390–1392 (staged) | C7 red. Brings the levers row back. Its pace was measured at Level 10 in 2.1 h, Level 25 in 42 h, and Level 50 in 148 h |
| hunt-drops-2 | 3bdb8c49f8 | 1430–1433 before the engine; 1434 after the engine drains | |
| hunt-drops-3 (ground caches) | ee74c0e8aa | 1435–1438; 1436 needs 1434 first | SITE-10 town +3.9 KB. drops-balance-fix is NOT in it (conflict in src/data/item-descriptions.js) |
| cache-picks | afd64237d7 | changes only 1438 (on hunt-drops-3) | GC-5 and CC-4 |
| tower-pays | a99ec9c9d | 1452 (after 1375), 1453 (carries 1401) | No edge. Tyler approved |
| temper-early | 9d51b8abb | 1454 (carries 1402), then 1455 | No edge. Tyler approved |
| give-to-hero | d4f9c7a3e (not 9a53ed914, whose 1456 note is broken JSON) | 1456 after 2027-04-13-bank-move-many.sql | The client must ship after 1456 is applied |
| market-wanted | adeb32e0d | 1390, renumber. Apply it, then deploy the edge (market.js, intents.js; edge +11,040 B) | Add it to the Security list (gold and trade). market-race needs PG17 |
| practice-sell-1gp | 5ff9aca6f | 1390 (items catalogue) and 1391 (hunt-sessions bids): renumber both. Deploy hr-accrue after them | |
| ammo-clear | e6fc39e13 | 1390, renumber. Edge after it | Release note: a bar naming a store arrow buys and fires it even with free Bronze worn. One pl-PL read receipt is open: hud.ammo_store_title |
| chat-redesign | a5ef646662 | 1440-chat-trade.sql | |
| item-tip-uses | e5dc54ef12 | none | Needs pl/pt for item.use_* and bar.*, a typecheck fix, IS-4, and no tracked node_modules |
| upgrade-compare | 9b63b06310 | none | Ship only inventory-redesign's fold ("N weaker pieces"), not its "Show N more" |
| inventory-redesign | 192933ee0 | none | Already merges item-tip-uses and upgrade-compare; ship with or after them. Boot-path raise written |
| one-save | 902ffb0bf | none | Overlaps configure-action.js |
| hunt-bar-redesign | add73d95b (rebased onto ammo-clear e6fc39e13, carries one-save) | none | Merge ammo-clear first, then this. Its state note is docs/handover/hunt-bar-redesign.md. PH-27 at 844x390 is still open. Re-raise the boot path |
| one-window | dea9cac40 | none | STACK_WINDOWS setting. Overlaps inventory-redesign in shell-windows.js. AW-94 not rerun |
| level-ding | b7611bd9b | none | |
| peer-setup-now | 216ee5d44 | none | |
| away-fresh-read | ec44054f6 | none | src/shell/alerts.js only |
| book-party-xp | a47cc8c7b | none | Book page "Level XP in a party" |
| knight-swing | 0a74d7d31 | art only | Re-run the atlas build after merging, never hand-merge atlases. knight-east-art is reference only |

### Held for Tyler (do not apply)
- The overload fix: live `hr_tick_config` flush_seconds 90 -> 61 and hunt_body_heroes 12 -> 4, and lane/tick-spread (1370-tick-spread.sql).
- lane/wanderers (1386, 1387): made-up heroes in the online count. It was declined as built. The offered version is labelled "Beta test hero" and left out of the online count. Tyler has not answered.

### Known not-blockers
- economy-selftests G7 (12-targets C-11, next-ground pay at Depth 1) only reports. It was already there before this release, and the real engine's pay does not drop.
- HR-21 at 1280x720 is red on main too (environment).

## Leftovers
- A safety check refused deleting `tests/_tmp-1361.mjs` in the v0323 worktree. It is untracked. Never commit it.
- After launch:
  - Split the in-page-23 shard.
  - Hunting-time price balance.
  - The Work button is missing at Level 5.
  - Some numbers have no label.
  - Hero names on phones.
  - The roll_of_honor coach card.
  - World tests have been red since v0.3.29.
  - Steady 401s on hr_put_client_states since 17:40 UTC, possibly an expired-token client.
