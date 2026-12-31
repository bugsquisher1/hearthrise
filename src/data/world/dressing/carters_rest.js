// src/data/world/dressing/carters_rest.js — CARTER'S REST: the trolls live in it, eat in it, and throw the roof at people. Rows read by ./dress.js.
// The standing pieces and the lights are the map row's own (src/data/grounds/carters_rest/map.js); this lies along the foot of the walls.
export default Object.freeze([
  /* the road: nobody has cleared it since the last carts */
  { ids: ['ox_spare_wheel', 'mh_lost_wheel', 'ox_broken_crate_planks', 'pebbles'], box: [0, 37, 59, 40], where: 'edge', clusters: 5, per: [2, 3], spread: 1, gap: 9, seed: 1 },
  /* the yard and the lane: slates off the roof */
  { ids: ['cr_smashed_slates', 'square_decal_chips_b', 'cr_smashed_slates'], box: [7, 14, 42, 36], where: 'edge', clusters: 5, per: [2, 3], spread: 1, gap: 6, seed: 3 },
  /* the Stable: harness nobody took down */
  { ids: ['ox_dropped_harness', 'ox_horn_shard', 'bones'], box: [3, 6, 15, 16], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 4 },
  /* supper, wherever they had it */
  { ids: ['bones', 'cr_gnawed_tankard', 'bone_pile'], box: [42, 6, 54, 18], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 6 },
  { ids: ['bones', 'cr_gnawed_tankard', 'cr_torn_apron'], box: [23, 25, 44, 33], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 7 },
]);
