// src/data/world/maps/mill_cellar.js — the first hunt: the cellar under the mill.
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with
// `node tests/world-core.mjs --hashes` after changing what blocks a step.
//
// ART: the room is its own (2026-12-26): the ground is painted by rule by tools/world-art/cellar-ground.mjs (`cellar_ground`,
// art/world/mill), the walls in the paint: worn flags sunk into earth, boards under the stores, a fieldstone wall with oak
// posts. The props are the Sewer kit's and the mill set's: sacks, grain, the spare millstone.
import grid from './mill_cellar.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Mill Cellar',
  kind: 'hunt',
  hunts: Object.freeze(['mill_cellar']),
  outdoor: false,
  light: 'cellar',
  ground: 'cellar_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the north wall: the stair up to the mill (the exit), the chute the grain comes down, two torches and the wasps' nest */
    { id: 'mc_stair', x: 12, y: 2 }, { id: 'mc_chute', x: 14, y: 2 }, { id: 'wall_torch', x: 6, y: 2 }, { id: 'wall_torch', x: 18, y: 2 },
    { id: 'mc_wall_shelf', x: 9, y: 2 }, { id: 'wasp_nest', x: 20, y: 2 },
    /* the north-west corner: the den the rats have heaped up from the mill's stores */
    { id: 'mc_den', x: 4, y: 3 },
    /* the mill's stores along the north wall */
    { id: 'mc_crock_rack', x: 7, y: 3 }, { id: 'mc_cask', x: 9, y: 3 }, { id: 'mc_grain_bin', x: 15, y: 3 }, { id: 'mc_flour_stack', x: 16, y: 3 },
    { id: 'sack_pile', x: 17, y: 3 }, { id: 'mc_leaning_millstone', x: 20, y: 3 }, { id: 'mc_grain_drift', x: 14, y: 4 },
    { id: 'chest', x: 21, y: 4 }, { id: 'candle', x: 20, y: 4 },
    /* the west corner: the drain the rats come up from (the way down to the Sewer) */
    { id: 'floor_grate', x: 4, y: 8 }, { id: 'barrel_broken', x: 3, y: 6 }, { id: 'mc_bone_nest', x: 3, y: 9 },
    { id: 'bone_pile', x: 4, y: 10 }, { id: 'mushrooms', x: 3, y: 11 },
    /* the east wall: a rat-gnawed corner of turnips and old crates */
    { id: 'barrels', x: 21, y: 6 }, { id: 'turnip_crate', x: 21, y: 8 },
    { id: 'mushrooms', x: 21, y: 11 },
    /* the floor */
    { id: 'brazier', x: 14, y: 9 },
    { id: 'coins_scattered', x: 18, y: 11 }, { id: 'grain_spill', x: 13, y: 6 },
    /* SCENES (lane/art-gen 2026-12-07): the miller's stores along the south wall: the flour bin, the rat poison he keeps beside it, a spare
       cog, the sack hook, and his lantern in the far corner */
    { id: 'mc_flour_bin', x: 10, y: 11 }, { id: 'mc_poison_jars', x: 11, y: 11 }, { id: 'mc_spare_gear', x: 12, y: 11 }, { id: 'mc_sack_hook', x: 13, y: 11 },
    { id: 'mc_millers_lantern', x: 20, y: 11 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[6, 5], [20, 5], [20, 10], [6, 10]]),
  spawns: Object.freeze([[11, 7], [13, 6], [5, 9], [16, 8], [19, 7], [19, 6], [17, 6], [5, 6]]),
  stations: Object.freeze({}),
  /* The drain in the west corner is where the cellar's rats come up from: the way
     down into the Millrace Sewer (src/data/hunt-tutorial.js, step "go_below"). */
  exits: Object.freeze([{ x: 12, y: 3, to: 'town_common' }, { x: 4, y: 8, to: 'millrace_sewer' }]),
  start: Object.freeze([10, 7]),
  /* The room the camera shows whole when the stage is big enough (tiles x, y, w, h):
     the floor from wall to wall, the north wall's face and the south wall. */
  frame: Object.freeze([3, 1, 19, 11]),
  maskHash: '54d9987a',
});
