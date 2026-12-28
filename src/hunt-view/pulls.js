// src/hunt-view/pulls.js - WHICH STEPS WERE A PULL (the Chain Scythe, src/core/hunt/drag.js). The track says only that a monster stood on
// another tile; its `pulled` status at the same instant says it was dragged there. Such a step is drawn as a quick slide (timeline.js T17),
// never as a walk of several tiles at the monster's own pace. A HOOK (Far Hook) moves the hero instead: its cast at the same instant says so, and the
// tiles between tell it from a step on foot: more than one, or one that brought it beside the monster it threw at. Pure, display only.
import { ABILITIES } from '../data/abilities.js';
import { PULL_SLIDE_MS } from '../data/world/motion.js';
import { bigSteps, holdBlows, washMs } from './big-moves.js';
import { holdBlades } from './blade-dance.js';

/** Marks, in place, each step of `track` that a pull in `events` made: its `pull`, and the slide's own `dur`. A step the monster took on its own feet
    in the same instant is dropped: the timeline keeps one step per unit and instant (T2), and where it ended is where the chain left it.
    `stood`: unit -> { x, y }, where each stood before this track. A leap's, a gather's and a wave's steps are timed, and their blows held, by big-moves.js. */
export function markPulls(track, events, stood) {
  const big = bigSteps(events);
  const at = new Set(events.filter((e) => e.type === 'status_on' && e.status === 'pulled').map((e) => e.t + ':' + e.atMs));
  const threw = new Map(events.filter((e) => e.type === 'cast' && ABILITIES[e.ability] && ABILITIES[e.ability].hooks).map((e) => [e.u + ':' + e.atMs, e.t]));
  const off = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  /* where unit `u` stood as the step track[i] was made: its last step before it, else where it stood before this track */
  const before = (u, i) => { let j = i - 1; while (j >= 0 && track[j].u !== u) j--; return j >= 0 ? track[j] : stood && stood.get(u); };
  for (let i = 0; threw.size && i < track.length; i++) {
    const s = track[i], k = s.u + ':' + s.atMs;
    if (!threw.has(k)) continue;
    const was = before(s.u, i), foe = before(threw.get(k), i);
    if (was && (off(s, was) > 1 || (foe && off(was, foe) > 1 && off(s, foe) <= 1))) at.add(k);
  }
  for (const s of track) if (big.has(s.u + ':' + s.atMs)) at.add(s.u + ':' + s.atMs);
  const rose = new Map();   // 'unit:instant' -> where what a wave carries off stood when it was cast: the wave takes it up from there
  for (let i = track.length - 1; at.size && i >= 0; i--) {
    const s = track[i], k = s.u + ':' + s.atMs;
    if (!at.has(k)) continue;
    if (track.some((o, j) => j > i && o.pull && o.u === s.u && o.atMs === s.atMs)) track.splice(i, 1);
    else {
      const { rides, ...how } = big.get(k) || {}, was = rides && before(s.u, i), by = was && before(rides.u, i);
      Object.assign(s, { pull: true, dur: PULL_SLIDE_MS }, how, by ? { wait: washMs(rides, by, was) } : null);
      if (was) rose.set(k, was);
    }
  }
  /* where unit `u` stands at `atMs`: a batch runs on for seconds after a cast, and its last step is not where the cast found anyone */
  const at0 = (u, atMs) => { if (rose.has(u + ':' + atMs)) return rose.get(u + ':' + atMs); let j = track.length - 1; while (j >= 0 && (track[j].u !== u || track[j].atMs > atMs)) j--; return j >= 0 ? track[j] : stood && stood.get(u); };
  holdBlows(events, at0); holdBlades(events);
}
