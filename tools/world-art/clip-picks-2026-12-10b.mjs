// tools/world-art/clip-picks-2026-12-10b.mjs — the kept rolls of lane/art-gen-1210b (see clip-facings-2026-12-09.mjs).
// The swing and flinch facings the shipped sheets still lacked, rolled from the shipped idle frame 0 by
// art/world-src/gen-2026-12-10b/clips/plan.mjs, cleaned by gen-2026-12-09/morrow/clean.mjs, read at x2 (sheet1.png, sheet2.png).
// Misses kept out: the bone wall's north flinch (both rolls grew a head), the druid's south swing (both rolls grew green bursts).
// [set, sprite id, clip, facing, frames folder relative to art/world-src/gen-2026-12-09/m-hits/, lay (raw frame indices in play order)].
const C = '../../gen-2026-12-10b/clips/clean/out/';
/** New facings: a facing the sheet already draws keeps its shipped clip. */
export const R10B_PICKS = Object.freeze([
  ['hunt', 'kobold_tosher', 'hit', 'ne', C + 'kobold_tosher/hit/north-east-r1', [0, 1, 2, 3, 4]],
  ['vaultdead', 'keeper_dunn', 'hit', 'ne', C + 'keeper_dunn/hit/north-east-r1', [0, 1, 2, 3, 4]],
  ['vaultliving', 'vault_leech', 'hit', 'ne', C + 'vault_leech/hit/north-east-r1', [0, 1, 2, 3, 4]],
  ['pyrefolk', 'lurcher', 'attack', 'se', C + 'lurcher/attack/south-east-r2', [0, 2, 3, 4, 5, 8]],
  ['pyrefolk', 'stoker', 'attack', 'w', C + 'stoker/attack/west-r1', [0, 2, 3, 4, 5, 8]],
  /* Lord Krell drew no flinch at all */
  ['holdkeep', 'lord_krell', 'hit', 's', C + 'lord_krell/hit/south-r1', [0, 1, 2, 3, 4]],
  ['holdkeep', 'lord_krell', 'hit', 'e', C + 'lord_krell/hit/east-r1', [0, 1, 2, 3, 6]],
  ['holdkeep', 'lord_krell', 'hit', 'n', C + 'lord_krell/hit/north-r1', [0, 1, 2, 3, 4]],
  ['holdkeep', 'lord_krell', 'hit', 'w', C + 'lord_krell/hit/west-r1', [0, 1, 2, 3, 4]],
  ['holdkeep', 'lord_krell', 'hit', 'se', C + 'lord_krell/hit/south-east-r2', [0, 1, 2, 3, 6]],
  ['holdkeep', 'lord_krell', 'hit', 'sw', C + 'lord_krell/hit/south-west-r1', [0, 1, 2, 3, 6]],
  ['holdkeep', 'lord_krell', 'hit', 'ne', C + 'lord_krell/hit/north-east-r1', [0, 1, 2, 3, 6]],
  ['holdkeep', 'lord_krell', 'hit', 'nw', C + 'lord_krell/hit/north-west-r1', [0, 1, 2, 5, 6]],
]);
/** Replacements of a shipped facing: the Sweep's Coat north swing was a scripted pose (12-10's three rolls all grew a burst). */
export const R10B_REPLACE = Object.freeze([
  ['heroes', 'outfit_sweeps_coat', 'attack', 'n', C + 'outfit_sweeps_coat/attack/north-r1', [0, 2, 4, 5, 6, 8]],
]);
