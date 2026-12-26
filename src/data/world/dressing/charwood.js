// src/data/world/dressing/charwood.js — THE CHARWOOD: the wood is burned to charcoal under turf, and the ash blows back through the trees.
// Rows read by ./dress.js. The standing pieces and the fires are the map row's own (src/data/grounds/charwood/map.js); this lies at the foot of the wood.
export default Object.freeze([
  /* what fell off the trees */
  { ids: ['cw_burned_log', 'cw_burned_log', 'pf_charred_beam'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 8, seed: 1 },
  /* ash, and the soot of the fires */
  { ids: ['cw_ash_drift', 'square_decal_soot'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 8, seed: 2 },
  /* embers that got out of the turf */
  { ids: ['pf_ember_pile', 'pf_ember_pile', 'pf_ash_mound'], where: 'edge', clusters: 4, per: [2, 2], spread: 1, gap: 12, seed: 3 },
  /* and the ones who got no further */
  { ids: ['bones', 'skull'], where: 'edge', clusters: 3, per: [2, 2], spread: 1, gap: 14, seed: 4 },
]);
