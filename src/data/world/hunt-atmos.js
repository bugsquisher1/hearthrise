// ════════════════════════════════════════════════════════════════════════
// src/data/world/hunt-atmos.js — A HUNTING GROUND'S AIR (lane/hunt-atmosphere 2026-12-06, display only).
//
// One row per hunt map id. src/world/core/hunt-atmos.js lays it once per map and draws it every frame as whole art
// pixels in palette tones (--world-atmos-* in tokens.css, each an hr-world-56-v2 entry): no alpha, no blur. Density is
// a 4 x 4 ordered dither (n of 16 pixels set), so a glow steps the way the light pools do. No wall shade: the painted grounds carry their own wall
// lip and shadow, and a dithered band over them read as a dotted rule (lane/hunt-atmosphere, reviewed at 1280 x 720).
//   still    the materials that take a shimmer: a short highlight dash that slides 1 px a beat on about one cell in `every`
//   flicker  each light of these tints (the map's lights, from its props: src/data/world/terrain.js LIGHTS) breathes a
//            dithered halo ring between two radii, each on its own hashed beat, so no two torches flicker in step
//   motes    dust or pollen: `n` per 100 open cells, drifting `rise` art px a beat; `lit` keeps them inside a light's pool
//            (dust in torchlight; dark air shows none)
//   drips    off a wall's foot: a drop falls `fall` art px and splashes, from one in `every` wall-foot cells
//   glints   eyes in the dark: a pair of 1 px glints that open for `open` beats in `every`, on the wall foot of a dark cell
//            (never inside a light's pool)
// `beatMs` is the one clock every piece turns on (ambient-life's 8 fps divides it), so a frame where several move is one paint.
// A ground with no row has no air. A new ground is a row here.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (o) => Object.freeze(o);

export const ATMOS_BEAT_MS = 250;

export const HUNT_ATMOS = Object.freeze({
  /* the Sewer: torch smoke and damp. Dust in the torchlight, the channel's sheen, drips off the walls into the sewage, rats' eyes */
  millrace_sewer: row({
    still: row({ on: Object.freeze(['sewage']), every: 3 }),
    flicker: row({ tints: Object.freeze(['torch', 'brazier']) }),
    motes: row({ tone: 'mote', n: 3, rise: 1, lit: true }),
    drips: row({ every: 4, fall: 10 }),
    glints: row({ every: 40, open: 2 }),
  }),
  mill_cellar: row({
    flicker: row({ tints: Object.freeze(['torch', 'brazier']) }),
    motes: row({ tone: 'mote', n: 3, rise: 1, lit: true }),
    glints: row({ every: 50, open: 2 }),
  }),
  coppercap_warrens: row({
    flicker: row({ tints: Object.freeze(['torch', 'brazier']) }),
    motes: row({ tone: 'mote', n: 2, rise: 1, lit: true }),
  }),
  /* the forests by day: pollen drifting in the open air, no shade bands (the trees cast their own) */
  meadowbrook_thicket: row({ motes: row({ tone: 'pollen', n: 2, rise: 1, lit: false }) }),
  mosslight_glade: row({ motes: row({ tone: 'pollen', n: 2, rise: 1, lit: false }) }),
});
