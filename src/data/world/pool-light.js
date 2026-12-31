// ════════════════════════════════════════════════════════════════════════
// src/data/world/pool-light.js — WHAT LIGHTS THE WORLD, AND HOW A LIGHT FALLS (display only; core/pool-light.js, render/light-paint.js).
//
// A light is a pool of flat steps with a ragged edge, stopped at walls. Its color is --world-light-<tint>, what it ADDS to the picture at its
// middle: drawn.js LIGHTS name a tint for a map's own lights, LIT_PROPS for things drawn burning that cast none there, FLASH for effects.
// Tile units; art px where a name says px. A ground's own light: hunt-light.js. The town's hours: core/town-hour.js.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

/** Lit things already drawn on the grounds that cast no light of their own: sprite id -> [radius in tiles, tint]. A cold-drawn fire is not here. */
export const LIT_PROPS = Object.freeze({
  gg_watch_brazier: [4, 'brazier'], kh_brazier: [4, 'brazier'], kh_hall_fire: [4, 'hearth'], lk_draw_kiln: [5, 'hearth'],
  gs_furnace: [4.5, 'greenfire'], gs_fire_grate: [1.5, 'greenfire'], cw_great_clamp: [6, 'ember'], cd_kobold_shrine: [7, 'cobaltglow'],
  bc_cookpot: [2.5, 'torch'], cd_lamp_hook: [4, 'torch'], pf_ember_pile: [1.5, 'ember'], tower_cinders_pile: [1.5, 'ember'],
  cw_small_clamp: [2.5, 'ember'], cd_blue_caps: [3, 'cobaltglow'], mg_glow_mushrooms: [1.5, 'bluecap'], mg_thin_mushrooms: [2, 'bluecap'], mg_giant_mushrooms: [2.5, 'bluecap'], mg_moss_willow: [3.5, 'bluecap'], mg_spring_house: [2.5, 'bluecap'], mg_moss_boulder: [1.5, 'bluecap'], mg_moss_lantern: [2, 'greenfire'],
  /* the Sewer: what the town washed down glows a sickly green, low, under the outfalls and in the caps and slime */
  sw_outfall: [2.5, 'sludge'], pipe_outflow: [2, 'sludge'], drowned_lantern: [2.5, 'sludge'], sw_moss_mound: [2, 'sludge'], sw_slime_barrel: [2, 'sludge'], sw_sludge_pool: [1.5, 'sludge'],
  /* the Smelter: green where the fire comes up, orange where the copper is still hot */
  gs_vent: [2.5, 'greenfire'], gs_vent_low: [2, 'greenfire'], gs_crucible: [1.5, 'greenfire'], gs_crucible_split: [2, 'greenfire'], gs_moulds_hot: [1.5, 'ember'], gs_bars_hot: [1.5, 'ember'],
  /* the Icehouse: Krell's braziers along the sled road */
  ih_brazier: [4, 'brazier'],
  /* the Unmarked Catacombs: the fire in the Keeper's hands */
  uc_keeper_fire: [7, 'hearth'],
  /* the Wyvern Roost: the burn */
  wr_hot_glass: [3, 'ember'],
  /* the Ox Road: what the runners dropped */
  ox_live_coals: [2, 'ember'],
  /* Carter's Rest: the hearth, the torches by the doors, and the lanterns down the yard */
  cr_hearth_logs: [8, 'hearth'], cr_wall_torch: [5, 'torch'], cr_lantern_post_inn: [5, 'lamp'], mh_lantern_post: [4, 'lamp'], cr_brew_kettle: [2, 'ember'],
  /* the Saltings: the chapel's torches, and the fire under the boiling shed's pan */
  salt_wall_torch: [5, 'torch'], salt_boiling_shed: [4, 'hearth'],
  /* the Muster Barrows: the lanterns left on the graves burn cold */
  mu_grave_lantern: [5, 'gravelight'],
  /* Hobb's Fell: lanterns down the yards, and the pitch on the boil */
  fell_lantern_post: [5, 'lamp'], fell_pitch_fire: [4, 'hearth'],
  /* the Pyre Field: the Great Pyre, the pyres still alight, and the priests' braziers */
  pf_great_pyre: [8, 'hearth'], pf_pyre_fire: [6, 'hearth'], pf_pyre_fire_turned: [6, 'hearth'], pf_brazier: [3, 'brazier'],
  /* the Lime Kilns: a fire in every open mouth, and the burners' baskets of coals */
  lk_kiln_fire: [6, 'hearth'], lk_kiln_fire_turned: [6, 'hearth'], lk_burners_kiln: [5, 'hearth'], lk_coal_basket: [3.5, 'brazier'],
  /* the Charwood: trees burning at the foot, and Smolder's pit */
  cw_wood_fire: [5.5, 'ember'], cw_wood_fire_turned: [5.5, 'ember'], cw_coal_tin: [2, 'ember'],
  /* Gallowgate: what the body-takers dig by */
  gg_bank_torch: [5, 'torch'], gg_lantern_post: [3, 'torch'],
  /* the Cobalt Delvings: the miners' torches, and the heap under the shrine */
  cd_wall_lamp: [5, 'torch'], cd_cap_cluster: [2.5, 'cobaltglow'],
  /* the Sallow Moss: what the drowned company carried, still burning, and the rings round the Stone */
  sm_cold_torch: [6, 'marshlight'], sm_cold_brazier: [5, 'marshlight'], sm_drowned_lantern: [5, 'marshlight'], sm_drowned_stone: [7, 'marshlight'], sm_rushlight_post: [2.5, 'candle'],
  /* Krell's Hold: torches on the walls, candles in the Crypt */
  kh_wall_torch: [5, 'torch'], kh_candle_stand: [3, 'candle'], kh_gatehouse: [4, 'torch'],
  /* the Warrens: the goblins' lanterns, and the copper on the boil */
  cw_lantern_post: [3.5, 'lamp'], cw_melting_pot: [4.5, 'hearth'], cw_stew: [1.5, 'ember'], cw_candle_skull: [1.5, 'candle'],
  havora_cook_spit: [2.5, 'hearth'], havora_cook_cauldron: [2, 'hearth'], havora_bread_oven: [2.5, 'hearth'],
});

