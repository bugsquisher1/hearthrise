# How the combat builds join

Written 2026-12-23 by the combat plan thread, after the owner approved the release order (13:48Z), release 1's four parts (13:46Z), the Talents (13:47Z) and the second ability set (13:48Z). The plan: https://claude.ai/artifact/MUVVsTuXd4uFtzXVmAr3xC. Nothing here is live. Each release needs the owner's yes after playing it.

## Who builds what

| Release | Part | Thread | Branch |
|---|---|---|---|
| 1 | Stats by rarity (Tower and Catacombs too), weaknesses, imbuements, Depth Limit to 25, saved records | Add more meaningful player decisions | claude/project-thread-djrvqr, BUILT at cabf03b889 (holds it94d5 e1f5beacc3 and set/v0.3.40 504f298671) |
| 1 | Item rules: four Trait conditions, Requires row for six Signatures, Drowned Signet, Fledgling Claw | Make purple items drop anytime | claude/project-thread-it94d5 |
| 2 | Fifteen abilities, Signature fixes, saved bars, two-handed crossbow | Design more abilities to choose between | claude/project-thread-b3aj5x |
| 2 | Talents: table, combat rules, server side, window, Depth Limit to 35 | Redesign Talents around real choices | claude/project-thread-yk2wwe, on top of b3aj5x |
| 3 | Late abilities for Wand and Bow, then Javelin and Shield, Grimoire, War Banner last | Design more abilities to choose between | after release 2 is handed over |
| 4 | Rat King and the Sewer, then the other bosses | Add boss and monster mechanics (paused) | claude/project-thread-vf72nq |

## The order to join
1. it94d5, then djrvqr on top of it. That is release 1.
2. b3aj5x takes release 1 in. Then yk2wwe takes the new b3aj5x in. That is release 2.
3. vf72nq takes release 2 in, whenever bosses start again.

A later release always takes the earlier one in, never the other way round.

## Things that will go wrong if nobody watches them
1. **Migration numbers** (the list that counts is the NUMBERS line in the memory file release-v0340.md). At landing in v0.3.42 release 1's files become 1924 to 1930 and the abilities' become 1931 to 1941. The bosses' 1810 to 1812 go above 1941, and so does whatever the Talents stage (1809 and 1810 on their branch today). The replay runs in number order and several of these files write the same lists, so the later file must hold everything the earlier one does. v0.3.41 opens the Maze and the Smelter and refills the Traits list (1904) and the caches list (1907): every generated file of releases 1 and 2 is generated again on the v0.3.41 set, or both grounds lose their Traits and caches.
2. **src/core/hunt/amount.js.** Stats by rarity, weaknesses and the Talents all add steps here. The Tower, Krell's Hall and the Catacombs use the older chain in src/core/hunt/damage.js, so a change made in one file only does nothing there.
3. **src/data/danger.js.** Release 1 changes pay and the Depth Limit, b3aj5x changes two kill rates (Wickstead 143, the Mill Cellar 124), and the bosses add Careful's attackPm. Kill rates are measured again after each join, not kept from either side.
4. **The Depth Limit is data, not code.** Release 1 builds the most a player can set (25) and the pay a step as rows. Release 2 changes them to 35, and to 0.45% a step past Depth 25. The server's XP ceiling should read the same rows. Both releases need the safety review for it.
5. **The Depth Limit starts at 25 for now, and only the player moves it,** also when release 2 allows 35. The coordinator called 25 provisional (2026-12-23 17:48Z): 20 and 25 are measured again once the abilities and Talents are in, by the method in depth-start/README.md, and one start is recommended before v0.3.42 ships. A hunt already running when release 1 goes live keeps 20 (1fa9b8e793). The control shows the deepest Depth held and the last death.
6. **signatureNeedOf in src/shell/item-lore.js.** it94d5 and b3aj5x both changed it. How to join: signature-abilities.md in this folder.
7. **Ram's Head Trait stays on the Wand.** An earlier copy of this file said it goes back to melee: that is dropped. With real resistances a mage's hits are resisted 30 to 80% of the time on most grounds and a hammer's almost never, so the mage is the one who uses it.
8. **Limits.** Traits keep their 7.2% (conditionalStepsMax). Talents count in their own total. From every source together: the party deals at most 15% more and takes 20% less, monsters deal 20% less. Weaknesses and stats by rarity are not part of these totals.

9. **A text must not promise more than a hunt gives.** Damage dealt from Traits and Signatures stops at 7.2%, so a line that says 10% deals 7%. Release 1 brings a test for it (gain-as-dealt in signature-rules.mjs). New Signatures and Traits of that kind say 7% or less.
10. **stackPlus is gone.** Release 1 removes the old sixth Bleed stack from status.js, because nothing uses it. b3aj5x still has it on Fledgling Claw: take release 1's row.
11. **Signature rows, one by one.** b3aj5x rewrote every row that names an ability, so keep those. Take release 1's rows for Drowned Signet and Fledgling Claw. Kobold Idol needs both: b3aj5x's abilities (Flame Strike or Kindled Edge) and release 1's 7%. Then size Fledgling Claw once on the new Axes bar.

12. **A Depth past the ground's bottom is 8 steps** (`DEEP.stepsPerDepth` in src/data/danger.js): Depth 25 is the top step + 40, Depth 35 is + 120. The Talents lab counted 10 a Depth (+50 and +150), so its Depth 25 and 35 rows are measured again on release 1's rows.

## What to run again after each join
- After release 1: the Very Rares pair check and strong-party check, the combined run (watched and left alone), Tower and Catacombs hunts and climbs, and the check that every screen reads the same Item Level as the fight.
- After b3aj5x takes it in: every weapon type against the one it would replace, because real resistances change who is ahead on which ground. Every Signature and Trait still triggers (/mnt/project-files/fires-check/). The pace step again (pace-step.mjs), then the small Signatures in party XP (signature-abilities.md). Level pace.
- After the Talents join: hunts are the same while every Talent is at zero, then all damage against a sturdy tank and healer at Depth 25 and 35, watched and left alone, at Levels 22, 41 and 60. The Counter Talents' damage bonus gets its size here.
- Then the test of where the Depth Limit starts, 20 or 25 (depth-start/README.md).
- Compare hunts of the same length only, and more than one seed.
