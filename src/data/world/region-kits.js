// src/data/world/region-kits.js — ONE ART KIT PER REGION (Tyler 2026-11-07: "region art kits").
//
// A region's hunting grounds draw from one kit: the tile family their floors are painted in, the props any of them may
// place, and the creature bodies a ground may re-pour. A ground adds at most SIGNATURE_MAX pieces of its own, its
// SIGNATURE: art placed by that ground and no other. So a new ground is a layout, a floor painted from the kit's tilesets
// and one or two new pieces, never a full art pass.
//
// The renderer reads nothing here: a map that places a kit piece pulls that piece's atlas set itself
// (src/world/scene-sets.js). The art pipeline does: tools/world-art/region-kit.mjs holds every shipped ground to its kit
// (tests/world-assets.mjs rule [kit]), and an art lane paints a new floor from `families` (port-pixellab.mjs paint).
// Every piece is style 1 on the one grid and the one palette (src/data/world/art-budget.js, palette.js); a kit never lists
// a retired set (tools/world-art/style1.mjs).
//
//   families  name → { terrains: { material: PixelLab terrain id }, tilesets: [PixelLab pro tileset id] (each the Wang pair
//             of two of those terrains), maps: [PixelLab Map Workshop map id] }. A ground's painted terrain names its
//             tilesets or its map in its sidecar (art/world/<set>/<ground>.json `pixellab`): each must be its family's.
//   props     sprite ids any ground of the region may place (a map row's `objects`)
//   units     creature bodies a ground may re-pour (at most 3 of a ground's 4: the ground pack plan's pack-distinct)
//   sets      the atlas sets the kit's own art lives in. A set not yet loaded (src/data/world/atlas-sets.js) holds a held
//             ground's art; nothing reachable may name it until it loads (style1 [s1-ref]).
//   grounds   map id → { family, signature: [sprite id] }. A signature names a piece; its variants are the ids that start
//             with it and an underscore (sl_stake_nets covers sl_stake_nets_torn), so the limit counts ideas, not the
//             cells of a prop sheet. A ground with no map row yet (held or planned) is checked the day its row lands.
//   pending   sprite ids a planned ground needs that no set carries yet, each a generation brief in art/briefs/: what
//             the ground's art lane makes (new art is spend: Tyler approves each batch).

/* Tyler 2026-11-07: "each ground adding only one or two signature pieces". */
export const SIGNATURE_MAX = 2;

const ids = (s) => Object.freeze(s.split(/\s+/).filter(Boolean));

