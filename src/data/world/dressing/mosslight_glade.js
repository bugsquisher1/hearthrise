// src/data/world/dressing/mosslight_glade.js — THE MOSSLIGHT GLADE: where the copper water makes the moss glow. Rows read by ./dress.js.
// Lore (hunts.js): "The Meadowbrook rises here, and the copper water makes the moss glow."
export default Object.freeze([
  /* the copper water's stain: green-bronze pools and seep at every bank */
  { ids: ['cw_ore_stain', 'cw_puddle', 'square_decal_puddle_a'], where: 'shore', clusters: 6, per: [2, 3], spread: 2, gap: 4, seed: 1 },
  { ids: ['square_decal_moss_a', 'square_decal_moss_b'], where: 'edge', clusters: 7, per: [2, 3], spread: 2, gap: 4, seed: 2 },
  { ids: ['mb_fern', 'mb_leaf_litter'], near: { id: 'oak', r: 3 }, where: 'floor', clusters: 5, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  { ids: ['mg_vine_coil', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'edge', clusters: 6, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  { ids: ['mg_thin_mushrooms', 'pebbles'], where: 'edge', clusters: 4, per: [1, 2], spread: 1, gap: 6, seed: 5 },
  /* the copper water's story (lane/art-gen-1209-env): a panner's dish at the bank, a lantern the moss took, and bones the vines grew through */
  { id: 'mg_copper_pan', where: 'shore', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 21 },
  { id: 'mg_moss_lantern', where: 'edge', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 22 },
  { id: 'mg_vined_bones', where: 'edge', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 23 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['mg_snare_wire', 'mg_bear_tracks', 'mg_crow_feathers', 'mg_glow_mushrooms', 'mg_sluice_pan'], where: 'edge', clusters: 2, per: [1, 2], spread: 2, gap: 6, seed: 41 },
]);
