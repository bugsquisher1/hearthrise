// src/data/world/maps/meadowbrook_thicket.js — the wood ground: a ring of clearings round the Meadowbrook.
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with
// `node tests/world-core.mjs --hashes` after changing what blocks a step.
//
// THE GRID (designer 2026-10-18, authored for KIT §4b): six clearings on a ring round the brook,
// joined by 3-wide paths; every open tile lies in an open 3x3 except the log bridge (x28-32, y5),
// the map's ONE 1-tile choke. The ford (x28-32, y31-33) is the way back, three wide. The brook
// ('~') blocks a step but not a shot; its grassy banks are part of it (no tileset joins water to
// thicket, so the bank stays). The thicket ('#') blocks both and counts as trees (L-TREES).
//
// ART (redrawn 2026-12-26): one painted sheet, floors, brook, great trees and all, by tools/world-art/thicket-ground.mjs.
// What stands in the open is an object on a whole tile; the gather nodes are the trees hunt-grounds.js `gather` lists, on the same tiles.
//
// The pockets, packs, pull tiles and route are src/data/hunt-grounds.js `meadowbrook_thicket`;
// `spawns` here lists every pack tile at full density so the map lint proves each is open floor.
import grid from './meadowbrook_thicket.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Meadowbrook Thicket',
  kind: 'hunt',
  hunts: Object.freeze(['meadowbrook_thicket']),
  outdoor: true,
  light: 'day',
  ground: 'meadowbrook_ground',

  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the oak that died by the den, on the wood's edge where it hides no one on the trail */
    { id: 'town_dead_oak', x: 39, y: 30 },
    /* the crossing: the log bridge over the one 1-tile choke (y5), one raft as long as the brook is wide, centered on it and on the trail
       (its contact row is the logs' foot, so it lies over the walked row's feet). The ford's stones are in the paint, one under every step */
    { id: 'mb_log_bridge_long', x: 30, y: 5 },
    /* the trees in the open: each stands on a tile that blocks a step, and the gather nodes (hunt-grounds.js `gather`) are among them */
    { id: 'th_oak', x: 6, y: 16 }, { id: 'pine', x: 17, y: 14 }, { id: 'pine', x: 18, y: 23 }, { id: 'pine', x: 8, y: 22 }, { id: 'pine', x: 4, y: 31 }, { id: 'pine', x: 4, y: 36 }, { id: 'pine', x: 40, y: 15 },
    { id: 'th_oak', x: 46, y: 2 }, { id: 'pine', x: 57, y: 9 }, { id: 'pine', x: 36, y: 20 }, { id: 'th_oak', x: 44, y: 28 },
    { id: 'th_birch', x: 2, y: 6 }, { id: 'pine', x: 2, y: 5 }, { id: 'th_birch', x: 22, y: 2 }, { id: 'th_birch', x: 6, y: 7 }, { id: 'th_birch', x: 40, y: 3 },
    { id: 'pine', x: 56, y: 6 }, { id: 'th_oak', x: 37, y: 17 }, { id: 'th_oak', x: 56, y: 17 }, { id: 'pine', x: 57, y: 21 }, { id: 'pine', x: 19, y: 36 }, { id: 'pine', x: 45, y: 37 },
    { id: 'mb_hollow_oak', x: 39, y: 23 }, { id: 'mb_hollow_oak', x: 52, y: 28 }, { id: 'mb_hollow_oak', x: 55, y: 36 }, { id: 'th_clawed_stump', x: 45, y: 11 }, { id: 'th_clawed_stump', x: 54, y: 23 },
    /* P0 the woodcutters' clearing: their logs and block */
    { id: 'woodpile', x: 19, y: 15 }, { id: 'chopping_block', x: 11, y: 23 }, { id: 'th_mossy_rocks', x: 7, y: 24 }, { id: 'rocks', x: 20, y: 17 }, { id: 'th_shelf_log', x: 7, y: 22 }, { id: 'th_bracken', x: 21, y: 21 },
    /* P1 Birch Glade: a woodcutter's spot in its corner. A deer lies here, at the Oak Stand and in Fern Hollow where the resting packs feed (pack-scenes.js) */
    { id: 'mb_axe_stump', x: 4, y: 4 }, { id: 'mb_cut_log_pile', x: 6, y: 4 }, { id: 'th_mossy_rocks', x: 21, y: 7 }, { id: 'th_bramble', x: 20, y: 7 }, { id: 'bush', x: 14, y: 1 }, { id: 'bush', x: 18, y: 1 }, { id: 'bush', x: 9, y: 2 }, { id: 'th_toadstools', x: 9, y: 6 }, { id: 'th_deer', x: 20, y: 3 },
    /* P2 Briar Hollow: brambles and a fallen trunk */
    { id: 'th_bramble', x: 42, y: 10 }, { id: 'th_bramble', x: 42, y: 11 }, { id: 'th_bramble', x: 55, y: 9 }, { id: 'th_bramble', x: 45, y: 2 }, { id: 'mb_fallen_log', x: 48, y: 10 }, { id: 'th_mossy_rocks', x: 38, y: 7 }, { id: 'th_bracken', x: 53, y: 2 }, { id: 'mb_bird_nest', x: 54, y: 8 },
    /* P3 the Oak Stand */
    { id: 'th_mossy_rocks', x: 38, y: 22 }, { id: 'th_mossy_rocks', x: 50, y: 15 }, { id: 'rocks', x: 45, y: 24 }, { id: 'mb_berry_bush', x: 54, y: 17 }, { id: 'th_roots', x: 54, y: 19 }, { id: 'th_bracken', x: 37, y: 19 }, { id: 'mb_mushroom_ring', x: 41, y: 16 }, { id: 'th_deer', x: 42, y: 21 },
    /* P4 Grayjaw's Den: the den, and the bones round it */
    { id: 'th_den', x: 38, y: 35 }, { id: 'th_deer', x: 44, y: 35 }, { id: 'bone_pile', x: 53, y: 36 }, { id: 'bone_pile', x: 49, y: 36 }, { id: 'th_shelf_log', x: 56, y: 33 }, { id: 'bush', x: 51, y: 38 },
    /* P5 Fern Hollow: a forager's camp, its fire dead, and a deer the wolves left */
    { id: 'th_bramble', x: 6, y: 27 }, { id: 'th_mossy_rocks', x: 16, y: 27 }, { id: 'th_mossy_rocks', x: 10, y: 37 }, { id: 'rocks', x: 15, y: 38 }, { id: 'mb_mossy_boulder', x: 20, y: 34 }, { id: 'th_deer', x: 14, y: 31 }, { id: 'th_bracken', x: 6, y: 29 }, { id: 'th_bracken', x: 5, y: 34 },
    { id: 'mb_old_campfire', x: 17, y: 36 }, { id: 'mb_forager_basket', x: 18, y: 34 }, { id: 'mb_hunter_snare', x: 14, y: 37 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[7, 17], [11, 17], [11, 21], [7, 21]]),
  spawns: Object.freeze([
    [15, 18], [16, 19], [15, 20], [14, 19], [16, 18], [16, 20], [14, 20], [14, 18],
    [17, 3], [18, 4], [17, 5], [16, 4], [18, 3], [18, 5], [16, 5], [16, 3],
    [50, 5], [51, 6], [50, 7], [49, 6], [51, 5], [51, 7], [49, 7], [49, 5],
    [45, 19], [46, 20], [45, 21], [44, 20], [46, 19], [46, 21], [44, 21], [44, 19],
    [51, 32], [52, 33], [51, 34], [50, 33], [52, 32], [52, 34], [50, 34], [50, 32],
    [10, 32], [11, 33], [10, 34], [9, 33], [11, 32], [11, 34], [9, 34], [9, 32],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 19, to: 'town_common' }]),
  start: Object.freeze([1, 19]),
  /* d0ea731a -> 2fcfcff6: the storytelling scenes' fixtures (lane/art-gen 2026-12-07) */
  maskHash: '2fcfcff6',
});
