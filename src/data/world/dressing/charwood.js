// src/data/world/dressing/charwood.js — THE CHARWOOD: the wood is burned to charcoal under turf, and the ash blows back through the trees.
// Rows read by ./dress.js; the boxes are the pack's pockets (src/data/grounds/charwood/pack.js). The standing pieces are the map row's own.
export default Object.freeze([
  /* the Cord Stacks: logs that rolled off, burned at one end */
  { ids: ['cw_burned_log', 'cw_ash_drift', 'square_decal_chips_a'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the Wood Edge: leaves and the first of the ash */
  { ids: ['square_decal_leaves_a', 'cw_ash_drift', 'cw_burned_log'], box: [19, 25, 37, 35], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the Stump Rows: burned logs among the stumps */
  { ids: ['cw_burned_log', 'pf_charred_beam', 'cw_ash_drift'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  /* the Ash Path: drifts raked off the cooling mounds */
  { ids: ['cw_ash_drift', 'square_decal_soot', 'bones'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the Great Clamp: embers that got out of the turf */
  { ids: ['pf_ember_pile', 'cw_burned_log', 'square_decal_soot'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Smolder's Pit */
  { ids: ['pf_ember_pile', 'pf_ash_mound', 'cw_ash_drift'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  /* the ground: what gathers against the bank */
  { ids: ['square_decal_soot', 'cw_ash_drift', 'square_decal_leaves_b'], where: 'edge', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 7 },
]);
