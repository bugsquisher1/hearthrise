# v0.3.42 new-UI work, parked 2026-12-23 20:40Z (owner: usage nearly gone, only the UI release goes on)
Not in GitHub, not committed. To pick it up in any clone of the repo:
1. `git fetch origin claude/project-thread-j3wkvf`, then `git fetch <this folder>/v0342-base.bundle v0342-base:v0342-base` (needs ce06c410ac)
2. `git checkout --detach v0342-base`, then `git apply --index <this folder>/v0342-on-base.patch` (it includes v0.3.40's changes up to 31dc352ca1)
3. run the last check (below), commit, then merge claude/project-thread-j3wkvf (all v0.3.40). Keep `shownLevelOf` in iron-boss.js and IT-13.
## In it
- New Call Out and Boss Hall windows; late sheet src/styles/boss-panels.css; "Move to Storage" in Work; sw.js hung-request rest.
- Give closes Item Details; Give from the Hunt Report; bosses first in Hunt Highlights; Club points in Talents; the Tasks list ends above Chat.
- Speed, new 20:15-20:40Z: hero switch no longer keeps old screens (scene.js, world-boot.js, action-bar.js; perf-budget leak rule and 2 mutants green);
  small fires at their own pace (iron-embers.js, iron-steady IY-11 and 2 mutants green); next-buy.js findPiece stops at the first piece with a place
  (NOT tested: run tests/hunt-summary.mjs, its T5 mutant moved with it).
## Left
- Hitch when a hunt ends in the new look: 180-265 ms once, the Hunt Report opening (today's look 79 ms). About 37 ms was findPiece; the rest is layout
  measured many times (growLeft in hunt-summary-iron.js, getComputedStyle, offsetWidth). perf-budget's still-town tip check finds no tip in the new look.
- short.sh list, build-site --check (town had 89 bytes free before the speed work), run-smoke once, then commit and push.
