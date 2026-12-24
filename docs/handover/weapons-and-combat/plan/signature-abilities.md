# Which Signature works with which ability

Read on 2026-12-23 from src/data/signatures.js and abilities.js. Now: set/v0.3.40 (14133cad8). Release 2: claude/project-thread-b3aj5x (7dde8886b9), not live and not approved.

## Signatures that name an ability
29 of 52. "Has a drop" means it is in the drop list, also when its ground is not open yet. "Also needs" is a second ability the rule acts on. Without it the first ability works and nothing follows.

| Signature | Slot | Has a drop | Works with now | Release 2 | Also needs | id |
|---|---|---|---|---|---|---|
| Ash Wolf's Fang | necklace | Yes | Hunter's Mark (Bow, Crossbow) | Hunter's Mark (Bow) |  | lurchers_collar |
| Bannerman's Pavise | shield | Yes | Challenge (Sword and Shield) | Same |  | bannermans_pavise |
| Bargeman's Pole | weapon | Yes | Greater Mend (Staff) | Same |  | bargemans_pole |
| Barrow Knight's Blade | weapon | Yes | Turning Blow (Sword, no shield) | Cross Cut (Sword); Power Strike (Sword and Shield). Never Lunge |  | barrow_knights_blade |
| Burnmaster's Tally | necklace | Yes | Fireball (Wand) | Same |  | burnmasters_tally |
| Charred Saber | weapon | Yes | Flame Strike (Sword and Shield, Sword) | Flame Strike (Sword and Shield); Kindled Edge (Sword) |  | charred_sabre |
| Ferry Pennies | earrings | Yes | Mend (any weapon) | Stand Fast (Sword and Shield); Reprisal (Sword); Dig In (Hammer); Red Harvest (Hatchets); Bind Wounds (Bow); Take Cover (Crossbow) |  | ferry_pennies |
| Flesher's Strop | belt | Yes | Precision Shot (Bow, Crossbow) | Precision Shot (Bow); Siege Bolt (Crossbow) |  | fleshers_strop |
| Grave Guard's Mail | body | Yes | Any ability that casts a shield: Shelter (Sword and Shield), Arcane Barrier (Wand), Protective Ward (Staff) | The same, and Take Cover (Crossbow) |  | grave_guards_mail |
| Greened Bracers | gloves | Yes | Green Sickness (Staff) | Same | Greater Mend | greened_bracers |
| Hall Fire Wand | weapon | Yes | Fireball (Wand) | Same |  | hall_fire_wand |
| Kobold Idol | necklace | Yes | Flame Strike (Sword and Shield, Sword) | Flame Strike (Sword and Shield); Kindled Edge (Sword) |  | kobold_idol |
| Lamplighter's Robe | body | Yes | Arcane Barrier (Wand) | Same | Fireball or Frost Lance | lamplighters_robe |
| Lock-Keeper's Chain | necklace | Yes | Spring Tide (Staff) | Same |  | lock_keepers_chain |
| Pikeman's Gauntlets | gloves | Yes | Flame Strike (Sword and Shield, Sword) | Flame Strike (Sword and Shield); Kindled Edge (Sword) | Power Strike. Release 2: Power Strike (Sword and Shield), Lunge (Sword) | pikemans_gauntlets |
| Provost's Longbow | weapon | Yes | Precision Shot (Bow) | Same | Flame Volley or Raking Shot | provosts_longbow |
| Sallow's Wreath | helmet | Yes | Green Sickness (Staff) | Same |  | sallows_wreath |
| Brewer's Apron | body | No | Circle of Renewal (Staff) | Circle of Renewal or Clear Spring (Staff) |  | brewers_apron |
| Catacomb Shroud | body | No | Hoarfrost (Wand) | Same |  | catacomb_shroud |
| Coal Runner's Bow | weapon | No | Flame Volley (Bow) | Same |  | coal_runners_bow |
| Drover's Hat | helmet | No | Any ability that casts a shield: Shelter (Sword and Shield), Arcane Barrier (Wand), Protective Ward (Staff) | The same, and Take Cover (Crossbow) |  | drovers_hat |
| Floodwater Hatchets | weapon | No | Rend (Hatchets) | Same |  | floodwater_hatchets |
| Ledgehide Breeches | pants | No | Parry (Sword) | Same |  | ledgehide_breeches |
| Ossuary Helm | helmet | No | Frost Slam (Sword and Shield) | Same |  | ossuary_helm |
| Stable Troll's Maul | weapon | No | Stagger (Hammer) | Same |  | stable_trolls_maul |
| Teamster's Mitts | gloves | No | Power Strike (Sword and Shield, Sword, Hammer) | Power Strike (Sword and Shield); Lunge (Sword); Crack Plate (Hammer) |  | teamsters_mitts |
| The Wood Book | shield | No | Frost Lance (Wand) | Same | Hoarfrost | the_wood_book |
| Troll Picker's Hooks | weapon | No | Gash (Hatchets) | Same | Rend | troll_pickers_hooks |
| Wyvern Barb Crossbow | weapon | No | Raking Shot (Crossbow) | Skewer (Crossbow) |  | wyvern_barb_crossbow |

