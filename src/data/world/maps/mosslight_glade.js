// src/data/world/maps/mosslight_glade.js — the spring ground: where the Meadowbrook rises, under the Warrens' copper hill.
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with
// `node tests/world-core.mjs --hashes` after changing what blocks a step.
//
// THE GRID (designer 2026-10-21, lane c-ground-16-31, authored for KIT §4b like the Thicket): the brook
// ('~') runs the full width from the springs in the east, so the glade is two banks. Six clearings on a
// loop joined by 3-wide paths: south of the brook the Crow Field and the Poachers' Camp, over the goblins'
// sluice boards (x44, y19-23: the map's ONE 1-tile choke) the Sluice, the Mosslight Springs, Rook's Hide
// (the ruined spring-house) and Vine Hollow, then back over the ford (x8-10, three wide). Every open tile
// lies in an open 3x3 except the boards. The thicket ('#') blocks a step and a shot and counts as trees.
//
// ART (redrawn 2026-12-26): one painted sheet, floors, brook, willows and all, by tools/world-art/glade-ground.mjs. The sluice, the standing
// stones and Rook's ruined spring-house are props; the five creatures are the glade set (lane b-mosslight-art, 2026-10-22).
//
// The pockets, packs, pull tiles and route are src/data/hunt-grounds.js `mosslight_glade`;
// `spawns` here lists every pack tile at full density so the map lint proves each is open floor.
import grid from './mosslight_glade.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Mosslight Glade',
  kind: 'hunt',
  /* the ground itself first, then the world boss's room, the springs at the head of the brook (src/data/world-boss.js) */
  hunts: Object.freeze(['mosslight_glade', 'mill_pond']),
  outdoor: true,
  light: 'day',
  ground: 'mosslight_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* what stands in the wood's own edge: the spring-house the poachers sleep by, and the goblins' wheel at the Sluice (the willows and the caps are in the paint) */
    { id: 'mg_spring_house', x: 19, y: 3 }, { id: 'mg_sluice_wheel', x: 53, y: 17 },
    /* one old oak on the bank, where no hero walks behind it */
    { id: 'th_oak', x: 17, y: 24 },
    /* the crossing: the goblins' sluice boards (the one 1-tile choke: two spans meeting on one pair of posts, bank to bank;
       one 75 px deck left the hero wading its south row, Tyler 2026-11-14). The ford's stones are in the paint, one under every step */
    { id: 'cw_plank_bridge_wide', x: 44, y: 21 }, { id: 'cw_plank_bridge_wide', x: 44, y: 23 },
    /* the trees in the open: each stands on a tile that blocks a step, and the gather nodes (hunt-grounds.js `gather`) are among them */
    { id: 'pine', x: 6, y: 26 }, { id: 'pine', x: 19, y: 34 }, { id: 'pine', x: 8, y: 35 }, { id: 'pine', x: 5, y: 4 }, { id: 'pine', x: 12, y: 17 }, { id: 'pine', x: 32, y: 28 }, { id: 'pine', x: 46, y: 35 }, { id: 'pine', x: 33, y: 10 },
    { id: 'mb_hollow_oak', x: 4, y: 10 }, { id: 'mg_moss_boulder', x: 3, y: 10 }, { id: 'pine', x: 42, y: 26 }, { id: 'mb_hollow_oak', x: 14, y: 4 },
    /* what glows */
    { id: 'mg_giant_mushrooms', x: 21, y: 25 }, { id: 'mg_giant_mushrooms', x: 15, y: 12 }, { id: 'mg_giant_mushrooms', x: 41, y: 18 }, { id: 'mg_giant_mushrooms', x: 57, y: 3 },
    { id: 'mg_thin_mushrooms', x: 20, y: 26 }, { id: 'mg_thin_mushrooms', x: 6, y: 34 }, { id: 'mg_thin_mushrooms', x: 42, y: 2 }, { id: 'mg_thin_mushrooms', x: 56, y: 6 }, { id: 'mg_thin_mushrooms', x: 5, y: 12 }, { id: 'mg_thin_mushrooms', x: 34, y: 36 }, { id: 'mg_thin_mushrooms', x: 24, y: 12 },
    /* P0 the Crow Field: what the poachers leave when they skin a wolf */
    { id: 'bone_pile', x: 8, y: 28 }, { id: 'bone_pile', x: 18, y: 34 }, { id: 'skull', x: 12, y: 35 }, { id: 'mg_moss_boulder', x: 5, y: 29 }, { id: 'mg_moss_log', x: 16, y: 25 },
    /* P1 the Poachers' Camp: a fire, a cart and the skinning block */
    { id: 'collapsed_cart', x: 47, y: 28 }, { id: 'mg_pelt_rack', x: 33, y: 35 }, { id: 'chopping_block', x: 35, y: 35 }, { id: 'barrels', x: 48, y: 31 }, { id: 'crates', x: 48, y: 32 }, { id: 'brazier', x: 37, y: 29 }, { id: 'sack_pile', x: 31, y: 29 }, { id: 'straw', x: 34, y: 34 },
    /* P2 the Sluice: the goblins wash the Warrens' ore in the spring run; one track runs from the vein down to the cart */
    { id: 'mg_copper_rock', x: 41, y: 12 }, { id: 'mg_copper_rock', x: 50, y: 16 }, { id: 'mg_copper_rock', x: 52, y: 12 },
    { id: 'cw_rails', x: 41, y: 13 }, { id: 'cw_rails', x: 41, y: 14 }, { id: 'cw_mine_cart', x: 41, y: 15 }, { id: 'cw_tool_rack', x: 40, y: 11 }, { id: 'cw_copper_pots', x: 52, y: 14 },
    /* P3 the Mosslight Springs: the brook rises here, and the moss glows */
    { id: 'mg_standing_stones', x: 54, y: 7 }, { id: 'mg_moss_log', x: 40, y: 7 }, { id: 'mb_reeds', x: 55, y: 2 }, { id: 'mb_reeds', x: 44, y: 2 },
    /* P4 Rook's Hide: the ruined spring-house the poachers camp in, and the pilgrims' spring against the north rock (the pool in its ring of
       stones, an offering stone, a staff left on a rock, a reed mat, a herb basket) */
    { id: 'mg_carved_stone', x: 24, y: 2 }, { id: 'corner_rubble', x: 25, y: 2 }, { id: 'corner_rubble', x: 31, y: 10 }, { id: 'barrel_broken', x: 23, y: 7 }, { id: 'loot_bag', x: 25, y: 11 }, { id: 'mg_copper_basin', x: 24, y: 10 },
    { id: 'mg_spring_pool_stones', x: 27, y: 1 }, { id: 'mg_offering_stone', x: 29, y: 1 }, { id: 'mg_pilgrim_staff', x: 31, y: 1 }, { id: 'mg_reed_mat', x: 30, y: 2 }, { id: 'mg_herb_basket', x: 32, y: 2 },
    /* P5 Vine Hollow: where the vines drag the moss, and the poachers' blind over it */
    { id: 'mg_hunters_blind', x: 7, y: 2 }, { id: 'mg_vine_coil', x: 4, y: 6 }, { id: 'mg_vine_coil', x: 13, y: 12 }, { id: 'mb_fallen_log', x: 6, y: 12 },
    /* the mossy corner by the ford */
    { id: 'mg_glowing_moss_rock', x: 6, y: 16 }, { id: 'mg_copper_trickle', x: 7, y: 16 }, { id: 'mg_frog_rock', x: 7, y: 18 }, { id: 'mg_carved_stump', x: 12, y: 15 }, { id: 'mg_fallen_cairn', x: 10, y: 17 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[7, 27], [11, 27], [11, 33], [7, 33]]),
  spawns: Object.freeze([
    [14, 29], [15, 30], [14, 31], [13, 30], [15, 29], [15, 31], [13, 31], [13, 29],
    [40, 31], [41, 32], [40, 33], [39, 32], [41, 31], [41, 33], [39, 33], [39, 31],
    [46, 13], [47, 14], [46, 15], [45, 14], [47, 13], [47, 15], [45, 15], [45, 13],
    [50, 3], [51, 4], [50, 5], [49, 4], [51, 3], [51, 5], [49, 5], [49, 3],
    [28, 5], [29, 6], [28, 7], [27, 6], [29, 5], [29, 7], [27, 7], [27, 5],
    [10, 7], [11, 8], [10, 9], [9, 8], [11, 7], [11, 9], [9, 9], [9, 7],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 33, to: 'town_common' }]),
  start: Object.freeze([1, 33]),
  maskHash: '2f1f50eb',
});
