# Playtest loop

A fresh player who has never seen the game plays a fast-forwarded local copy and says when it would quit. The top fixes are built, and a new player plays the next copy. Tyler asked for it on 2026-12-19.

- The seat: `tools/qa/fastforward/seat.mjs`. The player's brief: `player-brief.md`. Branch: `lane/playtest-loop`.
- It stops when two players in a row get through 2 hours of real play (time away does not count) without quitting, after 8 loops, or when the quit minute has not improved for 3 loops.
- One player is one opinion. A quit minute moves by several minutes from player to player with no change in the game, so read the reasons before the numbers.

| Loop | Copy | Quit at | Why | Fixed after it |
|---|---|---|---|---|
| 0 | Live v0.3.26, real time | minute 18 | The first Rat King: no name, no health bar, 90 seconds, less XP than a rat pack, no drop. Next unlock an hour away and nothing to decide | Before this loop: faster first hunt and Leaderboards from Level 1 (v0.3.28) |
| 1 | v0.3.29 branch, fast-forwarded | did not quit by 2:00, about 50 minutes of it real play | Closest at minutes 25 to 35 (nothing to do but watch) and 112 (came back, no Level 10). Said the game makes every decision: talents spent on their own, the first 1-of-3 pick taken while away | A hurt ground boss has his name and health on screen, and his fall is said big. The Hunts list shows today's estimate, not an old record. The criers name the task you still owe |

## Notes

- Loop 1, the seat's fault and not the game's: the hunt stalling while a tip was open, and probably the old task line shown again after time away. The seat now moves the whole clock together.
- Loop 1, "Recommended points at the worse ground" was not true: Level XP an hour falls as heroes level, so the pick was right and the old record beside it misled.
- Talents: Tyler wants them much simpler, with "Plan a route" or "Auto pick recommended route" at the first level up (2026-12-19). Built in its own lane, not here; this branch takes it in when it lands.
- Reported in loop 1, not handled yet: "Food running low" at 124 of 150; the Bless row cut off after Equip; "Back in town" below the fold with a party; Shop "Next buy" repeats what was just bought; item tooltips stay open after scrolling; an unexplained Depth drop; Escape closes two windows at once; the House cost line does not add up.
