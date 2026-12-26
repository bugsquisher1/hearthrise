# The first-day tutorial: handoff, 2026-12-26

Branch `claude/project-thread-5qg1wr`. NOT released. It ships only if Tyler says "ship it"; the review on Dec 25 was not a yes.
Security cleared 8eacb21df6. Everything after it is page and test work and needs only a short compare.
Playable link (private to Tyler's account): https://claude.ai/artifact/M7sUf9GiiD8pcQDTmuUMus, a build of 3c1714f5cc. Rebuild with `tools/build-site.mjs`, then `tools/qa/link-build/build.mjs`.

## Tyler's rulings, newest first
- Dec 25, 10:48 PM: an Equip button names its hero and says why in a few words (built).
- Dec 25, 10:39 PM: the Gnawler has 1 kill in the Book; no kill ranks to chase for tutorial creatures.
- Dec 25, 10:33 PM, full review: no frozen waits; explain why a choice matters; a bigger boss payoff with measured results; "stop adding depth to the first ten minutes". Boss payoff beyond the tutorial belongs to the thread "Make boss wins feel rewarding".
- Dec 25, 10:26 PM: highlight "Target Is Winding Up". 10:21 PM: give the loot a second to fall when the Gnawler dies. 10:17 PM: say to set the % Health to eat at.
- Dec 25, 10:14 PM: never say a thing twice.
- Dec 25, 6:38 PM: Roads are Talent Trees. Say that normal hunts never pause. Never state the obvious. Any hero can use any weapon. No Give step for gear. Food you cook has extra benefits over Shop food. Explain Stamina, Work Time and switching heroes.
- Dec 25, 2:40 PM: "step. by. step. so someone who has NO IDEA what kind of game this is, can learn it". Explain everything before its first press, pause as long as the player wants, no spiders until their step. At the first Level up: pause, explain Talents, then the next step.
- The Mill Cellar is strictly the tutorial, never a chosen or recommended hunt. It stays on the map, and picking it plays the tutorial again.
- "don't release it until we've thoroughly checked it through". Once Tyler is happy: blind newcomer rounds through the first three days, "over and over".
- Roster: Rat, Giant Rat, Grain Beetle, Cellar Spider, the Gnawler. The three recruits join for the Gnawler. The boss teaches the interrupt with the starting weapon's own ability, never called "Kick". Rats always drop meat, and cooking teaches Work Time. Then The Sewer, to kill the Rat King.
- 2.5% less monster Health in the Mill Cellar: yes. With the tutorial in, leave aa37d09f49 out.
- itch.io opens Dec 29. No wipe, about 40 more sign-ups.

## In the last commit, not yet played
- The interrupt lesson at the Rat King lit up nothing: it looked for the old window's Add Condition button. It now finds the button in both (`launcher-coach.js`, `coach-ring.js`).
- The Challenge tip waits while Configure Action is open (`iron-steps.js`).
- The Rat King's Take scrolls into sight at 1366×768 (played once, works).
- Reader's fixes to 21 lines in three languages. One Portuguese line, `coach.pg_interrupt`, still needs a fresh reader. Then sign: `tests/read-receipts.mjs --sign`. No receipt is signed yet, so read-receipts is red (128 lines).

## Owed before a release
1. Play it through at 1366×768 and on a phone, then update the link.
2. `tests/book-iron.mjs`: BK-1 is red (seven boss pages run 32 to 64 px over at 1366×768). Not known if the noon set has it too: compare there. BK-9's test was changed and not run.
3. `tests/early-iron.mjs`: never finished (timed out at 118 s). Give it ten minutes.
4. Not run since the last changes: session-core, hunt-core/conditions, danger, find-timing, hunt-summary, hunt-report, phone-first-day, hunt-view-core, iron coach and alpha tests, mutant-anchors, typecheck-ratchet, comment-ratio, ci-shape, balance-program/graph, restore-census.
5. A fresh GitHub run: lane-tests.yml with before_release=yes, base = the release set. The last run judged an old commit (e76a6ba393).
6. Tests still to write: the talent press asks for a start point; the boss's loot hold; the Task Board tip; the roles page in the recruit window; the ring staying in sight while a window grows.

Red on purpose: `tests/live-hash-drift` (the release join writes the staged marks).
Server order: 3120, then 3122 and 3124, before the tutorial's engine and after the safe engine and 3081. The way back is the engine alone. 3021, 3022, 3024 and the generated 3120 to 3129 are all staged, none applied.

## Small faults known
- "Last Hunt" shows and chat opens during the 3 seconds the Gnawler's loot falls.
- Tips nothing shows any more: rats_count, earn_the_thicket, leave_cellar, slot_waits.
- On a phone: the "Weapon Change" row wraps in Create Hero, and there is no helmet lesson.
- A Club hero is drawn with hatchets. The Mill Cellar reads "Outgrown".

## Not asked yet, Tyler's choice
Bold at Level 21; something new for Levels 24 to 32; Tempering, World Boss and clans on day 3; a cracked starting weapon; the Rat King task (5 kills for 4,600 gp).
