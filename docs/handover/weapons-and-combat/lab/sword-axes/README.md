# The Sword's four and the Axes' three late abilities (batch three), in progress
Owner approved the order at 2026-12-23 13:48Z (after Bow and Wand, the other weapon types two at a time). Held closed.
Applies after the two patches before it: `../crossbow/two-handed-crossbow.patch`, then `../late-eight/late-eight.patch`, then `git apply --binary sword-axes-late.patch`, all from claude/project-thread-b3aj5x at 019096d816.

| Weapon | Early ability | Late ability | Level | What it does |
|---|---|---|---|---|
| Sword | Lunge | Press On | 25 | one hit; its cooldown resets when the monster it struck dies, by any hand |
| Sword | Kindled Edge | Rimed Edge | 35 | the cold answer, one harder hit and a slow |
| Sword | Cross Cut | Half Moon | 50 | every enemy within 2 tiles, up to 8, softer |
| Sword | Reprisal | Measured Guard | 60 | the next 3 hits taken deal half damage |
| Axes | Gash | Butcher's Cut | 25 | one deep wound; each later hit by the same hero adds a stack, up to 6 |
| Axes | Harrow | Windrow | 35 | a line of 4 tiles, up to 5 enemies, each one bleeding |
| Axes | Red Harvest | Red Wager | 50 | costs 10% of max Health; the next Harrow or Windrow deals 50% more |

## Party XP against the early ability (Steady, 1 h; Sword and Shield, this hero, Wand, Staff; 2 seeds)
| | Warrens | Muster Barrows | Pyre Field | Wyvern Roost | with a Bow and no Wand: Muster, Roost (1 seed) |
|---|---|---|---|---|---|
| Press On | -1.7 | -2.7 | +1.2 | +0.9 | 0.0, +0.3 |
| Rimed Edge | -0.3 | -4.9 | +1.5 | +2.8 | -1.8, +3.7 |
| Half Moon | (under its Level) | +1.2 | +1.5 | +2.1 | +0.7, +3.0 |
| Butcher's Cut | -1.2 | +5.0 | -3.4 | -0.6 | +1.5, -1.6 |
| Windrow | +0.7 | +6.0 | -0.3 | -0.4 | +2.6, +0.3 |
| Red Wager | (under its Level) | +3.6 | +0.9 | +0.9 | -0.1, +1.3 |
| Red Wager with Windrow | (under its Level) | +8.5 | -1.9 | -0.3 | +3.6, |
Measured Guard and Red Wager on 8 h Bold without a Sword and Shield: running.

## Done
Engine, rows, icons, English, Portuguese and Polish, tooltips and Configure Action rows, the action bar's cooldown reset, levers and graph.
Green: hunt-core/late-abilities (15 cases, 26 planted faults), pair-picks (11 of 11), hunt-core/spell-rule, lang-pack, levers, graph.

## Owed
Migrations (hunt-sessions catalogue, rune spells) with new numbers, the server-bundle ceiling, read receipts by fresh readers, the related tests, run-smoke and a play check.
