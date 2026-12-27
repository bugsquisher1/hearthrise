// src/data/world/maps/arena_great.js — the arena's great pit, where four parties of four fight, each for itself (src/core/arena/fight.js).
// The pit of ./arena.js, wider and deeper; painted by the same tool (tools/world-art/arena-ground.mjs).
import grid from './arena_great.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Great Arena',
  kind: 'hunt',
  hunts: Object.freeze(['arena_great']),
  outdoor: false,
  light: 'indoor',
  ground: 'arena_great_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    { id: 'wall_torch', x: 12, y: 7 }, { id: 'kh_banner_hung', x: 15, y: 7 }, { id: 'wall_torch', x: 18, y: 7 }, { id: 'kh_banner_hung', x: 21, y: 7 },
    { id: 'wall_torch', x: 24, y: 7 }, { id: 'kh_banner_hung', x: 27, y: 7 }, { id: 'wall_torch', x: 30, y: 7 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[13, 10], [29, 10], [29, 18], [13, 18]]),
  spawns: Object.freeze([]),
  stations: Object.freeze({}),
  exits: Object.freeze([]),
  start: Object.freeze([15, 12]),
  /* the whole pit, the stand and the walls */
  frame: Object.freeze([10, 4, 23, 18]),
  maskHash: '321e8909',
});
