// src/data/world/maps/home_manor.js — the home of the property rung 'manor': its own painted ground (lane/art-gen 2026-12-07).
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with `node tests/world-core.mjs --hashes` after changing what
// blocks a step. The ground: art/world/cottage/home_manor_ground (PixelLab map e62d3262 on the cottage's tilesets,
// tools/world-art/home-grounds.mjs HOME_PAINTED): a timber wing (planks) and a stone great hall (flagstones) under one wall, each with its
// own door, and a formal garden of gravel walks to the east. What the rooms add comes from src/data/world/house-layouts.js.
export default Object.freeze({
  id: 'home_manor',
  name: 'Your Manor',
  kind: 'home',
  hunts: Object.freeze([]),
  outdoor: true,
  light: 'indoor',
  ground: 'home_manor_ground',
  legend: Object.freeze({ '.': 'grass', ':': 'cobble' }),
  rows: Object.freeze([
    '........................................',
    '..::::::::::::::::::::::::..............',
    '..::::::::::::::::::::::::..::::::::::..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..::::::::::..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..:...::...:..',
    '..::::::::::::::::::::::::..::::::::::..',
    '..::::::::::::::::::::::::......::......',
    '................................::......',
    '................................::......',
    '........:..........:............::......',
    '........:..........:............::......',
    '........:..........:............::......',
    '........:..........:............::......',
    '::::::::::::::::::::::::::::::::::::::::',
    '::::::::::::::::::::::::::::::::::::::::',
  ]),
  faces: Object.freeze([]),
  objects: Object.freeze([
    { id: 'bed', x: 3, y: 2 }, { id: 'chest_iron', x: 3, y: 4 }, { id: 'wardrobe', x: 12, y: 2 }, { id: 'rug', x: 7, y: 5 },
    { id: 'table', x: 8, y: 7 }, { id: 'chair_side', x: 7, y: 7 }, { id: 'rug', x: 5, y: 10 },
    /* the great hall: a long table under the candles, statues by the walls, the hall's rugs */
    { id: 'rug', x: 17, y: 6 }, { id: 'rug', x: 21, y: 6 }, { id: 'table', x: 19, y: 8 }, { id: 'table', x: 20, y: 8 },
    { id: 'chair_side', x: 18, y: 8 }, { id: 'candelabra', x: 16, y: 3 }, { id: 'candelabra', x: 23, y: 3 }, { id: 'statue', x: 16, y: 10 },
    { id: 'statue', x: 23, y: 10 }, { id: 'bookshelf', x: 17, y: 2 }, { id: 'bookshelf', x: 21, y: 2 }, { id: 'display_case', x: 23, y: 6 },
    /* the formal garden: a fountain where its paths cross, urns, topiaries and benches, lanterns at the gate */
    { id: 'hm_stone_fountain', x: 35, y: 9 }, { id: 'hm_garden_urn', x: 30, y: 3 }, { id: 'hm_garden_urn', x: 35, y: 3 }, { id: 'hm_topiary', x: 29, y: 4 },
    { id: 'hm_topiary', x: 36, y: 11 }, { id: 'hm_stone_bench', x: 30, y: 9 }, { id: 'hm_sundial', x: 35, y: 5 }, { id: 'hm_rose_arch', x: 32, y: 14 },
    { id: 'hm_garden_lantern', x: 31, y: 17 }, { id: 'hm_garden_lantern', x: 34, y: 17 }, { id: 'lamppost', x: 26, y: 15 },
    /* trees round the grounds */
    { id: 'pine', x: 0, y: 1 }, { id: 'pine', x: 0, y: 9 }, { id: 'oak', x: 0, y: 16 }, { id: 'pine', x: 26, y: 1 },
    { id: 'pine', x: 38, y: 1 }, { id: 'oak', x: 38, y: 14 }, { id: 'oak', x: 13, y: 17 }, { id: 'pine', x: 24, y: 17 }, { id: 'pine', x: 38, y: 8 }, { id: 'pine', x: 26, y: 5 }, { id: 'oak', x: 28, y: 16 }, { id: 'pine', x: 4, y: 17 },
  ]),
  /* the timber wing and the stone great hall, side by side under one roofline, each wall its building's edge */
  buildings: Object.freeze([
    { id: 'manor_wing', rect: [2, 1, 12, 13], wall: null, floor: null, doors: [[8, 13]], windows: [], chimney: null, painted: true },
    { id: 'manor_hall', rect: [14, 1, 12, 13], wall: null, floor: null, doors: [[19, 13]], windows: [], chimney: null, painted: true },
  ]),
  path: Object.freeze([]),
  spawns: Object.freeze([]),
  stations: Object.freeze({ idle: [7, 4] }),
  exits: Object.freeze([{ x: 39, y: 20, to: 'town_common' }]),
  start: Object.freeze([6, 7]),
  maskHash: '9ec155ec',
});
