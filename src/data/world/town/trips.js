// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/trips.js — THE WALKS A HERO AT WORK TAKES TO STORAGE (src/world/town-trips.js, display only).
//
// Map tiles (plan x + WEST). `past`: before the Great Hearth's steps, on the way there. `counters`: the row before Storage's counters.
// `fire`: where it warms up on the way back, off the checkered idle stands (stations.js hearth_square) so it never stands in a hero.
// workMs / workShare: it works at least this long between two walks, and this many times as long as the walk took, so a hero is at its
// work most of the time. spreadMs keeps two neighbours from leaving together.
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { WEST } from './plan.js';

const row = (x0, n, y, step = 1) => Array.from({ length: n }, (_, i) => Object.freeze([x0 + WEST + i * step, y]));

export const TRIPS = Object.freeze({
  town_common: Object.freeze({
    past: Object.freeze([...row(111, 6, 54, 2), ...row(112, 5, 57, 2)]),
    counters: Object.freeze(row(123, 6, 37)),
    fire: Object.freeze([...row(113, 5, 52, 2), ...row(112, 5, 53, 2)]),
    dropMs: 4000, warmMs: 9000, workMs: 60000, workShare: 1.2, spreadMs: 40000,
    /* a station with no row here keeps its heroes at work: the training yard, the Hearth, every counter */
    loads: Object.freeze({ westwood: 'load_logs', mine: 'load_ore', shore: 'load_fish', river_bank: 'load_fish', farm: 'load_crops',
      tavern_kitchen: 'load_sack', smithy_forges: 'load_crate', smithy_benches: 'load_crate', rune_block: 'load_sack' }),
  }),
});
