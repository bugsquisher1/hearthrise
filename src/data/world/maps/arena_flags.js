// src/data/world/maps/arena_flags.js — the arena's yard for Capture the Flag (src/core/arena/fight.js): two parties, a stand at each gate and five
// low walls between them. Painted with the pits (tools/world-art/arena-ground.mjs).
import grid from './arena_flags.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Flag Yard',
  kind: 'hunt',
  hunts: Object.freeze(['arena_flags']),
  outdoor: false,
  light: 'indoor',
  ground: 'arena_flags_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    { id: 'wall_torch', x: 12, y: 7 }, { id: 'kh_banner_hung', x: 15, y: 7 }, { id: 'wall_torch', x: 19, y: 7 }, { id: 'kh_banner_hung', x: 22, y: 7 },
    { id: 'wall_torch', x: 26, y: 7 }, { id: 'kh_banner_hung', x: 30, y: 7 }, { id: 'wall_torch', x: 33, y: 7 }, { id: 'kh_banner_hung', x: 37, y: 7 }, { id: 'wall_torch', x: 40, y: 7 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[13, 10], [39, 10], [39, 18], [13, 18]]),
  spawns: Object.freeze([]),
  stations: Object.freeze({}),
  exits: Object.freeze([]),
  start: Object.freeze([17, 14]),
  /* the whole yard, the stand and the walls */
  frame: Object.freeze([10, 4, 33, 18]),
  maskHash: '321e8909',
});
