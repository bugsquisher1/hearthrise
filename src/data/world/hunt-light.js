// ════════════════════════════════════════════════════════════════════════
// src/data/world/hunt-light.js — A HUNTING GROUND'S LIGHT (lane/camera-light 2026-12-07, display only).
//
// Tyler's visual program #2 (2026-12-06): "less about adding things, more about making the existing things feel alive".
// One row per hunt map id; src/world/core/hunt-light.js reads it and the canvas backend draws it. Every piece is whole
// art pixels: an ambient multiply tone, a flat shadow mask, flat steps of --world-void. No blur, no gradient.
//   ambient  the --world-light-<ambient> token multiplied over the frame in place of the map's light kind: a darker
//            ground makes its torches' pools (terrain.js LIGHTS) read as pools
//   shadow   the drop shadows' strength on this ground (in place of --world-shadow-alpha): a dim floor needs a deeper contact
//   rim      the banded vignette: `at` are the elliptic distances from the World's middle (1 = the edge of the uncovered
//            World's half-size) where each band starts, `n` its darkness (of 16) laid over the bands inside it. Flat steps on
//            whole art px, like the torches' pools: a hard-edged band, never a gradient
// A ground with no row keeps its map's light kind and the outdoor vignette. A new ground is a row here.
//
// EDGE_VEIL (every hunt): the ground drawn past the map (canvas-backend.js edgeFill) fades to --world-void over `tiles`
// tiles in flat steps (`cap` of 16 at most, so the ground past it still reads), its start ragged by up to `rag` art px in
// `run`-px steps along the edge: no hard line where the map ends.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (o) => Object.freeze(o);

export const HUNT_LIGHT = Object.freeze({
  /* the Sewer: dark brick and damp, lit only where a torch burns; the corners fall away into the dark */
  millrace_sewer: row({
    ambient: 'sewer',
    shadow: 0.55,
    rim: row({ at: Object.freeze([0.8, 1.0, 1.2]), n: Object.freeze([2, 2, 3]) }),
  }),
});

export const EDGE_VEIL = row({ tiles: 3, rag: 10, run: 4, cap: 12 });
