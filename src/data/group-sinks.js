// ════════════════════════════════════════════════════════════════════════
// src/data/group-sinks.js — TWO THINGS GOLD BUYS: ANOTHER TRAIT ON A RARE, AND A GUIDE FOR THE PARTY'S NEXT HUNT (lane/trait-reroll,
// 2026-12-19; Tyler: "put a gold sink in to reroll traits on gear" and "gold sinks that are fun and give players a real decision to make
// with their group").
//
// REROLL. A Rare's one Trait, for gold: the server draws `offers` other Traits of the piece's slot and the owner takes one or keeps its own.
//   The rank never moves, so a reroll never makes a piece weaker. The price is hours of the wage (src/data/wage.js) at the piece's item
//   Level, by the Trait's rank, half as much again each time the SAME piece is rerolled (the count stays with the piece when it is given or
//   sold), up to growthMax times. The offers come only from Traits of open grounds (hr_piece_traits beside hr_piece_grounds), and never one
//   the piece's weapon cannot use (`only`)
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
  /* hours of wage (permille) the first reroll costs, by the Trait's rank: I, II, III */
  rankHoursPm: Object.freeze([1000, 2000, 3500]),
  growthNum: 3, growthDen: 2,      // each further reroll of one piece
  growthMax: 12,                   // the price stops growing here (about 130 times the first), under the purse's per-call clamp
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
