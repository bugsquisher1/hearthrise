// src/data/world/dressing/lime_kilns.js — THE LIME KILNS: chalk is burned to quicklime, and the lime keeps the print of whatever walks over it.
// Rows read by ./dress.js; the boxes are the pack's pockets (src/data/grounds/lime_kilns/pack.js). The standing pieces are the map row's own.
export default Object.freeze([
  /* the lime floor: white prints of men who are not there */
  { ids: ['lk_white_footprints', 'lk_coal_heap', 'lk_white_footprints'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the burners' ground: coal tipped for the next firing */
  { ids: ['lk_coal_heap', 'square_decal_soot', 'lk_coal_heap'], box: [19, 25, 37, 35], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the broken kilns: a door blown off its hinge */
  { ids: ['lk_broken_kiln_door', 'square_decal_chips_a', 'square_decal_soot'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  /* the quicklime: the wights' prints and their bones */
  { ids: ['lk_white_footprints', 'bones', 'square_decal_chips_b'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the chalk face: chips off the golems' stone */
  { ids: ['square_decal_chips_a', 'square_decal_chips_b', 'lk_coal_heap'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* the Burnmaster's kiln: coal and what is left of his men */
  { ids: ['lk_coal_heap', 'skull', 'lk_broken_kiln_door'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  /* the ground: what gathers against the bank */
  { ids: ['square_decal_moss_b', 'square_decal_tuft_b', 'square_decal_chips_a'], where: 'edge', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 7 },
]);
