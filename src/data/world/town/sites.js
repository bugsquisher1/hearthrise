// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/sites.js — HAVORA'S BUILDINGS, SCENERY AND WAYS OUT.
//
// Plan coordinates (town/plan.js); maps/town_common.js turns them into the
// map row. What a station is built of (counters, forges, trees, rocks) is the
// station's own `props` (../stations.js), never repeated here.
//
// SITES: a building of Blueprint v0.5 x2 that has no style-1 art yet is a
// PLACEHOLDER FOOTPRINT: a painted, closed building (map-compile.js) on `site`
// ground, drawn as a flat dark block (--world-ground-site-*). It blocks a step
// like the building will; its door is where its front will be. The art lane
// replaces each one with a whole style-1 sprite in SCENERY whose footprint is the
// lot (lane/b-havora-art-2, 2026-10-26: every lot has its art, art/world/havora).
// [id, x, y, w, h, door side, door offset?] — the door sits mid-side ('s' south … 'w' west), or
// `offset` tiles along that side from its north-west end.
//
// HEARTH SQUARE'S RING (lane/b-hearth-art, 2026-10-25). Every hall is drawn facing SOUTH (the camera), so a
// building only opens onto the square from its NORTH side: the shop (square_general_store) and the storage
// (square_depot) stand side by side there, their counters on y36 facing the fire; the kill-task hunter's
// barracks takes the south lot (the depot's in the blueprint), its door yard south of it. The store and the
// barracks no longer overlap (the blueprint drew one over the other at x116-123).
// PURE ESM. Display data only.
// ════════════════════════════════════════════════════════════════════════

import { CHEST_LAYERS } from '../hearth-moods.js';

export const SITES = Object.freeze([
  /* every lot of Blueprint v0.5 x2 has its style-1 art (SCENERY, art/world/havora): no placeholder footprint is left */
].map((r) => Object.freeze(r)));

