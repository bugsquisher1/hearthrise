// src/data/grounds/cobalt_delvings/map.js — THE COBALT DELVINGS' map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'Cobalt Delvings',
  kind: 'hunt',
  hunts: Object.freeze(['cobalt_delvings']),
  outdoor: true,
  light: 'day',
  ground: 'cobalt_delvings_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the staging over the pits: a tram on it, and what stands guard at the end of the line */
    { id: 'cd_ore_tram', x: 22, y: 19 }, { id: 'cd_ore_tram', x: 32, y: 19 }, { id: 'cd_pit_prop', x: 26, y: 24 }, { id: 'cd_ore_sacks', x: 27, y: 24 }, { id: 'cd_lamp_hook', x: 35, y: 24 }, { id: 'cd_spill_decal', x: 27, y: 21 }, { id: 'cd_spill_decal', x: 26, y: 22 }, { id: 'cd_rope_ladder', x: 24, y: 22 },
    /* Nibb's shrine, on the heap the ground's own paint has in the bay */
    { id: 'cd_kobold_shrine', x: 9, y: 4 },
    /* the miners' torches: each is in the rock between two of the holes the ground's own paint has in it (tools/world-art/delving-ground.mjs HOOKS) */
    { id: 'cd_wall_lamp', x: 7, y: 24 }, { id: 'cd_wall_lamp', x: 17, y: 6 }, { id: 'cd_wall_lamp', x: 26, y: 3 }, { id: 'cd_wall_lamp', x: 36, y: 6 }, { id: 'cd_wall_lamp', x: 47, y: 2 }, { id: 'cd_wall_lamp', x: 52, y: 22 }, { id: 'cd_wall_lamp', x: 24, y: 18 }, { id: 'cd_wall_lamp', x: 34, y: 18 }, { id: 'cd_wall_lamp', x: 18, y: 28 }, { id: 'cd_wall_lamp', x: 39, y: 28 },
    /* the Adit, by the way in */
    { id: 'cd_rail_end', x: 4, y: 26 }, { id: 'cd_ore_tub', x: 5, y: 27 }, { id: 'cd_rail_end', x: 5, y: 34 }, { id: 'cd_blue_caps', x: 9, y: 34 }, { id: 'cd_pit_prop', x: 14, y: 33 }, { id: 'cd_lamp_hook', x: 17, y: 36 }, { id: 'cd_cap_cluster', x: 11, y: 35 }, { id: 'cd_cap_cluster', x: 12, y: 36 }, { id: 'bones', x: 7, y: 33 }, { id: 'skull', x: 16, y: 35 }, { id: 'cd_spill_decal', x: 7, y: 27 }, { id: 'cd_spill_decal', x: 4, y: 32 },
    /* the Tram Line */
    { id: 'cd_ore_sacks', x: 23, y: 26 }, { id: 'cd_lamp_hook', x: 32, y: 26 }, { id: 'cd_rail_end', x: 35, y: 28 }, { id: 'coins_scattered', x: 24, y: 28 }, { id: 'bone_pile', x: 33, y: 34 }, { id: 'cd_cap_cluster', x: 21, y: 33 }, { id: 'cd_cap_cluster', x: 22, y: 34 }, { id: 'cd_spill_decal', x: 34, y: 33 },
    /* the Prop Hall */
    { id: 'cd_ore_tub', x: 45, y: 27 }, { id: 'cd_ore_sacks', x: 42, y: 28 }, { id: 'cd_pit_prop', x: 51, y: 29 }, { id: 'cd_rope_ladder', x: 53, y: 25 }, { id: 'cd_spill_decal', x: 49, y: 33 }, { id: 'cd_spill_decal', x: 48, y: 32 }, { id: 'skull', x: 43, y: 35 }, { id: 'bones', x: 55, y: 27 },
    /* the Cap Garden */
    { id: 'cd_blue_caps', x: 25, y: 5 }, { id: 'cd_blue_caps', x: 33, y: 7 }, { id: 'cd_blue_caps', x: 24, y: 9 }, { id: 'cd_lamp_hook', x: 31, y: 9 }, { id: 'cd_blue_caps', x: 26, y: 11 }, { id: 'cd_pick_rack', x: 37, y: 11 }, { id: 'cd_blue_caps', x: 35, y: 12 }, { id: 'cd_blue_caps', x: 33, y: 13 }, { id: 'cd_cap_cluster', x: 27, y: 5 }, { id: 'cd_cap_cluster', x: 34, y: 8 }, { id: 'cd_cap_cluster', x: 31, y: 14 }, { id: 'cd_cap_cluster', x: 30, y: 15 },
    /* the Seam Face */
    { id: 'cd_pit_prop', x: 50, y: 3 }, { id: 'cd_ore_tub', x: 46, y: 4 }, { id: 'cd_ore_sacks', x: 44, y: 5 }, { id: 'cd_pick_rack', x: 42, y: 5 }, { id: 'cd_pick_rack', x: 54, y: 6 }, { id: 'cd_lamp_hook', x: 54, y: 8 }, { id: 'cd_powder_keg', x: 52, y: 10 }, { id: 'cd_spill_decal', x: 48, y: 4 }, { id: 'cd_spill_decal', x: 49, y: 4 }, { id: 'cd_rope_ladder', x: 42, y: 9 },
    /* Gaffer Nibb's court */
    { id: 'cd_ore_sacks', x: 6, y: 5 }, { id: 'cd_lamp_hook', x: 8, y: 5 }, { id: 'cd_lamp_hook', x: 15, y: 5 }, { id: 'cd_powder_keg', x: 19, y: 6 }, { id: 'cd_ore_tub', x: 7, y: 8 }, { id: 'skull', x: 17, y: 10 }, { id: 'bone_pile', x: 14, y: 10 }, { id: 'cd_spill_decal', x: 10, y: 9 },
  ]),
  buildings: Object.freeze([]),
  path: Object.freeze([[4, 29], [12, 29], [12, 31], [4, 31]]),
  spawns: Object.freeze([
    [10, 30], [11, 31], [10, 32], [9, 31], [11, 30], [11, 32], [9, 32], [9, 30],
    [28, 29], [29, 30], [28, 31], [27, 30], [29, 29], [29, 31], [27, 31], [27, 29],
    [49, 28], [50, 29], [49, 30], [48, 29], [50, 28], [50, 30], [48, 30], [48, 28],
    [29, 8], [30, 9], [29, 10], [28, 9], [30, 8], [30, 10], [28, 10], [28, 8],
    [48, 6], [49, 7], [48, 8], [47, 7], [49, 6], [49, 8], [47, 8], [47, 6],
    [15, 7], [16, 8], [15, 9], [14, 8], [16, 7], [16, 9], [14, 9], [14, 7],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 0, y: 30, to: 'town_common' }]),
  start: Object.freeze([1, 30]),
  maskHash: '72b15404',
});
