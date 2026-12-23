# Release state: handover (2026-12-23, 22:20 UTC / 4:20 PM Central)

Everything is PAUSED for an account handoff (owner, 22:10Z: "hold on lets pause so i can hand off to the other account"). Nothing resumes until the owner says so. Files that existed only in the project's shared folder are copied under `docs/handover/2026-12-23/` on this branch. This branch is a handover note. Do not merge it into main as it is.

## Live now
- **v0.3.40 "Gold by Depth" is live**, server and page, since about 22:04Z.
  - main = `65e2d0627c`: the release commit `d18e8f45fb` plus a notes commit (41 applied sidecars and `live-hash-drift --live --write`).
  - Production has 41 migrations applied, 1643 to 1826 in number order (1824 and 1825 were applied earlier on their own).
  - hr-accrue is deployed from `18f523cc119f`. **Rollback engine: `189906f903d4`** (v0.3.39). Undo rules are in `2026-12-23/v0340/2026-12-23-v0340-GO-aa7b65c4d3.md`:
    - Undo the engine only and leave the files. 1661 may stay. To undo 1826, put 1621's function back along with the old engine.
    - Never re-apply 1075, 1681 or 1795 on their own.
    - Undo 1795 only with `2026-12-23/v0340/rollback/hr_hunt_resume-before-1795.sql`.
  - The page was published by `pages.yml` with `emergency_reason` (run 51446941180), on the owner's card "Publish now" (21:52Z). The release run 51427750617 ended red only on process and test faults:
    - The nightly gate and db-replay-14 failed because main already held the commit.
    - db-replay-17 timed out.
    - db-replay-2 pity_over is a TEST fault. Safety: the probe built the database only to 1245, where the Thicket's limit was 425,289 instead of live's 1,091,200. Live is within limits on all 20 Rare grounds and has 0 pity_over. The test fix is still owed.
- **Switched on for everyone:** Tamsin's daily board (1556, `tally_daily`) and the ground weekends (1566, `event_ground_finds`). The Glade weekend is January 8; its sign shows only in the last week before it.
- **Discord note posted** for v0.3.40.
- **Live play check passed** (QA account, read as page text) in both looks:
  - The Sewer shows the Rat King at Level 10.
  - Tamsin shows caches beside tasks.
  - Work, then the Inventory slot list, keeps item names.
  - The Offline Progress card shows.
  - Not seen: a Rat King fight frame, and Imbue on a worn item (the QA party has neither). `src/data/whats-new.js` has no 0.3.40 card (its newest is 0.3.25).
- **Health at 22:03Z:** 3 hunts, 0 past the flush, worst lag 68 s, no 5xx, no settle errors, no pity_over. The PC was told to report checks at about 22:18Z and 22:33Z, then stop.
- **The owner's own test world** runs on the PC at 127.0.0.1:8787 (copy `b5bd3b0a7a`). It lives in that process's memory: never stop, restart or replace it.

## FIRST: the new UI switch (the only step left of today's plan)
The owner said yes to the new UI for computers (16:51Z "I also approve the new UI", and card 19:29Z "Ship, then turn on the new UI"). Phones keep today's look.

**1. Read the full run with the new look on: GitHub run 51428500339** (smoke.yml dispatch on `claude/project-thread-j3wkvf` `ce06c410ac`, which is v0.3.40 plus test lines, with inputs `site_ui=iron` and `rehearse_range`).
```
gh api repos/bugsquisher1/hearthrise/actions/runs/51428500339 --jq '.status+" "+(.conclusion//"")'
gh api "repos/bugsquisher1/hearthrise/actions/runs/51428500339/jobs?per_page=100" --jq '.jobs[]|select(.conclusion=="failure")|.name'
gh run view 51428500339 --log-failed
```
At 22:20Z it was NOT clean: 14 red, 47 green, 24 running. Red jobs: in-page-2, 10, 11, 17, 22, 40, 70, 71, 72, 73, 74, 75, perf, economy-selftests-7.

These reds were sorted from the error lines only. None was opened or played.
- **UNKNOWN. Check these first, because a player could notice them:**
  - in-page-71 **HU-24**: Hunts did not open with a ranged weapon or shield worn.
  - in-page-22 **IM-6**: the Market did not open.
  - in-page-40 **PH-37**: a climb's bar sits off an 844x390 phone screen.
  - **economy-selftests-7**: no error line has been read yet.
