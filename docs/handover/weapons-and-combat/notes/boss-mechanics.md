---
name: boss-mechanics
description: Boss and monster attacks players figure out: owner's rulings, answer table, tests
---
# Boss attacks to figure out (thread cmsg_01LfQ7jB6TUeyQ6ExmaqooX63MyxY5DLXVGZKwJLBEKT3a)
- OWNER 2026-12-23 04:22 to 04:29Z: bosses get attacks people must figure out, on every stance. Each boss has 3. An attack may be stopped by ONE weapon type only, otherwise the party takes big damage. The Bestiary explains the answer after: one win on Careful, one on Steady, one on Bold, each teaches one. Regular monsters get one small trick each ("ya agreed"), learned by many kills ("2000x or something"), number set by how long a normal party takes. (5 wins to learn, and secrets unlocked by hunting grounds, were replaced by the stance rule.)
- OWNER 2026-12-23 05:05Z APPROVED on the decision card "Yes, start with the Sewer": build the Rat King and the Sewer's five monsters first, for them to play, right after the new weapon abilities. The other four bosses follow after they play it. Building on branch claude/project-thread-vf72nq. Doc: https://claude.ai/artifact/EARSNRR9uK8aDL2EGCJmsn. Picture and lab files: /mnt/project-files/boss-mechanics/.
- OWNER 2026-12-23 05:13Z, order of work: "UI first, Skill/talent rework THEN bosses." Keep building on the branch with stand-in abilities; measure again and set final numbers once the rework is done. Never ask the abilities or Talents threads to go faster for this.
- Settled with the Book thread 05:10Z: Rat King's "Down the Drain" is now "Drain Ambush" (the old name is a Trait), no Scout milestone, trick names Roost, Feed, Thick Skin, Hook Swing, Venom. The Book thread builds the Bestiary section (prototype https://claude.ai/artifact/3DRY1SswiN6z6noy1e4gyv); it needs src/data/foe-attacks.js, learnedAttacks(creature, kills, wins) and the read hr_boss_wins() from here.
- Requests from the combat plan thread (cmsg id in chat): element throw-back must skip burns, ground fire and imbuements; report the share of a hunt spent in a wind-up before and after (Traits read it); say which default action bars hold an answer; breaking a shell needs a hit during it.
- OWNER 2026-12-23 05:13:58Z: the ability that stops a boss attack is called a "Counter" ("Countered by: Siege Bolt"). Use it everywhere in place of "answer" or "stopped by".
# Counters (one a weapon type)
- Crushing blow: Stand Fast (Sword and Shield). Aimed blow: Parry (Sword). Hard shell: Crack Plate (Hammer). Heals itself: Rend (Axes). Hides: Hunter's Mark (Bow). Charge on the whole party: Siege Bolt (Crossbow). Throws an element back: the opposite element (Wand). Poison or curse: Clear Spring (Staff).
- Stand Fast, Crack Plate, Siege Bolt and Clear Spring are in the weapon ability list (weapon-abilities.md) and must be built first.
- Later weapon types (second ability release, for bosses after the first five; agreed 12-23 05:42Z): War Banner ends fear, Grimoire strips a boss's strengthening, Javelin brings down a flying monster only melee can't reach.
- BUILT 12-23 on the abilities thread's real fifteen (its branch claude/project-thread-b3aj5x merged in): Rat King, Sewer tricks, conditions (staged 1810), boss wins (staged 1811), Hunt Report counts (staged 1812). State, results on the real abilities and next steps: boss-build-state.md.
- First five: Rat King, Rook the Poacher, Chief Coppercap, Captain Hask, Smolder. Regular sample: the Sewer's five.
- Agreed with the decisions thread: weakness = what to bring (theirs, visible), trick = what to do (this thread). A trick's answer never needs damage the monster resists. A full weakness mismatch costs 10 to 15% of party XP, so later bosses' tricks aim near 15%.
# Facts
- Stance is frozen when a hunt starts; only a Bold death lowers it. So nobody can switch for the last hit.
- Kill counts are per hero, with no stance: old regular kills can count, old boss wins can't.
- Kill numbers: below Level 40 1,000 / 500 / 200 (common / uncommon / rarest), from 40 2,000 / 1,000 / 400. New first milestone "Scout", before Quarry.
- Bosses barely hurt today: a normal blow is about 2% of a tank's Health; each falls about 5 times an hour.
# Results (about 300 test hunts, 12-23; list brought to the owner about 05:05Z with a decision card)
- XP with no answers: Rat King -5 to -11%, Sewer tricks -7%, Coppercap -15 to -17%, Hask -12 to -15%. With every answer: -2% at most.
- Regular monsters: only one in a group may use its trick at a time, about every 12 s. All eight at once halved XP even with every answer.
- No deaths on Careful or Steady. On Bold at harder hits a missing answer lost a hero in 29 of 46 hunts, and none of 27 with all three answered.
- Server work +3% at most, saved hunt +2 to 3%.
- The Book thread draws the full creature page from this list; its link goes in the doc when ready.
# Traps
- In the lab rows deaths are in "ended", never in "falls" (always 0): the first count wrongly said nobody died.
- An unanswered hit that takes a back-row hero near the Steady line (25% of Health) makes the hunt fall back again and again: Captain Hask cost 43% of XP at an aimed blow of half a hero's Health.
- The lab engine (trick-lab.js) is scratch, never merge it.
