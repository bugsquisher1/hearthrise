// src/data/world/dressing/lime_kilns.js — THE LIME KILNS: chalk is burned to quicklime, and the lime keeps the print of whatever walks over it.
// Rows read by ./dress.js. The standing pieces and the fires are the map row's own (src/data/grounds/lime_kilns/map.js); this lies at the foot of the scarp.
export default Object.freeze([
  /* under the scarp: what broke off it, and what they shoveled up to it */
  { ids: ['pebbles', 'pebbles', 'corner_rubble'], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 9, seed: 1 },
  { ids: ['lk_coal_heap', 'square_decal_soot'], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 9, seed: 2 },
  /* a door off its hinge, and the prints of whoever took it off */
  { ids: ['lk_broken_kiln_door', 'lk_white_footprints', 'lk_white_footprints'], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 12, seed: 3 },
  /* and the ones who got no further */
  { ids: ['bones', 'skull'], where: 'edge', clusters: 3, per: [2, 2], spread: 1, gap: 14, seed: 4 },
]);
