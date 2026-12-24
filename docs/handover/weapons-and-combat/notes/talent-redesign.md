---
name: talent-redesign
description: the new Talents: approved, BUILT on a branch (12-23), rulings, structure, traps
---
# Talent redesign (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX6RxS1Vdwts9EqFmusj9RurS)
- OWNER 12-23 04:09Z: no weapons share skills; "a real choice per character / build" plus a baseline tree for every hero. 05:13Z order: UI first, then this, then bosses.
- OWNER 05:37Z: APPROVED the look and structure of the three Roads. Keep: artwork, channels, the Hearth, Build Planner, Saved Builds, picking a Vow by hand.
- OWNER 13:47Z APPROVED "Approve all of them": every revision below. Live only after the new UI, in one release with the fifteen new abilities.
- OWNER 05:40Z: "Hammer" in Talents only. Clubs keep their item names.
- Prototype: https://claude.ai/artifact/JksrVKy51Cg4ZjcoBzR7CT. Doc: https://claude.ai/artifact/XgXog6LfNEb87cE2Tcmb5w. Scripts, results: /mnt/project-files/talent-redesign/.
# Built (branch claude/project-thread-yk2wwe, on claude/project-thread-b3aj5x)
- Table src/data/roads.js, rules src/core/roads.js, server 1809 and 1810 (staged, S-275; renumber to 1945 and 1946 when it lands, claimed on release-v0340.md's numbers line), window src/shell/windows/talents/ (PC iron look, phones the map look), tests talent-roads, talents-iron, hunt-core/roads. The old tree, its generator and its tests are deleted. A hunt with no Talents plays the same as before, proven.
- A Reset, a switch at a choice and a Saved Build wait for town (replaces 1491, reset in a hunt). New points and Auto-Allocate still work in a hunt. Old Share Plan codes (HR1-) stop working, new ones are HR2-.
- STOPPED 12-23 20:40Z on the owner's word, unfinished at fa95de1d99. State and next steps: talent-build-handover.md.
# Structure
- The Hearth: six stats x 10 ranks, odd Levels to 61, a hero fills three of six.
- Three Roads per weapon type, 12 points, Vow at 30 with a drawback. One Road past point 7; a second from Level 100, its Vow at 200; from 300 one choice a hundred Levels can hold both Talents (five).
- Bonus Ranks: n on one line are worth 5n/(n+4) ranks.
- Limits: own damage reduction 35%, mana 50%, cuts below 80% Health or against 3+ attackers 35% together. From every source: party takes 20% less, monsters deal 20% less, party deals 15% more.
- Resets free to Level 40, the first after it free. First three builds per weapon type free, a used build is always free.
# For the last tuning round
- Counter Talents: a short party damage bonus when a Counter stops a boss attack, no stacking, a minimum time between starts (results/counter-stops.md).
- Hot Iron also raising Frost Slam by 15%: +0.4% party XP.
- DROPPED: Staff heals that Embolden the party. A second Wand wins on Steady, the Staff on Bold.
# Results
- XP at best Depth on Steady (results/K6-K9.jsonl): all damage +19% at 25, +20% at 35. Sturdy tank and healer +11% at 25, +19% at 35, under half the deaths, 28% fewer supplies. LEFT ALONE at 35: Levels 41 and 60 sturdy +21%, all damage +11%; Level 22 neither holds it. Needs 0.45% a step past Depth 25 and a Depth Limit of 35.
- One damage Vow: +1 to 2% party XP. Protection Vows earn no XP but save about 11% of supplies.
# Traps
- Below 50% Health holds on under 2% of hits taken: never use that line. Below 80%: 25 to 58%. Heals below 70%: 62 to 71%.
- Compare hunts of the SAME length. Bold needs 6 to 8 h, a Depth Limit (dial deep:50 = 25, 150 = 35), more than one seed. Harness bar "slam", not "fresh".
- The Burning Tower, Krell's Hall and the Catacombs use the OLDER damage chain (src/core/hunt/damage.js): a Talent built only in steps does nothing there.
- "3 or more attackers" is only true for the tank. Use "4 or more enemies in the fight".
