// tools/world-art/clip-picks-2026-12-10.mjs — the kept rolls of lane/art-gen-1210 (see clip-facings-2026-12-09.mjs).
// These REPLACE a shipped facing (the Wagonmaster's swing read weak: no windup, no reach). Rolled from the shipped idle frame 0
// (art/world-src/gen-2026-12-10/wm/spec.json, v3 text), cleaned by gen-2026-12-09/morrow/clean.mjs, read at x2. Both west rolls
// turned toward the viewer (a miss), so the west keeps its shipped swing.
// [set, sprite id, clip, facing, frames folder relative to art/world-src/gen-2026-12-09/m-hits/, lay (raw frame indices in play order)].
const W = '../../gen-2026-12-10/wm/clean/out/wagonmaster/attack/', H = '../../gen-2026-12-10/hero/clean/out/';
export const R10_PICKS = Object.freeze([
  ['oxroadfolk', 'wagonmaster', 'attack', 'e', W + 'east-r2', [0, 2, 3, 4, 6, 8]],
  ['oxroadfolk', 'wagonmaster', 'attack', 'n', W + 'north-r1', [0, 2, 3, 4, 5, 8]],
  ['oxroadfolk', 'wagonmaster', 'attack', 'ne', W + 'north-east-r2', [0, 2, 4, 6, 7, 8]],
  ['oxroadfolk', 'wagonmaster', 'attack', 'nw', W + 'north-west-r2', [0, 2, 4, 5, 6, 8]],
  ['oxroadfolk', 'wagonmaster', 'attack', 's', W + 'south-r2', [0, 2, 4, 5, 6, 8]],
  ['oxroadfolk', 'wagonmaster', 'attack', 'se', W + 'south-east-r2', [0, 3, 5, 6, 7, 8]],
  ['oxroadfolk', 'wagonmaster', 'attack', 'sw', W + 'south-west-r1', [0, 2, 4, 5, 6, 8]],
  /* the hero strikes that fell back to a scripted pose (every 12-06 roll grew a burst over the head): re-rolled by gen-2026-12-10/hero/plan.mjs.
     The Sweep's Coat north grew a burst on all three rolls again (a miss), so it keeps its scripted pose. */
  ['factionwear', 'outfit_emberkeeper', 'attack', 'n', H + 'outfit_emberkeeper/attack/north-r1', [0, 2, 3, 4, 6, 8]],
  ['factionwear', 'outfit_emberkeeper', 'attack', 's', H + 'outfit_emberkeeper/attack/south-r1', [0, 2, 3, 4, 6, 8]],
  ['factionwear', 'outfit_flamebearer', 'attack', 'n', H + 'outfit_flamebearer/attack/north-r1', [0, 2, 4, 5, 6, 8]],
  ['factionwear', 'outfit_flamebearer', 'attack', 's', H + 'outfit_flamebearer/attack/south-r3', [0, 2, 3, 4, 6, 8]],
]);
