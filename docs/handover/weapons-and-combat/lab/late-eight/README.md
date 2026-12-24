# The late eight (the Wand's four and the Bow's four)
Work in progress, kept here until release 2 is out. Approved by the owner 2026-12-23 13:48Z. Saved 2026-12-23 17:03Z.

## How to apply
On claude/project-thread-b3aj5x at 019096d816: `git apply --binary ../crossbow/two-handed-crossbow.patch`, then `git apply --binary late-eight.patch`.
Migrations 1828 (hunt-sessions catalogue, with the column `pair`), 1829 (rune spells), 1830 (Last Ability condition; hr_hunt_move_of reads a late ability in another weapon's hand as its early one) are temporary numbers: regenerate and renumber at landing.

## What each one is
| Weapon | Early ability | Late ability | Level | What it does |
|---|---|---|---|---|
| Bow | Precision Shot | Barbed Arrow | 25 | 24% hit, then a bleed that ignores armor |
| Bow | Raking Shot | Arrowfall | 35 | an area instead of a line |
| Bow | Flame Volley | Rime Volley | 50 | the cold answer |
| Bow | Bind Wounds | Slip Away | 60 | enemies attack other heroes, 40% less damage taken for 6 s |
| Wand | Frost Lance | Ember Dart | 25 | fire bolt that leaves a burn |
| Wand | Fireball | Hailfall | 35 | cold, a wider area |
| Wand | Hoarfrost | Ember Bed | 50 | burning ground |
| Wand | Arcane Barrier | Hush | 60 | silences an area for 6 s |

A bar plays one of a pair. The engine takes the first; Configure Action swaps them on one Save.
A name holds for both: a Talent, a Signature or a Last Ability condition that names one works on the other. The one swapped in waits out the other's cooldown.

## Party XP against the early ability (Steady, 1 h; Sword and Shield, Bow, Wand, Staff; up to 3 seeds)
| | Hask's Ford | Warrens | Pyre Field | Muster Barrows | Wyvern Roost | Tanyards | no Mage (Warrens, Muster, Tanyards, Roost) |
|---|---|---|---|---|---|---|---|
| Barbed Arrow | +0.5 | +2.2 | +1.5 | +3.2 | -0.3 | +0.4 | -1.4, +1.5, 0.0, -0.7 |
| Arrowfall | +1.2 | +3.7 | +0.4 | -2.0 | +1.7 | -0.2 | +2.5, 0.0, -1.0, +1.7 |
| Rime Volley | | | +1.2 | -7.8 | +2.0 | -0.5 | |
| Ember Dart | +2.8 | +1.7 | -1.2 | +2.6 | -2.7 | +0.9 | |
| Hailfall | -3.8 | +2.0 | +1.6 | -7.8 | +3.2 | +0.2 | |
| Ember Bed | | | +0.1 | +3.7 | -0.7 | +1.6 | |
Beside a Hammer and no Bow (1 seed; Warrens, Muster, Tanyards, Roost): Hailfall -1.6, -3.7, -1.9, +2.4. Ember Dart 0.0, +5.7, +1.3, -2.4. Ember Bed -6.8, +5.7, +0.3, -1.5.
Hush and Slip Away move nothing on Steady or on Bold with a Sword and Shield in front (nobody dies). On 8 h Bold with a Hammer, Bow, Wand and Staff, three seeds each, against the early ability:
| | Muster Barrows | Tanyards | Wyvern Roost |
|---|---|---|---|
| Hush | +4.1 (+3.4, -1.7, +10.9) | -2.5 (+5.4, -1.3, -12.2) | -2.4 (+5.1, -10.6, -1.4) |
| Slip Away | +13.9 (+18.1, +7.2, +16.9) | -3.0 (-17.6, -0.8, +10.0) | -7.6 (-8.0, -13.2, -1.2) |
One hunt there swings by about 10% either way, so these are signs of a choice, not exact numbers. Raw rows: y7.out.

## Tests
On the tree before the join with 019096d816, green: hunt-core/late-abilities (10 cases, 14 planted faults), talents, talent-effects, effect-readers, abilities, conditions (46 cases, 106 planted faults), damage, monster-roles, status, targeting, pair-picks (9 of 9), iron-hud, hunt-screen-pure, alpha-windows-pure, prep-defaults, item-truth, plain-words, read-receipts, lang-pack, pixel-icons, ci-shape, module-preload, dead-exports, layering, client-module-size, mutant-anchors, migration-names, apply-order-honesty; schema-drift replayed all 1400 files, and its only two differences were the new column and its check (baseline rewritten).
On this tree, green: levers, graph, edge-bundle, gen-hunt-sessions and gen-catalogues --check.
Running again on this tree: 25 tests (list: signature-rules, late-abilities, pair-picks, abilities, conditions, spell-rule, silent-triggers, engine-parity, mutant-anchors, item-details, talent-test, window-rules, effect-readers, damage, status, targeting, monster-roles, iron-hud, hunt-screen-pure, loadouts-iron, hunt-sessions-settle, read-receipts, plain-words, lang-pack, schema-drift).
Owed: run-smoke and the play check on this tree.
