// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hunt-sounds.js — WHICH HUNT EVENTS SOUND (src/data/sounds.js rows; when: ./sound-cues.js).
//
//   huntSoundOf(ev, r)   PURE: the sound row a timeline event plays for the viewed hero, or null
//                          dmg     a blow BY the viewed hero on a monster: its weapon's or its element's (src/data/sounds.js
//                                  blowSoundOf), or crit when it is heavy (r.heavy, which ./sound-cues.js reads with
//                                  combat-juice.js weightOf); a blow ON the viewed hero: hurt.
//                                  A status tick and a blow by someone else: none
//                          cast    Topple and All Together, whoever makes one; the first blow of a Give It Back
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
import { blowSoundOf } from '../data/sounds.js';

/* a Talent Tree's big move by how its cast is drawn (big-moves.js, ultimate-fx.js) */
const MOVE_SOUND = Object.freeze({ maul: 'topple', meet: 'together', cover: 'behind_me', dry: 'bleed_dry', pour: 'let_go', slam: 'dead_weight', ram: 'ram', pierce: 'straight_through', ride: 'ride', keg: 'keg_set', plant: 'scarecrow' });
/* ...and one that throws nothing, by its name */
const CAST_SOUND = Object.freeze({ white_out: 'white_out', turned_to_a_toad: 'toad', twice_the_size: 'giant', reflection: 'mirror', sentry_turret: 'crossbow_set', crossed_out: 'crossed', back_from_the_page: 'page', hammerfall: 'hammerfall', let_fly: 'let_it_fly', short_fuse: 'fuses_lit', breaking_wave: 'breaking_wave', living_flame: 'flame_up', bowled_over: 'bowled_over', tear_loose: 'pin_down', loose_binding: 'unbound' });

/**
 * @param {object} ev  a timeline event
 * @param {{viewed: number|null, heavy: boolean, isHero: (u: number) => boolean, isBoss: (u: number) => boolean, weapon?: string|null}} r
 * @returns {string|null}
 */
export function huntSoundOf(ev, r) {
  if (!ev || !r) return null;
  const v = r.viewed;
  switch (ev.type) {
    case 'cast': return CAST_SOUND[ev.ability] || MOVE_SOUND[ev.how] || null;   // (its file holds the swing, then the blow as it lands)
    case 'dmg':
      if (ev.first && ev.ability === 'give_it_back') return 'give_back';
      if (ev.ability === 'thrown_back') return 'turned_back';
      if (ev.saved === 'not_yet') return 'not_yet';
      if (ev.dot || !(ev.amount > 0) || v === null) return null;
      if (ev.u === v && !r.isHero(ev.t)) return r.heavy ? 'crit' : blowSoundOf(ev.element, r.weapon);
      return ev.t === v ? 'hurt' : null;
    case 'kill':
      if (v !== null && ev.t === v) return 'death';
      if (r.isHero(ev.t)) return null;
      return r.isBoss(ev.t) ? 'boss' : 'kill';
    case 'status_off': return ev.status === 'fused' ? 'fuse_blow' : ev.status === 'keg' || ev.status === 'scarecrow' ? 'keg_blow' : null;
    case 'status_on': return ev.status === 'living_flame' && Number.isInteger(ev.from) ? 'flame_jump' : ev.status === 'not_yet' || ev.status === 'supper' ? ev.status : null;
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

/** @param {{ev: object, at: {start: number, now: number, drawnAt: number|null, read?: {viewed?: number|null, worn?: {weapon?: string|null}}, isHero: (u: number) => boolean, isBoss: (u: number) => boolean}, heavy: boolean}} d */
export function cueSoundOf(d) {
  if (!d || !d.at || !cueDue(d.at.start, d.at.now, d.at.drawnAt)) return null;
  const read = d.at.read || {};
  return huntSoundOf(d.ev, { viewed: read.viewed ?? null, heavy: !!d.heavy, isHero: d.at.isHero, isBoss: d.at.isBoss, weapon: read.worn && read.worn.weapon });
}

/** The weapon's own sound, heard with the heavy blow's thump: the row for a detail whose sound is crit, else null. */
export const edgeOf = (d, id) => (id === 'crit' ? blowSoundOf(d.ev.element, ((d.at.read || {}).worn || {}).weapon) : null);
