// src/data/grounds/charwood/map.js — THE CHARWOOD' map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Charwood',
  kind: 'hunt',
  hunts: Object.freeze(['charwood']),
  outdoor: true,
  light: 'day',
  ground: 'charwood_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the yard: a mound burning, and the wood for the next */
    { id: 'cw_great_clamp', x: 22, y: 19 }, { id: 'cw_cord_stack', x: 32, y: 19 }, { id: 'cw_collier_rake', x: 26, y: 24 }, { id: 'cw_turf_pile', x: 27, y: 24 }, { id: 'cw_coal_sacks', x: 35, y: 24 }, { id: 'cw_burned_log', x: 27, y: 21 }, { id: 'cw_burned_log', x: 26, y: 22 }, { id: 'cw_ash_drift', x: 31, y: 22 }, { id: 'cw_burned_log', x: 24, y: 23 },
    /* the mound Smolder came out of, in the pit of coals the ground's own paint has round it */
    { id: 'cw_great_clamp', x: 9, y: 4 },
    /* the trees that burn at the foot: each fire hangs before a trunk of the ground's own paint (tools/world-art/char-ground.mjs FIRES) */
    { id: 'cw_wood_fire_turned', x: 14, y: 4 }, { id: 'cw_wood_fire', x: 18, y: 6 }, { id: 'cw_wood_fire_turned', x: 25, y: 3 }, { id: 'cw_wood_fire', x: 36, y: 6 }, { id: 'cw_wood_fire_turned', x: 46, y: 2 }, { id: 'cw_wood_fire', x: 51, y: 3 }, { id: 'cw_wood_fire_turned', x: 50, y: 22 }, { id: 'cw_wood_fire', x: 54, y: 24 }, { id: 'cw_wood_fire_turned', x: 24, y: 18 }, { id: 'cw_wood_fire', x: 34, y: 18 }, { id: 'cw_wood_fire_turned', x: 18, y: 28 }, { id: 'cw_wood_fire', x: 39, y: 28 },
    /* the Cord Stacks, by the way in */
    { id: 'cw_coal_sacks', x: 4, y: 26 }, { id: 'cw_turf_pile', x: 5, y: 27 }, { id: 'cw_black_stump', x: 5, y: 34 }, { id: 'cw_coal_tin', x: 9, y: 34 }, { id: 'cw_collier_rake', x: 14, y: 33 }, { id: 'cw_small_clamp', x: 17, y: 36 }, { id: 'cw_burned_log', x: 7, y: 27 }, { id: 'cw_burned_log', x: 8, y: 27 }, { id: 'bones', x: 7, y: 33 }, { id: 'skull', x: 16, y: 35 }, { id: 'cw_ash_drift', x: 4, y: 32 },
    /* the Wood Edge */
    { id: 'cw_small_clamp', x: 23, y: 26 }, { id: 'cw_collier_hut', x: 32, y: 26 }, { id: 'cw_coal_sacks', x: 35, y: 28 }, { id: 'coins_scattered', x: 24, y: 28 }, { id: 'bone_pile', x: 33, y: 34 }, { id: 'cw_burned_log', x: 21, y: 33 }, { id: 'cw_burned_log', x: 22, y: 34 },
    /* the Stump Rows */
    { id: 'cw_black_stump', x: 45, y: 27 }, { id: 'cw_small_clamp', x: 42, y: 28 }, { id: 'cw_black_stump', x: 51, y: 29 }, { id: 'cw_burned_log', x: 44, y: 34 }, { id: 'cw_ash_drift', x: 53, y: 25 }, { id: 'skull', x: 43, y: 35 }, { id: 'bones', x: 55, y: 27 },
    /* the Ash Path */
    { id: 'cw_turf_pile', x: 25, y: 5 }, { id: 'cw_coal_tin', x: 33, y: 7 }, { id: 'cw_black_stump', x: 24, y: 9 }, { id: 'cw_small_clamp', x: 31, y: 9 }, { id: 'cw_collier_hut', x: 26, y: 11 }, { id: 'cw_coal_sacks', x: 37, y: 11 }, { id: 'cw_ash_sieve', x: 35, y: 12 }, { id: 'cw_small_clamp', x: 33, y: 13 }, { id: 'cw_burned_log', x: 28, y: 14 }, { id: 'cw_ash_drift', x: 29, y: 15 },
    /* the Great Clamp */
    { id: 'cw_black_stump', x: 50, y: 3 }, { id: 'cw_collier_rake', x: 46, y: 4 }, { id: 'cw_small_clamp', x: 44, y: 5 }, { id: 'cw_ash_sieve', x: 42, y: 5 }, { id: 'cw_turf_pile', x: 54, y: 6 }, { id: 'cw_coal_sacks', x: 54, y: 8 }, { id: 'cw_coal_tin', x: 52, y: 10 }, { id: 'cw_burned_log', x: 48, y: 4 }, { id: 'cw_burned_log', x: 49, y: 4 }, { id: 'cw_ash_drift', x: 42, y: 9 },
    /* Smolder's Pit */
    { id: 'cw_collier_rake', x: 6, y: 5 }, { id: 'cw_black_stump', x: 8, y: 5 }, { id: 'cw_black_stump', x: 15, y: 5 }, { id: 'cw_coal_tin', x: 19, y: 6 }, { id: 'cw_small_clamp', x: 7, y: 8 }, { id: 'skull', x: 17, y: 10 }, { id: 'bone_pile', x: 14, y: 10 }, { id: 'cw_ash_drift', x: 10, y: 9 },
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
