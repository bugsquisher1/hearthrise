// ════════════════════════════════════════════════════════════════════════
// src/data/depth-scenes.js — HUNTING DEPTH'S PICTURES (?ui=iron): the sizes they are drawn at, and the light on a creature at Depths 10 and 20.
//
// tools/make-depth-scenes.mjs draws assets/ui/iron/depth/<hunt>-<size>.png for every row here, and its --check holds each row to the drawing.
// src/shell/windows/depth-scene.js lays the ground's own creature and what a kill pays over the picture.
// ════════════════════════════════════════════════════════════════════════

/** Each size: art px wide and high, the way in's share of the width, and the screen px of one art px. From the smallest to the largest. */
export const SCENE_SIZES = Object.freeze({
  s: Object.freeze({ w: 188, h: 56, left: 50, px: 2 }),
  m: Object.freeze({ w: 220, h: 70, left: 58, px: 2 }),
  l: Object.freeze({ w: 268, h: 104, left: 70, px: 2 }),
  b: Object.freeze({ w: 230, h: 112, left: 60, px: 3 }),
});

/** hunt -> the rim light at Depths 10 and 20, as RGB integers (0xRRGGBB): the ground's own fire, slime, moonlight or ore. */
export const DEPTH_LIGHT = Object.freeze({
  mill_cellar: Object.freeze([0x8a5a26, 0xe08a3e]),
  millrace_sewer: Object.freeze([0x5e7a34, 0x9cc04a]),
  meadowbrook_thicket: Object.freeze([0x7a8a3a, 0xe0c05a]),
  wickstead: Object.freeze([0xa0662a, 0xff8a3a]),
  mosslight_glade: Object.freeze([0x4aa08c, 0x6ff0d0]),
  quickthorn_maze: Object.freeze([0x7a9a3a, 0xff8a9a]),
  bellstone_cut: Object.freeze([0x5a7688, 0x8fc0d8]),
  coppercap_warrens: Object.freeze([0x8a5a2c, 0xff8a3a]),
  greenfire_smelter: Object.freeze([0x6fa83a, 0xb4ff6a]),
  gallowgate: Object.freeze([0x7a7a9a, 0xb8b0f0]),
  hasks_ford: Object.freeze([0x4f7f94, 0x86d0e8]),
  the_icehouse: Object.freeze([0x7fc0d8, 0xd6f6ff]),
  the_slake: Object.freeze([0x4f8f74, 0x6fe0b0]),
  muster_barrows: Object.freeze([0x7a6a9a, 0xb79cf0]),
  pyre_field: Object.freeze([0xb0481c, 0xff6a2a]),
  krells_hold: Object.freeze([0x9a4a2c, 0xff5a3a]),
  ash_gardens: Object.freeze([0xa8505a, 0xff6a7a]),
  the_tanyards: Object.freeze([0xa0702c, 0xe8a04a]),
  lime_kilns: Object.freeze([0xc07030, 0xffb04a]),
  sallow_moss: Object.freeze([0x7a9a4a, 0xc8f07a]),
  charwood: Object.freeze([0xb8542a, 0xff7a34]),
  cobalt_delvings: Object.freeze([0x3a74c0, 0x6ac0ff]),
  hobbs_fell: Object.freeze([0xb0702a, 0xffa03a]),
});
