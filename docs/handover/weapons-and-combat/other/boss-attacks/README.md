# Boss attacks: where the build stands (2026-12-23, 11:20Z)

Branch `claude/project-thread-vf72nq` (pushed; see its last commit). It holds the abilities branch at `cc52082ba6`, which stands on set/v0.3.40 `1ebce67e49`. Staged 1810 (conditions), 1811 (boss wins), 1812 (attack report; apply before the engine that sends its keys). They were 1780 to 1782; they must run after the abilities' 1802, which rewrites the whole condition list. Nothing released, applied or deployed. Rules and reasons: `docs/planning/PRIORITY_BOARD.md`, the boss section.

## Done
- Rat King's three attacks, one trick on each Sewer monster, boss wins, Hunt Report counts, on the finished new abilities. All eight watched on screen.
- Roost softened (3 s, 1.5 blows, every 20 s) and filmed on Careful.
- Careful: attacks with a Counter deal a quarter of their damage (`RISKS.careful.attackPm` 250; it was half until 10:30Z).
- A Counter is always ready for the attack it stops, on a slot whose condition found it. It pays its mana and starts its cooldown again.
- The three conditions about an enemy (hiding, hardened shell, healing itself) aim a slot and never hold it back.
- The attacks play under `?ui=iron` (scratch join with `claude/project-thread-j3wkvf`): fight, Combat log, fading boss. Its own Hunt Report Details needs `new-ui/report-details-attacks.patch` (picture beside it).

## A bug in the game today, found while playing (not caused by the attacks)
The tank leaves a running hunt and comes back in at the entrance. The others stand on the old trail, the pull waits for them, they wait for the tank, and ten minutes later the hunt ends "No hits landed". 7 of 32 tries with quick leave and return. Fixed in `src/core/hunt/movement.js` followTrail with its test: 0 of 50 after. `leader-comes-back-stall.patch` holds only that, for any set. The five pinned hunts of engine-parity did not move.
`scripts/stuck2.mjs TREE OUTDIR prep careful 9` replays it (Node 24, `CYC=n`).

## Sewer at Level 8 (XP an hour against the same party with no attacks, 1.5 h hunts, 6 to 14 seeds, no deaths)
| Party | Risk | Starting bars | Each Counter on its attack |
|---|---|---|---|
| Mage and bow | Steady | -6% | -1% |
| Bow and hammer | Steady | -5% | -1% |
| Axes and Mage (no bow) | Steady | -6% | -7% (nothing to stop Roost, Drain Ambush and Thick Skin) |
| Mage and bow | Careful | -8% | -1% |
| Bow and hammer | Careful | -11% | -10% (noisy, 6 seeds) |
| Axes and Mage | Careful | -2% | level (noisy) |
Files in `results-2026-12-23/`: `j1`, `j2`, `j4` (starting bars), `j5`, `j6` (Counters set), `j3` (tricks half as often on Careful changed nothing), `j1o` (without Roost, half the loss is gone), `b5` (Coppercap and Hask), `r13`, `r14` (the older abilities). `stops.mjs FILE` counts stops an hour; `showr.mjs FILE` prints XP.

## A party with no bow (12-23 11:50Z, Steady, Level 8, Counters set, 6 seeds, XP an hour against no attacks). DECIDED: keep it as built. Quick change if playtesters complain: hide for 2 s and 5 s (Roost and Drain Ambush windupMs in src/data/foe-attacks.js)
Only Hunter's Mark stops Roost and Drain Ambush. The two cost a no-bow party 7 of its 8 points, nearly all of it the seconds a monster can't be hit (`k1`: hiding without the bite -7.4%, the bite without hiding -3.0%).
| Option | Axes and Mage | Hammer and Mage | Bow and Mage |
|---|---|---|---|
| As built (Roost hides 3 s, Drain Ambush 8 s) | -7.9% | -5.2% | -0.9% |
| Hide for less time: 2 s and 5 s | -4.5% | -2.1% | -0.7% |
| Held by Challenge: comes out in half the time, bites the tank | -6.7% | -3.1% | -0.5% |
| That, and the last monster standing can't Roost | -5.8% | -2.1% | -0.5% |
| Last monster standing can't Roost | -7.5% | -5.3% | -0.9% |
| Area spells hit a hiding monster for half | -6.2% | -4.9% | -0.9% |
| The bite goes to the tank | -6.2% | | |
| Best gear for the Level | -5.1% | | |
Careful doesn't help: the damage is already a quarter there, the time is the same (-5%, very noisy). Differences under 2 points are chance. `k2`, `k3`; switches in `no-bow-lab-switches.patch` (LAB env, cell field `labsw`).

## Coppercap (Level 40) and Hask (Level 63), lab rows, `b5`, 4 seeds
Steady -5% and -8% on starting bars, -1% and level with Counters set. Bold -1% and -3% on starting bars, level and -7% (one death) with Counters set. Both need two new aimed conditions before they are built: a monster charging the party (Siege Bolt) and an aimed blow (Parry).

## Red tests
- Red the same way on cc52082ba6 without this work: `read-receipts` (Kiln Watch's English tip has no reader). `roles` and `trait-rules` are green again.
- Mine at hand-over: edge-bundle needs `--raise "<why>"` on the final base; dead-exports `learnedAttacks` until the Bestiary page reads it. run-smoke's live-server check needs a network this machine lacks.

## Next, in order
1. Base on the newest set/v0.3.40 at hand-over and regenerate the baselines there. Do not write 1634 (`gen-danger.mjs` writes it on any run without `--check`).
2. Join the new UI (with the Hunt Report patch) and the Bestiary page that explains Counters after a win (Book thread).
3. A copy the owner can play; then one short message to them.
4. After they play: Rook, Coppercap, Hask, Smolder. Final numbers after the Talent rework.
