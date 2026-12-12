// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/sound-cues.js — WHICH HUNT EVENTS SOUND, AND WHEN (src/data/sounds.js, src/render/sound.js).
//
//   huntSoundOf(ev, r)   PURE: the sound row a timeline event plays for the viewed hero, or null
//                          dmg     a blow BY the viewed hero on a monster: hit, or crit when it is heavy (combat-juice.js
//                                  weightOf); a blow ON the viewed hero: hit. A status tick and a blow by someone else: none
//                          kill    a boss falls: boss; any other monster: kill; the viewed hero falls: death
//                          level   the viewed hero's Level (a skill level is a log line, no sound)
//                          rare_drop  any rare drop in the hunt (the party shares the moment)
//   huntCue(ev, at)      the scene's one call per new event (scene.js onEvent): plays its sound on the blow's own instant,
//                        and only while this scene is on screen (drawn within ON_SCREEN_MS) and the event is not a catch-up
//                        replay (more than LATE_MS behind), so a reload or a switch back never plays a burst of old blows.
//                        at: { start, now, drawnAt, read, isHero, isBoss } in the scene's clock.
// Display only: reads the scene's own reads, writes nothing (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { weightOf } from './combat-juice.js';
import { playSound } from '../render/sound.js';

export const ON_SCREEN_MS = 1000;
export const LATE_MS = 400;

/**
 * @param {object} ev  a timeline event
 * @param {{viewed: number|null, isHero: (u: number) => boolean, isBoss: (u: number) => boolean, hpMaxOf: (u: number) => number|undefined}} r
 * @returns {string|null}
 */
export function huntSoundOf(ev, r) {
  if (!ev || !r) return null;
  const v = r.viewed;
  switch (ev.type) {
    case 'dmg':
      if (ev.dot || !(ev.amount > 0) || v === null) return null;
      if (ev.u === v && !r.isHero(ev.t)) return weightOf(ev.amount, r.hpMaxOf(ev.t)) ? 'crit' : 'hit';
      return ev.t === v ? 'hit' : null;
    case 'kill':
      if (v !== null && ev.t === v) return 'death';
      if (r.isHero(ev.t)) return null;
      return r.isBoss(ev.t) ? 'boss' : 'kill';
    case 'level': return ev.skill === 'level' && v !== null && ev.u === v ? 'levelup' : null;
    case 'rare_drop': return 'rare';
    default: return null;
  }
}

/** Whether an event at `start` sounds now: the scene drew a frame within ON_SCREEN_MS and the event is not LATE_MS behind. */
export function cueDue(start, now, drawnAt) {
  return Number.isFinite(start) && Number.isFinite(now) && drawnAt !== null && Number.isFinite(drawnAt)
    && now - drawnAt <= ON_SCREEN_MS && start >= now - LATE_MS;
}

export function huntCue(ev, at) {
  if (!at || !cueDue(at.start, at.now, at.drawnAt)) return null;
  const read = at.read || {};
  const units = read.units instanceof Map ? read.units : new Map();
  const id = huntSoundOf(ev, { viewed: read.viewed ?? null, isHero: at.isHero, isBoss: at.isBoss, hpMaxOf: (u) => (units.get(u) || {}).hpMax });
  if (id) playSound(id, at.start - at.now);
  return id;
}
