// src/data/world/dressing/hobbs_fell.js — HOBB'S FELL: a hill ogres' logging camp on a pine slope. Rows read by ./dress.js.
// Lore (hobbs_fell/pack.js): "Hill ogres cut pine here for Lord Krell's pyres, and the trees they tapped for pitch walk." The pockets
// are the pack's: the Skid Road, the Sawpit, the Flume, the Pitch Kilns, the Stacks and Hobb's Bunkhouse. The standing pieces (the log
// stacks, the wood carts, the bunk tents, the dog posts, the pines) are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the Skid Road (south-west): the buckers cut the logs to length where the road comes in */
  { ids: ['fell_log_single', 'fell_stump', 'fell_wedge_maul'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the Sawpit and its yard: sawn logs, fresh stumps and the splitting block, the camp's busiest ground */
  { ids: ['fell_log_single', 'fell_wedge_maul', 'fell_stump', 'fell_log_single'], box: [19, 17, 37, 35], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the Flume: logs that jumped the chute, and the old stumps of the first cut */
  { ids: ['fell_log_single', 'fell_stump_old'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 6, seed: 3 },
  /* the Pitch Kilns: the tapped stumps with their pots */
  { ids: ['fell_pitch_pot', 'fell_stump', 'fell_pitch_pot'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 4 },
  /* the Stacks: split logs the hurlers throw down, and the maul they split them with */
  { ids: ['fell_log_single', 'fell_wedge_maul', 'fell_stump'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Hobb's Bunkhouse: Krell pays in salt, and the crew's supper was something with bones */
  { ids: ['fell_salt_sacks', 'fell_salt_sacks', 'bone_pile'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 4, seed: 6 },
  /* the ground: old stumps along the rock, a tuft where the duff thins */
  { ids: ['fell_stump_old', 'fell_stump', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'edge', clusters: 4, per: [1, 2], spread: 2, gap: 8, seed: 7 },
]);
