# The shared Bold test (2026-12-23)
Why it exists: some tests saw no deaths on Bold and others one in about seven party-hours. The main difference is hunt length. A party starts under its best Depth and needs 2 to 3 hours to climb to the edge where Bold kills. In 16 eight-hour Bold hunts (four grounds, two parties, two seeds, today's Bold), the first death had come by hour 1 / 2 / 3 / 4 / 6 / 8 in 0 / 2 / 5 / 9 / 10 / 12 of them. A two-hour test therefore misses most of them, warm-up or not.

## Run it like this
- Length: 8 hours a hunt, deaths read over the whole 8 hours. Never judge Bold on under 6.
- Parties: tank, ranger, mage, healer AND tank, hammer, ranger, healer (tank first).
- Gear: plain, the tier for the Level. Suggested Talents, default bar and runes, unless that is what you test.
- Cells: Mosslight Glade 22, Coppercap Warrens 41, Muster Barrows 60, Krell's Hold 87. Seeds 1 and 2 at least; the same seeds for both sides.
- Start: 20 steps under the ground's refStep.
- After a death, both ends: "away" (nobody comes back, the party goes on as the game does today) and "restart" (the player starts a new Bold hunt at once).
- Count XP after the Level XP each death took, unblessed and Blessed (half), and gold after the Blessing's price.
- Compare with Steady on the same cells and seeds, never with another build's numbers.

## Which Bold
- Today: LAB unset. Monsters hit 15% harder and nothing goes past Depth 20.
- Candidate: LAB='{"deep":200,"foe":1000}'. Monsters hit as on Steady, and only Bold goes past Depth 20. The owner has agreed to Depth past 20 only on Bold. Dropping the 15% is my proposal and still open.

## Reference (plain party, XP and gold against Steady, 16 hunts each)
| Bold | after a death | XP before deaths | XP after deaths | Blessed | Gold | deaths in 8 h |
|---|---|---|---|---|---|---|
| today's hits, Depth open | new hunt | +2% | -9% | -3% | 0% | 1.0 |
| candidate | party left alone | +5% | -1% | +2% | +6% | 0.6 |
| candidate | new hunt | +15% | +5% | +10% | +16% | 1.3 |

Runner: pool.sh jobs.jsonl out.jsonl 4, jobs like b2.jsonl, read with an1.py out.jsonl 8 v. Apply lab-dials.patch, then lab-dials-2.patch, to a scratch checkout. Never merge them.

## Add a prepared party (from "Design more abilities to choose between", 2 hours, Warrens 41 and Muster 60, 16 hunts each, today's Bold)
Deaths: plain setup 9, with trained skill Levels 7, with grid-kit "mid" gear and its tempering 2, with full bars and best runes 1, with all three 0. So length and preparation both matter. Run a prepared party (grid-kit "mid", every ability on the bar, best runes) beside the plain one. It should still meet real risk past Depth 20.
