# Boss fights

Status: DESIGN with a first version being built on `claude/boss-fights`, switched off. Nothing here is live.
Detail and test numbers: [three-bosses.md](three-bosses.md). Rulings this keeps: `docs/planning/PRIORITY_BOARD.md`, 2026-12-23, and
`docs/handover/weapons-and-combat/` on `claude/project-thread-b3aj5x`.

## The idea in one line

**The boss you meet on the ground teaches you. The boss you call out tests you.** Both use the same three attacks.

## How a fight plays

1. **Meet.** The boss winds up a named attack. The name and a bar show over it, the same as monsters do today.
2. **See what it cost.** The Hunt Report says what landed and what was stopped, with the hero and the ability. It never says which Counter was missing. Finding that out is the game.
3. **Set up.** On the Action Bar the player gives a Counter a condition, such as Hunter's Mark when "an enemy is hiding". Starting bars catch some attacks by luck, never all.
4. **Test it.** Call the boss out. If the plan holds, the report shows every attack stopped.
5. **Know it.** One win on Careful, Steady and Bold each writes one Counter into the Bestiary, for the whole account.

The hunt runs on the server and the bar decides every move, so a fight plays the same watched, minimized or closed. The player's skill is in the plan, never in clicking on time. Watching is for reading the boss.

## The rules of an attack

| Rule | Why |
|---|---|
| Three attacks a boss: one answered by a Melee weapon, one by Ranged, one by Magic | Four heroes can cover all three. Nobody needs one exact party |
| Only the Counter ends an attack | Stagger, Hush and silence don't, so a Counter is always worth its slot |
| Everything else softens it: a shield, healing before it lands, more Health, a safer Risk | A party without the Counter still wins, more slowly |
| It never kills a hero in full health in a Level-fitting party | Missing one is a cost, not a wall |
| At least 1.2 seconds of warning, and longer for bigger hits | A condition can answer it, and a watcher can read it |
| On Careful, attacks with a Counter deal a quarter | A safe place to learn. Built this way already |
| No hidden bonus for knowing a Counter | Ruled |

## Does every weapon type matter?

Each boss names three types and other bosses name others. Across the first five and Krell, all eleven are asked for at least once except Pinning Throw, which waits for a flying boss.

| Party | On the ground | In the called fight |
|---|---|---|
| Four with all three Counters | About 1% less XP than today | Wins 10 of 10 at Level 12 and 16 |
| Four missing the bow | About 7% less XP | Wins 8 of 10, and takes 95 seconds where the full set takes 75 |
| Four with no tank, Counters set | Same as the first row | Wins 9 of 10 at Level 19. Today that party wins 5 |
| Two heroes | The ground boss is their version | A Sword and Shield with a Hammer wins 6 of 6 at Level 24 on Bold. A Sword and Shield with a Staff wins 1 of 10 at Level 16, where it wins every time today |
| One hero | The ground boss is their version | A Hammer wins at Level 30 on Bold. A Bow does not, today or after |

(Rat King. The ground row was measured at Level 8 with the first build of the attacks; the called rows are 6 to 10 fights each, so read them as "about".)

## Rewards

- **Nothing new to collect.** No currency, no token, no daily chest.
- A called win pays what it pays today: the boss's own table and the piece only he drops (Kingstooth 1%, Cauldron Lid 0.8%).
- **What makes the trip worth it is winning faster and more often.** For the four at Level 12 on starting bars, a full set of Counters turns 8 wins of 10 at 94 seconds into 10 of 10 at 72. That is about 60% more tries at Kingstooth an hour of fighting. Stamina is charged a fight, so it is 25% more a point of stamina.
- The Bestiary page is the trophy: three Counters learned, and the best clean win (no attack landed).
- **Later, with Hearthforged:** boss parts stay out of mold recipes, as that plan says. A called boss may be allowed to drop a mold once molds exist. That is decided there, not here.

## What to build first

The Rat King only: his three attacks on the ground and called, one small trick for each regular monster of the Sewer, the conditions that answer them, and the report lines. Four new conditions, no new window, no new item.

Then play it. Rook, Coppercap, Hask and Smolder come one at a time after that. Each needs rows, not new systems, except where [three-bosses.md](three-bosses.md) says so. Krell comes last.
