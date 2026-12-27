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
// put away and its arms reach for it (src/world/render/bare-hands.js).
//   tool, clip   the tool's sprite and its clip
//   moves        MOTIONS: what the hands do; `strokes` of them, then `restMs` with the tool at rest
//   tip          where the tool lands (GRIPS' blow), art px from the hero's feet when it faces right: [across, up]. A hero shuffles up until that point is on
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
  heave: move([[1, 160, 0], [2, 260, -1], [1, 50, 0], [3, 170, 1], [4, 160, 1], [0, 200, 0]], 470),
  tap: move([[1, 90, 0], [2, 130, 0], [3, 120, 1], [4, 110, 0], [0, 130, 0]], 220),
  stir: move([[0, 260, 0], [1, 260, 0], [2, 260, 0], [3, 260, 0]], 0),
  slide: move([[0, 900, 0], [1, 160, 0], [2, 700, 1], [3, 160, 0]], 1060),
  grind: move([[0, 130, 0], [1, 130, 0]], 0),
});

/* a hero steps at most `far` art px from its stand to reach its work, at `perS` art px a second; work it can't reach it only faces */
export const SHUFFLE = Object.freeze({ far: 30, short: 6, perS: 60 });
const trade = (row) => Object.freeze({ clip: 'up', moves: 'heave', strokes: 5, restMs: 450, reach: 10, chips: null, chipsMs: 420, shake: false, only: null, shift: null, far: SHUFFLE.far, left: false, ...row, by: Object.freeze(row.by || {}) });
export const TRADES = Object.freeze({
  mine: trade({ tool: 'work_pick', tip: [25, 13], far: 40, chips: 'work_chips_rock', shake: true }),
  westwood: trade({ tool: 'work_axe', tip: [26, 20], chips: 'work_chips_wood', shake: true, strokes: 6 }),
  farm: trade({ tool: 'work_hoe', tip: [28, 8], chips: 'work_chips_dirt', shift: [-16, -20] }),
  smithy_forges: trade({ tool: 'work_hammer', tip: [22, 16], chips: 'work_chips_spark', moves: 'tap', strokes: 6, reach: 12, only: 'anvil' }),
  smithy_benches: trade({ tool: 'work_hammer', far: 40, tip: [22, 16], chips: 'work_chips_wood', moves: 'tap', strokes: 5, restMs: 600, reach: 16,
    by: { grindstone: { tool: 'work_knife', clip: 'hold', moves: 'grind', strokes: 14, tip: [20, 19], chips: 'work_chips_spark', reach: 14 } } }),
  tavern_kitchen: trade({ tool: 'work_ladle', clip: 'stir', moves: 'stir', strokes: 6, left: true, tip: [20, 26], chips: 'work_chips_steam', chipsMs: 750, reach: 22,
    by: { havora_prep_table: { tool: 'work_knife', clip: 'up', moves: 'tap', strokes: 9, tip: [20, 16], chips: null, reach: 18 },
      havora_bread_oven: { tool: 'work_peel', clip: 'up', moves: 'slide', strokes: 3, tip: [25, 36], chips: null, reach: 18 } } }),
  rune_block: trade({ tool: 'work_mallet', tip: [22, 17], chips: 'work_chips_rune', moves: 'tap', strokes: 4, restMs: 600, reach: 14, far: 64, left: true }),
});
/* GRIPS: how a tool is held, a row for each frame of its clip: [its angle, up from straight ahead, then the hand's place, art px from the feet
   when the hero faces right: across, up]. The tool is drawn at that angle round that hand (tools/world-art/work-tools-2026-12-27.mjs), and the
   hero's arms are drawn to the same hand, so neither is ever without the other. */
const grips = (rows) => Object.freeze(rows.map((r) => Object.freeze(r)));
const swing = (hit, after) => grips([[72, 9, 14], [104, 9, 22], [138, 5, 30], hit, after]);
const tapping = (hit, after) => grips([[62, 10, 15], [98, 10, 20], [128, 7, 26], hit, after]);
const ROD = grips([[38, 9, 15], [38, 9, 15], [32, 10, 15], [122, 6, 23], [46, 13, 19], [74, 7, 20], [84, 8, 20], [66, 9, 17]]);
export const GRIPS = Object.freeze({
  work_pick: Object.freeze({ up: swing([18, 12, 18], [34, 11, 17]) }),
  work_axe: Object.freeze({ up: swing([18, 12, 19], [32, 11, 18]) }),
  work_hoe: Object.freeze({ up: swing([-6, 11, 15], [10, 11, 15]) }),
  work_hammer: Object.freeze({ up: tapping([15, 11, 17], [32, 11, 18]), side: tapping([5, 12, 16], [24, 12, 17]) }),
  work_mallet: Object.freeze({ up: tapping([15, 12, 18], [32, 11, 19]) }),
  work_knife: Object.freeze({ up: grips([[40, 11, 18], [40, 11, 20], [44, 11, 22], [10, 12, 16], [20, 12, 17]]), hold: grips([[20, 11, 16], [20, 12, 15]]) }),
  work_ladle: Object.freeze({ stir: grips([[52, 9, 17], [40, 11, 16], [46, 14, 17], [60, 12, 18]]) }),
  work_peel: Object.freeze({ up: grips([[52, 8, 15], [52, 10, 18], [52, 12, 20], [52, 10, 18]]) }),
  /* wait, wait, bite, back, cast, pull, lift, bare: the same at either bank */
  work_rod: Object.freeze({ river: ROD, shore: ROD }),
});
/* the tools held in both hands, and how far up the shaft the second hand is */
export const BOTH = Object.freeze(['work_pick', 'work_axe', 'work_hoe', 'work_peel', 'work_rod']);
export const SECOND = 6;
/* the looks whose north-west view shows the face: its north-east one is turned over for it, so no worker looks at the camera */
export const TURNED = Object.freeze(['outfit_ranger']);
/* the looks that are wider and taller than the rest: how much further out and higher their arms are */
export const BIG = Object.freeze({ looks: /^outfit_(santa|krampus|snowman)(_|$)/, out: 3, up: 5 });
export const HAND = Object.freeze([5, 14]);

/* FISHING. A hero in the row behind the bank's first holds its rod and waits. The rod's clip at each bank (`river`: water beside it, `shore`: water below it), its bobber, art px from the feet: [across, down], and its catch.
   beats  [the rod's frame, ms]: back, cast, wait (bobber up, down, up, down...), the bite, the pull, the lift */
export const FISHING = Object.freeze({
  at: Object.freeze({ river_bank: 'river', shore: 'shore' }),
  tool: 'work_rod', bob: Object.freeze({ river: Object.freeze([49, 0]), shore: Object.freeze([32, 34]) }),
  backMs: 420, castMs: 220, waitMs: Object.freeze([6000, 13000]), bobMs: 620, biteMs: 520, pullMs: 480, flyMs: 520, holdMs: 1900,
  splash: 'fx_water_drop_splash', fish: 'work_catch_fish', boot: 'work_catch_boot', bootIn: 14,
});
