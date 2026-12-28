# 28. The named pieces: what each one becomes when nothing carries a stat offset

2026-11-23, `lane/named-pieces`, game designer, on `set/v0.2.144` with `lane/gear-catalogue-steps` merged. Owed by `27-formula-overhaul.md` section 2.3, phase A item 3: "a rule that changes how a move plays goes to Signatures. A conditional number goes to the Trait pool. A flat number on top of the base is cut." The gear catalogue lane left every named or unique piece on the formula plus a hand-typed offset (`statPlus`). This file rules each one and the lane applies it as data.

**How it plays:** a named piece is the same piece as any other of its slot and item Level. A Barrow-King's Mantle guards like any cape of its Level. What makes it worth hunting is its name and story, a rule it already had (Kingstooth still bites vermin harder, the Cauldron Lid still turns fire), or a Trait it always carries. No piece is just "the normal one, but bigger".

Read with `14-trait-candidates.md`, `15-signature-candidates.md`, `19-power-ledger.md` (the gear slice) and `12-targets.md` section 7.

## 1. The rule

| Outcome | When | What the row becomes |
|---|---|---|
| **(a) Signature** | Its rule changes how a move plays, it has a living home, and it drops at Level 40 or later (`19` section 2: no Trait or Signature drops before the ramp opens) | A Signature row (15), one per hero |
| **(b) Fixed Trait** | Its identity is a conditional number, it has a home the redesign keeps (or will), and it drops at Level 40 or later | Its slot's plain piece plus one Trait of the 40, at a fixed rank. Hidden on the row as `fixedTrait` until the roller is live |
| **(c) Named plain piece** | It is a ladder rung, or it already carries a real rule (a bane, a resistance, a cloak's Steady armor), or it drops before Level 40 | Name, lore and any rule it carries. Its numbers are the formula's |
| **(d) Cut** | Its home left the plan and its one mark was a stat bump on its tier's piece | Listed for deletion. The rows leave ITEMS with the catalogue lane that deletes them |

What this does NOT do: invent a home for a piece whose creature is gone. The 46 Signatures in `15` already have names and homes written for the new world. Bolting an old name onto one of them would give a Signature two stories.

## 2. The rulings, all 96 rows

81 rows typed an offset by hand, plus 15 crafted jewel grades that copied their plain row's. Counts: **(a) 0, (b) 1, (c) 65, (d) 30.** (Second pass the same day: the Trollhide Cape and the Dragonrib Bow had no home at their Level and were cut; the Chitinweave Cloak and the Wyrmgilt Mantle went back to (c), since they are the cape ladder's tier-6 and tier-8 rungs and a cloak's rule is its Steady armor (tests/hunt-core/temper.mjs holds eight cape tiers); two names were changed; every (d) row is now deleted, section 5.)

"Source today" is `src/data/catalogue-coherence.js`: a reachable door, `greenhaven` or `later` (a source on paper, no open ground), or `none` (AWAITING_ROSTER).

### 2.1 Jewelry: the ladders and the shop (c)

Every jewel is the same piece for every way to fight. The offsets were the old hand-cut ladder. They are now the `jewel` curve (section 3), so a ring at Level 1, 15 and 30 still gives 1, 2 and 3 points of each stat.

| # | Row | Name | Slot, item Level | Source today | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `copper_ring` | Copper Ring | ring, 1 | shop | (c) | Plain ring, 1 each |
| 2 | `hunter_necklace` | Hunter Necklace | necklace, 1 | shop | (c) | Plain necklace, 1 each (was 2 aim to each style, no damage) |
| 3 | `copper_studs` | Copper Studs | earrings, 1 | shop | (c) | Plain earrings, 1 each |
| 4 | `fang_studs` | Fang Studs | earrings, 15 | shop, Smithing | (c) | Plain earrings, 2 each |
| 5 | `spidereye_studs` | Spider-Eye Studs | earrings, 34 | none | (c) | Plain earrings, 3 each. Its crit is cut |
| 6 | `wraithglass_drops` | Wraithglass Drops | earrings, 40 | later | (c) | Plain earrings, 3 each. Its crit is cut |
| 7 | `rubyfire_studs` | Rubyfire Studs | earrings, 60 | none | (c) | Plain earrings, 4 each. Its crit is cut |
| 8 | `dragon_gem_earrings` | Dragon Gem Earrings | earrings, 82 | none | (c) | The earring capstone, 5 each. Its crit is cut |
| 9 | `wolfbone_torc` | Wolfbone Necklace | necklace, 15 | shop, Smithing | (c) | Plain necklace, 3 each |
| 10 | `spidersilk_choker` | Spidersilk Choker | necklace, 34 | greenhaven | (c) | Plain necklace, 5 each |
| 11 | `warlords_torc` | Warlord's Necklace | necklace, 40 | later | (c) | Plain necklace, 5 each |
| 12 | `dawnbound_amulet` | Dawnbound Amulet | necklace, 86 | none | (c) | The necklace capstone, 10 each |
| 13 | `banded_signet` | Banded Signet | ring, 15 | shop, Smithing | (c) | Plain ring, 2 each |
| 14 | `seam_jasper_band` | Seam Jasper Band | ring, 30 | shop, Smithing | (c) | Plain ring, 3 each |
| 15 | `ruby_signet` | Ruby Signet | ring, 60 | none | (c) | Plain ring, 5 each. Its crit is cut |
| 16 | `spellstone_ring` | Spellstone Ring | ring, 68 | none | (c) | Plain ring, 6 each. Its Magic lean and crit are cut |
| 17 | `dawnforged_signet` | Dawnforged Signet | ring, 84 | none | (c) | The ring capstone, 7 each |
| 18-23 | `banded_signet_keen` and its five other grades | Banded Signet (Keen, Surge, Follow-through, and the three Hallmarked pairs) | ring, 15 | Smithing | (c) | Copies of the Banded Signet's numbers. Their perks are untouched (section 5) |
| 24-29 | `seam_jasper_band_keen` and its five other grades | Seam Jasper Band grades | ring, 30 | Smithing | (c) | Copies of the Seam Jasper Band's numbers |
| 30-32 | `fang_studs_steady`, `fang_studs_focus`, `fang_studs_steady_focus` | Fang Studs grades | earrings, 15 | Smithing | (c) | Copies of the Fang Studs' numbers |

### 2.2 Champion relics (b, c)

A champion's relic is the rare-find moment. Below Level 40 it can't carry a Trait (the ramp), so it's a named find, not more power. The one past 40 whose home fits the new world gets a Trait.

| # | Row | Name | Slot, item Level | Source today | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 33 | `tusker_charm` | Tusker's Charm | necklace, 8 | greenhaven (Old Tusker) | (c) | Plain necklace with its name |
| 34 | `packlord_band` | Packlord's Band | ring, 22 | greenhaven (Gnoll Packlord) | (c) | Plain ring with its name |
| 35 | `mirewort_drops` | Mirewort Drops | earrings, 38 | greenhaven (Mire Witch) | (c) | Plain earrings with its name |
| 36 | `barrowking_mantle` | Barrow-King's Mantle | cape, 52 | later (Barrow King) | (b) | Captain's Due, rank 1. Keeps its Steady armor. Its home moves to Muster Barrows when the Barrow King joins its roster: a dead king's cloak, worn against the barrows' captains |
| 37 | `jarls_rimetorc` | Jarl's Collar | necklace, 66 | later (Frost Jarl) | (c) | Plain necklace with its name. No necklace Trait is about cold, so it waits for its region and is ruled again there |

### 2.3 Capes (c)

A cape's own rule is its Steady armor (`steadyPm`), which every cape keeps. The stat offsets were one or two points.

| # | Row | Name | Slot, item Level | Source today | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 38 | `graypelt_cloak` | Graypelt Cloak | cape, 8 | Crafting 1 | (c) | Plain cape, Steady 30. Its half point of crit is cut |
| 39 | `grayjaws_ruff` | Grayjaw's Ruff | cape, 12 | Old Grayjaw | (c) | Steady 50 against the Woollen Cloak's 30 at the same Level, so it stays the better cape. Its crit is cut |
| 40 | `houndskin_cloak` | Houndskin Cloak | cape, 22 | Glade Poacher, Crafting | (c) | Plain cape, Steady 70 |
| 41 | `warband_bulwark` | Warband Bulwark | cape, 30 | Crafting 30 | (c) | Plain cape, Steady 110 |
| 42 | `trollhide_cape` | Trollhide Cape | cape, 40 | later (Mountain Troll) | (d) | Cut. Its one lore home, Carter's Rest, opens at Level 88, so a Level 50 cape there drops outgrown. The tier-4 cape rung has no source either way |
| 43 | `shadowsilk_cape` | Spidersilk Cape (was Shadowsilk) | cape, 60 | later | (c) | Plain cape, Steady 185. Renamed: "Shadow" is a filler word, and its own text says it is spider silk off a loom, like the Spidersilk Choker |
| 44 | `dawnlit_mantle` | Dawnlit Mantle | cape, 88 | none | (c) | The cape capstone, Steady 255 |

### 2.4 Shields (c)

The offsets were the shield ladder's old guards (3 to 13, +2 a tier). The `guard` curve now gives those guards itself, and Krell's Tollgate's 15 at 88. The two grates keep their trade as a weight of shield, not an offset.

| # | Row | Name | Slot, item Level | Source today | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 45 | `practice_shield` | Practice Shield | shield, 1 | start kit | (c) | Guard 3 (was 2) |
| 46 | `bronze_rimmed_shield` | Bronze-Rimmed Shield | shield, 1 | shop | (c) | Guard 3. The shield a hero who didn't start as a tank buys |
| 47 | `ironbound_shield` | Ironbound Shield | shield, 15 | Drain Rat | (c) | Guard 5 |
| 48 | `kingsgrate` | Kingsgrate | shield, 15 | Rat King | (c) | A grate (`gearProfile: 'grate'`): guard 7, every style's aim 4 under. Same as before |
| 49 | `coppercap_shield` | Coppercap Shield | shield, 30 | Coppercap Warrens | (c) | Guard 7 |
| 50 | `steelgrate` | Steelgrate | shield, 30 | Smithing 30 | (c) | A grate: guard 10 (was 9), aim 5 under |
| 51 | `cauldron_lid` | Cauldron Lid | shield, 30 | the called Chief Coppercap | (c) | Guard 7 (was 6) and its 10% less fire. A boss's drop is allowed to beat the plain one |
| 52 | `mithril_faced_shield` | Mithril-Faced Shield | shield, 40 | Bannerman | (c) | Guard 8 (was 9) |
| 53 | `runebound_shield` | Runebound Shield | shield, 60 | Barrow Pikeman, Lurcher | (c) | Guard 11 |
| 54 | `ember_tower_shield` | Emberforged Tower Shield | shield, 75 | Grave Guard, Provost | (c) | Guard 13 |

### 2.5 Weapons with a bane, and the rest kept (c)

A bane ("10% more to vermin") is a matchup rule: it says which ground a weapon suits. That is a real decision, so these keep it. Their offsets were a point or two either way.

| # | Row | Name | Slot, item Level | Source today | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 55 | `kingstooth` | Kingstooth | sword, 15 | the called Rat King | (c) | The Iron Sword's numbers and 10% more to vermin |
| 56 | `bramble_blade` | Bramble Blade | sword, 15 | Turncoat | (c) | The Iron Sword's numbers and its plant bane |
| 57 | `rat_stick` | Rat Stick | hammer, 30 | greenhaven | (c) | The tier's warhammer and its vermin bane |
| 58 | `lazlos_maul` | Lazlo's Maul | hammer, 45 | later | (c) | The tier's warhammer and its undead bane |
| 59 | `void_censer` | Banishing Censer (was Void Censer) | staff, 60 | later | (c) | The tier's staff and its bane against things from outside (extra-dimensional). Renamed: "Void" is a filler word, and a censer that drives those things off banishes them |
| 60 | `dragonrib_bow` | Dragonrib Bow | bow, 75 | later (Draconia) | (d) | Cut. Its one lore home, Wyvern Roost, opens at Level 125, past the bow's tier, and its creature left the plan |
| 61 | `demoncaller_staff` | Demoncaller | staff, 68 | none | (c) | Plain staff. Its future is its special-attribute twin (the Provost, Pyre Field, undead bane) |
| 62 | `klappas_club` | Klappa's Klub | hammer, 5 | Smithing 1 (reforge) | (c) | The formula's club at its own Level 5: 4 aim and 8 damage, between the Practice Club's 3 / 6 and the Iron Warhammer's 6 / 13. It was the Iron Warhammer's damage with its aim cut, a stat bump with a trade. Andy's club keeps its name, its reforge and its tutorial card |
| 63 | `oak_practice_blade` | Oak Practice Blade | sword, 1 | premium login reward | (c) | The practice sword's numbers (it was 2 under). A login keepsake, not power. Premium is Tyler's |
| 64 | `verdite_blade` | Verdite Blade | sword, 38 | none | (c) | The tier's sword |
| 65 | `verdite_platelegs` | Verdite Platelegs | legs, 38 | none | (c) | The tier's plate legs |
| 66 | `heartgarnet_maul` | Heartgarnet Maul | hammer, 42 | none | (c) | The tier's warhammer |

### 2.6 Cut (d)

Each of these was its tier's piece plus a bump, and the creature, dungeon or system that dropped it is gone. Five were the deleted dungeons' boss weapons (2026-10-14). Five were the tier-8 "hunt-forged" kit with a third more armor than Dawnsteel and no plate penalty (its cape stays, a ladder rung), which is exactly the flat number the redesign cuts. Two names use filler words (Void, Fallen).

| # | Row | Name | Slot, item Level | Source today | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 67 | `dragonrend_greatblade` | Dragonrend | sword, 88 | none | (d) | Cut. +7 damage and 2% crit on Dawnsteel |
| 68 | `crown_of_the_fallen_king` | Crown of the Fallen King | helmet, 85 | none | (d) | Cut. A plate helm with the plate penalty bought off |
| 69 | `emberfang_blade` | Emberfang | sword, 72 | later (Elder Cinder) | (d) | Cut. Crit for damage |
| 70 | `panthers_eye_pendant` | Panther's Eye Pendant | necklace, 68 | later (Panther) | (d) | Cut. Crit |
| 71 | `wraithsilk_shroud` | Wraithsilk Shroud | body, 52 | later (Grave Banshee) | (d) | Cut. Cloth that fought like leather |
| 72 | `widows_fang` | Widow's Fang | sword, 38 | none | (d) | Cut. Crit |
| 73 | `special:widows_fang` | Widow's Fang (the special sample) | sword, 15 | hidden sample | (d) | Cut. Crit is a flat number. The crit attribute kind stays only for the staged weapon line past Dawnsteel, whose sort is owed (section 5) |
| 74 | `plaguewarden_greaves` | Plaguewarden Leg Plates | legs, 54 | none | (d) | Cut. Plate penalty bought off |
| 75 | `hollow_sigil_ring` | Hollow Sigil Ring | ring, 35 | none | (d) | Cut. A Magic-leaning ring |
| 76 | `fangdart_recurve` | Fangdart Recurve | bow, 36 | none | (d) | Cut. Crit for damage |
| 77 | `alphaheart_longbow` | Alphaheart Longbow | bow, 50 | none | (d) | Cut. Crit |
| 78 | `nightstalker_pelt` | Nightstalker's Pelt | body, 62 | none | (d) | Cut. Leather that fought like cloth |
| 79 | `chitinweave_cloak` | Chitinweave Cloak | cape, 76 | later (Broodmother) | (c) | The cape ladder's tier-6 rung, Steady 220. Its crit is cut (it was (d) in the first pass) |
| 80 | `gold_ring` | Gold Ring | ring, 30 | none | (d) | Cut. A melee-leaning copy of the Seam Jasper Band |
| 81 | `gold_amulet` | Gold Amulet | necklace, 30 | none | (d) | Cut. Same |
| 82 | `captains_ribblade` | Captain's Ribblade | sword, 30 | later (Death Knight) | (d) | Cut. A tier's sword plus 5 / 4 |
| 83 | `chief_blade` | Chief's Blade | sword, 15 | later (War King) | (d) | Cut. Same |
| 84 | `alpha_cloak` | Alpha Cloak | cape, 30 | later (Ancient Bear) | (d) | Cut. A cape plus 2 aim |
| 85 | `quiet_coat` | Quiet Coat | body, 75 | none | (d) | Cut. +19 Magic damage, and its "first strike" rule never had an engine |
| 86 | `regent_helm` | Hollow Regent Helm | helmet, 88 | none | (d) | Cut. Tier-8 kit |
| 87 | `slagheart_platebody` | Slagheart Platebody | body, 88 | none | (d) | Cut. Tier-8 kit |
| 88 | `abyssal_greaves` | Abyssal Leg Plates | legs, 88 | none | (d) | Cut. Tier-8 kit |
| 89 | `choirbone_gauntlets` | Choirbone Gauntlets | gloves, 88 | none | (d) | Cut. Tier-8 kit |
| 90 | `warden_girdle` | Warden's Girdle | belt, 88 | none | (d) | Cut. Tier-8 kit |
| 91 | `wyrmgilt_mantle` | Wyrmgilt Mantle | cape, 88 | none | (c) | The cape ladder's tier-8 rung, Steady 285. Its aim bonus is cut (it was (d) in the first pass) |
| 92 | `wartusk_cleaver` | Wartusk Cleaver | sword, 35 | none (Grimtusk's dungeon) | (d) | Cut |
| 93 | `whispering_codex` | Whispering Codex | wand, 45 | none (the Pale Archivist's dungeon) | (d) | Cut |
| 94 | `ashcrown_greatsword` | Ashcrown Greatsword | sword, 65 | none (the Ashen King's dungeon) | (d) | Cut |
| 95 | `voidmaw_scepter` | Voidmaw Scepter | wand, 80 | none (the Riftmaw's dungeon) | (d) | Cut |
| 96 | `dragonfang_pike` | Dragonfang Pike | sword, 95 | none (Elderscale's dungeon) | (d) | Cut. The Tower already holds the top weapons (`12` section 7) |

**Why no Signatures (a).** None of the 96 passes all three tests. The pieces with a living home drop under Level 40 (Kingstooth, the Cauldron Lid, Grayjaw's Ruff) or are ladder rungs (the shields from Hask's Ford, Muster Barrows and Krell's Hold, whose monsters already own their Signatures in `15`: the Bannerman's Pavise, the Pikeman's Gauntlets, the Grave Guard's Mail). The ones with a strong name and no home are the five dungeon weapons, and the Tower's weapons already carry the top chase with their own story. The Tower weapons and the 24 Catacomb pieces carry no offset, so this file doesn't touch them.

### 2.7 The staged uniques past Dawnsteel (2026-11-27, designer, lane/designer-calls-1127; `12-targets.md` 8.8)

The 13 hidden samples of `tools/balance-sim/staged/armor-line.js` and `weapon-line.js`, drawn as a ceiling of Dawnsteel x Level / 110 while Dawnsteel was the last standard tier. On the 8.3 ladder each one is sorted onto its home ground's base tier. One rule added to section 1: **a piece whose only mark is a flat number or a stat trade (crit, more armor for less aim) is cut when its ground rolls Rares.** The ground's Rares are its unique drops, and a named twin with nothing but a number is the "normal one, but bigger" this file removes. None is a Signature: their homes' Signatures are already in `15`.

| Row | Name | Slot, home (base tier) | Its mark | Ruling | Becomes |
|---|---|---|---|---|---|
| `burnt_crag_leg_plates` | Burnt Crag Leg Plates | plate legs, Wyvern Roost, the Crag Wyvern (Cobalt 140) | 10% less fire | (c) | Cobalt plate legs' numbers and 10% less fire, the Crag Wyvern's Fire Breath |
| `limewashed_plate` | Limewashed Plate | plate body, the Catacomb wings, the Bone Wall (Wolfram 160) | 10% less poison | (c) | Wolfram plate body's numbers and 10% less poison, the Night Carters' Lime Sack |
| `keepers_leg_plates` | Keeper's Leg Plates | plate legs, the Flooded Wing, Keeper Dunn (Wolfram 160) | 10% less ice | (c) | Wolfram plate legs' numbers (defense 116) and 10% less ice, Dunn's Snuff the Candles |
| `paupers_shroud` | Pauper's Shroud | cloth body, the Catacomb wings, the Shrouded Pauper (Wolfram 160) | 10% less ice | (c) | The Wolfram tier's cloth body (`cerecloth_body`'s numbers) and 10% less ice |
| `watchmans_sword` | Watchman's Sword | sword, the Catacomb wings, the Shrouded Pauper (Wolfram 160) | human bane | (c) | The Wolfram tier's sword and 10% more to humans (the Night Carters) |
| `dunns_mallet` | Dunn's Mallet | warhammer, the Flooded Wing, Keeper Dunn (Wolfram 160) | construct bane | (c) | The Wolfram tier's warhammer and 10% more to constructs (the Bone Walls) |
| `wagon_guards_breastplate` | Wagon Guard's Breastplate | plate body, the Night Shift | heavy | (d) | Cut. The Night Shift is no ground in the plan (8.3 c) |
| `outriders_visor` | Outrider's Visor | plate helm, the Old Guard | heavy | (d) | Cut. The Old Guard is no ground in the plan |
| `watchmans_helm` | Watchman's Helm | plate helm, the Catacomb wings | heavy | cut | Cut. Its only mark is a stat trade, and the wings roll helmet Rares (Keeper's Carry, Full Wick, Pauper's Share) |
| `haulers_jerkin` | Hauler's Jerkin | leather body, the Catacomb wings | crit, light | cut | Cut. A flat number and a stat trade |
| `wagon_guards_sword` | Wagon Guard's Sword | sword, Carter's Rest, the Landlord | crit | cut | Cut. A flat number |
| `limewashed_sword` | Limewashed Sword | sword, the Catacomb wings | crit | cut | Cut. A flat number |
| `hoist_hooks` | Hoist Hooks | hatchets, the Catacomb wings | crit | cut | Cut. A flat number |

Kept 6, cut 7. The kept rows go into their homes' drop rows when those grounds' art lands, sized by the formula at the base tier and carrying the rule (Systems, HANDOFFS 2026-11-27). Their Temper is Temper on steps like any piece (21 section 2).

Built (lane/retire-dawnsteel-lines): the six are item rows in their homes' packs (`src/data/grounds/wyvern_roost/pack.js`, `unmarked_catacombs/pack.js`), each its plain piece to the number (`statsAs`) plus its rule, held by `tests/gear-stats.mjs` GSF-11. The seven cut rows and the staged line files are gone.

Dropped (lane/named-piece-drops, 2026-11-27): each one is a Rare row on its home's body, about 15 hunted hours a hero where that body is farmed (the Crag Wyvern on the Roost, the Bone Wall and the Paupers on the Bone Wing, Keeper Dunn on the Flooded Wing), held by `tests/hunt-core/drop-tables.mjs` rare-pace and GSF-11. The icons are placeholders until the art pass. A named twin is never a Trait base (`src/core/drop-rate.js`): a Trait piece lands on the plain piece.

## 3. The two straight curves and the grate

Applied in `src/data/gear-profiles.js`:

- **`guard`**, `35.9 + 1.667 x iL`, the shield profile at 1000. Guards at item Levels 1 / 15 / 30 / 40 / 60 / 75 / 88: 3 / 5 / 7 / 8 / 11 / 13 / 15. The old ladder was 3 / 5 / 7 / 9 / 11 / 13 and Krell's Tollgate 15. On the `defense` curve a Level 15 shield guarded 2.
- **`jewel`**, `18.6 + 1.38 x iL`, the jewel profile at 1000 for each of the six stats. A ring at 1 / 15 / 30 / 60 / 84: 1 / 2 / 3 / 5 / 7. Necklaces carry 1.4 times a ring and earrings 0.8 (the slot shares). On the `offense` curve at 200, every jewel under Level 22 gave nothing, so the shop's Copper Ring and the Smithing 15 Banded Signet would have been empty.
- **`grate`**, the shield's guard at 1400 and every style's aim at -800. A grate guards 1.4 times a plain shield and costs aim: the tank's choice, the way plate is a choice for armor.

Verified by `node tools/gen-gear.mjs` (the table above is its output, rounded) and the guards in section 6.

## 4. Walk-through, against today's data

**The club hero's first reforge** (Klappa's Klub, the only kept piece whose numbers a new player meets in the first hour):

| Step | What the player holds or can reach (steps before only, and the start kit) | Doable? |
|---|---|---|
| 1. Pick the club at creation | `src/data/start-kit.js` gives the club style the Practice Club (`practice_club`, aim 3, damage 6) | Yes |
| 2. Reach Level 5 | The Mill Cellar and the Thicket, the first grounds | Yes |
| 3. Gather 6 Bronze Bars and 3 Small Fangs | `tests/style-gear.mjs` SG-7 proves each has a first-hour door (a Cellar monster, a Level 1 rock or a Level 1 bench) | Yes |
| 4. Smithing, Reforge Klappa's Klub | `reforge_klappas_club`, Smithing 1, spends the Practice Club | Yes |
| 5. Wear it | Klappa's Klub, Level 5: aim 4, damage 8 (`src/data/gear-stats.generated.js`) | Yes, a third more damage |
| 6. Next rung | Iron Warhammer at Level 15: aim 6, damage 13 | Yes |

**The Barrow-King's Mantle** (the one fixed Trait):

| Step | What the player holds or can reach | Doable? |
|---|---|---|
| 1. Hunt the Barrow King | `barrow_king` is a champion with no open ground (`later`) | Owed: Muster Barrows' roster |
| 2. The mantle drops | `src/data/monsters.js` row, 0.43% a champion kill | Data yes, home owed |
| 3. It carries Captain's Due, rank 1 | `fixedTrait` on the row, Captain's Due a cape Trait in `src/data/traits.js` | Data yes, the roller reads it in wave 4 |
| 4. Rank 1 is allowed | Muster Barrows' entry Level 55 rolls rank 1 only (`19` section 2) | Yes |

## 5. Owed, not done here

- **Done in the second pass (2026-11-23):** the 29 cut ITEMS rows (the (d) rows above but the special sample, already gone) left ITEMS, their monsters' drop rows, descriptions, art lists and the coherence lists, and `hr_items` loses them in the lane's catalogue migration. Nobody can hold one: every one was sourceless or on a ground that never opened. The hearthfind kill-rate guard keeps the four tier-8 pieces it measured with as a test-local kit. Five cut pieces were lucky finds on old-roster creatures (no open ground spawns any of them), and the lucky-find guard holds four a tier, so four sourceless pieces with art and lore took the rows: the Panther's Ruby Signet (it already drops rubies), Elder Cinder's Dawnlit Mantle (it drops Dawnstone), Draconia's Dawnbound Amulet (dragon gem and dawnsteel), and the Mountain Troll's Rubyfire Studs. Two pieces were renamed: Spidersilk Cape and Banishing Censer.
- **Jewel perks** (Keen, Surge, Follow-through, Steady, Focus, `src/data/jewelry.js`) are the other half of phase A item 3. They are chances and shares, not stat offsets, so this lane didn't touch them. They belong with the Trait pool's ring and earring rows.
- **Homes:** the Barrow King's champion goes onto Muster Barrows for its mantle's Trait to drop.
- **The staged weapon line past Dawnsteel** (`tools/balance-sim/staged/weapon-line.js`) carries crit and bane uniques built on the special-attribute plan. They hold no offset, so they aren't in this table, but their crit is the same flat number and goes in the same sort.
- **Bane size.** A bane today is up to +40% (`MAX_BANE_MULT`), far past a Trait's 3.5%. It needs its size in the power ledger with the rest of the conditional numbers (`27` G-3).

## 6. Guards

- `tests/gear-stats.mjs` GSF-2: no item module states a `statPlus` and no loaded row carries one. `src/core/gear-stats.js` refuses a row that does, and `tools/gen-gear.mjs --selftest` proves the refusal.
- `tests/gear-stats.mjs` GSF-8: a `fixedTrait` names a real Trait made for its row's slot, at rank 1 to 3, and this table's (b) rows and the rows that carry one are the same.
- `tests/style-gear.mjs` SG-7: Klappa's Klub sits between the Practice Club and the Iron Warhammer.
- `tests/hunt-core/tower-weapons-play.mjs` `trait`: every Tower weapon carries its family's one Trait at its key's rank (section 7), and on the real settle the Trait it carries is the one that lands harder.

## 7. The Tower weapons (b), 2026-12-10

`lane/d-tower-chests`, game designer, on `set/v0.3.7`. Tyler 2026-11-18: Burning Tower chest weapons "should be pretty major upgrades" and keep their +skill. The board's C6 said a chest weapon was +0.1% to 3.1% over its twin and the Tower had no reason to exist.

**How it plays:** every weapon in the Hearth Chest carries a Trait, the one that suits its type. The better the key, the higher the rank: Bronze and Silver II, Gold and Platinum III (each key rolls the rank its first floor rolls). The Trait shows on the card, in the chest's loot and on the key, and it names itself on the blows it lands. No hunting ground drops these Traits on these weapons at these ranks, so the Tower is where a weapon Trait comes from.

**Measured, not assumed** (`tools/balance-sim` pool, the real engine, Steady from the held start, MID kits, three fours, paired dice, 6 seeds x 2 h. The board's 2026-12-10 decision has the tables). Before: a Tower weapon over its twin was -0.6% to +0.6% of its wearer's damage (se 0.1 to 0.6), Level XP an hour inside noise at every key. On a scale ground a +skill only aims (`combat.js` reads it for accuracy, and the amount is the step pipeline's). After, with the Traits below: +1.3% to 2.4% of the wearer's damage at Gold and Platinum for the hammer, mage, tank and axes, +1.0% to 2.0% at Silver (se 0.1 to 0.6), the size of one weapon tier (a tier measured +0.9% to 1.8% on Krell's Hold). The bow and crossbow gained nothing measurable, and section 7.1 found why: a ranger's crit fills the gear slice from leather of item Level 80. That is the most one piece may give inside the gear slice, and it is the doctrine's own shape: a rank 3 Trait outweighs its slot's next base, so a good weapon lives several tiers (`src/data/gear-steps.js` conditionalStepsMax).

**The rule.** A Tower weapon is its slot's plain piece of its key's tier, its +skill, and ONE fixed Trait:
- **The Trait is its family's**, picked by what that family's own play switches on (hold share, the share of its blows the condition held on, three grounds and three fours). The hatchets' own Rend and Gash bleed, so Worrier holds on 70 to 77% of their blows. The sword carries Pruning Cut since 2026-12-23 (section 7.2): Worrier waited on a party's axes, and a monster falls below half health in every fight. File Breaker holds on 33 to 48% of a warhammer's and a wand's blows and 27 to 31% of a crossbow's. The bow carries File Breaker too since 2026-12-11 (section 7.1): Soft Scale held on only 10 to 13% of its blows at Gold, the blows the weakness answer already fills. The staff carries Snuffed, the one party Trait, so a healer's weapon helps everyone hit a chilled pack (7 to 11% of every seat's blows beside a mage). Ram's Head never held on a hammer and is left out.
- **The rank is the one its key's first landing rolls**, the rule every ground follows (`19` section 2, `maxRankAt`): a floor's Level is its number, so floors 40 and 70 roll rank II, floors 120 and 130 rank III. The gate is on what drops, never on who wears it (gear-steps.js header, Tyler 2026-11-22).
- **Bands.** The gear slice's cap (20 steps a channel, `src/core/power-ledger.js`) holds a fixed Trait like any other. The item Level and wear-ahead do not move. A whole kit a tier up still beats a kit a tier down. One Trait a weapon (a Rare's), never two: Very Rare is the next patch. A fixed-Trait weapon is never a carry-over base (`1144-carry-over.sql` refuses it), and its Trait never leaves it.

| # | Row | Name | Slot, item Level | Source | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `palisade_sword` | Palisade Sword | weapon, 20 | Hearth Chest, Bronze Key | (b) | Pruning Cut II |
| 2 | `millwrights_mallet` | Millwright's Mallet | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 3 | `fowling_bow` | Fowling Bow | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 4 | `bonesetters_staff` | Bonesetter's Staff | weapon, 20 | Hearth Chest, Bronze Key | (b) | Snuffed II |
| 5 | `lamplighters_wand` | Lamplighter's Wand | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 6 | `westwood_hatchets` | Westwood Hatchets | weapon, 20 | Hearth Chest, Bronze Key | (b) | Worrier II |
| 7 | `orchard_keepers_crossbow` | Orchard-Keeper's Crossbow | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 8 | `tollkeepers_sword` | Toll-Keeper's Sword | weapon, 60 | Hearth Chest, Silver Key | (b) | Pruning Cut II |
| 9 | `quarry_maul` | Quarry Maul | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 10 | `ferrymans_bow` | Ferryman's Bow | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 11 | `old_ash_rake` | Old Ash Rake | weapon, 60 | Hearth Chest, Silver Key | (b) | Snuffed II |
| 12 | `chandlers_wand` | Chandler's Wand | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 13 | `raftwright_hatchets` | Raftwright Hatchets | weapon, 60 | Hearth Chest, Silver Key | (b) | Worrier II |
| 14 | `drovers_crossbow` | Drover's Crossbow | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 15 | `bierguard_sword` | Bierguard Sword | weapon, 100 | Hearth Chest, Gold Key | (b) | Pruning Cut III |
| 16 | `passing_bell_hammer` | Passing-Bell Hammer | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 17 | `vigil_bow` | Vigil Bow | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 18 | `mourners_staff` | Mourner's Staff | weapon, 100 | Hearth Chest, Gold Key | (b) | Snuffed III |
| 19 | `sextons_wand` | Sexton's Wand | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 20 | `cordwood_hatchets` | Cordwood Hatchets | weapon, 100 | Hearth Chest, Gold Key | (b) | Worrier III |
| 21 | `lychgate_crossbow` | Lychgate Crossbow | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 22 | `coalbearers_sword` | Coalbearer's Sword | weapon, 120 | Hearth Chest, Platinum Key | (b) | Pruning Cut III |
| 23 | `hearth_masons_maul` | Hearth-Mason's Maul | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |
| 24 | `steeplejacks_bow` | Steeplejack's Bow | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |
| 25 | `first_keepers_staff` | First Keeper's Staff | weapon, 120 | Hearth Chest, Platinum Key | (b) | Snuffed III |
| 26 | `kindling_wand` | Kindling Wand | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |
| 27 | `firstfell_hatchets` | Firstfell Hatchets | weapon, 120 | Hearth Chest, Platinum Key | (b) | Worrier III |
| 28 | `flue_watch_crossbow` | Flue-Watch Crossbow | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |
| 29 | `eelwater_javelin` | Eelwater Javelin | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 30 | `ratcatchers_grimoire` | Ratcatcher's Grimoire | weapon, 20 | Hearth Chest, Bronze Key | (b) | Ram's Head II |
| 31 | `thatchers_scythe` | Thatcher's Scythe | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 32 | `fordmark_javelin` | Fordmark Javelin | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 33 | `well_wardens_grimoire` | Well-Warden's Grimoire | weapon, 60 | Hearth Chest, Silver Key | (b) | Ram's Head II |
| 34 | `weir_scythe` | Weir Scythe | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 35 | `last_bearer_javelin` | Last-Bearer Javelin | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 36 | `death_roll_grimoire` | Death-Roll Grimoire | weapon, 100 | Hearth Chest, Gold Key | (b) | Ram's Head III |
| 37 | `churchyard_scythe` | Churchyard Scythe | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 38 | `plumb_line_javelin` | Plumb-Line Javelin | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |
| 39 | `sootbound_grimoire` | Sootbound Grimoire | weapon, 120 | Hearth Chest, Platinum Key | (b) | Ram's Head III |
| 40 | `first_harvest_scythe` | First-Harvest Scythe | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |
| 41 | `knife_grinders_blades` | Knife-Grinder's Blades | weapon, 20 | Hearth Chest, Bronze Key | (b) | File Breaker II |
| 42 | `ford_lantern_blades` | Ford-Lantern Blades | weapon, 60 | Hearth Chest, Silver Key | (b) | File Breaker II |
| 43 | `candle_bearers_blades` | Candle-Bearer's Blades | weapon, 100 | Hearth Chest, Gold Key | (b) | File Breaker III |
| 44 | `first_spark_blades` | First-Spark Blades | weapon, 120 | Hearth Chest, Platinum Key | (b) | File Breaker III |

**The walk-through** (a new hero, only the steps before each one and the real data; every name grepped in `src/data`):

| Step | What the player holds or can reach | Doable? |
|---|---|---|
| 1. Reach Level 10 | The first grounds; the Tower's door asks Level 10 (`src/data/tower.js` TOWER_RULES.minLevel) | Yes |
| 2. Climb the Burning Tower past floor 40 | Havora's Hearth tab, Burning Tower (`text/tower.js` havora_open). A company first holds floor 40 at about Level 15 (`tests/tower-climb.mjs` TC-CURVE) | Yes |
| 3. The floor 40 Keeper falls | Every hero standing gets a Bronze Key (`tower_key_bronze`, `hr_tower_key_mint`: each landing a run clears) | Yes |
| 4. Open it at the Hearth Chest | The Chest tab, Use (`great_hearth`). The key's tip says Sword Trait: Pruning Cut II for a hero holding a sword. 16% a key, warmer each dry key, the opener's own type half the time (`src/data/chests.js`) | Yes |
| 5. A weapon comes out | The loot line reads Palisade Sword, Sword +1 · Pruning Cut II. Its card: Pruning Cut II, more damage vs targets below half HP | Yes |
| 6. Wear it | Item Level 20, worn from Level 10 (`gear-steps.js` wearAhead 10), so a Level 15 hero wears it at once | Yes |
| 7. Hunt in any party | The sword's blows on a monster below half health land harder and name Pruning Cut | Yes |

### 7.1 The bow and crossbow, and the Hall Fire Wand, 2026-12-11

`lane/d-tower-dials`, game designer, on `set/v0.3.8`. The board's 2026-12-11 decision has the tables and the method.

**How it plays:** a Tower bow carries File Breaker like the warhammer, crossbow and wand, so a Raking Shot or a Flame Volley through three or more monsters lands harder and names File Breaker. A ranger's crit stops crowding it out once crit holds its own cap (Systems, CONFLICTS 2026-12-11). A mage who holds both keeps the Hall Fire Wand for packed grounds and the Sexton's Wand for a boss room.

- **Why section 7's bow and crossbow read nothing.** A ranger's crit filled the gear slice (its leather by the piece plus the armor set's tier: a bow's 20 steps at Muster Barrows, 28 at Krell's Hold and 42 on the Ox Road, against a cap of 20), so no Trait got in. Today a Tower bow or crossbow reads 0.0% over its twin at Gold and Platinum and -0.4% to +0.2% at Silver. With crit on its own cap, File Breaker reads +1.2% to 1.9% on the bow and +0.9% to 2.1% on the crossbow at Gold and Platinum and +0.5% to 1.6% at Silver, about the tier the other types read (one tier: +0.9% to 1.8%).
- **Why File Breaker on the bow.** Soft Scale held on 10% to 13% of a bow's blows at Gold, most of them basic blows on a weak target, where the weapon answer already fills the slice, so it read +0.0% to 0.4% even with crit on its own cap. File Breaker holds on 24% to 37%.
- **The Hall Fire Wand (Lord Krell's Signature on the yew) against the Sexton's Wand (row 19): both kept.** On Krell's Hold the Hall Fire Wand adds +3.7% to 7.4% to its mage's damage over the plain yew, the Sexton's +2.5% to 2.8%. In Krell's Hall the burst has no neighbor: the Hall Fire Wand kills Lord Krell in 254 s like the plain yew, the Sexton's in 234 s, and it leaves the hero's one Signature free.

**The walk-through for the bow** (a new hero, only the steps before each one and the real data; every name grepped in `src/data`):

| Step | What the player holds or can reach | Doable? |
|---|---|---|
| 1. Reach Level 10 with a bow | The first grounds; the Tower's door asks Level 10 (`src/data/tower.js` TOWER_RULES.minLevel) | Yes |
| 2. Climb the Burning Tower past floor 40 | As section 7 step 2 (`tests/tower-climb.mjs` TC-CURVE: floor 40 at about Level 15) | Yes |
| 3. The floor 40 Keeper falls | Every hero standing gets a Bronze Key (`tower_key_bronze`) | Yes |
| 4. Open it at the Hearth Chest | The key's tip reads "Bow Trait: File Breaker I" for a hero holding a bow (`text/tower.js` own_trait; `tests/tower-window.mjs` TW-4 pins the line) | Yes |
| 5. The Fowling Bow comes out | `src/data/tower-weapons.js` fowling_bow, item Level 20, +1, File Breaker I (`traits.js` fixedOn). Its card: +1.5% area damage when hitting 3+ enemies (`gear-steps.js` shownPct rank I) | Yes |
| 6. Wear it | Item Level 20 is worn from Level 10 (`gear-steps.js` wearAhead 10) | Yes |
| 7. Shoot into a pack | Raking Shot (`abilities.js`, from Ranged 5, a 4-tile line) and Flame Volley (an area) are the bow's area moves. A hit on 3 or more monsters lands harder and names File Breaker: on Mosslight Glade at Level 23 it holds on 33% to 37% of the bow's blows (the Lab, 6 seeds) | Yes |

### 7.2 The swords, and where Silver and Platinum start, 2026-12-23

Owner, 2026-12-23: "Fix both" (the Tower's weak pieces and the Catacombs'). Data only for the Tower; the Catacombs' armor is `src/data/catacomb-armor.js`.

**How it plays:** a Tower sword hits harder on any monster below half health, in any party. Silver Keys come from Floor 70 and Platinum Keys from Floor 130, so the party that needs their weapons can climb to them.

- **The sword's Trait.** Worrier asks for a bleeding target and no sword ability bleeds, so it added 0 to 0.6% to its wearer's damage without a hatchets hero, and the starting party has none. Pruning Cut (`target_hp_pct` under 50) adds 1.4 to 2.3% in any party (3 fours, 11 grounds, Level 15 to 121, the real engine blow by blow), the size of one weapon tier. The hatchets keep Worrier: their own abilities bleed.
- **The landings.** `towerKey` puts a key where the floor's Level reaches its weapons' item Level; Silver and Platinum now stand one landing earlier (`early`). Silver's weapons are worn from Level 50, and no party without a Mage cleared Floor 80 before Level 70 (0 of 8 climbs), while Floor 70 falls to both at 50 (8 of 8). Platinum's are worn from 110; Floor 140 fell to 2 of 8 climbs at best even at Level 135, Floor 130 to 5 of 6 geared parties at 110 to 120. The rank each key rolls does not move.
- **Gold comes only from Floor 120 now**, since Floor 130 gives a Platinum Key. A climb past 130 brings one Gold and one Platinum where it brought two Gold.
- **The Catacombs' helmets and boots.** Their +skill only aims on an open ground, and their element pieces answered one or two grounds. Every helmet now adds 1, 1.5, 2 or 3% damage and healing by key (`mightPm`), every pair of boots takes 1, 1.5, 2 or 3% off each hit (`steadyPm`), the same in every weight. Both land whole, outside every slice cap, on open grounds and in the two climbs.

## 8. The Icehouse's two named pieces, 2026-12-15

Game designer, zones branch (`claude/project-thread-8bqco0`), from `/mnt/project-files/new-ground/next-grounds-2026-12-15.md` section 2.

**How it plays:** the Icehouse is the first ground where the mage leads, and its boss's rare is the game's first named spellbook. Coldwell's Daybook is a steel spellbook with Bane: Undead (section 2.5's grammar, a (c) row like Hobb's Crosscut), for the Slake next on the road, where the mage has no mark. Cutter's Mitts, the Ice Cutter's rare, are steel-tier leather gloves with the Cobalt Delvings' finishing rule fixed at rank I, a ranger's chase.

| # | Row | Name | Slot, item Level | Source | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `coldwells_daybook` | Coldwell's Daybook | offhand, 40 | the Icehouse, Coldwell | (c) | Bane: Undead |
| 2 | `cutters_mitts` | Cutter's Mitts | gloves, 40 | the Icehouse, Ice Cutter | (b) | Slate Hand I |

## 9. The Ash Gardens' two named pieces, 2026-12-15

Game designer, zones branch (`claude/project-thread-8bqco0`), from `/mnt/project-files/new-ground/next-grounds-2026-12-15.md` section 3.

**How it plays:** the Ash Gardens are the sword seat's rune ground. Marl's Billhooks, the boss's rare, are the game's first named hatchets, with Bane: Vermin (section 2.5's grammar, a (c) row) for the Tanyards' rats next on the road. Sower's Apron, the Ash Sower's rare, is a rune-tier cloth body that carries the Pyre Field's healing rule at rank II, a healer's chase.

| # | Row | Name | Slot, item Level | Source | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `marls_billhooks` | Marl's Billhooks | weapon, 80 | the Ash Gardens, Sister Marl | (c) | Bane: Vermin |
| 2 | `sowers_apron` | Sower's Apron | body, 80 | the Ash Gardens, Ash Sower | (b) | Pyre Tender II |

## 10. The Charwood's two named pieces (b), 2026-12-15

Game designer, zones branch (`claude/project-thread-8bqco0`), from `/mnt/project-files/new-ground/next-grounds-2026-12-15.md` section 1 and the rules review rows 11 and 12.

**How it plays:** the Charwood is the First Flame's cobalt ground, and its two chases are both a healer's. Smolder's Poker, the boss's rare, is a cobalt staff with a new healing rule fixed on it at rank III: heals land harder while two or more monsters are casting. Collier's Hood, the Dead Collier's rare, is a cobalt-tier cloth helmet that carries the Mill Cellar's rescue rule at rank III. No bane on either: a healer feels a heal, not a blow.

| # | Row | Name | Slot, item Level | Source | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `smolders_poker` | Smolder's Poker | weapon, 140 | Charwood, Smolder | (b) | Damped Down III |
| 2 | `colliers_hood` | Collier's Hood | helmet, 140 | Charwood, Dead Collier | (b) | Keeper's Carry III |

## 11. Wickstead's two named pieces, 2026-12-22

From the owner's old-ideas list (Brief 1): a four's first days hold a find with a name. The third of the brief, Quarry Chain, is a Signature (15 "Batch 7").

**How it plays:** both drop on Wickstead, Levels 10 to 18, each about once in 11 to 12 hunted hours for the hero it is for. Wasp Sting is a mage's bronze wand that hits Vermin 7% harder, with spells as well as swings, so it beats the plain Oak Wand on Wickstead and in the Sewer. Farmhouse Crook is a healer's bronze staff with Surge: one heal or spell in five lands half again as hard.

| # | Row | Name | Slot, item Level | Source | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `wasp_sting` | Wasp Sting | weapon, 0 | Wickstead, Barn Wasp | (c) | Bane: Vermin, 7% |
| 2 | `farmhouse_crook` | Farmhouse Crook | weapon, 0 | Wickstead, Turncoat | (c) | Surge 20% |

- **Why not the Mill Cellar.** The brief put Wasp Sting on the Cellar's Hive Wasp. In 60 plays a new four was Level 5 in 3 to 5 minutes, the hunt ended, and no Hive Wasp had died, so no odds would ever drop it. The Barn Wasp is the next wasp a four meets.
- **Why 7% and not the 40% other banes print.** On a hunting ground every conditional gain in the gear slice stops at 20 steps, 7.2% (`gear-steps.js` conditionalStepsMax). The Sting prints what it lands. The older bane weapons still print 40% or 10%: open, a ruling is owed on their number or on the cap.
- **A bane is in a move's blow now** (`damage.js` moveBanePm). Before, only basic swings read it, and a mage's swings are about half its damage. Every bane weapon gains by this.
- **Why Surge and not a healing Trait.** Snuffed and Damped Down held on 0% to 5% of heals on Wickstead, the Sewer and Bellstone Cut, so either would have done nothing at these Levels.
- **Measured** on the starter four (tank, ranger, mage, healer in full own-tier sets, Steady, Level held, 8 seeds of 4 h, 2026-12-22), Level XP a hero-hour: the Sting over an Oak Wand +2.0% on Wickstead and +2.0% in the Sewer. The Crook over an Oak Staff at Surge 10% read +0.2%, so it was no find; at 20% it reads +2.3% at Level 13, +2.6% at Level 17 and nothing in the Sewer (standard error about 0.7).
- **Drop times.** The rows are written at 7 h on the ground's reference four. The starter four, with a tank, kills fewer: on the Danger scale it kills about 71 Barn Wasps and 21 Turncoats an hour, so the hero each piece fits waits about 11 to 12 h, and the four finds one named piece about every 6 h. `tests/hunt-core/drop-tables.mjs` rare-pace (ONE_HOLDER) holds both inside the Rare band. Wickstead's Levels take a four about 13 h.

Played by hand on the local world with a four, 2026-12-22. Wasp Sting and Farmhouse Crook each dropped by themselves in about 7 hunted hours
on Wickstead, for the mage and the healer; Quarry Chain was placed in the tank's bag, not hunted for. Each was equipped from the Inventory and
seen in the combat log (Greater Mend at 77 to 81 beside 47 to 69; "Rook gains Guarded" in the Bellstone Cut pulls). Two faults came out of it
and are fixed: Equip Upgrades never offered Wasp Sting, because +7% on a small whole-number hit rounded away, and a comparison left out a perk.

Server rows (v0.3.38): the items in 1557, 1592; bounds in 1558, 1595; item Levels in 1561, 1594; Quarry Chain in 1579, 1580, 1604; the chest's weapon families in 1581.

## 12. The Quickthorn Maze's and the Greenfire Smelter's named pieces, 2026-12-23

Both grounds are built and closed (`src/data/grounds/quickthorn_maze`, `greenfire_smelter`). Each piece's Trait was fixed in `src/data/traits.js` with its ground; this table records that ruling.

| # | Row | Name | Slot, item Level | Source | Ruling | Becomes |
|---|---|---|---|---|---|---|
| 1 | `rose_wreath` | Rose Wreath | helmet, 20 | Quickthorn Maze, Rosehip | (b) | Keeper's Carry II |
| 2 | `smelters_ring` | Smelter's Ring | ring, 40 | Greenfire Smelter, Turncoat Smelter | (b) | Strike Hot II |
