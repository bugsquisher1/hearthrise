MONSTER HEALTH FROM LEVEL 50 (src/data/danger.js LATE_HEALTH). Tyler's yes 2026-12-26: "up to 25% at Level 100". For the release after v0.3.54, beside simpler gear.
By a ground's reference Level: +1% Icehouse, +4.3% Slake, +5.8% Muster Barrows, +9% Hobb's Fell, +15% Pyre Field, +24% Krell's Hold, +25% from Level 100. Hask's Ford and earlier: 0.
WHO: the four live parties at Levels 46 to 60 on December 26 (two with no healer), as they stand and raised to each Level in that Level's gear. Bold, no XP event.

JOINED (2026-12-26, v0.3.54 so far 6f624d2079 with simpler gear a481ec379e: knockdown, off-tank grouping, plain gear), Depth 25, hours a Level without > with it:
  50 2.17>2.20, 55 2.05>2.16, 60 2.33>2.46, 70 2.77>2.91, 75 2.67>2.82, 76 2.83>3.20, 80 2.65>2.97, 90 3.71>4.17, 100 3.68>4.41 (+1, 5, 5, 5, 6, 13, 12, 12, 20%).
  Gold after supplies -5% at 50, -7% at 60, -14% at 80, -19% at 100. No deaths, all at Depth 25. As they stand: 0 to 3% less Level XP.
  NO HEALER (scythe, sword and shield, two wands, Levels 58 to 60, The Slake, six 4 h hunts): Depth 25 906k > 876k Level XP an hour a hero (-3.4%), Depth 30 1,061k > 1,023k (-3.6%).
  No deaths, supplies +1 to 2%. A party with a healer loses the same on the same ground (Muster Barrows, Level 60: about 5% each), so going without one costs no more than before.
BEFORE THE JOIN (v0.3.53, 14285035c0), Depth 25 (Depth 30): 50 2.31>2.34 (2.01>2.04), 60 2.56>2.66 (2.23>2.33), 70 3.00>3.16 (2.64>2.75), 80 2.73>3.09 (2.35>2.66), 90 3.85>4.35
  (3.34>3.77), 100 3.92>4.72 (3.42>4.13). No death in 720 hunts a side. Depth 35 not played. Gear a tier behind and plain iron with no Traits: the same loss, nobody pushed off Depth 25.
THE STEP FROM MUSTER BARROWS TO PYRE FIELD: at Level 75 Muster now pays 4 to 17% more Level XP. At 76, past Muster's last Level, Pyre Field pays every party 5 to 15% more Level XP
  than Muster and more gold, so the move still pays and nothing was changed for it.
THE GROUND PAY TOOL: a kill pays what it paid. A reading carries the Health it was played at (healthPm) and the rule asks that much less of the hour, so nothing is paid back
  (tests/ground-rates.mjs GR-11), and no ground drops faster past its last Level for it (tools/lib/ground-rates.mjs tougherPm).
TO RUN AGAIN: raise-parties.mjs reads /tmp/lp/live4.json (copy.mjs rows, kept off the repository) and a checkout at /tmp/base; then run.mjs --hold --parties ...; hours-per-level.py A B.
LEVELS 14 TO 50 (2026-12-27, on 23e30bec3598 with the weaker Goblin Digger): real parties set to each Level, Bold, Depth 25, one hour a party and ground, no XP event.
  Hours a Level on the quickest ground: 14 0.9, 16 1.1, 18 1.2, 20 1.4, 22 1.4, 25 1.7, 28 1.7, 31 1.9, 34 2.3, 37 1.9, 40 1.8, 42 1.8, 44 1.8, 46 1.9, 48 2.0, 50 2.1.
  The table's own hours (core-model.js levelHoursOf, set for a Steady four): 14 1.7, 20 2.6, 31 4.0, 40 5.0, 50 6.0. Run readings are an hour for the whole party of four.
