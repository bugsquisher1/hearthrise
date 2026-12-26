# Trait candidates (40)

> **Re-homed 2026-12-12 (lane loot-choices, /mnt/project-files/loot-choices/design-note.md).** Every ground rolls a Rare from Level 1 (`gear-steps.js` `rankFrom`), so twelve Traits moved to the six grounds under Level 45, two each on two seats or more. The ground after each name below is its home now.

Pick the ones you like. 5 already exist in the data (marked ✓). Nothing is live yet.

## How Traits work

- **Rare** items roll 1 Trait. **Very Rare** items roll 2.
- Traits have 3 ranks, listed below as **R1 / R2 / R3**.
- Hunting deeper raises your odds of a Rare and of higher ranks. R2 from Depth 8, R3 from Depth 15.
- Each hunting ground has its own Trait pool. A Rare rolls its slot first (the piece that dropped), then one Trait from that ground's Traits for that slot, at most 2 a ground and slot (`GEAR_STEPS.traitRoll`, 2026-11-22). A Trait only rolls where its ground drops its slot.
- A Trait only works when its condition is met.
- Every Trait and the Signature on a hero count whole, with no limit on their sum (`19-power-ledger.md`, 2026-12-25). Two Traits of one key never add: the larger counts.
- The sizes below are what a Trait averages. While its condition holds it lands twice that, and its card says so: +3 / 5 / 7% (`GEAR_STEPS.traitPower`, 2026-12-25).
- A ground rolls only the ranks its entry Level allows: rank 1 from entry 40, rank 2 from 70, rank 3 from 100. Muster Barrows rolls rank 1.

---

## Weapon

**1. File Breaker ✓** · Muster Barrows
+1.5 / 2.5 / 3.5% area damage when hitting 3+ enemies
Best for: Mage
Note: Useless vs bosses.

**2. Soft Scale** · Mosslight Glade
+1.5 / 2.5 / 3.5% damage vs targets weak to your attack
Best for: Ranger
Note: Always on at a ground with one weakness. Similar to #3.

**3. Ram's Head** · Coppercap Warrens
+1.5 / 2.5 / 3.5% damage vs targets that resist your attack
Best for: Melee
Note: The opposite of #2.

**4. Worrier** · Pyre Field
+1.5 / 2.5 / 3.5% damage vs bleeding targets
Best for: Melee (axes)
Note: Axe users keep bleed up, so it's nearly always on for them. Gash (wave 3) bleeds every monster beside the axes, so it fires on more of the pull.

