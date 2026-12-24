---
name: role-swaps
description: 2026-12-23 does a Sword and Shield and a Staff earn a place in a four: measured answer, fixes sized, traps
---
# Role swaps (thread "Get an outside view on combat", cmsg_01LfQ7jB6TUeyQ6ExmaqooX636rNYQz5V4Ccyd5sXpVdjq)
- Asked by the coordinator 12-23 06:46Z. Measuring and advice only; nothing built. About 2,400 test hunts.
- Report "Do the Sword and Shield and the Staff earn their place?": https://claude.ai/artifact/E9qzS3gsxK9nFSJsNK1zJk (also holds the outside review of the second ability batch). Scripts, lists, raw runs, README: /mnt/project-files/outside-view/roles/.
- Live v0.3.38 (main 76910870b), six grounds (Wickstead 14, Glade 23, Warrens 41, Muster 60, Pyre 80, Tanyards 100), standard gear, suggested Talents. NEW party = starting bars, plain runes. PREPARED party = full bars, best runes.
# Answer
- Both earn their place for a new party; neither does for a prepared party on Steady. Cause: protection pays only through Depth, every ground stops paying at its top, and the Sword and Shield deals about 38% of a Hammer's damage.
- Live parties (read only): 9 full accounts, all with a Sword and Shield, 7 a Staff, 6 no Wand. Most common (4 of 9): Sword and Shield, Hammer, Bow, Staff.
- Coppercap Warrens is the odd ground: a new party with neither loses only 5% there. Challenge costs 9% there and pays 3 to 11% elsewhere.
# Sword and Shield
- New, Steady: a Bow in its place is level on average (-10 to +15); a second Hammer +5 to +17 at five grounds. Wand party without it: -3 to -25 at four grounds.
- New, Bold 8 h: a hero died in 18 of 48 hunts with it, 82 of 96 without.
- Prepared, Steady: Bow or second Hammer about +9% (+20 at Pyre and Tanyards). Prepared, Bold 8 h: 0 of 12 hunts with a death with it; Bow in front 8 of 12; two Hammers 4 of 12; nobody dies at Pyre or Tanyards either way.
# Staff
- New: without it -8 to -17% at five grounds, supplies about double from Level 41.
- Prepared, Steady: a second Wand in its place +10 to +25% XP and +5 to +16% gold at all six; a second Bow +7 to +12 at the four highest.
# The design thread's "+19%" and its branch (claude/project-thread-b3aj5x)
- The +19% set 2 h hunts (its N2 file) against 1 h hunts (N1). Like for like: 10 to 12% for its prepared setup, level for a new party.
- Stand Fast (new Sword and Shield starting ability) takes the Staff's job. At 25% (d4f96c1218) a four with no Staff was level at four grounds. At 15% (7dde8886b9) the Staff is worth about half of live. With Stand Fast off the bar the branch equals live. It gives a four WITH a Staff nothing. The Sword and Shield itself is where it is on live.
# Fixes sized in a scratch copy (lab only, fx-lab.patch, never merge)
- Sword and Shield hits x1.5: +4 to 9% for every party with one (starting bars only); x2: +11 to 19%.
- Depth and pay past the top on Steady (200 steps): +13 to +26% where a party sits at the top; the second Hammer's lead goes at every ground. Owner's call (they said Depth past 20 only for Bold).
- Bold only, no limit: a climb to a death (7 of 8 hunts). Bold only, 30 steps: prepared Sword and Shield party +11 to 12% at four grounds, deaths at Warrens and Muster (3 of 12); Bow in front died in 10 of 12.
- Recommended: adopt Depth past the top on Bold with a player-set limit. "Test hits x1.5" is WITHDRAWN and the rest was re-sized on the ability branch: read role-swaps-round2.md for the verdicts that stand.
# Traps
- The fixture's xp, income, store and kills are ALREADY per hero per hour.
- Compare hunts of the same length: XP an hour rises 7 to 13% from a 1 h hunt to a 2 h hunt.
- Full bars on the branch need the harness bar 'fullG' (Mend is gone there; 'full' throws).
- Seat order matters at Mosslight Glade AND Pyre Field.
- Swap results depend on the replacement and on how prepared the party is: always measure both setups.
- Seed spread on Steady: about 5 points in a cell, up to 15.
- Use weapon types in anything the owner reads, never class names.
