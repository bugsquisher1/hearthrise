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

export const HUNT_WIND = Object.freeze({
  /* the farm: a dry field wind over the standing wheat (its beds leave the scarecrow be), leaves off the hedges */
  wickstead: row({
    gust: row({ long: 150, speed: 46, beds: box(bed('ear', [13, 11], 22.1, 16.4, 4.6, 5.9), bed('ear', [13, 11], 22.1, 12.7, 4.6, 1.7), bed('ear', [13, 11], 22.1, 14.4, 1, 2), bed('ear', [13, 11], 24.8, 14.4, 1.9, 2), bed('tuft', [44, 30], 38, 16.4, 19, 9), bed('tuft', [40, 28], 5, 9, 17, 1.6)) }),
    drift: box(drift(1.8, [26, 9], 7, 'leaf', 'atmos-leaf-rust', 'atmos-leaf-gold', 'atmos-leaf-brown')),
    dust: box(dust('atmos-dust', 6, 13, 16, 13.5), dust('atmos-dust', 5, 29.5, 17, 8), dust('atmos-ash', 37, 29.5, 18, 8)),
    stream: row({ way: 's', every: 2 }),
  }),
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
  /* the barrow heath: nothing stands in the wind's way, so it comes over the mounds fast and takes the last leaves with it */
  muster_barrows: row({
    gust: row({ long: 150, speed: 52, beds: box(bed('tuft', [58, 38], 2, 6, 17, 9), bed('tuft', [58, 38], 34, 7, 20, 10), bed('tuft', [60, 40], 20, 17, 13, 7), bed('tuft', [60, 40], 41, 24, 14, 7), bed('tuft', [62, 40], 21, 29, 12, 8)) }),
    drift: box(drift(1.6, [30, 7], 7, 'leaf', 'atmos-leaf-rust', 'atmos-leaf-brown')),
    dust: box(dust('atmos-dust', 0, 8, 19, 5), dust('atmos-dust', 34, 7, 20, 8), dust('atmos-dust', 41, 24, 14, 7)),
  }),
});
