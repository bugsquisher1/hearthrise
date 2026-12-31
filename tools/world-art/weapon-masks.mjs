// ════════════════════════════════════════════════════════════════════════
// tools/world-art/weapon-masks.mjs — THE HERO OUTFITS' WEAPON KEY (lane/glow-weapon-masks, 2026-11-30; read by tools/world-art/outfit-masks.mjs).
//
// WHAT. `<sprite>_weapon` beside `<sprite>_mask` in the outfit's mask set: every frame of the sheet, pixel for pixel, with the pixels of the weapon
// the hero holds painted WEAPON_KEY (src/data/outfits.js) and every other pixel transparent. The weapon glow (src/world/weapon-glow.js) reads
// it and nothing else: it no longer guesses a weapon from colour and thinness. A weapon drawn behind the body has no pixels in that frame; an
// outfit that carries no weapon (NO_WEAPON) ships none and draws no glow.
//
// HOW (the key is authored, not measured: the sheets' colours do not tell a weapon from the body, a crossbow's wood is the quiver strap's). Per
// outfit, per facing, and where a clip or a frame differs per clip or per frame, SHAPES drawn over the frame at x5 and read off its own pixel
// grid (the review sheet below prints the grid): SEG(x0, y0, x1, y1, r) a stroke along the weapon, r px either side; BOX(x0, y0, x1, y1); CUT(...)
// a box taken out of the others; PX(x, y) one pixel. The weapon is the opaque pixels under the shapes whose material is one the outfit calls
// a weapon (`use`, or every material but `skip`), with the black outline 4-touching them. A shape may reach into the body: the glow only
// rings EMPTY pixels, so a key pixel inside the figure draws nothing. null = the weapon is not seen in that facing.
//   key lookup:  "<anim>.<dir>.<frame>"  then  "<anim>.<dir>"  then  "<dir>"        (a key reaches only the frames it names)
//   node tools/world-art/weapon-masks.mjs --review <out.png> <outfit> <anim> <frames> <dirs> [k]   the sheet with the key over the art
// ════════════════════════════════════════════════════════════════════════
import { materialOf } from './material.mjs';
import { WARDROBE_WEAPONS } from './wardrobe-weapons.mjs';
import { WOMEN_WEAPONS } from './women-weapons.mjs';

const OUTLINE = (v) => ['outline', { v: [0, v] }];
export const SEG = (x0, y0, x1, y1, r = 1) => ['seg', x0, y0, x1, y1, r];
export const BOX = (x0, y0, x1, y1) => ['box', x0, y0, x1, y1];
export const CUT = (x0, y0, x1, y1) => ['cut', x0, y0, x1, y1];
export const PX = (x, y) => ['px', x, y];

/* OWED: the five all-weapon looks (skin-looks.mjs, 2026-12-15) hold a weapon in each of their four versions, twenty keys to draw by eye. Until they are, none ships and the glow is not drawn on them. */
const ALL_WEAPON = 'its four weapon versions are imported without weapon keys (2026-12-15): the keys are owed, so no glow rings its weapon yet';
const GIFT = 'a Christmas gift look, drawn with every weapon and no weapon key (2026-12-25): no glow rings its weapon';
const NEW_WEAPON = 'imported without a weapon key (2026-12-24): the key is owed, so no glow rings its weapon yet';
export const NO_WEAPON = Object.freeze({
  bladecaller: 'empty hands: its blades circle it, drawn by the hunt (src/hunt-view/blade-dance.js)',
  sweeps_coat: 'the keeper carries nothing in hand: a coat, a hood and a key on a chain',
  flamebearer: 'the Flamebearer is drawn unarmed: plate and a tabard',
  emberkeeper: 'the Emberkeeper is drawn unarmed: plate and a hood',
  roost_drakehide: 'the Drakehide sheathes his blade: it is drawn only in the swing, so at rest he holds nothing to ring',
  barrow_king: ALL_WEAPON,
  bellfounder: ALL_WEAPON,
  pyre_sworn: ALL_WEAPON,
  mosslight_stalker: ALL_WEAPON,
  frost_reaver: ALL_WEAPON,
  reaper: NEW_WEAPON,
  javelin: NEW_WEAPON,
  grimoire: NEW_WEAPON,
  santa: GIFT, krampus: GIFT, snowman: GIFT,
});

