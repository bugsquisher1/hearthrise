// ════════════════════════════════════════════════════════════════════════
// src/data/world/motion.js — THE IDLE ANIMATIONS SWITCH, AS DATA.
//
// Heroes, townsfolk and monsters breathe while they stand still (their `idle`
// clips). Tyler 2026-11-07: "Would it be easy to have a toggle to turn that off
// for people who don't like it?" Settings > Interface > "Idle animations" is a
// player switch (src/session/player-switch.js): one pick for every hero, kept in
// the residue, read by the World (src/world/idle-motion.js). Off, every idle clip
// holds its first frame, the still the art shipped with; walking, swings, hits
// and deaths still play. Display only: it gates and spends nothing.
//
//   field      the residue field that holds the pick: { on, at }
//   defaultOn  a player who never pressed it sees them breathe
//   reducedOn  a device that asks for reduced motion starts with them still
//   label      the Settings row's words
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
export const IDLE_MOTION = Object.freeze({
  field: 'idleMotion',
  defaultOn: true,
  reducedOn: false,
  label: 'Idle animations',
});

/** How long the Chain Scythe's pull slides a monster, ms: the engine times the step by it (src/hunt-view/pulls.js), the chain is drawn over it (src/render/reap-marks.js). */
export const PULL_SLIDE_MS = 320;

/** A Fireball that gathers (src/hunt-view/big-moves.js), ms from its cast: it flies to its middle and draws every monster in and off the ground
    (`riseMs`, `up` art px), carries them round itself (a ring `wide` by `deep` tiles, `turn` of a full circle), and as it goes off throws each back out onto its own tile (`outMs`). */
export const GATHER_MOTION = Object.freeze({ flyMs: 350, slideMs: 500, riseMs: 450, boomMs: 1200, outMs: 320, up: 32, wide: 1.2, deep: 0.6, turn: 0.35 });

/**
 * HOW A STANDING BODY BREATHES (src/render/motion.js breathFrame). An idle clip is four drawings: the still, in, full, out. `held` is which is shown on each
 * beat of `beatMs`: a 3.6 s breath that rests on the still for nearly half of it. Small animals (`quick`, art-budget.js CLASSES) breathe twice as fast.
 * `never`: placed art drawn as a unit (the great pyre) whose loop is not a breath. `fps`: the rate a resting clip is laid at; a clip at another is no breath.
 */
export const BREATH = Object.freeze({
  fps: 5,
  beatMs: 200,
  held: '000000001122222233',
  quick: ['small_vermin', 'vermin', 'hound'],
  never: ['building'],
});
