// src/hunt-view/pulls.js - WHICH STEPS WERE A PULL (the Chain Scythe, src/core/hunt/drag.js). The track says only that a monster stood on
// another tile; its `pulled` status at the same instant says it was dragged there. Such a step is drawn as a quick slide (timeline.js T17),
// never as a walk of several tiles at the monster's own pace. A HOOK (Far Hook) moves the hero instead: its cast at the same instant says so, and the
// tiles between tell it from a step on foot. Pure, display only.
import { ABILITIES } from '../data/abilities.js';
import { PULL_SLIDE_MS } from '../data/world/motion.js';

/** Marks, in place, each step of `track` that a pull in `events` made: its `pull`, and the slide's own `dur`. A step the monster took on its own feet
    in the same instant is dropped: the timeline keeps one step per unit and instant (T2), and where it ended is where the chain left it.
    `stood`: unit -> { x, y }, where each stood before this track. */
export function markPulls(track, events, stood) {
  const at = new Set(events.filter((e) => e.type === 'status_on' && e.status === 'pulled').map((e) => e.t + ':' + e.atMs));
  const threw = new Set(events.filter((e) => e.type === 'cast' && ABILITIES[e.ability] && ABILITIES[e.ability].hooks).map((e) => e.u + ':' + e.atMs));
  for (let i = 0; threw.size && i < track.length; i++) {
    const s = track[i], k = s.u + ':' + s.atMs;
    let j = i - 1;
    while (j >= 0 && track[j].u !== s.u) j--;
    const was = j >= 0 ? track[j] : stood && stood.get(s.u);
    if (threw.has(k) && was && Math.max(Math.abs(s.x - was.x), Math.abs(s.y - was.y)) > 1) at.add(k);
  }
  for (let i = track.length - 1; at.size && i >= 0; i--) {
    const s = track[i], k = s.u + ':' + s.atMs;
    if (!at.has(k)) continue;
    if (track.some((o, j) => j > i && o.pull && o.u === s.u && o.atMs === s.atMs)) track.splice(i, 1);
    else { s.pull = true; s.dur = PULL_SLIDE_MS; }
  }
}
