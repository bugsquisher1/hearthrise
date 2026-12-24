# Hearthforged items and molds

Status: PLAN, saved for a later release (Tyler, 2026-12-24). Nothing here is built. It ships only in a release Tyler names.

## Tyler's words (2026-12-24)

- "I also want to introduce a next tier of rarity that has 3 traits"
- "I like add a trait - but i think there should be some sort of loot chase for it still. like basic monster items they have to collect but also gold and ALSO like rare weapon parts or something."
- "Yeah i just have this idea of a "hearthforged" item rarity that has 3 traits idk"
- "I think we need to make it like a literal shit ton of monster items"
- "you loot an item mold or something, when you click into it, it calls for X amount of monster parts. whatever we decide. Then it has instructions "combine the parts and the weapon of your choice to add an additional trait at the Great hearth""
- "do we have monster item 'types' you know? like multiple types of pelts or whatever so each one can have it's own "type" instead of constantly hunting the exact same spawn over and over or going back to a shitty spawn you dont like? or maybe this is a reason to go back to a spawn."
- On the shape and about 1,000 parts: "That seems good. Lets save this as a roadmap item though. I am nervous to add more complexity too quickly."
- Tyler ruled out prices worked out from hunting income: there are too many ways to hunt.

## How it plays

1. **The find.** Now and then a glowing monster shows up in a hunt, with a line in System chat. It drops a Hearth Mold.
2. **The mold.** You click it and see its recipe: two big piles by monster type and one small pile of a named part. No two molds ask for the same thing. You add parts over many hunts and watch the bars fill.
3. **The forging.** You take the full mold and an item of your choice to the Great Hearth and pay the forging fee. The fire flares, two Traits show one after the other, and you pick one. A click skips the show.
4. **The item.** A Very Rare comes out Hearthforged: three Traits, an ember frame, a flame for its Seal and "Forged by" with your hero's name.

Pictures: [the mold](hearthforged/mold.png), [the forging](hearthforged/forging.png), [the finished item](hearthforged/forged.png). They use the new interface, art the game already has and a hand-drawn mold and flame. No generations were spent. The amounts in them are examples of a real recipe under the rules below.

## The mold

| | Recommendation |
|---|---|
| Which gear | One kind of mold for weapons, armor and jewelry. Three kinds would mean two finds in three are the wrong one |
| Item Level | A mold fits items up to the top of the Item Level band of the ground that dropped it: 39, 79, 119, or any |
| Uses | One mold, one forging |
| Recipe | Drawn by the server when the mold drops and kept on it |
| Where the parts go | Onto the mold, not the item. So nothing is lost when an item is sold or broken down |
| Taking parts back | Any time before the forging, all of them |
| Trading | An empty mold can be sold or given. One with parts in it can't, until you take them out. No parts then change hands unseen |
| In the Inventory | Its own tile with a small bar under the picture. It never stacks, because each has its own recipe |

## The parts

**Checked in the data.** Parts have no type today (`src/data/items.js`), but every monster has a `family`. The open grounds drop 129 items that aren't gear, ore, meat or caches, and 122 of those come from one family only. So a part's type can be generated from who drops it. No list has to be kept by hand.

Six types, joining the small families so each has enough grounds:

Open grounds that drop at least one part of the type, counted from `src/data` on this branch by the ground's Level:

| Type | Families | Under Level 40 | 40 to 79 | 80 to 119 | 120 and up |
|---|---|---|---|---|---|
| Vermin | Vermin | 6 | 0 | 1 | 2 |
| Beast | Mammal | 3 | 1 | 1 | 1 |
| Raider | Human, Humanoid | 6 | 0 | 3 | 2 |
| Undead | Undead | 1 | 5 | 3 | 1 |
| Plant | Plant | 2 | 0 | 1 | 2 |
| Elemental | Elemental, Demon, Construct | 1 | 1 | 2 | 1 |

