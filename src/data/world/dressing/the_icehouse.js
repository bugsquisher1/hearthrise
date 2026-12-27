// src/data/world/dressing/the_icehouse.js — THE ICEHOUSE: Krell's ice works on a frozen river. Rows read by ./dress.js.
// Lore (the_icehouse/pack.js): the ice is cut from the river where Hask's soldiers died, and it gets up. The standing pieces (the soldiers in their
// blocks, the stacks, the braziers, the sledges) are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the way in (south-west): the first of Hask's company, where the snow has them */
  { ids: ['ih_dead_in_snow', 'ih_dead_in_snow_sword', 'hf_broken_pike'], box: [3, 25, 18, 37], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 1 },
  /* the sawing yard by the ice house: ropes and tongs where the blocks come up off the river */
  { ids: ['ih_rope_coil', 'hf_dropped_goods', 'hf_tally_sticks'], box: [19, 17, 37, 35], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 2 },
  /* the east yard: more of the drowned, brought up and left */
  { ids: ['ih_dead_in_snow_sword', 'ih_dead_in_snow', 'hf_soaked_boots', 'bones'], box: [40, 23, 56, 37], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 3 },
  /* the stores (north): packing straw, rope and the counts */
  { ids: ['ih_rope_coil', 'hf_tally_sticks', 'hf_dropped_goods'], box: [22, 3, 38, 15], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 6, seed: 4 },
  /* the camp (north-east), where the Pikemen stand */
  { ids: ['hf_broken_pike', 'bones', 'ih_dead_in_snow'], box: [40, 3, 57, 11], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 5 },
  /* Coldwell's yard: the count he keeps, and the ones who came to stop the work */
  { ids: ['hf_pay_ledger', 'hf_soaked_boots', 'bone_pile'], box: [6, 4, 20, 11], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 4, seed: 6 },
]);
