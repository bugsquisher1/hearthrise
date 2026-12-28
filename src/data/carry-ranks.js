// ════════════════════════════════════════════════════════════════════════
// src/data/carry-ranks.js — THE RANK A TRAIT GROWS TO WHEN IT IS CARRIED OVER (lane/carry-rank, 2026-12-20; Tyler the same day, on a
// Trait from a low ground being stuck at rank I for good: "this is kinda bogus right?", and yes to Carry over raising it).
//
// A carried Trait takes the highest rank the new piece's gear can hold, and never loses one. Gear holds a rank once a ground that rolls
// that rank drops it: rank II from the first gear of the grounds from Level 40, rank III from the first gear of the grounds from Level 85
// (src/data/gear-steps.js GEAR_STEPS.rankFrom). A plain piece remembers no ground, so the rule reads its ITEM LEVEL, and the two Levels are
// worked out from the grounds (src/data/danger.js DANGER_GROUNDS), never typed.
//
//   CARRY_RANK_FROM   the item Level each rank starts at, rank I first: 0, 40, 80
//   CARRY_RAISE       what each rank GAINED costs on top of the carry at its new rank (gear-steps.js CARRY): hoursPm milli-hours of wage at
//                     the new piece's item Level, burned, and `parts` more rare parts of the Trait's home ground. STARTING VALUES: 1500 (the
//                     reroll's own step between two ranks is 1000 to 1500, src/data/group-sinks.js), 2. So rank I to III onto item
//                     Level 80 is 9.5 hours of wage and 9 parts, where a Trait already at rank III pays 6.5 and 5
//
// Its own file, not gear-steps.js: the engine's bundle carries that one, and the engine never reads a carry.
// PURE ESM. Data only. The server's twin is hr_carry_ranks and hr_carry_terms (tools/gen-carry-over.mjs).
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS, GEAR_STEPS } from './danger.js';

export const CARRY_RAISE = Object.freeze({ hoursPm: 1500, parts: 2 });

/* A SIGNATURE'S UPGRADE (Tyler, 2026-12-24 for weapons, 2026-12-27 for armor and shields; src/core/signature-upgrade.js): it takes a better item's item
   Level and stats at Carry Over's gold for this many Trait steps on that item. A weapon's 40 is his price, four times a rank III Trait's ten. Every other
   slot pays the same for what it adds: 40 x its share of a hero's gear beside the weapon's (gear-steps.js GEAR_STEPS.slotPm, 360), to the nearest step
   (tests/signature-upgrade-db.mjs SU-10). Gold only, no parts and no Work time. A slot with no row here has no upgrade (jewelry). */
export const SIGNATURE_UPGRADE = Object.freeze({ steps: Object.freeze({ weapon: 40, body: 11, pants: 8, shield: 7, helmet: 6, boots: 5, gloves: 5, cape: 5, belt: 4 }) });

/** The item Level each Trait rank starts at on carried gear, rank I first: the lowest gear a ground that rolls the rank drops. */
export const CARRY_RANK_FROM = Object.freeze(GEAR_STEPS.traitSteps.map((_, i) => (i === 0 ? 0
  : Math.min(...Object.values(DANGER_GROUNDS).filter((g) => g.maxRank > i).map((g) => g.gearLevel)))));

/** The highest Trait rank gear of item Level `itemLevel` holds (rank I for anything that is no item Level). */
export const rankHeldAt = (itemLevel) => Math.max(1, CARRY_RANK_FROM.filter((from) => Number(itemLevel) >= from).length);
