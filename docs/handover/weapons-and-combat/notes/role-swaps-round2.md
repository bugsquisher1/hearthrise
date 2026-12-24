---
name: role-swaps-round2
description: 2026-12-23 round two: Sword and Shield, Stand Fast and Staff fixes sized on the ability branch; verdicts, traps
---
# Round two of role swaps (thread "Get an outside view on combat", cmsg_01LfQ7jB6TUeyQ6ExmaqooX636rNYQz5V4Ccyd5sXpVdjq)
- Coordinator's ask 12-23 10:36Z with the owner's words: a place for each party, NOT parity ("Perfect balance is boring as hell"). Tests only; nothing built.
- Report section "Round two" in https://claude.ai/artifact/E9qzS3gsxK9nFSJsNK1zJk. Sent to the design, plan and Talents threads 12:53Z and 13:17Z.
- Measured on ability branch (claude/project-thread-b3aj5x) commit 38c2cd772f: party-order fix, Frost Slam hitPm 300, Stand Fast 15% and 8 mana. 668 hunts there (3 seeds Steady, 2 Bold), 927 on 7dde8886b9 before; the two agree within 1 to 2 points for hits and Staff changes.
# Where a prepared party stands on the branch (Steady, vs Sword and Shield, Hammer, Bow, Staff)
- Second Hammer in front +4%, Bow in front +6% (13% at worst), second Bow for the Staff +3%, NEITHER -11%. Wand party: second Wand for the Staff +14%, neither -17%.
- So Frost Slam at 30% already meets the plan's 10% aim, and a prepared party wants ONE of the two supports. Round one (single swaps on live) missed that.
# Bold 8 h on the branch (2 seeds, Glade, Warrens, Muster, Pyre)
- Prepared with both: 0 of 8 hunts with a death; 30 steps deeper 0 of 8 and +11% XP. Bow in front 3 of 8.
- Prepared, second Wand for the Staff: 4 of 8, XP -8%; 30 deeper 8 of 8, -16%. Second Bow for the Staff: 3 of 8, -10%; deeper 5 of 8, -17%. The Sword and Shield is the hero lost every time.
- So the second Wand's lead is a STEADY lead only: second Wand = Steady pick, Staff = Bold pick.
- New party: 2 of 8; no Staff 6 of 8 (-23%); Bow in front 8 of 8 (-26%).
# Verdicts
- Sword and Shield hits x1.5: REJECT (+7% new, +10% prepared; becomes the best front). x1.25: DEFER (+3 / +5%; makes fronts level). Withdraws round one's "test x1.5".
- Stand Fast: its 15% cut changes NOTHING for a party with a Staff (Steady or Bold, new or prepared). Worth 3 to 6% to a party without one. New party without a Staff: -7% as built, -11% heal only, -12% low-Health version, -9% strong and rare; live -10%. Advised dropping the cut; design and plan threads KEEP it as built (owner asked for no pair a party must bring). Fine either way.
- Staff "each heal Emboldens the party, 7.2% for 6 s": +4% prepared, +5% new; second Wand's lead 14 to 10%. After the Bold result it is an EXTRA, not a repair. Plan thread: a pick on the healing Road, not in the first fifteen. Talents thread: the new tree's own 15% party damage limit would count it; note in /mnt/project-files/talent-redesign/results/staff-embolden-idea.md.
- Owner questions now (top of the report): should a prepared party with NEITHER support keep up (11 to 17% behind on Steady); is two Hammers in front fine at 4 to 6% ahead.
# Traps
- Mark and Sickness share ONE sum held at conditionalStepsMax (7.2%) in src/core/hunt/amount.js: raising Green Sickness's number does nothing. Emboldened is held to the same 7.2%.
- whenBelowPct is only the slot's STARTING condition; the player can edit it, so no design may rest on a Health line.
- Stand Fast's heavy-blow path never fires in open-ground hunts; its boss brace is unmeasured.
- Measure a swap on Steady AND on eight hours of Bold before calling a weapon's place lost.
- pool3.mjs seeds: "11" means 11 seeds; use "11," for seed 11 alone.
- Scratch trees: /home/user/fx3 = 38c2cd772f + LAB dials (fx3-lab.patch in /mnt/project-files/outside-view/roles/, lab only, never merge); dials via env LAB JSON: tank, sfCut, sfHeal, sfBelow, sfCd, kindle, kindleParty, sickSteps, sickMs, deep, fslam.
- Hunts on the branch: 15 to 25 s for 2 h, about 50 s for 8 h; 15 hunts a minute on 4 cores.
