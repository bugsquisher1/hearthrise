// ════════════════════════════════════════════════════════════════════════
// src/session/boss-hold.js — A BOSS'S LOOT IS SEEN BEFORE THE HUNT REPORT (Tyler 2026-12-25, the Gnawler: "give the game a second when gnawler dies
// so they can see the loot drop"). A hunt that ends with its boss's death ends in the very answer that names his loot, so the World went to town and
// the report covered it before one piece had fallen. Display only: the server's end is unchanged, and nothing here is read by an intent.
//
//   noteBossFell(cs, session, at, late)    the World drew the hunt `session` at wall time `at`, a boss of it dead on screen (scene.js frame().bossFell), his
//                                    loot `late` ms behind his fall (Captain Hask breaks up first: src/data/boss-look.js)
//   bossHoldLeft(cs, at)             how many ms more the hunt stays on screen, its report shut: SHOW_MS from his fall and END_MS from the end's first look, whichever
//                                    is later, once a session, and only for an end the World was drawing within WATCH_MS. A hunt the player left waits for nothing, a death has its own
//                                    hold (fall-hold.js)
//   reportWaits(cs, at)              is the Hunt Report's own press put away: from his fall, on a ground that ends with it, until the hold is over (reviewed 2026-12-31:
//                                    Report pressed over his loot put the card of his first fall behind the report)
//   noteBossCard(cs, up)             the card of his first fall stands over the World, or is closed (src/shell/boss-reports.js)
//   bossEnding(cs, at)               is it held, his card up, or its report about to open: the first steps say nothing then (coach-pages.js)
// ════════════════════════════════════════════════════════════════════════
import { LEAVES_ALONE } from '../data/hunt-sessions.js';
import { groundOfHunt } from '../data/hunt-grounds.js';
import { huntOf } from './hunt-sections.js';

/* SHOW_MS holds his fall, the answer that names the loot, and the pieces popping out, lying and lifting away (hunt-vfx.js LOOT_FALL) */
export const BOSS_HOLD = Object.freeze({ WATCH_MS: 1500, SHOW_MS: 4500, END_MS: 1500, OPENS_MS: 1500 });

const STATE = new WeakMap();   // cs -> { session, seen, until }

export function noteBossFell(cs, session, at, late = 0) {
  if (!cs || !session) return;
  const s = STATE.get(cs);
  if (s && s.session === session) s.seen = at; else STATE.set(cs, { session, first: at + late, seen: at, until: null });
}

export function bossHoldLeft(cs, at) {
  const s = cs ? STATE.get(cs) : null, h = s ? huntOf(cs) : null;
  if (!s || !h || !h.ended || h.sessionId !== s.session || h.endReason === 'died' || LEAVES_ALONE.includes(h.endReason)) return 0;
  if (s.until === null) s.until = at - s.seen <= BOSS_HOLD.WATCH_MS ? Math.max(s.first + BOSS_HOLD.SHOW_MS, at + BOSS_HOLD.END_MS) : at;
  return Math.max(0, s.until - at);
}

export function reportWaits(cs, at) {
  const s = cs ? STATE.get(cs) : null, h = s ? huntOf(cs) : null;
  if (!h || h.sessionId !== s.session) return false;
  return h.ended ? bossHoldLeft(cs, at) > 0 : (groundOfHunt(h.huntId) || {}).rooms === true && at - s.first < BOSS_HOLD.SHOW_MS;
}

const CARDS = new WeakSet();   // the heroes whose screen a first fall's card stands on
export function noteBossCard(cs, up) { if (cs && !up) CARDS.delete(cs); else if (cs) CARDS.add(cs); }

/** Is his end still being shown, or its report about to open (OPENS_MS)? The next step waits: its page stood over his loot for a second. */
export function bossEnding(cs, at) {
  if (bossHoldLeft(cs, at) > 0 || (cs && CARDS.has(cs))) return true;
  const s = cs ? STATE.get(cs) : null;
  return !!s && s.until !== null && at - s.until < BOSS_HOLD.OPENS_MS;
}
