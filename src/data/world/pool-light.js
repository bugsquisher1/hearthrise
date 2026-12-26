// ════════════════════════════════════════════════════════════════════════
// src/data/world/pool-light.js — WHAT LIGHTS THE WORLD, AND HOW A LIGHT FALLS (display only; core/pool-light.js, render/light-paint.js).
//
// A light is a pool of flat steps with a ragged edge, stopped at walls. Its color is --world-light-<tint>, what it ADDS to the picture at its
// middle: terrain.js LIGHTS name a tint for a map's own lights, LIT_PROPS for things drawn burning that cast none there, FLASH for effects.
// Tile units; art px where a name says px. A ground's own light: hunt-light.js. The town's hours: core/town-hour.js.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

/** Lit things already drawn on the grounds that cast no light of their own: sprite id -> [radius in tiles, tint]. A cold-drawn fire is not here. */
export const LIT_PROPS = Object.freeze({
  gg_watch_brazier: [4, 'brazier'], kh_brazier: [4, 'brazier'], kh_hall_fire: [4, 'hearth'], lk_draw_kiln: [4, 'hearth'],
  gs_furnace: [4.5, 'greenfire'], gs_fire_grate: [1.5, 'greenfire'], cw_great_clamp: [3, 'ember'], cd_kobold_shrine: [3, 'torch'],
  bc_cookpot: [2.5, 'torch'], cd_lamp_hook: [2.5, 'torch'], pf_ember_pile: [1.5, 'ember'], tower_cinders_pile: [1.5, 'ember'],
  cw_small_clamp: [1.5, 'ember'], cd_blue_caps: [1.5, 'bluecap'], mg_glow_mushrooms: [1.5, 'bluecap'], mg_moss_lantern: [2, 'greenfire'],
  havora_cook_spit: [2.5, 'hearth'], havora_cook_cauldron: [2, 'hearth'], havora_bread_oven: [2.5, 'hearth'],
});

/**
 * How light steps out: `steps` rings a pool, `fall` how fast they dim (the outermost barely shows, even on snow), `rag` the px its edge wanders, `wall` the depth (tiles) a ray reaches into rock, `squash` its flatness;
 * `hero` a hero's own small light (tiles), carried only on a ground dimmer than `dim`; `home` the share of a pool under a home's bright ceiling;
 * `max` pools a view; `flickerMs` the beat a flame breathes on.
 */
export const POOL = Object.freeze({ steps: 12, fall: 1.35, rag: 3, wall: 1.2, squash: 1.15, hero: 3, dim: 0.75, home: 0.35, max: 40, flickerMs: 250 });

/** Window panes [x, y, w, h] in each building's own sprite (atlas-common, atlas-havora), for the town after dark. `lit` panes are drawn lit already. */
export const PANES = Object.freeze({
  square_depot: { dark: [], lit: [[60, 205, 16, 20], [250, 205, 16, 20]] },
  havora_home_p05: { dark: [], lit: [[98, 151, 24, 24]] },
  square_general_store: { dark: [], lit: [[120, 76, 12, 14], [241, 76, 12, 14], [72, 142, 12, 13], [275, 142, 12, 13]] },
  square_barracks: { dark: [], lit: [[281, 167, 10, 10]] },
  havora_tavern: { dark: [], lit: [[156, 136, 8, 12], [285, 214, 8, 24]] },
  havora_harbor_office: { dark: [], lit: [[80, 147, 16, 37], [118, 147, 16, 37], [157, 147, 16, 37], [194, 147, 17, 37], [232, 147, 16, 37]] },
  havora_fisher_guild: { dark: [[254, 87, 14, 14], [72, 153, 18, 21], [294, 153, 18, 21]] },
  havora_gatehouse: { dark: [], lit: [[443, 203, 8, 8]] },
  havora_home_p02: { dark: [], lit: [[115, 120, 10, 24]] },
  havora_home_p06: { dark: [], lit: [[101, 138, 29, 29]] },
  havora_home_p09: { dark: [], lit: [[77, 90, 13, 8], [173, 90, 13, 8], [49, 116, 8, 11], [206, 116, 8, 11], [180, 146, 26, 8]] },
  havora_home_p10: { dark: [], lit: [[60, 152, 13, 20], [139, 234, 17, 24]] },
  havora_home_p11: { dark: [], lit: [[154, 87, 11, 12], [273, 87, 11, 12], [105, 164, 13, 15], [235, 164, 13, 15], [308, 164, 13, 15]] },
  havora_home_p12: { dark: [], lit: [[288, 118, 9, 21], [299, 118, 8, 21]] },
  havora_home_p13: { dark: [], lit: [[283, 101, 8, 11], [153, 124, 8, 12], [185, 124, 8, 12], [89, 130, 18, 17], [278, 140, 18, 15], [89, 176, 18, 16]] },
  havora_home_p14: { dark: [], lit: [[121, 106, 8, 11], [146, 106, 8, 11], [63, 110, 8, 12], [230, 155, 12, 21], [192, 156, 11, 20]] },
  havora_home_p15: { dark: [], lit: [[154, 122, 10, 10], [400, 122, 11, 10], [476, 122, 10, 10], [192, 123, 9, 9], [438, 123, 11, 9], [312, 126, 17, 10], [76, 142, 9, 9], [555, 142, 9, 10], [601, 142, 9, 9], [192, 175, 9, 8], [357, 200, 8, 10], [274, 201, 9, 9]] },
  smithy: { dark: [], lit: [[102, 113, 8, 8]] },
});
/** How dark an art px of a pane must be (r + g + b) to be glass and not frame; lit, its halves are --world-pane-top and --world-pane-foot. */
export const PANE_GLASS = 175;

/** The ground lit by an effect: `ms` it lasts, `r` tiles, `max` at once; the effect's id -> its tint, first match wins. */
export const FLASH = Object.freeze({ ms: 300, r: 2.4, max: 3, tints: Object.freeze([
  [/fire|ember|cinder|flame/, 'fire'], [/frost|water/, 'frost'], [/poison|nature|slime/, 'poison'], [/arcane|rune|wand|staff_bolt_impact/, 'arcane'],
  [/holy|heal|renewal|boss_impact|power_strike|hit_crit/, 'holy'],
]) });
