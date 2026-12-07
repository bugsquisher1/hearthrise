// src/data/world/dressing/wickstead.js — WICKSTEAD: a farm the Turncoats burned and moved into, and rats took the granary. Rows read by ./dress.js.
// Lore (hunts.js): "The Turncoats burned this farm and moved in. Rats took the granary."
export default Object.freeze([
  /* the fire: soot and charred chips round the barn and the rick */
  { ids: ['square_decal_soot', 'square_decal_chips_a', 'square_decal_chips_b'], near: { id: 'wk_old_barn', r: 5 }, where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 3, seed: 1 },
  { ids: ['square_decal_soot', 'square_decal_chips_a'], near: { id: 'wk_hay_rick', r: 4 }, where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 3, seed: 2 },
  /* the rats: spilled grain and straw trails from the granary, bones where the Turncoats fed */
  { ids: ['grain_spill', 'straw', 'bone_pile'], near: { id: 'wk_old_barn', r: 6 }, where: 'edge', clusters: 5, per: [1, 3], spread: 2, gap: 3, seed: 3 },
  { ids: ['bones', 'skull'], near: { id: 'wk_hen_coop', r: 4 }, where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 3, seed: 4 },
  /* the farm gone to seed */
  { ids: ['mb_leaf_litter', 'square_decal_tuft_a', 'square_decal_tuft_b', 'mb_flowers'], where: 'open', clusters: 14, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  { ids: ['square_decal_moss_a', 'square_decal_moss_b', 'square_decal_puddle_a'], where: 'edge', clusters: 8, per: [1, 2], spread: 2, gap: 5, seed: 6 },
  { ids: ['cracked_flagstone', 'exposed_dirt'], near: { id: 'wk_well_head', r: 3 }, where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 2, seed: 7 },
  /* the Turncoats' camp in the yard: ash from their fires, scraps and broken crates */
  { ids: ['square_decal_soot', 'bone_pile', 'straw', 'pebbles'], where: 'open', clusters: 10, per: [1, 3], spread: 3, gap: 8, seed: 8 },
  { ids: ['square_decal_chips_a', 'square_decal_chips_b', 'grain_spill'], where: 'floor', clusters: 10, per: [1, 3], spread: 2, gap: 6, seed: 9 },
]);