## Signatures that need a kind of ability
They have a `family` and no `move`, so the Requires row in v0.3.40 has no line for them. Added after it: 95ee17cbfc on claude/project-thread-it94d5 (`sigNeedOf` in src/shell/item-lore.js, words `sig_rune_<what>_<family>` in item.js).

| Signature | Slot | Has a drop | Works with now | Release 2 adds | id |
|---|---|---|---|---|---|
| Riverstone Earrings | earrings | Yes | A Water rune heal: Greater Mend, Circle of Renewal, Spring Tide (Staff) | Clear Spring (Staff) | riverstone_earrings |
| Stoker's Ring | ring | Yes | An Ice rune ability, then a Fire rune one. Wand: Frost Lance or Hoarfrost, then Fireball. Sword and Shield: Frost Slam, then Flame Strike | Nothing new has both on one weapon | stokers_ring |
| The Cold Candle | necklace | No | Frost Lance (Wand) | Same | the_cold_candle |
| Fledgling Claw | necklace | No | A Rupture rune ability: Rend, Gash (Hatchets) | Same | fledgling_claw |
| Thrower's Ring | ring | No | An Earth rune shield: Shelter (Sword and Shield), Arcane Barrier (Wand), Protective Ward (Staff) | Same | throwers_ring |
| Vault Leech Ring | ring | No | A Poison rune ability: Green Sickness (Staff) | Same | vault_leech_ring |

## What the code needs in release 2
`signatureNeedOf` in src/shell/item-lore.js (in /mnt/project-files/fires-check/v0340-powers/item-powers.patch, coming with v0.3.40) is right for v0.3.40. With release 2's data it goes wrong in five places:
1. It tests `x.id === s.move`. Use `isMove(x.id, s.move)` from src/data/abilities.js, or Lunge, Skewer and the other new abilities all show red.
2. It names the old ability. Name the hero's own: `moveOf(discipline, s.move)`. With no hero, name all of `movesNamed(s.move)`.
3. Barrow Knight's Blade and Brewer's Apron name two abilities in `reacts[].of`. Read those as well as `move`. A row with `itself: true` counts that one ability only.
4. "no shield equipped" goes away for Barrow Knight's Blade, because it works with a shield in release 2.
5. `sig_on_ranged` says "Bow or Crossbow". In release 2 the two are separate weapon types (`ranged` and `crossbow`).

The five are done on claude/project-thread-b3aj5x. When it takes in 95ee17cbfc, both change `signatureNeedOf`: keep that branch's naming for the 29 that name an ability (each weapon type's own ability, two for Barrow Knight's Blade, no "no shield"), and take `sigNeedOf`'s family half for these six. Clear Spring must count as a Water rune heal.

## How strong the rare ones are
Measured by the Very Rares thread on today's abilities (Muster, Level 60, Steady, 12 hunts of 8 hours each). Corrected 2026-12-23 13:57Z: the agreed size is read in PARTY XP (payX in v1-climb.mjs), not in how much deeper the party holds. On today's engine one pace step is 0.21% party XP (PACE_STEP in pace-step.mjs still says 0.40%), so the agreed 10 steps are about 2.1%, and 1.5 to 2.8% counts as right. The margin is about 0.7, so fewer than 12 hunts say nothing. Measure the pace step again after release 1 joins, because it changes what a step pays. Raw files: /mnt/project-files/fires-check/second-pass/sizing/.

| Signature | Party XP today | Next |
|---|---|---|
| Ferry Pennies | +2.1%, only with Mend on the bar | Count again: in release 2 each weapon type's own recovery ability starts it |
| Lock-Keeper's Chain | +1.7% | Nothing |
| Cairn Belt | +1.4% | Nothing |
| Night Carter's Boots | +1.3% | Count again on the release 2 abilities |
| Bargeman's Pole | +9.9%, almost five times too strong | Done on b3aj5x: it protects below 45% Health instead of 60%, +1.9% there (12 hunts of 8 hours) |
| Convoy Bell with Lead Rein | +8.8% for the two together, twice too strong | Count again and lower |
| The Cellar Key | No gain | Count again and raise |
| Drowned Signet | No gain | Done for release 1 (e1f5beacc3 on it94d5): hitting a target below 50% Health raises the party's damage by 7% for 4 s, +2.5% (24 hunts) |
| Fledgling Claw | 0 | Done for release 1 (same commit): Rupture rune spells apply 1 more Bleed stack, +1.0% on the starting bar, +2.9% with Gash. Size it once on the release 2 Axes bar |
| Hearth Mason's Cloak | 0 on Steady | For Bold: 4 deaths in 96 hours against 9 without |

On the release 2 abilities (b3aj5x, same method, 2026-12-23 14:38Z, give or take 0.6 to 0.8): Bargeman's Pole +1.9%, Night Carter's Boots +0.9%, Ferry Pennies +0.7%, The Cellar Key +0.6%, Convoy Bell with Lead Rein +7.7% for the pair (3 to 5.6% counts as right, being lowered). The three small ones are settled after the pace step is measured again with release 1 in.

## Release 3
A Signature will name a type of ability in place of one ability (each ability has `type` since release 2: primary, area, rune, recovery and so on). The row then names the picked ability of that type. Not designed in detail yet.
