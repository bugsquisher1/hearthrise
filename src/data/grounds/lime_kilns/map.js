// src/data/grounds/lime_kilns/map.js — THE LIME KILNS' map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Lime Kilns',
  kind: 'hunt',
  hunts: Object.freeze(['lime_kilns']),
  outdoor: true,
  light: 'day',
  ground: 'lime_kilns_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the burners' yard: the big kiln and the crane that fed it */
    { id: 'lk_draw_kiln', x: 22, y: 19 }, { id: 'lk_chalk_crane', x: 32, y: 19 }, { id: 'lk_rake_and_shovel', x: 26, y: 24 }, { id: 'lk_burners_hut', x: 27, y: 24 }, { id: 'lk_chalk_stack', x: 35, y: 24 }, { id: 'lk_coal_heap', x: 27, y: 20 }, { id: 'lk_white_footprints', x: 25, y: 21 }, { id: 'lk_white_footprints', x: 26, y: 22 }, { id: 'lk_broken_kiln_door', x: 30, y: 19 },
    /* the fires in the scarp: each hangs in a mouth the ground's own paint has open (tools/world-art/kiln-ground.mjs FIRES) */
    { id: 'lk_kiln_fire', x: 7, y: 4 }, { id: 'lk_kiln_fire', x: 15, y: 4 }, { id: 'lk_kiln_fire_turned', x: 24, y: 3 }, { id: 'lk_kiln_fire', x: 47, y: 2 }, { id: 'lk_kiln_fire_turned', x: 50, y: 2 }, { id: 'lk_kiln_fire', x: 5, y: 24 }, { id: 'lk_kiln_fire_turned', x: 7, y: 24 }, { id: 'lk_kiln_fire_turned', x: 51, y: 22 }, { id: 'lk_kiln_fire', x: 53, y: 22 }, { id: 'lk_kiln_fire', x: 24, y: 18 }, { id: 'lk_kiln_fire_turned', x: 34, y: 18 },
    /* and the kilns that stand out from it */
    { id: 'lk_burners_kiln', x: 10, y: 5 }, { id: 'lk_draw_kiln', x: 17, y: 4 }, { id: 'lk_draw_kiln', x: 30, y: 4 }, { id: 'lk_draw_kiln', x: 16, y: 27 }, { id: 'lk_draw_kiln', x: 36, y: 27 }, { id: 'lk_draw_kiln', x: 45, y: 24 },
    /* the carts' floor, by the way in */
    { id: 'lk_cart_of_chalk', x: 4, y: 26 }, { id: 'lk_burners_hut', x: 5, y: 27 }, { id: 'lk_broken_kiln_door', x: 7, y: 26 }, { id: 'lk_white_footprints', x: 8, y: 27 }, { id: 'lk_white_footprints', x: 9, y: 28 }, { id: 'lk_coal_basket', x: 5, y: 34 }, { id: 'lk_rake_and_shovel', x: 9, y: 34 }, { id: 'lk_chalk_stack', x: 14, y: 33 }, { id: 'bones', x: 7, y: 33 }, { id: 'lk_coal_heap', x: 4, y: 32 }, { id: 'lk_coal_basket', x: 17, y: 36 }, { id: 'skull', x: 16, y: 35 },
    /* the stoking floor */
    { id: 'lk_coal_basket', x: 23, y: 26 }, { id: 'lk_quench_barrel', x: 32, y: 26 }, { id: 'lk_cart_of_chalk', x: 35, y: 28 }, { id: 'lk_coal_heap', x: 21, y: 30 }, { id: 'lk_coal_heap', x: 22, y: 31 }, { id: 'coins_scattered', x: 24, y: 28 }, { id: 'bone_pile', x: 33, y: 34 }, { id: 'lk_white_footprints', x: 21, y: 33 },
    /* the broken kilns */
    { id: 'lk_coal_basket', x: 45, y: 27 }, { id: 'lk_slaked_tub', x: 42, y: 28 }, { id: 'lk_cart_of_chalk', x: 51, y: 29 }, { id: 'lk_broken_kiln_door', x: 52, y: 24 }, { id: 'lk_white_footprints', x: 53, y: 25 }, { id: 'lk_white_footprints', x: 53, y: 26 }, { id: 'lk_coal_heap', x: 49, y: 33 }, { id: 'skull', x: 43, y: 35 }, { id: 'bones', x: 55, y: 27 },
    /* the lime yard, where it is raked out to fall to powder */
    { id: 'lk_rake_and_shovel', x: 25, y: 5 }, { id: 'lk_burners_hut', x: 33, y: 7 }, { id: 'lk_chalk_stack', x: 24, y: 9 }, { id: 'lk_lime_sacks', x: 31, y: 9 }, { id: 'lk_cart_of_chalk', x: 26, y: 11 }, { id: 'lk_coal_basket', x: 37, y: 11 }, { id: 'lk_chalk_stack', x: 35, y: 12 }, { id: 'lk_slaked_tub', x: 33, y: 13 }, { id: 'lk_coal_heap', x: 31, y: 6 }, { id: 'lk_white_footprints', x: 29, y: 13 }, { id: 'lk_white_footprints', x: 28, y: 15 },
    /* the chalk face */
    { id: 'lk_quench_barrel', x: 50, y: 3 }, { id: 'lk_lime_sacks', x: 46, y: 4 }, { id: 'lk_cart_of_chalk', x: 44, y: 5 }, { id: 'lk_coal_basket', x: 42, y: 5 }, { id: 'lk_coal_basket', x: 54, y: 6 }, { id: 'lk_slaked_tub', x: 54, y: 8 }, { id: 'lk_rake_and_shovel', x: 52, y: 10 }, { id: 'lk_broken_kiln_door', x: 48, y: 4 }, { id: 'lk_white_footprints', x: 49, y: 4 }, { id: 'lk_coal_heap', x: 42, y: 9 },
    /* the Burnmaster's court */
    { id: 'lk_rake_and_shovel', x: 6, y: 5 }, { id: 'lk_burners_hut', x: 8, y: 5 }, { id: 'lk_lime_sacks', x: 15, y: 5 }, { id: 'lk_chalk_stack', x: 19, y: 6 }, { id: 'lk_coal_basket', x: 7, y: 8 }, { id: 'skull', x: 17, y: 10 }, { id: 'bone_pile', x: 14, y: 10 }, { id: 'lk_white_footprints', x: 10, y: 9 }, { id: 'lk_coal_heap', x: 13, y: 6 },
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
