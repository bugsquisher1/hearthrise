// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hunt-sounds.js — WHICH HUNT EVENTS SOUND (src/data/sounds.js rows; when: ./sound-cues.js).
//
//   huntSoundOf(ev, r)   PURE: the sound row a timeline event plays for the viewed hero, or null
//                          dmg     a blow BY the viewed hero on a monster: its weapon's or its element's (src/data/sounds.js
//                                  blowSoundOf), or crit when it is heavy (r.heavy, which ./sound-cues.js reads with
//                                  combat-juice.js weightOf); a blow ON the viewed hero: hurt.
//                                  A status tick and a blow by someone else: none
//                          cast    Topple, All Together and Dead Center, whoever makes one; the first blow of a Give It Back; the viewed hero's Spirit Blades casts
//                          kill    a boss falls: boss; any other monster: kill; the viewed hero falls: death
//                          level   the viewed hero's Level (a skill level is a log line, no sound)
//                          rare_drop  any rare drop in the hunt (the party shares the moment)
//   cueDue(start, now, drawnAt)   PURE: whether an event sounds now: its scene drew a frame within ON_SCREEN_MS (it is on
//                        screen) and it is not more than LATE_MS behind (a catch-up replay), so a reload or a switch back never
//                        plays a burst of old blows
//   edgeOf(detail, id)   the weapon's sound that plays with a heavy blow's
//   cueSoundOf(detail)   the row of a SOUND_CUE event's detail ({ ev, at, heavy }, ./sound-cues.js huntCue) when it is due, or null
// Loaded only with the sound watch (src/shell/sound-watch.js, behind src/shell/watch-doors.js's import(), SITE-10): nothing on the
// town stage imports it. Display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { blowSoundOf, castSoundOf } from '../data/sounds.js';

/**
 * @param {object} ev  a timeline event
 * @param {{viewed: number|null, heavy: boolean, isHero: (u: number) => boolean, isBoss: (u: number) => boolean, weapon?: string|null}} r
 * @returns {string|null}
 */
export function huntSoundOf(ev, r) {
  if (!ev || !r) return null;
  const v = r.viewed;
  switch (ev.type) {
    case 'cast': return ev.how === 'maul' ? 'topple' : ev.how === 'meet' || ev.ability === 'dead_center' ? 'together' : v !== null && ev.u === v ? castSoundOf(ev.ability) : null;   // (its file holds the swing, then the blow as it lands)
    case 'dmg':
      if (ev.first && ev.ability === 'give_it_back') return 'give_back';
      if (ev.dot || ev.ability === 'dead_center' || !(ev.amount > 0) || v === null) return null;
      if (ev.u === v && !r.isHero(ev.t)) return r.heavy ? 'crit' : blowSoundOf(ev.element, r.weapon, ev.ability);
      return ev.t === v ? 'hurt' : null;
    case 'kill':
      if (v !== null && ev.t === v) return 'death';
      if (r.isHero(ev.t)) return null;
      return r.isBoss(ev.t) ? 'boss' : 'kill';
    case 'level': return ev.skill === 'level' && v !== null && ev.u === v ? 'levelup' : null;
    case 'rare_drop': return 'rare';
    default: return null;
  }
}

export const ON_SCREEN_MS = 1000;
export const LATE_MS = 400;

export function cueDue(start, now, drawnAt) {
  return Number.isFinite(start) && Number.isFinite(now) && drawnAt !== null && Number.isFinite(drawnAt)
    && now - drawnAt <= ON_SCREEN_MS && start >= now - LATE_MS;
}

/* the viewed hero's weapon: Spirit Blades are Magic by their row, and sound as blades */
const weaponOf = (read) => (read.blades ? 'spirit_blades' : read.worn && read.worn.weapon);

/** @param {{ev: object, at: {start: number, now: number, drawnAt: number|null, read?: {viewed?: number|null, worn?: {weapon?: string|null}, blades?: object|null}, isHero: (u: number) => boolean, isBoss: (u: number) => boolean}, heavy: boolean}} d */
export function cueSoundOf(d) {
  if (!d || !d.at || !cueDue(d.at.start, d.at.now, d.at.drawnAt)) return null;
  const read = d.at.read || {};
  return huntSoundOf(d.ev, { viewed: read.viewed ?? null, heavy: !!d.heavy, isHero: d.at.isHero, isBoss: d.at.isBoss, weapon: weaponOf(read) });
}

/** The weapon's own sound, heard with the heavy blow's thump: the row for a detail whose sound is crit, else null. */
export const edgeOf = (d, id) => (id === 'crit' ? blowSoundOf(d.ev.element, weaponOf(d.at.read || {}), d.ev.ability) : null);
