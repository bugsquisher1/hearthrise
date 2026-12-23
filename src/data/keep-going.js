// ════════════════════════════════════════════════════════════════════════
// src/data/keep-going.js — KEEP GOING: THE CARRY ON PRESS GIVEN IN ADVANCE.
//
// Tyler 2026-12-07 (rulings of record, KEEP GOING SWITCH): "a per-party/hero 'Keep going' toggle, OFF by default; when on, a hunt that
// ends moves on to the next recommended ground with no press (the switch is the press given in advance, stored server-side)."
// It is a company line (src/data/company-lines.js `keep_going`, 1051-company-start.sql company_plans): set once for the account,
// because Carry on is the account's press. While it is on, a hero whose hunt ENDS ON ITS OWN for one of KEEP_GOING.ends is sent back
// out by the server (one minute later at most, after its walk home) through the one Carry on press (hr_carry_on): its loot plan, Storage
// first, Tamsin, the ground's Setup, then the door every start uses. Where it goes is the end card's own forward press: the Next
// ground the Hunts list recommends off the ground it left (src/shell/hunt-list.js nextGroundFrom over adviceOf), else the same ground.
//
// WHAT IT NEVER OVERRIDES: the hunting day (stamina), a death, the play cap, the player's own hours limit, gold that has run out, a
// Leave, a boss room, the Tower or a training session. Those ends are not in KEEP_GOING.ends, and a start the door refuses (no stamina,
// the play cap, a ground outgrown with no next) leaves the hero doing what "When the hunt ends" says, exactly as with the switch off.
//
//   ends        the automatic ends (hunt-sessions.js END_ORDER, each one RESUME_AFTER_END) a party can fix itself: a ground outgrown
//               (moves on), a supply line set to leave when empty (Storage tops it up), a full bag (the loot plan runs first), the
//               hero's own stop rule (the same restock)
//   follows     a party end (THE PARTY'S ONE RULE, 1093-party-rule.sql: All come home): such a hero keeps going only beside an own hero
//               of the same party whose own end keeps going, so a company that came home together goes out together
//   minHuntMin  a hunt shorter than this does not go out again to the SAME ground: it would end the same way at once (a bag with
//               no loot plan, a supply line Storage cannot fill). A move to the next ground has no floor
//
// The server's copy is generated (tools/gen-keep-going.mjs -> hr_keep_going_ends, hr_keep_going_rule; tests/keep-going.mjs holds it).
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { END_ORDER, RESUME_AFTER_END } from './hunt-sessions.js';

export const KEEP_GOING = Object.freeze({
  ends: Object.freeze(['outgrown', 'heals_out', 'ammo_out', 'runes_out', 'bag_full', 'rule']),
  follows: Object.freeze(['party_member_left']),
  minHuntMin: 10,
});

/* THE ENDS IT MAY NEVER CARRY ON AFTER, whatever a future edit puts in the list: the hunting day, a death and its party twin, the
   player's own clock and hand, gold gone, the rooms and the climb, a hero that cannot fight, the kill switch. */
export const NEVER_KEEP_GOING = Object.freeze(['died', 'fell_back', 'boss_felled', 'party_member_died', 'gold_out', 'gold_reserve', 'stamina', 'target_level', 'hours',
  'boss_time', 'floor_time', 'left', 'changed', 'no_fight', 'no_kills', 'server']);

/** The list's problems, [] when it holds. Pure. */
export function validateKeepGoing(k = KEEP_GOING, order = END_ORDER, resumes = RESUME_AFTER_END) {
  const bad = [];
  for (const e of [...k.ends, ...k.follows]) {
    if (!order.includes(e)) bad.push(e + ' is no END_ORDER reason');
    if (!resumes.includes(e)) bad.push(e + ' is not an automatic end (RESUME_AFTER_END)');
    if (NEVER_KEEP_GOING.includes(e)) bad.push(e + ' may never keep going');
  }
  if (new Set([...k.ends, ...k.follows]).size !== k.ends.length + k.follows.length) bad.push('a reason is listed twice');
  if (!k.ends.length) bad.push('no end keeps going');
  if (!Number.isInteger(k.minHuntMin) || k.minHuntMin < 1 || k.minHuntMin > 120) bad.push('minHuntMin ' + k.minHuntMin + ' is not 1 to 120 minutes');
  return bad;
}
