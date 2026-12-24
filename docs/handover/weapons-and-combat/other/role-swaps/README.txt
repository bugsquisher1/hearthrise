ROLE SWAPS: do the Sword and Shield and the Staff earn their place in a four? (2026-12-23, "Get an outside view on combat")
Report: https://claude.ai/artifact/E9qzS3gsxK9nFSJsNK1zJk
Design and testing only. Nothing here is in the game, and the scratch patch must never be merged.

TREES (git worktrees, detached; the only change in the first two is src/data/hunt-tuning.js worldMaxBytes 32768 -> 1048576, so the fixture never skips a window)
  live38  origin/main 76910870b  (live v0.3.38)
  grp     claude/project-thread-b3aj5x at d4f96c121  (the ability-groups branch; Stand Fast takes 25% off)
  grp2    the same branch at 7dde8886b (joined with set/v0.3.40 0725f82351; Stand Fast takes 15% off). Same one-line lab change.
  fx      live38 + fx-lab.patch (LAB env dials, lab only): deep = steps past a ground's top that climb and pay, deepAll = on every stance (else Bold only),
          foe = Bold's blow permille (today 1150), tank = permille on the Sword and Shield's own blow (it also scales its shields). With LAB unset it reproduced live in 16 hunts of 16 (FX0).

HARNESS (the same lib.mjs / one.mjs as the folder above; run from a folder that holds them)
  pool2.mjs <out> <cells.json> "<seeds>" <parallel> <timeout s>   resumes by key and seed. "11,12" = those two seeds.
  pool3.mjs  the same, and passes each cell's LAB string to the hunt as the LAB env (for the fx tree).
  cellsR.mjs cellsR8.mjs cellsR9.mjs cellsR10.mjs cellsR7c.mjs cellsF.mjs   write the cell lists (ROLE*.json, FX*.json).
  tab.mjs <files,comma> <base party> <hours> <parties,comma> [stances] [key suffix]   XP % | gold after supplies % | hunts with a death, paired by seed.
  roles.mjs <files> [--base=base] [--h=2]    the same with seed-by-seed values, fallbacks, last Depth, supplies and who died.
  mech.mjs <file> <stance> <hours> <partyA> <partyB>    kills, XP a kill, Depth, damage dealt and taken by seat.
  mk52.mjs [seeds]   the branch-against-live tables.     mk53.mjs   the fix tables (stronger Sword and Shield, Depth open on Steady).
  mkbold.mjs / mkfx6.mjs   Depth open on Bold only: new party (FX1, FX5) / prepared party (FX6) against live.    lvb.mjs <stance>   live and branch side by side.
  r9n.mjs   the design thread's own setup, like for like.    fxcmp.mjs   a scratch-copy file against its live files.    count.mjs   hunts by group.

