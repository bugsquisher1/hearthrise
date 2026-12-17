// src/data/world/dressing/the_icehouse.js — THE ICEHOUSE: Krell's ice works on a frozen river. Rows read by ./dress.js.
// Lore (the_icehouse/pack.js): the ice is cut from the river where Hask's soldiers died, and it gets up. The standing pieces (the ice
// blocks, the sledges, the straw, the saws and tongs) are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the south-west yard: the cutters' ropes by the road in, and what the ice gave up of Hask's men */
  { ids: ['ih_rope_coil', 'hf_broken_pike', 'hf_soaked_boots'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the middle yard, where the blocks are hauled up off the ponds (a cut hole is the ponds' own: it lies on the ice in the map row, never on the yard) */
  { ids: ['ih_rope_coil', 'hf_dropped_goods', 'square_decal_puddle_a'], box: [19, 17, 37, 35], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the east yard: more of the drowned soldiers' gear */
  { ids: ['hf_broken_pike', 'hf_soaked_boots', 'bones'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the north yard behind the ice house: rope left out in the meltwater */
  { ids: ['ih_rope_coil', 'square_decal_puddle_a', 'square_decal_puddle_b'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 4 },
  /* the north-east yard, where the Pikemen stand */
  { ids: ['hf_broken_pike', 'bones', 'ih_rope_coil'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Coldwell's corner: the ones who came to stop the work */
  { ids: ['bone_pile', 'hf_soaked_boots', 'ih_rope_coil'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 4, seed: 6 },
  /* the ground: meltwater along the drifts */
  { ids: ['square_decal_puddle_a', 'square_decal_puddle_b', 'hf_soaked_boots'], where: 'edge', clusters: 4, per: [1, 2], spread: 2, gap: 8, seed: 7 },
]);
