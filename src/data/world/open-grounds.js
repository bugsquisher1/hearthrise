// ════════════════════════════════════════════════════════════════════════
// src/data/world/open-grounds.js — THE GROUND OF THE OPEN HUNTING GROUNDS: fields, forest floor, moss and lanes (src/world/core/ground-paint.js draws them
// from the town's own textures; tools/world-art/wood-ground.mjs draws the woods round them).
//
// Drawn only: what blocks a step is the map's grid. Map tiles, fractions allowed. Every ground has its own floor, so a player knows the place at a glance.
// `calm`: the middle of each pocket, where a party fights: its ground is drawn soft, so the party and the pack read.
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { STREET_TEXTURES } from './town/streets.js';

const lane = (of, w, ...pts) => Object.freeze({ of, w, pts: Object.freeze(pts) });
const patch = (rect, round = 1.5, of) => Object.freeze(of ? { of, rect: Object.freeze(rect), round } : { rect: Object.freeze(rect), round });

/** The one color of a hunting ground's sheet that the painter lays its ground over. */
export const OPEN_HEX = '#4a5a2a';
const OPEN = 0xff2a5a4a;   // the same, as a canvas holds it (0xAABBGGRR)

const MOLD = Object.freeze(['#231d1f', '#2f2723', '#3d2a1d', '#553a26', '#7a4f26']), MOSS_LIGHT = Object.freeze(['#1f3322', '#2c4a2c', '#2e4a52', '#4f7a80', '#86b4b4']);

/* The Mosslight Glade: a wet hollow at the head of the brook, its grass blue-green, the moss alight along the water and under the trees */
export const GLADE_GROUND = Object.freeze({
  textures: STREET_TEXTURES,
  open: OPEN,
  water: Object.freeze(['brook', 'planks']),
  wood: Object.freeze(['thicket']),
  lift: 1.6,
  hues: Object.freeze({
    grass: Object.freeze({ '#4a5a2a': '#2c4a2c', '#3d6234': '#2e4a52', '#557a3e': '#4f7a80', '#6b7a38': '#3d6234', '#73944c': '#86b4b4' }),
    dirt: Object.freeze({ '#8a6440': '#6a6865', '#6e4c30': '#4f4e52', '#a88457': '#6a6865', '#553a26': '#3a3a3e', '#3d2a1d': '#2c2e33', '#4a2e18': '#3a3a3e', '#7a4f26': '#4a4d54' }),
    water: Object.freeze({ '#2b4a6a': '#4f7a80', '#1a2c44': '#1f3322', '#4f7a80': '#86b4b4' }),
  }),
  roads: Object.freeze([
    lane('dirt', 1.5, [-2, 32.6], [5, 32.4], [16, 31.8], [28, 32.2], [36, 31.4], [43, 29], [44.6, 24]), lane('dirt', 1.5, [44.6, 19], [45.4, 15], [47.6, 10], [44, 6.6], [36, 6.4], [28, 7], [20, 7], [12, 8], [9.6, 13], [9.6, 19]),
    lane('dirt', 1.5, [9.6, 24], [9.4, 28], [8, 32]),
  ]),
  yards: Object.freeze([]),
  over: Object.freeze([
    Object.freeze({ of: 'grass', ramp: MOSS_LIGHT, apart: true, near: 'water', reach: 16, ragged: 44 }),
    Object.freeze({ of: 'grass', ramp: MOSS_LIGHT, apart: true, near: 'wood', reach: 12, ragged: 66 }),
  ]),
  calm: Object.freeze([patch([8, 26, 11, 9], 3), patch([32.6, 27, 14, 9.6], 3), patch([41, 11, 10.6, 7], 2), patch([44, 1.6, 11, 6], 2), patch([23, 3, 10, 7], 2), patch([5, 4.4, 10, 8], 2)]),
});