/* the buildings and things with style-1 art, in plan coordinates (a sprite's footprint from its x, y) */
export const SCENERY = Object.freeze([
  /* HEARTH SQUARE: the Great Hearth (footprint 11 x 4, x112-122 y45-48; its fire is the map's ambient loop) on its ring of
     hearthstone (the paving, tools/world-art/hearth-plaza.mjs), the ring of halls, the market stalls (trade, later), the benches,
     and the wear of the paving. lane/a-havora-art (Tyler 2026-11-16, "the hearth area to be perfect"): four standing
     braziers (2026-12-25: two at the ring's south corners, two where the lane comes up to it, on columns with no stand behind them), the benches one family, and
     no street lamp, ink-blot soot or stray puddle on the square: the Hearth is its light and its soot is in the paving */
  ['great_hearth', 112, 45], ['hearth_stair', 115, 49],
  ['square_general_store', 106, 30], ['square_depot', 118, 30], ['square_bank', 113, 16], ['square_barracks', 108, 66],
  /* the market's stalls down the square's east edge: three, not four in a ruled column (lane/fix137-hearth-chest-art, Tyler 2026-11-17:
     "symmetry is kind of weird sometimes"), at uneven gaps, a trader's stock (crates, a sack, barrels) where the fourth stood */
  ['square_market_stall', 129, 44], ['square_market_stall', 129, 49], ['square_market_stall', 129, 56],
  ['crates', 130, 52], ['sack_tall', 131, 52], ['barrels', 130, 53],
  ['hearth_brazier_tall', 111, 56], ['hearth_brazier_tall', 122, 56], ['hearth_brazier_tall', 111, 61], ['hearth_brazier_tall', 122, 61],
  /* the fuel corners either side of the Hearth, never one side's mirror (lane/fix137-hearth-chest-art, Tyler 2026-11-17: "the buckets and
     logs are exactly the same on each side"): WEST the long log stack (the station's), a split log waiting to be thrown and the fire bucket;
     EAST the charcoal sacks against the Hearth's end, the chopping block with its axe (the station's) and the bark chips it threw; the
     west's chips where the logs are carried to the fire */
  ['fuel_log', 111, 48], ['bucket', 111, 49],
  /* WHERE THE WORKERS BRING THEIR GOODS (Tyler 2026-12-26, "put all of the 'locations' around the hearth"; town/trips.js `places`): the wood pile
     is the west corner's own (with town/plants.js's stack), the ore pile lies off the ring's south-west (Tyler: "ore should maybe go into like a rock pile"), the cook fires off its south-east */
  ['town_ore_pile', 110, 53],
  ['sack_pile', 123, 45], ['square_decal_chips_b', 113, 51],
  /* Harry's firewood cart (town/folk.js wood_hauler), on the way in from the west */
  ['tc_firewood_cart', 106, 43],
  /* THE HEARTH'S WING ENDS ON THE GROUND (hearth-wings-139, Tyler 2026-11-18: "hearthwings look fine"): the wings end in dressed stone
     caps that stand on the paving as built stone does, so the scree and the moss strand laid to take in the old ragged, ivied ends are
     gone; weeds still grow in the joints by each end (flat decals that block nothing, never one side's mirror): WEST under the log stack,
     EAST behind the sacks */
  ['square_decal_tuft_b', 111, 47], ['square_decal_tuft_a', 123, 44],
  /* the square's seats over the bench stands (stations.js square_benches, x123-128 on y56 and y59: the stands are the server's, so the
     seats move, never the stands): not two rows of three identical benches (lane/fix137-hearth-chest-art, the Coordinator's review), but a
     corner at uneven gaps: the cook fires behind the back row (2026-12-26: a spit, a cauldron, the crops' crate and town/plants.js's fish rack,
     where a bench and a flower barrel stood), a hay bale and a curved bench by the front row, and a curved bench on the ring's west side */
  ['havora_cook_spit', 123, 55], ['cabbage_crate', 125, 54], ['havora_cook_cauldron', 126, 55], ['hay_bale', 124, 58], ['hearth_bench', 126, 58],
  ['hearth_bench_side', 103, 56],
  ['square_decal_chips_a', 123, 48], ['square_decal_moss_a', 131, 59],
  ['square_decal_leaves_a', 110, 58], ['square_decal_tuft_a', 103, 59],
  ['lamppost', 101, 47],
  /* the smithy and the mill (whole sprites) and their yards */
  ['smithy', 76, 38], ['npc_smith', 78, 43], ['flower_bed', 79, 45],
  ['mill', 89, 28], ['hatch', 88, 34], ['barrels', 86, 30], ['flour_sack', 87, 30], ['water_trough', 86, 33], ['hay_bale', 87, 33],
  ['floor_grate', 46, 67],
  /* HAVORA'S LOTS (art/world/havora, lane/b-havora-art-2): the gatehouse (every overground hunt leaves from its yard),
     the tavern on P07 over its cook yard, the great bridge cut to its river (havora_bridge_span, tools/world-art/bridge-span.mjs: its deck cells are 'B' deck, walked on and drawn as the river under it) */
  ['havora_gatehouse', 75, 5], ['havora_tavern', 62, 20], ['havora_bridge_span', 87, 48],
  /* lane/b-havora-polish: the gate road's bridge over the mill race (the road east to the bank no longer runs into the water)
     and the south road's bridge to the hunter's yard; lane/a-havora-art: both the span too, the river straight under each */
  ['havora_bridge_span', 92, 15], ['havora_bridge_span', 87, 72],
  ['havora_guild_hall', 114, 72], ['havora_sewer_works', 44, 56], ['havora_fisher_guild', 66, 78], ['havora_harbor_office', 98, 76],
  /* the homes: the crooked shacks NW (P01-P06), the town lots (P09-P10), the mountain (P11) and the waterfront estates (P13-P15) */
  ['havora_home_p01', 16, 14], ['havora_home_p02', 30, 16], ['havora_home_p03', 46, 14], ['havora_home_p04', 20, 36],
  ['havora_home_p05', 36, 38], ['havora_home_p06', 48, 66], ['havora_home_p09', 68, 54], ['havora_home_p10', 94, 62],
  ['havora_home_p11', 132, 20], ['havora_home_p12', 132, 46], ['havora_home_p13', 120, 74], ['havora_home_p14', 142, 66], ['havora_home_p15', 138, 80],
  /* the mine's mouth in the mountain, a fishing pier off the shore */
  ['mine_mouth', 138, 34], ['fishing_pier', 60, 94],
  /* the cook yard's stores, the training yard's rack, the farm's crates */
  ['sack_pile', 74, 31], ['barrel_planter', 58, 31], ['turnip_crate', 19, 82],
  ['well', 99, 40], ['signpost', 9, 47],
  /* THE TOWN WORKS (src/data/town-works.js): the Weighhouse's lot on the east bank, here at stage 0 and blocking from stage 0, so a stage never moves
     what a hero can walk; src/world/town-works.js draws the stage's art in its place, every stage in this frame. Its plaque stands on the high street. */
  ['havora_weighhouse_staked', 94, 55], ['havora_weighhouse_plaque', 103, 53],
  /* THE EAST QUAY (lane/a-havora-dock 2026-10-26): the estates' yard between P14 and P15, a lane of beaten earth from
     the road down to the end of P13's dock, cargo where the dock meets the lane */
  ['crates', 133, 82], ['barrels', 133, 83], ['sack_stack', 138, 74], ['cart_wheel', 139, 74], ['barrels', 157, 79], ['crates', 157, 74],

  /* THE HARBOUR SQUARE in front of P13 (lane/a-havora-dock round 3): two fish stalls, a cargo stack by the lane, lamps */
  ['square_market_stall', 123, 84], ['square_market_stall', 127, 85], ['cabbage_crate', 134, 82], ['sack_stack', 132, 82], ['sack_pile', 134, 84], ['barrel_stack', 131, 84], ['lamppost', 122, 82], ['lamppost', 130, 82], ['lamppost', 135, 86], ['havora_nets', 125, 82],
  /* THE HARBOUR (lane/a-havora-dock round 2): bollards along the quay wall and at the pier heads, nets, rope, the yard's
     capstan and hand crane */
  ['havora_bollard', 112, 89], ['havora_bollard', 118, 89], ['havora_bollard', 122, 89], ['havora_bollard', 131, 89], ['havora_bollard', 136, 89], ['havora_bollard', 140, 89],
  ['havora_bollard', 148, 89], ['havora_bollard', 160, 89], ['havora_bollard', 107, 97], ['havora_bollard', 109, 97], ['havora_bollard', 125, 99], ['havora_bollard', 127, 99],
  ['havora_bollard', 142, 96], ['havora_bollard', 144, 96], ['havora_bollard', 152, 98], ['havora_bollard', 154, 98], ['havora_nets', 133, 87],
  ['havora_nets', 154, 78], ['havora_rope_coil', 111, 89], ['havora_rope_coil', 139, 88], ['havora_rope_coil', 126, 93], ['havora_rope_coil', 115, 85], ['havora_capstan', 148, 75],
  ['havora_hand_crane', 141, 74],
  /* THE WORK YARDS' CLUTTER (lane/b-havora-polish 2026-10-26), between the stations' pieces (../stations.js) so a yard
     reads as worked in: each forge's quench trough (west of it) and bellows (east), a tool rack, charcoal sacks, crates
     and barrels between the units; the cook yard's
     barrels, flour and a bucket; hay, an armour stand and barrels round the training dummies; the quarry's spoil by the mine
     mouth (a broken barrel, sacks, a wheel, rubble) and loose stone round the heaps; a woodpile and a chopping block at the Westwood's edge; hay,
     a basket, sacks and a trough among the farm plots */
  ['water_trough', 62, 37], ['bellows', 64, 37], ['water_trough', 67, 38], ['bellows', 69, 38], ['water_trough', 60, 42], ['bellows', 62, 42],
  ['water_trough', 65, 43], ['bellows', 67, 43], ['weapon_rack', 65, 37], ['crates', 70, 38], ['sack_pile', 59, 43], ['barrels', 64, 42],
  ['barrels', 72, 32], ['flour_sack', 72, 33], ['bucket', 66, 33],
  ['hay_bale', 70, 67], ['armour_stand', 59, 66], ['barrels', 77, 69],
  /* THE TRAINING YARD (art lane 2026-11-09, the art director's yard kit): the eight dummies stand where the stations put them (stations.js,
     three fighters to each) on a ring of raked sand (ground.js). A MELEE ROW along the north edge (banners, the sword rack with the arms
     master beside it, a sparring pad, the quintain and two pells), the ARCHERY LANE down the west side running north-south, its butts at the
     north end (the small one on the grass fringe) and the archers standing south of them between the range posts, and a RUNE CORNER on the
     south edge (the ward ring and the scorch where a spell landed, the lectern), with benches and the trough beside it. The butts and the lectern are
     their stations' own (stations.js training_range, training_runes). */
  ['ty_banner', 62, 62], ['ty_sword_rack', 64, 62], ['npc_arms_master', 65, 63],
  ['ty_sparring_pad', 66, 62], ['ty_quintain', 68, 62], ['ty_pell', 73, 62], ['ty_pell', 75, 62], ['ty_banner', 77, 62],
  ['ty_range_marker', 59, 69], ['ty_range_marker', 59, 73], ['ty_arrow_stand', 61, 69],
  ['ty_bench', 62, 75], ['ty_scorch', 65, 75], ['ty_ward_ring', 68, 75], ['ty_trough', 73, 75], ['ty_bench', 76, 75],
  /* the gate sergeant, at the gatehouse's door where the heroes come back from a hunt */
  ['npc_gate_sergeant', 85, 15],
  ['barrel_broken', 137, 36], ['sack_tall', 136, 35], ['cart_wheel', 142, 38],
  ['corner_rubble', 142, 36], ['pebbles', 147, 34], ['pebbles', 157, 37], ['havora_scree_b', 156, 43], ['havora_scree_a', 150, 36],
  ['havora_scree_c', 146, 38], ['pebbles', 152, 33], ['havora_scree_d', 157, 35], ['corner_rubble', 151, 42], ['pebbles', 159, 41],
  ['havora_scree_a', 154, 46], ['pebbles', 149, 47], ['havora_scree_b', 144, 40],
  ['woodpile', -5, 45], ['chopping_block', -3, 44],
  ['hay_bale', 53, 83], ['basket', 30, 84], ['water_trough', 53, 87], ['sack_stack', 44, 84],
  /* THE ARRIVAL YARD south of the gatehouse (heroes back from a hunt stand at x78-89 y16-19, stations.js): lamps
     flanking the gate, a carter's corner of crates, sacks and a spare wheel against the tavern wall, the trough and
     hay for the horses and a well by the mill race, and a signpost on the road south toward Hearth Square */
  ['lamppost', 79, 15], ['lamppost', 88, 15],
  ['crates', 74, 15], ['apple_crate', 75, 15], ['barrels', 74, 16], ['sack_stack', 75, 16], ['cart_wheel', 76, 15],
  ['water_trough', 90, 21], ['hay_bale', 89, 21], ['well', 91, 22],
  ['lamppost', 79, 23], ['signpost', 86, 27], ['crates', 90, 26],
].map((r) => Object.freeze(r)));

