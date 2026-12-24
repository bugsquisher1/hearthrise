---
name: combat-overhaul-plan
description: 2026-12-23 one plan for abilities, Talents, gear, Counters and bosses: order, rules
---
# Combat overhaul, one plan (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX6333gR1EEEqDii4GDPUEuUS)
- Doc: https://claude.ai/artifact/MUVVsTuXd4uFtzXVmAr3xC. HOW THE BUILDS JOIN (branches, order, migration numbers, shared files, what to run again): /mnt/project-files/combat-plan/build-order.md. Read it before joining any of them.
- OWNER 05:05Z 12-23: the overhaul must NOT block the new UI. 05:13Z: "UI first, Skill/talent rework THEN bosses", hand in hand, because each weapon needs its "answer" move, named COUNTER.
- OWNER APPROVED 12-23: release 1's four parts (13:46Z), all Talent changes (13:47Z), this release order (13:48Z), the second ability set "but keep testing the War Banner" until it wins somewhere (13:48Z; it now wins on Bold, so it is built last). Each release still needs its own yes after they play it.
# Order
1. Gear and Bold: Rare +10, Very Rare +20, Signature +30 Item Levels, Depth Limit up to 25 on Bold only, weaknesses, imbuements. Ram's Head STAYS on the Wand. BUILT and checked 12-23 (c5bdec4939, claude/project-thread-djrvqr); numbers in bold-depth-limit.md.
2. The 15 new abilities and the new Talent tree TOGETHER, all eight weapon types the same day, with Signature fixes, saved bars, two-handed crossbow, Depth Limit 35. Every Talent point returned free. BUILDING.
3. Second ability set (https://claude.ai/artifact/6eeLrrA2siLoD8kiz79FrH): Wand and Bow late abilities, Javelin and Shield (12% behind a Sword and Shield in front, needs strength), Grimoire (+4 to 8%), War Banner last.
4. Bosses: Rat King and the Sewer first (paused until release 2).
# Counters, one a weapon type
First eight: boss-mechanics.md. Later: Roll Call (War Banner), Unwrite (Grimoire), Pinning Throw (Javelin and Shield).
- Allowed beside the pick of its type; useful in every fight; on every starting bar; Talents may improve one, never weaken one; nothing gives a weapon type another's Counter.
- On its condition a Counter is always ready for its attack. The "20% sooner" Talents also give the party more damage for a few seconds after a stop, inside the 15% limit; size not set.
# Rules all threads build to
- A new ability answers to the name of the one it replaces (`takes`). From release 3 Signatures name a type. Saved bars are translated when read, never rewritten.
- Same kind of bonus adds up to its limit, kinds multiply. Traits stay 7.2%. Talents: own damage reduction 35%, mana 50%, Bonus Ranks 5n/(n+4) a line. From every source: party takes 20% less, monsters deal 20% less (two limits), party deals 15% more. Not measured: short damage cuts 50%; monsters take more 15%, strongest counts.
- Every power must be triggerable by its weapon type: rerun /mnt/project-files/fires-check/ and the Very Rares pair check after every release. Health lines: about 70%, 65% for heals, never 50%.
- Deep Bold: past Depth 25 a step pays 0.45% instead of 0.7%. PAY.gapMax 120 and the server's XP ceiling go up, with a safety review. Numbers: bold-depth-limit.md, talent-redesign.md. Compare hunts of the SAME length only, and test hunts left alone too (`away`): a Bold death puts the rest on Steady.
- The Depth Limit starts at 25, PROVISIONAL (coordinator 12-23 17:48Z): once abilities and Talents are in, measure 20 and 25 against Steady by the method in /mnt/project-files/combat-plan/depth-start/README.md and recommend one before v0.3.42 ships; if unclear the owner is asked. Only the player moves it, and the control shows the party's record on that ground. Hunts running when release 1 goes live keep 20. A Depth past the ground's bottom is 8 steps.
# Settled, don't reopen
- Frost Slam also deals 30% of the hero's largest blow (+4-5% XP). It stays off the starting bar (owner 11-19: no rune spells there). Stand Fast 15%, 8 mana. Sword and Shield hits x1.25 only in reserve.
- A second Wand is for Steady (+14%), the Staff for Bold (no deaths in 8, a second Wand 4 of 8). Leave both.
- Signatures and their abilities, sizes included: /mnt/project-files/combat-plan/signature-abilities.md.
