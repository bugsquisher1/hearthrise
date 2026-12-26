// ════════════════════════════════════════════════════════════════════════
// src/data/world/farms.js — THE GROUND OF THE FARM ITS THIEVES BURNED: Wickstead's lanes, fields and yards (src/world/core/ground-paint.js draws them,
// from the town's own textures).
//
// Drawn only: what blocks a step is the map's grid. Map tiles, fractions allowed. Every yard has its own ground, so a player knows which one this is:
//   the Rick Yard a mown field, the Granary a swept dirt yard, the Barn dirt and spilled straw, the Orchard long grass, the Burned House cinders,
//   the Cart Shed a rutted gravel yard. `calm`: the middle of each, where a party fights.
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { STREET_TEXTURES } from './town/streets.js';

const lane = (of, w, ...pts) => Object.freeze({ of, w, pts: Object.freeze(pts) });
const patch = (rect, round = 1.5, of) => Object.freeze(of ? { of, rect: Object.freeze(rect), round } : { rect: Object.freeze(rect), round });

/** The one color of a hunting ground's sheet that the painter lays its ground over. */
export const OPEN_HEX = '#4a5a2a';
const OPEN = 0xff2a5a4a;   // the same, as a canvas holds it (0xAABBGGRR)

export const WICKSTEAD_GROUND = Object.freeze({
  textures: STREET_TEXTURES,
  open: OPEN,
  water: Object.freeze(['brook', 'planks']),
  /* late in the year: the grass gone dry */
  hues: Object.freeze({
    grass: Object.freeze({ '#16241a': '#1f3322', '#1f3322': '#2c4a2c', '#2c4a2c': '#4a5a2a', '#3d6234': '#4a5a2a', '#4a5a2a': '#3d6234', '#557a3e': '#6b7a38', '#6b7a38': '#8a6440', '#73944c': '#a88457' }),
    /* ...and the yards trodden pale, so a brown rat reads on them */
    dirt: Object.freeze({ '#8a6440': '#a88457', '#6e4c30': '#8a6440', '#553a26': '#6e4c30', '#4a2e18': '#553a26', '#3d2a1d': '#553a26', '#a88457': '#c49a5c' }) }),
  roads: Object.freeze([
    /* in from the Thicket road, up to the Granary and over the footbridge */
    lane('dirt', 2, [-2, 20.4], [4, 20.6]), lane('dirt', 1.2, [4, 20.6], [8.6, 20.8]), lane('dirt', 1.8, [13.8, 13.6], [13.4, 9.4], [18, 8.8], [28, 8.6]),
    lane('dirt', 1.8, [32, 8.6], [40, 8.4], [47, 9.4], [48.6, 14], [51.8, 18]), lane('dirt', 1.6, [51.8, 18], [52, 22], [48.4, 25.6], [48.4, 30]),
    lane('dirt', 2, [46, 33], [38, 31.8], [32, 31.4]), lane('dirt', 2, [28, 31.4], [21, 31.6], [14, 33]), lane('dirt', 1.8, [11.4, 25], [11.6, 29], [13, 32]),
  ]),
  yards: Object.freeze([
    patch([7, 3.2, 14, 4.6], 2, 'dirt'), patch([38, 4, 15, 5], 2, 'dirt'), patch([7, 30.4, 13, 5.6], 2, 'dirt'), patch([13.6, 28.6, 6, 2.2], 1, 'gravel'),
  ]),
  stubble: Object.freeze([patch([6.4, 13.2, 15.2, 5.2], 0.5), patch([6.4, 22.6, 15.2, 3], 0.5)]),
  ash: Object.freeze([patch([37.4, 30, 16.4, 7.2], 2.5)]),
  plots: Object.freeze([]),
  calm: Object.freeze([patch([9, 15.4, 10.6, 8], 3), patch([8.4, 3.6, 11, 4.4], 2), patch([40, 4.4, 11.6, 5], 2), patch([42.4, 17, 12, 7], 3), patch([40, 30.6, 11, 5.6], 2.5), patch([8, 30.6, 10.6, 5.6], 2.5)]),
});
