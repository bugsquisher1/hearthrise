// ════════════════════════════════════════════════════════════════════════
// src/data/world/town/at-work.js — WHAT A HERO AT WORK FACES, AND WHAT ONE IN TRAINING STRIKES (src/world/at-work.js, display only).
//
// Tyler 2026-12-26: "people need to not face the camera while they're doing jobs". A hero at work faces the nearest of its station's own
// things (stations.js `props`: a tree, a rock, a forge, a fire). A station whose work is not one of
// its props says so here:
//   way      every stand faces this way: the river east of its bank, a plot north of its row
//   ways     the stands take these in turn, west to east
//   westOf   the stands west of this map x look west and the rest east: a fisher on the shore looks along the water, never at the camera
//   toward   the things it works on, [x, y]
// TRADES (Tyler 2026-12-27: "mining actions/fishing etc", "just the animations for idle gathering / crafting"): how the heroes of a station
// work with a tool. The tool is a sprite of its own (tools/world-art/work-tools-2026-12-27.mjs), held in the hero's hand while its whole
// body swings: its own attack clip from the side, its weapon rubbed out (town/work-bodies.js, src/world/render/bare-hands.js).
//   tool         the tool's sprite (TOOLS)
//   moves        MOTIONS: what the body does; `strokes` of them, then `restMs` with the tool at rest
//   reach        how high over the work's own foot the tool lands, art px. A hero shuffles up beside its work until it does
//   chips        what flies off where it lands, gone after `chipsMs`; shake: the thing it strikes shivers
//   only         works at things of this sprite alone (a smith between two anvils)
//   wide         a broad thing's worker stands this much further to the side, clear of it, art px
//   far, shifts  how far it may step from its stand; fixed steps its stands take in turn, west to east, where the work is the ground before it (a plot)
//   left         a hero straight below its work takes the left side of it (else its stands take turns)
//   by           a row for some of the station's things, by sprite: what is not said is the station's own
//   sound, each  what a stroke sounds like (src/data/sounds.js `job_…`, heard through src/world/job-cues.js), and every how many strokes: a turning wheel or a
//                ladle is not heard at each turn of the hand
// STRIKES: a station whose heroes swing: `everyMs` between two swings, `reachMs` from the blow to the target's shake for each tile between,
// `sound` what the blow sounds like (src/data/sounds.js `job_...`, heard through src/world/job-cues.js).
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
  training_yard: Object.freeze({ sound: 'dummy', everyMs: 2400, reachMs: 0 }),
  training_range: Object.freeze({ sound: 'butt', everyMs: 3000, reachMs: 40 }),
  training_runes: Object.freeze({ sound: 'spell', everyMs: 3000, reachMs: 50 }),
});
/* the frame of an attack clip the blow lands on when its clip names none (src/hunt-view/clip-hook.js CLIP_RULES.hitFrame) */
export const BLOW_FRAME = 3;

/* THE SWING. A step: [the body (town/work-bodies.js), the tool's angle by name (ANGLES), ms, how far the body leans into it, how far it dips], art px. */
const step = (body, at, ms, lean = 0, down = 0) => Object.freeze({ body, at, ms, lean, down });
/* `lands`: ms into the motion the blow falls, the start of its `blow` step. The one number the picture, the shake and the sound of a job go by. */
const move = (...steps) => {
  let lands = null, ms = 0;
  for (const s of steps) { if (s.at === 'blow' && lands === null) lands = ms; ms += s.ms; }
  return Object.freeze({ steps: Object.freeze(steps), lands, ms });
};
export const MOTIONS = Object.freeze({
  heave: move(step('hit', 'rest', 130), step('up', 'high', 110, -1), step('up', 'back', 190, -2), step('up', 'fall', 50, 1), step('hit', 'blow', 130, 2, 1), step('hit', 'after', 170, 1)),
  tap: move(step('hit', 'rest', 110), step('up', 'high', 150, -1), step('up', 'fall', 40, 1), step('hit', 'blow', 130, 1, 1), step('hit', 'after', 150)),
  chop: move(step('hit', 'rest', 150), step('hit', 'blow', 120, 1, 1), step('hit', 'after', 60)),
  stir: move(step('hit', 'blow', 260), step('hit', 'after', 260, 1), step('hit', 'rest', 260, 1), step('hit', 'after', 260)),
  slide: move(step('hit', 'rest', 700, -1), step('hit', 'rest', 140), step('hit', 'blow', 700, 2), step('hit', 'rest', 140)),
  grind: move(step('hit', 'blow', 130), step('hit', 'blow', 130, 1)),
});

