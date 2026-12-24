// ════════════════════════════════════════════════════════════════════════
// src/data/world/look.js — THE LOOK EXAMPLES: rows for five switchable changes to how the World is lit (display only).
//
// Read only with ?look= in the address (src/world/look-door.js); without it no file here is fetched and the World paints as before.
//   edges    no oval rings on the ground: the corners darken, nothing else
//   light    each ground its own light, and its fires light the floor round them
//   evening / night   the town's hour: lamps, braziers and windows lit
//   weather  cloud shadows, rain, snow, embers, mist: one kind a ground, never over a name or a bar
//   spells   a fire, frost or poison effect lights the ground it lands on
// Colors are [r, g, b] MULTIPLIERS (0..1) on what is drawn, not paint, so they are not tokens; the picked ones become
// --world-light-* tokens. Tile units; art px where a name says px.
// ════════════════════════════════════════════════════════════════════════
export const SWITCHES = Object.freeze(['edges', 'light', 'evening', 'night', 'weather', 'spells']);

/** The corner shade: rings that start past the view's sides, so only the four corners take them (rimSpans `at`, `n` of 16). */
export const CORNERS = Object.freeze({ at: [1.05, 1.22, 1.38], n: [2, 2, 3] });

const c = (r, g, b) => Object.freeze([r / 255, g / 255, b / 255]);

/** A ground's light: `sky` over everything; `haze` [r, g, b 0-255, share] laid on the floor alone, under every actor, to quiet a noisy one. */
export const GROUND_LIGHT = Object.freeze({
  ash_gardens: { sky: c(212, 208, 216), haze: [120, 116, 128, 0.08] },
  bellstone_cut: { sky: c(214, 218, 230) },
  burning_tower: { sky: c(190, 152, 130) },
  charwood: { sky: c(240, 216, 204), haze: [120, 92, 80, 0.12] },
  cobalt_delvings: { sky: c(176, 188, 224) },
  gallowgate: { sky: c(212, 218, 232), haze: [96, 104, 120, 0.06] },
  greenfire_smelter: { sky: c(200, 186, 162) },
  hasks_ford: { sky: c(224, 232, 228) },
  krells_hold: { sky: c(212, 214, 234) },
  lime_kilns: { sky: c(208, 208, 200) },
  mosslight_glade: { sky: c(196, 212, 200) },
  muster_barrows: { sky: c(212, 216, 232) },
  quickthorn_maze: { sky: c(238, 220, 188) },
  sallow_moss: { sky: c(232, 228, 200), haze: [140, 140, 110, 0.14] },
  the_icehouse: { sky: c(200, 216, 240) },
  the_tanyards: { sky: c(222, 202, 172) },
  wickstead: { sky: c(246, 234, 210) },
});

/** The town's hours. */
export const TOWN_HOUR = Object.freeze({ evening: c(206, 178, 176), night: c(118, 130, 172) });

/** A light by its tint (data/world/terrain.js LIGHTS) or by the name given below: what it adds at its middle. */
export const GLOW = Object.freeze({
  torch: [0.62, 0.38, 0.16], brazier: [0.66, 0.4, 0.16], hearth: [0.62, 0.38, 0.16], ember: [0.5, 0.25, 0.1], candle: [0.45, 0.32, 0.16],
  greenfire: [0.22, 0.48, 0.16], bluecap: [0.1, 0.3, 0.42], hero: [0.3, 0.27, 0.22], window: [0.5, 0.35, 0.15],
  frost: [0.12, 0.26, 0.4], poison: [0.14, 0.34, 0.1], fire: [0.5, 0.28, 0.1], arcane: [0.26, 0.2, 0.42], holy: [0.36, 0.32, 0.18],
});

