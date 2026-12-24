// ════════════════════════════════════════════════════════════════════════
// src/data/hearth-molds.js — THE HEARTH MOLD: WHAT IT ASKS FOR, WHAT IT COSTS AND HOW OFTEN ONE IS FOUND
//   (docs/design/hearthforged.md; Tyler, 2026-12-24: "a next tier of rarity that has 3 traits", "you loot an item mold or something").
//
// A MOLD is found in a hunt with its recipe already on it: one big pile of parts of one type, a smaller pile of a second type, and a small pile
// of one named part. Its owner fills it over many hunts, then the Great Hearth adds one Trait to an item: a Rare comes out a Very Rare with
// two, a Very Rare comes out Hearthforged with three.
//
// ONE MEASURE, THE ITEM LEVEL BAND. A ground's base item Level (danger.js DANGER_GROUNDS gearLevel) puts it in a band of MOLD_BANDS. The band
// fixes the item Levels a mold found there fits, the size of its piles and what a part of the ground counts for (`weight`), so a pile takes parts from any ground and
// a tougher ground fills it faster. The named part is always counted one by one.
//
// A PART'S TYPE is its monster's family, by PART_TYPES. Only a ground's own parts count (an item row's `part: true`): bones, essence, ore, pelts and silk
// fall far faster than parts do and would fill any pile.
//
// NOTHING ON THE HUNT PATH IMPORTS THIS FILE BUT src/core/mold-roll.js. The server's rows are generated from it (tools/gen-hearth-molds.mjs).
// STARTING VALUES, NOT RULINGS: everyHours and the piles. PURE ESM. Data only. Imports nothing.
// ════════════════════════════════════════════════════════════════════════

export const MOLD = Object.freeze({
  /* hunted hours a hero at Depth 1; Depth raises it as it does a Rare's (drop-hours.js depthPm: twice as often at Depth 20). A party of four finds
     one about every 19 hours at Depth 5 and every 11 at Depth 20. The Rares' bad-luck help applies (personal-loot.js) and follows the hero
     from ground to ground */
  everyHours: 90,
  offers: 2,                        // the Traits a forging shows; the owner picks one
  /* the forging fee, in rerolls of the item's best Trait at its item Level (group-sinks.js REROLL.prices) */
  rerolls: Object.freeze({ rare: 2, very_rare: 4 }),
  /* what a forging makes of each rarity. Nothing else makes a Hearthforged item and none is ever found */
  makes: Object.freeze({ rare: 'very_rare', very_rare: 'hearthforged' }),
  /* a named part drops at least this often (hours a hero, its row's `everyHours`): 100 of a scarcer one would be the whole recipe */
  namedHoursMax: 0.7,
  /* parts the imbuements use nearly all of (docs/design/hearthforged.md): never named */
  neverNamed: Object.freeze(['pit_rat_tail', 'pike_band', 'ice_shard', 'barrow_nail']),
  /* what each is worth, in hunted hours, on the scale a Rare is priced on (drop-hours.js valueHours: a Rare 20, a Very Rare 40): the store's offer and
     the Market's bounds read it (piece-value.js). A mold's is the hunt that found it; a Hearthforged item's is its Very Rare, a mold and the parts */
  valueHours: Object.freeze({ mold: 30, hearthforged: 90 }),
  heldMax: 40,                      // a server fuse, not a balance number: the unspent molds an account may hold; a hunt finds no more past it
});

/* `from` the band's first item Level, `top` the highest item Level its mold fits (null: any), `weight` what one part of its grounds counts for,
   `piles` the main, second and named amounts */
export const MOLD_BANDS = Object.freeze([
  Object.freeze({ from: 0, top: 39, weight: 1, piles: Object.freeze([550, 350, 100]) }),
  Object.freeze({ from: 40, top: 79, weight: 2, piles: Object.freeze([1150, 750, 100]) }),
  Object.freeze({ from: 80, top: 119, weight: 3, piles: Object.freeze([1750, 1150, 100]) }),
  Object.freeze({ from: 120, top: null, weight: 4, piles: Object.freeze([2350, 1550, 100]) }),
]);

/* a type -> the monster families whose parts are of it (monsters.js `family`) */
export const PART_TYPES = Object.freeze({
  vermin: Object.freeze(['Vermin']),
  beast: Object.freeze(['Mammal']),
  raider: Object.freeze(['Human', 'Humanoid']),
  undead: Object.freeze(['Undead']),
  plant: Object.freeze(['Plant']),
  elemental: Object.freeze(['Elemental', 'Demon', 'Construct']),
});
