// src/data/world/maps/home_keep.js — the home of the property rung 'keep': its own painted ground (lane/art-gen 2026-12-07).
// Row shape and lint: src/world/core/map-compile.js. Rebuild the hash with `node tests/world-core.mjs --hashes` after changing what
// blocks a step. The ground: art/world/cottage/home_keep_ground (PixelLab map a5a814fd on the cottage's tilesets,
// tools/world-art/home-grounds.mjs HOME_PAINTED): a curtain wall two stones thick round a courtyard, the Hold's gatehouse through its
// south side, and inside it the hall (a timber wing and a stone great hall). '#' is the curtain (it blocks a step). What the rooms add
// comes from src/data/world/house-layouts.js.
export default Object.freeze({
  id: 'home_keep',
  name: 'Your Keep',
  kind: 'home',
  hunts: Object.freeze([]),
  outdoor: true,
  light: 'indoor',
  ground: 'home_keep_ground',
  legend: Object.freeze({ '.': 'grass', ':': 'cobble', '#': 'rock' }),
  rows: Object.freeze([
    '##############################################',
    '##############################################',
    '##..........................................##',
    '##..........................................##',
    '##..........................................##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..:::::::::::::::::::::::::...............##',
    '##..........................................##',
    '##..........................................##',
    '##..........................................##',
    '##..........................................##',
    '##..........................................##',
    '######################:#######################',
    '######################:#######################',
    '..............................................',
    '..............................................',
    '::::::::::::::::::::::::::::::::::::::::::::::',
    '::::::::::::::::::::::::::::::::::::::::::::::',
  ]),
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the timber wing: the cottage's own furniture, moved in with you */
    { id: 'bed', x: 5, y: 6 }, { id: 'chest_iron', x: 5, y: 8 }, { id: 'wardrobe', x: 14, y: 6 }, { id: 'rug', x: 9, y: 9 },
    { id: 'table', x: 10, y: 11 }, { id: 'chair_side', x: 9, y: 11 }, { id: 'rug', x: 7, y: 14 },
    /* the stone great hall: the long table, candles at its corners, statues, the house's books and its treasure */
    { id: 'candelabra', x: 17, y: 7 }, { id: 'candelabra', x: 27, y: 7 }, { id: 'statue', x: 17, y: 14 }, { id: 'statue', x: 27, y: 14 },
    { id: 'bookshelf', x: 19, y: 6 }, { id: 'bookshelf', x: 25, y: 6 }, { id: 'rug', x: 20, y: 9 }, { id: 'rug', x: 24, y: 9 },
    { id: 'table', x: 21, y: 12 }, { id: 'table', x: 22, y: 12 }, { id: 'chair_side', x: 20, y: 12 }, { id: 'display_case', x: 26, y: 10 },
    { id: 'armour_stand', x: 18, y: 10 },
    /* the gate and the courtyard: the Hold's gatehouse through the curtain, braziers and banners, the well, a guard's post */
    { id: 'kh_gatehouse', x: 22, y: 23 }, { id: 'hm_stone_brazier', x: 30, y: 3 }, { id: 'hm_stone_brazier', x: 42, y: 3 }, { id: 'hm_banner_pole', x: 33, y: 3 },
    { id: 'hm_banner_pole', x: 39, y: 3 }, { id: 'hm_stone_well', x: 41, y: 7 }, { id: 'hm_guard_post', x: 26, y: 20 }, { id: 'hm_horse_post', x: 18, y: 20 },
    { id: 'hm_stone_bench', x: 7, y: 19 }, { id: 'hm_topiary', x: 30, y: 20 }, { id: 'hm_topiary', x: 14, y: 20 },
    /* trees in the courtyard's corners and outside the wall */
    { id: 'pine', x: 3, y: 3 }, { id: 'pine', x: 3, y: 19 }, { id: 'oak', x: 42, y: 19 }, { id: 'pine', x: 36, y: 6 }, { id: 'oak', x: 31, y: 7 }, { id: 'pine', x: 43, y: 14 }, { id: 'pine', x: 30, y: 17 }, { id: 'pine', x: 16, y: 18 }, { id: 'oak', x: 28, y: 18 },
    { id: 'oak', x: 2, y: 24 }, { id: 'pine', x: 12, y: 24 }, { id: 'pine', x: 32, y: 24 }, { id: 'oak', x: 42, y: 24 },
  ]),
  buildings: Object.freeze([
    { id: 'keep_wing', rect: [4, 5, 12, 12], wall: null, floor: null, doors: [[10, 16]], windows: [], chimney: null, painted: true },
    { id: 'keep_hall', rect: [16, 5, 13, 12], wall: null, floor: null, doors: [[22, 16]], windows: [], chimney: null, painted: true },
  ]),
  path: Object.freeze([]),
  spawns: Object.freeze([]),
  stations: Object.freeze({ idle: [9, 8] }),
  exits: Object.freeze([{ x: 45, y: 26, to: 'town_common' }]),
  start: Object.freeze([8, 11]),
  maskHash: '83712ff5',
});
