# Paused 2026-12-23 20:40Z on the owner's word (usage). Start nothing until the owner says to go on.

## 1. Eight new Traits for v0.3.42: APPROVED by the owner 20:36Z ("yes!"), not built
| Trait | Item and ground | What it does | Made for | Power steps | Measured gain |
|---|---|---|---|---|---|
| Red Vein | Gloves, Coppercap Warrens | +6% damage vs targets with 2+ Bleed stacks | Axe | 17 | +2.7% |
| Cracked Ore | Boots, Coppercap Warrens | +7% damage vs targets with Armor Break | Bow or Crossbow with a Hammer in the party | 19 | +2.1% |
| Pit Prop | Legs, Coppercap Warrens | Party: +2.5% damage while Shielded | Staff with Protective Ward | 7, party | +0.9% for the party |
| Crowded Ford | Shield, Hask's Ford | +7% damage while 6+ monsters attack you | Sword and Shield with Challenge | 19 | +2.7% |
| Pike Wall | Necklace, Hask's Ford | +7% damage while your own Shield is up | Wand with Arcane Barrier | 19 | +1.9% |
| Thaw | Legs, The Icehouse | +6% damage vs burning targets | Sword with Kindled Edge, or Crossbow with Firepot | 17 | +2.4%, +2.2% |
| Clean Break | Body, The Icehouse | +5% damage vs your target while no ally attacks it | Bow or Crossbow picking its own targets | 14 | +2.9% |
| Thin Ice | Body, The Icehouse | +4.5% damage, -2.5% healing | Staff built for damage | trade 13, healing -7 | +4.7% |

Owner, 20:36Z: "i really like these synergy traits! and i think they should naturally have a higher weighted bonus." Read as a rule: a Trait that needs a certain weapon, ability or party member gives clearly more than one that is always on.

Done: the conditions work in `lab.patch`, made on a7b3f72dd3 (release 1 with the first fifteen abilities, no new Talents). It is a test copy, not shippable: it carries test-only rows (near1, near2, dist4, att7, bleed3, far_bank), `__MEASURE` and `__SIZES`; in it Crowded Ford is `narrow_crossing` and Cracked Ore sits on the helmet. `fires.mjs`, `t.mjs` and `t.py` measure it.

Next, once the abilities and Talents are joined for v0.3.42:
1. A size of its own on a Trait row, read by trait-rules.js, upgrade-pick.js, carry-over.js, trait-lines.js, the generators and the server's hr_carry_terms.
2. The six conditions (other_stacks, attackers, own_shield, shielded, on_fire, own_alone) and a trade that costs healing.
3. The eight rows, text in three languages with fresh readers, a test for each Trait (right build and wrong build), and the generated lists above every other number on the set. Needs the safety review.
4. Measure again with the new Talents, and run the Very Rare pair check. Then the final pay measurement, Levels 1 to 50 first.
5. A table for the small Traits on the early grounds, by the synergy rule, with a way for synergy to win beside an always-on Trait (all Traits on a hero stop at 7.2% together, so it adds about 1% there), a full set's figures and the strongest party. The owner sees it before anything is built or any limit moves.

## 2. v0.3.41, Quickthorn Maze and Greenfire Smelter: APPROVED ("Open both"), complete, not live
The patch fits v0.3.40 as shipped (65e2d0627c). It is at /mnt/project-files/new-ground/openings/opening-v0341.patch. Without that folder, `opening-v0341/make-on-frozen.sh` makes it again from this branch and the two pay files beside it. After it ships, play both on live, then tell the owner players can enter.

## 3. Waiting on this branch for v0.3.42
25294a2a4c (Hunts map cut), 4bfda91441 (three animations), 03ea931946 (19 tests), 970a57efd1 (pay of closed grounds). The five higher grounds are out of v0.3.42 and stay closed.
