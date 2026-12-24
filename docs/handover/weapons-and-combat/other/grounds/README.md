# Ground pay for v0.3.42: a joined test copy, the method, what was found (2026-12-23)
Written by the hunting grounds thread for "Add more meaningful player decisions", which owns src/data/ground-pay.js in v0.3.42.

## The joined copy
- `joined-on-f1ee128bf9.patch`: `git apply --index` on release/v0.3.40 f1ee128bf9. It is v0.3.40 + v0.3.41's opening + claude/project-thread-djrvqr cc3377a41d. For measuring only, never to ship.
- Twelve files conflicted. The data, Polish and screen files took djrvqr's side (gear-steps.js, pl-PL/item.js, iron-item.js, report-stage.js). The docs, tests/edge-bundle.baseline.json, tests/item-details.mjs, levers.json and the three generators' OUT_NAME took the opening's side, so those are NOT merged properly.

## Found
1. Make 1798, 1813 and 1820 again above 1910: 1904, 1907 and 1902 rewrite the same lists after them. gen-trait-pieces, gen-ground-caches and gen-danger --check are red on this copy because of it, and nothing else of the generators is. Safety flagged 1819 (hr_item_levels) already.
2. tests/ground-advice.mjs (19 cells): green on v0.3.40 and on v0.3.41, red on djrvqr alone and on this copy, the same two lines both times: a lone ranger at Level 12 in Wickstead (given bar, Depth step 30) is told 810 Level XP and 860 gold of the hour, and earns 684 and 687. The other 18 cells hold. `ground-advice-joined.txt`.
3. OPENINGS deadPairs in tools/open-ground.mjs and djrvqr both ban long_burn+scorched_grip and crag_shelter+slag_skin. The tool skips a pair that is already there.

## Method for the final measurement
1. Only once every change to a fight is on the set: gear stats, abilities, Talents, the seven grounds' pay.
2. `node tools/balance-program/redesign/ground-pay.mjs --measure s0.json --seed 0 --workers 3`, then the same with `--seed 1` into a second file. It resumes. `measure-all.sh` runs early grounds first.
3. `--write s0.json,s1.json` writes the mean. One seed is not enough: it told a lone Mage at Level 66 in Greenfire Smelter a third too little gold.
4. `node tools/gen-gold-estimate.mjs`, then tests/ground-advice.mjs, tests/hunt-floor-warning.mjs (G8: which ground a party is sent to), and the Level pace (`tools/balance-sim/pace.mjs`, about 3 h, then tests/level-curve.mjs).
5. The higher grounds of v0.3.42 (Hobb's Fell, The Saltings and the rest) are opened on that set first, so they are measured in the same run.
No pay figure was finished before the measure was stopped.