**5. Snuffed** · Bellstone Cut
Party: +1.5 / 2.5 / 3.5% damage vs chilled targets
Best for: Any. Needs a frost user in the party (Frost Slam, Hoarfrost, Chilling Lance or the support's Cold Palm).
Note: Doesn't stack with another copy in the party.

## Shield

**6. Last File ✓** · Bellstone Cut
−3 / 4 / 5% damage taken below 40% health
Best for: Tank
Note: The tank holding the Challenge falls back at 15% on Steady, so it sits under 40% often. Re-measure once the holder line lands. Rarely triggers for other seats on Steady.

**7. Bailey Stand** · Hobb's Fell
−1.5 / 2.5 / 3.5% damage taken vs bosses
Best for: Tank
Note: Could become a must-have for boss tanks.

**8. Barred Door** · Coppercap Warrens
−1.5 / 2.5 / 3.5% damage taken while 2+ party members are below 80% health
Best for: Tank

## Body

**9. Tarred Through** · Millrace Sewer
−3 / 4 / 5% damage taken while an enemy is casting at anyone in the party
Best for: Ranger (was Tank until 2026-12-23)
Note: Was "2+ enemies casting", which almost never happens. Works on Krell's Hold (Hot Pitch, Shield Slam, Mend the Dead). Does nothing on Muster Barrows or Hask's Ford until a Caster body exists there. Similar to #18.

**10. First Rank** · Wickstead
−1.5 / 2.5 / 3.5% damage taken above 90% health
Best for: Tank
Note: With a good healer this may be always on. Needs testing.

**11. Pyre Tender** · Pyre Field
+1.5 / 2.5 / 3.5% healing while 2+ party members are below 50% health
Best for: Healer
Note: Similar to #26.

## Legs

**12. Empty Wagon** · Wickstead
+1.5 / 2.5 / 3.5% healing below 30% mana
Best for: Healer

**13. Slack Water** · The Slake
+1.5 / 2.5 / 3.5% damage while the party is above 90% health
Best for: Ranger, Mage
Note: Always on at easy depths. Similar to #19.

**14. Goaded** · Hask's Ford
+1.5 / 2.5 / 3.5% damage while 2+ party members are below 70% health
Best for: Melee
Note: Similar to #39.

## Helmet

**15. Keeper's Carry ✓** · Mill Cellar
+1.5 / 2.5 / 3.5% healing on targets below 65% health
Best for: Healer
Note: Similar to #38.

**16. Full Wick** · Mill Cellar
+3 / 4 / 5% spell damage above 80% mana
Best for: Mage
Note: Could be always on. Needs testing. Doesn't stack with #24.

**17. Pauper's Share** · Bone Wing
−1.5 / 2.5 / 3.5% damage taken while your healer is below 30% mana
Best for: Tank
Note: Does nothing without a healer.

## Boots

**18. Floodmark ✓** · Millrace Sewer
−3 / 4 / 5% damage taken while an enemy is casting on you
Best for: Tank (was Ranger until 2026-12-23: monsters cast at the hero they are fighting)
Note: Works on its home (Keeper Dunn's Snuff the Candles, the Bone Wall's Bone Slide). Does nothing where enemies don't cast, so it's dead on Muster Barrows and Hask's Ford until a Caster body exists there.

**19. Ledge Footing** · Meadowbrook Thicket
+3 / 4 / 5% damage while no party member is below 70% health
Best for: Ranger
Note: Similar to #13.

**20. Carter's Flight** · Hask's Ford
−1.5 / 2.5 / 3.5% damage taken while the party is below 50% health
Best for: Ranger, Mage, Healer
Note: Rarely triggers on Steady. Good on Bold.

## Gloves

**21. Scorched Grip** · Meadowbrook Thicket
+3 / 4 / 5% damage below 50% health
Best for: Melee
Note: Works better on Bold.

**22. Slate Hand** · Carter's Rest
+1.5 / 2.5 / 3.5% damage while an enemy is casting
Best for: Ranger
Note: Good for killing casters first. Works on its home (the Troll Brewer's Boiling Mash, the Stable Troll's Trough Swing). Dead on Muster Barrows and Hask's Ford until a Caster body exists there.

**23. Behind the Bar** · Mosslight Glade
+3 / 4 / 5% healing while you're below 50% health
Best for: Healer

## Belt

**24. Banked Coals** · Ox Road
+1.5 / 2.5 / 3.5% spell damage below 30% mana
Best for: Mage
Note: The opposite of #16. Doesn't stack with it.

**25. Numbed** · The Slake
−1.5 / 2.5 / 3.5% damage taken from chilled enemies
Best for: Tank
Note: Needs a frost user in the party (Frost Slam, Hoarfrost, Chilling Lance or the support's Cold Palm).

**26. Long Rite** · Muster Barrows
+1.5 / 2.5 / 3.5% healing while the party is below 50% health
Best for: Healer
Note: Similar to #11.

## Cape

**27. Captain's Due ✓** · Muster Barrows
+1.5 / 2.5 / 3.5% damage vs bosses
Best for: Melee
Note: Similar to #28.

**28. Raised Colors** · Krell's Hold
Party: +1.5 / 2.5 / 3.5% damage vs bosses
Best for: Any
Note: Doesn't stack with #27 or another copy in the party.

**29. Crag Shelter** · Wyvern Roost
−1.5 / 2.5 / 3.5% damage taken below 30% mana
Best for: Healer, Mage

## Necklace

**30. Lime Pit** · Flooded Wing
+1.5 / 2.5 / 3.5% damage vs poisoned targets
Best for: Any, with a Healer using Green Sickness
Note: Sickness counts as poisoned, so a Healer keeps it nearly always on.

**31. Dunn's Warning** · Bone Wing
+1.5 / 2.5 / 3.5% healing while an enemy is casting
Best for: Healer
Note: Works on its home (the Bone Wall's Bone Slide, the Night Carter's Lime Sack). Does nothing where enemies don't cast, so it's dead on Muster Barrows and Hask's Ford until a Caster body exists there.

**32. Early Start** · Hobb's Fell
+1.5 / 2.5 / 3.5% damage above 90% health
Best for: Melee, Ranger
Note: Rangers rarely get hit, so it may be always on. Needs testing.

## Ring

**33. Banded Oath** · Bellstone Cut
Party: −2.5 / 3.5 / 4.5% damage taken while any party member is below 70% health
Best for: Any
Note: Doesn't stack with #8 or another copy in the party.

**34. Lookout's Promise** · Krell's Hold
+1.5 / 2.5 / 3.5% damage while your tank is below 70% health
Best for: Ranger
Note: Fires more once the tank's fall-back line drops to 15% on Steady.

**35. Full Cellar** · Carter's Rest
+1.5 / 2.5 / 3.5% healing above 80% mana
Best for: Healer
Note: Could be always on. Needs testing.

**36. Bottom of the Quiver** · Wyvern Roost
+1.5 / 2.5 / 3.5% ranged damage with 50 or fewer arrows left
Best for: Ranger
Note: Recommend cutting. Carry 50 arrows and it's always on.

**37. Hask's Bargain** · Hask's Ford
+2.5 / 4.5 / 6.5% damage above 90% health, but +1.5 / 2.5 / 3.5% damage taken
Best for: Melee
Note: A risk/reward Trait. Needs new code. Yes or no on this type?

## Earrings

**38. Stair Bearer** · Bone Wing
+1.5 / 2.5 / 3.5% healing on your tank below 50% health
Best for: Healer
Note: Similar to #15.

**39. Bolting Team** · The Icehouse
+1.5 / 2.5 / 3.5% damage while the party is below 85% health
Best for: Melee
Note: Similar to #14.

**40. Sour Vault** · Flooded Wing
−1.5 / 2.5 / 3.5% damage taken from poisoned enemies
Best for: Tank
Note: Needs Green Sickness in the party. It's the only Sickness left after the spell audit.

---

## Boots

**41. Packed Ice** · The Icehouse
−1.5 / 2.5 / 3.5% damage taken while above 90% health
Best for: Tank

## Helmet

**42. Clear Head** · The Icehouse
+1.5 / 2.5 / 3.5% damage while no monster is casting at you
Best for: Mage

Added 2026-12-15 (the designer, the Icehouse, next-grounds-2026-12-15.md section 2): the steel ground drops helmets and boots, so its two
new Traits are a tank's boots and a mage's helmet. Staged with the Icehouse.

## Weapon

**43. Pruning Cut** · The Ash Gardens
+1.5 / 2.5 / 3.5% damage vs targets below 50% health
Best for: Melee

## Legs

**44. Deep Roots** · The Ash Gardens
−1.5 / 2.5 / 3.5% damage taken while any party member is below 70% health
Best for: Tank

Added 2026-12-15 (the designer, the Ash Gardens, next-grounds-2026-12-15.md section 3): the rune ground drops bodies, legs, swords and
hatchets, so its two new Traits are a sword's weapon and a tank's legs. Staged with the Ash Gardens.

## Weapon

**45. Long Draw** · The Tanyards
+1.5 / 2.5 / 3.5% ranged damage vs targets above 70% health
Best for: Ranger

## Boots

**46. Liquor Soak** · The Tanyards
−1.5 / 2.5 / 3.5% damage taken between Challenge and your next ability
Best for: Tank
Note: Works on every ground, because Challenge is on every tank's starting bar. A short action bar holds it longer.

## Gloves

**47. Slaked Lime** · Lime Kilns
+1.5 / 2.5 / 3.5% spell damage vs targets weak to it
Best for: Mage

## Helmet

**48. Kiln Watch** · Lime Kilns
+1.5 / 2.5 / 3.5% healing while the party is below 50% health
Best for: Healer

## Legs

**49. Bog Footing** · Sallow Moss
−1.5 / 2.5 / 3.5% damage taken below 70% health
Best for: Tank

## Belt

**50. Drowned Oath** · Sallow Moss
+1.5 / 2.5 / 3.5% damage while any party member is below 50% health
Best for: Melee

## Body

**51. Candle Stub** · Cobalt Delvings
+1.5 / 2.5 / 3.5% healing on targets below 30% health
Best for: Healer

## Gloves

**52. Seam Sense** · Cobalt Delvings
+1.5 / 2.5 / 3.5% damage vs targets below 30% health
Best for: Ranger

## Shield

**53. Hangman's Knot** · Gallowgate
−1.5 / 2.5 / 3.5% damage taken while any party member is below 70% health
Best for: Tank

## Body

**54. Short Drop** · Gallowgate
+1.5 / 2.5 / 3.5% damage below 50% health
Best for: Melee

Added 2026-12-15 (the designer, the five grounds for the last art pool; the rules review found all 40 homed): ten new Traits, two on each
new ground, on slots its tier base drops and on two seats. Staged with their grounds.

## Weapon

**55. Damped Down** · Charwood
+1.5 / 2.5 / 3.5% healing while 2+ enemies are casting
Best for: Healer

## Boots

**56. Ash Walker** · Charwood
−1.5 / 2.5 / 3.5% damage taken while your target is below 20% health
Best for: Tank
Note: The same share of every fight on every ground.

Added 2026-12-15 (the designer, the Charwood, next-grounds-2026-12-15.md): its two new Traits. Damped Down is the first weapon Trait that raises healing; Smolder's Poker carries it fixed. Staged with the
Charwood.

## Helmet

**57. Low Beam** · Mill Cellar
−1.5 / 2.5 / 3.5% damage taken while your target is below 50% health
Best for: Tank
Note: The half of a fight First Rank leaves out.

## Helmet

**58. Rat Catcher** · Mill Cellar
+1.5 / 2.5 / 3.5% damage vs targets below 40% health
Best for: Melee
Note: Finishes the rat before the next one lands.

## Helmet

**59. Held Stair** · Mill Cellar
+4 / 5.5 / 7% damage while your tank is below 70% health
Best for: Ranger
Note: Needs a tank. Similar to #34.

## Body

**60. Den Watch** · Meadowbrook Thicket
−4 / 5.5 / 7% damage taken while 2+ party members are below 80% health
Best for: Tank
Note: The pack goes round the tank. Similar to #8.

## Helmet

**61. Scatter the Pack** · Meadowbrook Thicket
+1.5 / 2.5 / 3.5% spell damage vs targets above 60% health
Best for: Mage
Note: Opens on fresh wolves. Similar to #32.

## Legs

**62. Briar Salve** · Meadowbrook Thicket
+1.5 / 2.5 / 3.5% healing on your tank below 70% health
Best for: Healer
Note: Needs a tank. Similar to #15 and #38.

## Legs

**63. Sluice Rush** · Millrace Sewer
+1.5 / 2.5 / 3.5% damage while the party is below 90% health
Best for: Melee
Note: Similar to #14 and #39.

## Helmet

**64. Down the Drain** · Millrace Sewer
+1.5 / 2.5 / 3.5% spell damage vs targets below 50% health
Best for: Mage
Note: Similar to #52 and #58.

## Body

**65. High and Dry** · Millrace Sewer
+1.5 / 2.5 / 3.5% healing below 40% mana
Best for: Healer
Note: Similar to #12.

## Boots

**66. Hue and Cry** · Wickstead
+4 / 5.5 / 7% damage while any party member is below 70% health
Best for: Melee
Note: One villager hurt brings the rest running. Similar to #14 and #39.

## Helmet

**67. Hayloft** · Wickstead
+4 / 5.5 / 7% damage vs marked targets
Best for: Ranger
Note: Hunter's Mark opens at skill 1, so a ranger brings its own.

## Belt

**68. Low Lamp** · Wickstead
+1.5 / 2.5 / 3.5% spell damage below 50% mana
Best for: Mage
Note: Similar to #16 and #24.

## Shield

**69. Stand Between** · Mosslight Glade
−4 / 5.5 / 7% damage taken while any party member is below 70% health
Best for: Tank
Note: Similar to #8 and #33.

## Boots

**70. Last Light** · Mosslight Glade
+1.5 / 2.5 / 3.5% damage while your healer is below 50% mana
Best for: Melee
Note: Needs a healer. Finish it before the mana does.

## Helmet

**71. Spore Dust** · Mosslight Glade
+4 / 5.5 / 7% damage vs poisoned targets
Best for: Mage
Note: Needs Green Sickness, a healer move from skill 1. Similar to #30.

## Body

**72. Covering Shot** · Bellstone Cut
+4 / 5.5 / 7% damage while your tank is below 75% health
Best for: Ranger
Note: Needs a tank. Similar to #34.

## Helmet

**73. First Blast** · Bellstone Cut
+1.5 / 2.5 / 3.5% spell damage vs targets above 70% health
Best for: Mage
Note: Similar to #32 and #45.

## Legs

**74. Field Dressing** · Bellstone Cut
+4 / 5.5 / 7% healing on your tank below 65% health
Best for: Healer
Note: Similar to #11 and #26.

Added 2026-12-20 (the designer, lane/hunt-drops, the approved drops redesign): one Trait a seat on the six grounds under Level 40. Each
held two; these eighteen fill the empty seats. The Mill Cellar drops helmets alone, so its one cell holds five (`GEAR_STEPS.traitRoll.soloCellMax`).

## Ring

**75. First Bloom** · Quickthorn Maze
+1.5 / 2.5 / 3.5% damage vs targets above 65% health
Best for: Ranger
Note: Held on 14 to 19% of a Ranger's hits at home when its line was 75%. The line is #82's (GS-5: neither shuts the other out). Similar to #73.

## Necklace

**76. Evergreen** · Quickthorn Maze
+4 / 5.5 / 7% healing while 2+ party members are below 80% health
Best for: Healer
Note: 10 to 29% of heals. Similar to #11.

## Gloves

**77. Deadheading** · Quickthorn Maze
+1.5 / 2.5 / 3.5% damage vs targets below 30% health
Best for: Melee
Note: Held on 38 to 40% of hits when its line was 35%. The line is #52's (GS-5: neither shuts the other out). Similar to #79.

## Belt

**78. High Hedge** · Quickthorn Maze
−1.5 / 2.5 / 3.5% damage taken while your target is above 60% health
Best for: Tank
Note: 30 to 33% of hits taken.

## Earrings

**79. Hard Frost** · Quickthorn Maze
+1.5 / 2.5 / 3.5% spell damage vs targets below 40% health
Best for: Mage
Note: 44% of spells. Similar to #77.

## Necklace

**80. Quench** · Greenfire Smelter
+1.5 / 2.5 / 3.5% spell damage vs chilled targets
Best for: Mage
Note: Needs Chill. 13% of spells.

## Cape

**81. Slag Skin** · Greenfire Smelter
−1.5 / 2.5 / 3.5% damage taken below 75% health
Best for: Tank
Note: 34 to 39% of hits taken.

## Ring

**82. Strike Hot** · Greenfire Smelter
+1.5 / 2.5 / 3.5% damage vs targets above 65% health
Best for: Melee
Note: 22 to 25% of hits. Similar to #75. The Smelter's Ring always carries it.

## Boots

**83. Rising Heat** · Greenfire Smelter
+1.5 / 2.5 / 3.5% damage while an enemy is casting
Best for: Ranger
Note: 7 to 8% of hits: the Crucibles and the Old Furnace cast.

## Gloves

**84. Long Burn** · Greenfire Smelter
+1.5 / 2.5 / 3.5% healing on targets below 65% health
Best for: Healer
Note: 20 to 25% of heals.

Added 2026-12-23 (the designer, the second-choice grounds beside the Mosslight Glade and Coppercap Warrens): one Trait a seat on each. The shares are measured at
home with a party of four on Steady, with and without a Mage. Both grounds are staged.

## Gloves

**85. Red Vein** · Coppercap Warrens
+6 / 6.5 / 7% damage vs targets with 2+ Bleed stacks
Best for: Melee
Note: Hatchets that Bleed. Similar to #4.

## Boots

**86. Cracked Ore** · Coppercap Warrens
+7% damage vs targets with Armor Break
Best for: Ranger
Note: Needs a hammer in the party. No rank adds more.

## Legs

**87. Pit Prop** · Coppercap Warrens
Party: +2.5 / 3.5 / 4.5% damage while Shielded
Best for: Healer
Note: Needs Protective Ward. Similar to #89.

## Shield

**88. Crowded Ford** · Hask's Ford
+5.5 / 7 / 7% damage while attacked by 6+ enemies
Best for: Tank
Note: Needs Challenge.

## Necklace

**89. Pike Wall** · Hask's Ford
+5.5 / 7 / 7% damage while protected by your own shield spell
Best for: Mage
Note: Needs Arcane Barrier. Similar to #87.

## Legs

**90. Thaw** · The Icehouse
+5 / 6 / 7% damage vs burning targets
Best for: Melee
Note: Kindled Edge, or a crossbow's Firepot.

## Body

**91. Clean Break** · The Icehouse
+4 / 5 / 6% damage vs your target while no ally attacks it
Best for: Ranger
Note: For a shooter that picks its own targets.

## Body

**92. Thin Ice** · The Icehouse
+2.5 / 4.5 / 6.5% damage, but −1.5 / 2.5 / 3.5% healing
Best for: Healer
Note: A trade, for a staff built for damage.

## Body

**93. Shoulder to Shoulder** · Krell's Hold
-4 / 5.5 / 7% damage taken while another hero stands in the front row with you
Best for: Tank, Melee damage
Note: Pays a party for a second front hero. A synergy size.

## Gloves

**94. Haul In** · The Slake
Party: +2.5 / 3.5 / 4.5% damage vs enemies you Challenged or pulled in the last 4s
Best for: Tank, Melee damage
Note: Never beside a Hunter's Mark: the larger counts alone. A tank's Challenge takes few monsters in a steady hunt; the Chain Scythe's pulls are its home.

## Body

**95. Brimful** · The Slake
Healing past full health becomes a shield of up to 2 / 3 / 4% max health
Best for: Any hero with a healer
Note: Never over a cast shield. The Slake's healers land group heals on heroes barely hurt.

## Weapon

**96. Spare Bolt** · Krell's Hold
After every 12 / 9 / 7 basic shots that hit, fires an extra shot that also uses ammo
Best for: Ranger
Note: The fired shot counts toward nothing.

## Boots

**97. Crust of Ice** · The Icehouse
1 / 1.5 / 2% of damage dealt becomes a shield of up to 5% max health
Best for: Any damage hero
Note: Bleeds, burns and fired shots build none. Boots, as the Icehouse drops no gloves.

## Gloves

**98. Wide Embers** · Pyre Field
Area abilities also deal 10 / 15 / 20% of their damage 1 tile farther out
Best for: Mage, any hero with an area ability
Note: A share and not the whole hit: a full tile at 92% was worth 26 to 40% to Axes.

## Legs

**99. Lingering Wounds** · The Tanyards
Bleeds, burns and poisons last 15 / 20 / 25% longer
Best for: Melee damage, Ranger
Note: The last tick lands its share, so the damage grows as the time does.

## Necklace

**100. Reciprocity** · Lime Kilns
Healing or shielding another hero heals you for 4 / 5 / 6% of it
Best for: Healer
Note: Counts what landed.

93 to 100 added 2026-12-24 (the owner, from the audit of 17): they change how a fight plays. Six do something in place of raising a blow
(src/core/hunt/trait-acts.js); what they do sets off nothing else, and their shields never stand in for a cast one.

Added 2026-12-24 (the owner agreed the eight on 2026-12-23): each needs one build. A Trait that waits on a party member or an ability has a size of its own
(src/data/gear-steps.js traitSizes) and a 7% limit of its own beside the 7.2% every other Trait shares.

## Earrings

**101. Smoke Sight** · Pyre Field
+1.5 / 2.5 / 3.5% ranged damage vs targets below 50% health
Best for: Ranger
Note: Half of every fight on the Ash Wolves is under half health.

## Necklace

**102. Ash Collar** · Pyre Field
−1.5 / 2.5 / 3.5% damage taken while the party's total health is below 75%
Best for: Tank
Note: The first tank necklace.

## Boots

**103. Fresh Ash** · The Ash Gardens
+1.5 / 2.5 / 3.5% spell damage vs targets above 70% health
Best for: Mage
Note: The first mage boots.

## Ring

**104. Watering Round** · The Ash Gardens
+1.5 / 2.5 / 3.5% healing while 2+ party members are below 70% health
Best for: Healer
Note: The first healer ring on an open ground.

## Cape

**105. Spent Liquor** · The Tanyards
+1.5 / 2.5 / 3.5% spell damage below 50% mana
Best for: Mage
Note: The first mage cape. Tanners call the used-up soak spent liquor.

## Belt

**106. Stitched Hide** · The Tanyards
+1.5 / 2.5 / 3.5% healing on your tank below 65% health
Best for: Healer

## Shield

**107. Walled In** · Lime Kilns
−1.5 / 2.5 / 3.5% damage taken while your target is above 60% health
Best for: Tank
Note: The other shields wait for a hurt party.

## Belt

**108. Chalk Line** · Lime Kilns
+1.5 / 2.5 / 3.5% damage while your tank is below 70% health
Best for: Ranger
Note: The first ranger belt.

## Ring

**109. Going Under** · Sallow Moss
+1.5 / 2.5 / 3.5% spell damage vs targets below 40% health
Best for: Mage
Note: The first mage ring.

## Boots

**110. Throw Line** · Sallow Moss
+1.5 / 2.5 / 3.5% healing on targets below 65% health
Best for: Healer
Note: The first boots that raise healing.

## Legs

**111. Green Wood** · Charwood
+1.5 / 2.5 / 3.5% spell damage vs targets above 60% health
Best for: Mage
Note: The first mage legs.

## Belt

**112. Splitting Wedge** · Charwood
+1.5 / 2.5 / 3.5% damage vs targets below 40% health
Best for: Melee damage

## Cape

**113. Timbered Back** · Cobalt Delvings
−1.5 / 2.5 / 3.5% damage taken while any party member is below 70% health
Best for: Tank

## Shield

**114. Thin Seam** · Cobalt Delvings
+1.5 / 2.5 / 3.5% spell damage vs targets below 50% health
Best for: Mage
Note: The first for a wand's spellbook.

## Earrings

**115. Night Work** · Gallowgate
+1.5 / 2.5 / 3.5% damage while any party member is below 70% health
Best for: Mage

## Necklace

**116. Cut Down** · Gallowgate
+1.5 / 2.5 / 3.5% healing on targets below 65% health
Best for: Healer

**117. Last Muster** · Muster Barrows
+1.5 / 2.5 / 3.5% ranged damage vs targets below 50% health
Best for: Ranger

## Gloves

**118. Burial Detail** · Muster Barrows
−1.5 / 2.5 / 3.5% damage taken while your target is below 50% health
Best for: Tank

117 and 118 added 2026-12-24 (the designer): Muster Barrows served no ranger and no tank. They hold on 51% and 54% of that hero's blows or hits taken at home.

101 to 116 added 2026-12-24 (the designer): the eight grounds from Level 70 that held two Traits hold four, one a seat for the seats each left out.
No new condition. Each holds on 14 to 58% of its seat's blows, hits taken or heals at home (20 minutes, Steady, the ground's own Level). 93 to 100 are feat/traits-eight's.

## Similar pairs (pick one, or keep both and they won't stack)

- #2 Soft Scale / #3 Ram's Head
- #8 Barred Door / #33 Banded Oath / #53 Hangman's Knot / #69 Stand Between / #113 Timbered Back
- #9 Tarred Through / #18 Floodmark
- #10 First Rank / #32 Early Start / #45 Long Draw / #61 Scatter the Pack / #73 First Blast / #103 Fresh Ash / #107 Walled In / #111 Green Wood
- #11 Pyre Tender / #26 Long Rite / #48 Kiln Watch / #104 Watering Round
- #12 Empty Wagon / #65 High and Dry
- #13 Slack Water / #19 Ledge Footing
- #14 Goaded / #39 Bolting Team / #50 Drowned Oath / #63 Sluice Rush / #66 Hue and Cry / #115 Night Work
- #15 Keeper's Carry / #38 Stair Bearer / #51 Candle Stub / #62 Briar Salve / #74 Field Dressing / #106 Stitched Hide / #110 Throw Line / #116 Cut Down
- #16 Full Wick / #24 Banked Coals / #35 Full Cellar / #68 Low Lamp / #105 Spent Liquor
- #25 Numbed / #40 Sour Vault
- #27 Captain's Due / #28 Raised Colors
- #30 Lime Pit / #71 Spore Dust
- #34 Lookout's Promise / #59 Held Stair / #72 Covering Shot / #108 Chalk Line
- #57 Low Beam / #118 Burial Detail
- #52 Seam Sense / #58 Rat Catcher / #64 Down the Drain / #101 Smoke Sight / #109 Going Under / #112 Splitting Wedge / #114 Thin Seam / #117 Last Muster

## Drops by ground

Re-homed 2026-11-22 (the designer, lane/band-floor; 24-content-pipeline.md G4 and G8): Hask's Ford had none, and most scale Traits sat on a slot their ground never drops. Moved: 37 Hask's Bargain, 13 Slack Water, 25 Numbed, 14 Goaded and 20 Carter's Flight to Hask's Ford; 5 Snuffed and 26 Long Rite to Muster Barrows; 15 Keeper's Carry to the Flooded Wing (Keeper Dunn's wing). All 40 kept.

