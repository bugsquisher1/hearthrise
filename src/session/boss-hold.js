// ════════════════════════════════════════════════════════════════════════
// src/session/boss-hold.js — A BOSS'S LOOT IS SEEN BEFORE THE HUNT REPORT (Tyler 2026-12-25, the Gnawler: "give the game a second when gnawler dies
// so they can see the loot drop"). A hunt that ends with its boss's death ends in the very answer that names his loot, so the World went to town and
// the report covered it before one piece had fallen. Display only: the server's end is unchanged, and nothing here is read by an intent.
//
//   noteBossFell(cs, session, at)    the World drew the hunt `session` at wall time `at`, a boss of it dead on screen (scene.js frame().bossFell)
//   bossHoldLeft(cs, at)             how many ms more the hunt stays on screen, its report shut: SHOW_MS from the end's first look, once a session, and
//                                    only for an end the World was drawing within WATCH_MS. A hunt the player left waits for nothing, a death has its own
//                                    hold (fall-hold.js)
// ════════════════════════════════════════════════════════════════════════
import { LEAVES_ALONE } from '../data/hunt-sessions.js';
import { huntOf } from './hunt-sections.js';

export const BOSS_HOLD = Object.freeze({ WATCH_MS: 1500, SHOW_MS: 4200 });   // the pieces pop out one by one, lie, and lift away (hunt-vfx.js LOOT_FALL)

const STATE = new WeakMap();   // cs -> { session, seen, until }

export function noteBossFell(cs, session, at) {
  if (!cs || !session) return;
  const s = STATE.get(cs);
  if (s && s.session === session) s.seen = at; else STATE.set(cs, { session, seen: at, until: null });
}

export function bossHoldLeft(cs, at) {
  const s = cs ? STATE.get(cs) : null, h = s ? huntOf(cs) : null;
  if (!s || !h || !h.ended || h.sessionId !== s.session || h.endReason === 'died' || LEAVES_ALONE.includes(h.endReason)) return 0;
  if (s.until === null) s.until = at - s.seen <= BOSS_HOLD.WATCH_MS ? at + BOSS_HOLD.SHOW_MS : at;
  return Math.max(0, s.until - at);
}
