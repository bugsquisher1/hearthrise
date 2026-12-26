// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/streets.js — HAVORA'S STREETS, YARDS AND THE GROUND ITS BUILDINGS STAND IN (src/world/core/ground-paint.js draws it).
//
// Drawn only: what blocks a step is the plan's (ground.js). Map tiles, fractions allowed. `w`: the street's width, tiles.
//   the High Street      the great bridge to the Hearth: cobble, the widest
//   the Bank road        the old bridge to the Bank's steps, and round both ends of the Shop and Storage to the square
//   lanes and yards      dirt, where carts and feet wore the grass away; gravel toward the mine and along the river
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
const road = (of, w, ...pts) => Object.freeze({ of, w, pts: Object.freeze(pts) });
const yard = (of, rect, round) => Object.freeze({ of, rect: Object.freeze(rect), round });

/** The textures the ground is painted from (art/world/townside), by the painter's names after the `_`. */
export const STREET_TEXTURES = Object.freeze(['grass', 'dirt', 'cobble', 'gravel', 'water', 'sand', 'rock', 'field'].map((n) => 'townside_' + n));

export const STREETS = Object.freeze({
  textures: STREET_TEXTURES,
  /* the middle of town, [x, y, w, h], has its streets laid by the rows below alone; everywhere else the map's own ground says where the dirt, the
     paving and the gravel lie (`tiles`), and the rows are laid over it. Sand and rock lie where the map has them, everywhere (`lots`), and so do the plowed
     beds (`plot`), each a rectangle of its own. The materials of `keep` stay the map's own tiles */
  hand: Object.freeze([98, 4, 64, 60]),
  tiles: Object.freeze({ earth: 'dirt', cobble: 'cobble', flagstone: 'cobble', setts: 'cobble', gravel: 'gravel' }),
  lots: Object.freeze({ sand: 'sand', beach: 'sand', rock: 'rock', cliff: 'rock', peak: 'peak' }),
  plot: 'tilled',
  keep: Object.freeze(['planks', 'deck']),
  roads: Object.freeze([
    /* the High Street */
    road('cobble', 4.6, [92, 51], [111, 51], [118, 51], [124, 50.4], [131, 49]),
    /* the Bank road */
    road('cobble', 3.2, [104, 17.6], [111, 17.6], [117, 17.6], [124, 18.6], [130, 23.6], [136, 24.6], [143, 24.4], [148.6, 24.8]),
    road('cobble', 3.2, [130, 23.6], [127.2, 28], [126.6, 34], [128.6, 39], [131, 42]),
    road('cobble', 3, [154.6, 41], [156.8, 36], [157, 30], [154.6, 27]),
    road('cobble', 3.4, [142.5, 22], [142.5, 24.4]),
    /* south, past the Barracks' door to the docks */
    road('cobble', 3.4, [146, 60], [146.8, 68], [144.6, 74], [144.5, 85]), road('cobble', 2.6, [146.6, 71.6], [138.6, 71.8]),
    /* the lanes */
    road('dirt', 2.6, [149, 24], [151, 19.6], [158, 19], [170, 20]),
    road('dirt', 2.4, [121, 52], [121.4, 58], [122, 66], [121, 78]),
    road('dirt', 1.5, [125, 21], [124.4, 28], [122.6, 35], [121.6, 42], [121, 49]),
    road('gravel', 3.2, [154, 41.4], [160, 41.6], [166, 40], [172, 42]),
    road('dirt', 2.2, [155, 48], [164, 48.6], [172, 50]),
  ]),
  yards: Object.freeze([
    /* the ring round the square, where the market stands */
    yard('cobble', [126.6, 34.6, 30.4, 27.4], 5),
    /* the Bank's forecourt, the Shop's and Storage's back yards */
    yard('cobble', [138.4, 21.4, 8.4, 3], 1), yard('dirt', [135, 14.6, 15.4, 9], 3), yard('dirt', [128, 27.4, 29, 8], 3),
    yard('dirt', [121, 54, 9, 8], 3),
  ]),
});