Opened 2026-12-22 (systems audit item 17, measured on each Trait's home ground, Steady): nine "when"s almost never held. Pyre Tender 2 allies under 70% (25% of its heals), Kiln Watch party under 85% (20%), Behind the Bar self under 75% (25%), Empty Wagon Mana under 25% (24%), Candle Stub target under 60% (21%), Drowned Oath any ally under 60% (11%), Hangman's Knot any ally under 60% (13%), Short Drop self under 75% (17%), Damped Down 1 or more monsters casting (9%). src/data/traits.js is the text.

Narrowed 2026-11-26 (the designer, lane/designer-reds-1126; 12-targets.md 8.4, measured on the census of 8.2): six "when"s that were the strong four's resting state. 10 First Rank and 32 Early Start read the target's health over 70% (was the hero's own over 90%), 19 Ledge Footing reads nobody under 90% (was 70%), 13 Slack Water the party over 95% (was 90%), 37 Hask's Bargain holds below 90% health (was above), 12 Empty Wagon below 15% mana (was 30%). No rank's size moved. The cards below keep their first wording; `src/data/traits.js` is the row of record.

Re-homed as Bellstone Cut opened in v0.3.21 (the designer, 2026-12-13; one-hunt-ladder.md section 4): the new iron ground at 24-35 takes 5 Snuffed, 6 Last File and 33 Banded Oath from Muster Barrows, on the weapon, shield and ring it drops (two seats). Muster keeps 1 File Breaker, 26 Long Rite and 27 Captain's Due on three seats.

To be re-homed when Hobb's Fell opens (the designer, 2026-12-14): the new mithril ground at 62-69 takes 32 Early Start from the Slake (the necklace, off Hobb) and 7 Bailey Stand from Krell's Hold (the shield), two seats. The Slake keeps 13 Slack Water and 25 Numbed, Krell's Hold 28 Raised Colors and 34 Lookout's Promise, two seats each.

Eleven lines moved 2026-12-23 (counted over 2,600 test hunts of four, `/mnt/project-files/fires-check/`): healers hold a party above 60% health on every Risk, so a line at 50% held on under 3% of blows. 15 Keeper's Carry 65% (was 50%), 34 Lookout's Promise, 49 Bog Footing and 69 Stand Between 70% (were 50%), 39 Bolting Team 85% (was 50%), 60 Den Watch and 72 Covering Shot 85% (were 70%), 46 Liquor Soak one caster (was two), 33 Banded Oath any hero below 70% (was two below 50%: at the Cut, its home, no line reaches two). With Stand Between at 70%, 53 Hangman's Knot (any hero below 60%) and 8 Barred Door (two below 70%) lost to it on every tank measured, so they moved with it, to 70% and to two below 80%: each of the three is now the best shield for about a third of tanks. No rank's size moved and the 20-step stop stays. Den Watch, Covering Shot and Liquor Soak still hold on under 5% of blows at home, where nothing strikes the healer or casts often; they pay on Hask's Ford, the Slake, Pyre Field and the Ash Gardens. A Keeper of the Tower or the Catacombs is a boss to every item power (`src/data/bosses.js` isBossRow).

Second pass 2026-12-23 (404 more test hunts, twenty grounds): four lines that their own ground still never called for have a condition of their own, and two Traits swapped the hero they are made for. Share of blows the line now holds for, at home: 46 Liquor Soak after Challenge until the next ability 25% (was an enemy casting, 4%; it shared Floodmark's rule and did all of it and more), 60 Den Watch two below 80% 24%, 72 Covering Shot the tank below 75% 38% (both were the healer below 85%, who is never struck there), 56 Ash Walker the target below 20% 22% (was the target winding up, 4%), 18 Floodmark on the tank 15% (0.4% on a ranger, whom nothing on the Sewer casts at), 9 Tarred Through on the ranger 9%. Liquor Soak, Ash Walker and Den Watch no longer share a rule with another Trait, so each can stand beside any other. The tank's boots are three choices: Floodmark on the caster grounds, Liquor Soak on a short action bar, Ash Walker on a full one. No size, rank, name or home moved. Still under 5% at home and left alone: 74 Field Dressing, 26 Long Rite, 51 Candle Stub, 50 Drowned Oath, 63 Sluice Rush, 19 Ledge Footing, 5 Snuffed, 53 Hangman's Knot, 3 Ram's Head and 62 Briar Salve; they pay on other grounds.

Re-homed 2026-12-23, as capes and jewelry began to drop from monsters (the owner; 09-crafting.md 4.21): no open ground was home to a necklace or earrings, so 32 Early Start rolls at the Slake until Hobb's Fell opens and 39 Bolting Team at the Icehouse until the Ox Road opens, where it goes back beside 24 Banked Coals. Each brings its ground a third seat.

To be re-homed when the Saltings opens (the designer, 2026-12-14): the new rune ground at 77-88 takes 1 File Breaker from Muster Barrows (a weapon) and 14 Goaded from Hask's Ford (the legs), two seats. Muster keeps 26 Long Rite and 27 Captain's Due, the Ford 20 Carter's Flight and 37 Hask's Bargain, two seats each.

The last two moves above wait for their grounds (the designer, 2026-12-14, lane/v0312-grounds-design; Bellstone Cut's is made). A ground still waiting on its art takes nothing away from the grounds players hunt, so each of the four keeps rolling on its home today and carries the ground it moves to (`movesTo` in `src/data/traits.js`). The lane that opens the ground moves the row. `tests/content-coherence.mjs` CC-9 is red the day a `movesTo` names an open ground.

Re-homed 2026-11-23 (the designer, lane/designer-reads-1123; 29-tuning-pass.md 7.8): the Slake joins the scale with no Trait, so 13 Slack Water (the river goes slack at the Slake) and 25 Numbed (its cold bilge water) move there from Hask's Ford. The Slake drops both slots and serves two seats; the Ford keeps three on two seats.

- **Muster Barrows:** 1, 10, 26, 27
- **Bellstone Cut:** 5, 6, 33
- **Hask's Ford:** 14, 20, 37
- **The Slake:** 13, 25
- **Pyre Field:** 4, 11, 21
- **Krell's Hold:** 3, 7, 9, 28, 34
- **Carter's Rest:** 8, 22, 23, 35
- **Ox Road:** 12, 24, 32, 39
- **Wyvern Roost:** 2, 19, 29, 36
- **Bone Wing:** 16, 17, 31, 38
- **Flooded Wing:** 15, 18, 30, 40

## Changes from the spell audit

2026-11-22, from `23-spell-audit.md` section 8. All 40 kept. No Trait moved home for the audit: every "casting" Trait already lives on a ground where monsters cast (checked in each ground's `pack.js` `spells`). The re-homing above (lane/band-floor) moved no casting Trait, and none moved onto Hask's Ford needs a caster.

- #5 Snuffed, #25 Numbed: frost users listed. Cold Hands is cut, so Cold Palm is the support's one Chill.
- #6 Last File: note now says the tank falls back at 15% on Steady, so it fires for the tank. Re-measure after the holder line.
- #9 Tarred Through: re-keyed from "2+ enemies casting" to "an enemy casting at anyone in the party". Home noted.
- #18 Floodmark, #22 Slate Hand, #31 Dunn's Warning: each names the spells on its home, and says it's dead on Muster Barrows and Hask's Ford until a Caster body exists there.
- #4 Worrier: Gash (wave 3) bleeds more of the pull.
- #34 Lookout's Promise: fires more with the tank's lower line.
- #40 Sour Vault: Green Sickness is the only Sickness left (Breaking Blow and Lye Hands are cut).
- #4 Worrier / #85 Red Vein
- #87 Pit Prop / #89 Pike Wall

Moved 2026-12-24, with the weapon types' own abilities, the new Talents and the stronger tank armor in: parties take less damage, so two healer Traits fell under 5% of their heals at home. #48 Kiln Watch reads 87% (was 85%): 5% to 31% of the heals on the Lime Kilns. #51 Candle Stub reads 65% (was 60%): 4.5% to 29% on Cobalt Delvings (one 20-minute hunt of four each, Steady, `tests/hunt-core/trait-rules.mjs` home).