export const REGION_KITS = Object.freeze({
  /* GREENHAVEN, the Early Access region (Tyler 2026-10-15): the kit its six grounds already share. Three tile families:
     the Meadowbrook's (Thicket, Glade, Wickstead: one Map Workshop family on the grass base 42099ab7), the Warrens' cave
     and the cut-wall sewer (Sewer, Mill Cellar). docs/design/PIXELLAB_STYLE1_KIT.md §1-2, §8. */
  greenhaven: Object.freeze({
    name: 'Greenhaven',
    families: Object.freeze({
      meadow: Object.freeze({
        terrains: Object.freeze({ grass: '42099ab7-68ef-4c41-bed9-581b37501045', dirt: '97e71544-5fcf-4e48-94b7-c809721a12be' }),
        /* dirt/grass, river/grass bank, grass/forest floor, grass/rock; Wickstead's thicket/brook bank set 9b397402 is
           recorded by its short id only (its sidecar notes) */
        tilesets: ids(`c9c1dd5d-e97b-4b81-98d3-bf275c76abbb 8cc1cd86-cc17-4cad-9fcd-419347743236 edf46cbb-9b49-43fb-84d7-fe5a237f1ecf
          caacdbce-1b55-4dad-a9b5-b76b3c872395`),
        maps: ids('91df925a-d1cb-4bcf-b440-d39cbb9b0e9e 4589f28b-7358-49ee-90f8-0501f0ca0683 efbc2aa2-e9e5-42fb-a799-3f909b2cf9fe'),
      }),
      cave: Object.freeze({ terrains: Object.freeze({}), tilesets: ids(''), maps: ids('d7bff9e2-eb36-45a3-962d-5fb4478d07b4') }),
      sewer: Object.freeze({
        terrains: Object.freeze({ water: '21786242-b96f-4315-b9c8-e5184ad0b50a', floor: '6a3a2149-5a1d-4538-826d-208c0fe94e51', wall: '040d3343-fb71-4da1-bc73-337ca576c2f3' }),
        tilesets: ids('e0c9621c-fb2d-41df-a2fe-5039b76f9893 b342fc89-d714-4d10-adc1-d3b4a62f5230'),
        maps: ids('d9c3544c-a2a0-4214-b680-749fe48a2eda a055f449-7a3a-48f2-bc74-0fcacfe32063'),
      }),
      /* UNMARKED CATACOMBS, THE VAULTS UNDER HAVORA (lane/d-catacombs 2026-11-15, the board's "2026-11-15 Unmarked Catacombs"): the Keepers' vaults under the Great
         Hearth, a Level 165 ground below the Sewer. Its floors are owed (art/briefs/ground-unmarked_catacombs.txt): worn vault flagstone, the Keepers'
         setts, the Carters' packed earth and standing water, each meeting the cut-corner vault rock. Born on hr-world-56-v2 and chained (lane/a-catacomb-art,
         gen-2026-11-17/vault-tiles, tools/world-art/catacomb-ground.mjs): flagstone is the hub; the rock and the water are raised a quarter tile behind a
         pale lime rim; the setts meet the flagstone only. The walls are a lime-washed run laid over the paint. */
      vault: Object.freeze({
        terrains: Object.freeze({
          flagstone: '4910e009-f5cb-4ad3-a791-f1f821162d4d', rock: 'd5704cc2-79d3-4f92-ac2d-a0c148306547', earth: 'a42b0770-b391-434b-8ee2-bc0e0c3ce45b',
          water: '164582a7-835e-44ef-b079-95a8cba10cbe', setts: '25040f9c-4ece-489a-9928-b76631e60dff',
        }),
        /* flagstone/rock, earth/rock, flagstone/earth, water/flagstone, water/rock, flagstone/setts */
        tilesets: ids(`6cc9b014-2ce7-4c83-8a72-b66fa2cce2f3 9fc6c7de-7bcf-44ae-b254-e1bbf3464901 c7473d04-820c-4649-a1de-c3417a2fed8f
          4f2763d2-3871-44c9-9905-779a05ed4800 577ffa4d-5edd-4573-aa6d-cc4974c0de37 344c8c76-fde8-4536-b86a-b6583ea2e550`),
        maps: ids(''),
      }),
      /* BELLSTONE CUT, THE OLD QUARRY (the designer 2026-12-13, art 2026-12-14/15): packed stone dust, squared blocks of cut bedrock and the
         black water of the flooded pit, three pro tilesets born on hr-world-56-v2 and chained on their base tiles
         (gen-2026-12-14/bellstone/cut-tiles, tools/world-art/bellstone-ground.mjs). */
      cut: Object.freeze({
        terrains: Object.freeze({ dust: '49ec6be2-7abe-426a-8631-835a6e590252', blocks: '6b022f92-6904-4e4a-8ef9-d911e309eee2', water: 'c88e371e-7aaa-4b00-b399-5fb2f8b7d29c' }),
        /* dust/blocks, water/dust, water/blocks */
        tilesets: ids('46e30720-600d-46c1-99b0-5d63e6780ea2 7c4026df-f283-473d-a518-2e821063bb65 15990bbd-9361-4d50-afda-d86c6e9fcbd9'),
        maps: ids(''),
      }),
      /* THE GALLOWS FAMILY (Gallowgate, lane/art-gen-2026-12-14 8577fac): dead winter grass, the packed crossroads road, dug grave earth and the
         old town wall's foot, the earth and wall sets chained on the grass's id; painted cell by cell (zone-grounds-2026-12-14.mjs) */
      gallows: Object.freeze({
        terrains: Object.freeze({ grass: '6693496d-5e31-4c05-99c0-7687be78d555', road: 'e9bb857f-3c8e-4d35-b6bb-a60b52ae7c98',
          earth: '9e3396fc-3722-4571-996c-8c827ac619aa', wall: '36e870b8-273e-476c-9bce-cbe29ecaf8e7' }),
        tilesets: ids('14fdfd41-8eb7-41f4-8207-d060125ab87c 3308b7e3-f2d9-42f2-9d6a-926c790fc58d 59f854b6-8b54-45ea-9de6-298bbb5d0a82'),
        maps: ids(''),
      }),
      /* THE SMELTER FAMILY (the Greenfire Smelter, 2026-12-23): the Tanyards' wet cobble and yard earth, the Charwood's char for the green slag and
         the Fell's bare rock for the clinker, all already drawn; painted cell by cell (zone-grounds-2026-12-14.mjs) */
      smelter: Object.freeze({
        terrains: Object.freeze({}),
        tilesets: ids('7d0bb45c-751f-47de-992c-a04ea89e39cb 8c4a7375-f427-45f9-88dc-6e2bef3b1cf0 9fc58670-9a4a-47ac-9a5e-f89783ee38b9'),
        maps: ids(''),
      }),
    }),
    props: ids(`
      wk_milk_churns wk_beehives wk_cabbage_cart wk_wash_tub wk_firewood_block wk_pumpkin_pile wk_feed_trough wk_grain_sledge wk_hoe_rake wk_duck_puddle
      mg_offering_stone mg_pilgrim_staff mg_spring_pool_stones mg_glowing_moss_rock mg_copper_trickle mg_carved_stump mg_herb_basket mg_frog_rock mg_fallen_cairn mg_reed_mat mc_flour_bin mc_poison_jars mc_spare_gear mc_sack_hook mc_millers_lantern uc_keeper_fire uc_pauper_shroud uc_carters_barrow uc_candle_stubs uc_bone_basket uc_grave_goods uc_skull_shelf uc_broken_coffin uc_incense_bowl uc_keepers_stool uc_iron_gate_fallen
      tc_flower_tubs tc_notice_board tc_market_baskets tc_street_lamp tc_bench_stone tc_firewood_cart tc_well_bucket tc_crate_stack_market tc_flag_post tc_cobbler_stall tc_hearth_tinder_bin tc_ember_bucket tc_soot_broom tc_warm_stones tc_hay_bale_seat tc_child_toys tc_herb_drying_rack tc_water_butt tc_pottery_stack tc_smith_quench_tub tc_grain_scale tc_pie_cart tc_lost_hat tc_rope_coils_dock
      sw_ratcatcher_bedroll sw_rat_traps sw_rat_cage sw_flusher_shovel sw_smuggler_crates sw_lost_boot sw_mill_sacks_wet sw_broken_ladder
      sw_eel_trap sw_tally_board sw_lantern_hook sw_brick_pile sw_rusted_valve sw_moss_mound sw_candle_shrine sw_coin_purse
      mb_axe_stump mb_cut_log_pile mb_hunter_snare mb_mushroom_ring mb_berry_bush mb_mossy_boulder mb_forager_basket mb_old_campfire mb_bird_nest
      cw_ore_basket cw_pick_stuck cw_goblin_bedroll cw_candle_skull cw_ore_sacks cw_dice_crate cw_timber_prop cw_slag_heap
      cw_broken_wheelbarrow cw_rope_coil cw_crate_stolen cw_bucket_chain cw_drying_hides
      barrel_broken bone_pile bread_loaf candle coins_scattered grain_spill hay_bale ladder loot_bag mushrooms pebbles sack_pile
      sack_stack skull straw support_post wasp_nest web
      barrel_stack barrels bones brazier collapsed_cart corner_rubble cracked_flagstone crates drowned_lantern exposed_dirt
      floor_grate hanging_chains moss_puddle pipe_outflow wall_chunk wall_torch
      cart_wheel chest chopping_block flour_sack sack_tall turnip_crate
      bush oak pine rocks woodpile
      wk_fence_run wk_hay_rick wk_hen_coop wk_scarecrow wk_well_head
      wk_granary wk_cart_shed wk_burned_house wk_apple_tree wk_birch wk_hawthorn wk_stook wk_stook_fallen wk_plow wk_feed_barrel wk_charred_beams wk_charred_posts wk_burned_door wk_turncoat_kit
      th_oak th_birch th_bramble th_shelf_log th_bracken th_clawed_stump th_deer th_mossy_rocks th_roots th_toadstools
      mg_spring_house mg_moss_willow mg_sluice_wheel mg_giant_mushrooms mg_moss_boulder mg_thin_mushrooms mg_vine_coil mg_copper_basin mg_pelt_rack mg_carved_stone mg_copper_rock mg_moss_log
      town_oak town_fir town_spruce town_birch town_dead_oak town_willow town_bent_pine
      herbs_hanging cw_copper_vein_spent
      mu_dug_earth mu_torn_shroud mu_coffin_lid mu_left_shovel
      square_decal_chips_a square_decal_chips_b square_decal_leaves_a square_decal_leaves_b square_decal_moss_a square_decal_moss_b
      square_decal_puddle_a square_decal_puddle_b square_decal_soot square_decal_tuft_a square_decal_tuft_b
      sw_bone_pile sw_broken_grate sw_cracked_wall sw_drowned_cart sw_fallen_sign sw_ladder_broken sw_rat_trap sw_rotten_barrel sw_rubble
      sw_sack_pile sw_sludge_puddle
      mb_fallen_log mb_fern mb_flowers mb_hollow_oak mb_leaf_litter mb_reeds mb_stepping_stones
      mb_stepping_stones_1 mb_stepping_stones_2 mb_stepping_stones_3 mb_stepping_stones_4 mb_stepping_stones_5 mb_stepping_stones_6
      cw_coal_seam cw_copper_pots cw_copper_vein cw_gold_seam cw_iron_vein cw_mine_cart cw_ore_stain cw_plank_bridge cw_plank_bridge_wide cw_puddle
      cw_rails cw_rubble cw_stalagmite cw_tool_rack
      wk_turncoat_bedroll wk_burnt_fence wk_gnawed_sack wk_fallen_wasp_nest wk_fallen_sign mc_slime_boot mc_flour_trail mc_sprung_mousetrap mc_chewed_crate
      sw_tosher_sieve sw_bat_guano sw_webbed_rat mb_poacher_fire mb_gnawed_haunch mb_torn_cloak mb_wolf_tracks mg_copper_pan mg_vined_bones mg_moss_lantern
      cw_pot_heap cw_snapped_pick cw_goblin_supper
      cw_windlass cw_ore_cart cw_lantern_post cw_ore_lumps cw_ore_lumps_iron cw_ore_lumps_gold cw_coal_heap cw_ore_chips cw_green_rocks cw_green_boulders
      cw_pot_stack cw_pot_stack_tall cw_timber_stack cw_pick_barrel cw_pick_crate cw_stew cw_bone_heap
      rat_nest sw_hoard sw_grate_heap sw_egg_sacs sw_catcher_pack sw_dig_spoil sw_flood_wrack sw_drain_cover sw_slime_barrel sw_outfall sw_sluice sw_shaft
      sw_rat_bones sw_lost_coins sw_sludge_pool sw_bent_grate sw_tosher_boot mg_snare_wire mg_bear_tracks mg_crow_feathers mg_glow_mushrooms mg_sluice_pan
      cw_ore_spill cw_torn_bedroll cw_candle_stubs cw_broken_cart cw_bone_dice mc_burst_sack mc_slime_trail mc_rat_nest mc_dropped_sieve mc_broken_lamp
      mc_grain_drift mc_flour_stack mc_cask mc_grain_bin mc_bone_nest mc_crock_rack mc_stair mc_chute mc_wall_shelf millstone
      mb_boar_wallow mb_snapped_bow mb_wolf_kill mb_spilled_quiver mb_fallen_nest wk_spilled_pail wk_dead_wasps wk_dropped_scythe wk_web_patch wk_turnip_spill
      bc_block_stack bc_split_block bc_stone_sledge bc_quarry_tools bc_windlass bc_water_butt bc_spear_stack bc_arms_crate bc_lean_to bc_cookpot
      bc_chip_heap bc_wedges bc_rope_hook bc_dropped_shield bc_bedroll bc_jackdaw_nest bc_drill_line bc_pit_puddle bc_arrow_spill bc_dice_game
      gg_broken_coffin gg_crossroads_stone gg_crow_perch gg_footprints gg_lantern_post gg_open_grave gg_rope_coil gg_sack_shroud gg_spade_pair gg_watch_brazier gg_bank_torch gg_gibbet_row
      hm_topiary hm_rose_arch hm_stone_bench hm_garden_urn hm_sundial hm_herb_beds hm_garden_lantern hm_picket_fence hm_guard_post
      qm_topiary_cone qm_topiary_tiers qm_iron_rail
      gs_slag_lumps gs_slag_spill gs_moulds_hot gs_moulds gs_bars_hot gs_bars gs_coal gs_coal_spill gs_vent gs_vent_low gs_ladle gs_crucible gs_crucible_split
      gs_tong_rack gs_tool_rack gs_fire_grate lk_quench_barrel lk_burners_hut lk_coal_heap lk_broken_kiln_door tower_soot_sacks tower_ash_heap tower_cinders_pile gs_scorch_mark`),
    units: ids(`slime hive_wasp giant_rat cellar_rat grain_beetle cellar_spider gnawler sewer_rat sewer_bat sewer_slime sewer_spider sewer_kobold rat_king_clan gray_whelp gray_wolf briarcoat_wolf
      dire_gray goblin_scavenger goblin_skulker goblin_digger hobgoblin_foreman carrion_crow glade_poacher walking_vine goblin_sluicer
      granary_rat barn_wasp barn_spider turncoat rook_poacher orchard_boar brook_bear
      shrouded_pauper keeper_dunn night_carter vault_leech bone_wall
      banded_deserter cut_jackdaw turncoat_bowman pit_drowned sergeant_brill
      body_taker gibbet_crow resurrection_woman gravedigger_ox hangman_crale
      lost_visitor quickthorn rosehip topiary_bull sir_yew
      slagling goblin_coaler turncoat_smelter crucible the_old_furnace`),
    /* vaultdead and vaultliving: the Unmarked Catacombs' bodies, its own dead and what came in from outside; vault: its painted floor and its two
       signature pieces (lane/a-catacomb-art, tools/world-art/import-catacombs-2026-11-16.mjs) */
    /* bellstone: Bellstone Cut's five bodies; quarry: its painted floor and its two signature pieces (tools/world-art/import-bellstone-2026-12-14.mjs) */
    /* mazefolk, maze: Quickthorn Maze's five, re-poured from bodies already drawn (tools/world-art/quickthorn-maze-2026-12-23.mjs), and its painted
       hedges; it stands the bigger homes' garden pieces (homes, atlas-sets.js PLACE_SETS). STAGED with the ground */
    /* smeltfolk, smelter: the Greenfire Smelter's five and its two standing pieces, re-poured from art already drawn (greenfire-smelter-2026-12-23.mjs), and
       its painted floor; it stands the Lime Kilns' and the Burning Tower's coal pieces (kilns, tower). STAGED with the ground */
    /* gallowfolk, gallows: Gallowgate's five (the Gibbet Crow re-poured by gallowgate-gibbet-crow-2026-12-15.mjs) and its floor, props (gg_*) and
       pieces, staged with the ground */
    sets: ids('mill cellarfolk sewer sewerfolk clanboss common cottage forest warren glade stead hunt vaultdead vaultliving vault bellstone quarry gallowfolk gallows mazefolk maze homes smeltfolk smelter kilns tower'),
    grounds: Object.freeze({
      mill_cellar: Object.freeze({ family: 'sewer', signature: ids('mc_den mc_leaning_millstone') }),
      millrace_sewer: Object.freeze({ family: 'sewer', signature: ids('grate_bridge sw_throne') }),
      meadowbrook_thicket: Object.freeze({ family: 'meadow', signature: ids('mb_log_bridge th_den') }),
      coppercap_warrens: Object.freeze({ family: 'cave', signature: ids('cw_melting_pot cw_helm_totem') }),
      /* mg_standing_stones (brief 41, 2026-12-05): the Springs' ring of mossed standing stones, footprint 4x2 at (54,7) against the
         south-east thicket, clear of the pack's tiles. The map row carries no comment: the map file ships in the edge payload. */
      mosslight_glade: Object.freeze({ family: 'meadow', signature: ids('mg_standing_stones mg_hunters_blind') }),
      wickstead: Object.freeze({ family: 'meadow', signature: ids('wk_footbridge wk_old_barn') }),
      /* STAGED (src/data/grounds/unmarked_catacombs): the Wood Book on its lectern in the Keepers' Room, and the ossuary's bone wall */
      unmarked_catacombs: Object.freeze({ family: 'vault', signature: ids('uc_wood_book uc_ossuary_wall') }),
      /* STAGED (src/data/grounds/bellstone_cut): the treadwheel crane over the pit and the Banded Company's weapon wagon */
      bellstone_cut: Object.freeze({ family: 'cut', signature: ids('bc_treadwheel bc_weapon_wagon') }),
      /* the gibbet row on its mound and the body cart */
      gallowgate: Object.freeze({ family: 'gallows', signature: ids('gg_winter_gibbets gg_body_cart') }),
      /* STAGED (src/data/grounds/quickthorn_maze): the fountain on its lawn and Sir Yew's empty plinth */
      quickthorn_maze: Object.freeze({ family: 'meadow', signature: ids('hm_stone_fountain statue') }),
      /* STAGED (src/data/grounds/greenfire_smelter): the furnace over its run of slag and the crane with its copper bars */
      greenfire_smelter: Object.freeze({ family: 'smelter', signature: ids('gs_furnace gs_copper_crane') }),
    }),
    /* the vault kit's four props any later ground under Havora may place (the candle niche and the iron sconce on a wall face, the stone bier,
       the Carters' hoist): art/briefs/ground-unmarked_catacombs.txt. The two signature pieces landed in set vault (lane/a-catacomb-art). */
    pending: ids('uc_niche_candles uc_sconce uc_bier uc_hoist'),
  }),

  /* THE BARROW MARCH, the 45-110 region (docs/planning/PRIORITY_BOARD.md, the ground pack plan): the Banded Company's dead
     below Hask's Ford, where the Meadowbrook's river slows. Its art was made on lane/b-hasks-ford-art and
     lane/b-muster-barrows-art. Loaded since lane/a-import-ford-art (2026-11-10): `march` (the kit's hf_ props and four of its
     bodies) and `ford` (Hask's Ford's painted ground and its two signature pieces). `muster` waits on its own import. One tile
     family, eight terrains in thirteen chained pro tilesets (read from PixelLab 2026-11-07): the Ford and the Slake paint
     the river, the Muster Barrows the mounds. The Pyre Field and Krell's Hold have a family each (ash, hold: lane/b-barrow-art-import
     2026-11-14); the coal seam is the kit's gather node until the Emberstone vein has a node kind. Props: the Ford's and the Muster's war-dead sheets, and the Greenhaven
     clutter the Ford already places. */
  barrow_march: Object.freeze({
    name: 'The Barrow March',
    families: Object.freeze({
      march: Object.freeze({
        terrains: Object.freeze({
          river: '32062820-23ec-4670-bff9-b5aab5db74fa', shallows: '40e321d1-9a47-474b-a38b-e5a96c8a9560',
          gravel: '64f28123-bfbb-4399-9b6f-a977435865aa', mud: '2fdf9b47-aff6-4510-a1cf-8461af777554',
          grass: '61a68177-5975-468e-be66-3c611c4a3203', reeds: '8a61041f-fe25-4585-be53-4afbbdd5a45e',
          thicket: 'd40b5758-d7b9-4f2a-9569-24600a967c62', barrow: 'c1295240-6b10-4a2e-84e9-4597d576c741',
          silt: '330d6904-4e64-4737-b6a4-6239f79e74d1',
        }),
        /* reeds/shallows, gravel/shallows, grass/reeds, river/reeds, mud/shallows, reeds/thicket, mud/barrow, barrow/thicket,
           river/shallows, mud/grass, grass/thicket, grass/barrow, mud/reeds. There is no river/mud, river/grass or
           river/thicket pair: deep water meets land through reeds or shallows. */
        tilesets: ids(`01014c39-90a4-483a-b14d-0e8f6a117f8e 074e66cf-785a-4fe5-b00c-cd9da2f9dd45 2b6efce3-c8b5-42cb-8db7-6c907d17c8af
          4004bd16-a3be-44a4-8752-8462ce5427ab 4a3822fd-ece9-4cbe-81b6-a43e98153a9e 7739cc60-4ffa-463d-8460-22171ae47a78
          77869a44-e3d1-4c98-80de-4c2b3beea86f 7ec1b34b-cb91-46ab-be85-4691a0cf4b01 82b5e18b-baf3-4e49-8a4d-f50f31c67841
          9a817bf5-7444-4a77-8f3b-b0b61eed4258 a16e2cb5-5f05-4dbb-b230-5cae403ca499 d2acf6a0-7c4a-49ff-af74-48981e769ebf
          deb9194f-162c-41a5-af8a-5a7937ed898d
          c62a50a3-6148-415d-88b4-b2e827e5b804 168be062-a561-4e5a-bf4f-8fb1964dd0ba ec6c96ef-8da7-4437-ab0c-a7b38cd44755
          7442c425-c417-4486-92fd-4c0f5b60d65a 5730601c-af79-4b9f-9eea-6cf5b8df42d0`),
        maps: ids('ee5f44c4-49da-446b-b26d-1a0de257fde1'),
      }),
      /* THE ASH FAMILY (brief 23, 2026-11-14): the Pyre Field's floor, every pair born on hr-world-56-v2. Ash meets scorched earth,
         cinder and charred timber; burnt grass meets scorched earth, charred timber and the March's grass. There is no ash/burnt
         grass and no scorched/charred pair: a paint grid keeps ash or timber between them (tools/world-art/barrow-grounds.mjs). */
      ash: Object.freeze({
        terrains: Object.freeze({
          ash: 'ed88d179-d866-4c6a-83e4-edc0af84b88a', scorched: '61e78317-25bf-42bb-a77c-8c79bfac95de',
          cinder: 'a613fed9-b71f-47f5-a640-6f53535f92a8', charred: '4e1250ef-7d9d-4557-b9d9-4622947dde2e',
          burnt_grass: 'c5ee7a66-e673-4fe2-8a4a-822876f73ccf', grass: '9e1580b2-3178-4872-8f45-c28befe2c460',
        }),
        tilesets: ids(`97189b07-386a-42cd-b854-727ad7172e91 a8118c34-4bca-4051-b78c-7e9d3b875e51 ae3c3036-3a26-4930-85ae-bc085b32d0ec
          ef2eed4d-1139-4738-a79f-434e5ed4dceb 27950f46-b568-4d46-bece-f3791f0996ef b54f3f77-14f5-4e95-9a65-b7a67500962e`),
        maps: ids(''),
      }),
      /* THE HOLD FAMILY (brief 29, 2026-11-14): Krell's castle floors, each material born once on the palette and chained, all at
         a median luminance of 0.027 or under so a lifted body reads 3:1 on them. Flagstone is the hub (it meets cobble, setts,
         planks and gravel); the cart road's earth meets cobble only. The walls are slices laid over the paint, not a tileset.
         The hill outside the walls (gen-2026-11-14/33-hold-hill, lane/b-hold-art) is the March's grass (the ash family's, chained)
         meeting the road's earth and the gravel path, and a gray hill rock that meets the grass only. */
      hold: Object.freeze({
        terrains: Object.freeze({
          earth: '6c769ec4-df9e-4ea6-ac56-22f35910d764', cobble: 'c5ce4639-040a-4e9b-84a7-98c29893063b',
          flagstone: '456e148f-3322-47f1-84e6-8efbad93a87c', setts: '9c3260b1-616c-4c44-b735-f5ebaae8fe39',
          planks: '6f4ca2d8-bc8a-4811-8448-c7ad1c38c123', gravel: '11bf114e-b2bf-449a-b74e-fb2556a41312',
          grass: '9e1580b2-3178-4872-8f45-c28befe2c460', rock: 'c5e4eabb-fb65-4d54-80c5-b95208f44e94',
          /* the keep's slate roof over the shut-in wall mass (lane/b-march-floors, gen-2026-11-14/34-march-floors) */
          roof: '51645f5f-dc70-43f1-9ca8-e78a61d1d1ed',
        }),
        tilesets: ids(`b2844c51-0965-47e7-8127-13e5867d7496 a828894c-b4ec-4d85-b12d-68d732738b48 dc901b7b-2852-4a9d-965b-504fc22cff0c
          a24a289a-6755-4014-9466-a08fa2b358e0 c7ab981f-32d2-4c72-987d-6c3a54999ac8 72391b8e-2fd0-4c03-884c-05c3a95238f0
          8552f1bf-4e1f-4265-b09a-bbe2710d5f9a dbb59875-0f09-406a-a4a9-79c23558a447 fc57725c-6167-42be-a7ff-9dc7020753a1
          473b8931-ad81-48ae-b5c5-3b2996b995c2`),
        maps: ids(''),
      }),
      /* THE FELL FAMILY (Hobb's Fell, lane/art-gen-2026-12-14 batch 4, fell-tiles): pine duff, the sawpit's sawdust and the fell's bare rock.
         The two pairs are not chained (each rolled its own duff), so the floor is painted cell by cell from one fill each and every border
         is redrawn from the fills' own pixels (tools/world-art/zone-grounds-2026-12-14.mjs), never from a pair's transition tiles. */
      fell: Object.freeze({
        terrains: Object.freeze({ duff: '76ca9885-18ba-4cf8-beb1-48477735b548', sawdust: 'b050359d-ed20-4ecd-b8da-7187670f30e3', rock: '651a18d4-b529-45c5-94b0-60d08be1e1a7' }),
        tilesets: ids('561ea2d8-0ca9-4f59-9116-86bfeffe706b 9fc58670-9a4a-47ac-9a5e-f89783ee38b9'),
        maps: ids(''),
      }),
      /* THE MOSS FAMILY (Sallow Moss, 88b4d50): sphagnum (its rust turned toward olive on the painted floor), cut peat, black bog water and
         cotton grass, chained on the sphagnum id; painted the same way. In the March kit: Sallow Moss is full of Krell's dead, at the March's north edge (FG-KIT) */
      moss: Object.freeze({
        terrains: Object.freeze({ sphagnum: '12df281e-1dd4-44c6-a05f-7f14d433c930', peat: 'cb01dff4-c68d-4239-86db-ac932a7aa950', water: 'de7ecff7-efff-4a02-9944-bec3d97a4a20' }),
        tilesets: ids('6f30dec2-34df-4f9b-bc48-dc2354d57a0e 39fb4c4c-b881-4462-9c35-07622ec3de03 221cead2-8ac3-44b2-aa78-7690a6fb3925 00fee00f-705e-42ee-9239-aaf3494a95c7'),
        maps: ids(''),
      }),
      /* THE SALT FAMILY (the Saltings, batch 5 and r2, the script-dimmed copies so a body reads 3:1 on the crust): salt crust, standing
         brine, the marsh's black mud and the bleached plank walk, painted the same way. */
      salt: Object.freeze({
        terrains: Object.freeze({ crust: '9d25367a-2f6e-4441-bafa-e0315e0612b8', brine: 'cdb90af6-d433-4fe4-9d88-6c0b699a2c9e', mud: 'b8d9c2a0-03d7-4353-83ef-18a9e3b33ad4',
          plank: 'a0269c29-d3f5-4c32-ae31-d441f53f462a' }),
        tilesets: ids('f809fce7-da15-4d7d-9d1f-7bcccbbcc056 ebbd297f-f2a2-4f53-9087-955e7c691b99 4bc6117b-a1f8-4159-b2af-5206c58d7463'),
        maps: ids(''),
      }),
      /* THE TAN FAMILY (the Tanyards, lane/art-gen-2026-12-14 dc33893): wet cobble, trodden mud, tan liquor and lime slurry, the three
         liquor/lime pairs chained on the base pair's ids; painted the same way (zone-grounds-2026-12-14.mjs) */
      tan: Object.freeze({
        terrains: Object.freeze({ cobble: 'bc8a1df6-1818-4e08-848a-08b83ec22ff3', mud: '3ad0de37-2269-4705-a557-7377fb7d5afb', liquor: '68cde453-fd25-4731-866d-0616d4149649' }),
        tilesets: ids('7d0bb45c-751f-47de-992c-a04ea89e39cb 6bc8e1a2-c915-4496-878d-67d1d1fb168a 67afca9e-9b73-4095-90cb-5f7a513875d7 961bce2b-c78e-46e9-b596-22081d8ba10f'),
        maps: ids(''),
      }),
      /* THE KILN FAMILY (Lime Kilns, a7aac9c): chalk rubble, ash, the chalk scarp and cut blocks, chained on the rubble id; painted the same way */
      kiln: Object.freeze({
        terrains: Object.freeze({ rubble: '5b7fea6f-799b-472e-8e5f-f9e009e4897d', ash: '1738b968-8656-4dc9-8ab7-7dd3a0185a52', scarp: '345de471-761c-4eab-a4eb-6fc88d73c1f6' }),
        tilesets: ids('c3c7bc5a-703f-4ff6-9d35-df11be57e78a 9d58075b-95d3-44c9-baa3-63042dc8bbd8 ed3e8232-9382-4f7c-9d8c-39e618d0ba70 48c61348-379d-4502-9267-b7a51f110b56'),
        maps: ids(''),
      }),
      /* THE ICEHOUSE FAMILY (the Icehouse, lane/art-gen-2026-12-14 86baa15): frozen mud frosted cold grey-blue, dusk-blue pond ice in a saw
         grid, the ochre sawdust path and trodden snow, the sawdust and snow sets chained on the mud; painted the same way */
      icehouse: Object.freeze({
        terrains: Object.freeze({ mud: '467c1874-d326-4495-8a81-a496591ff065', pond: '33321899-14cf-4644-acf5-eed3c96edc8d',
          sawdust: '2ac11031-8992-4fa2-89a1-6feee516fa03', snow: '695e92e8-3aac-4341-9a55-2ec2b01b64f9' }),
        tilesets: ids('8b1a09d4-dacd-4ff6-8dcc-d06d032ec8a8 babfbe66-46a9-4d1e-9426-31e08f532846 18b02ae6-f6e7-4774-a492-551f08c2b1c3'),
        maps: ids(''),
      }),
      /* THE GARDENS FAMILY (the Ash Gardens, lane/art-gen-2026-12-14 28fef99): the warm grey gravel walk, the pale ash beds, the grey-green
         thorn growth and the old garden wall footing, the growth and wall sets chained on the gravel; painted the same way */
      gardens: Object.freeze({
        terrains: Object.freeze({ gravel: '20392699-7941-43a8-9cf9-7a0486fb79f7', ash_bed: '07baf075-5389-4190-bded-6b30b1b47ed5',
          growth: '8db5a31a-a822-42dc-a4ad-0d3e99791b6c', wall: '38bb6243-4448-48bd-b08b-8f56de2c7cab' }),
        tilesets: ids('7a9940ff-5a11-4fcb-9532-e6be417b936e 09880361-b5a4-430c-81d6-1a1991f74c9d abea304a-06b7-48e4-98de-0ef150a03f79'),
        maps: ids(''),
      }),
    }),
    /* sm_*: Sallow Moss's props (tools/world-art/import-zone-props-2026-12-14.mjs, set moss) */
    props: ids(`sm_cotton_tufts sm_sunk_helmet sm_sunk_boots sm_broken_pike sm_red_cloth sm_bog_oak sm_cutters_cart
      sm_cutting_steps sm_peat_barrow sm_willow_basket sm_bog_myrtle sm_rushlight_post sm_turf_spade sm_turf_ricks sm_oak_root sm_cold_torch sm_cold_brazier sm_drowned_lantern
      sl_net_drying_rack sl_upturned_skiff sl_mud_helm sl_fish_basket sl_punt_pole_oars sl_eel_smokehouse_rack sl_reed_bundles sl_waterlogged_chest sl_crayfish_pots sl_drowned_banner sl_heron_bones sl_rotten_jetty sl_lantern_post_marsh sl_bog_cotton sl_mudlark_hut sl_straw_reeds sl_straw_reeds_low sl_mud_dead sl_mud_dead_sword mu_grave_spade mu_wreath_stones mu_tent_collapsed mu_campfire_kettle mu_drum_fallen mu_pike_rack mu_ration_sacks mu_grave_marker_helm mu_boots_row mu_bedroll_pack hf_ferry_bell hf_toll_table hf_rope_post hf_washed_cart hf_fish_weir hf_soldier_pack_bank hf_stone_cairn_marker hf_driftwood_pile
      kh_kitchen_cauldron kh_wine_rack kh_barracks_bunk kh_dog_kennel kh_target_butt
      pf_ash_mound pf_bier_half_burned pf_bone_ash_urn pf_brazier pf_pyre_fire pf_pyre_fire_turned pf_burnt_stakes pf_charred_beam pf_cinder_ring pf_charred_shield pf_charred_stump pf_chopping_block pf_death_cart
      pf_ember_pile pf_helm_in_ash pf_iron_brazier_cold pf_kindling_bundle pf_kindling_heap pf_long_hook pf_pitch_pot pf_pyre_collapsed
      pf_scorched_banner pf_shovel_ash pf_shroud_bier pf_shroud_pair pf_split_logs pf_sword_in_ash pf_torch_stand pf_urn_spilled pf_water_buckets
      kh_armor_stand kh_kit_chest kh_whetstone_wheel kh_guard_stool_dice kh_stocks kh_hay_bales kh_water_trough kh_shot_stack kh_shield_stack kh_arrow_bundles
      hf_banded_shield hf_helm_heap hf_kerb_ring hf_palisade_broken hf_palisade_stake hf_pike_stakes hf_pikes_fallen hf_pyre_unlit
      hf_rowboat_sunk hf_standing_stone hf_standing_stone_leaning hf_stores_heap hf_tent_torn hf_wagon_tipped
      mu_watch_stone mu_watch_stone_leaning mu_bier_unburned mu_cairn mu_coffin_lid mu_crates mu_dead_hawthorn mu_drum_split mu_grave_goods mu_grave_open mu_horse_skull
      mu_kerbstones mu_shields_leaning mu_standard_fallen mu_sword_marker mu_urns mu_weapon_rack
      barrel_broken barrels bone_pile bones cart_wheel coins_scattered sack_pile skull
      mb_fallen_log mb_reeds mb_stepping_stones westwood_ash alder alder_stump
      mr_drowned_pikes mr_eel_trap mr_green_harness mr_greened_shield mr_mooring_post mr_silt_ripples mr_silt_ripples_b mr_silt_stain mr_silt_stain_small
      mr_stake_net_post mr_rope_coil mr_drowned_cart
      corner_rubble cracked_flagstone exposed_dirt pebbles cw_puddle cw_rubble cw_ore_stain mb_fern mb_leaf_litter
      square_decal_chips_a square_decal_chips_b square_decal_soot
      square_decal_leaves_a square_decal_moss_a square_decal_moss_b square_decal_puddle_a square_decal_puddle_b square_decal_tuft_a square_decal_tuft_b
      hf_arrow_cart_side hf_barrel_raft hf_broken_cart hf_cart_axle hf_cart_wheel hf_dropped_goods hf_hask_campfire hf_looted_trunk hf_spilled_crates
      hf_spears hf_spears_axe hf_helm_grave hf_helm_grave_old hf_cloth_grave hf_banner_grave hf_shield_heap hf_shield_heap_split hf_river_rocks hf_cattails
      hf_mud_dead hf_mud_dead_sword hf_sword_cairn hf_sword_cairn_mossed hf_dim_alder
      hf_sunk_cart hf_toll_chest
      mb_barrow_sword mb_bronze_mask mb_dug_grave mb_grave_goods_pile mb_grave_torque mb_grave_urn mb_helm_on_spear mb_horn_cup mb_offering_bowl
      mb_ring_of_spears mb_shield_cairn
      ma_fire_rake ma_log_stack ma_ash_barrow ma_charred_stake ma_burnt_ash
      kh_high_seat kh_lectern kh_hall_table kh_hall_table_runner kh_banner_stand kh_colors_upside_down kh_pell kh_weapon_rack
      kh_woodpile kh_well kh_coffin_open kh_chapel_bench kh_toll_box kh_brazier kh_candle_stand kh_wall_torch kh_banner_hung
      cw_coal_seam cw_coal_seam_spent
      hf_pay_ledger hf_broken_pike mu_emptied_coffin mu_left_shovel sl_mudlark_basket sl_greened_helm pf_dropped_censer pf_burnt_roll pf_charred_boots
      kh_ration_bowl kh_dropped_halberd
      hf_tally_sticks hf_river_net hf_soaked_boots hf_toll_bell kh_dice_cup kh_dropped_helm kh_broken_crossbow kh_key_ring kh_spilled_wine
      pf_ash_ring pf_spent_torch pf_scorched_shield pf_oil_jar pf_crawl_marks
      mu_grave_lantern mu_bone_scatter mu_torn_shroud mu_rusted_sword mu_dug_earth sl_eel_trap sl_sunk_oar sl_mud_prints sl_drowned_lamp sl_rotten_rope
      fell_log_single fell_stump fell_stump_old fell_wedge_maul fell_pitch_pot fell_salt_sacks fell_log_stack fell_wood_cart fell_bunk_tent fell_lantern_post fell_pitch_fire fell_firewood fell_axe_stump fell_cut_logs pine
      salt_pan_cracked salt_rake salt_brine_buckets salt_sacks salt_cone salt_cart salt_coal_barrow salt_drying_rack salt_gull_post salt_lectern salt_heap salt_wall_torch
      ty_wet_skins ty_bark_heap ty_horn_pile ty_hide_stack ty_tallow_cask ty_glue_pot ty_dye_tub ty_lime_barrow ty_fleshing_beam ty_scraper_rack
      lk_coal_heap lk_broken_kiln_door lk_white_footprints lk_burners_hut lk_cart_of_chalk lk_chalk_stack lk_lime_sacks lk_quench_barrel lk_rake_and_shovel lk_slaked_tub lk_burners_kiln lk_kiln_fire lk_kiln_fire_turned lk_coal_basket
      ih_cut_hole ih_rope_coil ih_ice_blocks ih_ice_saw ih_sawdust_heap ih_straw_bales ih_sledge ih_tongs ih_frozen_barrel ih_pike_in_ice
      ih_soldier_in_ice ih_soldier_in_ice_b ih_block_stack ih_snow_boulder ih_brazier ih_dead_in_snow ih_dead_in_snow_sword ih_spears_in_snow
      ag_ash_spill ag_stepping_stones ag_broken_urn ag_seed_sacks ag_thorn_clump ag_ash_basket ag_cold_frame ag_rake_and_hoe ag_trellis ag_watering_can
      ag_char_lady ag_char_porter ag_black_fountain ag_burnt_topiary`),
    /* ty_*, lk_*: the Tanyards' and the Lime Kilns' props (import-zone-props-2026-12-14.mjs, sets tanyards, kilns). fell_*, salt_*: Hobb's Fell's and the Saltings' props (tools/world-art/import-zone-props-2026-12-14.mjs); pine (art/world/common, style 1): the
       Fell is a pine slope, so the kit takes the Meadowbrook's pine for it, on the rock rim where no Greenhaven ground stands it */
    units: ids(`banded_pikeman bannerman fordsunk wight barrow_knight barrow_pikeman cairn_wight mudlark greened_pikeman bargeman color_sergeant
      charred_pikeman stoker lurcher pyre_wraith provost farmhand hasks_lookout grave_guard pyre_priest gatekeeper lord_krell
      ogre_bucker ogre_hurler foreman_hobb pitch_pine camp_boar salt_boiler pan_priest_ancel brine_spirit pan_fire pan_gull
      pit_rat tanyard_flesher hide_slinger yard_bull mother_brannock kiln_mote lime_burner chalk_golem quicklime_wight the_burnmaster
      ice_block ice_cutter sleet_sprite frozen_pikeman coldwell
      ash_briar seed_spitter ash_sower sister_marl ash_carrier
      turf_imp bog_soldier marsh_light moss_hag peat_brute old_sallow`),
    /* fellfolk, saltfolk: Hobb's Fell's and the Saltings' bodies (tools/world-art/import-zones-2026-12-14.mjs); fell, saltings: their painted floors and
       signature pieces (zone-grounds-2026-12-14.mjs). Staged with their grounds. tanfolk: the Tanyards' five (import-zones-2026-12-14.mjs, the Pit Rat
       tanyards-pit-rat-2026-12-15.mjs), staged with the Tanyards */
    sets: ids('march ford muster slake pyre pyrefolk hold holdguard holdkeep fellfolk saltfolk fell saltings tanfolk tanyards kilnfolk kilns mossfolk moss icefolk icehouse ashfolk gardens'),
    grounds: Object.freeze({
      hasks_ford: Object.freeze({ family: 'march', signature: ids('hf_toll_stone hf_ford_marker') }),
      muster_barrows: Object.freeze({ family: 'march', signature: ids('mu_heather_mound') }),
      the_slake: Object.freeze({ family: 'march', signature: ids('sl_grounded_barge sl_stake_nets') }),
      /* the burning pyres of the two rows are in the field's own paint; the Great Pyre stands in the middle */
      pyre_field: Object.freeze({ family: 'ash', signature: ids('pf_great_pyre') }),
      /* the gatehouse stands over the cart gate (class gate, open: its towers on the map's rock either side of a three-tile passage) */
      krells_hold: Object.freeze({ family: 'hold', signature: ids('kh_gatehouse kh_hall_fire') }),
      /* STAGED (src/data/grounds/hobbs_fell): the sawpit beside the yard and the log flume on the north rock */
      hobbs_fell: Object.freeze({ family: 'fell', signature: ids('fell_sawpit fell_log_flume') }),
      /* STAGED (src/data/grounds/the_saltings): the boiling shed over the pan walk and the brine well */
      the_saltings: Object.freeze({ family: 'salt', signature: ids('salt_boiling_shed salt_brine_well') }),
      /* the hide drying frames and the bark mill, on open cobble of the yard */
      the_tanyards: Object.freeze({ family: 'tan', signature: ids('ty_drying_frames ty_bark_mill') }),
      /* the draw kiln and the chalk crane in the burners' yard */
      lime_kilns: Object.freeze({ family: 'kiln', signature: ids('lk_draw_kiln lk_chalk_crane') }),
      /* the turf stacks and the drowned stone */
      sallow_moss: Object.freeze({ family: 'moss', signature: ids('sm_turf_stacks sm_drowned_stone') }),
      /* STAGED (src/data/grounds/the_icehouse): the stone ice house and the ice plough on its scored pond */
      the_icehouse: Object.freeze({ family: 'icehouse', signature: ids('ih_ice_house ih_ice_plough') }),
      /* STAGED (src/data/grounds/ash_gardens): the great ash heap and the sowing chapel the roots pour out of */
      ash_gardens: Object.freeze({ family: 'gardens', signature: ids('ag_ash_heap ag_sowing_chapel') }),
    }),
    /* art/briefs/gen-2026-11-07/: the Slake's two signature pieces (03, 04), its one new body (01), the three re-poured
       bodies (scripted from banded_pikeman, fordsunk and bannerman: new names, new pixels, no generation) and the river
       pieces the kit lacks (04: a mud flat needs wear, ART_DIRECTION §5). The Ford's brief places `oak`: it is not in this
       kit (its light round canopy reads as Greenhaven beside the March's alder and ash; read 2026-11-07), so the Ford's
       import swaps it for westwood_ash or mu_dead_hawthorn. The alder (art/world/common, brief 20: drawn on the palette as the
       March's riverbank tree, the oaks' replacement) and its stump are the kit's: the Ford, the Muster and the Slake stand their
       willow gather nodes in it (art director, 2026-11-15). */
    pending: ids(''),
  }),

  /* THE MORROW HILLS, the 110-142 region past Krell (the board's "2026-11-14 The Morrow Hills" and "2026-11-19 ... what opens, and when";
     lane/b-morrow-kit 2026-11-19). One tile family, `morrow`: the approved sample's moor and road (5adbc664, the moor its base 0b13b11c),
     and the inn's floors born dim on the palette in three pro tilesets (gen-2026-11-19/morrow-kit): the yard's cobble and a flagstone,
     the stable's straw and the taproom's boards, the cellar's stone and the roof's slate. A ground paints every cell from its floor's fill
     and redraws every border from the fills' own pixels (tools/world-art/morrow-grounds.mjs), so the pairs' transition tiles are not used.
     The walls are laid over the paint: the inn's stone run (door, boarded window, hearth, quoin ends) and the dry stone wall with its two
     tumbled ends. Rules: art/briefs/morrow-hills-art-rules.txt (the floors paint dim; no pocket on bright grass). */
  morrow_hills: Object.freeze({
    name: 'The Morrow Hills',
    families: Object.freeze({
      morrow: Object.freeze({
        terrains: Object.freeze({
          road: 'd10e4fb9-6ade-4b86-b600-ccd669b08d14', moor: '0b13b11c-4266-4441-a441-6cede87e7a30',
          cobble: '6dac5e15-84b8-47be-a380-494d89a1e6ab', flagstone: '098ba500-a861-415b-932a-162b1519f10f',
          straw: '4d9faa74-4e52-4538-bb41-d45f61204d9a', boards: '34f6f747-0eda-446f-bb7d-b83798f12a1c',
          cellar: 'd4df0805-172d-4917-b698-597fc3966f2c', slate: 'f322fdd4-c07b-4fdc-a321-7f1ec3c956e7',
        }),
        /* moor/road, cobble/flagstone, straw/boards, cellar/slate, the Ox Road's bedded crag (morrow-ox.mjs CRAG) */
        tilesets: ids(`5adbc664-7ece-4d86-8ecf-b04be989b72a a8f9871d-1c2a-4e9d-883b-9128f0a7aefe 8b3fd314-40e7-4e7c-9b70-03d4272a1e15
          aed84cba-58a9-4ccd-963f-2dc400b9dcec 95b2cb35-4d04-45c1-8844-8eba1aa3404a`),
        maps: ids(''),
      }),
      /* THE ROOST FAMILY (the Wyvern Roost, lane/art-gen-2026-12-05 d6-c roost-grass2): the crag's cracked grey slabs and its wind-flattened
         grass, painted cell by cell and seamed like the Fell's (tools/world-art/zone-grounds-2026-12-14.mjs); its pass road is the Tanyards' yard
         earth and its burnt crag the Charwood's char, already drawn */
      roost: Object.freeze({
        terrains: Object.freeze({ rock: '033b6df1-6b69-46fb-9a6f-450de0c1469a', grass: 'ca9ebfee-b6ae-4cd5-9932-e67c5c5ed184' }),
        tilesets: ids('788f9e39-6b89-481e-9c54-985b0f837de0 7d0bb45c-751f-47de-992c-a04ea89e39cb 69ad0e95-1948-4d44-892f-53ccb58f5127'),
        maps: ids(''),
      }),
      /* THE DELVING FAMILY (Cobalt Delvings, lane/art-gen-2026-12-14 3df0f4b): blue-grey mine grit, the cobalt ore spill, the dark plank
         walk and the raised crag, the plank and crag sets chained on the grit's id; painted the same way */
      delving: Object.freeze({
        terrains: Object.freeze({ grit: 'c3e52b95-a4c3-4680-bcbc-69314626e790', ore: 'b3f1f963-6bcc-4615-b6cb-56bcbe902a43',
          plank: '55d13f51-1a07-44f9-a18d-0c4b76ab7848', crag: '914eae50-bc9d-469f-9fdd-60e7cbd5fd48' }),
        tilesets: ids('d5798fb5-5c54-42f3-b722-4514a425f7b4 56c7c824-65cc-4824-b878-900eb21e5c42 b86e671b-ef6e-4f91-aa75-ddb725b568cb'),
        maps: ids(''),
      }),
      /* THE CHAR FAMILY (the Charwood, lane/art-gen-2026-12-14 3200944): near-black char earth, the grey wood-ash path, the burned clamp
         turf with orange cracks and dead oak leaf litter, the turf and leaf sets chained on the char earth's id; painted the same way */
      char: Object.freeze({
        terrains: Object.freeze({ char: '6d4fe05d-6649-4145-acaa-56a6d06dc564', ash: '4e23e7ae-8249-4c6c-a8c8-69d5f78bb7d5',
          turf: 'd940d105-2c87-4d9d-bf30-4fd978d643a1', leaves: 'ff2313ce-1934-41eb-ad35-7ce9c93d0239' }),
        tilesets: ids('69ad0e95-1948-4d44-892f-53ccb58f5127 8c4a7375-f427-45f9-88dc-6e2bef3b1cf0 9910ea52-b129-4625-bc41-cc4b4dbf0717'),
        maps: ids(''),
      }),
    }),
    /* the inn's props (art/world/morrow: the cart, kegs, tables and the sixteen of the inn sheet 903b5d01, every one a value step under
       the trolls), the coal seam the kit's gather node (the Dawnstone Vein has no node kind yet), and the Greenhaven and Hold clutter an
       inn yard and stable already have; the Ox Road's train (the ore wagons, the dead teams in their yokes, a tipped wagon), each a step under the
       Undead teamsters */
    props: ids(`ox_spilled_ore ox_yoke_broken ox_drover_camp ox_wheel_chocks ox_tarp_crates ox_drover_whip_lantern ox_feed_sacks ox_dropped_harness ox_wagon_axle ox_mile_stone ox_ore_basket_pile ox_wayside_shrine ox_broken_crate_planks ox_coal_runners_sled ox_watch_brazier ox_tumbled_load ox_carved_waymark ox_rock_with_moss ox_drovers_sign ox_spare_wheel cr_ale_kegs_yard cr_mounting_block cr_stable_hay_fork cr_hop_sacks cr_bench_table_yard cr_woodpile_axe cr_horse_trough cr_lantern_post_inn cr_cellar_cask cr_brew_mash_tub cr_bottle_crate cr_coach_wheel cr_kitchen_scraps
      mh_harrys_cart mh_kegs mh_bar_run mh_taproom_table mh_sacks mh_sack_spilt mh_straw_bale mh_straw_burst mh_stone_trough mh_bar_counter
      mh_table_over mh_bench mh_inn_sign mh_lantern_post mh_gate_pillar mh_gate_broken mh_slate_stack mh_keg_spilt mh_round_table
      mh_stool_broken mh_chopping_block mh_ore_wagon mh_ore_wagon_half mh_ore_wagon_broken mh_yoked_dead mh_ore_wagon_slewed mh_yoked_one mh_vigil_wood mh_fire_ring mh_lantern_dropped mh_lost_wheel mh_ore_dropped mh_yoke_dropped mh_lantern_stake mh_lantern_pole mh_lantern_cairn mh_coal_seam_worked mh_ore_wagon_tarped mh_vigil_bedrolls mh_mounting_block cr_wall_torch cr_hearth_logs cr_troll_tracks cr_gnawed_tankard cr_torn_apron cr_smashed_slates ox_live_coals ox_hoof_ruts ox_teamster_hat ox_spilled_coal ox_horn_shard cw_coal_seam hay_bale straw sack_pile sack_stack crates barrel_broken chopping_block
      wr_boulder wr_twig_nest wr_fleece_tuft wr_eggshells wr_bone_pile wr_scree wr_dead_shrub wr_claw_rock wr_wind_pine wr_crag_pine wr_snag wr_red_boulder wr_hot_glass pine
      cd_spill_decal cd_wall_lamp cd_cap_cluster cd_rope_ladder cd_ore_sacks cd_ore_tub cd_rail_end cd_blue_caps cd_lamp_hook cd_pick_rack cd_pit_prop cd_powder_keg
      cw_ash_drift cw_burned_log cw_ash_sieve cw_coal_sacks cw_turf_pile cw_wood_fire cw_wood_fire_turned cw_small_clamp cw_black_stump cw_coal_tin cw_collier_hut cw_collier_rake
      bones skull coins_scattered bone_pile pebbles mushrooms alder mb_stepping_stones cw_rubble cw_candle_stubs cw_snapped_pick pf_ash_mound pf_ember_pile pf_charred_beam
      square_decal_soot square_decal_leaves_a square_decal_leaves_b square_decal_moss_a square_decal_moss_b square_decal_puddle_a square_decal_puddle_b`),
    /* cd_*: Cobalt Delvings' props (import-zone-props-2026-12-14.mjs, set delving). wr_*: the Wyvern Roost's props (tools/world-art/import-roost-2026-12-15.mjs); pine (art/world/common): the Roost's crag pines */
    /* the Wyvern Roost's five (roostfolk, 2026-12-15), staged with the Roost */
    units: ids(`troll_picker slate_thrower troll_brewer stable_troll the_landlord coal_runner dead_teamster drover wagonmaster yoke_ox brood_wyvern bull_wyvern crag_wyvern ledge_wyvern wyvern_fledgling
      kobold_delver kobold_lamper blue_cap cobalt_beetle vein_creeper gaffer_nibb
      soot_devil dead_collier reek char_oak smolder`),
    sets: ids('morrowfolk morrow oxroadfolk oxroad-floor roostfolk roost delvefolk delving charfolk char'),
    grounds: Object.freeze({
      /* STAGED (src/data/grounds/carters_rest): the Brewhouse's small kettles (cr_brew_kettle and its lid-down variant) and its copper */
      carters_rest: Object.freeze({ family: 'morrow', signature: ids('cr_brew_kettle cr_brew_copper') }),
      /* STAGED (src/data/grounds/ox_road): the tipped ore wagon at the broken bridge and Ellie's Vigil brazier (lane/art-gen-1209-morrow) */
      ox_road: Object.freeze({ family: 'morrow', signature: ids('mh_ore_wagon_tipped mh_vigil_brazier') }),
      /* STAGED (src/data/grounds/wyvern_roost): the nest ledge on the east shelf (d3-b50 roost-ledge pick 0) */
      wyvern_roost: Object.freeze({ family: 'roost', signature: ids('wr_ledge_nest') }),
      /* the ore tram on the Tram Line and Nibb's shrine */
      cobalt_delvings: Object.freeze({ family: 'delving', signature: ids('cd_ore_tram cd_kobold_shrine') }),
      /* the great clamp and the cordwood stack */
      charwood: Object.freeze({ family: 'char', signature: ids('cw_great_clamp cw_cord_stack') }),
    }),
    pending: ids(''),
  }),

  /* THE GREAT HEARTH'S FLUE (lane/a-tower-art-gen, 2026-11-16): the Burning Tower's one room. One tile family on the Pyre Field's own ash
     (the ash pair chains to the ash family above: base tile ed88d179 is shared byte for byte), an iron plate for the landing and swept
     hearthstone for patches. The walls are slices of two kept soot-brick runs laid over the paint (tools/world-art/tower-flue.mjs). */
  hearth_flue: Object.freeze({
    name: "The Great Hearth's Flue",
    families: Object.freeze({
      flue: Object.freeze({
        terrains: Object.freeze({ iron: '1d9d972e-0dc5-4d34-ab3b-f26cf83d0c42', ash: 'ed88d179-d866-4c6a-83e4-edc0af84b88a', hearthstone: '44a79cf1-b948-4958-bf26-a17f2483cd27' }),
        tilesets: ids('cd1545ff-f75a-4757-96db-993247c27e06 6c66b9da-a61a-4edd-9f6a-91fa4d52d62d'),
        maps: ids(''),
      }),
    }),
    /* the flue's own seven (art/world/tower, PixelLab 2026-11-16: art/world-src/gen-2026-11-16/01-note.json "props"), the Stokers' ash barrow and rake,
       and the Hold's brazier: a sweep's room, all on the one palette */
    props: ids('tower_sweep_ladder tower_rope_pulley tower_ember_grate tower_sweep_bag tower_cracked_bricks tower_coal_buckets tower_flue_damper tower_bellows tower_sweep_rods tower_hooks_rack tower_brick_hod tower_cinders_pile tower_water_barrel tower_climbing_irons tower_soot_door tower_sweep_brush tower_coal_scuttle tower_soot_sacks tower_ash_heap tower_chimney_pot ma_ash_barrow ma_fire_rake kh_brazier kh_banner_hung tower_dropped_brush tower_soot_prints tower_cinder_bucket tower_broken_ladder tower_sweep_cap tower_fallen_bricks tower_scorch_mark tower_dropped_rods tower_soot_sack_torn tower_burnt_glove'),
    units: ids(''),
    sets: ids('tower'),
    grounds: Object.freeze({ burning_tower: Object.freeze({ family: 'flue', signature: ids('') }) }),
    pending: ids(''),
  }),

  /* THE ARENA'S TWO PITS AND ITS FLAG YARD (Tyler 2026-12-26): painted whole by their own script (tools/world-art/arena-ground.mjs), nothing placed on the sand; torches and banners
     the game already has hang on the wall. */
  arena: Object.freeze({
    name: 'The Arena',
    families: Object.freeze({ sand: Object.freeze({ terrains: Object.freeze({}), tilesets: ids(''), maps: ids('') }) }),
    props: ids('wall_torch kh_banner_hung'),
    units: ids(''),
    sets: ids('arena'),
    grounds: Object.freeze({ arena: Object.freeze({ family: 'sand', signature: ids('') }), arena_great: Object.freeze({ family: 'sand', signature: ids('') }), arena_flags: Object.freeze({ family: 'sand', signature: ids('') }) }),
    pending: ids(''),
  }),
});