/* a hero steps at most `far` art px from its stand to reach its work, at `perS` art px a second; work it can't reach it only faces */
export const SHUFFLE = Object.freeze({ far: 54, short: 6, perS: 60 });
const trade = (row) => Object.freeze({ moves: 'heave', strokes: 3, restMs: 420, reach: 10, chips: null, chipsMs: 420, shake: false, only: null, sound: null, each: 1, shifts: null, wide: 0, far: SHUFFLE.far, left: false, ...row, by: Object.freeze(row.by || {}) });
export const TRADES = Object.freeze({
  mine: trade({ sound: 'pick', tool: 'work_pick', chips: 'work_chips_rock', shake: true }),
  westwood: trade({ sound: 'axe', tool: 'work_axe', chips: 'work_chips_wood', shake: true }),
  farm: trade({ sound: 'hoe', tool: 'work_hoe', chips: 'work_chips_dirt', shifts: Object.freeze([[-16, -20], [-16, -32]]) }),
  smithy_forges: trade({ sound: 'anvil', tool: 'work_hammer', chips: 'work_chips_spark', moves: 'tap', strokes: 4, reach: 14, only: 'anvil' }),
  smithy_benches: trade({ sound: 'bench', tool: 'work_hammer', chips: 'work_chips_wood', moves: 'tap', strokes: 4, reach: 22, wide: 10,
    by: { grindstone: { sound: 'grind', each: 14, tool: 'work_knife', moves: 'grind', strokes: 14, chips: 'work_chips_spark', reach: 16, wide: 0 } } }),
  tavern_kitchen: trade({ sound: 'stir', each: 2, tool: 'work_ladle', moves: 'stir', strokes: 6, left: true, chips: 'work_chips_steam', chipsMs: 750, reach: 24, wide: 6,
    by: { havora_cook_spit: { reach: 22, wide: 8 }, havora_prep_table: { sound: 'knife', each: 1, tool: 'work_knife', moves: 'chop', strokes: 7, chips: null, reach: 23, wide: 14 },
      havora_bread_oven: { sound: 'oven', each: 1, tool: 'work_peel', moves: 'slide', strokes: 3, chips: null, reach: 18, wide: 6 } } }),
  rune_block: trade({ sound: 'rune', tool: 'work_mallet', chips: 'work_chips_rune', moves: 'tap', strokes: 4, reach: 20, far: 84, left: true }),
});
/* ANGLES: a tool's own way at each named moment, degrees up from straight ahead when the hero faces right; the art script draws a frame for each
   (tools/world-art/work-tools-2026-12-27.mjs), turned round the hand. Over 90 the tool goes behind the body. Only a look that lifts its hands to
   its face swings overhead. The rest, most of them, take the `Low` row: a shorter swing in front of the chest, the handle in sight all the way from
   the fist (a miner's pick stood over its helmet with both hands at its waist). One whose hands stay high at the blow the `High` row, so it still
   comes down onto the work (src/world/at-work.js). `len`: from the hand to the part that strikes. */
const tool = (len, angles) => Object.freeze({ len, angles: Object.freeze(angles), at: Object.freeze(Object.keys(angles)) });
const swung = (len, blow, after) => tool(len, { rest: 38, high: 100, back: 114, highLow: 54, backLow: 66, fall: 58, fallLow: 36, blow, after, blowHigh: blow - 26, afterHigh: after - 20 });
const tapped = (len) => tool(len, { rest: 45, high: 98, highLow: 62, fall: 52, fallLow: 36, blow: -4, after: 20, blowHigh: -30, afterHigh: -4 });
export const TOOLS = Object.freeze({
  work_pick: swung(14, -4, 14),
  work_axe: swung(14, 0, 18),
  work_hoe: swung(13, -30, -10),
  work_hammer: tapped(11),
  work_mallet: tapped(10),
  work_knife: tool(8, { rest: 38, blow: -8, after: 10 }),
  work_ladle: tool(12, { rest: 14, blow: 2, after: 8 }),
  work_peel: tool(20, { rest: 6, blow: 0 }),
});
/* a hand this many art px over the feet or more is a high one: raised (at the face), at the blow */
export const HIGH = Object.freeze({ up: 30, hit: 21 });
/* the hand the works are laid out for, art px from the feet; a look whose hand is further out at the blow stands that much further back */
export const HAND = Object.freeze([6, 15]);

/* FISHING. A hero in the row behind the bank's first holds its rod and waits. The rod's clip at each bank (`river`: water beside it, `shore`: water below it), its bobber, art px from the feet: [across, down], and its catch.
   ROD: its frames in order, each with its body and the rod's angle. The line hangs from the hand, so a bobber is that far from HAND whoever fishes */
const beat = (body, deg, lean = 0) => Object.freeze({ body, deg, lean });
export const ROD = Object.freeze({ wait: beat('hit', 38), dip: beat('hit', 38), bite: beat('hit', 32), back: beat('up', 84, -1), cast: beat('hit', 40, 1), pull: beat('hit', 70, -1), lift: beat('up', 80, -1), hold: beat('hit', 62) });
export const FISHING = Object.freeze({
  at: Object.freeze({ river_bank: 'river', shore: 'shore' }),
  tool: 'work_rod', bob: Object.freeze({ river: Object.freeze([49, 0]), shore: Object.freeze([32, 34]) }),
  backMs: 420, castMs: 220, waitMs: Object.freeze([6000, 13000]), bobMs: 620, biteMs: 520, pullMs: 480, flyMs: 520, holdMs: 1900,
  sounds: Object.freeze({ cast: 'cast', splash: 'splash' }),
  splash: 'fx_water_drop_splash', fish: 'work_catch_fish', boot: 'work_catch_boot', bootIn: 14,
});
