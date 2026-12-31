// ════════════════════════════════════════════════════════════════════════
// src/session/feature-switches.js — WHAT THE SERVER HAS SWITCHED ON FOR THIS ACCOUNT (hr_state_of `features`, 2027-03-21-feature-switches.sql).
//
// A feature nobody has yet can be on for one account. The section lists the ids of the switches on for the player signed in, the same for every hero
// they have. Display only: it decides whether a door shows; the server refuses the press behind a closed one.
// ════════════════════════════════════════════════════════════════════════
import { ATTACK_SWITCH } from '../data/foe-attacks.js';

/** Is the server's switch `id` on for this hero's account? False until the server says so. */
export function featureOn(cs, id) {
  const list = cs && typeof cs.read === 'function' ? cs.read('features') : null;
  return Array.isArray(list) && list.includes(id);
}

/** Follow one hero's envelopes (src/app/game-half.js): the Action Bar offers a condition about a boss's attack only to an account that has them. */
export const followFeatures = (cs) => cs.subscribe(() => { if (cs.read('features') !== undefined) ATTACK_SWITCH.mine = featureOn(cs, 'boss_attacks'); });
