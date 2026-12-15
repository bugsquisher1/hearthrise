// tools/world-art/clip-picks-2026-12-14.mjs — the kept re-rolls of lane/art-gen-2026-12-14 step 3 (see clip-facings-2026-12-09.mjs).
// The facings cut after the first in-game watch (2026-12-11), rolled again and read at x4 on import (art/world-src/gen-2026-12-14/
// import-list.json has the lane's own read). Not kept on the import read: the brute's east rolls (both turn to the viewer; the scripted lay
// shows a second maul at his foot while one is overhead), so his east is his shipped west mirrored (fix3-mirror/, made by script, 0 gens)
// until a roll holds; the dawnward's ne and sw (anim-audit [weapon]: the mace leaves the weapon layer mid-swing), left to the nearest facing.
// [set, sprite id, clip, facing, frames folder relative to art/world-src/gen-2026-12-09/m-hits/, lay (raw frame indices in play order)].
const F = '../../gen-2026-12-14/fix3c/';
export const R14_PICKS = Object.freeze([
  /* swings: six frames, the blow on index 3 (HERO_SWING). The witch's roll ends mid-stride, so her lay runs out to the thrust and back. */
  ['heroes', 'outfit_brute', 'attack', 'se', F + 'brute-attack-south-east/t1', [0, 2, 4, 5, 6, 8]],
  ['heroes', 'outfit_brute', 'attack', 'e', '../../gen-2026-12-14/fix3-mirror/brute-attack-east', [0, 2, 3, 4, 6, 8]],
  /* north, second roll: the maul lifts to the hip and back; the frames where it crosses behind him are left out */
  ['heroes', 'outfit_brute', 'attack', 'n', F + 'brute-attack-north/t2', [0, 1, 2, 2, 1, 0]],
  ['farheroes', 'outfit_witch', 'attack', 'e', F + 'witch-attack-east/t1', [0, 3, 2, 1, 2, 0]],
  /* flinches: the boar's face redraws from frame 3, so its lay turns back at 2 */
  ['forest', 'orchard_boar', 'hit', 'se', F + 'orchard_boar-hit-south-east/t1', [0, 1, 2, 1, 0]],
  ['glade', 'glade_poacher', 'hit', 'nw', F + 'glade_poacher-hit-north-west/t1', [0, 1, 2, 3, 4]],
  ['glade', 'goblin_sluicer', 'hit', 'sw', F + 'goblin_sluicer-hit-south-west/t1', [0, 1, 2, 3, 4]],
]);
/** The ranger's swings from his rest stance (import-ranger-rest-2026-12-14.mjs composes them: raise, the shipped loose, raise). They
    replace the shipped facings, which began and ended at full aim. */
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const REST = '../../gen-2026-12-14/ranger-rest/';
/* his flinch (a scripted 1 px flinch of the rest still, the bow stays low) and his fall (he drops the bow; the frames that flashed are
   left out, the west roll is nine frames) start from the rest stance too */
const REST_FALL = { s: [0, 2, 3, 4, 5, 6], e: [0, 1, 3, 4, 5, 6], n: [0, 1, 3, 4, 5, 6], w: [0, 3, 5, 6, 7, 8] };
export const R14_REPLACE = Object.freeze([
  ...Object.keys(NAME).map((f) => ['farheroes', 'outfit_ranger', 'attack', f, `${REST}attack/${NAME[f]}`, [0, 1, 2, 3, 4, 5]]),
  ...Object.keys(NAME).map((f) => ['farheroes', 'outfit_ranger', 'hit', f, `${REST}final/hit/${NAME[f]}`, [0, 1, 2, 3, 4]]),
  ...Object.entries(REST_FALL).map(([f, lay]) => ['farheroes', 'outfit_ranger', 'death', f, `${REST}final/death/${NAME[f]}`, lay]),
]);
