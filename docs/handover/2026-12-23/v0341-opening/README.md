# Opening Quickthorn Maze and Greenfire Smelter

The owner chose "Open both" on 2026-12-23 at 13:50Z: both go live as their own small release once v0.3.40 is out and the last checks pass. Not inside v0.3.40. Written by the hunting grounds thread.

## What the owner was asked
Open Quickthorn Maze (Levels 18 to 27) and Greenfire Smelter (Levels 36 to 46), together or one at a time.

## Where it stands
- Ships as v0.3.41, its own release right after v0.3.40. Its files are 1900 to 1910; nothing above 1899 lands before it (release thread and coordinator, 2026-12-23).
- The closed grounds are on claude/project-thread-m51mlm, joined with set/v0.3.40. Safety GO on that half (S-241).
- SHIP THIS: `opening-v0341.patch`, made on release/v0.3.40 f1ee128bf9 by `make-on-frozen.sh`. It holds the two grounds and nothing meant for v0.3.42. Level pace is in it and tests/level-curve.mjs is green (played on the set before the Sewer fade fix, Gold by Depth and the new Distances, like v0.3.40's own record). If v0.3.40 moves before it ships, run `git apply --check` on the new commit; when only client files moved, the patch still fits. When server lists moved, make it again. `opening-v0340.patch` is the OLD copy: don't ship it.
- Patch notes: `changelog-v0341.md`. The server files for reading: `sql-1900-1910/`.
- The first copy, numbered 1721 to 1730, was wrong: 1793 on the set refilled the hunt list after it, so both grounds showed in Hunts and refused every party.
- v0.3.40 holds the new screens, so their map drawings, Depth pictures and Bestiary pages go in with the opening (`new-ui/maze-smelter-new-ui.patch`, applies cleanly to 25675aa11d).

## Steps, after the yes
1. Take the release set the opening ships with, with the closed grounds in it.
2. If the set is the one the patch was made on, apply the patch and go to 7. If not, make it again: `node tools/open-ground.mjs quickthorn_maze,greenfire_smelter`. It takes the numbers after every other file on the tree and refuses lower ones, writes the caches, the Slayer titles, the Book's field notes, the ground files and the whole-list files, keeps Long Burn + Scorched Grip (no hero can use both) from dropping as a Very Rare pair, and applies nothing. The tool prints what is still owed. No file that refills one of its lists may be added after it: `node tests/migration-names.mjs` (NAME-5) goes red when one is.
3. The same command with `--pay ground-pay-maze-smelter.json,ground-pay-maze-smelter-seed1.json` (this folder; two seeds, played with Gold by Depth in) writes the pay rows and the gold estimate. One seed alone told a lone Mage at 46 a third too little (ground-advice GA-OUT red).
4. `after-open.sh <tree>` (this folder) does the hand rows: LOSES_GOLD_UNDER, the safety row S-241b, the new screens' data, and the readers' receipts for the Slayer titles and the Book's field notes (`slayer-titles-read.txt`, `field-notes-read.txt`). LOSES_GOLD_UNDER in src/shell/hunt-list.js is `quickthorn_maze: [0, 0, 0], greenfire_smelter: [20, 27, 10]`. Measure again only if gold or supplies changed: `node tools/balance-program/redesign/far-gold-lines.mjs quickthorn_maze greenfire_smelter`.
5. `level-pace.json` (this folder, done 12-23 19:00Z) goes to tools/balance-sim/. It was played with both open. If the Sewer fix, Gold by Depth or anything else moved early fights or pay, play it again (2 to 3 hours): `node tools/balance-sim/sim.mjs --plan pace --workers 3 --cpu 100 --out <dir>`, then `node tools/balance-sim/pace.mjs --pace <dir> --write`. Its check does not notice engine changes, so somebody has to decide this. The danger list and the gold estimate (1902 and 1910) are made after either of those two, never before.
6. `node tests/edge-bundle.mjs --raise "<why>"` and, only if it asks, `node tools/build-site.mjs --boot-path-raise "<why>"` (on 25675aa11d the first load of town stayed under its ceiling).
7. The tests. `tests/ground-pack.mjs` rewrites generated files while it runs, so if it is stopped halfway, look at git status and run `node tools/gen-hunt-sessions.mjs --check` before going on. Then the GitHub run. The pictures of a closed ground are not in the site; opening publishes them by itself (about 0.8 MB for the two).
8. Safety: rows S-241 and S-241b in the security list. The safety thread reads the files before they are applied.
9. Release day, in number order: the ground files, the lists, the gold estimate, then the hunt engine, then the client. The lists hold every ground, so nothing older may be applied after them.

## The way back
One line per ground, applied as its own file by the release thread:

    delete from public.hr_hunts where hunt_id = 'quickthorn_maze';

New hunts there are refused at once. Parties already inside hunt on, get paid and leave as normal. Found gear, caches and gold stay. Tested on a local world for both grounds, twice in a row. Applying the ground's own file again opens it. The next client release takes the ground off the Hunts list; until then its Enter button answers with a refusal.

## What was measured (v0.3.40 at d074ec794a, party-order fix in; before Gold by Depth, the Culvert Bats' rule and the new starting distances)
Fours with and without a Mage, 8 hunts of 2 hours a cell, two Levels a ground, against the pay planned for the Level. No deaths on Careful or Steady.

| Ground | Steady XP | Bold XP | Careful XP | Steady gold |
|---|---|---|---|---|
| Quickthorn Maze (18, 27) | 92 to 118% | 83 to 103% | 78 to 101% | 84 to 112% |
| Mosslight Glade beside it | 86 to 113% | 80 to 105% | 57 to 97% | 71 to 97% |
| Greenfire Smelter (36, 46) | 90 to 114% | 85 to 103% | 75 to 102% | 77 to 101% |
| Coppercap Warrens beside it | 93 to 136% | 90 to 131% | 72 to 110% | 72 to 110% |

Bold pays 3 to 12% less XP than Steady on all four, not only the new two. Pay a kill at the same Depth is the same. A Bold party finds 25% more, takes 15% harder hits, and each death puts it back to Steady at a lower Depth.

## Patch notes
`changelog-v0341.md` in this folder.
