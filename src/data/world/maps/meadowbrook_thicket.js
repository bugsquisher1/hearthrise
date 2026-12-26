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
// ART (redrawn 2026-12-26): its open ground is painted in the game (src/data/world/open-grounds.js), the sheet holds only the wood (tools/world-art/wood-ground.mjs).
// Before that the ground was PixelLab map 91df925a (`meadowbrook_ground`, art/world/forest-floor),
// painted from these rows with a dirt trail along the route. Trees and props stand on whole tiles;
// the gather nodes are the trees hunt-grounds.js `gather` lists, on the same tiles.
//
// The pockets, packs, pull tiles and route are src/data/hunt-grounds.js `meadowbrook_thicket`;
// `spawns` here lists every pack tile at full density so the map lint proves each is open floor.
import grid from './meadowbrook_thicket.grid.js';
import { THICKET_GROUND } from '../open-grounds.js';
export default Object.freeze({
  id: grid.id,
  name: 'Meadowbrook Thicket',
  kind: 'hunt',
  hunts: Object.freeze(['meadowbrook_thicket']),
  outdoor: true,
  light: 'day',
  ground: 'meadowbrook_ground',
  streets: THICKET_GROUND,
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* THE OLD WOOD (2026-12-26): the great trees, standing in the wood itself: oaks over the clearings, firs by the brook, birches at Birch Glade */
    { id: 'town_oak', x: 2, y: 16 }, { id: 'town_oak', x: 23, y: 14 }, { id: 'town_oak', x: 37, y: 16 }, { id: 'town_oak', x: 58, y: 15 }, { id: 'town_oak', x: 25, y: 21 }, { id: 'town_oak', x: 26, y: 24 },
    { id: 'town_fir', x: 2, y: 27 }, { id: 'town_fir', x: 33, y: 20 }, { id: 'town_fir', x: 23, y: 28 }, { id: 'town_fir', x: 58, y: 28 }, { id: 'town_spruce', x: 1, y: 13 }, { id: 'town_spruce', x: 33, y: 17 }, { id: 'town_spruce', x: 26, y: 29 }, { id: 'town_spruce', x: 34, y: 29 }, { id: 'town_dead_oak', x: 34, y: 38 }, { id: 'town_dead_oak', x: 41, y: 14 },
    { id: 'town_birch', x: 32, y: 13 }, { id: 'town_birch', x: 1, y: 4 }, { id: 'town_birch', x: 6, y: 15 }, { id: 'town_birch', x: 24, y: 17 },
    /* what the wood is made of: the fallen oak, the briar walls of Briar Hollow and the crags, each in the wood's own edge; roots and rot at the clearings' sides */
    { id: 'th_fallen_oak', x: 15, y: 10 }, { id: 'th_briar_wall', x: 52, y: 12 }, { id: 'th_briar_wall', x: 39, y: 10 }, { id: 'th_crag', x: 14, y: 12 }, { id: 'th_crag', x: 44, y: 26 }, { id: 'th_briar_wall', x: 34, y: 23 },
    { id: 'th_roots', x: 20, y: 16 }, { id: 'th_shelf_log', x: 7, y: 22 }, { id: 'th_deer', x: 43, y: 36 }, { id: 'th_deer', x: 19, y: 31 }, { id: 'th_roots', x: 54, y: 19 }, { id: 'th_bracken', x: 37, y: 19 }, { id: 'th_bracken', x: 21, y: 21 }, { id: 'th_shelf_log', x: 56, y: 33 },
    /* the gather nodes (hunt-grounds.js `gather`, INERT until the gather engine lands): the full sprite on each node's tile */
    { id: 'pine', x: 6, y: 16 }, { id: 'pine', x: 17, y: 14 }, { id: 'pine', x: 18, y: 23 }, { id: 'pine', x: 8, y: 22 },
    { id: 'pine', x: 2, y: 6 }, { id: 'pine', x: 22, y: 2 }, { id: 'pine', x: 6, y: 7 }, { id: 'oak', x: 40, y: 3 },
    { id: 'oak', x: 56, y: 6 }, { id: 'oak', x: 37, y: 17 }, { id: 'oak', x: 56, y: 17 }, { id: 'oak', x: 39, y: 23 },
    { id: 'th_clawed_stump', x: 54, y: 23 }, { id: 'mb_hollow_oak', x: 55, y: 36 }, { id: 'mb_hollow_oak', x: 39, y: 30 }, { id: 'pine', x: 4, y: 31 },
    { id: 'pine', x: 4, y: 36 }, { id: 'oak', x: 19, y: 36 },
    /* the crossings: the log bridge over the one 1-tile choke (y5), one raft as long as the brook is wide, centred on it and on
       the trail (its contact row is the logs' foot, so it lies over the walked row's feet; lane/a-ground-seams 2026-11-16: two
       short rafts a row below the trail touched neither bank), and the ford stones, one on every open tile of the brook */
    { id: 'mb_log_bridge_long', x: 30, y: 5 },
    { id: 'mb_stepping_stones_1', x: 29, y: 31 }, { id: 'mb_stepping_stones_2', x: 30, y: 31 }, { id: 'mb_stepping_stones_3', x: 31, y: 31 }, { id: 'mb_stepping_stones_4', x: 29, y: 32 },
    { id: 'mb_stepping_stones_5', x: 30, y: 32 }, { id: 'mb_stepping_stones_6', x: 31, y: 32 }, { id: 'mb_stepping_stones_2', x: 29, y: 33 }, { id: 'mb_stepping_stones_3', x: 30, y: 33 },
    { id: 'mb_stepping_stones_1', x: 31, y: 33 },
    /* reeds on the brook banks */
    { id: 'mb_reeds', x: 28, y: 3 }, { id: 'mb_reeds', x: 32, y: 7 }, { id: 'mb_reeds', x: 28, y: 30 }, { id: 'mb_reeds', x: 32, y: 30 },
    { id: 'mb_reeds', x: 28, y: 34 }, { id: 'mb_reeds', x: 32, y: 34 }, { id: 'mb_reeds', x: 32, y: 3 }, { id: 'mb_reeds', x: 28, y: 7 },
    /* P0 the woodcutters' clearing: their logs and block */
    { id: 'woodpile', x: 19, y: 15 }, { id: 'chopping_block', x: 11, y: 23 }, { id: 'th_mossy_rocks', x: 7, y: 24 }, 
     
    /* P1 Birch Glade */
    { id: 'th_mossy_rocks', x: 21, y: 7 }, { id: 'mb_fern', x: 5, y: 2 }, { id: 'mb_fern', x: 13, y: 1 }, { id: 'th_toadstools', x: 9, y: 5 },
     { id: 'pine', x: 2, y: 5 },
    /* P2 Briar Hollow: brambles and a fallen trunk */
    { id: 'th_bramble', x: 42, y: 10 }, { id: 'th_bramble', x: 55, y: 9 }, { id: 'th_bramble', x: 45, y: 2 }, { id: 'mb_fallen_log', x: 48, y: 10 },
     
    /* P3 Oak Stand */
    { id: 'th_mossy_rocks', x: 38, y: 22 }, { id: 'mb_fern', x: 55, y: 22 }, { id: 'mushrooms', x: 41, y: 16 }, { id: 'pine', x: 40, y: 15 },
    
    /* P4 Grayjaw's Den: the bones round the hollow oaks */
    { id: 'bone_pile', x: 53, y: 36 }, { id: 'bone_pile', x: 49, y: 36 }, { id: 'bone_pile', x: 55, y: 32 }, { id: 'mushrooms', x: 42, y: 36 },
     { id: 'mb_fern', x: 56, y: 30 },
    /* P5 Fern Hollow */
    { id: 'mb_fern', x: 6, y: 28 }, { id: 'mb_fern', x: 18, y: 30 }, { id: 'mb_fern', x: 14, y: 37 }, { id: 'mushrooms', x: 5, y: 34 },
    { id: 'mb_fallen_log', x: 16, y: 28 }, 
    /* the edge scatter: trees and undergrowth along the thicket */
    { id: 'bush', x: 14, y: 1 }, { id: 'bush', x: 18, y: 1 }, { id: 'bush', x: 9, y: 2 }, { id: 'pine', x: 46, y: 2 },
    { id: 'th_bramble', x: 20, y: 7 }, { id: 'th_mossy_rocks', x: 38, y: 7 }, { id: 'pine', x: 57, y: 9 }, { id: 'th_bramble', x: 42, y: 11 },
    { id: 'oak', x: 45, y: 11 }, { id: 'th_mossy_rocks', x: 50, y: 15 }, { id: 'rocks', x: 20, y: 17 }, { id: 'pine', x: 36, y: 20 },
    { id: 'oak', x: 57, y: 21 }, { id: 'rocks', x: 45, y: 24 }, { id: 'th_bramble', x: 6, y: 27 }, { id: 'th_mossy_rocks', x: 16, y: 27 },
    { id: 'pine', x: 44, y: 28 }, { id: 'oak', x: 52, y: 28 }, { id: 'th_den', x: 38, y: 35 }, { id: 'th_mossy_rocks', x: 10, y: 37 },
    { id: 'oak', x: 45, y: 37 }, { id: 'rocks', x: 15, y: 38 }, { id: 'bush', x: 51, y: 38 },
    /* the edge scatter: flowers, leaves and ferns in the grass */
    { id: 'th_bracken', x: 53, y: 2 },  { id: 'th_toadstools', x: 41, y: 3 }, 
     { id: 'th_bracken', x: 9, y: 7 }, { id: 'mb_fern', x: 44, y: 10 }, { id: 'mb_fern', x: 49, y: 17 },
    { id: 'mb_fern', x: 38, y: 20 }, { id: 'mb_fern', x: 50, y: 20 }, { id: 'th_toadstools', x: 7, y: 21 }, 
    { id: 'mb_fern', x: 50, y: 36 }, { id: 'th_bracken', x: 52, y: 37 },
    /* SCENES (lane/art-gen 2026-12-07): a woodcutter's spot in the north-west clearing, a forager's camp in the south-west one (a
       dead fire, a spilled basket, a deer the wolves left), and the wood's small things by the east brambles */
    { id: 'mb_axe_stump', x: 4, y: 4 }, { id: 'mb_cut_log_pile', x: 6, y: 4 },
    { id: 'mb_old_campfire', x: 17, y: 35 }, { id: 'mb_forager_basket', x: 18, y: 34 }, { id: 'mb_deer_bones', x: 14, y: 34 },
    { id: 'mb_hunter_snare', x: 15, y: 36 }, { id: 'mb_mossy_boulder', x: 20, y: 34 },
    { id: 'mb_berry_bush', x: 54, y: 17 }, { id: 'mb_mushroom_ring', x: 41, y: 16 }, { id: 'mb_bird_nest', x: 54, y: 8 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[7, 17], [11, 17], [11, 21], [7, 21]]),
  spawns: Object.freeze([
    [14, 16], [15, 16], [18, 16], [12, 22], [13, 22], [19, 20], [17, 17], [17, 22],
    [17, 3], [18, 4], [19, 3], [14, 3], [20, 5], [15, 3], [13, 6], [15, 6],
    [48, 8], [52, 9], [46, 4], [54, 6], [53, 3], [49, 3], [51, 4], [52, 4],
    [41, 21], [43, 21], [44, 19], [48, 18], [49, 23], [44, 23], [50, 20], [46, 23],
    [44, 34], [42, 36], [44, 36], [47, 36], [50, 31], [48, 36], [42, 31], [46, 30],
    [13, 31], [15, 31], [7, 31], [12, 36], [16, 33], [13, 36], [7, 35], [9, 30],
  ]),
  /* what each of a pack is doing before the heroes come (src/hunt-view/pack-life.js), in its pack's order */
  busy: Object.freeze([
    /* P0: two pups scrap and one sleeps by its mother; two more trot round the chopping block */
    [['play', 'e'], ['play', 'w'], ['lie', 'sw'], ['pace', 0, -2], ['pace', 2, 0], ['lie', 'w'], ['lie', 'e'], ['pace', -2, -1]],
    /* P1: three at a fallen deer, a wolf watching the path up from the clearing */
    [['eat', 'e'], ['eat', 'n'], ['eat', 'w'], ['play', 'e'], ['lie', 'w'], ['play', 'w'], ['watch', 's', 'sw'], ['pace', -2, 0]],
    /* P2: the briarcoats rest along the briars, a wolf watching the bridge */
    [['lie', 'e'], ['lie', 'w'], ['watch', 'w', 'sw'], ['pace', -2, 1], ['lie', 'sw'], ['pace', -2, 0], ['play', 'e'], ['play', 'w']],
    /* P3: the Dire Gray eats first, one wolf let in beside it, the rest waiting */
    [['eat', 'e'], ['eat', 'w'], ['lie', 'sw'], ['watch', 'n', 'ne'], ['lie', 'w'], ['watch', 'w', 'nw'], ['pace', 0, 2], ['lie', 'nw']],
    /* P4: Old Grayjaw lies by her den, two at her deer, the pups at play */
    [['lie', 'e'], ['eat', 'e'], ['eat', 'w'], ['play', 'e'], ['watch', 'ne', 'e'], ['play', 'w'], ['lie', 'e'], ['pace', -2, 0]],
    /* P5: two at the deer by the forager's camp, the briarcoats in the ferns, a wolf watching the ford */
    [['eat', 'e'], ['eat', 'w'], ['lie', 'se'], ['play', 'e'], ['watch', 'e', 'se'], ['play', 'w'], ['lie', 'ne'], ['pace', 2, 1]],
  ].map((rows) => Object.freeze(rows.map((r) => Object.freeze(r))))),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 19, to: 'town_common' }]),
  start: Object.freeze([1, 19]),
  /* d0ea731a -> 2fcfcff6: the storytelling scenes' fixtures (lane/art-gen 2026-12-07) */
  maskHash: '2fcfcff6',
});