- **Look like test faults.** The test's "switch off" page picks no look, so this run gives it the new one; the test should ask for `?ui=off`. These are in-page-71 LD-8, 72 BK-7 CI-5, 73 LO-3 SM-8, 74 IT-5 IT-13, 75 AC-11 TI-9 WK-5, and 22 HC-8 HI-5.
- **Probably tests that read today's windows** but lack the `// site-ui: today` header line: in-page-10 AW-1, 17 AW-60 AW-22, 2 SW-4, 11 LV-3.
- **in-page-70** was not yet sorted.
- **perf: known before the run.** In the new look:
  - one 0.2 s hitch as a hunt ends (the Hunt Report opening)
  - 8 short hitches (6 allowed)
  - idle restyles at 60 a second (40 allowed)
  - one old screen kept in memory after a hero switch (it does not grow)

  Hunts hold 59 fps, and none of this breaks play. Most fixes are parked for v0.3.42 (`2026-12-23/v0342-ui-wip/`).

**2. If the four unknowns are test faults or not player-visible**, switch on from a clean main checkout:
```
git checkout main && git pull
node tools/site-status.mjs ui iron
git add status.json && git commit -m "site: new UI on for computers"   # status.json alone
git push origin main
gh api -X POST repos/bugsquisher1/hearthrise/actions/workflows/pages.yml/dispatches -f ref=main -f "inputs[emergency_reason]=new UI switch for computers, owner yes 19:29Z 12-23"
```
- Check that a computer gets the new look on a fresh load ("iron" waits for a page's next load). `?ui=iron|off|auto` overrides the switch, and players can pick in Settings > Display > Interface Style.
- Then post `2026-12-23/v0340/discord-new-ui-switch.md` with `node tools/post-changelog.mjs <file>` (dry run first).
- **OFF** is the same with `node tools/site-status.mjs ui off`. Open pages go back within 3 minutes.
- The PC session refuses production writes and guard bypasses (`emergency_reason` counts as one) unless the owner's own answer in the release thread names the step.
- If a red is a real game fault, fix it first. That fix is a new release.

**3. After the switch:** the old look's choice stays in Settings for two weeks (from 2027-01-06 it goes; owner 19:00Z). A screen of today's look with no way in from the new one holds the switch. As of 12-23 there is none: Call Out and Boss Hall are at the bottom of Hunts > Preparation, and Imbue is in the equipped item's window or on the imbuement in the bag. Notes are in `2026-12-23/new-ui/STATUS.md`, and the approved prototypes are in `APPROVED.md`.

## Owner items waiting (from the project, 22:10Z)
- **"Fix the slow release checks":** the owner was angry at the delay and asked for the fix at 21:59Z. Started, then paused. See "Release checks fix" below.
- **Play notes on the new UI (22:10Z), NOT started:**
  1. The Inventory's selected-items bar sits too high and covers a row.
  2. "you can multi select rares to depot/sell". Still unanswered: does the owner mean Rares should NOT be in a multi-select?
- **Traits:** yes to the eight for Levels 32 to 50 (20:36Z). The rule: a Trait that needs a weapon, ability or party member gives more than an always-on one. Owed to the owner: the early Traits table, with a proposal for the +7.2% cap on all Traits together.
- Owed: nightly on main 12-23 was red (the-path --mutate P-6 stale mutant expectation; settle-properties engine SPLIT mill_cellar Bold). P1 before the next release.

## Release checks fix: paused, unfinished, NOT merged
Branch `claude/project-thread-o7otxa`, commit `1c06635a5`, on main `65e2d0627c`. CI and tests only, with no game or server change. No PR exists, and nothing has run on GitHub yet. Do not push it to main or dispatch pages.yml for it until the new UI switch is done.

**Cause (best reading):** GitHub's FILTERED run lists (`runs?status=...`) were days old around 20:20Z. At 20:13 the same run still saw sweep 51366641249; at 20:22 its nightly gate found none. The lists were current again by 22:00Z. The staleness was not seen directly, but replaying today's real runs with the lists cut at 12-20 gives the same three failures:
- pages refused the tests-only fix (`release-proof.mjs` case T, `testFixBase`)
- "no nightly sweep on record"
- main already held the commit, so no previous release was found and jobs that started after about 20:19 ran every protected proof. That is why db-replay-2 played ledger-hours `--mutate` and db-replay-17 ran out of time.

db-replay-14's one failed step was Stamina to work, exit 2. Its own error was NOT read.

**Fixed on the branch:**
- `tools/lib/ci-history.mjs` `currentRuns`: every filtered list gets the newest 100 unfiltered runs laid over it, for every reader. An unread list is still a refusal.
- `tools/mutant-gate.mjs`: searches the whole history for the previous release, not only the last 400 commits.
- `tests/ledger-hours.mjs`: a mutant's older database gets today's pity steps (`pityOfToday`). This is the Thicket pity_over test fault.
- db-replay-17 was full (30 of 30 min): charge-sheaf-db and talent-test moved to db-replay-4, and rare-open-db and piece-give-db moved to db-replay. That leaves about 15 minutes free in it (an estimate).

**Confirmed, exit 0:** `release-proven --selftest` (104 checks, 46 mutants), `mutant-gate --selftest`, `ci-shape`, `night-proofs`, `idle-jobs --selftest`. The replay with the new code shows pages accepts `d18e8f45fb`, the gate finds sweep 51366641249, and the previous release is v0.3.39.

**Left, in order:**
1. Run `node tests/ledger-hours.mjs --mutate` to the end. The first 4 mutants were caught, including one that had escaped before; it stopped for the pause before reaching "names its session in the column". Then run it plain.
2. Read job 158913480943's log for Stamina to work, then run `node tests/stamina-to-work.mjs --mutate`.
3. One GitHub run, since the moved steps have not run in their new jobs: `node tools/guards-for.local.mjs --remote`.
4. Merge it into the next release set. Without item 1's fix, the next nightly is expected to go red on ledger-hours.

Also noticed: economy-selftests-5 took 26 of its 30 minutes on one single step.

## v0.3.41 "Maze and Smelter": next release, ready
- `2026-12-23/v0341-opening/opening-v0341.patch`: 81 files, made on `f1ee128bf9`. It applies unchanged on main `65e2d0627c` (`git apply --check`, 20:34Z).
- Steps and the way back are in `README.md` beside it: migrations 1900 to 1910 in order, then the edge deploy (data only), then the client.
- CHANGELOG lines are in `changelog-v0341.md`. `level-pace.json` is beside it (level-curve is red without it).
- Safety GO is from 19:13Z. GitHub must still run carry-on-race, training-chest-race and lineup-v4.
- If main moves, the grounds branch `claude/project-thread-m51mlm` remakes the patch in about 2 minutes (`make-on-frozen.sh`).
- Release steps: freeze on `release/v0.3.41` (`bash bump-version.sh 0.3.41 "Title"` plus the CHANGELOG entry), let ONE push run judge it, then on the PC run `node tools/ship-release.local.mjs 0.3.41` as a dry run, then `--go`. Start a main sweep after the ship:
```
gh api -X POST repos/bugsquisher1/hearthrise/actions/workflows/smoke.yml/dispatches -f ref=main
```

## v0.3.42: queued (renumber everything above 1910 when it lands)
- **Branches, taken by commit, not by head:**
  - `claude/project-thread-djrvqr`: 633fb6b469 or later. The four player choices 1818-1822 become 1926-1930, and it carries 1798 and 1813 (1924, 1925) and 1947 (S-276).
    - On the v0.3.41 set, regenerate 1924, 1925, 1927 and 1928, or the Maze and Smelter rows drop.
    - 1947 must go after 1929.
  - `claude/project-thread-aqench` 673e15c116: 1911 and 1912, Bold told before the Start. Both go before the page and are already numbered.
  - `claude/project-thread-ha7qcs` c21e207336: free supplies S-270, plus Call Out counts for Tamsin 1943 S-274. The same work is also in `2026-12-23/v0342-queued/free-supplies` and `call-out-counts`.
  - `claude/project-thread-b3aj5x`: weapon abilities, renumbered to 1931-1941. The boss attacks 1810-1812 go above them.
  - `claude/project-thread-yk2wwe`: new Talents 1945 and 1946.
  - `claude/project-thread-t5ilf0` 0f5b7b739: Keep Hunting 1823.
  - `claude/project-thread-tlf1nx` 252abcc0d3: Market pushes 1803 and 1804.
  - `claude/project-thread-mamddo` 6d05963b74: rings 1813.
  - `claude/project-thread-8m8snu`: 33 town crier tips.
  - `claude/project-thread-ulrm3k` 67357d1faa: Call Out and Boss Hall windows.
  - `claude/project-thread-m4q94d` cc30019e99 plus 1815: open pages use no engine run.
- **Client patches:** `2026-12-23/v0342-queued/after-v0340-play/` 0001 then 0002 (`git am`).
- **New UI work:** `2026-12-23/v0342-ui-wip/README.md` (a git bundle plus a patch, parked at 20:40Z).
- **Held for the owner's yes:** the Sewer fade 10 to 6 (1942). Mounts, Mossback, work_benches, 1700 save rounds and talent_test all stay off.
- Safety verdicts and the order for each are in the project's security-review notes. A file without a GO there needs a read before it applies.

## Rules that bit today
- The PC (Remote Control, folder `R:\the game`, ship checkout `R:\the game\ship-0328`) needs the owner's answer IN the thread that asks before any production write. A card answer cited from another thread is refused.
- After a release commit is on main, its release run's nightly gate and diff-scoped mutants fail safe. Start a main sweep right after every ship.
- Switch-on SQL files are copied into `supabase/migrations`, applied with `node tools/apply-migration.mjs <file>`, and then deleted. They are never committed.
- Never write "we" in player-facing text, patch notes or Discord notes.
