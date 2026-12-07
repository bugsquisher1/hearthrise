// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-motion.js — HOW A HERO STANDS AND MOVES BETWEEN AND DURING BLOWS
// (lane/combat-actions, 2026-12-07; Tyler: "why isn't the tank raising his shield between swings",
// "the archer has the bow to his side and then shoots down", "skills should read as special").
//
// Display only: every pose is drawn from the server's own events (clip-hook.js); nothing here
// changes when or what a blow does. Frames are indices into each sprite's own `attack` clip, so
// no art is mirrored, scaled or borrowed (ART_DIRECTION: one grid, one style).
//
// STANCE     per hero sprite:
//   guard    { dir: frame }: the attack frame it HOLDS while engaged and not swinging (the
//            knight's shield-forward frame), in place of its idle breath. A facing not listed
//            keeps its idle.
//   aim      the only facings it shoots in (the ranger's east and west clips raise the bow to the
//            shoulder; its north and south ones hold it at the hip): a shot at a foe straight
//            above or below turns to the side the foe is on.
// SKILL_MOTION  per role: the frame ORDER a skill blow plays (clip-hook.js H5), its wind-up and its
//            strike held so a skill reads apart from a basic swing. The clip's blow frame stays on the
//            event's instant.
// ENGAGED_MS  how long after its last blow a hero still counts as engaged (holds its guard).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const STANCE = Object.freeze({
  outfit_knight: Object.freeze({ guard: Object.freeze({ s: 1, e: 2, n: 2, w: 1 }) }),
  outfit_ranger: Object.freeze({ aim: Object.freeze(['e', 'w']) }),
});

export const SKILL_MOTION = Object.freeze({
  /* the hold is all in the wind-up: after the blow frame each plays as its basic swing, so a walk after it starts on time */
  tank: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
  melee_dps: Object.freeze([0, 1, 1, 2, 2, 2, 2, 3, 4, 5]),
  ranger: Object.freeze([0, 1, 2, 2, 2, 2, 3, 4, 5]),
  mage: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
  healer: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
});

export const ENGAGED_MS = 2500;
