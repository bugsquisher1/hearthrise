// ════════════════════════════════════════════════════════════════════════
// src/net/hero-readers.js — THE HERO SECTIONS TELEMETRY READS.
//
// src/net/observability.js reports hunts, the funnel and hangs off a hero's server projection through these readers.
// They pull the session's whole graph, so observability does not import them: boot.js hands this object in with the
// game half (src/app/game-half.js) before it opens any hero (lane b-first-load 2026-11-13: the sign-in screen loads
// without them).
// ════════════════════════════════════════════════════════════════════════

import { partyOf, huntOf } from '../session/hunt-sections.js';
import { levelOf } from '../session/character-sections.js';
import { endedSessionOf } from '../hunt-view/summary-model.js';

/**
 * The Levels to tell of a hero now at `level`, each once over reloads and tabs (level_reached). This browser keeps the highest it told, by account and slot, with
 * the hero's name: a new hero in the slot starts over, and so does one back at Level 1, as a death takes one Level at most. `from`: the Level a page last saw,
 * or null, and then none is told.
 */
export function levelsToTell(win, uid, cs, level, from) {
  const key = 'hr-levels:' + uid, name = cs.read('name') || '', out = [];
  const store = win.HearthriseStorage, kept = store && store.getJSON(key), all = kept && typeof kept === 'object' ? kept : {};   // a browser that keeps nothing: the store holds it for this page
  const was = all[cs.slot], top = was && was[0] === name && !(level === 1 && was[1] > 2) ? was[1] : 0;
  if (from !== null) for (let n = Math.max(from, top) + 1; n <= level; n++) out.push(n);
  if (level > top || !was) {
    all[cs.slot] = [name, level];
    if (store) store.setJSON(key, all);
  }
  return out;
}

export const HERO_READERS = Object.freeze({ partyOf, huntOf, levelOf, endedSessionOf, levelsToTell });
