// src/data/world/dressing/the_tanyards.js — THE TANYARDS: the hides come in wet, the bark goes in the pits and the horn piles up where nobody wants it.
// Rows read by ./dress.js; the boxes are the pack's pockets (src/data/grounds/the_tanyards/pack.js). The standing pieces are the map row's own.
export default Object.freeze([
  /* the Pits: wet skins dropped by the edge, bark spilled from the barrows */
  { ids: ['ty_wet_skins', 'ty_bark_heap', 'ty_wet_skins'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the yard floor: fleshers leave horn and skin where they cut */
  { ids: ['ty_horn_pile', 'ty_wet_skins', 'bones'], box: [19, 25, 37, 35], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the bark store: heaps raked off the mill */
  { ids: ['ty_bark_heap', 'square_decal_leaves_a', 'ty_bark_heap'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  /* the bone yard: what the glue pots are fed */
  { ids: ['ty_horn_pile', 'bone_pile', 'bones'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the bull yard: trampled puddles and horn */
  { ids: ['square_decal_puddle_a', 'ty_horn_pile', 'ty_bark_heap'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Mother Brannock's yard: the skins she kept */
  { ids: ['ty_wet_skins', 'skull', 'ty_horn_pile'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  /* the ground: what gathers against the bank */
  { ids: ['square_decal_moss_b', 'square_decal_tuft_a', 'square_decal_puddle_b'], where: 'edge', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 7 },
]);