/** Light with no lit thing of its own to fall from, by map: [x, y, radius in tiles, tint]. */
export const LIT_SPOTS = Object.freeze({
  /* the Sewer: the well under the King's hall, the torches' light where the King sits, and what is painted in its walls: the lamps and candles behind
     the throne, the tunnel's lantern, the kobolds' candle, the burst culvert's sludge, the moon down the street grate */
  millrace_sewer: [[54.5, 23.6, 4.5, 'well'], [54.4, 20.6, 3, 'torch'], [55.3, 18.3, 3.5, 'candle'], [4.2, 28.2, 3.5, 'lamp'], [50.2, 31.2, 2.5, 'candle'],
    [34.8, 11.3, 3, 'sludge'], [49.5, 22.2, 2.5, 'gravellight']],
  /* Wickstead, the days its wheat burns */
  'wickstead:burning': [[23.6, 18.3, 1.9, 'ember'], [25.7, 17.5, 1.5, 'ember'], [25.2, 20.1, 1.9, 'ember']],
});

/**
 * How light steps out: `steps` rings a pool, `fall` how fast they dim (the outermost barely shows, even on snow), `rag` the px its edge wanders, `wall` the depth (tiles) a ray reaches into rock, `squash` its flatness;
 * `hero` a hero's own small light (tiles), carried only on a ground dimmer than `dim`; `home` the share of a pool under a home's bright ceiling;
 * `pane` how far a lit window throws (art px past its own glass);
 * `max` pools a view; `flickerMs` the beat a flame breathes on.
 */
export const POOL = Object.freeze({ steps: 12, fall: 1.2, rag: 3, wall: 1.2, squash: 1.15, hero: 3, dim: 0.75, home: 0.35, pane: 30, max: 40, flickerMs: 250 });

/**
 * THE GLOW IN THE AIR round a flame (owner, 2026-12-25: "a little more glow from light sources"): tint -> [radius in art px, its share at the
 * middle]. Light added to the picture, not a share of it, so it shows over dark roofs and trees too. `steps` flat rings, no blur.
 */
export const GLOW = Object.freeze({ steps: 7, tints: Object.freeze({
  lamp: [52, 0.5], torch: [36, 0.4], brazier: [48, 0.46], hearth: [72, 0.42], window: [24, 0.4], ember: [26, 0.24], greenfire: [34, 0.3], candle: [16, 0.24], bluecap: [20, 0.3], gravelight: [46, 0.42],
}) });

