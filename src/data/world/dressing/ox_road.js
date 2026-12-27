// src/data/world/dressing/ox_road.js — THE OX ROAD: what fell off the last wagons out of Morrow. Rows read by ./dress.js.
// Lore (ox_road/pack.js): the train stopped at the broken bridge, and Gault got the drivers and their oxen back up. The wagons, Ellie's Vigil, the
// lanterns and the live coals are the map row's own; these are what lies on the ground. Nothing is laid on the Ox: the hill is kept clear for it.
export default Object.freeze([
  /* the road beside the train */
  { ids: ['ox_spare_wheel', 'ox_wheel_chocks', 'ox_broken_crate_planks'], box: [4, 20, 43, 24], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 8, seed: 1 },
  { ids: ['ox_dropped_harness', 'ox_teamster_hat', 'mh_yoke_dropped'], box: [4, 20, 43, 24], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 9, seed: 2 },
  /* the Turnout: where the drivers camped the last night */
  { ids: ['ox_drover_camp', 'mh_vigil_bedrolls', 'ox_teamster_hat'], box: [2, 25, 9, 33], where: 'floor', clusters: 2, per: [2, 3], spread: 1, gap: 6, seed: 3 },
  /* the fold: the oxen went down in harness */
  { ids: ['ox_yoke_broken', 'ox_horn_shard', 'bones'], box: [19, 33, 34, 37], where: 'floor', clusters: 3, per: [2, 3], spread: 1, gap: 6, seed: 4 },
  /* what the runners drop */
  { ids: ['ox_spilled_coal', 'mh_lantern_dropped', 'bones'], box: [35, 2, 43, 13], where: 'floor', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 5 },
  /* past the bridge */
  { ids: ['ox_broken_crate_planks', 'ox_horn_shard', 'mb_fern'], box: [51, 11, 59, 27], where: 'floor', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 8 },
]);
