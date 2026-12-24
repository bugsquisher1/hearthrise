# Where the Depth Limit should start

**25 IS PROVISIONAL (coordinator, 2026-12-23 17:48Z).** Release 1 is built with 25. Once the abilities and Talents are in, 20 and 25 are measured again as below, and one start is recommended before v0.3.42 ships. Hunts already running when the release goes live keep 20 either way (1fa9b8e793).

## The test that settles it
Agreed with "Add more meaningful player decisions" on 2026-12-23, 17:52Z, before any of these hunts ran.
- **On:** release 1 with the abilities and Talents joined, recommended Talents, ordinary gear. The same commit on both machines.
- **Grounds and Levels** (first, middle, last): Wickstead 12, 15, 18. Mosslight Glade 16, 23, 31. Coppercap Warrens 32, 41, 50. Muster Barrows 55, 60, 75. Krell's Hold 85, 97, 110. Meadowbrook Thicket at its entry Level if time allows. Check each against entryLevel, refLevel and topLevel in src/data/danger.js first.
- **Parties:** with a Mage, and without one.
- **Hunts:** 8 hours, the same seeds for 20 and 25. The player choices thread runs seeds 1 to 4, the combat plan thread 5 to 8. Steady needs 2 seeds.
- **Read:** XP after deaths against the same party on Steady at the same Level. For each party, first Levels are one pool (about 40 hunts) and middle and last Levels another (about 80).
- **Left alone decides.** Watched hunts are a second column, and only hunts with a death need running again for it.
- **Rule for 25 in each pool:** it passes when its average is no more than 2% under Steady. It fails when its average is more than 2% under and its 90% range (average plus or minus 1.64 standard errors) lies wholly under Steady. Otherwise it is unclear.
- **Single grounds** are reported, and acted on only when one is 10% or more under.
- **What follows:** 25 stays if it passes every pool. If it fails any pool, everyone starts at 20 and the player raises it. If a pool is unclear and none fails, the owner decides. Where the two parties disagree at first Levels, the one without a Mage decides, because the game's starting party has none.
- **Not done:** a start that depends on the party's Level. The limit is one number for each hero, five places on the server read the start, and it would move by itself when a hero gains Levels.

2026-12-23, combat plan thread, on release 1 (c5bdec4939). Eight-hour hunts left alone, a party without a Mage (tank, melee, ranged, healer), XP after deaths against the ordinary party on Steady. "weak" is gear one tier down and no Talents.

| Ground and Level | Party | Risk | Depth Limit | Hunts | XP | Hunts with a death |
|---|---|---|---|---|---|---|
| coppercap_warrens:41 | base | bold | 20 | 4 | +0.6% | 0 |
| coppercap_warrens:41 | base | bold | 25 | 4 | +14.6% | 0 |
| coppercap_warrens:41 | base | steady | 20 | 2 | +0.0% | 0 |
| coppercap_warrens:41 | weak | bold | 20 | 2 | -18.1% | 0 |
| coppercap_warrens:41 | weak | steady | 20 | 2 | -20.2% | 0 |
| krells_hold:87 | base | bold | 20 | 4 | -0.7% | 0 |
| krells_hold:87 | base | bold | 25 | 4 | -0.6% | 1 |
| krells_hold:87 | base | steady | 20 | 2 | +0.0% | 0 |
| krells_hold:87 | weak | bold | 20 | 2 | -19.0% | 0 |
| krells_hold:87 | weak | steady | 20 | 2 | -19.6% | 0 |
| mosslight_glade:22 | base | bold | 20 | 12 | +3.6% | 0 |
| mosslight_glade:22 | base | bold | 25 | 12 | -12.7% | 9 |
| mosslight_glade:22 | base | steady | 20 | 12 | +0.0% | 0 |
| mosslight_glade:22 | weak | bold | 20 | 2 | -16.5% | 0 |
| mosslight_glade:22 | weak | steady | 20 | 2 | -24.6% | 0 |
| muster_barrows:60 | base | bold | 20 | 4 | +0.5% | 0 |
| muster_barrows:60 | base | bold | 25 | 4 | -0.6% | 1 |
| muster_barrows:60 | base | steady | 20 | 2 | +0.0% | 0 |
| muster_barrows:60 | weak | bold | 20 | 2 | -42.0% | 1 |
| muster_barrows:60 | weak | steady | 20 | 2 | -29.7% | 0 |

At 25 an ordinary party without a Mage, left alone, gains at one ground of four and loses 12.7% at Level 22. At 20 it never lost a hero in 24 hunts.

Run: lone.mjs (needs the lab in /mnt/project-files/decision-audit/lab/), sess.mjs passes `depthLimit`.

## At each ground's first Levels, left alone
Krell's Hold opens at Level 85, so its row at 80 is a party five Levels too low for it. Leave that row out of any average for first Levels.

XP after deaths against the same party on Steady (hunts-first-levels.jsonl, 48 hunts, 2 or 3 for each number):

| Ground and Level | No Mage, limit 20 | No Mage, limit 25 | With a Mage, limit 20 | With a Mage, limit 25 |
|---|---|---|---|---|
| mosslight_glade:16 | -5.9% (1 of 3 with a death) | -17.6% (2 of 3) | +0.4% (0 of 2) | -2.2% (1 of 2) |
| coppercap_warrens:32 | -2.1% (0 of 3) | +3.0% (1 of 3) | -0.4% (0 of 2) | +12.6% (0 of 2) |
| muster_barrows:55 | -0.3% (0 of 3) | -30.0% (3 of 3) | +0.2% (0 of 2) | -15.6% (1 of 2) |
| krells_hold:80 | -12.1% (1 of 3) | -25.0% (2 of 3) | +0.0% (0 of 2) | -6.1% (1 of 2) |

On the three grounds tested at their first Level, Bold left alone at 25 earned less than Steady on two. Too few hunts to settle it.
