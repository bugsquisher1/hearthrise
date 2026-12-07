// src/data/grounds/pyre_field/map.js — THE PYRE FIELD: the high field above the Muster Barrows where Lord Krell's Binders burned the
// Banded Company's dead. Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with `node tests/world-core.mjs --hashes`
// after changing what blocks a step. Shape of the pack: src/data/grounds/shape.js.
//
// THE GRID (designer 2026-11-08, lane/b-pyre-field). The Ford is two banks and one crossing; the Slake three silt bars and two
// channels. The Pyre Field is one burnt field cut into three strips by two long rows of unlit pyres, the Great Pyre standing in the
// middle strip. Five gaps cross the rows, so the route is a ring round the Great Pyre and shutting any one gap strands nothing
// (checked: 1,613 open tiles, every one reachable from the road, every pull tile with a full box). The road comes in from the
// Muster Barrows at the south, x28-31.
// THE ROWS' EDGE WANDERS (lane/a-late-grounds-seams 2026-11-17): each pyre row was two dead-straight cells deep end to end. Seven
// bays of 3-4 cells are now cut into one of its two rows (never both, never diagonal to the other row's bay, never at a gap), so the
// row's edge steps in and out and it still blocks a step everywhere: the five gaps are the only ways across. Every bay cell is inside
// an open 3x3 and reachable from the road; no pocket's box, spawn or placed thing moved (+23 walked tiles).
//   '.' ash (earth: a burnt field, not a meadow, so the outdoor tree rule does not ask for trees on it)
//   ':' scorched earth, walked (earth; the painter lays the ash family's scorched-earth tiles here): the burn lines the Stokers
//       walked, the gaps in the pyre rows and the ring round the Great Pyre
//   '#' charred wood and the two pyre rows (thicket: blocks a step and a shot)
//   'o' a cinder pit, where a pyre burned all the way down (chasm: flat, blocks a step, hides nothing)
//   THE GREAT PYRE, x25-34 y16-20, the ground's signature 1: pf_great_pyre at (25,16), footprint 10x5. Its cells are ash in the rows and
//       its footprint blocks all 50 (they were 'P' thicket until the sprite loaded 2026-11-14: the mask hash did not move).
//
// ART: DRAWN (lane/b-barrow-art-import 2026-11-14, set `pyre`). The ground `pyre_field_ground` is painted from these rows on the Barrow
// March kit's ash family (ash, scorched earth, burnt grass, charred wood, cinder pit, and the March's grass at the rim: six pairs), and
// the burnt-out pyres along both pyre rows are in that paint (a blocked cell takes no object). Every object placed below is on a loaded set; the four coal seams were gather nodes until
// the nodes were cut (2026-11-29) and stand as scenery. Waiting on
// their sets: the burnt-out pyres (signature 2, pf_burnt_pyre and its variants) along both pyre rows at least every 10 tiles and
// round the cinder pits; the kit's hf_pyre_unlit and mu_bier_unburned in the Shroud Rows; mu_shields_leaning and hf_pikes_fallen at
// the Gate Pyres; the Stokers' iron rakes and log stacks in the Stokers' Yard.
//
// The pockets, packs, pull tiles and route are in ./pack.js `ground`; `spawns` here lists every pack tile at full density so the map
// lint proves each is open floor.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'The Pyre Field',
  kind: 'hunt',
  hunts: Object.freeze(['pyre_field']),
  outdoor: true,
  light: 'day',
  ground: 'pyre_field_ground',
  legend: grid.legend,
  rows: grid.rows,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* THE GREAT PYRE, signature 1: ten by five at (25,16), the officers' pyre, its embers still turning. Four cold braziers stand at
       the corners of the burn line round it, where the Binders kept watch */
    { id: 'pf_great_pyre', x: 25, y: 16 },
    { id: 'pf_iron_brazier_cold', x: 23, y: 15 }, { id: 'pf_iron_brazier_cold', x: 37, y: 15 },
    { id: 'pf_iron_brazier_cold', x: 23, y: 21 }, { id: 'pf_iron_brazier_cold', x: 37, y: 21 },
    /* SCENES (lane/art-gen 2026-12-07): each pocket's things stand together as one scene at its edge, and the pull boxes' middles are
       left as open floor to fight on. */
    /* P0 the Gate Pyres: the death carts come up the road and tip the dead by the gate to wait their turn */
    { id: 'hf_wagon_tipped', x: 13, y: 35 }, { id: 'pf_death_cart', x: 15, y: 36 }, { id: 'pf_shroud_pair', x: 14, y: 33 },
    { id: 'bone_pile', x: 12, y: 33 }, { id: 'pf_torch_stand', x: 26, y: 33 }, { id: 'cart_wheel', x: 25, y: 31 },
    /* P1 the Shroud Rows: three biers in a line under a torch and a brazier, the last one half burned, the urns at their feet */
    { id: 'pf_iron_brazier_cold', x: 13, y: 23 }, { id: 'pf_shroud_bier', x: 14, y: 24 }, { id: 'pf_bier_half_burned', x: 16, y: 24 },
    { id: 'pf_shroud_bier', x: 18, y: 24 }, { id: 'pf_torch_stand', x: 19, y: 23 }, { id: 'pf_bone_ash_urn', x: 15, y: 25 },
    { id: 'pf_urn_spilled', x: 17, y: 26 }, { id: 'pf_shroud_pair', x: 15, y: 22 },
    { id: 'pf_floor_ash_drift', x: 13, y: 25 }, { id: 'pf_floor_bone_chips', x: 19, y: 25 }, { id: 'pf_floor_charcoal_bits', x: 7, y: 7 },
    { id: 'pf_floor_scorch_ring', x: 43, y: 24 }, { id: 'pf_floor_ember_glints', x: 38, y: 26 },
    /* P2 the Stokers' Yard: the woodpile in the north-west corner (logs, split wood, kindling, the block they split it on) and the ash
       work by the east wall (barrow, shovel, the ash they carted off) */
    { id: 'ma_log_stack', x: 5, y: 4 }, { id: 'pf_split_logs', x: 6, y: 4 }, { id: 'pf_kindling_heap', x: 8, y: 4 },
    { id: 'pf_chopping_block', x: 6, y: 6 }, { id: 'pf_kindling_bundle', x: 8, y: 6 }, { id: 'pf_long_hook', x: 5, y: 6 },
    { id: 'pf_water_buckets', x: 10, y: 3 }, { id: 'pf_pitch_pot', x: 4, y: 8 }, { id: 'ma_fire_rake', x: 9, y: 9 },
    { id: 'ma_log_stack', x: 18, y: 3 }, { id: 'ma_ash_barrow', x: 23, y: 4 }, { id: 'pf_shovel_ash', x: 24, y: 5 },
    { id: 'pf_ash_mound', x: 23, y: 6 }, { id: 'barrels', x: 23, y: 10 },
    /* P3 the Kennels: the burnt-out pits the company's dogs den in, and what they dragged there */
    { id: 'pf_charred_stump', x: 37, y: 3 }, { id: 'bones', x: 41, y: 4 }, { id: 'bone_pile', x: 50, y: 4 }, { id: 'skull', x: 51, y: 5 },
    { id: 'pf_burnt_stakes', x: 52, y: 4 },
    /* P4 the Ash Heaps: a corner of the last fight before the burning, the dead's iron still where it fell, and the company's pay */
    { id: 'ma_charred_stake', x: 40, y: 24 }, { id: 'pf_charred_shield', x: 39, y: 25 }, { id: 'pf_helm_in_ash', x: 40, y: 25 },
    { id: 'pf_scorched_banner', x: 41, y: 25 }, { id: 'pf_ember_pile', x: 42, y: 25 }, { id: 'pf_burnt_stakes', x: 39, y: 26 },
    { id: 'pf_sword_in_ash', x: 40, y: 26 }, { id: 'pf_pyre_collapsed', x: 42, y: 26 }, { id: 'coins_scattered', x: 43, y: 26 },
    { id: 'bones', x: 55, y: 17 },
    /* P5 below the Great Pyre: the officers' stores, carried up with them on a cart */
    { id: 'pf_death_cart', x: 24, y: 24 }, { id: 'barrel_broken', x: 24, y: 26 }, { id: 'sack_pile', x: 26, y: 26 }, { id: 'pf_bone_ash_urn', x: 27, y: 23 },
    /* scenery, once the gather nodes (cut 2026-11-29): coal, the pyres' charcoal */
    { id: 'cw_coal_seam', x: 22, y: 8 }, { id: 'cw_coal_seam', x: 48, y: 16 }, { id: 'cw_coal_seam', x: 54, y: 20 },
    /* ash trees the fire took, at the field's edge: the Westwood ash charred (pyre/ma_burnt_ash, the same 2x2 footprint) */
    { id: 'ma_burnt_ash', x: 4, y: 10 }, { id: 'ma_burnt_ash', x: 54, y: 11 }, { id: 'ma_burnt_ash', x: 36, y: 33 },
  ]),
  buildings: Object.freeze([]),
  /* the patrol loop, on the burn line by the road */
  path: Object.freeze([[27, 35], [32, 35], [32, 37], [27, 37]]),
  spawns: Object.freeze([
    [20, 31], [21, 32], [20, 33], [19, 32], [21, 31], [21, 33], [19, 33], [19, 31],
    [9, 19], [10, 20], [9, 21], [8, 20], [10, 19], [10, 21], [8, 21], [8, 19],
    [14, 6], [15, 7], [14, 8], [13, 7], [15, 6], [15, 8], [13, 8], [13, 6],
    [45, 6], [46, 7], [45, 8], [44, 7], [46, 6], [46, 8], [44, 8], [44, 6],
    [51, 20], [52, 21], [51, 22], [50, 21], [52, 20], [52, 22], [50, 22], [50, 20],
    [32, 23], [33, 24], [32, 25], [31, 24], [33, 23], [33, 25], [31, 25], [31, 23],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 29, y: 39, to: 'town_common' }]),
  start: Object.freeze([29, 38]),
  /* 0482efed -> e9cb2f66: bays cut into the pyre rows (header, lane/a-late-grounds-seams 2026-11-17) */
  /* e9cb2f66 -> 4d5ecae2: the pockets' things gathered into scenes at the pocket edges (lane/art-gen 2026-12-07) */
  maskHash: '4d5ecae2',
});
