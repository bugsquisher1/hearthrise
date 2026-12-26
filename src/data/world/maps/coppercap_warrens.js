// src/data/world/maps/coppercap_warrens.js — the ore ground: the goblins' copper diggings.
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with
// `node tests/world-core.mjs --hashes` after changing what blocks a step.
//
// THE GRID (designer 2026-10-18, authored for KIT §4b): down the adit into the Spoil Heap, east
// along the Copper Face to the Tool Store, over the Drop on a plank bridge (x51, y20-22: the map's
// ONE 1-tile choke), west through the Coal Gallery and the Foreman's Cut to the Chief's Hall, and
// back up the ore-cart ramp (x7-9). Corridors are 3 wide or more; the rock pillars split the big halls.
// Wall top and wall face are both rock ('#'): the face is drawn in the wall row over the floor.
// THE CAVE'S OUTLINE (lane/a-cave-walls 2026-11-17, the Coordinator: the rooms read as boxes): every
// wall moved off the rectangles by smooth noise, every straight run over 4 cells stepped (never a
// notch that leaves a tooth), held to every pack tile, pull, node, prop, torch face, the patrol
// path and the walk between the pockets, and to the one-choke rule (every open tile in an open
// 3x3 but the bridge); 986 open tiles where there were 981. The pillars and the chasm rows stand.
// The chasm ('~') blocks a step, not a shot; its two end lips are part of it.
//
// ART (style 1): `warrens_ground` (art/world/warren) is painted by rule from these rows, its floors, walls and
// chasm and what stands against the rock: tools/world-art/warrens-ground.mjs. The pieces that stand on the
// floor come from tools/world-art/import-ground-pieces.mjs.
//
// The pockets, packs, pull tiles and route are src/data/hunt-grounds.js `coppercap_warrens`;
// `spawns` here lists every pack tile at full density so the map lint proves each is open floor.
import grid from './coppercap_warrens.grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Coppercap Warrens',
  kind: 'hunt',
  hunts: Object.freeze(['coppercap_warrens', 'coppercap_warrens_called']),
  outdoor: false,
  light: 'cellar',
  ground: 'warrens_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the ore they are cutting (hunt-grounds.js `gather` lists the same tiles) */
    { id: 'cw_ore_lumps', x: 4, y: 9 }, { id: 'cw_ore_lumps', x: 16, y: 13 }, { id: 'cw_ore_lumps', x: 3, y: 11 }, { id: 'cw_ore_lumps', x: 27, y: 7 },
    { id: 'cw_ore_lumps', x: 41, y: 5 }, { id: 'cw_ore_lumps', x: 30, y: 12 }, { id: 'cw_green_boulders', x: 39, y: 12 }, { id: 'cw_ore_lumps_iron', x: 56, y: 9 },
    { id: 'cw_ore_lumps_iron', x: 48, y: 11 }, { id: 'cw_coal_heap', x: 45, y: 28 }, { id: 'cw_coal_heap', x: 57, y: 27 }, { id: 'cw_coal_heap', x: 44, y: 35 },
    { id: 'cw_coal_heap', x: 57, y: 30 }, { id: 'cw_ore_lumps_iron', x: 22, y: 30 }, { id: 'cw_ore_lumps_iron', x: 35, y: 29 }, { id: 'cw_ore_lumps_gold', x: 2, y: 30 },
    { id: 'cw_ore_lumps_gold', x: 2, y: 34 },
    /* the Drop: the plank bridge (the one 1-tile choke), two spans meeting on one pair of posts so it lands on both rims */
    { id: 'cw_plank_bridge_wide', x: 51, y: 21 }, { id: 'cw_plank_bridge_wide', x: 51, y: 23 },
    /* torches on the wall faces, lanterns on posts where the goblins work, a brazier at the heap */
    { id: 'wall_torch', x: 12, y: 5 }, { id: 'wall_torch', x: 31, y: 2 }, { id: 'wall_torch', x: 40, y: 4 }, { id: 'wall_torch', x: 50, y: 31 },
    { id: 'wall_torch', x: 29, y: 30 }, { id: 'wall_torch', x: 5, y: 24 }, { id: 'wall_torch', x: 11, y: 24 }, { id: 'brazier', x: 5, y: 13 },
    { id: 'cw_lantern_post', x: 20, y: 12 }, { id: 'cw_lantern_post', x: 26, y: 6 }, { id: 'cw_lantern_post', x: 42, y: 10 }, { id: 'cw_lantern_post', x: 44, y: 27 },
    { id: 'cw_lantern_post', x: 22, y: 29 }, { id: 'cw_lantern_post', x: 54, y: 5 }, { id: 'cw_lantern_post', x: 47, y: 25 },
    /* P0 the Spoil Heap: timbers for the galleries, a wrecked cart, the rails up from the ramp */
    { id: 'cw_timber_stack', x: 5, y: 14 }, { id: 'cw_timber_stack', x: 14, y: 7 }, { id: 'collapsed_cart', x: 17, y: 8 }, { id: 'cw_rails', x: 8, y: 16 },
    { id: 'cw_rails', x: 8, y: 17 }, { id: 'cw_rails', x: 8, y: 18 }, { id: 'cw_rails', x: 8, y: 19 }, { id: 'cw_rails', x: 8, y: 20 },
    { id: 'cw_rails', x: 8, y: 21 }, { id: 'cw_rails', x: 8, y: 22 }, { id: 'cw_rails', x: 8, y: 23 }, { id: 'cw_rails', x: 8, y: 24 },
    /* P1 the Copper Face: his totem over it */
    { id: 'cw_helm_totem', x: 34, y: 4 },
    /* P2 the Tool Store: picks by the barrel, the pots they stole */
    { id: 'cw_pick_crate', x: 56, y: 16 }, { id: 'cw_pick_barrel', x: 48, y: 16 }, { id: 'cw_tool_rack', x: 51, y: 4 }, { id: 'cw_pot_stack_tall', x: 48, y: 18 },
    { id: 'sack_pile', x: 51, y: 3 }, { id: 'cw_green_boulders', x: 56, y: 15 },
    /* P5 the Chief's Hall: the full cart at the ramp foot, the copper they are pouring, his pots */
    { id: 'cw_ore_cart', x: 6, y: 26 }, { id: 'cw_pot_stack', x: 2, y: 32 }, { id: 'cw_pot_stack_tall', x: 12, y: 27 }, { id: 'cw_melting_pot', x: 12, y: 33 },
    { id: 'cw_stew', x: 14, y: 33 }, { id: 'cw_dice_crate', x: 14, y: 34 }, { id: 'cw_goblin_bedroll', x: 11, y: 35 }, { id: 'cw_candle_skull', x: 13, y: 35 },
    { id: 'cw_drying_hides', x: 3, y: 33 }, { id: 'cw_crate_stolen', x: 4, y: 35 },
    /* stone teeth and spoil along the walls */
    { id: 'cw_green_boulders', x: 36, y: 5 }, { id: 'cw_stalagmite', x: 11, y: 6 }, { id: 'cw_stalagmite', x: 31, y: 8 }, { id: 'cw_green_boulders', x: 26, y: 11 },
    { id: 'cw_stalagmite', x: 7, y: 12 }, { id: 'cw_stalagmite', x: 11, y: 26 }, { id: 'cw_stalagmite', x: 14, y: 29 }, { id: 'cw_stalagmite', x: 31, y: 29 },
    { id: 'cw_timber_stack', x: 48, y: 30 }, { id: 'cw_pick_barrel', x: 35, y: 35 }, { id: 'cw_stalagmite', x: 9, y: 36 },
    { id: 'cw_stalagmite', x: 28, y: 36 }, { id: 'cw_stalagmite', x: 32, y: 36 },
    /* the shaft in the east (lane/art-gen 2026-12-07): the windlass over it, what comes up, what broke */
    { id: 'cw_timber_prop', x: 58, y: 26 }, { id: 'cw_bucket_chain', x: 58, y: 27 }, { id: 'cw_windlass', x: 57, y: 28 }, { id: 'cw_ore_sacks', x: 58, y: 29 },
    { id: 'cw_slag_heap', x: 57, y: 26 }, { id: 'cw_pick_stuck', x: 56, y: 27 }, { id: 'cw_broken_wheelbarrow', x: 57, y: 29 }, { id: 'cw_rope_coil', x: 56, y: 28 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[27, 9], [31, 9], [31, 11], [27, 11]]),
  spawns: Object.freeze([
    [13, 10], [14, 11], [13, 12], [12, 11], [14, 10], [14, 12], [12, 12], [12, 10],
    [37, 7], [38, 8], [37, 9], [36, 8], [38, 7], [38, 9], [36, 9], [36, 7],
    [52, 10], [53, 11], [52, 12], [51, 11], [53, 10], [53, 12], [51, 12], [51, 10],
    [53, 33], [54, 34], [53, 35], [52, 34], [54, 33], [54, 35], [52, 35], [52, 33],
    [26, 32], [27, 33], [26, 34], [25, 33], [27, 32], [27, 34], [25, 34], [25, 32],
    [7, 30], [8, 31], [7, 32], [6, 31], [8, 30], [8, 32], [6, 32], [6, 30],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 9, y: 0, to: 'town_common' }]),
  start: Object.freeze([9, 1]),
  /* 94d2e4af -> 78c06343: the storytelling scenes' fixtures (lane/art-gen 2026-12-07) */
  maskHash: '78c06343',
});
