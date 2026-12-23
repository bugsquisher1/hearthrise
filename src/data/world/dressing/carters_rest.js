// src/data/world/dressing/carters_rest.js — CARTER'S REST: an inn the trolls live in now. Rows read by ./dress.js.
// Lore (carters_rest/pack.js): the carters stopped coming, the trolls moved in, and they are eating and breaking what was left. The carts, stalls,
// vats and kegs are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the road: nobody has cleared it since the last carts */
  { ids: ['ox_spare_wheel', 'mh_lost_wheel', 'ox_wheel_chocks', 'ox_broken_crate_planks'], box: [0, 37, 59, 40], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 10, seed: 1 },
  { ids: ['ox_hoof_ruts', 'square_decal_puddle_a', 'square_decal_chips_a'], box: [0, 37, 59, 40], where: 'floor', clusters: 3, per: [2, 2], spread: 2, gap: 12, seed: 2 },
  /* the yard and the lane: tracks, and slates off the roof */
  { ids: ['cr_smashed_slates', 'cr_gnawed_tankard', 'square_decal_chips_b', 'cr_torn_apron'], box: [7, 14, 42, 36], where: 'floor', clusters: 5, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the Stable: harness nobody took down */
  { ids: ['ox_dropped_harness', 'ox_horn_shard', 'sw_bone_pile'], box: [3, 6, 13, 16], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the Roof: where they pull it apart to throw it */
  { ids: ['cr_smashed_slates', 'square_decal_chips_a', 'square_decal_chips_b'], box: [13, 22, 20, 33], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 4, seed: 5 },
  /* the Brewhouse and the Taproom: supper */
  { ids: ['cr_gnawed_tankard', 'square_decal_puddle_b', 'sw_bone_pile'], box: [44, 6, 54, 18], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  { ids: ['cr_gnawed_tankard', 'cr_torn_apron', 'kh_ration_bowl', 'kh_spilled_wine'], box: [23, 25, 34, 36], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 7 },
  /* the Cellar */
  { ids: ['cr_gnawed_tankard', 'cr_torn_apron', 'sw_bone_pile'], box: [37, 25, 44, 33], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 4, seed: 8 },
]);
