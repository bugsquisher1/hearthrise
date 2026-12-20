# Playtest loop

A fresh player who has never seen the game plays a fast-forwarded local copy and says when it would quit. The top fixes are built, and a new player plays the next copy. Tyler asked for it on 2026-12-19.

- The seat: `tools/qa/fastforward/seat.mjs`. The player's brief: `player-brief.md`. Branch: `lane/playtest-loop`.
- It stops when two players in a row get through 2 hours of real play (time away does not count) without quitting, after 8 loops, or when the quit minute has not improved for 3 loops.
- One player is one opinion. A quit minute moves by several minutes from player to player with no change in the game, so read the reasons before the numbers.

| Loop | Copy | Quit at | Why | Fixed after it |
|---|---|---|---|---|
| 0 | Live v0.3.26, real time | minute 18 | The first Rat King: no name, no health bar, 90 seconds, less XP than a rat pack, no drop. Next unlock an hour away and nothing to decide | Before this loop: faster first hunt and Leaderboards from Level 1 (v0.3.28) |
| 1 | v0.3.29 branch, fast-forwarded | did not quit by 2:00, about 50 minutes of it real play | Closest at minutes 25 to 35 (nothing to do but watch) and 112 (came back, no Level 10). Said the game makes every decision: talents spent on their own, the first 1-of-3 pick taken while away | A hurt ground boss has his name and health on screen, and his fall is said big. The Hunts list shows today's estimate, not an old record. The criers name the task you still owe |
| 2 | Loop 1's fixes on v0.3.29 | minute 104 of real play | Came back from 21 hours away with 7 more Levels and 280,000 gold and nothing to spend either on: the Shop sold the weapon already worn, the next drop was Level 30, talents spend themselves, the boss fell unseen | Seven Banded weapons worn from Level 20, between Iron and Steel, 22,000 gp in the Shop. The Shop names the next weapon and where it drops. An unhurt boss has no bar. Tamsin's line goes once her task is paid |
| 3 | Loop 2's fixes on v0.3.29 | minute 59 of real play | Spent everything on Level 10 weapons, wiped on Tower floor 20 with nothing to show, and the next of everything was hours away. The first Rare came far too late, and the guide led it into eating bought food over its own | First Rare after about 4 hunting hours a hero, was 9. The Tower pays 1,000, 2,500 and 5,000 gp for a hero's first clear of Floors 10, 20 and 30. The guide teaches Mend, the rune spell and the food order in the Sewer too, and drops Tamsin's line once the day's pays are spent. A dead boss's bar stays at 0. Tower knock-out notices go once the next hunt opens |

## Notes

- Loop 1, the seat's fault and not the game's: the hunt stalling while a tip was open, and probably the old task line shown again after time away. The seat now moves the whole clock together.
- Loop 1, "Recommended points at the worse ground" was not true: Level XP an hour falls as heroes level, so the pick was right and the old record beside it misled.
- Talents: Tyler wants them much simpler, with "Plan a route" or "Auto pick recommended route" at the first level up (2026-12-19). Built in its own lane, not here; this branch takes it in when it lands.
- Reported in loop 1, not handled yet: "Food running low" at 124 of 150; the Bless row cut off after Equip; "Back in town" below the fold with a party; Shop "Next buy" repeats what was just bought; item tooltips stay open after scrolling; an unexplained Depth drop; Escape closes two windows at once; the House cost line does not add up.
- Loop 2, the seat's fault: it jumped past most of a boss fight and its 3 second finish, so the player never saw one end. The seat now watches a boss fight in small steps and stops as he falls.
- Reported in loop 2, not handled yet: the hunt Summary never says a boss fell; the Hunts page lists the Rat King's Knot as sure, which is true of a called fight only, and "Call out" is hard to find; a hero who dies sits out the whole night; one hero working keeps the party from hunting; town windows stay open over the hunt; "Work, then Collect" with no Collect button; "Take a task" when the day's tasks are all paid; Bless all hidden in Shop Services.
- Loop 3's cause for two missing lessons: the three recruits join at Level 5, so a new company looked like an account that already knew the game.
- A hero made before the first-Rare change keeps its old start, and a Tower floor cleared before the change pays nothing.
- Reported in loop 3, not handled yet: Escape with nothing open opens Settings; the Slot 20 tooltip stays after Save; the pay strip overlaps the Shop in a hunt; the hunt Summary list is clipped after Sell junk; a second press on Leave not taken (maybe the seat's); Next gear names a weapon the hero does not use; the Hunts list recommends a slower ground and its XP an hour drifts; Gathering's batch count reads 143 hours on a 10 hour job. Words it did not know: Risk Steady, Charm, Weighhouse, Loot plan, Dispatch loot, Key Ring, Floodmark, Carry on, Absorb armor.