- The seven shared items: Silk Thread counts as Vermin. Wolf Pelt never counts: Bellstone Cut gives a party 110 to 130 an hour, which would fill a 550 pile in about five hours. Bones, Bone Chips, Big Bones, Grave Dust and Magic Essence have no type and never count. They pile up far faster than the rest and would fill any recipe.
- **No mold can get stuck.** Five of the six types have no ground, or only one, from Level 40 to 79. So a pile takes parts from any ground, and a part from a tougher ground counts for more: 1 under Level 40, then 2, 3 and 4 for each band above. Higher molds ask for more in step.
- The type shows on the part's hover card and as a filter in the Inventory.

**The recipe.** One main pile (55%), one second pile (35%) and one named part (10%). Its first type is always one the mold's own ground drops. The named part comes from another open ground of the same band or lower: that is the reason to go back.

| Mold | Total | Main | Second | Named part |
|---|---|---|---|---|
| Up to Item Level 39 | 1,000 | 550 | 350 | 100 |
| Up to 79 | 2,000 | 1,100 | 700 | 100 |
| Up to 119 | 3,000 | 1,650 | 1,050 | 100 |
| Any | 4,000 | 2,200 | 1,400 | 100 |

The totals above 39 are the same work as the first when you hunt at that Level, because each part counts for more. The named part is always counted one by one, so those rows add up to 1,900, 2,800 and 3,700 in full piles; round them when building.

