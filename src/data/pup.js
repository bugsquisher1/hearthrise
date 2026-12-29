// ════════════════════════════════════════════════════════════════════════
// src/data/pup.js — THE WOLF PUP OF THE DAILY REWARD (Tyler 2026-12-29: "Feed the Hearth, then the wolf pup"): its three sizes.
//
// A look: it gives nothing. It comes with the account's first daily reward, follows the hero that claimed last, and grows with the rewards claimed, so a
// missed day only waits. Whose it is and how big are the server's (3595-wolf-pup.sql hr_pup_of, whose steps tests/wolf-pup.mjs holds to `from`).
// Its art: art/world/pup (tools/world-art/pup-art.mjs). Its names: src/data/text/daily.js pup_1 to pup_3.
// ════════════════════════════════════════════════════════════════════════

/** `from`: the reward it reaches this size with; `sprite`: the world's. */
export const PUP = Object.freeze([
  Object.freeze({ stage: 1, from: 1, sprite: 'pup_1' }),
  Object.freeze({ stage: 2, from: 14, sprite: 'pup_2' }),
  Object.freeze({ stage: 3, from: 28, sprite: 'pup_3' }),
]);
/** The size `stage` names, or null. */
export const pupAt = (stage) => PUP.find((p) => p.stage === stage) || null;
/** A size as the server sent it, or null when it names none this build has. */
export const pupKeyOf = (stage) => (pupAt(stage) ? stage : null);
