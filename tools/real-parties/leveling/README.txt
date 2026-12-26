MONSTER HEALTH FROM LEVEL 50 (src/data/danger.js LATE_HEALTH), measured 2026-12-26 on v0.3.53 (14285035c0). Waits for Tyler's yes; not in a release.
By a ground's reference Level: +1% Icehouse, +4.3% Slake, +5.8% Muster Barrows, +9% Hobb's Fell, +15% Pyre Field, +24% Krell's Hold, +25% from Level 100. Hask's Ford and earlier: 0.
WHO: the four live parties at Levels 46 to 60 on December 26 (two with no healer), as they stand and raised to each Level in that Level's gear. Bold, no XP event.
Hours a Level, Depth 25, before > after (Depth 30): 50 2.31>2.34 (2.01>2.04), 60 2.56>2.66 (2.23>2.33), 70 3.00>3.16 (2.64>2.75), 80 2.73>3.09 (2.35>2.66), 90 3.85>4.35 (3.34>3.77), 100 3.92>4.72 (3.42>4.13).
Level XP an hour of level-pace.json's: 50 1.87>1.84, 60 1.83>1.76, 70 2.00>1.89, 80 2.26>2.00, 90 2.51>2.22, 100 2.45>2.04. It trims the gap, it does not close it.
Gold after supplies: -3% at 50, -6% at 60, -15% at 80 and 100, about the same a Level. No death in 720 hunts a side (2 h mostly, 32 of 8 h at Depth 30). Depth 35 not played.
Gear a tier behind, plain iron with no Traits at 50 to 60, and v0.3.53 with knockdown and simpler gear: the same loss, no deaths, nobody pushed off Depth 25.
OPEN: at Level 75 Pyre Field tied with Muster Barrows and reads 7 to 11% less Level XP after, so the step up needs its pay looked at (tests/ground-advice.mjs).
THE GROUND PAY TOOL: settled. A reading carries the Health it was played at (healthPm) and the rule asks that much less of the hour, so nothing is paid back (tests/ground-rates.mjs GR-11).
OWED BEFORE IT JOINS: the Hunts list's pay (ground-pay.mjs, late grounds), level-pace.json, the touched tests, a full run, a What's New line in three languages. The engine moves; no server file is known to.
TO RUN AGAIN: raise-parties.mjs reads /tmp/lp/live4.json (copy.mjs rows, kept off the repository) and a checkout at /tmp/base; then run.mjs --hold --parties ...; hours-per-level.py A B.
