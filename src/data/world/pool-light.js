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
  /* the Sewer: what the town washed down glows a sickly green, low, under the outfalls and in the caps and slime */
  sw_outfall: [2.5, 'sludge'], pipe_outflow: [2, 'sludge'], drowned_lantern: [2.5, 'sludge'], sw_moss_mound: [2, 'sludge'], sw_slime_barrel: [2, 'sludge'], sw_sludge_pool: [1.5, 'sludge'],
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
  square_general_store: { dark: [[122, 95, 15, 15], [73, 160, 17, 17], [280, 160, 17, 17]] },
  square_bank: { dark: [[34, 158, 22, 33], [297, 158, 22, 33], [95, 229, 21, 33], [237, 229, 22, 33]] },
  square_barracks: { dark: [[133, 165, 14, 12], [282, 165, 15, 12]] },
  havora_tavern: { dark: [[122, 74, 14, 17], [246, 74, 14, 17]], lit: [[73, 142, 15, 15], [281, 142, 15, 15], [241, 222, 21, 30], [296, 222, 24, 30], [206, 235, 11, 12]] },
  havora_guild_hall: { dark: [[26, 127, 14, 15], [152, 127, 14, 15]] },
  havora_harbor_office: { dark: [[88, 167, 20, 46], [173, 167, 20, 46], [215, 167, 21, 46], [212, 251, 26, 67]] },
  havora_fisher_guild: { dark: [[254, 87, 14, 14], [72, 153, 18, 21], [294, 153, 18, 21]] },
  havora_gatehouse: { dark: [[51, 198, 15, 14], [110, 198, 13, 14], [408, 198, 13, 14], [465, 198, 15, 14]] },
  havora_home_p01: { dark: [[110, 141, 13, 34]] },
  havora_home_p02: { dark: [[135, 142, 16, 33]] },
  havora_home_p03: { dark: [[107, 151, 16, 24]] },
  havora_home_p04: { dark: [[101, 140, 25, 26]] },
  havora_home_p06: { dark: [[100, 133, 32, 31]] },
  havora_home_p09: { dark: [[63, 149, 16, 16], [100, 115, 20, 12], [237, 186, 39, 23]] },
  havora_home_p10: { dark: [[180, 104, 17, 15], [63, 161, 21, 23], [182, 168, 15, 15]] },
  havora_home_p11: { dark: [[159, 90, 15, 14], [108, 170, 16, 20], [243, 170, 19, 20], [319, 170, 18, 20]] },
  havora_home_p12: { dark: [[366, 149, 34, 23]] },
  havora_home_p13: { dark: [[108, 150, 35, 23], [108, 205, 35, 26], [232, 141, 18, 19], [185, 86, 15, 15], [351, 160, 31, 24]] },
  havora_home_p14: { dark: [[63, 127, 17, 18], [125, 122, 13, 17], [152, 122, 13, 17], [202, 182, 12, 22], [238, 182, 16, 22]] },
  havora_home_p15: { dark: [[45, 131, 18, 33], [87, 183, 20, 32], [162, 118, 17, 31], [231, 164, 17, 34], [392, 118, 17, 31], [427, 164, 17, 34], [533, 131, 20, 33], [577, 183, 18, 32]] },
  smithy: { dark: [[71, 128, 12, 10], [139, 128, 12, 10]] },
  mill: { dark: [[56, 116, 13, 12]] },
});
/** How dark an art px of a pane must be (r + g + b) to be glass and not frame; lit, its halves are --world-pane-top and --world-pane-foot. */
export const PANE_GLASS = 175;

/** The ground lit by an effect: `ms` it lasts, `r` tiles, `max` at once; the effect's id -> its tint, first match wins. */
export const FLASH = Object.freeze({ ms: 300, r: 2.4, max: 3, tints: Object.freeze([
  [/fire|ember|cinder|flame/, 'fire'], [/frost|water/, 'frost'], [/poison|nature|slime/, 'poison'], [/arcane|rune|wand|staff_bolt_impact/, 'arcane'],
  [/holy|heal|renewal|boss_impact|power_strike|hit_crit/, 'holy'],
]) });
