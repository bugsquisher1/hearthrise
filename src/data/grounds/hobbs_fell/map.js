// src/data/grounds/hobbs_fell/map.js — HOBB'S FELL's map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Hobb\'s Fell',
  kind: 'hunt',
  hunts: Object.freeze(['hobbs_fell']),
  outdoor: true,
  light: 'day',
  ground: 'hobbs_fell_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the Sawpit and the Flume, the two things the camp was built round */
    { id: 'fell_sawpit', x: 39, y: 29 }, { id: 'fell_log_flume', x: 52, y: 29 },
    /* the Skid Road: what comes off the chute is stacked, split and carted here */
    { id: 'fell_log_stack', x: 5, y: 28 }, { id: 'fell_lantern_post', x: 17, y: 29 }, { id: 'fell_lantern_post', x: 5, y: 33 }, { id: 'fell_firewood', x: 7, y: 28 }, { id: 'fell_wood_cart', x: 15, y: 28 }, { id: 'fell_wood_cart', x: 20, y: 31 }, { id: 'fell_wood_cart', x: 6, y: 34 },
    { id: 'fell_axe_stump', x: 11, y: 36 }, { id: 'fell_cut_logs', x: 13, y: 36 }, { id: 'pine', x: 20, y: 35 },
    /* the Sawpit's yard */
    { id: 'fell_lantern_post', x: 34, y: 29 }, { id: 'fell_log_stack', x: 29, y: 33 }, { id: 'pine', x: 29, y: 31 }, { id: 'fell_firewood', x: 45, y: 28 }, { id: 'fell_wood_cart', x: 43, y: 34 },
    /* the Flume: what it could not carry */
    { id: 'pine', x: 56, y: 20 }, { id: 'pine', x: 57, y: 24 }, { id: 'fell_lantern_post', x: 57, y: 26 }, { id: 'fell_cut_logs', x: 48, y: 33 }, { id: 'fell_log_stack', x: 56, y: 31 }, { id: 'fell_wood_cart', x: 54, y: 34 }, { id: 'fell_lantern_post', x: 46, y: 36 }, { id: 'fell_firewood', x: 49, y: 36 },
    /* the Pitch Kilns: the tapped pines along the bank, and the low side cleared so the crew can see them walk */
    { id: 'pine', x: 35, y: 12 }, { id: 'pine', x: 41, y: 13 }, { id: 'pine', x: 43, y: 13 }, { id: 'fell_lantern_post', x: 50, y: 15 }, { id: 'pine', x: 52, y: 17 }, { id: 'fell_lantern_post', x: 33, y: 19 }, { id: 'fell_cut_logs', x: 35, y: 19 }, { id: 'fell_pitch_fire', x: 41, y: 19 }, { id: 'fell_pitch_fire', x: 48, y: 20 },
    /* the Stacks */
    { id: 'fell_log_stack', x: 4, y: 14 }, { id: 'fell_log_stack', x: 16, y: 16 }, { id: 'fell_log_stack', x: 8, y: 20 }, { id: 'fell_lantern_post', x: 4, y: 18 }, { id: 'fell_firewood', x: 13, y: 20 }, { id: 'fell_lantern_post', x: 14, y: 14 }, { id: 'fell_cut_logs', x: 20, y: 16 }, { id: 'fell_cut_logs', x: 11, y: 21 }, { id: 'fell_axe_stump', x: 16, y: 19 },
    /* Hobb's Bunkhouse: the crew's tents, the salt Krell pays them in, and the next load at the head of the chute */
    { id: 'fell_bunk_tent', x: 10, y: 5 }, { id: 'fell_bunk_tent', x: 14, y: 3 }, { id: 'fell_bunk_tent', x: 21, y: 3 }, { id: 'fell_bunk_tent', x: 9, y: 8 }, { id: 'pine', x: 7, y: 4 }, { id: 'pine', x: 5, y: 7 }, { id: 'pine', x: 4, y: 9 }, { id: 'fell_lantern_post', x: 24, y: 4 }, { id: 'fell_log_stack', x: 26, y: 7 }, { id: 'fell_pitch_fire', x: 16, y: 9 }, { id: 'fell_cut_logs', x: 8, y: 11 },
    { id: 'fell_salt_sacks', x: 15, y: 3 }, { id: 'fell_salt_sacks', x: 20, y: 3 }, { id: 'bone_pile', x: 13, y: 4 },
  ]),
  buildings: Object.freeze([]),
  /* the patrol loop, on the road in */
  path: Object.freeze([[4, 29], [12, 29], [12, 31], [4, 31]]),
  spawns: Object.freeze([
    [12, 31], [13, 32], [12, 33], [11, 32], [13, 31], [13, 33], [11, 33], [11, 31],
    [37, 31], [38, 32], [37, 33], [36, 32], [38, 31], [38, 33], [36, 33], [36, 31],
    [51, 24], [52, 25], [51, 26], [50, 25], [52, 24], [52, 26], [50, 26], [50, 24],
    [37, 15], [38, 16], [37, 17], [36, 16], [38, 15], [38, 17], [36, 17], [36, 15],
    [9, 15], [10, 16], [9, 17], [8, 16], [10, 15], [10, 17], [8, 17], [8, 15],
    [18, 5], [19, 6], [18, 7], [17, 6], [19, 5], [19, 7], [17, 7], [17, 5],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 30, to: 'town_common' }]),
  start: Object.freeze([1, 30]),
  maskHash: 'abcf8ce0',
});
