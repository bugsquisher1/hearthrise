// src/data/world/dressing/hobbs_fell.js — HOBB'S FELL: a hill ogres' logging camp on a mountain it has half stripped. Rows read by ./dress.js.
// Lore (hobbs_fell/pack.js): "Hill ogres cut pine here for Lord Krell's pyres, and the trees they tapped for pitch walk." The log stacks, the carts, the tents and the
// pines are the map row's own and the stumps on the slopes are the ground's paint: these are what lies about, along the banks and off the trodden middle of each yard.
export default Object.freeze([
  /* the Skid Road: logs that rolled off the pile, a maul left in the last one */
  { ids: ['fell_log_single', 'fell_wedge_maul', 'fell_stump'], box: [3, 27, 20, 36], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 6, seed: 1 },
  /* the Sawpit's yard: sawn ends along the log wall */
  { ids: ['fell_log_single', 'fell_wedge_maul', 'fell_stump'], box: [31, 27, 45, 36], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 2 },
  /* the Flume: logs that jumped the trough, and the gray stumps of the first cut */
  { ids: ['fell_log_single', 'fell_stump_old', 'fell_stump'], box: [46, 17, 57, 36], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 6, seed: 3 },
  /* the Pitch Kilns: a pot under every tapped stump */
  { ids: ['fell_pitch_pot', 'fell_stump', 'fell_pitch_pot'], box: [30, 12, 46, 20], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 4 },
  /* the Stacks: what the hurlers throw */
  { ids: ['fell_log_single', 'fell_wedge_maul', 'fell_stump_old'], box: [3, 11, 21, 22], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 5 },
  /* Hobb's Bunkhouse: the crew's supper was something with bones */
  { ids: ['bone_pile', 'fell_stump', 'fell_log_single'], box: [8, 2, 25, 10], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 6, seed: 6 },
  /* the ground: ferns and grass coming back along the banks */
  { ids: ['mb_fern', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 9, seed: 7 },
]);