/* THE SHOWPIECES the camera frames (map-compile.js `shows`, src/world/core/camera.js showAt), plan coordinates: the placed
   object, the tiles where the hero stands near it, and the tiles over which the framing eases off.
   THE GREAT HEARTH (Tyler's UI audit 2026-11-18: centred on a new hero, 1440x900 cut off its chimney, banner and crest, the
   town's best picture): from the counters (y37) down to the fuel stands (y50), Tamsin's yard (x102) to the east flank (x128),
   easing off over the field and past the flanks. `cuts`: where the World's top may cut it when its top does not fit: over the banner, else through
   its top folds, else under its tail (px under its top), never through its flame */
export const SHOWPIECES = Object.freeze([
  Object.freeze({ id: 'great_hearth', x: 112, y: 45, near: Object.freeze([102, 37, 27, 14]), fade: 6, cuts: Object.freeze([63, 82, 187]) }),
]);

/** THE BRIDGES' RAILINGS, [x, y, w, h] in plan tiles: closed to a step, so everyone crosses on the planks between them (Tyler 2026-12-26: "people walking
    right on the edge of the bridge and bypassing the railing"). Each bridge is a havora_bridge_span below its first row: a railing in its first
    row, three rows of planks, then the near railing and what hangs under it. */
export const BRIDGE_PLANKS = 3;
export const RAILS = Object.freeze(SCENERY.filter(([id]) => id === 'havora_bridge_span').flatMap(([, x, y]) => [[x, y, 8, 1], [x, Number(y) + 1 + BRIDGE_PLANKS, 8, 5 - BRIDGE_PLANKS]].map((r) => Object.freeze(r))));