/* the shipped heroes' keys, then the sixteen wardrobe looks' (wardrobe-weapons.mjs) and the four women's (women-weapons.mjs) */
export const WEAPON_MASKS = Object.freeze({
  ...WARDROBE_WEAPONS,
  ...WOMEN_WEAPONS,
  knight: {
    materials: [OUTLINE(0.14), ['gold', { h: [22, 50], s: [0.4, 1] }], ['steel', { s: [0, 0.3] }]],
    use: ['steel', 'gold'],
    rects: {
      s: [BOX(19, 44, 26, 59)],
      e: [BOX(33, 46, 48, 57), CUT(29, 53, 38, 60)],
      n: [BOX(43, 34, 49, 40)],
      w: [BOX(13, 36, 28, 50)],
      se: null,
      sw: [BOX(14, 40, 32, 54), CUT(26, 49, 34, 60)],
      ne: [BOX(38, 40, 54, 48)],
      nw: null,
      'attack.nw.1': [BOX(42, 4, 52, 25)], 'attack.nw.2': [BOX(40, 14, 58, 27)], ...Object.fromEntries([3, 4, 5].map((k) => ['attack.nw.' + k, [BOX(10, 24, 27, 42), CUT(23, 34, 34, 52)]])),
    },
  },
  /* the Veteran's Plate (2026-12-31): a line down the blade for each side, one a frame in the cut; none on the ground, and none behind the raised shield */
  veteran: {
    materials: [OUTLINE(0.14), ['gold', { h: [15, 50], s: [0.4, 1] }], ['steel', { s: [0, 0.25] }]],
    use: ['steel', 'gold'],
    rects: {
      s: [SEG(20, 43, 12, 58, 2.6)],
      e: [SEG(33, 46, 43, 58, 2.6)],
      n: [SEG(42, 43, 50, 57, 3)],
      w: [SEG(23, 46.5, 9, 51, 3.2)],
      se: [SEG(25, 45, 26.5, 57, 2.4)],
      sw: [SEG(20, 43, 12.5, 57.5, 2.6)],
      ne: [SEG(42, 43, 51, 57, 3)],
      nw: [SEG(42, 43, 49, 54, 3.8)],
      'walk.ne.3': [SEG(39, 45, 48, 57.5, 2.8)], 'walk.ne.4': [SEG(39, 45, 48, 57.5, 2.8)],
      'guard.s': null, 'guard.e': [SEG(38, 48, 49, 57, 2.6)], 'guard.w': [SEG(25, 50, 12, 56.5, 2.6)],
      ...Object.fromEntries(['death', 'corpse'].flatMap((a) => ['s', 'e', 'n', 'w'].map((d) => [a + '.' + d, null]))),
      'attack.s.1': [SEG(24, 18, 44, 10, 2.4)], 'attack.s.2': [SEG(37, 18, 46, 18, 2)], 'attack.s.3': [SEG(20, 38, 2, 45, 2.6)],
      'attack.e.0': [SEG(37, 40, 56, 42, 2.4)], 'attack.e.1': [SEG(38, 23, 45, 8, 2.6)], 'attack.e.2': [SEG(37, 23, 44, 8, 2.6)],
      'attack.e.3': [SEG(43, 45, 59, 56, 2.6)], 'attack.e.4': [SEG(39, 46, 56, 58, 2.6)], 'attack.e.5': [SEG(34, 46, 49, 58, 2.6)],
      'attack.n.1': [SEG(39, 24, 43, 9, 2)], 'attack.n.2': [SEG(31, 9, 36, 17, 2)], 'attack.n.3': [SEG(39, 23, 43, 8, 2)], 'attack.n.4': [SEG(39, 23, 43, 8, 2)],
      'attack.w.1': [SEG(40, 18, 57, 9, 2.6)], 'attack.w.2': [SEG(40, 17, 56, 8, 2.6)], 'attack.w.3': [SEG(23, 37, 4, 36, 2.6)],
      'attack.w.4': [SEG(23, 46, 8, 52, 2.6)], 'attack.w.5': [SEG(24, 46, 9, 54, 2.6)],
      'attack.se.0': [SEG(29, 44, 40, 55, 2)], 'attack.se.1': [SEG(28, 23, 9, 19, 2.4)], 'attack.se.2': [SEG(37, 26, 42, 12, 2)],
      'attack.se.3': [SEG(39, 35, 54, 35, 2.4)], 'attack.se.4': [SEG(30, 46, 39, 57, 2.4)], 'attack.se.5': [SEG(24, 45, 26.5, 58, 2.4)],
      'attack.sw.1': [SEG(29, 17, 45, 9, 2.4)], 'attack.sw.2': [SEG(38, 16, 47, 12, 2.4)], 'attack.sw.3': [SEG(18, 38, 0, 45, 2.6)],
      'attack.ne.1': [SEG(43.5, 25, 43, 8, 2.2)], 'attack.ne.2': [SEG(42.5, 26, 41.5, 9, 2.2)], 'attack.ne.3': [SEG(43, 41, 61, 46, 2.6)],
      'attack.nw.0': [SEG(41, 36, 49, 42, 2)], 'attack.nw.1': [SEG(39, 17, 46, 8, 3.2)], 'attack.nw.2': [SEG(39, 17, 46, 7, 3.2)], 'attack.nw.3': [SEG(18, 41, 4, 41, 2)],
    },
  },
  /* the Shieldmaiden's Plate (2026-12-31), the same way; her guard to the west hides the blade behind her */
  shieldmaiden: {
    materials: [OUTLINE(0.14), ['gold', { h: [15, 50], s: [0.4, 1] }], ['steel', { s: [0, 0.25] }]],
    use: ['steel', 'gold'],
    rects: {
      s: [SEG(21, 45, 13, 57, 2.6)], e: [SEG(31, 46, 39, 57.5, 2.4)], n: [SEG(42, 44, 53, 57, 2.8)], w: [SEG(25, 46, 17, 53, 2.6)],
      se: [SEG(25.5, 46, 25.5, 57, 2.2)], sw: [SEG(21, 45, 11, 56.5, 2.6)], ne: [SEG(40, 43, 50.5, 57, 2.6)], nw: [SEG(41, 43, 47, 51.5, 2.8)],
      'walk.s': [SEG(21, 44, 10, 56, 3.4)], ...Object.fromEntries([0, 1, 5].map((k) => ['walk.e.' + k, [SEG(30, 44, 45, 55, 3)]])),
      'walk.n': [SEG(42, 41, 51, 57, 3.2)], 'walk.n.2': [SEG(44, 38, 46, 57, 2.8)], 'walk.n.3': [SEG(43, 39, 48, 57, 2.8)],
      'walk.w': [SEG(23, 46, 15, 51, 3.2)], 'walk.se': [SEG(24.5, 46, 24.5, 57, 2.4)], 'walk.sw': [SEG(21, 45, 11, 56, 3)], 'walk.ne': [SEG(41, 42, 51, 56, 3.2)], 'walk.nw': [SEG(41, 41, 49, 50, 3)],
      'walk.ne.4': [SEG(38, 44, 47, 56.5, 2.8)], 'walk.nw.4': [SEG(41, 41, 47.5, 52.5, 3)], 'walk.nw.5': [SEG(41, 41, 47.5, 52.5, 3)],
      'guard.s': [SEG(22, 47, 15, 55.5, 2.8)], 'guard.e': [SEG(31, 46, 43, 57.5, 2.6)], 'guard.n': [SEG(42, 43, 52, 57, 3.2)], 'guard.w': null,
      ...Object.fromEntries(['death', 'corpse'].flatMap((a) => ['s', 'e', 'n', 'w'].map((d) => [a + '.' + d, null]))),
      'attack.s.0': [SEG(20, 26, 35, 9.5, 2.6)], ...Object.fromEntries([1, 2].map((k) => ['attack.s.' + k, [SEG(36, 19.5, 49, 19.5, 2), SEG(18, 19.5, 27, 19.5, 1.6)]])),
      'attack.s.3': [SEG(19, 36, 5, 54, 2.6)], 'attack.s.4': [SEG(22, 44, 12, 58, 2.6)],
      'attack.e.0': [SEG(30, 45, 42, 56, 2.6)], 'attack.e.1': [SEG(35, 20, 28, 3.5, 2.6)], 'attack.e.2': [SEG(36, 23, 25, 8.5, 2.4)], 'attack.e.3': [SEG(31, 43, 49, 40, 2.6)], 'attack.e.4': [SEG(30, 45, 44, 49.5, 2.6)],
      'attack.n.0': [SEG(39, 27, 46, 15, 2.6)], ...Object.fromEntries([1, 2].map((k) => ['attack.n.' + k, [SEG(39.5, 17.5, 39.5, 2.5, 3.2)]])),
      'attack.n.3': [SEG(41, 41, 51.5, 54, 2.8)], 'attack.n.4': [SEG(40, 40, 49, 47.5, 2.6)],
      'attack.w.0': [SEG(32, 17, 40, 2.5, 2.6)], 'attack.w.1': [SEG(40, 20.5, 61, 20.5, 2.6)], 'attack.w.2': [SEG(41, 19.5, 60, 22.5, 2.6)], 'attack.w.3': [SEG(25, 38, 11, 38.5, 2.6)], 'attack.w.4': [SEG(25, 42, 11, 52, 2.8)],
      'attack.se.0': [SEG(20.5, 25, 25.5, 14, 3)], ...Object.fromEntries([1, 2].map((k) => ['attack.se.' + k, [SEG(29, 18, 32.5, 1, 3.2)]])),
      'attack.se.3': [SEG(30, 47, 46.5, 54, 2.8)], 'attack.se.4': [SEG(29, 46, 40, 56, 2.6)], 'attack.se.5': [SEG(23.5, 47, 24, 57.5, 2.4)],
      'attack.sw.0': [SEG(20, 26, 35, 9.5, 2.6)], ...Object.fromEntries([1, 2].map((k) => ['attack.sw.' + k, [SEG(38, 19.5, 52, 19.5, 2), SEG(20, 19, 28, 19, 1.6)]])),
      'attack.sw.3': [SEG(21, 38.5, 4.5, 31.5, 2.6)], 'attack.sw.4': [SEG(21, 45, 7, 54, 2.6)],
      'attack.ne.0': [SEG(42, 31, 46, 15.5, 2.6)], 'attack.ne.1': [SEG(34, 18, 27, 3, 2.6)], 'attack.ne.2': [SEG(37, 19, 32.5, 9.5, 2.6)], 'attack.ne.3': [SEG(40, 43, 51.5, 53.5, 2.6)], 'attack.ne.4': [SEG(42, 43.5, 50.5, 47.5, 2.6)],
      'attack.nw.0': [SEG(32.5, 18, 29, 4, 2.4)], ...Object.fromEntries([1, 2].map((k) => ['attack.nw.' + k, [SEG(39, 17, 42.5, 2.5, 2.8)]])),
      'attack.nw.3': [SEG(18, 43.5, 0, 44, 2.4)], 'attack.nw.4': [SEG(41, 42, 48, 52, 2.8)], 'attack.nw.5': [SEG(41, 42, 47.5, 54.5, 2.8)],
    },
  },
  druid: {
    materials: [OUTLINE(0.1), ['wood', { h: [12, 42], s: [0.35, 1], v: [0.15, 0.75] }], ['leaf', { h: [75, 160], s: [0.45, 1], v: [0.6, 1] }]],
    use: ['wood', 'leaf'],
    rects: {
      s: [SEG(44, 25, 40, 57, 1.8)],
      e: [BOX(33, 21, 42, 27)],
      n: [SEG(24.5, 25, 29.5, 56, 1.8)],
      w: [SEG(31, 24, 31, 56, 1.8)],
      se: [SEG(43, 24, 40, 55, 1.8)],
      sw: [SEG(43, 24, 38, 56, 1.8)],
      ne: [SEG(28, 24, 27, 34, 1.8)],
      nw: [SEG(24, 25, 27, 58, 1.8)],
    },
  },
  ranger: {
    materials: [OUTLINE(0.12), ['blue', { h: [205, 230], s: [0.4, 1] }], ['gold', { h: [36, 50], s: [0.45, 1], v: [0.6, 1] }],
      ['skin', { h: [20, 40], s: [0.2, 0.4], v: [0.75, 1] }]],
    skip: ['blue', 'gold', 'skin'],
    rects: {
      s: [SEG(23, 38.5, 48, 38, 1.6), SEG(41, 40, 45, 43, 1.3), SEG(45, 43, 38, 47, 1.3)],
      e: [SEG(24, 34.5, 50, 33.5, 1.5), SEG(38, 33, 44, 38, 1.3), SEG(44, 38, 40, 44, 1.3)],
      n: [SEG(19, 34.5, 46, 36, 1.6), SEG(23, 36, 24, 43, 1.3), SEG(24, 43, 30, 47, 1.3)],
      w: [SEG(21, 35, 40, 36.5, 1.5), SEG(28, 41, 33, 47, 1.3)],
      se: [SEG(24, 34.5, 50, 34.5, 1.6), SEG(45, 34, 48, 39, 1.3), SEG(48, 39, 40, 45, 1.3)],
      sw: [SEG(24, 39, 45, 40, 1.6), SEG(44, 41, 41, 47, 1.3)],
      ne: [SEG(29, 43, 38, 38, 1.6), SEG(38, 38, 46, 31, 1.4)],
      nw: [SEG(19, 38, 41, 36, 1.6), SEG(21, 40, 27, 45.5, 1.3), SEG(27, 45.5, 34, 47.5, 1.3)],
    },
  },
  sorcerer: {
    materials: [OUTLINE(0.07), ['glow', { h: [170, 195], s: [0.35, 1], v: [0.7, 1] }], ['glow', { h: [170, 195], s: [0.15, 1], v: [0.88, 1] }],
      ['brown', { h: [15, 40], s: [0.4, 1] }]],
    use: ['glow', 'brown'],
    rects: {
      s: [SEG(45.6, 29, 41.8, 56, 1.4), BOX(43, 26, 48, 35)],
      e: [BOX(36, 21, 43, 29)],
      n: [SEG(26, 29, 27, 56, 1.4), BOX(23, 23, 29, 31)],
      w: [SEG(35.5, 34, 35, 56, 1.4), BOX(32, 27, 39, 37)],
      se: [SEG(44, 29, 41.5, 54, 1.4), BOX(41, 23, 47, 32)],
      sw: [SEG(40.5, 35, 38.5, 56, 1.4), BOX(38, 28, 44, 38)],
      ne: [BOX(26, 24, 32, 32)],
      nw: [SEG(26.5, 31, 28.5, 56, 1.4), BOX(23, 24, 30, 34)],
      /* the strike swings the staff out (east), drops it to the hand (west, north-west) */
      'hit.e': [BOX(36, 21, 43, 29), BOX(40, 30, 49, 45)],
      'hit.w': [SEG(35.5, 34, 35, 56, 1.4), BOX(32, 27, 39, 37), SEG(28.5, 33, 28.5, 56, 1.8), BOX(26, 28, 33, 36)],
      'hit.nw': [SEG(26.5, 31, 28.5, 56, 1.4), BOX(22, 24, 30, 36), SEG(25, 34, 30, 44, 1.6)],
    },
  },
  witch: {
    materials: [OUTLINE(0.06), ['wood', { h: [12, 42], s: [0.4, 1], v: [0.1, 0.6] }]],
    use: ['wood'],
    rects: {
      s: [SEG(22.7, 36, 25.2, 56, 1.5)],
      e: [SEG(37.5, 33, 37.5, 56, 1.5)],
      n: [SEG(43.5, 34, 40, 56, 1.5)],
      w: [SEG(27.7, 34, 29.5, 55, 1.5)],
      se: [SEG(27.7, 36, 28.5, 56, 1.5)],
      sw: [SEG(23.5, 34, 26, 56, 1.5)],
      ne: [SEG(42.7, 34, 40, 55, 1.5)],
      nw: [SEG(39, 35, 39.5, 43, 1.5)],
      /* the strike brings the staff across the front (south), out to the right (north); west shows none */
      'hit.s': [SEG(22.7, 36, 25.2, 56, 1.5), SEG(21, 37, 28, 49, 1.8)],
      'hit.n': [SEG(43.5, 34, 40, 56, 1.5), SEG(39, 50, 45, 41, 1.8)],
      'hit.w': null,
    },
  },
  dawnward: {
    materials: [OUTLINE(0.1), ['blue', { h: [200, 230], s: [0.35, 1] }], ['gold', { h: [30, 45], s: [0.6, 1] }], ['steel', { s: [0, 0.3] }]],
    use: ['steel', 'gold'],
    rects: {
      s: [BOX(16, 47, 25, 54)],
      e: [BOX(37, 42, 50, 54)],
      n: [BOX(39, 45, 47, 53)],
      w: [BOX(17, 42, 28, 53)],
      se: [BOX(40, 46, 50, 54)],
      /* the redrawn swings (clip-picks-2026-12-24.mjs): the mace held out (1), over the head (2), brought down and held (3 to 5) */
      'attack.e.1': [BOX(24, 4, 32, 17)], 'attack.e.2': [BOX(30, 4, 37, 20)], 'attack.e.3': [BOX(44, 43, 52, 55)], 'attack.e.4': [BOX(43, 38, 56, 48)], 'attack.e.5': [BOX(43, 38, 54, 46)],
      'attack.ne.1': [BOX(40, 27, 53, 34)], 'attack.ne.2': [BOX(28, 4, 38, 20)], 'attack.ne.3': [BOX(42, 41, 54, 48)], 'attack.ne.4': [BOX(41, 41, 53, 48)], 'attack.ne.5': [BOX(41, 41, 53, 48)],
      'attack.se.0': [BOX(40, 44, 48, 52)], 'attack.se.1': [BOX(40, 27, 54, 34)], 'attack.se.2': [BOX(28, 4, 38, 22)], 'attack.se.3': [BOX(43, 40, 54, 49)], 'attack.se.4': [BOX(41, 38, 54, 49)], 'attack.se.5': [BOX(43, 38, 54, 49)],
      'attack.sw.1': [BOX(14, 26, 22, 36)], 'attack.sw.2': [BOX(28, 4, 46, 20)], 'attack.sw.3': [BOX(11, 34, 21, 43)], 'attack.sw.4': [BOX(11, 34, 21, 43)], 'attack.sw.5': [BOX(11, 34, 21, 43)],
      'attack.nw.1': [BOX(23, 4, 33, 19)], 'attack.nw.2': [BOX(27, 4, 37, 19)], 'attack.nw.3': [BOX(8, 22, 20, 33)], 'attack.nw.4': [BOX(12, 31, 23, 43)], 'attack.nw.5': [BOX(16, 36, 25, 48)],
      sw: [BOX(18, 44, 27, 54)],
      ne: [BOX(40, 44, 49, 54)],
      nw: null,
    },
  },
  berserker: {
    materials: [OUTLINE(0.09), ['steel', { s: [0, 0.2], v: [0.3, 1] }]],
    use: ['steel'],
    /* two hand axes carried low: the fur and the helm are steel too, and all of them sit above row 44 */
    rects: {
      s: [BOX(16, 44, 27, 60), BOX(38, 44, 48, 60)],
      e: [BOX(26, 44, 47, 60)],
      n: [BOX(17, 44, 28, 60), BOX(39, 44, 49, 60)],
      w: [BOX(20, 44, 34, 60)],
      se: [BOX(24, 44, 50, 60)],
      sw: [BOX(16, 44, 42, 60)],
      ne: [BOX(20, 44, 50, 60)],
      nw: [BOX(17, 44, 47, 60)],
    },
  },
  brute: {
    materials: [OUTLINE(0.09), ['steel', { s: [0, 0.22], v: [0.2, 1] }], ['brown', { h: [10, 35], s: [0.3, 1], v: [0.15, 0.8] }]],
    use: ['steel', 'brown'],
    /* the maul: its head is the trousers' grey, so each box sits on the head and the haft down to the hand, off the legs where it can */
    rects: {
      s: [BOX(39, 41, 49, 58)],
      e: [BOX(34, 47, 42, 58)],
      n: [BOX(16, 41, 27, 58)],
      w: [BOX(26, 48, 37, 58)],
      se: [BOX(37, 42, 48, 58)],
      sw: [BOX(37, 42, 48, 58)],
      ne: [BOX(19, 42, 30, 58)],
      nw: [BOX(19, 42, 30, 58)],
    },
  },
});

