// ════════════════════════════════════════════════════════════════════════
// src/data/group-sinks.js — TWO THINGS GOLD BUYS: ANOTHER TRAIT ON A RARE, AND A GUIDE FOR THE PARTY'S NEXT HUNT (lane/trait-reroll,
// 2026-12-19; Tyler: "put a gold sink in to reroll traits on gear" and "gold sinks that are fun and give players a real decision to make
// with their group").
//
// REROLL. One Trait of a Rare or a Very Rare, the owner's choice which, for gold: the server draws `offers` other Traits of the piece's slot and
//   the owner takes one or keeps its own. The rank never moves, so a reroll never makes a piece weaker. The price is FLAT (owner 2026-12-24):
//   plain gold by the piece's item Level and the Trait's rank, the same on every press. It is not hours of the wage: there are too many ways to
//   hunt for an income to price it by. The offers come only from Traits of open grounds (hr_piece_traits beside hr_piece_grounds), never one the
//   piece's weapon cannot use (`only`), and never one that may not stand beside the piece's other Trait (the roller's own pair rule:
//   traits.js `key`, gear-steps.js veryRareBanned)
// GUIDE. Before a party's hunt its heroes hire ONE guide, together: the first share bought names him and the rest of the shares are his.
//   The Tracker raises each hero's Rare find rate, the Drillmaster each kill's Level XP. The effect is a share's, so a party that chips in
//   four times gets four times one share. The price is hours of the wage at the party's highest hero Level, half as much again a share, so
//   the last share is the one a party talks about
//   graceMin  a hunt that ends this soon after the guide set out does not lose him: the next one takes him along
//   The Tracker's luck joins the hearth flame's and the two together never pass the flame's own ceiling, FLAME.luckMaxPm (the pity
//   bound each ground's catalogue row states assumes it); the Drillmaster's joins a live event's dial
//
// Nothing under src/core/hunt or supabase/functions imports this file: the server's rows are generated from it (tools/gen-group-sinks.mjs),
// and the engine only reads the luck and the Level XP windows the server hands it. src/core/group-sinks.js states the two prices.
//
// PURE ESM. Data only. Imports nothing.
// ════════════════════════════════════════════════════════════════════════

export const REROLL = Object.freeze({
  /* gold a reroll costs, from this item Level up, by the Trait's rank: I, II, III. A rank no ground of the band drops (II under 40, III under
     80) costs what it costs in the first band that does */
  prices: Object.freeze([
    Object.freeze({ from: 0, gold: Object.freeze([20000, 50000, 100000]) }),
    Object.freeze({ from: 40, gold: Object.freeze([25000, 50000, 100000]) }),
    Object.freeze({ from: 80, gold: Object.freeze([30000, 60000, 100000]) }),
    Object.freeze({ from: 120, gold: Object.freeze([40000, 80000, 125000]) }),
  ]),
  offers: 2,                       // the Traits a reroll shows beside the piece's own
  dayMax: 60,                      // a server fuse, not a balance number: an account's rerolls in a UTC day
  /* the weapon types (hr_hunt_weapons) a weapon Trait needs to do anything; any other Trait fits every piece of its slot */
  only: Object.freeze({ long_draw: Object.freeze(['crossbow', 'ranged']), damped_down: Object.freeze(['staff']),
    spare_bolt: Object.freeze(['crossbow', 'ranged']) }),
});

export const GUIDES = Object.freeze({
  tracker: Object.freeze({ n: 1, luckPm: 60, xpPm: 0 }),
  drillmaster: Object.freeze({ n: 2, luckPm: 0, xpPm: 40 }),
});

export const GUIDE_TERMS = Object.freeze({
  shares: 4,                       // the most shares one guide takes
  shareHoursPm: 1000,              // hours of wage (permille) the first share costs
  growthNum: 3, growthDen: 2,      // each further share
  partyMin: 2,                     // heroes in the party
  graceMin: 60,
});
