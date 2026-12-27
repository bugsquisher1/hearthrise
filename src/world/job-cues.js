// ════════════════════════════════════════════════════════════════════════
// src/world/job-cues.js — THE TOWN'S WORK, HEARD: WHICH STROKES NEAR THE HERO ON SCREEN SOUND NOW, AND WHICH PART OF TOWN IT STANDS IN.
//
//   createJobCues()        -> { stroke(job, at, serial, since), flush(ear, now, page?) }
//   stroke(...)            a tool landed (at-work.js), `since` ms ago: the stand's `serial`-th. One stroke is one sound, however many frames see it,
//                          and one first seen long after it landed (the player has only now walked up, or the page was away) is silent
//   flush([x, y], now)     once a frame, after everyone has worked: the hero's own and the nearest of the rest, quieter and more to one side the further
//                          off, each a SOUND_CUE event on the page, { job, near, pan }; and once a second { district } (null: none)
//   districtAt([x, y])     PURE: the part of town a map tile belongs to (town/plan.js DISTRICTS, a few tiles round it too), or null
// The same event as a hunt's (src/hunt-view/sound-cues.js): the sound watch hears it, and nothing here loads or knows a sound.
// Display only: reads what is drawn, writes nothing (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { SOUND_CUE } from '../data/sound-switches.js';
import { DISTRICTS, WEST } from '../data/world/town/plan.js';

/* no stroke further off than this is heard, tiles */
const HEARD = 10;
/* the stroke at the hero's own stand is always heard; everyone else's together leave this much between two, or a full smithy is a hailstorm */
const OWN = 1.5, OTHERS_MS = 320;
const LATE_MS = 160;
const DISTRICT_MS = 1000;
/* a district is heard this far outside itself, tiles: the river from its road */
const ROUND = 3;

/** @param {number[]} at @returns {string|null} */
export function districtAt([x, y]) {
  let best = null, size = Infinity;
  for (const [id, { rect: [dx, dy, w, h] }] of Object.entries(DISTRICTS)) {
    const px = x - WEST;
    if (px >= dx - ROUND && px < dx + w + ROUND && y >= dy - ROUND && y < dy + h + ROUND && w * h < size) { best = id; size = w * h; }
  }
  return best;
}

export function createJobCues() {
  const last = new Map();   // 'x,y' -> the serial of the last stroke seen at that stand
  let landed = [], told = -Infinity, other = -Infinity;
  return {
    /** @param {string} job @param {number[]} at @param {number} serial @param {number} since */
    stroke(job, at, serial, since) {
      const key = job + ':' + at[0] + ',' + at[1];
      if (last.get(key) === serial) return;
      last.set(key, serial);
      if (since < LATE_MS) landed.push([job, at]);
    },
    /** @param {number[]|undefined} ear @param {number} [now] @param {any} [page] */
    flush(ear, now = 0, page = globalThis) {
      const heard = landed;
      if (heard.length) landed = [];
      if (!ear || !page.dispatchEvent) return;
      const tell = (detail) => page.dispatchEvent(new page.CustomEvent(SOUND_CUE, { detail }));
      if (now < told) told = other = -Infinity;   // another clock
      const near = heard.map(([job, at]) => ({ far: Math.hypot(at[0] - ear[0], at[1] - ear[1]), job, near: Math.max(0, 1 - Math.hypot(at[0] - ear[0], at[1] - ear[1]) / HEARD) ** 2, pan: Math.max(-1, Math.min(1, (at[0] - ear[0]) / HEARD)) * 0.8 }))
        .filter((c) => c.near > 0).sort((a, b) => a.far - b.far);
      for (const { far, ...c } of near) {
        if (far > OWN) { if (now - other < OTHERS_MS) continue; other = now; }
        tell(c);
      }
      if (now - told >= DISTRICT_MS) { told = now; tell({ district: districtAt(ear) }); }
    },
  };
}