const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const inBox = (r, x, y) => x >= r[1] && x <= r[3] && y >= r[2] && y <= r[4];
const segDist = (s, x, y) => {
  const dx = s[3] - s[1], dy = s[4] - s[2], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((x - s[1]) * dx + (y - s[2]) * dy) / l2)) : 0;
  return Math.hypot(x - (s[1] + t * dx), y - (s[2] + t * dy));
};
/** Is pixel (x, y) under the shapes, and not cut out? */
const covered = (shapes, x, y) => shapes.some((s) => (s[0] === 'box' && inBox(s, x, y)) || (s[0] === 'seg' && segDist(s, x, y) <= s[5]))
  && !shapes.some((s) => s[0] === 'cut' && inBox(s, x, y));

/** The shapes for one frame, or null (not seen): the most specific key of the outfit's `rects` that names it. */
export function shapesOf(spec, at) {
  for (const k of [at.anim + '.' + at.dir + '.' + at.i, at.anim + '.' + at.dir, at.dir]) if (Object.hasOwn(spec.rects, k)) return spec.rects[k];
  return null;
}

/** One frame's weapon: a Uint8Array of w*h, 1 = weapon. PURE over one 64 px frame of the outfit's source sheet. */
export function weaponFrame(img, outfit, at, specs = WEAPON_MASKS) {
  const spec = specs[outfit], W = img.width, H = img.height, out = new Uint8Array(W * H);
  const shapes = spec && shapesOf(spec, at);
  if (!shapes) return out;
  const mat = new Array(W * H).fill(null);
  for (let p = 0; p < W * H; p++) if (img.data[p * 4 + 3] >= 128) mat[p] = materialOf(spec.materials, img.data[p * 4], img.data[p * 4 + 1], img.data[p * 4 + 2]);
  const weaponMaterial = (m) => (spec.use ? spec.use.includes(m) : !spec.skip.includes(m));
  for (let p = 0; p < W * H; p++) if (mat[p] && mat[p] !== 'outline' && weaponMaterial(mat[p]) && covered(shapes, p % W, (p / W) | 0)) out[p] = 1;
  for (const s of shapes) if (s[0] === 'px' && mat[s[2] * W + s[1]]) out[s[2] * W + s[1]] = 1;
  const edge = [];
  for (let p = 0; p < W * H; p++) {
    if (out[p] || mat[p] !== 'outline') continue;
    const x = p % W, y = (p / W) | 0;
    if (N4.some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && out[Y * W + X] === 1; })) edge.push(p);
  }
  for (const p of edge) out[p] = 1;
  /* a CUT box is the body's, outline included */
  for (let p = 0; p < W * H; p++) if (out[p] && shapes.some((c) => c[0] === 'cut' && inBox(c, p % W, (p / W) | 0))) out[p] = 0;
  return out;
}
