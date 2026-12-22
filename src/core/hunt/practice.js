// ============================================================
// src/core/hunt/practice.js — A PRACTICE FIGHT'S RULES IN THE ONE ENGINE (the talent build test; src/core/practice-run.js plays it)
//
// A practice fight asks what a build does in a minute of steady fighting, so nothing in it ends or pays: it is one pocket of a real
// Danger ground (a row with `practice: { floorPm }`, practiceGround), at a real step, played by the engine every hunt plays. Only a caller
// that builds such a row gets these rules; no hunt-grounds.js row carries one, so every hunt plays exactly as it did.
//
//   THE PACK NEVER FALLS (damage.js landOn -> standsAgain): a monster brought to 0 HP stands whole again at once. The blow still says
//     `felled`, so a talent that answers a kill (reactions, mana back on a kill) answers it. No `kill` event, so nothing is ever credited.
//   NO HERO GOES UNDER THE FLOOR (damage.js landOn -> heldBlow): just over its stance's fall line, so the fight never breaks off
//     (danger.js breaksOff) and no hero dies.
//   THE WHOLE PULL STANDS, at the step's own size. MEASURED (2026-12-22, a Level 22, 28 and 60 four's Mage, two builds each against hunts of 16 x
//     3 min on the same grounds): with the whole pull a build's gain or loss lands within 5 points of the hunt's; half a pull was up to 15 off,
//     because it hides what area talents do.
//   NOTHING IS PAID (hunt-rewards.js rewardSwing): no reward is read, so no XP moves a hero's skills or Level inside the fight.
//
// Draws nothing. PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { isHero, isMonster } from './sides.js';

/** The practice rules of an instance or a run's context (its `ground.practice`), or null in every hunt. */
export const practiceOf = (inst) => (inst && inst.ground && inst.ground.practice) || null;

/** A blow of `dmg` at `target` as it lands in a practice fight: a hero stays at or over the floor. Any hunt: `dmg`. */
export function heldBlow(inst, target, dmg) {
  const p = practiceOf(inst);
  if (!p || !isHero(target)) return dmg;
  return Math.max(0, Math.min(dmg, target.hp - Math.ceil((target.maxHp * p.floorPm) / 1000)));
}

/** A practice fight's monster at 0 HP stands whole again: true when this blow brought it down. Any hunt: false, nothing moves. */
export function standsAgain(inst, target) {
  if (!practiceOf(inst) || !isMonster(target) || target.hp > 0) return false;
  target.hp = target.maxHp;
  return true;
}
