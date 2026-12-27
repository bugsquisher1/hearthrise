// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/at-work.js — WHAT A HERO AT WORK FACES, AND WHAT ONE IN TRAINING STRIKES (src/world/at-work.js, display only).
//
// Tyler 2026-12-26: "people need to not face the camera while they're doing jobs". A hero at work faces the nearest of its station's own
// things (stations.js `props`: a tree, a rock, a forge, a fire), one north of it or level with it first. A station whose work is not one of
// its props says so here:
//   way      every stand faces this way: the river east of its bank, a plot north of its row
//   ways     the stands take these in turn, west to east
//   westOf   the stands west of this map x look west and the rest east: a fisher on the shore looks along the water, never at the camera
//   toward   the things it works on, [x, y]
// TRADES (Tyler 2026-12-27: "mining actions/fishing etc", "just the animations for idle gathering / crafting"): how the heroes of a station
// work with a tool. The tool is a sprite of its own (tools/world-art/work-tools-2026-12-27.mjs), held in the hero's hands while its weapon is
// put away (src/world/render/bare-hands.js).
//   tool, clip   the tool's sprite and its clip
//   moves        MOTIONS: what the hands do; `strokes` of them, then `restMs` with the tool at rest
//   tip          where the tool lands, art px from the hero's feet when it faces right: [across, up]. A hero shuffles up until that point is on
//                its work, `reach` art px over the work's own foot
//   chips        what flies off where it lands, gone after `chipsMs`; shake: the thing it strikes shivers
//   only         works at things of this sprite alone (a smith between two anvils)
//   far, shift   how far it may step from its stand; a fixed step, where the work is the ground before it (a plot)
//   left         a hero straight ahead of its work takes the left side of it (else its stands take turns)
//   by           a row for some of the station's things, by sprite: what is not said is the station's own
// STRIKES: a station whose heroes swing: `everyMs` between two swings, `reachMs` from the blow to the target's shake for each tile between.
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { STATION_BY_ID } from '../stations.js';
import { WEST } from './plan.js';

const DUMMIES = STATION_BY_ID.training_yard.props.map((p) => Object.freeze([p.x, p.y]));

export const FACES = Object.freeze({
  river_bank: Object.freeze({ way: 'e' }),
  farm: Object.freeze({ way: 'n' }),
  shore: Object.freeze({ westOf: 61 + WEST }),   // no line crosses another, and none lands on the pier at x60-61
  square_benches: Object.freeze({ ways: Object.freeze(['e', 'w']) }),   // the overflow of a full town
  training_runes: Object.freeze({ toward: Object.freeze(DUMMIES) }),
});

export const STRIKES = Object.freeze({
  training_yard: Object.freeze({ everyMs: 2400, reachMs: 0 }),
  training_range: Object.freeze({ everyMs: 3000, reachMs: 40 }),
  training_runes: Object.freeze({ everyMs: 3000, reachMs: 50 }),
});
/* the frame of an attack clip the blow lands on when its clip names none (src/hunt-view/clip-hook.js CLIP_RULES.hitFrame) */
export const BLOW_FRAME = 3;

const move = (steps, lands = null) => Object.freeze({ steps: Object.freeze(steps.map((s) => Object.freeze(s))), lands, ms: steps.reduce((n, [, ms]) => n + ms, 0) });
/** What the hands do: [the tool's frame, ms, how far the body leans into it (art px)], and the ms the tool lands at. */
export const MOTIONS = Object.freeze({
  heave: move([[1, 160, 0], [2, 260, -1], [1, 50, 0], [3, 170, 1], [4, 160, 1], [0, 500, 0]], 470),
  tap: move([[1, 90, 0], [2, 130, 0], [3, 120, 1], [4, 110, 0], [0, 250, 0]], 220),
  stir: move([[0, 260, 0], [1, 260, 0], [2, 260, 0], [3, 260, 0]], 0),
  slide: move([[0, 900, 0], [1, 160, 0], [2, 700, 1], [3, 160, 0]], 1060),
  grind: move([[0, 130, 0], [1, 130, 0]], 0),
});

/* a hero steps at most `far` art px from its stand to reach its work, at `perS` art px a second; work it can't reach it only faces */
export const SHUFFLE = Object.freeze({ far: 30, short: 6, perS: 60 });
const trade = (row) => Object.freeze({ clip: 'up', moves: 'heave', strokes: 5, restMs: 1600, reach: 10, chips: null, chipsMs: 420, shake: false, only: null, shift: null, far: SHUFFLE.far, left: false, ...row, by: Object.freeze(row.by || {}) });
export const TRADES = Object.freeze({
  mine: trade({ tool: 'work_pick', tip: [22, 23], chips: 'work_chips_rock', shake: true }),
  westwood: trade({ tool: 'work_axe', tip: [21, 24], chips: 'work_chips_wood', shake: true, strokes: 6 }),
  farm: trade({ tool: 'work_hoe', tip: [23, 22], chips: 'work_chips_dirt', shift: [-12, -6] }),
  smithy_forges: trade({ tool: 'work_hammer', tip: [16, 22], chips: 'work_chips_spark', moves: 'tap', strokes: 6, reach: 12, only: 'anvil' }),
  smithy_benches: trade({ tool: 'work_hammer', tip: [16, 22], chips: 'work_chips_wood', moves: 'tap', strokes: 5, restMs: 2200, reach: 16,
    by: { grindstone: { tool: 'work_knife', clip: 'hold', moves: 'grind', strokes: 14, tip: [14, 20], chips: 'work_chips_spark', reach: 14 } } }),
  tavern_kitchen: trade({ tool: 'work_ladle', clip: 'stir', moves: 'stir', strokes: 6, left: true, tip: [16, 24], chips: 'work_chips_steam', chipsMs: 750, reach: 22,
    by: { havora_prep_table: { tool: 'work_knife', clip: 'up', moves: 'tap', strokes: 9, tip: [14, 17], chips: null, reach: 18 },
      havora_bread_oven: { tool: 'work_peel', moves: 'slide', strokes: 3, tip: [20, 32], chips: null, reach: 18 } } }),
  rune_block: trade({ tool: 'work_mallet', tip: [15, 22], chips: 'work_chips_rune', moves: 'tap', strokes: 4, restMs: 1800, reach: 14, far: 56, left: true }),
});
/* the hand that holds the tool, art px from the feet when it faces right: [across, up] */
export const HAND = Object.freeze([5, 14]);

/* FISHING. A hero in the row behind the bank's first holds its rod and waits. The rod's clip at each bank (`river`: water beside it, `shore`: water below it), its bobber and its catch.
   beats  [the rod's frame, ms]: back, cast, wait (bobber up, down, up, down...), the bite, the pull, the lift */
export const FISHING = Object.freeze({
  at: Object.freeze({ river_bank: 'river', shore: 'shore' }),
  tool: 'work_rod', bob: Object.freeze({ river: Object.freeze([44, 14]), shore: Object.freeze([27, 48]) }),
  backMs: 420, castMs: 220, waitMs: Object.freeze([6000, 13000]), bobMs: 620, biteMs: 520, pullMs: 480, flyMs: 520, holdMs: 1900,
  splash: 'fx_water_drop_splash', fish: 'work_catch_fish', boot: 'work_catch_boot', bootIn: 14,
});