/** Lit things already drawn on the grounds that cast no light today: sprite id -> [radius in tiles, GLOW name]. A cold-drawn fire is not here. */
export const LIT_PROPS = Object.freeze({
  gg_watch_brazier: [4, 'brazier'], kh_brazier: [4, 'brazier'], kh_hall_fire: [4, 'hearth'], lk_draw_kiln: [4, 'hearth'],
  gs_furnace: [4.5, 'greenfire'], gs_fire_grate: [1.5, 'greenfire'], cw_great_clamp: [3, 'ember'], cd_kobold_shrine: [3, 'torch'],
  bc_cookpot: [2.5, 'torch'], cd_lamp_hook: [2.5, 'torch'], pf_ember_pile: [1.5, 'ember'], tower_cinders_pile: [1.5, 'ember'],
  cw_small_clamp: [1.5, 'ember'], cd_blue_caps: [1.5, 'bluecap'], mg_glow_mushrooms: [1.5, 'bluecap'], mg_moss_lantern: [2, 'greenfire'],
  havora_cook_spit: [2.5, 'hearth'], havora_cook_cauldron: [2, 'hearth'], havora_bread_oven: [2.5, 'hearth'],
});

/** How light steps out: rings a pool, the px its edge wanders, the wall depth (tiles) a ray reaches in, a hero's own small light. */
export const POOL = Object.freeze({ steps: 6, rag: 3, wall: 1.2, squash: 1.15, hero: 3, heroOwn: 4.5, dim: 0.75, flickerMs: 250 });

/** Window panes [x, y, w, h] in each building's own sprite (atlas-common, atlas-havora), for the evening. `lit` panes are drawn lit already. */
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
/** A lit pane's own colors, 0-255: its upper half, its lower half; and how dark an art px must be (r + g + b) to be glass and not frame. */
export const PANE_LIGHT = Object.freeze({ top: [255, 196, 104], foot: [226, 150, 70], glass: 175 });

/**
 * The weather, a kind a ground. `n` pieces a 640 x 360 art px view (the count follows the view's area, to `max`); `vx`, `vy` art px a second;
 * `beat` ms between two pictures; `rgb` 0-255 and `a` its share; `clouds`: shadows on the ground under every actor.
 */
const CLOUDS = Object.freeze({ kind: 'cloud', n: 9, max: 18, vx: 5, vy: 1, beat: 200, rgb: [24, 30, 52], a: 0.24 });
const MIST = Object.freeze({ kind: 'mist', n: 14, max: 26, vx: 4, vy: 0, beat: 250, rgb: [206, 214, 222], a: 0.11 });
const EMBERS = Object.freeze({ kind: 'mote', n: 26, max: 48, vx: 7, vy: -14, beat: 100, rgb: [255, 150, 70], a: 0.85 });
const ASH = Object.freeze({ kind: 'mote', n: 30, max: 54, vx: -8, vy: 11, beat: 125, rgb: [206, 202, 208], a: 0.55 });
const SNOW = Object.freeze({ kind: 'snow', n: 26, max: 50, vx: -9, vy: 22, beat: 100, rgb: [240, 246, 255], a: 0.9 });
export const WEATHER = Object.freeze({
  wickstead: [CLOUDS], meadowbrook_thicket: [CLOUDS], quickthorn_maze: [CLOUDS], town_common: [CLOUDS],
  the_slake: [Object.freeze({ kind: 'rain', n: 34, max: 60, vx: -70, vy: 420, beat: 50, rgb: [190, 208, 226], a: 0.55 })],
  the_icehouse: [SNOW], town_snow: [SNOW],
  ash_gardens: [ASH], charwood: [ASH], pyre_field: [EMBERS], burning_tower: [EMBERS],
  greenfire_smelter: [Object.freeze(Object.assign({}, EMBERS, { rgb: [140, 226, 110] }))],
  muster_barrows: [MIST], gallowgate: [MIST], hasks_ford: [MIST], sallow_moss: [MIST],
  mosslight_glade: [Object.freeze({ kind: 'firefly', n: 12, max: 24, vx: 0, vy: 0, beat: 250, rgb: [206, 232, 120], a: 0.9 })],
});

/** The ground lit by an effect: `ms` it lasts, `r` tiles, `max` at once; the effect's id -> GLOW, first match wins. */
export const FLASH = Object.freeze({ ms: 300, r: 2.4, max: 3, tints: Object.freeze([
  [/fire|ember|cinder|flame/, 'fire'], [/frost|water/, 'frost'], [/poison|nature|slime/, 'poison'], [/arcane|rune|wand|staff_bolt_impact/, 'arcane'],
  [/holy|heal|renewal|boss_impact|power_strike|hit_crit/, 'holy'],
]) });
