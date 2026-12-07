// src/data/world/dressing/meadowbrook_thicket.js — THE MEADOWBROOK THICKET: wolf country along the brook. Rows read by ./dress.js.
// Lore (hunts.js): "Gray wolves den in the thicket along the brook."
export default Object.freeze([
  /* the wood's floor: leaf fall under the oaks, moss on the shady edge, ferns where the ground is wet, flowers in the clear */
  { ids: ['mb_leaf_litter', 'square_decal_leaves_a', 'square_decal_leaves_b'], near: { id: 'oak', r: 3 }, where: 'floor', clusters: 12, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  { ids: ['square_decal_moss_a', 'square_decal_moss_b'], where: 'edge', clusters: 12, per: [1, 2], spread: 2, gap: 5, seed: 2 },
  { ids: ['mb_fern', 'mb_reeds'], where: 'shore', clusters: 8, per: [2, 3], spread: 2, gap: 4, seed: 3 },
  { ids: ['square_decal_puddle_a', 'square_decal_puddle_b'], where: 'shore', clusters: 6, per: [1, 2], spread: 2, gap: 5, seed: 4 },
  { ids: ['mb_flowers', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'open', clusters: 10, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* wolf sign: bones round the den and a trail of them along the lanes */
  { ids: ['bone_pile', 'skull', 'bones'], near: { id: 'mb_wolf_den', r: 4 }, where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 3, seed: 6 },
  { ids: ['bones', 'skull'], where: 'lane', clusters: 3, per: [1, 1], spread: 1, gap: 10, seed: 7 },
  { id: 'mb_fallen_log', where: 'edge', clusters: 3, per: [1, 1], spread: 1, gap: 12, seed: 8 },
]);
