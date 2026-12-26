// src/data/world/maps/wickstead.js — the farm ground: a burned farmstead on the Thicket road, where the Meadowbrook leaves the wood.
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with
// `node tests/world-core.mjs --hashes` after changing what blocks a step.
//
// THE GRID (designer 2026-10-28, lane b-greenhaven-6, authored for KIT §4b like the Thicket and the Glade): the
// Meadowbrook ('~') runs north to south past the farm, so the stead is two banks. Six yards on a loop joined by
// 3-wide lanes: on the west bank the Rick Yard (in from the Thicket road) and the Granary, over the farm's
// footbridge (y8, x28-31: the map's ONE 1-tile choke) the Barn, the Orchard and the Burned House, then back over
// the cattle ford (y30-32, three wide) to the Cart Shed. Every open tile lies in an open 3x3 except the
// footbridge. The hedges and the wood ('#') block a step and a shot and count as trees.
//
// ART (redrawn 2026-12-26): the open ground is painted in the game (src/data/world/open-grounds.js); `wickstead_ground` holds only the hedges, the wood and the trees in it
// round it (tools/world-art/wood-ground.mjs). The farm's own things are the stead set's `wk_*` (tools/world-art/import-ground-pieces.mjs). The four creatures reuse shipped style-1 units, the same animal under a new
// row (as the Drain Rat is the cellar's Giant Rat): Granary Rat = rat, Barn Wasp = hive_wasp, Barn Spider =
// cistern_spider, Turncoat = glade_poacher (hunt-grounds.js header).
//
// The pockets, packs, pull tiles and route are src/data/hunt-grounds.js `wickstead`;
// `spawns` here lists every pack tile at full density so the map lint proves each is open floor.
import grid from './wickstead.grid.js';
import { WICKSTEAD_GROUND } from '../open-grounds.js';
export default Object.freeze({
  id: grid.id,
  name: 'Wickstead',
  kind: 'hunt',
  hunts: Object.freeze(['wickstead']),
  outdoor: true,
  light: 'day',
  ground: 'wickstead_ground',
  streets: WICKSTEAD_GROUND,
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the gather nodes (hunt-grounds.js `gather`, INERT until the gather engine lands): the full sprite on each node's tile */
    { id: 'wk_old_barn', x: 38, y: 2 },
    { id: 'wk_hay_rick', x: 42, y: 3 }, { id: 'wk_hen_coop', x: 44, y: 2 }, { id: 'wk_well_head', x: 52, y: 3 },
    { id: 'wk_scarecrow', x: 10, y: 7 }, { id: 'wk_turncoat_kit', x: 46, y: 36 }, { id: 'wk_fence_run', x: 16, y: 9 }, { id: 'wk_fence_run', x: 17, y: 9 }, { id: 'wk_fence_run', x: 18, y: 9 },
    { id: 'pine', x: 7, y: 14 }, { id: 'wk_stook', x: 20, y: 14 }, { id: 'pine', x: 7, y: 25 },
    { id: 'pine', x: 5, y: 3 }, { id: 'pine', x: 21, y: 3 }, { id: 'pine', x: 5, y: 9 },
    /* the Orchard: the picked crates in the open, the old trees in the hedge behind, so none stands in front of a hero */
    { id: 'wk_apple_crates', x: 39, y: 17 }, { id: 'woodpile', x: 56, y: 17 }, { id: 'wk_spilled_crates', x: 39, y: 24 }, { id: 'wk_apple_crates', x: 56, y: 24 },
    { id: 'wk_apple_tree', x: 42, y: 15 }, { id: 'wk_apple_tree', x: 45, y: 15 }, { id: 'wk_apple_tree', x: 51, y: 15 }, { id: 'wk_apple_tree', x: 54, y: 15 }, { id: 'wk_apple_tree', x: 37, y: 20 },
    /* the farm's own buildings, each in the hedge at its yard's side: what the rats and the Turncoats took */
    { id: 'wk_granary', x: 1, y: 6 }, { id: 'wk_cart_shed', x: 23, y: 29 }, { id: 'wk_burned_house', x: 40, y: 28 },
    { id: 'pine', x: 5, y: 35 }, { id: 'pine', x: 21, y: 35 }, { id: 'pine', x: 12, y: 37 },
    { id: 'pine', x: 18, y: 23 },
    /* the corner nobody came back to cut: standing wheat with its scarecrow, and the harvest wagon left in front of it */
    { id: 'wk_wheat_field', x: 22, y: 13 }, { id: 'wk_harvest_wagon', x: 23, y: 18 },
    /* the crossings: the ford stones, and the footbridge over the one 1-tile choke (y8): a log raft as long as the brook is
       wide, centred on it (footprint 2 wide at x29-30), resting a few pixels on each bank; the water runs on under it
       (lane/a-ground-seams 2026-11-16: the row was an earth causeway painted flat on the brook). The cattle ford is the brook
       with a stone on every one of its twelve open tiles, as the Thicket's and the Glade's fords are (lane/a-ground-paths
       2026-11-17: it was a square of dirt stamped through the brook), each tile its own laying of the meadow stones (lane/a-cave-walls:
       one cluster stamped twelve times read as a grid; seam-grounds.mjs FORD_STONES, no two neighbours alike) */
    { id: 'mb_stepping_stones_1', x: 28, y: 30 }, { id: 'mb_stepping_stones_2', x: 29, y: 30 }, { id: 'mb_stepping_stones_3', x: 30, y: 30 }, { id: 'mb_stepping_stones_4', x: 31, y: 30 },
    { id: 'mb_stepping_stones_5', x: 28, y: 31 }, { id: 'mb_stepping_stones_6', x: 29, y: 31 }, { id: 'mb_stepping_stones_1', x: 30, y: 31 }, { id: 'mb_stepping_stones_2', x: 31, y: 31 },
    { id: 'mb_stepping_stones_3', x: 28, y: 32 }, { id: 'mb_stepping_stones_4', x: 29, y: 32 }, { id: 'mb_stepping_stones_5', x: 30, y: 32 }, { id: 'mb_stepping_stones_6', x: 31, y: 32 },
    { id: 'wk_footbridge', x: 29, y: 8 },
    /* P0 the Rick Yard: the hay the rats nest in */
    { id: 'hay_bale', x: 8, y: 16 }, { id: 'hay_bale', x: 9, y: 16 }, { id: 'wk_stook_fallen', x: 19, y: 24 }, { id: 'wk_stook_fallen', x: 12, y: 13 }, { id: 'wk_plow', x: 14, y: 25 }, { id: 'sack_pile', x: 20, y: 17 },
    { id: 'grain_spill', x: 10, y: 24 },
    /* P1 the Granary: split sacks and spilled grain */
    { id: 'sack_stack', x: 8, y: 3 }, { id: 'sack_pile', x: 10, y: 3 }, { id: 'grain_spill', x: 18, y: 7 }, { id: 'wk_feed_barrel', x: 7, y: 8 },
    /* P2 the Barn: the loft the spiders took (its two corner webs, drawn on a wall corner, stood in the open meadow: off 2026-11-14) */
    { id: 'hay_bale', x: 38, y: 10 }, { id: 'straw', x: 53, y: 10 },
    /* P3 the Orchard: old trees, and the wasps' nests in them */
    { id: 'wasp_nest', x: 52, y: 16 }, { id: 'mb_leaf_litter', x: 41, y: 24 }, { id: 'mb_flowers', x: 54, y: 22 },
    /* P4 the Burned House: the turncoats sleep in what is left of it */
    { id: 'wk_charred_beams', x: 38, y: 30 }, { id: 'wk_charred_posts', x: 46, y: 29 }, { id: 'wk_burned_door', x: 50, y: 30 }, { id: 'wk_charred_beams', x: 53, y: 35 }, { id: 'wk_charred_posts', x: 40, y: 36 },
    { id: 'corner_rubble', x: 37, y: 33 }, { id: 'corner_rubble', x: 54, y: 32 }, { id: 'barrel_broken', x: 38, y: 36 }, { id: 'bone_pile', x: 53, y: 30 }, { id: 'brazier', x: 42, y: 30 },
    /* P5 the Cart Shed: a robbed cart and the farm's woodpile */
    { id: 'collapsed_cart', x: 7, y: 30 }, { id: 'woodpile', x: 19, y: 30 }, { id: 'chopping_block', x: 17, y: 30 }, { id: 'barrels', x: 21, y: 31 },
    /* SCENES (lane/art-gen 2026-12-07): the dairy along the farmyard's north wall (churns, the wash tub, kindling by the block) with
       the hives off to the side, and the harvest along the south wall of the east field (carts, pumpkins, the pig trough, tools) */
    { id: 'wk_milk_churns', x: 18, y: 2 }, { id: 'wk_wash_tub', x: 19, y: 2 }, { id: 'wk_firewood_block', x: 20, y: 2 }, { id: 'wk_beehives', x: 22, y: 7 },
    { id: 'wk_feed_trough', x: 48, y: 37 }, { id: 'wk_cabbage_cart', x: 50, y: 37 }, { id: 'wk_pumpkin_pile', x: 51, y: 37 },
    { id: 'wk_grain_sledge', x: 53, y: 37 }, { id: 'wk_hoe_rake', x: 55, y: 37 }, { id: 'wk_duck_puddle', x: 40, y: 37 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[3, 19], [8, 19], [8, 21], [3, 21]]),
  spawns: Object.freeze([
    [15, 18], [16, 19], [15, 20], [14, 19], [16, 18], [16, 20], [14, 20], [14, 18],
    [14, 4], [15, 5], [14, 6], [13, 5], [15, 4], [15, 6], [13, 6], [13, 4],
    [46, 5], [47, 6], [46, 7], [45, 6], [47, 5], [47, 7], [45, 7], [45, 5],
    [48, 19], [49, 20], [48, 21], [47, 20], [49, 19], [49, 21], [47, 21], [47, 19],
    [45, 32], [46, 33], [45, 34], [44, 33], [46, 32], [46, 34], [44, 34], [44, 32],
    [13, 32], [14, 33], [13, 34], [12, 33], [14, 32], [14, 34], [12, 34], [12, 32],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 20, to: 'town_common' }]),
  start: Object.freeze([1, 20]),
  maskHash: '8841e320',
});