/* the ways out of town onto a hunting ground's map: the mill's cellar hatch, the sewer grate */
export const EXITS = Object.freeze([
  Object.freeze({ x: 88, y: 34, to: 'mill_cellar' }), Object.freeze({ x: 46, y: 67, to: 'millrace_sewer' }),
]);

/* the districts whose painted ground has landed (map-compile.js `patches`): Hearth Square's paving, 24 x 24, framed by its kerb */
export const PATCHES = Object.freeze([Object.freeze({ terrain: 'havora_square_plaza', rect: Object.freeze([106, 36, 24, 24]) })]);

/* THE GROUND (map-compile.js `blend`): the Common family's wang16 pairs, every one chained from the same grass
   and dirt tiles (art/world/common/havora_*: recovered from the painted Common grounds; square_*_flag: the
   square's flagstone sets). The cobble lanes draw as flagstone until a cobble pair exists. */
export const BLEND = Object.freeze({
  pairs: Object.freeze(['havora_grass_earth', 'havora_grass_water', 'square_grass_flag', 'square_dirt_flag',
    /* lane/b-havora-art-2 (art/world/havora): the docks' and bridge's planks, the farm plots, the mountain's rock */
    'havora_earth_planks', 'havora_water_planks', 'havora_grass_tilled', 'havora_grass_rock', 'havora_earth_rock',
    /* lane/b-havora-polish: the quarry's gravel floor against the rock and the cart path */
    'havora_gravel_rock', 'havora_earth_gravel',
    /* lane/a-havora-dock: the stone quay where the dirt meets the water, the rocky shore under the mountain */
    'havora_water_quay', 'havora_water_rock',
    /* lane/a-havora-dock round 2: the harbour's setts quay against the earth, the water and the piers */
    'havora_earth_setts', 'havora_water_setts', 'havora_setts_planks',
    /* the Training Yard's raked sand ring on the town dirt (art/world/yard) */
    'havora_earth_sand',
    /* lane/a-havora-seams-2: the shore's beach between the meadow, the dirt and the sea (havora-floor, tools/world-art/havora-seams.mjs) */
    'havora_grass_beach', 'havora_earth_beach', 'havora_beach_water',
    /* the mountain's upper tier over its rock */
    'havora_rock_peak']),
  alias: Object.freeze({ cobble: 'flagstone', palisade: 'grass', deck: 'water' }),
  /* lane/a-havora-art (Tyler 2026-11-16, "the ground transitions look like shit"): the grass and the dirt meet on a ragged
     edge, not the blueprint's ruled one (src/world/core/ground-rough.js: drawn only, the walk mask is the plan's); each
     edge tile is one of four drawn by tools/world-art/havora-seams.mjs (seams.mjs: ragged grass and dirt, a bank on the river,
     the square's setts scattered whole into the dirt and grass) */
  rough: Object.freeze({ seed: 23, pairs: Object.freeze([Object.freeze(['grass', 'earth']),
    /* the square's setts fray into the dirt and the grass (lane/a-havora-seams-2: its band ended on one ruled line round the square):
       a band two cells wide, so its own side need run only one cell behind (deep 2) */
    Object.freeze(['earth', 'flagstone', 0.56, 0.42, 2]), Object.freeze(['grass', 'flagstone', 0.56, 0.42, 2]),
    /* the beach wanders into the meadow and the dirt as the dirt does (lane/a-havora-seams-2) */
    Object.freeze(['grass', 'beach']), Object.freeze(['earth', 'beach']),
    /* the mine yard's dirt frays into the quarry's gravel (lane/a-havora-quarry: it met it on a straight cut below the mine mouth) */
    Object.freeze(['earth', 'gravel'])]), spill: 0.62, bite: 0.38, scale: 2.6, deep: 4 }),
});

