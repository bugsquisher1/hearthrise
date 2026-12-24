// src/hunt-view/pulls.js - WHICH STEPS WERE A PULL (the Chain Scythe, src/core/hunt/drag.js). The track says only that a monster stood on
// another tile; its `pulled` status at the same instant says it was dragged there. Such a step is drawn as a quick slide (timeline.js T17),
// never as a walk of several tiles at the monster's own pace. Pure, display only.
import { REAP_LOOK } from '../world/core/reap-marks.js';

/** Marks, in place, each step of `track` that a pull in `events` made: its `pull`, and the slide's own `dur`. A step the monster took on its own feet
    in the same instant is dropped: the timeline keeps one step per unit and instant (T2), and where it ended is where the chain left it. */
export function markPulls(track, events) {
  const at = new Set(events.filter((e) => e.type === 'status_on' && e.status === 'pulled').map((e) => e.t + ':' + e.atMs));
  for (let i = track.length - 1; at.size && i >= 0; i--) {
    const s = track[i], k = s.u + ':' + s.atMs;
    if (!at.has(k)) continue;
    if (track.some((o, j) => j > i && o.pull && o.u === s.u && o.atMs === s.atMs)) track.splice(i, 1);
    else { s.pull = true; s.dur = REAP_LOOK.slideMs; }
  }
}
