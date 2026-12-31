// ════════════════════════════════════════════════════════════════════════
// src/data/world/hunt-light.js — A HUNTING GROUND'S LIGHT (lane/camera-light 2026-12-07, display only).
//
// Tyler's visual program #2 (2026-12-06): "less about adding things, more about making the existing things feel alive".
// One row per hunt map id; src/world/core/hunt-light.js reads it and the canvas backend draws it. Every piece is whole
// art pixels: an ambient multiply tone, a flat shadow mask, flat steps of --world-void. No blur, no gradient.
//   ambient  the --world-light-<ambient> token multiplied over the frame in place of the map's light kind: a darker
//            ground makes its torches' pools (drawn.js LIGHTS) read as pools
//   shadow   the drop shadows' strength on this ground (in place of --world-shadow-alpha): a dim floor needs a deeper contact
//   haze     [--world-haze-<name>, its share] laid on the floor alone, under every actor: it quiets a noisy ground
//   rim      a cave's banded dark, in --world-void: `at` are the elliptic distances from the World's middle (1 = the edge of the uncovered
//            World's half-size) where each band starts, `n` its darkness (of 16) laid over the bands inside it. Flat steps on
//            whole art px, like the torches' pools: a hard-edged band, never a gradient
// A ground with no row keeps its map's light kind; one with no rim darkens at the corners (CORNERS). A new ground is a row here.
//
// EDGE_VEIL (a hunt): the ground drawn past the map (canvas-backend.js edgeFill) fades to --world-void over `tiles`
// tiles in flat steps, slow at first (the first tile carries the ground on) and solid (`cap` 16) at the end, its line ragged
// by up to `rag` art px in `run`-px steps along the edge: no hard line where the map ends. ROCK_VEIL is the same past a side of
// black rock (a cellar, a sewer, a cave), where the dark comes within a tile; HOME_VEIL past a home's grass.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (o) => Object.freeze(o);

export const HUNT_LIGHT = Object.freeze({
  /* the Sewer: dark brick and damp, lit only where a torch burns; the corners fall away into the dark */
  millrace_sewer: row({
    ambient: 'sewer',
    shadow: 0.55,
    rim: row({ at: Object.freeze([0.8, 1.0, 1.2]), n: Object.freeze([2, 2, 3]) }),
  }),
  /* the Mill Cellar: a warm, floury dimness under two torches; lighter than the Sewer, it is the first hunt */
  mill_cellar: row({
    ambient: 'millcellar',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.85, 1.05, 1.25]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Warrens: earthy, a little green from the caps; dim but not the Sewer's dark */
  coppercap_warrens: row({
    ambient: 'warrens',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.82, 1.02, 1.22]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Muster Barrows: a clear night over stone; the cold doors are the only lights, and the far mounds go into the dark */
  muster_barrows: row({
    ambient: 'barrows',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.86, 1.06, 1.26]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* Hobb's Fell: the last of the light, green under the pines; the lanterns are lit */
  hobbs_fell: row({
    ambient: 'fell',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.86, 1.06, 1.26]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* Krell's Hold: after dark in a stone castle, a torch on every wall */
  krells_hold: row({
    ambient: 'hold',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.86, 1.06, 1.26]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Pyre Field: night under the smoke, and the pyres light the field */
  pyre_field: row({
    ambient: 'pyre',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Lime Kilns: a clear night on white chalk, and every kiln burning */
  lime_kilns: row({
    ambient: 'kilns',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* Gallowgate: the last of a winter's day */
  gallowgate: row({
    ambient: 'gallowgate',
    shadow: 0.5,
  }),
  /* the Unmarked Catacombs: cold stone, and wax; dim but not the Sewer's dark, there are too many candles for that */
  unmarked_catacombs: row({
    ambient: 'catacombs',
    shadow: 0.55,
    rim: row({ at: Object.freeze([0.84, 1.04, 1.24]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Wyvern Roost: the last of the sun, and it is all from one side */
  wyvern_roost: row({
    ambient: 'roost',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.9, 1.1, 1.3]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Ox Road: a clear night on a bare hill; the coals and the runners' lanterns are what there is to see by */
  ox_road: row({
    ambient: 'oxroad',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* Carter's Rest: night on the road, the rain gone over, and every lamp in the inn lit */
  carters_rest: row({
    ambient: 'carters',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Saltings: a clear night, and the salt is as bright as the moon */
  the_saltings: row({
    ambient: 'saltings',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Cobalt Delvings: deep under, lit by the seam */
  cobalt_delvings: row({
    ambient: 'cobalt',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Charwood: dusk under the smoke, and the trees glow */
  charwood: row({
    ambient: 'charwood',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Sallow Moss: no moon, and the drowned company's lights still burning */
  sallow_moss: row({
    ambient: 'moss',
    shadow: 0.5,
    rim: row({ at: Object.freeze([0.88, 1.08, 1.28]), n: Object.freeze([2, 2, 2]) }),
  }),
  /* the Thicket: green shade under the canopy */
  meadowbrook_thicket: row({
    ambient: 'thicket',
    shadow: 0.42,
  }),
  /* the Slake: a cool, overcast mudflat */
  the_slake: row({
    ambient: 'slake',
    shadow: 0.36,
  }),
  /* the rest, each its own hour and air */
  /* the arena's three grounds are fought by day, and show both parties whole */
  arena: row({ ambient: 'day' }),
  arena_flags: row({ ambient: 'day' }),
  arena_great: row({ ambient: 'day' }),
  ash_gardens: row({ ambient: 'ash', haze: Object.freeze(['ash', 0.08]) }),
  bellstone_cut: row({ ambient: 'bellstone' }),
  burning_tower: row({ ambient: 'tower' }),
  greenfire_smelter: row({ ambient: 'smelter' }),
  hasks_ford: row({ ambient: 'ford' }),
  mosslight_glade: row({ ambient: 'mosslight' }),
  quickthorn_maze: row({ ambient: 'maze' }),
  the_icehouse: row({ ambient: 'icehouse' }),
  the_tanyards: row({ ambient: 'tanyards' }),
  wickstead: row({ ambient: 'wickstead' }),
  'wickstead:rain': row({ ambient: 'wickstead-rain' }),
});

/** The corners of every ground with no rim of its own, in --world-vignette: rings that start past the view's sides, so only its four corners take
 *  them. A ring that crossed the open ground read as a line painted on it. The town and a home have none. */
export const CORNERS = row({ at: Object.freeze([1.05, 1.22, 1.38]), n: Object.freeze([2, 2, 3]) });

export const EDGE_VEIL = row({ tiles: 5, rag: 10, run: 4, cap: 16 });
export const HOME_VEIL = row({ tiles: 2, rag: 10, run: 4, cap: 16 });
export const ROCK_VEIL = row({ tiles: 1, rag: 10, run: 4, cap: 16 });
