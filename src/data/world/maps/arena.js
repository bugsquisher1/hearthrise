// src/data/world/maps/arena.js — the arena: a sand pit under a stand, where two parties of four fight (src/core/arena/fight.js).
// Row shape and lint: src/world/core/map-compile.js. Its floor, wall and crowd are painted by rule (tools/world-art/arena-ground.mjs); the
// banners, torches and racks are the Hold's and the Training Yard's. Nothing stands on the sand, so neither side has the better ground.
import grid from './arena.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Arena',
  kind: 'hunt',
  hunts: Object.freeze(['arena']),
  outdoor: false,
  light: 'indoor',
  ground: 'arena_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    { id: 'wall_torch', x: 12, y: 7 }, { id: 'kh_banner_hung', x: 14, y: 7 }, { id: 'wall_torch', x: 17, y: 7 }, { id: 'kh_banner_hung', x: 20, y: 7 },
    { id: 'wall_torch', x: 23, y: 7 }, { id: 'kh_banner_hung', x: 26, y: 7 }, { id: 'wall_torch', x: 28, y: 7 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[13, 10], [27, 10], [27, 16], [13, 16]]),
  spawns: Object.freeze([]),
  stations: Object.freeze({}),
  exits: Object.freeze([]),
  start: Object.freeze([15, 13]),
  /* the whole pit, the stand and the walls */
  frame: Object.freeze([10, 4, 21, 16]),
  maskHash: '06bf4f85',
});
