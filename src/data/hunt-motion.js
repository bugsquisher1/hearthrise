// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-motion.js — HOW A HERO STANDS AND MOVES BETWEEN AND DURING BLOWS
// (lane/combat-actions, 2026-12-07; Tyler: "why isn't the tank raising his shield between swings",
// "the archer has the bow to his side and then shoots down", "skills should read as special").
//
// Display only: every pose is drawn from the server's own events (clip-hook.js); nothing here
// changes when or what a blow does. Frames are indices into each sprite's own `attack` clip, so
// no art is mirrored, scaled or borrowed (ART_DIRECTION: one grid, one style).
//
// STANCE     per hero sprite:
//   guard    { dir: frame }: the attack frame it HOLDS while engaged and not swinging (the
//            knight's shield-forward frame), in place of its idle breath. A facing not listed
//            keeps its idle.
//            A sprite with a drawn `guard` clip (the knight, lane/combat-anim-art) plays it instead.
//   aim      the only facings it shoots in: the ranger's east and west clips raise the bow to the
//            shoulder; no north or south roll does (the 12-07 redraws hold it sideways across the
//            chest or level at the hip, Tyler 12-07 on v0.3.4), so a shot at a foe above or below
//            turns to the side the foe is on.
//   muzzle   { dir: [dx, lift] } where its shot leaves on each aim facing: dx in tiles from its
//            tile's centre, lift a fraction of its art (src/data/hunt-vfx.js), at the drawn bow.
// SKILL_MOTION  per role: the frame ORDER a skill blow plays (clip-hook.js H5), its wind-up and its
//            strike held so a skill reads apart from a basic swing. The clip's blow frame stays on the
//            event's instant.
// ENGAGED_MS  how long after its last blow a hero still counts as engaged (holds its guard).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const STANCE = Object.freeze({
  outfit_knight: Object.freeze({ guard: Object.freeze({ s: 1, e: 2, n: 2, w: 1 }) }),
  outfit_veteran: Object.freeze({ guard: Object.freeze({ s: 1, e: 2, n: 2, w: 1 }) }),
  outfit_shieldmaiden: Object.freeze({ guard: Object.freeze({ s: 1, e: 1, n: 1, w: 1 }) }),
  outfit_javelin: Object.freeze({ guard: Object.freeze({ s: 1, e: 2, n: 2, w: 1 }) }),
  outfit_ridgerunner: Object.freeze({ guard: Object.freeze({ s: 1, e: 1, n: 1, w: 1 }) }),
  /* lane/archer-ns-aim 2026-12-07: east and west only (the north and south rolls never raise the bow); the arrow leaves the bow hand, 11 art px out at the shoulder */
  ...Object.fromEntries(['ranger', 'wayfarer'].map((k) => ['outfit_' + k,
    Object.freeze({ aim: Object.freeze(['e', 'w']), muzzle: Object.freeze({ e: Object.freeze([0.35, 0.65]), w: Object.freeze([-0.35, 0.65]) }) })])),
  /* 2026-12-24: these bows loose cleanly east and west only (north and south hide the bow, draw a second arrow or lose the bow at the shot) */
  ...Object.fromEntries(['bellfounder', 'pyre_sworn', 'frost_reaver'].map((k) => ['outfit_' + k + '_bow',
    Object.freeze({ aim: Object.freeze(['e', 'w']), muzzle: Object.freeze({ e: Object.freeze([0.35, 0.65]), w: Object.freeze([-0.35, 0.65]) }) })])),
});

export const SKILL_MOTION = Object.freeze({
  /* the hold is all in the wind-up: after the blow frame each plays as its basic swing, so a walk after it starts on time */
  tank: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
  skirmisher: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
  melee_dps: Object.freeze([0, 1, 1, 2, 2, 2, 2, 3, 4, 5]),
  ranger: Object.freeze([0, 1, 2, 2, 2, 2, 3, 4, 5]),
  mage: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
  healer: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
  /* a monster's spell or a boss's marked hit: a held wind-up, so it reads apart from its plain swing (2026-12-24) */
  monster: Object.freeze([0, 1, 1, 2, 2, 2, 3, 4, 5]),
});

/* ability -> the clip of its own a look may be drawn with (the scythe's pull and its spin, 2026-12-24). A look without that clip plays the blow as any other. */
export const ABILITY_CLIP = Object.freeze({ reap: 'reap', far_hook: 'reap', full_circle: 'circle', harvest_ring: 'circle' });

export const ENGAGED_MS = 2500;
