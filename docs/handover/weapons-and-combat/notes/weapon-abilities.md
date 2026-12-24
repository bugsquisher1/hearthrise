---
name: weapon-abilities
description: Each weapon type's own abilities, Counters, late abilities and new weapon types: rulings, branch, results
---
# Weapon abilities (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX6Wvj9eR3SUwti4j4De4Nr3k)
PAUSED by the owner 2026-12-23 20:38Z (only the new UI release goes on). Start nothing until they say go.
# Owner's rulings (all 2026-12-23 UTC)
- 03:52 to 04:14: say WEAPON TYPES, never classes. No weapon types share skills. More abilities per weapon, one of a type equipped. Two support weapons. Another reason to train Ranged.
- 04:48: APPROVED the first batch (fifteen abilities). Sword for few monsters and one target, Axes for dense groups by bleeding and self-sustain, no blanket damage. Icons by hand while quality holds.
- 04:50: Javelin and Shield: medium range and damage, high survival, off-tank, no new ammunition.
- 05:11 to 05:13: new UI first, then skills and Talents, then bosses. The boss-stopping move is called its COUNTER.
- 05:37: first Roads for the three new weapons, nothing redundant, no pair a party must bring.
- 13:48: APPROVED BATCH TWO ("Yes, but keep testing the War Banner"): late abilities, then Javelin and Shield (the crossbow becomes two-handed), Grimoire, War Banner last.
- Depth past 20 only on Bold. A great party about 25% over an average one, as a guide. No PixelLab before January 14.
# Counters (one a weapon type, never in a pick-one pair)
Stand Fast (Sword and Shield), Parry (Sword), Crack Plate (Hammer), Rend (Axes), Hunter's Mark (Bow), Siege Bolt (Crossbow), Wand = the opposite element, Clear Spring (Staff). Proposed: Roll Call, Unwrite, Pinning Throw. Boss attacks ignore silence.
# State, all held closed
- THE JOIN (UNFINISHED): claude/project-thread-b3aj5x 5bbe48c12a = release 1 (djrvqr 633fb6b469) under the fifteen abilities, 1931-1939, S-272. run-smoke green (its one red is no network). Left: six ground bands, danger-db DZ-10, about 105 tests, then hand it to Player decisions, combat plan, Talents.
- Steps, later copies and their tests: /mnt/project-files/spell-audit/new-abilities/lab/joined/README.md (abilities.bundle: two-handed crossbow 1940-1941, all 29 late abilities 1950-1952, Javelin and Shield first half).
- Patch-note lines: ../patch-note-lines-v0.3.42.md. Deploy hr-accrue within minutes of the first abilities file (hunts stand still until then).
- A saved Staff bar's Mend is now Clear Spring; the Wand's stays crossed out.
- Convoy Bell + Lead Rein at 20%/5% give a party +7.0% XP; Bargeman's Pole +4.9, Ferry Pennies +2.5, Night Carter's Boots +2.0, Cellar Key +0.9.
# Pairs (`pair` on the late row names its early one)
The bar plays the first of a pair. A name (Talent, Signature, Last Ability) holds for both. They share one cooldown. Another weapon's hand reads the late one as its early one (moveOf).
# Changing abilities
- What names an ability: /mnt/project-files/spell-audit/new-abilities/what-names-an-ability.md. Then gen-talents, gen-hunt-sessions, gen-catalogues, levers and graph --write, edge-bundle --raise. A new one also needs iron-slots rows and entry.ability_* lines.
- After any refKillsHead change (120 is the floor): gen-drop-hours --write, then gen-trait-pieces.
- Ground bands: pin by hand, never --write (it rewrites the row's pay).
# Measuring
- ALWAYS with a Mage and without, on Steady AND 8 h Bold. Every ground fights 8 monsters a pull.
- An ability ADDED to a bar is worth +7 to +15% XP. Party damage cuts barely move Steady pace.
- War Banner: 0% against the Bow, +4% against the Hammer. Grimoire: +4% and +8%.
- Javelin and Shield in front has its own role (skirmisher): +7 to +15% beside a Hammer, -4 to -20% beside a Mage, too wide still. The old "12% behind" was a lab fault.
- Mana cost matters to the server: each drink is a ledger row (tests/per-player-cost.mjs).
