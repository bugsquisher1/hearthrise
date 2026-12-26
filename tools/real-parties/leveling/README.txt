WIP, not wired into anything. How long a Level takes past 45 (an ESTIMATE: three real parties raised to each Level).
1. node raise-parties.mjs writes /tmp/lp/aged.json (its paths point at /tmp/a/jy, a checkout of the balance update: change R).
2. In a checkout: node tools/real-parties/run.mjs --hold --jobs 4 --stance bold --parties /tmp/lp/aged.json --hours 3 --seeds 2 --root <checkout> --limit 25 --out /tmp/lp/x.json
3. python3 hours-per-level.py A B C (reads /tmp/lp/<name>.json and /tmp/lp/levels.json renamed lv.json). compare.py A B compares two readings of the seven real parties.
MONSTER HEALTH from Level 50 (RECOMMENDED, needs Tyler's yes): health-lever-WIP.patch on 63c14de1c0 was played with HL_PM=1250 HL_FROM=48 HL_TO=100, by the ground's refLevel:
nothing at 48, +6% at 60, +15% at 80, +25% at 100. To ship: a constant in src/data/danger.js, not an environment value; decide on Krell's and Hask's halls (not played) and grounds past 100.
Hours a Level, live / Dec 26 release / release with it. Depth 25: 60 1.96/1.88/1.96, 80 2.90/2.68/3.01, 100 3.60/3.02/3.64. Depth 35: 60 1.96/1.41/1.50, 80 2.90/1.99/2.26, 100 3.60/2.27/2.73.
Gold at Depth 25 comes back near live too, supplies stay under live, no deaths, no jump at 50, three lineups slowed alike.
TRAP: tools/ground-rates.mjs --write re-solves a ground whose gold strays over 10%, and would pay part of it back. Decide that first.
XP LEVER, the other way (take ONE): commit 8c00a53dad. Same pace at Depth 25, but leaves the higher late gold alone.