/* looping effects the map places (map-compile.js `ambient`): the Great Hearth's fire over its firebox,
   tile (117, 48) lifted 86 art px (the first Hearth's frame px (176, 262));
   and THE HEARTH CHEST on the ledge (the Burning Tower's one chest, Tyler 2026-11-14; tools/world-art/tower-art.mjs). lane/fix137-hearth-chest-art
   (Tyler 2026-11-17, "the chest doesn't feel like it fits here"): it stood on the kindling in front of the west wood bays; it now stands
   against the stone pier right of the firebox, in the corner the firebox's step makes with it, where the fire lights it: its foot at the
   hearth frame's px (230, 311), tile (119, 48) lifted 37 art px and 10 left. The town draws it only while the server sends the Tower's
   section (src/world/world-boot.js ambientHide), so it is no press that leads nowhere.
   lane/fix138-hearth-chest-big (Tyler 2026-11-17, "more 'special' ... some sort of low glow, maybe some black / green smoke leaking out maybe
   bigger as well"): the chest is 52 px wide now, so it stands on the ledge in front of the east wood bays, its left side to the firebox, its
   foot at the hearth frame's px (262, 311): tile (120, 48) lifted 37 and 10 left. It is two rows on ONE seat (CHEST_SEAT), drawn in this
   order: the chest, its smoke (over it); the town hides both together (CHEST_LAYERS). It casts no light on the stone (lane/a-chest-glow-139,
   Tyler 2026-11-18, "concentrate the color around the keyhole and fittings": its green is its keyholes' and hasps'). The seat is
   the Hearth's: a redrawn Hearth moves CHEST_SEAT, and the Tower window follows it (tools/world-art/tower-window-art.mjs chestFoot).
   THE HEARTH REDRAWN (2026-12-25, art/world/hearth/great_hearth.json): its firebox's centre is hearth px (178, 317), tile (117, 48) lifted 99
   and 2 across (the fire loop's anchor, tools/world-art/hearth-fire.mjs). The chest stands squarely on the ledge right of the firebox: its
   foot is on the ledge's lit front stones, hearth px (284, 358), tile (120, 48) lifted 58 and 12 across. */
const CHEST_SEAT = Object.freeze({ x: 120, y: 48, lift: 58, dx: 12 });
export { CHEST_LAYERS };
export const AMBIENT = Object.freeze([Object.freeze({ id: 'hearth_fire', x: 117, y: 48, lift: 99, dx: 2 }),
  ...CHEST_LAYERS.map((id) => Object.freeze(Object.assign({ id }, CHEST_SEAT)))]);
