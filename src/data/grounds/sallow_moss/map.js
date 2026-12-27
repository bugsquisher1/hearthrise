// src/data/grounds/sallow_moss/map.js — THE SALLOW MOSS' map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Sallow Moss',
  kind: 'hunt',
  hunts: Object.freeze(['sallow_moss']),
  outdoor: true,
  light: 'day',
  ground: 'sallow_moss_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the cutters' yard: their turf stacked to dry, and what they left when they ran */
    { id: 'sm_turf_stacks', x: 22, y: 19 }, { id: 'sm_turf_ricks', x: 32, y: 19 }, { id: 'sm_cutters_cart', x: 26, y: 24 }, { id: 'sm_willow_basket', x: 27, y: 24 }, { id: 'sm_peat_barrow', x: 35, y: 24 }, { id: 'mb_stepping_stones', x: 22, y: 22 }, { id: 'sm_sunk_helmet', x: 27, y: 20 }, { id: 'sm_red_cloth', x: 26, y: 21 }, { id: 'sm_sunk_boots', x: 31, y: 23 }, { id: 'sm_cotton_tufts', x: 23, y: 22 }, { id: 'sm_cotton_tufts', x: 24, y: 23 },
    /* the Drowned Stone, in the bay of the bank the ground's own paint has flooded */
    { id: 'sm_drowned_stone', x: 9, y: 4 },
    /* the company's torches: each is stuck in the bank by the men the paint has standing in it (tools/world-art/moss-ground.mjs LIGHTS) */
    { id: 'sm_cold_torch', x: 4, y: 24 }, { id: 'sm_cold_torch', x: 8, y: 24 }, { id: 'sm_cold_torch', x: 18, y: 6 }, { id: 'sm_cold_torch', x: 25, y: 3 }, { id: 'sm_cold_torch', x: 31, y: 5 }, { id: 'sm_cold_torch', x: 47, y: 2 }, { id: 'sm_cold_torch', x: 52, y: 3 }, { id: 'sm_cold_torch', x: 52, y: 22 }, { id: 'sm_cold_torch', x: 24, y: 18 }, { id: 'sm_cold_torch', x: 34, y: 18 }, { id: 'sm_cold_torch', x: 16, y: 28 }, { id: 'sm_cold_torch', x: 39, y: 28 },
    /* and their lanterns, down with them (LANTERNS) */
    { id: 'sm_drowned_lantern', x: 5, y: 15 }, { id: 'sm_drowned_lantern', x: 12, y: 17 }, { id: 'sm_drowned_lantern', x: 18, y: 21 }, { id: 'sm_drowned_lantern', x: 40, y: 18 }, { id: 'sm_drowned_lantern', x: 47, y: 15 }, { id: 'sm_drowned_lantern', x: 55, y: 16 },
    /* the Turf Track, by the way in */
    { id: 'sm_peat_barrow', x: 4, y: 26 }, { id: 'sm_rushlight_post', x: 5, y: 27 }, { id: 'sm_oak_root', x: 5, y: 34 }, { id: 'sm_bog_myrtle', x: 9, y: 34 }, { id: 'sm_turf_spade', x: 14, y: 33 }, { id: 'sm_cold_brazier', x: 17, y: 36 }, { id: 'sm_cotton_tufts', x: 4, y: 32 }, { id: 'bones', x: 7, y: 33 }, { id: 'skull', x: 16, y: 35 }, { id: 'sm_sunk_boots', x: 13, y: 36 }, { id: 'sm_cotton_tufts', x: 12, y: 36 },
    /* the soldiers' ground */
    { id: 'sm_cold_brazier', x: 23, y: 26 }, { id: 'sm_oak_root', x: 32, y: 26 }, { id: 'sm_cutters_cart', x: 35, y: 28 }, { id: 'coins_scattered', x: 24, y: 28 }, { id: 'bone_pile', x: 33, y: 34 }, { id: 'sm_broken_pike', x: 21, y: 33 }, { id: 'sm_broken_pike', x: 22, y: 32 }, { id: 'sm_sunk_helmet', x: 34, y: 33 },
    /* the lights' pools */
    { id: 'sm_cold_brazier', x: 45, y: 27 }, { id: 'sm_bog_oak', x: 42, y: 28 }, { id: 'sm_oak_root', x: 51, y: 29 }, { id: 'sm_red_cloth', x: 49, y: 33 }, { id: 'sm_cotton_tufts', x: 44, y: 34 }, { id: 'sm_cotton_tufts', x: 53, y: 25 }, { id: 'sm_cotton_tufts', x: 54, y: 26 }, { id: 'skull', x: 43, y: 35 }, { id: 'bones', x: 55, y: 27 },
    /* the hags' yard */
    { id: 'sm_cutting_steps', x: 25, y: 5 }, { id: 'sm_bog_myrtle', x: 33, y: 7 }, { id: 'sm_cold_brazier', x: 24, y: 9 }, { id: 'sm_oak_root', x: 31, y: 9 }, { id: 'sm_willow_basket', x: 26, y: 11 }, { id: 'sm_cold_brazier', x: 37, y: 11 }, { id: 'sm_turf_spade', x: 35, y: 12 }, { id: 'sm_bog_oak', x: 33, y: 13 }, { id: 'sm_sunk_boots', x: 29, y: 13 }, { id: 'sm_sunk_boots', x: 28, y: 14 },
    /* the oak roots */
    { id: 'sm_bog_oak', x: 50, y: 3 }, { id: 'sm_turf_spade', x: 46, y: 4 }, { id: 'sm_oak_root', x: 44, y: 5 }, { id: 'sm_cold_brazier', x: 42, y: 5 }, { id: 'sm_oak_root', x: 54, y: 6 }, { id: 'sm_bog_oak', x: 54, y: 8 }, { id: 'sm_willow_basket', x: 52, y: 10 }, { id: 'sm_broken_pike', x: 48, y: 4 }, { id: 'sm_sunk_helmet', x: 49, y: 4 }, { id: 'sm_sunk_helmet', x: 42, y: 9 },
    /* Old Sallow's court */
    { id: 'sm_oak_root', x: 6, y: 5 }, { id: 'sm_cold_brazier', x: 8, y: 5 }, { id: 'sm_cold_brazier', x: 15, y: 5 }, { id: 'sm_bog_oak', x: 19, y: 6 }, { id: 'sm_rushlight_post', x: 7, y: 8 }, { id: 'skull', x: 17, y: 10 }, { id: 'bone_pile', x: 14, y: 10 }, { id: 'sm_red_cloth', x: 10, y: 9 }, { id: 'sm_red_cloth', x: 16, y: 5 },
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
