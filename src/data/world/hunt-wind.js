// ════════════════════════════════════════════════════════════════════════
// src/data/world/hunt-wind.js — THE WIND ON AN OPEN GROUND: wheat and grass bending, leaves drifting, dust under feet, a brook running (display only).
//
// One row per map id; src/world/core/wind.js lays it and draws it as whole art pixels in palette tones (--world-atmos-* in tokens.css), as hunt-atmos.js
// draws a ground's air. A new ground is a row here. Every rule is held by the player's Particles setting and is off with Idle animations.
// Boxes are [x, y, width, height] in map tiles, fractions allowed: the floors are in the ground's own paint, so a row says where they are.
//   gust     a front `long` px deep that crosses the map to the east at `speed` px a second. What it bends stands in `beds`: { box, step: a stalk every [x, y] px,
//            kind: 'ear' (standing wheat, its head catching the light) or 'tuft' (grass, seen only as it bends) }
//   drift    things carried on the wind, each kind: `n` per 100 tiles of map, `v` px a second [east, south], `sway` px either side, `shape` 'leaf' (turns over
//            as it goes) or 'flake' (1 to 3 px), `tones` one picked for each
//   dust     what a walking body kicks up behind it: { box, tone }, the first that holds its feet
//   stream   ripples sliding `way` ('s' or 'e') on the map's open brook, one on about one tile in `every`; none in the boxes of `under`, where a painted bough hangs over it
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (o) => Object.freeze(o), box = (...b) => Object.freeze(b);
const bed = (kind, step, ...b) => row({ kind, step: Object.freeze(step), box: Object.freeze(b) }), dust = (tone, ...b) => row({ tone, box: Object.freeze(b) });
const drift = (n, v, sway, shape, ...tones) => row({ n, v: Object.freeze(v), sway, shape, tones: Object.freeze(tones) });

/* the wind's own clock: twice hunt-atmos.js ATMOS_BEAT_MS, so a leaf glides */
export const WIND_BEAT_MS = 125;

/* Wickstead's wind, over whichever part of its field still stands */
const EARS = [bed('ear', [18, 15], 22.1, 16.4, 4.6, 5.9), bed('ear', [18, 15], 22.1, 12.7, 4.6, 1.7), bed('ear', [18, 15], 22.1, 14.4, 1, 2), bed('ear', [18, 15], 24.8, 14.4, 1.9, 2)];
const stead = (ears) => row({
  gust: row({ long: 150, speed: 46, beds: box(...ears, bed('tuft', [44, 30], 38, 16.4, 19, 9), bed('tuft', [40, 28], 5, 9, 17, 1.6)) }),
  drift: box(drift(1.8, [26, 9], 7, 'leaf', 'atmos-leaf-rust', 'atmos-leaf-gold', 'atmos-leaf-brown')),
  dust: box(dust('atmos-dust', 6, 13, 16, 13.5), dust('atmos-dust', 5, 29.5, 17, 8), dust('atmos-ash', 37, 29.5, 18, 8)),
  stream: row({ way: 's', every: 2 }),
});

