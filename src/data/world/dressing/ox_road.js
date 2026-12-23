// src/data/world/dressing/ox_road.js — THE OX ROAD: what fell off the last wagons out of Morrow. Rows read by ./dress.js.
// Lore (ox_road/pack.js): the train stopped at the broken bridge, and Gault got the drivers and their oxen back up. The wagons, the oxen and Holly's
// Vigil are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the road beside the train */
  { ids: ['ox_spare_wheel', 'ox_wheel_chocks', 'ox_spilled_coal', 'ox_broken_crate_planks'], box: [4, 19, 43, 24], where: 'floor', clusters: 5, per: [2, 3], spread: 2, gap: 8, seed: 1 },
  { ids: ['ox_hoof_ruts', 'ox_teamster_hat', 'ox_dropped_harness'], box: [0, 18, 43, 26], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 9, seed: 2 },
  /* the Turnout: where the drivers camped the last night */
  { ids: ['ox_drover_camp', 'ox_teamster_hat', 'mh_fire_ring', 'mh_vigil_bedrolls'], box: [6, 24, 20, 33], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the Yoke: the oxen went down in harness */
  { ids: ['ox_yoke_broken', 'ox_horn_shard', 'ox_dropped_harness', 'mh_yoke_dropped'], box: [21, 26, 43, 36], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 7, seed: 4 },
  /* the Coal Path: what the runners drop */
  { ids: ['ox_spilled_coal', 'mh_ore_dropped', 'mh_lantern_dropped'], box: [26, 0, 38, 18], where: 'floor', clusters: 4, per: [2, 3], spread: 2, gap: 6, seed: 5 },
  /* the open moor */
  { ids: ['square_decal_tuft_a', 'square_decal_tuft_b', 'mb_fern'], box: [2, 4, 45, 18], where: 'floor', clusters: 7, per: [2, 4], spread: 2, gap: 7, seed: 6 },
  { ids: ['square_decal_tuft_a', 'square_decal_tuft_b', 'mb_reeds'], box: [2, 25, 59, 38], where: 'floor', clusters: 7, per: [2, 4], spread: 2, gap: 7, seed: 7 },
  /* past the bridge */
  { ids: ['ox_broken_crate_planks', 'ox_hoof_ruts', 'square_decal_tuft_b'], box: [50, 10, 59, 32], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 7, seed: 8 },
]);
