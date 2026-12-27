// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/at-work.js — WHAT A HERO AT WORK FACES, AND WHAT ONE IN TRAINING STRIKES (src/world/at-work.js, display only).
//
// Tyler 2026-12-26: "people need to not face the camera while they're doing jobs". A hero at work faces the nearest of its station's own
// things (stations.js `props`: a tree, a rock, a forge, a fire), one north of it or level with it first. A station whose work is not one of
// its props says so here:
//   way      every stand faces this way: the river east of its bank, a plot north of its row
//   ways     the stands take these in turn, west to east: a fisher on the shore looks along the water, never at the camera
//   toward   the things it works on, [x, y]
// STRIKES: a station whose heroes swing: `everyMs` between two swings, `reachMs` from the blow to the target's shake for each tile between,
// `sound` what the blow sounds like (src/data/sounds.js `job_...`, heard through src/world/job-cues.js).
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { STATION_BY_ID } from '../stations.js';

const DUMMIES = STATION_BY_ID.training_yard.props.map((p) => Object.freeze([p.x, p.y]));

export const FACES = Object.freeze({
  river_bank: Object.freeze({ way: 'e' }),
  farm: Object.freeze({ way: 'n' }),
  shore: Object.freeze({ ways: Object.freeze(['e', 'w']) }),
  square_benches: Object.freeze({ ways: Object.freeze(['e', 'w']) }),   // the overflow of a full town
  training_runes: Object.freeze({ toward: Object.freeze(DUMMIES) }),
});

export const STRIKES = Object.freeze({
  training_yard: Object.freeze({ sound: 'dummy', everyMs: 2400, reachMs: 0 }),
  training_range: Object.freeze({ sound: 'butt', everyMs: 3000, reachMs: 40 }),
  training_runes: Object.freeze({ sound: 'spell', everyMs: 3000, reachMs: 50 }),
});
/* the frame of an attack clip the blow lands on when its clip names none (src/hunt-view/clip-hook.js CLIP_RULES.hitFrame) */
export const BLOW_FRAME = 3;