export const HUNT_WIND = Object.freeze({
  /* the farm: a dry field wind over the standing wheat (its beds leave the scarecrow be), leaves off the hedges */
  wickstead: stead(EARS),
  /* its field cut, and its field gone to weeds (ground-looks.js): no ripe ear left to catch the light */
  'wickstead:harvested': stead([]),
  'wickstead:abandoned': stead([]),
  /* the old wood: little wind gets in; the birches let go of a leaf, the oaks another */
  meadowbrook_thicket: row({
    gust: row({ long: 130, speed: 34, beds: box(bed('tuft', [46, 30], 9, 1.4, 14, 6), bed('tuft', [44, 30], 44, 2, 13, 7), bed('tuft', [50, 32], 4, 28.6, 14, 8)) }),
    drift: box(drift(1.1, [13, 10], 8, 'leaf', 'atmos-leaf-gold', 'atmos-leaf-brown')),
    dust: box(dust('atmos-dust', 8, 14.6, 13.4, 8.6), dust('atmos-dust', 44, 29.4, 13, 7)),
    stream: row({ way: 's', every: 2, under: box(box(24, 7, 5, 7), box(24, 17, 7, 13), box(31, 33, 5, 7)) }),
  }),
  /* the wet wood: still air, and what the lit moss lets go of */
  mosslight_glade: row({
    gust: row({ long: 130, speed: 28, beds: box(bed('tuft', [48, 32], 8, 26, 13, 8), bed('tuft', [50, 32], 4, 4, 13, 8)) }),
    drift: box(drift(1.4, [7, -5], 6, 'flake', 'atmos-stream', 'atmos-spore')),
    dust: box(dust('atmos-dust', 34, 28, 13, 8)),
    stream: row({ way: 'e', every: 3, under: box(box(28, 19, 9, 5), box(55, 19, 5, 5)) }),
  }),
  /* the barrows by night: no wind gets down between the walls; what comes out of the open doors drifts about, pale and slow */
  muster_barrows: row({
    drift: box(drift(1.8, [6, -4], 7, 'flake', 'atmos-stream', 'atmos-spore')),
    dust: box(dust('atmos-ash', 2, 6, 17, 8), dust('atmos-ash', 35, 7, 20, 8), dust('atmos-ash', 41, 24, 14, 6), dust('atmos-ash', 21, 16, 12, 7), dust('atmos-ash', 5, 24, 9, 6), dust('atmos-ash', 20, 30, 12, 6)),
  }),
  /* the fell: the wind comes down the log slide with the sawdust on it, and dust under every load */
  hobbs_fell: row({
    drift: box(drift(1.5, [16, 12], 8, 'flake', 'atmos-leaf-gold', 'atmos-blade-lit')),
    dust: box(dust('atmos-dust', 5, 28, 14, 8), dust('atmos-leaf-gold', 29, 28, 17, 8), dust('atmos-dust', 45, 20, 13, 8), dust('atmos-dust', 31, 12, 14, 8), dust('atmos-dust', 3, 12, 13, 9), dust('atmos-dust', 10, 3, 17, 7)),
  }),
  /* the pyres: ash comes down like snow and never stops, and an ember goes up now and then */
  pyre_field: row({
    drift: box(drift(2.6, [9, 11], 9, 'flake', 'atmos-ash-pale', 'atmos-ash'), drift(0.7, [8, -20], 6, 'flake', 'atmos-ember')),
    dust: box(dust('atmos-ash-pale', 3, 3, 53, 34)),
  }),
  /* the burned gardens: ash off the beds on a slow wind, and what is still alight in it */
  ash_gardens: row({
    drift: box(drift(7, [12, 7], 9, 'flake', 'atmos-ash-pale', 'atmos-ash', 'atmos-ash'), drift(6.5, [9, -17], 7, 'flake', 'atmos-ember', 'atmos-glint', 'atmos-ember')),
    dust: box(dust('atmos-ash-pale', 0, 3, 60, 34)),
  }),
  /* the Tanyards: bark dust off the mill */
  the_tanyards: row({
    drift: box(drift(0.8, [11, 6], 7, 'flake', 'atmos-leaf-rust', 'atmos-dust')),
    dust: box(dust('atmos-dust', 0, 3, 60, 34)),
  }),
  /* the Maze: petals off the quickthorn, and a leaf where the shears went */
  quickthorn_maze: row({
    drift: box(drift(6, [12, 9], 8, 'flake', 'atmos-pollen', 'atmos-pollen', 'atmos-ash-pale'), drift(1.2, [15, 10], 8, 'leaf', 'atmos-blade-lit', 'atmos-leaf-gold')),
    dust: box(dust('atmos-dust', 3, 3, 54, 34)),
  }),
  /* the Smelter: no wind; soot and green cinders on the heat, going up */
  greenfire_smelter: row({
    drift: box(drift(5, [3, -11], 7, 'flake', 'atmos-bubble', 'atmos-ash', 'atmos-bubble')),
    dust: box(dust('atmos-ash', 3, 3, 54, 34)),
  }),
  /* the Cut: stone dust on the wind and under every boot */
  bellstone_cut: row({
    drift: box(drift(1.6, [14, 5], 7, 'flake', 'atmos-ash-pale', 'atmos-dust')),
    dust: box(dust('atmos-dust', 3, 3, 54, 34)),
  }),
  /* the Ford: a river wind over the grass and up the mounds, leaves off the birches */
  hasks_ford: row({
    gust: row({ long: 140, speed: 40, beds: box(...[[13.8, 26.4, 5.8, 2], [17.4, 31.8, 5, 3.6], [12.4, 34.4, 4.4, 1.8], [33.6, 26.2, 4.2, 1.6], [32, 32, 3.6, 1.8], [23.6, 33.4, 3.2, 1.4], [40, 24, 7, 1.6], [50.8, 24.8, 4.4, 2.2], [41.4, 32.2, 4, 2.6], [53.8, 33.4, 5, 2.4],
      [53.8, 3, 4.8, 1.6], [50.8, 10.2, 5, 1.2], [17.2, 3, 4.4, 1.4], [7, 3, 5.6, 1.2], [7, 6.2, 5, 2.6], [15, 6.4, 3.4, 3], [33, 10.4, 6, 3]].map((b) => bed('tuft', [40, 26], ...b))) }),
    drift: box(drift(1.7, [21, 10], 8, 'leaf', 'atmos-leaf-rust', 'atmos-leaf-gold', 'atmos-leaf-brown')),
    dust: box(dust('atmos-dust', 0, 3, 60, 34)),
  }),
  /* the Icehouse: a little snow, always */
  the_icehouse: row({
    drift: box(drift(14, [6, 14], 7, 'flake', 'atmos-spore', 'atmos-spore', 'atmos-ash-pale')),
    dust: box(dust('atmos-stream', 0, 3, 60, 34)),
  }),
  /* the Slake: the wind off the tide in the reeds, and the down it takes from them */
  the_slake: row({
    gust: row({ long: 150, speed: 38, beds: box() }),
    drift: box(drift(1.8, [17, 5], 8, 'flake', 'atmos-leaf-gold', 'atmos-ash-pale')),
    dust: box(dust('atmos-dust', 0, 3, 60, 34)),
  }),
  /* the Lime Kilns: lime dust off the raked beds, and what goes up the kilns */
  lime_kilns: row({
    drift: box(drift(1.6, [10, 4], 7, 'flake', 'atmos-ash-pale'), drift(0.9, [6, -22], 6, 'flake', 'atmos-ember')),
    dust: box(dust('atmos-ash-pale', 3, 3, 54, 33)),
  }),
  /* the Moss: no wind at all; pale specks off the water, going up */
  sallow_moss: row({
    drift: box(drift(1.7, [3, -6], 8, 'flake', 'atmos-stream', 'atmos-spore')),
    dust: box(dust('atmos-stream', 41, 23, 16, 14), dust('atmos-dust', 3, 3, 54, 33)),
    stream: row({ way: 'e', every: 5 }),
  }),
  /* the Charwood: ash coming down through the trees, and embers going up past it */
  charwood: row({
    drift: box(drift(1.8, [7, 9], 9, 'flake', 'atmos-ash-pale', 'atmos-ash'), drift(1.1, [5, -20], 6, 'flake', 'atmos-ember')),
    dust: box(dust('atmos-ash-pale', 3, 3, 54, 33)),
  }),
  /* the Delvings: no wind; stone dust in the lamps' light, sinking */
  cobalt_delvings: row({
    drift: box(drift(1.2, [2, 5], 6, 'flake', 'atmos-dust', 'atmos-stream')),
    dust: box(dust('atmos-dust', 3, 3, 54, 33)),
  }),
  /* Gallowgate: more snow coming, on a wind out of the north */
  gallowgate: row({
    drift: box(drift(2.8, [15, 20], 9, 'flake', 'atmos-ash-pale', 'atmos-ash-pale', 'atmos-stream')),
    dust: box(dust('atmos-ash-pale', 3, 3, 54, 33)),
  }),
  /* the Saltings: a dry wind over the flat, with the top of the salt in it */
  the_saltings: row({
    drift: box(drift(1.4, [24, 5], 6, 'flake', 'atmos-ash-pale', 'atmos-stream')),
    dust: box(dust('atmos-ash-pale', 2, 3, 56, 35)),
  }),
  /* Carter's Rest: what the pines let go of, over the yard and the road */
  carters_rest: row({
    drift: box(drift(0.7, [16, 8], 7, 'leaf', 'atmos-leaf-brown', 'atmos-leaf-rust')),
    dust: box(dust('atmos-dust', 1, 37, 58, 3)),
  }),
  /* the Ox Road: sparks off the coal path, going over the hill */
  ox_road: row({
    drift: box(drift(1.1, [14, -9], 6, 'flake', 'atmos-ember'), drift(0.5, [18, 5], 8, 'flake', 'atmos-ash-pale')),
    dust: box(dust('atmos-dust', 0, 20, 59, 2)),
  }),
  /* the Wyvern Roost: nothing between here and the next mountain; sparks off the burn, and dust off everything */
  wyvern_roost: row({
    drift: box(drift(1.2, [38, 7], 5, 'flake', 'atmos-ash-pale', 'atmos-dust'), drift(0.6, [30, -12], 6, 'flake', 'atmos-ember')),
    dust: box(dust('atmos-ash', 44, 5, 13, 11), dust('atmos-dust', 0, 3, 60, 33)),
  }),
});