UNITS (a trap): the fixture's xp, income, store and kills are ALREADY per hero per hour (kills: per hour for the party). deaths, fallbacks, tl and ex are totals for the hunt.
DEATHS: the 'deaths' field (the fixture's own count from summary.deathLog) and 'ended' (who died). The old 'falls' field is always 0.

PARTIES (seat order as written; the first seat leads)
  base  wand, sword and shield, staff, bow        T>x  the sword and shield replaced by x      H>x  the staff replaced by x      neither  wand, wand, bow, bow
  Bbase sword and shield, hammer, bow, staff (4 of the 9 full live accounts; the design thread's R0)   BT>bow = its T0   BT>hammer  two hammers in front   BH>bow  no staff
  Tbase sword and shield, wand, bow, staff        TT>mage / TH>mage  the same with a second wand for the sword and shield / the staff
GROUNDS AND LEVELS  wickstead 14, mosslight_glade 23, coppercap_warrens 41, muster_barrows 60, pyre_field 80, the_tanyards 100
SETUP  standard ("mid") gear of the Level, Level held, suggested Talents, untouched starting bars, plain runes ("new party"), unless the list says full bars and best runes ("prepared party").
  FULL BARS: bar 'full' on live, bar 'fullG' on the branch. The branch removed Mend and added abilities, so 'full' throws there (famOf ... 'rune'). fullG is the design thread's own "fresh" bars.
  THE DESIGN THREAD'S SETUP is full bars, best runes and tal:'none'. Its N1 file holds ONE-hour hunts and its N2 file TWO-hour hunts: compare hunts of the same length only.

RESULT FILES (out/)
  ROLE1   live, 2 h, base and nine swaps, Steady and Bold (five parties on Careful), seeds 11-14 (600 hunts)
  ROLE3   live, 2 h, Bbase and Tbase sets, Steady and Bold, seeds 11-13 (252)
  ROLE8   live, 2 h, TH>mage (Steady, Bold) and Challenge off the written-out default bar (def, noChallenge), seeds 11-13 (72)
  ROLE10  live, 2 h Steady, the sword and shield on the Offensive setting, seeds 11,12 (24)
  ROLE2b  live, 8 h Bold, wickstead / glade / muster / pyre, base and four swaps, seeds 11-14 (80)
  ROLE2c  live, 8 h Bold, warrens and tanyards, base set and Bbase / BT>bow, seeds 11-14 (48)
  ROLE7b  live, 8 h Bold, Bbase and BT>bow on the other four grounds, seeds 11-14 (32)      ROLE7c  BT>hammer, six grounds (24)
  ROLE2t / ROLE2u  live, 8 h Steady, base / T>hammer / H>mage and Bbase / BT>hammer / BH>bow, seeds 11,12
  ROLE3c  live, 2 h Careful, Bbase and its three swaps, seeds 11,12 (48)
  ROLE5   branch d4f96c121, 2 h, the key swaps, Careful / Steady / Bold, seeds 11-13 (324)      ROLE5b  the same for BT>hammer and BH>bow, seeds 11,12 (48)
  ROLE5n  branch 7dde8886b (Stand Fast 15%), 2 h Steady: Bbase, BH>bow, base, H>mage on six grounds, BT>bow and BT>hammer at Wickstead (52)
  ROLE5x  branch 7dde8886b, 2 h Steady, Bbase and BH>bow with Stand Fast off the Sword and Shield's bar (parties Bbase-SF, BH>bow-SF), four grounds (16)
  ROLE6b  branch 7dde8886b, 8 h Bold, starting bars, four grounds (24)
  PREPARED PARTIES (full bars, best runes):
  ROLE4   live, Wand party and its swaps, 2 h Steady (96)        ROLE8f  live, Tbase and TH>mage, 2 h Steady and Bold (48)
  ROLE9L  live, Bbase / BT>bow / BT>hammer / BH>bow, 2 h Steady and Bold (96)      ROLE9G  the same three swaps on the branch, with Talents (72)
  ROLE9N  branch, the design thread's setup (no Talents), 1 h and 2 h Steady (60)
  ROLE9L8 live, 8 h Bold, Bbase / BT>bow / BT>hammer (36)        ROLE9L8s  the same on Steady (36)
  SCRATCH COPY (fx):
  FX0 control; FX4a / FX4b the sword and shield's blow x1.5 / x2 (Steady 2 h); FX3 Depth open 200 steps on every stance (Steady 8 h, key ends |FX3);
  FX1 Depth open 200 steps on Bold only (8 h, four grounds); FX5 the same with 30 steps, six grounds, starting bars (48); FX6 30 steps, prepared parties (36).

EXAMPLES
  node tab.mjs out/ROLE1.jsonl base 2 "T>mage,T>bow,T>hammer,T>sword,T>axes,H>mage,H>bow,H>hammer,neither" steady,bold
  node tab.mjs out/ROLE3.jsonl Bbase 2 "BT>bow,BT>hammer,BT>axes,BH>bow" steady,bold
  node tab.mjs out/ROLE7b.jsonl,out/ROLE2c.jsonl,out/ROLE7c.jsonl Bbase 8 "BT>bow,BT>hammer" bold
  node mech.mjs out/ROLE3.jsonl steady 2 Bbase "BT>hammer"
  node tab.mjs out/ROLE5n.jsonl Bbase 2 "BH>bow,BT>bow,BT>hammer" steady        node tab.mjs out/ROLE5n.jsonl base 2 "H>mage" steady
  node tab.mjs out/ROLE9L.jsonl Bbase 2 "BT>bow,BT>hammer,BH>bow" steady,bold     node mk52.mjs 11,12,13      COST=0.11 node mkbold.mjs      node mkfx6.mjs

ROUND TWO (2026-12-23, later): THE FIXES SIZED ON THE ABILITY BRANCH
  fx2     claude/project-thread-b3aj5x at 7dde8886b + fx2-lab.patch (LAB env dials, lab only, never merge). With LAB unset it reproduced grp2 exactly in 5 hunts of 5.
  DIALS (LAB is a JSON string in the environment; pool3.mjs passes each cell's LAB):
    tank        permille on the Sword and Shield's own blow (1250, 1500)
    fslam       Frost Slam also lands a blow of this permille of the hero's blow (300): a ROUGH COPY of the design thread's change, not its build
    sfBelow / sfCut / sfHeal / sfCd / sfMs   Stand Fast's starting Health line, damage cut (negative permille), heal (permille of Health), cooldown, time
                NOTE the Health line is only the slot's starting condition: a player can change it on the bar.
    sick / sickMs   Green Sickness's size and time. The size does NOTHING on its own: a mark and Sickness are one sum held at 20 steps (7.2%).
    sickSteps   gives Sickness its own cap of that many steps beside the mark (20 = 7.2%, 40 = 15%)
    kindle, kindleParty   a Staff heal lays the Emboldened row at kindle x 10 permille strength on the healed hero, or on the whole party (75 = the 7.2% cap)
    deep, deepAll, foe   as in fx-lab.patch
  cellsS.mjs writes SIZE_A / SIZE_ABC / SIZE_BOLD; the small lists SIZE_D..J were written inline (they are in lists/).
  Keys: ground|stance|hours|party|setup|variant, setup n = new party, p = prepared party.
  out/SIZE.jsonl   Steady 2 h.  out/SIZEB.jsonl  Bold 8 h, new party, Stand Fast versions.  out/SIZEG.jsonl  Bold 8 h with 30 open steps, prepared party.
  out/VAL.jsonl    the dials-off check and one hunt of each dial.
  mksize.mjs [seeds]  every table with standard errors (SE=1).   mkdoc2.mjs  the tables as the document shows them.
  TRAP: pool seeds "11" means ELEVEN seeds; write "11," for seed 11 alone.

ROUND TWO, REPLAYED ON THE NEWEST COMMIT (12-23 12:05Z onward)
- The design thread moved to 38c2cd772f (party-order fix, Frost Slam hitPm 300 built, Stand Fast mana 8). Trees: /home/user/grp3 = that commit with only the lab save limit;
  /home/user/fx3 = that commit + the LAB dials (roles_readme/fx3-lab.patch = git diff HEAD in fx3; fx2-lab.patch applied with two hand-resolved hunks in src/data/abilities.js).
  LAB unset: fx3 == grp3 exactly in 4 hunts of 4 (out/NEWVAL.jsonl).
- Lists: cells3.mjs writes NEW_1.json (prepared, Steady 2 h, 78 cells), NEW_2.json (new party, 66), NEW_3.json (Bold 8 h, 40), NEW_4.json and NEW_5.json (Stand Fast "strong and rare": sfCd 30000, sfCut -400, sfHeal 150).
- Results: out/NEW.jsonl (Steady), out/NEWB.jsonl (Bold). Readers: node mkdoc3.mjs (all tables, standard errors), node mkmd3.mjs (the tables as they stand in the document).
- Extra dial on fx3: fslam = Frost Slam's hitPm (default 300, the built value).
- Pools on the older commit (SIZE*.jsonl) were stopped at 12:05Z when the design thread moved on; their rows are kept and agree with the newest commit within 1 to 2 points for the hits and the Staff changes.
- Final counts on 38c2cd772f: out/NEW.jsonl 516 (Steady 2 h, seeds 11,12,13; NEW_6 cells seeds 11,12), out/NEWB.jsonl 144 (Bold 8 h, seeds 11,12), out/NEWVAL.jsonl 8. No error rows, no deaths on Steady.
- NEW_6.json = Stand Fast versions in a prepared party; NEW_7.json = prepared parties on Bold with the Staff swapped out (asked by the plan thread): second Wand for the Staff 4 of 8 hunts with a death, 8 of 8 thirty steps deeper.
- Document tables: node mkmd3.mjs (D1..D10doc), Bold tables by the inline reader in the thread; all means are means of per-seed ratios.
