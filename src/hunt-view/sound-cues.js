// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/sound-cues.js — THE HUNT SCENE'S SOUND CUE (which sound, and whether now: ./hunt-sounds.js).
//
//   huntCue(ev, at)   the scene's one call per new event (scene.js onEvent), at: { start, now, drawnAt, read, isHero, isBoss, kindOf } (start: a shot's landing)
//                     in the scene's clock. Raises a SOUND_CUE event on the page, { ev, at, heavy } (heavy: combat-juice.js
//                     weightOf on the target). The sound watch (src/shell/sound-watch.js) hears it and plays the row
//                     ./hunt-sounds.js cueSoundOf gives, only while the scene is on screen and never for a catch-up replay.
//                     An event, not an import: the watch, the rules, the rows and the player load behind an import() after
//                     sign-in (src/shell/watch-doors.js), off the town stage (SITE-10). Until they land a cue is silent.
// Display only: reads the scene's own reads, writes nothing (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { weightOf } from './combat-juice.js';
import { SOUND_CUE } from '../data/sound-switches.js';

/** Raises the event's cue on `page` (a test's stand-in; no page, or no events on it: nothing); returns its detail. `at.read.units`: scene-read.js, always a Map. */
export function huntCue(ev, at, page = globalThis) {
  const detail = { ev, at, heavy: weightOf(ev, at.isHero(ev.t), (at.read.units.get(ev.t) || {}).hpMax) };
  if (page.dispatchEvent) page.dispatchEvent(new page.CustomEvent(SOUND_CUE, { detail }));
  return detail;
}
