# 30 · Gear cuts: a plain piece is a choice

**RETIRED FROM THE DROPS, 2026-12-26 (Tyler: "an Iron Platebody is just an Iron Platebody, so they stack").** A plain row lands as itself: no Fine piece, no cut, in a hunt or in a cache. What replaced the choice:

- **Armor Expertise** (`src/data/roads.js` EXPERTISE, `3131-armor-expertise.sql`): one free bonus for the whole hero, picked under The Hearth in Talents, changed in town: Defense (8% less damage taken), Dodge (8%) or Critical Chance (+5%). Sword and Shield starts on Defense, every other weapon type on Critical Chance. A draw for Dodge is made only for a hero that picked it.
- **A Rare carries Fine's three item Levels** (`GEAR_STEPS.rarityLevels` 13 / 23 / 33). The items whose row is their rarity (Tower weapons, Catacombs pieces, a fixed Trait) move with it.
- **Owned Fine and cut pieces stay as they are**: worn, marked, sold at the same price. Everything below still describes them, except how they dropped.

Measured on real parties (Bold, Depth 25, 7 parties, 6 hunts each, all three changes with the starting bonuses): kills +1.5 to +3.1%, supply cost -3 to -11%, no deaths. The same parties with every Fine and cut piece swapped for its base: kills +1.1 to +2.1%, supply cost -2 to -11%.

Thread "Add real sell-or-use loot choices", 2026-12-13. Follows the loot redesign of 2026-12-12 (Rares from Level 1, `/mnt/project-files/loot-choices/design-note.md`).

## Why

Tyler, 2026-12-12: back from a hunt he wants upgrades and real choices, sell or use, and something to hope for. Measured on a four (held tank, bow, mage, healer, Steady, 4 h a ground): a plain piece was only its slot and item Level, so a hunt brought 7 to 26 identical pieces a hero, 3 to 6 kinds, whose fate was known before the hunt. The loot's sale is 3 to 8% of hunt income, so the problem is that nothing in the bag is a decision, not the gold.

## The rule

*Changed 2026-12-20 (lane/hunt-drops, the drops redesign Tyler approved): a fourth shape, Fine; the cuts doubled from 150 to 300 permille; another weight's armor drops. The measure: a bag of Level 15 Sewer loot held one point of difference between a cut and its base, and nothing for anyone who wears another weight.*

- Every plain armor piece (plate, leather, cloth lines) and every plain weapon past the practice kit drops in one of four shapes: the **standard** piece (30%), one of two **cuts** (25% each), or **Fine** (20%).
- Armor: **Reinforced** (more Defense, less accuracy) and **Fitted** (more accuracy, less Defense). Weapons: **True** (more accuracy, less damage) and **Heavy** (more damage, less accuracy). Accuracy and damage are the piece's own style (melee, ranged or magic).
- A cut is its base piece: the same item Level, wear Level, tier, slot and price. It moves 300 permille of the slot's stat budget from one number to the other, never less than one point each way and never more than half of a number the base has (a cloth robe has little Defense to give). No cut is a plain upgrade over its base (`tests/gear-stats.mjs` GSF-12).
- **On a scaled ground** (2026-12-22, Tyler "Yes"): blows there read item Levels, so a cut also moves its own rating in item Levels (`AMOUNT.cutSteps`): Reinforced and Fitted 15 on heavy and medium armor and 5 on light. A Heavy or True weapon moves the blow through its Strength (`AMOUNT.strengthSteps`, 2026-12-25), 1 to 1.5% either way. A cape's cut is gear too: it is 1.5% at tier 1 to 5% at tier 8 and lands whole. A meal's cut keeps the cap of 5 steps it shares with Temper.
- **Fine** is a plainly better find, never a trade: three item Levels over its base at the same wear Level, tier and slot. No number is lower, at least one is higher, and a penalty stays its base's. A whole Fine kit is 3 steps, under a sixth of a tier, so the next tier plain always beats it. It sells for 1.5 times its base.
- **Another weight, another kind of weapon.** A hero also lands the plain armor of the two weights it does not wear, at 15% of that armor's pace, and the plain weapons, shields and spellbooks it does not fight with, at 20% (`OFF_WEIGHT_PM`, `OFF_WEAPON_PM`, `src/core/prize-fit.js` lootShareOf; Tyler, 2026-12-24: every weapon is lootable). Its own kit's pace does not move, and another way's named pieces never land. Every kind of weapon drops at every tier from Iron on an open ground within 22 hours a hero by the drop formula, on its own way (`tests/gear-cuts.mjs` GC-12). These pieces are for a hero, or a player, who uses them: the end card says so, and Sell spare gear leaves the best one of each slot and weight, and of each kind of weapon, of the item Level the hero wears, or over. Older ones go with the rest.
- The shape is picked by where the drop's own die fell inside the row's chance, so no draw is added and every seeded stream is unchanged (`tests/gear-cuts.mjs` GC-2).
- A cut sells for its base's price (GC-3), so no income band moves.

## How it plays

A four comes home from the Glade. Top loot says, under each piece, whose it is: "Upgrade for Mirela", "Sidegrade for Hollis · +3 Absorb armor, -2 Melee accuracy", "Wren grows into it". A sidegrade is the player's call: Equip upgrades never puts one on, and a sale leaves one of each to the hero that holds it (2026-12-23: every copy stayed, for any hero of the company, so a four with 60 kinds of gear was offered none to sell). Extra copies and a piece another held one beats on every number go. The Back in town card adds one row, **Sell spare gear**, for the whole company: every outgrown piece no hero has a use for, at the shop's bids. The Shop's own Sell spare gear button reads the same rule.

## What it plugs into

- Equip upgrades (`src/core/upgrade-pick.js`): `judgePiece` reads a find for one hero as upgrade, sidegrade (a cut that trades with the worn piece) or later (a higher tier the hero does not meet yet).
- The end card (`src/shell/loot-for.js`, `back-in-town.js`, `company-chores.js`).
- The server: the shapes' rows join every catalogue (1232 to 1236, then 1400 to 1406), each shape's id is bounded per kill like its base, and a boss call's page lists each cut at its share of the row's odds. Security row S-110.

## Not done on purpose

- No random stat rolls: a shape is fixed and readable, so a player can learn what a Heavy weapon does. Rolls would hide the choice behind numbers.
- Rares keep their own bases (Traits are their choice).
- A hero's own plain pieces drop as often as before: the shapes turn identical stacks into a few kinds (more choice), and another weight's armor adds about 8 to 13 kinds over an 8 hour hunt. Sell spare gear clears the outgrown ones in one press.
