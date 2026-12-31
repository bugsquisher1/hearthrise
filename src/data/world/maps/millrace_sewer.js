// src/data/world/maps/millrace_sewer.js — the first party ground: the mill race run underground.
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with
// `node tests/world-core.mjs --hashes` after changing what blocks a step.
//
// THE GRID is the hunt sim's (prototypes/hunt-sim/grid.js, the walkable grid of
// PixelLab map d9c3544c / c8ed5928, docs/design/PIXELLAB_STYLE1_KIT.md §1) with one
// change for the §4b sizing rules: the north link from the west hall to the
// channel (x18-23) was two tiles high and is three. Wall top and wall face both
// become rock ('#'); the engine draws the face wherever floor lies south of it.
// The iron bridge (x32-34, y24) is floor: it is the map's ONE deliberate 1-tile
// choke across the channel. The channel ('~') blocks a step, not a shot.
//
// ART: the ground and its walls are painted by rule by tools/world-art/sewer-ground.mjs (`sewer_ground`, art/world/sewer): setts and
// gutters in the halls, a floor of its own in every room. The props are the sewer set's.
//
// The pockets, packs and route are src/data/hunt-grounds.js `millrace_sewer`;
// `spawns` here lists the same tiles so the map lint proves each is open floor.
import grid from './millrace_sewer.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'The Sewer',
  kind: 'hunt',
  hunts: Object.freeze(['millrace_sewer', 'millrace_sewer_called', 'great_drain']),
  outdoor: false,
  light: 'cellar',
  ground: 'sewer_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* Every prop stands where PixelLab map c8ed5928 places it (the units left out): the same cell,
       the same pixels (tools/world-art/port-pixellab.mjs). */
    /* the walls: torches, the sluice at the head of the channel, outfalls, the shaft up to the street, chains (the big pieces in the walls are in the paint:
       sewer-ground.mjs STANDS) */
    { id: 'wall_torch', x: 6, y: 1 }, { id: 'wall_torch', x: 11, y: 1 }, { id: 'wall_torch', x: 0, y: 20 },
    { id: 'wall_torch', x: 7, y: 27 }, { id: 'wall_torch', x: 24, y: 1 }, { id: 'wall_torch', x: 40, y: 2 },
    { id: 'wall_torch', x: 46, y: 2 }, { id: 'wall_torch', x: 41, y: 30 }, { id: 'wall_torch', x: 51, y: 17 },
    { id: 'wall_torch', x: 45, y: 30 }, { id: 'wall_torch', x: 27, y: 23 },
    { id: 'sw_sluice', x: 27, y: 1 }, { id: 'sw_outfall', x: 15, y: 19 }, { id: 'sw_shaft', x: 4, y: 1 }, { id: 'pipe_outflow', x: 41, y: 19 },
    { id: 'hanging_chains', x: 37, y: 10 }, { id: 'hanging_chains', x: 57, y: 17 }, { id: 'hanging_chains', x: 26, y: 23 },
    /* the channel: the one bridge (placed on y25 so its deck runs under the feet of a walker on y24, the open row), two
       lanterns lost in the sewage */
    { id: 'grate_bridge', x: 33, y: 25 }, { id: 'drowned_lantern', x: 33, y: 19 }, { id: 'drowned_lantern', x: 27, y: 9 },
    /* what stands on the floor */
    { id: 'brazier', x: 7, y: 14 },
    { id: 'sw_slime_barrel', x: 36, y: 32 }, { id: 'barrels', x: 7, y: 24 }, { id: 'barrels', x: 55, y: 21 }, { id: 'barrels', x: 55, y: 29 },
    { id: 'collapsed_cart', x: 48, y: 35 }, { id: 'collapsed_cart', x: 11, y: 16 },
    /* nests by the packs, the Rat King's two and his seat, and the bones of what came before */
    { id: 'rat_nest', x: 11, y: 5 }, { id: 'rat_nest', x: 11, y: 29 }, { id: 'rat_nest', x: 41, y: 33 },
    { id: 'rat_nest', x: 54, y: 27 }, { id: 'rat_nest', x: 51, y: 19 },
    { id: 'bones', x: 46, y: 4 }, { id: 'bones', x: 51, y: 28 },
    { id: 'corner_rubble', x: 3, y: 2 }, { id: 'sw_grate_heap', x: 30, y: 2 }, { id: 'corner_rubble', x: 2, y: 33 },
    { id: 'corner_rubble', x: 50, y: 36 }, { id: 'corner_rubble', x: 57, y: 18 }, { id: 'corner_rubble', x: 15, y: 25 },
    /* SCENES (lane/art-gen 2026-12-07): the people who work the sewer left their things. The ratcatcher's camp in the north-west
       room, the flushers' patch work by the channel, a smuggler's cache in the east room, and what the water carried */
    { id: 'sw_lantern_hook', x: 3, y: 7 }, { id: 'sw_rat_cage', x: 3, y: 8 }, { id: 'sw_ratcatcher_bedroll', x: 4, y: 9 }, { id: 'sw_rat_traps', x: 3, y: 10 },
    { id: 'sw_flusher_shovel', x: 27, y: 27 }, { id: 'sw_brick_pile', x: 26, y: 27 }, { id: 'sw_rusted_valve', x: 26, y: 30 }, { id: 'sw_tally_board', x: 27, y: 24 },
    { id: 'sw_smuggler_crates', x: 57, y: 19 }, { id: 'sw_mill_sacks_wet', x: 57, y: 20 }, { id: 'sw_eel_trap', x: 57, y: 27 },
    { id: 'sw_throne', x: 55, y: 18 }, { id: 'sw_hoard', x: 52, y: 18 }, { id: 'sw_hoard', x: 57, y: 23 },
    { id: 'sw_catcher_pack', x: 3, y: 6 }, { id: 'sw_egg_sacs', x: 38, y: 3 }, { id: 'sw_egg_sacs', x: 46, y: 5 }, { id: 'sw_egg_sacs', x: 48, y: 11 },
    { id: 'sw_dig_spoil', x: 40, y: 32 }, { id: 'sw_dig_spoil', x: 41, y: 37 },
    { id: 'sw_flood_wrack', x: 25, y: 13 }, { id: 'sw_flood_wrack', x: 36, y: 30 }, { id: 'sw_flood_wrack', x: 13, y: 28 },
    { id: 'sw_lost_boot', x: 47, y: 9 }, { id: 'sw_broken_ladder', x: 44, y: 10 },
    /* the drains (the floor's wear is in the paint) */
    { id: 'floor_grate', x: 50, y: 33 }, { id: 'sw_drain_cover', x: 24, y: 17 }, { id: 'floor_grate', x: 28, y: 33 }, { id: 'floor_grate', x: 24, y: 2 },
    { id: 'sw_moss_mound', x: 30, y: 20 }, { id: 'sw_moss_mound', x: 3, y: 29 }, { id: 'sw_moss_mound', x: 40, y: 9 }, { id: 'sw_moss_mound', x: 24, y: 14 },
  ]),
  /* before what is painted in the walls (tools/world-art/sewer-ground.mjs STANDS): the scatter leaves these open */
  clear: Object.freeze([[6, 0, 10, 2], [1, 19, 5, 21], [2, 26, 6, 28], [19, 11, 22, 13], [32, 9, 36, 11], [41, 1, 45, 3], [48, 20, 50, 22], [52, 16, 57, 18], [46, 29, 50, 31]]),
  buildings: Object.freeze([]),
  path: Object.freeze([[7, 17], [12, 17], [12, 22], [7, 22]]),
  spawns: Object.freeze([
    [7, 4], [8, 3], [9, 4], [8, 5],
    [6, 31], [7, 30], [8, 31],
    [30, 27], [31, 29],
    [41, 5], [43, 5], [42, 4], [44, 6],
    [43, 35], [44, 34], [45, 35],
    [55, 23], [54, 21], [54, 25],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 21, to: 'mill_cellar' }]),
  start: Object.freeze([1, 21]),
  /* cb4d8232 -> 24ea95e2: the storytelling scenes' fixtures (lane/art-gen 2026-12-07) */
  maskHash: '24ea95e2',
});
