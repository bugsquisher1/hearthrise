---
name: boss-build-state
description: Where the boss attack build stands (2026-12-23 12:00Z), its rules, numbers, next steps
---
# Boss attack build (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX63MyxY5DLXVGZKwJLBEKT3a)
- Branch claude/project-thread-vf72nq at e82dfec4ac (pushed): the attacks joined with the abilities branch cc52082ba6 (on set/v0.3.40 1ebce67e49). Nothing released, applied or deployed. Rulings and design: boss-mechanics.md. Steps, scripts, results, red tests: /mnt/project-files/boss-mechanics/real-abilities/README.md.
- Staged 1810, 1811, 1812 (were 1780 to 1782), safety row S-246. They must run AFTER the abilities' 1802, which rewrites the whole condition list that 1810 adds four rows to. 1812 goes before the engine that sends its keys.
- The coordinator (11:26Z): don't start the big join with the new UI; the owner's playable copy comes after the new UI is live.
# Rules added 12-23 (this thread's choices, told to the combat plan and Talents threads)
1. A Counter is always ready for the attack it stops, on a slot whose condition found it. It still costs mana and restarts its cooldown.
2. The three conditions about an enemy (hiding, hardened shell, healing itself) AIM the slot and never hold it back. Held back, saving Rend or Crack Plate lost 8 to 13% XP, so figuring it out was punished.
3. On Careful, attacks that have a Counter deal a QUARTER of their damage (half until 10:30Z; the coordinator asked for less).
# Results (XP an hour against the same party with no attacks; no deaths on Careful or Steady)
- Sewer, Level 8, Steady: 5 to 6% less on starting bars; with Counters set 1% less with a bow, 5 to 8% less without. Careful: 2 to 11% less, 7% on average.
- Coppercap (40) and Hask (63), lab rows: Steady 5 and 8% less on starting bars, about level with Counters set. Bold 1 to 3% less.
- NO BOW: only Hunter's Mark stops Roost and Drain Ambush, and the cost is the seconds a monster can't be hit, not the bite. DECIDED 12:00Z (coordinator, from the owner's 04:16Z and 04:25Z words that uneven parties are fine): keep it as built. Quick change if playtesters complain: Roost windupMs 2000 and Drain Ambush windupMs 5000 in src/data/foe-attacks.js, which about halves the loss.
- PAUSED 12:00Z at a good stopping place; bosses come after the Talent rework. Next step is below.
- Release order (combat plan thread, 13:51Z, says the owner approved it at 13:48Z): bosses are release 4, after release 2 (abilities and Talents) and release 3 (second ability set), so later bosses can count on all eleven Counters. How the builds join: /mnt/project-files/combat-plan/build-order.md. When starting again: take release 2 in once it is finished, renumber 1810 to 1812 above everything in it (1810 after the abilities' bar file), and measure the attacks again, because resistances, stats by rarity and Talents change how fast a boss falls.
- Abilities branch at 16:05Z: 7c6c914966 on set/v0.3.40 e7adaaa58b, its files land as 1931 to 1941 (16:39Z; not 1913 to 1923). Ours need numbers ABOVE 1941; claim them on the numbers line in release-v0340.md.
- FIRST ITEM when starting again (promised to the abilities thread, not built): attacks with a Counter ignore silence, so Hush (a late Wand ability, silences near monsters 6 s) and the Talents' silences are no second way to stop one. src/core/hunt/monster-spells.js: replace the `hasEffect(u, 'silence')` continue with a skip of only the spells without a Counter (hasCounter), with a case in tests/hunt-core/foe-attacks.mjs.
# Bug in the game today, fixed here (commit 9f0a86d721, applies to set/v0.3.40 alone; release thread asked to take it)
The tank leaves a running hunt and comes back: the party stood on the old trail and the hunt ended no_fight after 10 minutes. movement.js followTrail. No live hunt ended that way 12-16 to 12-23.
# New UI
- The attacks work under ?ui=iron (fight, Combat log, fading boss), checked on a scratch join with the new UI copy. Its Hunt Report draws its own Details page and drops the attack counts: the missing section is a ready patch, real-abilities/new-ui/report-details-attacks.patch (picture beside it). Apply it when the two join. The new UI is on claude/project-thread-j3wkvf.
# Traps
- schema-drift --write takes over 6 minutes, run-smoke about 14; hunt-core/sewer.mjs over 80 s; run-smoke's live-server check fails without that network, the rest is green.
- Never run tools/gen-danger.mjs without --check here: it writes 1634, which the abilities branch owns.
# Still to do
A copy the owner can play, after the abilities and the new UI join; the Bestiary's attack section (Book thread); final numbers after the Talent rework; then Rook, Coppercap, Hask, Smolder (they need two more aimed conditions: a charge for Siege Bolt, an aimed blow for Parry).
