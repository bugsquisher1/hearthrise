// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/trips.js — WHERE A HERO AT WORK CARRIES ITS GOODS (src/world/town-trips.js, display only).
//
// Tyler 2026-12-26: "make the working folks carry things to appropriate places" and "put all of the 'locations' around the hearth". Every
// place a load goes stands round the Great Hearth (town/sites.js, town/plants.js): the wood pile at its west end, the ore pile on the ring's
// south-west corner, the cook fires on its south-east corner, the food stall on the east edge and Storage on the north.
// Map tiles (plan x + WEST).
//   places    id -> { at: where a hero sets its load down, each [x, y, the way it faces], past?: walked by on the way there }. Never a
//             stand a hero is seated at (the counters' seat nobody), so a load is never set down in a standing hero
//   goods     station -> { load, to }: what its heroes carry and which place it belongs in. A station with no row here keeps its heroes at
//             work: the training yard, the Hearth, every counter
//   fire      where it warms up on the way back, off the checkered idle stands (stations.js hearth_square)
// workMs / workShare: it works at least this long between two walks, and this many times as long as the walk took, so a hero is at its
// work most of the time. spreadMs keeps two neighbours from leaving together.
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { WEST } from './plan.js';

const row = (x0, n, y, step = 1, dir = null) => Array.from({ length: n }, (_, i) => Object.freeze(dir ? [x0 + WEST + i * step, y, dir] : [x0 + WEST + i * step, y]));
const tile = (x, y, dir) => Object.freeze([x + WEST, y, dir]);
const place = (at, past) => Object.freeze(past ? { at: Object.freeze(at), past: Object.freeze(past) } : { at: Object.freeze(at) });
const goods = (load, to) => Object.freeze({ load, to });

export const TRIPS = Object.freeze({
  town_common: Object.freeze({
    places: Object.freeze({
      wood_pile: place([tile(110, 46, 'e'), tile(110, 47, 'e'), tile(110, 48, 'e'), tile(110, 45, 'e')]),
      ore_pile: place([tile(109, 54, 'e'), tile(110, 54, 'n'), tile(112, 54, 'w'), tile(112, 53, 'w')]),
      cook_fires: place([tile(123, 54, 's'), tile(124, 54, 'e'), tile(126, 54, 's'), tile(127, 54, 's'), tile(128, 54, 's')]),
      food_stall: place(row(129, 3, 50, 1, 'n')),
      storage: place(row(123, 6, 37, 1, 'n'), [...row(111, 6, 54, 2), ...row(112, 5, 57, 2)]),
    }),
    goods: Object.freeze({
      westwood: goods('load_logs', 'wood_pile'), mine: goods('load_ore', 'ore_pile'),
      shore: goods('load_fish', 'cook_fires'), river_bank: goods('load_fish', 'cook_fires'), farm: goods('load_crops', 'cook_fires'),
      tavern_kitchen: goods('load_sack', 'food_stall'),
      smithy_forges: goods('load_crate', 'storage'), smithy_benches: goods('load_crate', 'storage'), rune_block: goods('load_sack', 'storage'),
    }),
    fire: Object.freeze([...row(113, 5, 52, 2), ...row(114, 4, 53, 2), ...row(113, 9, 54)]),
    dropMs: 3000, warmMs: 8000, workMs: 60000, workShare: 1.2, spreadMs: 40000,
  }),
});