**Never named in a recipe:** boss pieces and the parts under about 1 an hour a hero (Foreman's Lash, Brook Bear Tooth, Sluice Crust, Gatekeeper's Chain, Dire Gray Neck Fur, Prop Root, Smelter's Tongs, Color Cord), and the four that imbuements nearly use up (Pit Rat Tail, Pike Band, Ice Shard, Barrow Nail).

**Add parts** takes the most common parts first and asks before it uses one your imbuements need.

## How long it takes

**Plan on 30 to 70 monster parts an hour for a party of four, about 40 in the middle.** That's four times the live rate per hero, monster parts only (section 6 of `docs/design/economy-audit-2026-12-24.md` on `claude/project-thread-vqbziv`):

| Ground, parts an hour for one hero | Slow (10%) | Middle | Fast (10%) |
|---|---|---|---|
| Bellstone Cut | 11 | 18 | 23 |
| Coppercap Warrens | 5 | 12 | 17 |
| Wickstead | 6 | 10 to 11 | 14 to 16 |
| Millrace Sewer | 5 to 6 | 8 to 9 | 10 |
| Mosslight Glade | 5 | 8 | 17 |
| Meadowbrook Thicket | 3 to 5 | 7 | 8 to 11 |

The first version of this plan said 28 to 231 a party. That was wrong: it set many hunts' parts against one hunt's hours, and counted Magic Essence and Grave Dust. The imbuement audit's 55 an hour is right for a strong party at Depth 20.

- **Already owned:** 11 accounts hold parts. The middle one has about 1,000 and the richest about 10,900, across all types and with Wolf Pelts, Magic Essence and Grave Dust in the count, so less of it is usable. That's the `player_inventory` table; whether it covers Storage wasn't checked. The richest may still fill much of a first mold on day one, but would have to find it.
- **Filling 1,000:** 14 to 33 party hours if every part counted. Only two types and one named part do, so the audit guesses 20 to 60. If that feels too long in play, lower the totals first, not the odds of a mold.
- **Finding a mold:** 1 in 7,500 party kills at Depth 5, 1 in 3,750 at Depth 20. That's a third of the odds Tyler saw for a single rare part, because one mold replaces three. At 380 kills an hour for a party of four (a rough live figure, measure it again too): about 20 party hours at Depth 5 and 10 at Depth 20. The Rares' bad-luck help applies and carries over between grounds.
- The two overlap, since you gather parts while you look.

## Gold

The forging fee is the gold Tyler approved for adding a Trait: 4 rerolls for a Very Rare and 2 for a Rare, at the item's reroll price (`src/data/group-sinks.js` REROLL.prices). **The message about molds names no gold, so Tyler should confirm the fee.**

## Which item becomes what

| | Recommendation |
|---|---|
| Very Rare | Becomes Hearthforged with three Traits. Nothing else makes one, and none is ever found |
| Rare | Becomes a Very Rare with two Traits. A second mold can then make it Hearthforged. That path takes two molds, so it's never the cheap one. Changes the earlier "once per item" |
| The new Trait's rank | The rank of the item's best Trait |
| Extra stats | None beyond the rarity the item had. A Rare that becomes a Very Rare gets a Very Rare's stats |
| Trading | Yes. "Forged by" stays with it |
| Rerolls | Each of the three on its own, at the normal price |
| Carry Over | Moves all three and pays for each. The new item is Hearthforged and keeps the maker's name |
| Break Down | Asks twice and names what is lost. Gives the parts of all three Traits. Never a mold |
| Loot Rules and selling many at once | Never picked by any rule or by Select All |
| Equip Upgrades | Judges all three Traits. Never swaps a Hearthforged item out by itself |

**What the third Trait is worth.** Mostly freedom, not power. The two limits (7.2% ordinary, about 7% synergy) already fill with two Rank III Traits that are on together, so a third keeps you at the limit more often. Worked out, not played: a full Rank III set gives a damage hero about 13.5% with one Trait an item, 14.3% with two and 14.4% with three, under a limit of 14.6%.

## The glowing monster

- **When nobody watches.** One engine runs every hunt on the server, watched or not. The monster has to be a draw inside that engine, from the hunt's own dice, so both give the same result.
- **How it fights.** The same monster at the same Depth and Risk, with more health and a little more damage. Start at three times the health and a tenth more damage, then measure deaths: it must not turn a safe Depth deadly.
- **If the party flees or dies.** It stays in its pack until it's killed or the hunt ends. Chat says it got away.
- **Art.** The monster's own art with an ember outline and the Great Hearth's sparks at its feet. Check first that the hunt view can draw an outline on a monster: it draws a weapon glow on heroes today.
- **The cheaper version.** No new fight. The roll is made on an ordinary kill, and the monster that wins it bursts into embers as it falls, with the chat line. Same odds, no balance risk, no engine change to how fights go. You lose the moment of seeing it coming.
- **Recommendation:** ship the cheaper version first and add the real fight later if Tyler wants it.

## Side effects

- **Market.** Every party would want parts by the hundred, so the cheapest part of each type gets a floor price. Imbuements use about a fifth of all parts made, so there is plenty spare.
- **Death Steel, Void Chitin, Abyssal Pearl.** The mold replaces them as the rare find. Leave them as they are.

## Decided at the build (2026-12-24; Tyler can reverse any of them)

1. The gold fee stays: four rerolls' price for a Very Rare, two for a Rare (80,000 gp at item Level 20, rank I, Very Rare).
2. A Rare climbs one step a mold.
3. The ember burst on an ordinary kill, no special fight.
4. A mold drops about every 90 hero-hours at Depth 1.
5. The Market doesn't say who forged an item until it is bought.

## Build order

1. Part types, generated from the monsters: the hover card and the filter. Useful for imbuements by itself.
2. The mold as an item with its own row: recipe, pile, add and take back, trading. Behind a switch.
3. The forging on the server. The Rarity change is one step with its own switch.
4. Three Traits everywhere an item is read: the check on `trait_pieces` that allows two, Carry Over, Break Down, the Market filter, Equip Upgrades, the hunt's worn Traits.
5. The windows and the Great Hearth scene, in three languages.
6. The drop, last, so nothing can be found before it can be used.
7. A security review of 2, 3 and 6 before any of it opens.

**Wait or build now?** Wait. Steps 1 and 4 touch the item tables and every window that lists items, and those are changing in each release right now. Keeping a branch current would cost more than the few days it takes to build. The plan and the pictures hold.

Records to keep from the first day: molds found per party hour, parts paid in, forgings, fees paid.
