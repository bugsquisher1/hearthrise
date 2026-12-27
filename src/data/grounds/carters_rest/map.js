// src/data/grounds/carters_rest/map.js — CARTER'S REST'S map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: "Carter's Rest",
  kind: 'hunt',
  hunts: Object.freeze(['carters_rest']),
  outdoor: true,
  light: 'day',
  ground: 'carters_rest_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* what burns: the hearth, and a torch by every door (tools/world-art/inn-ground.mjs paints the walls they are on) */
    { id: 'cr_hearth_logs', x: 27, y: 24 }, { id: 'cr_wall_torch', x: 27, y: 13 }, { id: 'cr_wall_torch', x: 30, y: 13 }, { id: 'cr_wall_torch', x: 14, y: 13 }, { id: 'cr_wall_torch', x: 42, y: 13 }, { id: 'cr_wall_torch', x: 47, y: 5 }, { id: 'cr_wall_torch', x: 51, y: 5 }, { id: 'cr_wall_torch', x: 37, y: 24 }, { id: 'cr_wall_torch', x: 44, y: 24 }, { id: 'cr_wall_torch', x: 9, y: 18 }, { id: 'cr_wall_torch', x: 13, y: 18 }, { id: 'cr_wall_torch', x: 27, y: 35 }, { id: 'cr_wall_torch', x: 30, y: 35 }, { id: 'cr_wall_torch', x: 13, y: 36 }, { id: 'cr_wall_torch', x: 21, y: 36 }, { id: 'cr_wall_torch', x: 41, y: 36 }, { id: 'cr_wall_torch', x: 45, y: 36 },
    /* the road's side of it: the benches, and the sign */
    { id: 'mh_lantern_post', x: 22, y: 36 }, { id: 'mh_bench', x: 23, y: 36 }, { id: 'mh_lantern_post', x: 30, y: 36 }, { id: 'mh_round_table', x: 33, y: 36 }, { id: 'mh_inn_sign', x: 35, y: 36 },
    /* the lane */
    { id: 'mh_gate_pillar', x: 7, y: 36 }, { id: 'mh_gate_pillar', x: 10, y: 36 }, { id: 'mh_gate_broken', x: 8, y: 33 },
    /* the Yard: the last wagon */
    { id: 'mh_ore_wagon_half', x: 25, y: 16 }, { id: 'mh_ore_dropped', x: 27, y: 15 }, { id: 'mh_sack_spilt', x: 24, y: 17 }, { id: 'cr_lantern_post_inn', x: 24, y: 14 }, { id: 'cr_lantern_post_inn', x: 31, y: 15 }, { id: 'mh_vigil_wood', x: 16, y: 17 }, { id: 'mh_straw_bale', x: 17, y: 21 }, { id: 'mh_slate_stack', x: 19, y: 21 }, { id: 'mh_mounting_block', x: 37, y: 19 }, { id: 'mh_chopping_block', x: 39, y: 20 }, { id: 'mh_kegs', x: 40, y: 20 },
    /* the Stable */
    { id: 'mh_stone_trough', x: 4, y: 7 }, { id: 'mh_straw_burst', x: 11, y: 7 }, { id: 'mh_lantern_pole', x: 6, y: 9 }, { id: 'mh_sack_spilt', x: 4, y: 15 },
    /* the Roof */
    { id: 'mh_lantern_pole', x: 14, y: 26 },
    /* the Brewhouse */
    { id: 'mh_sacks', x: 51, y: 7 }, { id: 'cr_brew_kettle', x: 53, y: 8 }, { id: 'cr_brew_copper', x: 53, y: 10 }, { id: 'cr_brew_kettle_shut', x: 53, y: 12 }, { id: 'mh_lantern_stake', x: 47, y: 10 },
    /* the Taproom */
    { id: 'mh_bench', x: 24, y: 25 }, { id: 'mh_taproom_table', x: 25, y: 26 }, { id: 'mh_lantern_stake', x: 27, y: 26 }, { id: 'mh_bar_run', x: 34, y: 26 }, { id: 'mh_stool_broken', x: 33, y: 28 }, { id: 'mh_table_over', x: 31, y: 31 },
    /* the Cellar */
    { id: 'mh_kegs', x: 37, y: 25 }, { id: 'mh_kegs', x: 38, y: 26 }, { id: 'cr_cellar_cask', x: 44, y: 27 }, { id: 'mh_lantern_stake', x: 42, y: 27 }, { id: 'cr_cellar_cask', x: 37, y: 32 }, { id: 'mh_keg_spilt', x: 42, y: 32 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[26, 38], [30, 38], [30, 39], [26, 39]]),
  spawns: Object.freeze([
    [28, 16], [29, 17], [28, 18], [27, 17], [29, 16], [29, 18], [27, 18], [27, 16],
    [8, 10], [9, 11], [8, 12], [7, 11], [9, 10], [9, 12], [7, 12], [7, 10],
    [17, 27], [18, 28], [17, 29], [16, 28], [18, 27], [18, 29], [16, 29], [16, 27],
    [49, 11], [50, 12], [49, 13], [48, 12], [50, 11], [50, 13], [48, 13], [48, 11],
    [28, 28], [29, 29], [28, 30], [27, 29], [29, 28], [29, 30], [27, 30], [27, 28],
    [40, 28], [41, 29], [40, 30], [39, 29], [41, 28], [41, 30], [39, 30], [39, 28],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 38, to: 'town_common' }]),
  start: Object.freeze([28, 38]),
  maskHash: 'b089f66e',
});
