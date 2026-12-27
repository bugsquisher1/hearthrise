// src/data/grounds/gallowgate/map.js — GALLOWGATE'S map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Gallowgate',
  kind: 'hunt',
  hunts: Object.freeze(['gallowgate']),
  outdoor: true,
  light: 'day',
  ground: 'gallowgate_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the crossroads over the trench: the gibbets on their mound, and the cart that goes round them */
    { id: 'gg_winter_gibbets', x: 22, y: 19 }, { id: 'gg_body_cart', x: 32, y: 19 }, { id: 'gg_open_grave', x: 26, y: 24 }, { id: 'gg_sack_shroud', x: 27, y: 24 }, { id: 'gg_lantern_post', x: 35, y: 24 }, { id: 'gg_rope_coil', x: 27, y: 20 }, { id: 'gg_footprints', x: 30, y: 23 },
    /* the torches in the banks (tools/world-art/gallows-ground.mjs paints the banks they are stuck in) */
    { id: 'gg_bank_torch', x: 7, y: 24 }, { id: 'gg_bank_torch', x: 17, y: 6 }, { id: 'gg_bank_torch', x: 26, y: 3 }, { id: 'gg_bank_torch', x: 36, y: 6 }, { id: 'gg_bank_torch', x: 47, y: 2 }, { id: 'gg_bank_torch', x: 52, y: 22 }, { id: 'gg_bank_torch', x: 24, y: 18 }, { id: 'gg_bank_torch', x: 34, y: 18 }, { id: 'gg_bank_torch', x: 18, y: 28 }, { id: 'gg_bank_torch', x: 39, y: 28 },
    /* the Shaft Head, by the way in */
    { id: 'gg_crossroads_stone', x: 4, y: 26 }, { id: 'gg_sack_shroud', x: 5, y: 27 }, { id: 'gg_lantern_post', x: 5, y: 34 }, { id: 'gg_crossroads_stone', x: 9, y: 34 }, { id: 'gg_watch_brazier', x: 14, y: 33 }, { id: 'gg_broken_coffin', x: 17, y: 36 }, { id: 'bones', x: 7, y: 33 }, { id: 'skull', x: 16, y: 35 }, { id: 'gg_footprints', x: 11, y: 28 }, { id: 'gg_footprints', x: 13, y: 36 },
    /* the Grave Rows */
    { id: 'gg_spade_pair', x: 23, y: 26 }, { id: 'gg_crow_perch', x: 32, y: 26 }, { id: 'gg_broken_coffin', x: 35, y: 28 }, { id: 'coins_scattered', x: 24, y: 28 }, { id: 'bone_pile', x: 33, y: 34 }, { id: 'gg_rope_coil', x: 21, y: 33 },
    /* the Kennels */
    { id: 'gg_watch_brazier', x: 45, y: 27 }, { id: 'gg_crow_perch', x: 42, y: 28 }, { id: 'gg_sack_shroud', x: 51, y: 29 }, { id: 'gg_rope_coil', x: 49, y: 33 }, { id: 'gg_footprints', x: 53, y: 25 }, { id: 'skull', x: 43, y: 35 }, { id: 'bones', x: 55, y: 27 },
    /* the Body Carts */
    { id: 'gg_spade_pair', x: 25, y: 5 }, { id: 'gg_sack_shroud', x: 33, y: 7 }, { id: 'gg_broken_coffin', x: 24, y: 9 }, { id: 'gg_lantern_post', x: 31, y: 9 }, { id: 'gg_crossroads_stone', x: 26, y: 11 }, { id: 'gg_open_grave', x: 37, y: 11 }, { id: 'gg_sack_shroud', x: 35, y: 12 }, { id: 'gg_crow_perch', x: 33, y: 13 },
    /* the Gibbet Mound */
    { id: 'gg_open_grave', x: 50, y: 3 }, { id: 'gg_watch_brazier', x: 46, y: 4 }, { id: 'gg_crow_perch', x: 44, y: 5 }, { id: 'gg_broken_coffin', x: 42, y: 5 }, { id: 'gg_spade_pair', x: 54, y: 6 }, { id: 'gg_crossroads_stone', x: 54, y: 8 }, { id: 'gg_lantern_post', x: 52, y: 10 }, { id: 'gg_footprints', x: 47, y: 9 }, { id: 'gg_footprints', x: 42, y: 9 },
    /* the Hangman's Crossroads: a fire either side of the gallows the ground's own paint has in the bay */
    { id: 'gg_watch_brazier', x: 6, y: 5 }, { id: 'gg_watch_brazier', x: 8, y: 5 }, { id: 'gg_watch_brazier', x: 15, y: 5 }, { id: 'gg_crossroads_stone', x: 19, y: 6 }, { id: 'gg_crow_perch', x: 7, y: 8 }, { id: 'skull', x: 17, y: 10 }, { id: 'bone_pile', x: 14, y: 10 }, { id: 'gg_footprints', x: 10, y: 9 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[4, 29], [12, 29], [12, 31], [4, 31]]),
  spawns: Object.freeze([
    [10, 30], [11, 31], [10, 32], [9, 31], [11, 30], [11, 32], [9, 32], [9, 30],
    [28, 29], [29, 30], [28, 31], [27, 30], [29, 29], [29, 31], [27, 31], [27, 29],
    [49, 28], [50, 29], [49, 30], [48, 29], [50, 28], [50, 30], [48, 30], [48, 28],
    [29, 8], [30, 9], [29, 10], [28, 9], [30, 8], [30, 10], [28, 10], [28, 8],
    [48, 6], [49, 7], [48, 8], [47, 7], [49, 6], [49, 8], [47, 8], [47, 6],
    [15, 7], [16, 8], [15, 9], [14, 8], [16, 7], [16, 9], [14, 9], [14, 7],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 30, to: 'town_common' }]),
  start: Object.freeze([1, 30]),
  maskHash: '72b15404',
});
