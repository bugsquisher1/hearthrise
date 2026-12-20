// ════════════════════════════════════════════════════════════════════════
// src/shell/training-now.js — WHAT A HERO'S TRAINING SESSION IS DOING NOW, FOR THE HUNT BAR AND THE ANALYZER.
//
// PURE. A training session IS a hunt session (src/data/training.js), so the hunt's own surfaces show it: the hunt bar
// (widgets/hunt-topbar.js) and the analyzer (widgets/analyzer.js). They said "Training Yard 00:20" and "Monsters killed 0,
// Level XP 0, Gold 0" (lane/a-training-words, left over). Which skill and where come from the server's hunt section (its hunt
// id); every figure from the server's `training` section (src/session/training-sections.js): the run's start, the session's
// longest run, the hour's fee, the gold paid, the rate. The one thing worked out is the time left (training-sections.js runLeftOf):
// the longest run, or the hours the purse still pays when that is sooner (2026-12-20: the bar said 9 hours over gold for none).
// ════════════════════════════════════════════════════════════════════════
import { trainingOf as trainingHuntOf } from '../data/training.js';
import { huntOf } from '../session/hunt-sections.js';
import { goldOf, skillsOf } from '../session/item-sections.js';
import { trainingOf, quoteFor, runLeftOf, trainingPhrase } from '../session/training-sections.js';

/** When the run of `tr` stops by itself (training-sections.js runLeftOf), from the hero's own server sections, or null. */
export function trainingLeftOf(cs, tr, serverNowMs) {
  const skills = skillsOf(cs), sk = tr.run && skills ? skills[tr.run.skill] : null, h = huntOf(cs);
  return runLeftOf(tr, { xp: sk ? sk.xp : null, purse: goldOf(cs), paidHours: h ? h.hoursLimit : null }, serverNowMs);
}

/**
 * The hero's RUNNING training session, or null when its hunt is not a training ground or is over.
 *   { skill, place, doing: "Training Melee", at: "at the Training Yard",
 *     leftMs  until it stops by itself, its gold or its longest run first (null: no run or no figures from the server yet),
 *     feeH    the hour's fee at the yard (null at home or unsent), paid  the gold its fee rows took (null: unsent),
 *     xpH     the skill XP an hour now (the item's 200% while its hours last; null: unsent), boosted }
 * @param {object} cs  a CharacterSession (read only)
 * @param {number|null} serverNowMs
 */
export function trainingNowOf(cs, serverNowMs) {
  const h = huntOf(cs);
  const train = h && !h.ended && h.huntId ? trainingHuntOf(h.huntId) : null;
  if (!train) return null;
  const tr = trainingOf(cs);
  const run = tr && tr.run && tr.run.skill === train.skill ? tr.run : null;
  const q = run ? quoteFor(tr, run.skill) : null;
  const left = run ? trainingLeftOf(cs, tr, serverNowMs) : null;
  const leftMs = left ? left.ms : null;
  /* the skill's own rate, the server's quote (1201: each skill its own, Defense 15%; the section's top rate is the weapon skills', so it
     is never this skill's stand-in): no quote, no figure */
  const xpH = q && q.xpH !== null ? q.xpH : null;
  return Object.freeze({
    skill: train.skill, place: train.place, ...trainingPhrase(h.huntId),
    leftMs, feeH: run && run.where === 'yard' ? run.feeH : null, paid: run && run.where === 'yard' ? run.paid : null,
    xpH, boosted: !!(run && run.boosted),
  });
}
