// src/data/world/dressing/mosslight_glade.js — THE MOSSLIGHT GLADE: where the copper water makes the moss glow. Rows read by ./dress.js.
// Lore (hunts.js): "The Meadowbrook rises here, and the copper water makes the moss glow."
export default Object.freeze([
  /* the copper water's stain: green-bronze pools and seep at every bank */
  { ids: ['cw_ore_stain', 'cw_puddle', 'square_decal_puddle_a'], where: 'shore', clusters: 10, per: [2, 3], spread: 2, gap: 4, seed: 1 },
  { ids: ['square_decal_moss_a', 'square_decal_moss_b'], where: 'edge', clusters: 14, per: [2, 3], spread: 2, gap: 4, seed: 2 },
  { ids: ['mb_fern', 'mb_leaf_litter'], near: { id: 'oak', r: 3 }, where: 'floor', clusters: 8, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  { ids: ['mb_flowers', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'open', clusters: 10, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  { ids: ['mushrooms', 'pebbles'], where: 'edge', clusters: 6, per: [1, 2], spread: 1, gap: 6, seed: 5 },
]);
