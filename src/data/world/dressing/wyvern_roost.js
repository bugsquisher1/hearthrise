// src/data/world/dressing/wyvern_roost.js — WYVERN ROOST: a pass wyverns have eaten on for years. Rows read by ./dress.js.
// Lore (wyvern_roost/pack.js): they came down off the crags onto the road when the wagons stopped. The nests, the boulders and the pines are the map
// row's own; these are what lies on the ground.
export default Object.freeze([
  /* the Scree, and the slide down from the nests */
  { ids: ['wr_scree', 'wr_claw_rock', 'wr_bone_pile'], box: [2, 21, 22, 35], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the road in: what is left of a wagon that tried it */
  { ids: ['ox_broken_crate_planks', 'ox_spare_wheel', 'wr_bone_pile'], box: [1, 29, 18, 34], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 2 },
  /* the Ledges and the Bull's Shelf */
  { ids: ['wr_claw_rock', 'wr_dead_shrub', 'wr_bone_pile'], box: [4, 4, 42, 15], where: 'floor', clusters: 5, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the Burnt Crag: the rock is black from their fire */
  { ids: ['cw_burned_log', 'cw_ash_drift', 'wr_bone_pile', 'wr_claw_rock'], box: [43, 5, 58, 22], where: 'floor', clusters: 5, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the Saddle */
  { ids: ['wr_dead_shrub', 'wr_scree', 'ox_hoof_ruts'], box: [37, 24, 59, 35], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 6, seed: 5 },
  /* the Nests */
  { ids: ['wr_eggshells', 'wr_bone_pile', 'wr_claw_rock'], box: [21, 14, 37, 25], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 5, seed: 6 },
]);
