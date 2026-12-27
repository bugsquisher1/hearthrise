// src/data/grounds/the_saltings/map.js — THE SALTINGS' map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'The Saltings',
  kind: 'hunt',
  hunts: Object.freeze(['the_saltings']),
  outdoor: true,
  light: 'day',
  ground: 'the_saltings_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the works: the boiling shed under its pan, and the well the brine comes up */
    { id: 'salt_boiling_shed', x: 28, y: 30 }, { id: 'salt_brine_well', x: 28, y: 14 },
    /* the torches on the chapel and in the hills (tools/world-art/salt-ground.mjs paints the walls they are on) */
    { id: 'salt_wall_torch', x: 13, y: 2 }, { id: 'salt_wall_torch', x: 15, y: 2 }, { id: 'salt_wall_torch', x: 19, y: 2 }, { id: 'salt_wall_torch', x: 23, y: 2 }, { id: 'salt_wall_torch', x: 27, y: 2 }, { id: 'salt_wall_torch', x: 7, y: 2 }, { id: 'salt_wall_torch', x: 36, y: 6 }, { id: 'salt_wall_torch', x: 50, y: 1 }, { id: 'salt_wall_torch', x: 3, y: 23 }, { id: 'salt_wall_torch', x: 56, y: 23 },
    /* the Cold Pans */
    { id: 'salt_heap', x: 5, y: 26 }, { id: 'salt_gull_post', x: 3, y: 26 }, { id: 'salt_drying_rack', x: 12, y: 28 }, { id: 'salt_cart', x: 17, y: 29 }, { id: 'salt_heap', x: 16, y: 32 }, { id: 'salt_heap', x: 15, y: 34 },
    /* the Boiling Shed */
    { id: 'salt_coal_barrow', x: 22, y: 32 }, { id: 'salt_coal_barrow', x: 24, y: 35 }, { id: 'salt_cart', x: 33, y: 33 },
    /* the Crust */
    { id: 'salt_gull_post', x: 42, y: 28 }, { id: 'salt_drying_rack', x: 47, y: 28 }, { id: 'salt_heap', x: 41, y: 32 }, { id: 'salt_heap', x: 44, y: 34 }, { id: 'salt_drying_rack', x: 50, y: 34 }, { id: 'salt_heap', x: 53, y: 30 }, { id: 'salt_heap', x: 54, y: 28 }, { id: 'salt_gull_post', x: 55, y: 33 }, { id: 'salt_cart', x: 56, y: 26 },
    /* the Spring */
    { id: 'salt_gull_post', x: 36, y: 14 }, { id: 'salt_heap', x: 33, y: 20 }, { id: 'salt_drying_rack', x: 27, y: 21 },
    /* the Coal Stack */
    { id: 'salt_coal_barrow', x: 47, y: 4 }, { id: 'salt_coal_barrow', x: 53, y: 5 }, { id: 'salt_coal_barrow', x: 46, y: 6 }, { id: 'salt_cart', x: 43, y: 9 }, { id: 'salt_coal_barrow', x: 52, y: 10 },
    /* Ancel's Chapel: the lectern by the door, and the salt that is kept back */
    { id: 'salt_heap', x: 13, y: 4 }, { id: 'salt_lectern', x: 16, y: 4 }, { id: 'salt_heap', x: 19, y: 4 },
    /* by the pans */
    { id: 'salt_gull_post', x: 10, y: 14 }, { id: 'salt_gull_post', x: 49, y: 20 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[4, 29], [12, 29], [12, 31], [4, 31]]),
  spawns: Object.freeze([
    [10, 30], [11, 31], [10, 32], [9, 31], [11, 30], [11, 32], [9, 32], [9, 30],
    [27, 32], [28, 33], [27, 34], [26, 33], [28, 32], [28, 34], [26, 34], [26, 32],
    [49, 30], [50, 31], [49, 32], [48, 31], [50, 30], [50, 32], [48, 32], [48, 30],
    [30, 17], [31, 18], [30, 19], [29, 18], [31, 17], [31, 19], [29, 19], [29, 17],
    [50, 6], [51, 7], [50, 8], [49, 7], [51, 6], [51, 8], [49, 8], [49, 6],
    [19, 5], [20, 6], [19, 7], [18, 6], [20, 5], [20, 7], [18, 7], [18, 5],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 30, to: 'town_common' }]),
  start: Object.freeze([1, 30]),
  maskHash: 'c250a979',
});
