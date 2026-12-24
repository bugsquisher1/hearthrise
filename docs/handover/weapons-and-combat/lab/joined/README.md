# Every abilities copy (2026-12-23 20:42Z, paused by the owner)
On GitHub: claude/project-thread-b3aj5x at 5bbe48c12a, release 1 (633fb6b469) joined under the first fifteen abilities. UNFINISHED.
`abilities.bundle` holds the later copies. In a clone that has 5bbe48c12a:
`git fetch <path>/abilities.bundle 'refs/save/*:refs/save/*'`
- refs/save/crossbow (62a4f7866d): the two-handed crossbow, 1940 and 1941. 20 of 22 tests played, all pass but drop-tables (the join's own) and hunt-sessions-settle (combat-sim.js 600 lines, 598 on the join). Rebase onto the join, regenerate, rerun.
- refs/save/late-rest (997968d1c4): all 29 later abilities (1950 to 1952), it holds the late eight and the Sword and Axes ones too. Rebase, regenerate, schema-drift --write, read 4 new player lines, run-smoke.
- refs/save/javelin (f9ae837fd2, on late-rest): Javelin and Shield, first engine half only. See ../javelin.
- refs/save/late-eight, refs/save/sword-axes: older parts of late-rest.

## To finish the join
1. content-coherence CC-2: hobbs_fell, ash_gardens, the_tanyards, ox_road, cobalt_delvings, charwood. For each run `node tools/new-ground.mjs <ground> --entry N --top N` (no --write, 10 to 20 minutes), then `../javelin/pinband.py <ground>` pins the new print and says what it measured; the row's own numbers stay.
2. danger-db: DZ-10's dying hero was moved (seat 1 in no armor, the viewed hero without a shield); play it plain and with --mutate.
3. The tests 633fb6b469 touched and the page tests: about 105 not played on the join. Then `node tools/qa/local-world.mjs smoke`.
4. Hand the commit to Player decisions (its pay pass; drop-tables, forest-cave, ground-advice, level-curve C7, hearthfind-boss-rate are theirs), the combat plan, Talents and the coordinator.

## Javelin and Shield so far (Steady, 1 h, XP against a Sword and Shield in front; seats: front, second, Bow, Staff)
| Ground | Second is a Hammer | Second is a Mage | In plate, Hammer | In plate, Mage |
|---|---|---|---|---|
| Coppercap Warrens | +7.3% | -8.7% | +2.0% | -6.9% |
| Muster Barrows | +7.1% | -20.5% | +2.7% | -4.7% |
| Pyre Field | +15.4% | -4.0% | +8.7% | -12.1% |
| Wyvern Roost (weak to Ranged) | +29.5% | +17.6% | not run | not run |
The old "12% behind" was a lab fault: the Hammer took the hits, not the javelin. Next: a little less damage, better hold beside a Mage, then behind a Sword and Shield, and 8 h Bold.
