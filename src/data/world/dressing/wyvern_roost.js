// src/data/world/dressing/wyvern_roost.js — WYVERN ROOST: a pass wyverns have eaten on for years. Rows read by ./dress.js.
// Lore (wyvern_roost/pack.js): they came down off the crags onto the road when the wagons stopped. The nests, the stones and the pines are the map
// row's own; these are what lies along the foot of the crag and the edge of the drop.
export default Object.freeze([
  /* the Scree, and the slide down from the nests */
  { ids: ['wr_scree', 'wr_bone_pile', 'wr_dead_shrub'], box: [2, 21, 22, 36], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 1 },
  /* the road in: what is left of a wagon that tried it */
  { ids: ['ox_broken_crate_planks', 'ox_spare_wheel', 'wr_bone_pile'], box: [0, 29, 12, 34], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 6, seed: 2 },
  /* the Ledges and the Bull's Shelf */
  { ids: ['wr_claw_rock', 'wr_dead_shrub', 'wr_bone_pile'], box: [4, 3, 42, 16], where: 'edge', clusters: 5, per: [2, 3], spread: 1, gap: 6, seed: 3 },
  /* the Burnt Crag: the rock is black from their fire */
  { ids: ['cw_burned_log', 'cw_ash_drift', 'wr_bone_pile'], box: [43, 5, 58, 22], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 4 },
  /* the Saddle */
  { ids: ['wr_dead_shrub', 'wr_scree', 'wr_claw_rock'], box: [37, 24, 59, 36], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 6, seed: 5 },
  /* the Nests: hatched, and fed */
  { ids: ['wr_eggshells', 'wr_bone_pile'], box: [21, 15, 37, 25], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 6 },
]);
