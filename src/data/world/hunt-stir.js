// ════════════════════════════════════════════════════════════════════════
// src/data/world/hunt-stir.js — WHAT NEVER QUITE STANDS STILL ON A HUNTING GROUND: water, steam, smoke, sparks, mist, eyes in the dark (display only).
//
// One row per map id; src/world/core/stir.js lays it and draws it as whole art pixels in palette tones (--world-atmos-* in tokens.css). hunt-atmos.js has a ground's
// air and hunt-wind.js its wind; this is the one quiet movement a place has of its own. A new ground is a row here. All of it is off with Idle animations, and all
// but the water keeps to the player's Particles setting. Tiles where a rule says box, art px everywhere else.
//   bend     standing corn leaning before the map's own gust (hunt-wind.js): boxes [x, y, width, height] of the painted ground
//   swell    painted water moving under itself: `on` its material (or `boxes` where it is painted past the walls), `amp` px it slides, `slow` beats a swing, `still` boxes that lie still (a painted boat)
//   foam     streaks running `way` ('e', 'w', 's') on that water, one on about one tile in `every`, `long` px at most, `v` px a beat, `tones` one picked for each
//   rise     what goes up: `of` a prop's id (or `at` tiles), `dx`, `dy` from the middle of its foot, `kind` 'steam' | 'smoke' | 'spark', `n` pieces, `up` px high, `wide` px at the mouth, `every` one
//            such prop in so many
//   flow     streaks along a line of tiles, `wide` px to each side, one in `every` px, `v` px a beat
//   bubble   places a bubble swells and bursts: [x, y]
//   fire     small flames: [x, y of the foot, px across, px tall]
//   mist     low fog on the floor, under every body: `boxes`, `n` banks in each, `dense` of 16 at the thickest, `v` px a second, `tone`
//   eyes     pairs that open and shut: [x, y, px apart]
//   flies    motes and lights wandering over a `box`: `n` of them, `sway` px, `v` px a second down, `slope` a box that leans, `lit` one that goes out and comes back, `vx` px a second across, `long` one drawn as a streak on the ground, in gusts; `tone`
//   pools    rain lying on the floor: [x, y of the middle, px each side, px up and down]
//   rain     over the whole ground: a streak for every `every` px of the view, `long` px, falling `fall` px a beat and leaning `lean`, and a drop breaking on the floor for every `ring`; `tone`
//   wink     a glint coming and going: `of` a prop's id with a `box` of px round its foot, or `at` tiles, `n` places, one in `every` beats, `tone`
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const all = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') all(v); return Object.freeze(o); };

/* Wickstead on an ordinary day */
const STEAD = { bend: [[22.1, 16.4, 4.6, 5.9], [22.1, 12.7, 4.6, 1.7], [22.1, 14.4, 1, 2], [24.8, 14.4, 1.9, 2]], swell: { on: 'brook', amp: 1, slow: 9 } };

/* the reed banks of the Slake, as deep as nothing else stands in them */
const REEDS = [[50, 0.4, 9.6, 5.4], [4.2, 17.2, 6.6, 6.6], [0.2, 0.4, 5.6, 7.4], [19.2, 0.2, 30.6, 0.8], [0.2, 32.2, 1.8, 7.4], [55.2, 6, 4.6, 2.8]];