/** Window panes [x, y, w, h] in each building's own sprite (atlas-common, atlas-havora), for the town after dark. `lit` panes are drawn lit already. */
export const PANES = Object.freeze({
  square_depot: { dark: [], lit: [[60, 205, 16, 20], [250, 205, 16, 20]] },
  havora_home_p05: { dark: [], lit: [[98, 151, 24, 24]] },
  square_general_store: { dark: [], lit: [[120, 76, 12, 14], [241, 76, 12, 14], [72, 142, 12, 13], [275, 142, 12, 13]] },
  square_barracks: { dark: [], lit: [[281, 167, 10, 10]] },
  havora_tavern: { dark: [], lit: [[145, 74, 9, 12], [156, 136, 8, 12], [285, 214, 6, 24], [296, 214, 3, 23], [234, 215, 7, 25], [246, 215, 3, 25], [203, 225, 9, 7]] },
  havora_harbor_office: { dark: [], lit: [[80, 147, 16, 37], [118, 147, 16, 37], [157, 147, 16, 37], [194, 147, 17, 37], [232, 147, 16, 37]] },
  havora_fisher_guild: { dark: [], lit: [[107, 90, 11, 10], [250, 92, 11, 11], [65, 157, 12, 18], [292, 157, 12, 18], [390, 158, 14, 18], [436, 159, 11, 17]] },
  havora_gatehouse: { dark: [], lit: [[443, 203, 8, 8]] },
  havora_home_p02: { dark: [], lit: [[115, 120, 10, 24]] },
  havora_home_p06: { dark: [], lit: [[101, 138, 29, 29]] },
  havora_home_p09: { dark: [], lit: [[77, 90, 13, 10], [173, 90, 13, 10], [49, 116, 8, 11], [206, 116, 8, 11]] },
  havora_home_p10: { dark: [], lit: [[60, 152, 13, 20], [173, 159, 11, 13], [139, 234, 17, 24]] },
  havora_home_p11: { dark: [], lit: [[154, 87, 11, 12], [273, 87, 11, 12], [105, 164, 13, 15], [235, 164, 13, 15], [308, 164, 13, 15]] },
  havora_home_p12: { dark: [], lit: [[288, 118, 7, 21], [301, 118, 6, 21]] },
  havora_home_p13: { dark: [], lit: [[147, 77, 6, 11], [186, 77, 6, 11], [226, 77, 6, 11], [283, 101, 8, 11], [153, 124, 8, 12], [185, 124, 8, 12], [218, 124, 7, 12], [89, 130, 18, 17], [278, 140, 18, 15], [153, 171, 6, 14], [185, 171, 6, 14], [229, 171, 6, 14], [89, 176, 18, 16]] },
  havora_home_p15: { dark: [[553, 186, 14, 30], [602, 186, 14, 30]], lit: [[25, 128, 14, 34], [73, 128, 14, 34], [553, 128, 14, 34], [602, 128, 14, 34], [154, 114, 14, 32], [189, 114, 14, 32], [226, 114, 14, 32], [311, 114, 14, 32], [401, 114, 14, 32], [436, 114, 14, 32], [473, 114, 14, 32], [25, 186, 14, 30], [73, 186, 14, 30], [154, 162, 14, 30], [189, 162, 14, 30], [226, 162, 14, 30], [401, 162, 14, 30], [436, 162, 14, 30], [473, 162, 14, 30]] },
  havora_home_p14: { dark: [], lit: [[121, 106, 8, 11], [146, 106, 8, 11], [63, 110, 8, 12], [230, 155, 12, 21], [192, 156, 11, 20]] },
});
/** How dark an art px of a pane must be (r + g + b) to be glass and not frame; lit, its halves are --world-pane-top and --world-pane-foot. */
export const PANE_GLASS = 175;

/** The ground lit by an effect: `ms` it lasts, `r` tiles, `max` at once; the effect's id -> its tint, first match wins. */
export const FLASH = Object.freeze({ ms: 300, r: 2.4, max: 3, tints: Object.freeze([
  [/fire|ember|cinder|flame/, 'fire'], [/frost|water/, 'frost'], [/poison|nature|slime/, 'poison'], [/arcane|rune|wand|staff_bolt_impact/, 'arcane'],
  [/holy|heal|renewal|boss_impact|power_strike|hit_crit/, 'holy'],
]) });
