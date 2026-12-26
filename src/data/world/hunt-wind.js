// ════════════════════════════════════════════════════════════════════════
// src/data/world/hunt-wind.js — THE WIND ON AN OPEN GROUND: grass bending, leaves and ash drifting, dust under feet, a brook running (display only).
//
// One row per map id; src/world/core/wind.js lays it and draws it as whole art pixels in palette tones (--world-atmos-* in tokens.css), as hunt-atmos.js
// draws a ground's air. A new ground is a row here. Every rule is held by the player's Particles setting and is off with Idle animations.
//   gust     tufts of grass, `n` a tile of open grass (on a third of the tiles where a party fights), that show as the wind passes over them: a front `long` px deep
//            crosses the map at `speed` px a second, `tones` the blade and its lit tip
//   drift    things carried on the wind, each kind: `n` per 100 tiles of map, `v` px a second [east, south], `sway` px either side, `shape` 'leaf' (turns over
//            as it goes), 'flake' (1 to 3 px) or 'ember' (its own light, dying as it climbs), `tones` one picked for each
//   dust     what a walking body kicks up behind it, by the ground it is on (ground-paint.js groundNameAt): name -> tone
//   stream   ripples sliding south on these materials, one on about one tile in `every`
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const row = (o) => Object.freeze(o);
const drift = (n, v, sway, shape, ...tones) => row({ n, v: Object.freeze(v), sway, shape, tones: Object.freeze(tones) });

/* the wind's own clock: twice hunt-atmos.js ATMOS_BEAT_MS, so a leaf glides */
export const WIND_BEAT_MS = 125;

export const HUNT_WIND = Object.freeze({
  /* the farm: a dry field wind, leaves off the hedges */
  wickstead: row({
    gust: row({ n: 1, long: 150, speed: 46, tones: Object.freeze(['atmos-blade', 'atmos-blade-lit']) }),
    drift: Object.freeze([drift(2.2, [26, 9], 7, 'leaf', 'atmos-leaf-rust', 'atmos-leaf-gold', 'atmos-leaf-brown')]),
    dust: row({ dirt: 'atmos-dust', field: 'atmos-dust', gravel: 'atmos-dust', ash: 'atmos-ash' }),
    stream: row({ on: Object.freeze(['brook']), every: 2 }),
  }),
});