export const HUNT_STIR = all({
  /* the farm: the whole field leans before the wind */
  wickstead: STEAD,
  /* ...and its other days (ground-looks.js): small fires in the wheat; stubble, with nothing left to lean; weeds and a low mist; rain */
  'wickstead:burning': { ...STEAD,
    fire: [[23.55, 18.35, 7, 12], [23.95, 18.6, 5, 8], [25.6, 17.55, 6, 10], [25.85, 17.4, 4, 7], [25.4, 20.1, 7, 11], [24.75, 20.3, 5, 8], [25.75, 20.35, 4, 6], [23, 20.95, 4, 7]],
    rise: [{ at: [[23.7, 18.2], [25.7, 17.3], [25.4, 19.8]], kind: 'smoke', n: 5, up: 74, wide: 8 }, { at: [[23.7, 18.3], [25.4, 20]], kind: 'spark', n: 4, up: 40, wide: 14 }],
    wink: [{ at: [[23.4, 18.6], [25, 20.2], [25.8, 17.7]], box: [-14, -8, 28, 16], n: 4, every: 40, tone: 'atmos-ember', dot: true }] },
  'wickstead:harvested': { swell: STEAD.swell, flies: [{ box: [22, 13, 4.6, 13], n: 16, sway: 9, v: 5, tone: 'atmos-pollen' }] },
  'wickstead:abandoned': { swell: STEAD.swell, mist: [{ boxes: [[21.5, 13, 5.5, 13], [7, 14, 14, 12]], n: 5, dense: 5, v: 4, tone: 'atmos-steam' }] },
  'wickstead:rain': { ...STEAD, rain: { every: 1000, long: 8, fall: 46, lean: -9, tone: 'atmos-rain', ring: 2200 },
    pools: [[13.6, 10.4, 20, 7], [20.6, 8.8, 26, 7], [7, 20.4, 24, 8], [43.4, 31.2, 22, 7], [16.4, 33.6, 30, 9], [10.8, 34.8, 18, 6], [35.4, 8.7, 20, 6], [47.2, 10.8, 18, 6], [25, 31.6, 28, 8], [11, 26, 16, 6], [36.6, 31.4, 26, 7], [49.8, 14, 17, 6], [15.2, 20.8, 22, 7], [46.6, 21.4, 26, 8], [51.4, 19, 15, 5], [47.6, 34.6, 24, 7], [14, 5.4, 22, 7], [44.6, 6.8, 20, 6]] },
  /* the Thicket: pollen in the light, and what sleeps in the den */
  meadowbrook_thicket: {
    eyes: [[39.55, 35.87, 5], [40.03, 35.69, 6], [39.85, 36.12, 4]],
    flies: [[44.6, 29.6, 2, 14], [50.8, 29.6, 4, 38], [57.8, 29.6, 2, 14], [12.4, 15.6, 3, 24], [18.8, 15.6, 4, 30], [18.6, 1.4, 3, 24], [50, 2.4, 4, 32], [41.6, 16.6, 3, 16], [47.6, 16.6, 5, 32], [9.4, 29.6, 4, 30], [15.6, 29.6, 3, 16]].map(([x, y, w, n]) => ({ box: [x, y, w, 7], slope: -0.95, n, sway: 7, v: 3, tone: 'atmos-pollen' })),
  },
  /* the Sewer: what the town washed down, on its way to the well under the King's hall */
  millrace_sewer: {
    flow: [[[42.5, 15.2], [42.5, 23.4]], [[35.2, 23.6], [53, 23.6]], [[42.5, 32], [42.5, 23.8]], [[0, 22.1], [18.6, 22.1]], [[18.6, 22.1], [18.6, 14.8]], [[18.8, 14.6], [26, 14.6]], [[9.4, 9.2], [9.4, 22]], [[9.4, 22.3], [9.4, 28.5]]].map((line) => ({ line, every: 26, wide: 4, v: 2, tones: ['atmos-bubble', 'atmos-sludge', 'atmos-sludge'] })),
    bubble: [[53.625, 23.4], [53.625, 24.2], [54.03, 22.9], [54.03, 23.9], [54.44, 23.2], [54.44, 24.35], [54.84, 22.8], [54.84, 24], [55.25, 23.1], [55.25, 24.1], [54.44, 22.6]],
    rise: [{ at: [[53.7, 23.4], [55.2, 23.2], [54.5, 24.4]], kind: 'vapor', n: 5, up: 52, wide: 22 }, { at: [[34.6, 11.1], [4.4, 28.1]], kind: 'vapor', n: 4, up: 34, wide: 22 }, { of: 'sw_outfall', dy: -6, kind: 'vapor', n: 3, up: 30, wide: 10 }],
  },
  /* the burned gardens: the beds are still alight under the ash */
  ash_gardens: {
    swell: { on: 'brook', amp: 1, slow: 16 },
    rise: [{ of: 'pf_ember_pile', dy: -8, kind: 'spark', n: 7, up: 58, wide: 12 }, { of: 'pf_ember_pile', dy: -12, kind: 'smoke', n: 5, up: 64, wide: 6 },
      { at: [[16.6, 33.8], [9.3, 26.6], [20.2, 31.6], [50.3, 24.4], [52.5, 25.5], [58.3, 31.3], [40.7, 31.3], [43.4, 27.7], [41.5, 8.1], [55.4, 9.6], [49.3, 3.5], [57.2, 5.9], [21.7, 8.2], [6.7, 10.6], [9.2, 8.8], [10.4, 3.4]], kind: 'spark', n: 6, up: 50, wide: 22 },
      { at: [[16.6, 33.6], [50.3, 24.2], [41.5, 7.9], [21.7, 8]], kind: 'smoke', n: 5, up: 60, wide: 10 }],
  },
  /* the Tanyards: the lime and the glue on the boil, and all of it running off down the river */
  the_tanyards: {
    swell: { on: 'brook', amp: 1, slow: 7 },
    foam: { on: 'brook', way: 'e', every: 3, long: 14, v: 2, tones: ['atmos-stain', 'atmos-leaf-rust', 'atmos-stain', 'atmos-ash-pale'] },
    rise: [{ of: 'ty_glue_pot', dy: -16, kind: 'steam', n: 7, up: 46, wide: 8 }, { of: 'ty_dye_tub', dy: -20, kind: 'steam', n: 5, up: 34, wide: 12 },
      { at: [[15.5, 27.6], [17.3, 27.6], [1.5, 34.6], [3.3, 34.5], [5.2, 34.5], [53.7, 32.3], [29.4, 4.5], [44, 2.3], [57.9, 6.1], [57.9, 4.5], [15.5, 2.3], [13.7, 4.5], [17.3, 4.5], [21.5, 4.5]], kind: 'steam', n: 7, up: 46, wide: 22 }],
  },
  /* the Mill Cellar: flour coming down between the boards of the mill */
  mill_cellar: { flies: [[14.4, 4, 0.5, 2.6], [16.8, 4.6, 0.4, 2], [10.4, 9.6, 0.4, 2.2], [6.8, 5, 0.3, 2.4]].map((box) => ({ box, n: 16, sway: 1, v: 26, tone: 'atmos-mote' })) },
  /* the Glade: fireflies over the wet grass, and the brook going by */
  mosslight_glade: {
    swell: { on: 'brook', amp: 1, slow: 13 },
    flies: [[2, 3, 14, 9], [21, 2, 14, 9], [41, 1, 16, 7], [41, 9, 14, 8], [5, 25, 14, 11], [32, 26, 16, 11]].map((box) => ({ box, n: 24, sway: 14, lit: 0.9, tone: 'atmos-spore' })),
  },
  /* the Warrens: the copper on the boil, the goblins' stew, and black water under the bridge */
  coppercap_warrens: {
    swell: { on: 'chasm', amp: 1, slow: 12 },
    rise: [{ of: 'cw_melting_pot', dy: -34, kind: 'spark', n: 9, up: 54, wide: 18 }, { of: 'cw_melting_pot', dy: -40, kind: 'smoke', n: 4, up: 50, wide: 10 }, { of: 'cw_stew', dy: -14, kind: 'steam', n: 4, up: 32, wide: 6 }],
  },
  /* the Cut: the flooded quarry, grit coming off the ledges, and the wind running it over the floor */
  bellstone_cut: {
    swell: { on: 'brook', amp: 1, slow: 14 },
    flies: [...[[8.4, 4, 0.6, 1.6], [21, 4.6, 0.5, 1.4], [40.6, 3.4, 0.6, 1.6], [53, 5, 0.5, 1.5], [12.4, 24.6, 0.6, 1.4], [47.6, 25, 0.5, 1.5], [32.6, 25, 0.6, 1.6], [35.4, 26.6, 0.5, 1.4], [33.2, 4.2, 0.6, 1.5], [36.2, 5.4, 0.5, 1.5], [11.4, 5.4, 0.5, 1.5], [17.4, 4.3, 0.6, 1.5]].map((box) => ({ box, n: 20, sway: 1, v: 34, tone: 'atmos-ash-pale' })),
      ...[[4, 27, 13, 8], [22, 27, 13, 7], [43, 26, 12, 7], [23, 6, 14, 7], [42, 4, 13, 7], [8, 6, 14, 6]].map((box) => ({ box, n: 16, sway: 0, vx: 64, long: 14, tone: 'atmos-dust' }))],
  },
  /* the Maze: the fountain, and petals off the hedge (hunt-wind.js) */
  quickthorn_maze: { flies: [[51.2, 15.14, 0.2, 0.36], [51.6, 15.14, 0.2, 0.36]].map((box) => ({ box, n: 9, sway: 1, v: 26, tone: 'atmos-spore' })), wink: [{ of: 'hm_stone_fountain', box: [-14, -34, 28, 26], n: 4, every: 30, tone: 'atmos-spore', soft: true }] },
  /* the Smelter: the green fire under the crust, spitting */
  greenfire_smelter: {
    rise: [{ of: 'gs_vent', dy: -8, kind: 'spark', n: 6, up: 44, wide: 10, tones: ['atmos-bubble', 'atmos-bubble', 'atmos-sludge'] }, { of: 'gs_vent_low', dy: -6, kind: 'spark', n: 4, up: 30, wide: 8, tones: ['atmos-bubble', 'atmos-bubble', 'atmos-sludge'] },
      { at: [[13.8, 6.8], [17, 6.8], [6.4, 8.6], [5.4, 13.4], [6.5, 14.4], [13.4, 15.4]], kind: 'spark', n: 6, up: 40, wide: 18 },
      { of: 'gs_furnace', dy: -20, kind: 'spark', n: 8, up: 50, wide: 16, tones: ['atmos-bubble', 'atmos-bubble', 'atmos-sludge'] }],
    flies: [{ box: [19, 18, 25, 7], n: 34, sway: 4, v: -12, lit: 1.7, tone: 'atmos-bubble' }, { box: [24, 12, 2, 6], n: 5, sway: 3, v: -12, lit: 1.7, tone: 'atmos-bubble' }, { box: [34, 12, 2, 6], n: 5, sway: 3, v: -12, lit: 1.7, tone: 'atmos-bubble' }],
  },
  /* the Ford: the river going by */
  hasks_ford: { swell: { on: 'brook', amp: 1, slow: 7 }, foam: { on: 'brook', way: 'e', every: 3, long: 12, v: 2, tones: ['atmos-stream', 'atmos-shimmer', 'atmos-stream'] } },
  /* the Icehouse: frost catching the light on the cut ice */
  the_icehouse: {
    wink: [{ of: 'ih_ice_blocks', box: [-14, -26, 28, 22], n: 3, every: 52, tone: 'atmos-spore' }, { of: 'ih_block_stack', box: [-22, -34, 44, 28], n: 4, every: 60, tone: 'atmos-spore' }, { of: 'ih_soldier_in_ice', box: [-12, -36, 24, 32], n: 2, every: 64, tone: 'atmos-spore' }, { of: 'ih_soldier_in_ice_b', box: [-12, -36, 24, 32], n: 2, every: 64, tone: 'atmos-spore' },
      { at: [[9, 14], [15, 17], [21, 21], [39, 21], [46, 17], [52, 14]], box: [-60, -40, 120, 80], n: 5, every: 56, tone: 'atmos-spore' }],
    rise: [{ of: 'ih_brazier', dy: -20, kind: 'spark', n: 4, up: 32, wide: 8 }],
  },
  /* the Slake: the reeds leaning, the tide, and light on it */
  the_slake: { bend: REEDS, swell: { on: 'brook', amp: 1, slow: 12, still: [[5, 11, 4, 3], [30, 11, 4, 3], [56, 11, 4, 3], [11, 26, 4, 3], [40, 26, 4, 3]] }, wink: [{ at: [[6, 13], [26, 13], [34, 12], [50, 13], [8, 27], [16, 28], [37, 28], [44, 28], [58, 20]], box: [-70, -36, 140, 60], n: 4, every: 62, tone: 'atmos-spore', soft: true }] },
  /* the Barrows: cold air coming out of the open doors */
  muster_barrows: { mist: [{ boxes: [[20, 13.7, 5, 1.6], [28.4, 19.6, 5, 1.5], [26.4, 30, 5, 1.6], [32, 6.5, 5, 1.6], [42, 6.5, 5, 1.6], [49.4, 7.5, 5, 1.6], [44, 23.6, 9, 3], [1, 7.2, 7, 1.2], [10.4, 6.6, 8, 1.4], [5, 14, 11, 1.8], [13.6, 28.6, 5, 3.4], [4.6, 28.4, 9, 1.4], [4.6, 24.8, 5, 1.2]], n: 9, dense: 5, v: 5, tone: 'atmos-stream' }] },
  /* the Fell: the pitch on the boil */
  hobbs_fell: { rise: [{ of: 'fell_pitch_fire', dy: -26, kind: 'smoke', n: 6, up: 70, wide: 8 }, { of: 'fell_pitch_fire', dy: -14, kind: 'spark', n: 5, up: 36, wide: 12 }] },
  /* the Pyre Field: what goes up from the pyres */
  pyre_field: {
    rise: [{ of: 'pf_great_pyre', dy: -60, kind: 'spark', n: 16, up: 96, wide: 60 }, { of: 'pf_pyre_fire', dy: -26, kind: 'spark', n: 6, up: 56, wide: 22 }, { of: 'pf_pyre_fire_turned', dy: -26, kind: 'spark', n: 6, up: 56, wide: 22 }, { of: 'pf_great_pyre', dy: -90, kind: 'smoke', n: 7, up: 84, wide: 40 }],
  },
  /* the Hold: sparks off the braziers and the hall fire, grit off the sand ring on the sea wind, and the sea under the walls */
  krells_hold: { swell: { boxes: [[0.5, 34, 17, 5.5], [56, 22, 3.5, 17], [45, 35.5, 11, 4]], amp: 1, slow: 18 }, rise: [{ of: 'kh_brazier', dy: -20, kind: 'spark', n: 7, up: 44, wide: 12 }, { of: 'kh_hall_fire', dy: -16, kind: 'spark', n: 9, up: 40, wide: 50 }],
    flies: [{ box: [5, 16, 19, 11], n: 26, sway: 0, vx: 70, long: 14, tone: 'atmos-dust' }] },
  /* the Lime Kilns: smoke and sparks at every open mouth, and the milky river */
  lime_kilns: {
    swell: { on: 'brook', amp: 1, slow: 12 },
    rise: [{ of: 'lk_kiln_fire', dy: -22, kind: 'spark', n: 6, up: 48, wide: 18 }, { of: 'lk_kiln_fire_turned', dy: -22, kind: 'spark', n: 6, up: 48, wide: 18 }, { of: 'lk_burners_kiln', dy: -56, kind: 'smoke', n: 6, up: 70, wide: 14 }],
  },
  /* the Moss: lights that wander over the black water */
  sallow_moss: {
    swell: { on: 'brook', amp: 1, slow: 20 },
    flies: [[1, 12, 19, 9], [38, 12, 20, 9], [20, 25, 14, 4], [4, 27, 12, 8], [44, 27, 11, 8]].map((box) => ({ box, n: 9, sway: 30, lit: 0.6, tone: 'atmos-spore' })),
  },
  /* the Charwood: every burning tree throwing sparks */
  charwood: {
    rise: [{ of: 'cw_wood_fire', dy: -26, kind: 'spark', n: 7, up: 66, wide: 20 }, { of: 'cw_wood_fire_turned', dy: -26, kind: 'spark', n: 7, up: 66, wide: 20 }, { of: 'cw_great_clamp', dy: -46, kind: 'spark', n: 10, up: 60, wide: 60 }, { of: 'cw_great_clamp', dy: -58, kind: 'smoke', n: 7, up: 80, wide: 30 }],
  },
  /* the Delvings: the cobalt catching what light there is */
  cobalt_delvings: {
    wink: [{ of: 'cd_kobold_shrine', box: [-44, -86, 88, 80], n: 12, every: 30, tone: 'atmos-spore' }, { of: 'cd_blue_caps', box: [-14, -18, 28, 16], n: 2, every: 50, tone: 'atmos-spore', soft: true },
      { at: [[13, 11.5], [46, 10.6], [41, 11.4], [57.6, 5.4], [57.6, 28], [24, 37.8], [30, 36.6], [3, 36.8], [7.4, 22.4], [18.4, 30], [37.6, 3], [27, 2.6]], box: [-40, -22, 80, 40], n: 6, every: 40, tone: 'atmos-spore' },
      { at: [[56.8, 28.2], [58.6, 27.4], [48.6, 32.7], [49.2, 33.6], [46.6, 32.6], [42, 33.2], [40.4, 32.3], [54.9, 25.4]], box: [-14, -8, 28, 16], n: 4, every: 40, tone: 'atmos-spore' }],
  },
  /* Gallowgate: loose snow running over the ground before the wind */
  gallowgate: { flies: [[3, 3, 18, 10], [21, 4, 18, 9], [40, 3, 17, 10], [3, 26, 18, 10], [21, 24, 18, 12], [39, 25, 18, 11]].map((box) => ({ box, n: 34, sway: 0, vx: 80, long: 18, tone: 'atmos-spore' })) },
  /* the Burning Tower: the fire is under the boards */
  burning_tower: { flies: [{ box: [23.4, 13, 13, 12.6], n: 22, sway: 6, v: -20, lit: 1.3, tone: 'atmos-ember' }], rise: [{ of: 'kh_brazier', dy: -20, kind: 'spark', n: 6, up: 44, wide: 12 }] },
});
