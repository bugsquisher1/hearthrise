# Three example bosses

Each asks a different thing of a party. All three use today's rooms and art.

How to read a number: "1,300 of 1,000" means 1.3 times the boss's biggest normal hit. Armor and Levels still lower it.
Test fights: `tests/hunt-core/fixtures/play-ground.mjs` with Level-fitting gear, 6 to 10 fights a row, Steady unless said.
"Today" has no attacks. "Starting bars" has them, with the bars a new hero gets. "Counters set" adds one slot a hero, with its condition.

## 1. The Rat King, Millrace Sewer (Level 5 to 19): learn the signs

Ground: 1,202 Health, biggest hit 17. Called: 1,450 Health, biggest hit 140 at Level 16. Heroes at Level 12 have 260 to 332 Health.

| Attack | Sign | If it lands | Counter | Ground | Called |
|---|---|---|---|---|---|
| Drain Ambush | He vanishes for 8 seconds and can't be hit | A bite on a hero in the back row | Hunter's Mark (Bow) | 5,500, every 25 s | 1,300 |
| Sewer Fever | 1.2 seconds, green | Poison on the whole party until it runs out | Clear Spring (Staff) | 340 a tick, every 25 s | 110 a tick |
| Tail Lash | 2 seconds, in front | A crushing blow in front | Stand Fast (Sword and Shield), which takes three quarters off | 10,000, every 14 s | 1,800 |

Why the called shares are lower: his called hit is eight times the ground one.

**What it asks:** put the right ability behind the right sign. **No tank:** Tail Lash can't be stopped, so healing carries it.

| Called fight | Today | Starting bars | Counters set |
|---|---|---|---|
| Level 12: Sword and Shield, Staff, Bow, Hammer | 8 of 10, 72 s | 8 of 10, 94 s | 10 of 10, 72 s |
| Level 12, same party on Careful | 1 of 10 | not run | 9 of 10 |
| Level 16: Sword and Shield, Staff, Bow, Wand | 10 of 10, 77 s | 7 of 10, 88 s | 10 of 10, 75 s |
| Level 16: Sword and Shield, Staff, Hammer, Wand (no Bow) | 10 of 10, 70 s | 8 of 10, 95 s | 8 of 10, 95 s |
| Level 19: Staff, Bow, Hammer, Wand (no tank) | 5 of 10, 42 s | 3 of 10, 53 s | 9 of 10, 46 s |
| Level 16: the same no-tank four on Bold | 7 of 10 | 5 of 10 | 10 of 10 |
| Level 16: Sword and Shield, Staff (two heroes) | 10 of 10, 205 s | not run | 1 of 10 |
| Level 24: Sword and Shield, Hammer, Bold | 6 of 6, 120 s | not run | 6 of 6, 167 s |
| Level 30: Hammer alone, Bold | 6 of 6, 123 s | not run | 6 of 6, 178 s |

**The cost, said plainly:** a pair that wins today at Level 16 stops winning until it is stronger. That is the biggest loss in this table.

## 2. Chief Coppercap, Coppercap Warrens (Level 32 to 50): bring the answer, and keep it ready

Ground: 3,149 Health, biggest hit 48. Called: 6,000 Health, biggest hit 440 at Level 52. Heroes at Level 50 have 640 to 819 Health.

| Attack | Sign | If it lands | Counter | Called |
|---|---|---|---|---|
| Slag Crust | 1.2 seconds | He takes 45% less damage for 8 seconds | Crack Plate (Hammer) | every 25 s |
| Polished Cauldron | He lifts his lid | Ice spells are thrown back at the party for 8 seconds | Fireball (Wand) | every 25 s |
| Slag Pour | 4 seconds, the longest | Fire on every hero, 396 each | Siege Bolt (Crossbow) | 900, every 25 s |

**What it asks:** Siege Bolt is on a 10 second wait. A Crossbow that fires it as soon as it can may have none left when the pour starts. The lesson is to hold it with the condition "target is winding up".

| Called fight, Level 50 (Crust and Pour only) | Today | Counters set |
|---|---|---|
| Sword and Shield, Staff, Crossbow, Hammer | 4 of 6, 104 s | 6 of 6, 114 s |
| Sword and Shield, Staff, Bow, Hammer (no Crossbow) | 4 of 6, 98 s | 4 of 6, 103 s |
| Sword and Shield, Staff, Bow, Wand (neither) | 2 of 6, 99 s | 1 of 6, 93 s |
| Staff, Crossbow, Hammer, Wand on Bold (no tank) | 3 of 6 | 5 of 6 |
| Sword and Shield, Staff on Bold (two heroes) | 6 of 6, 271 s | 3 of 6, 270 s |

Polished Cauldron needs new code (throwing a spell back) and has not been run.

## 3. Lord Krell, his Hall (Level 85 to 110): plan the whole fight

18,267 Health, biggest hit 556, half as much again when enraged under a quarter. Heroes at Level 108 have 1,220 to 1,561 Health. One daily prize, opened with a Hall Key, as today. **These numbers are worked out from the formulas, not fought.** Nobody is near this Level yet, so he is last.

| Attack | Sign | If it lands | Counter | First number |
|---|---|---|---|---|
| To Me! (new) | 2 seconds, from three quarters Health down | Two Grave Guards join him, and he takes a fifth less while one stands | Reap (Chain Scythe), which drags them into the party's area abilities | every 40 s |
| Raise the Colors (new) | 1.2 seconds | He hits 30% harder for 12 seconds | Unwrite (Grimoire) | every 30 s |
| Hall Fire (his today, with a longer sign) | 4 seconds | Fire on every hero, about 610 each | Siege Bolt (Crossbow) | 1,100, every 25 s |

**What it asks:** three attacks that make each other worse. Hall Fire under Raise the Colors is about 795, over half the Health of a Bow or a Staff. So a party that can stop only one should stop the Colors.
Captain Hask still walks in at half Health, and Rake the Coals stays an ordinary spell. Reap never moves Hask, as ruled.

**No Grimoire or Chain Scythe?** Kill the two men with area abilities, and keep Circle of Renewal ready for a Hall Fire under the Colors.

## What each needs built

| Boss | Rows | New code |
|---|---|---|
| Rat King | done | done |
| Coppercap | two attacks, called numbers | throwing an element back |
| Krell | three attacks | an attack that calls monsters in, a status that raises his damage |
