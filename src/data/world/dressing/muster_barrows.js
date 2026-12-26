// src/data/world/dressing/muster_barrows.js — THE MUSTER BARROWS: Krell's proper burial for Hask's officers, so nobody would ask how they died. Rows read by ./dress.js.
// Lore (muster_barrows/pack.js): "Lord Krell gave Hask's officers a proper burial here so nobody would ask how they really died. Then he buried Hask with them to keep him quiet."
export default Object.freeze([
  /* what the families left at every open door: two gifts, one each side of it (tools/world-art/muster-ground.mjs DOORS) */
  { id: 'mb_grave_urn', at: [[33, 7], [46, 7], [31, 30]] },
  { id: 'mb_offering_bowl', at: [[44, 7], [29, 20]] },
  { id: 'mb_horn_cup', at: [[36, 7], [28, 30]] },
  { id: 'mb_grave_torque', at: [[22, 14], [32, 20]] },
  /* Hask's own: a cold lantern each side of his knights, his shields and what the men left him in the corner by the wall */
  { id: 'mu_grave_lantern', at: [[45, 24], [51, 24], [44, 22]] },
  { id: 'mb_shield_cairn', at: [[42, 22]] },
  { id: 'mb_grave_goods_pile', at: [[43, 23]] },
  { id: 'mb_ring_of_spears', at: [[55, 24]] },
  /* the ranks in one line down the east bank, a helm on a stake over each */
  { ids: ['hf_helm_grave', 'hf_helm_grave_old'], at: [[54, 9], [54, 10], [54, 11], [54, 13], [54, 14]] },
  { ids: ['hf_helm_grave', 'mb_helm_on_spear', 'mb_barrow_sword', 'hf_helm_grave_old'], box: [36, 8, 53, 15], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 6, seed: 4 },
  /* the Muster Field: what the diggers dropped on the way out */
  { ids: ['hf_broken_pike', 'mu_rusted_sword', 'mu_standard_fallen'], box: [3, 11, 18, 17], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 5, seed: 1 },
  /* graves dug, and robbed since: an emptied coffin, the shovel beside it */
  { ids: ['mu_emptied_coffin', 'mu_left_shovel', 'mu_dug_earth'], box: [4, 24, 17, 29], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 5, seed: 21 },
  { ids: ['mb_dug_grave', 'mu_dug_earth', 'mu_grave_lantern'], box: [6, 30, 14, 37], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 4, seed: 22 },
  { ids: ['mu_coffin_lid', 'mu_bone_scatter', 'mu_grave_lantern', 'mu_torn_shroud'], box: [20, 13, 35, 28], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 7 },
  /* the Biers: sheets off the dead, and lids nobody nailed down */
  { ids: ['mu_torn_shroud', 'mu_coffin_lid', 'mu_bone_scatter'], box: [15, 31, 33, 38], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 8 },
  { ids: ['mu_standard_fallen', 'bones', 'mb_barrow_sword'], box: [38, 28, 56, 38], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 9 },
  /* the ground: tufts and blown leaves under the kerbs */
  { ids: ['square_decal_tuft_a', 'square_decal_tuft_b', 'square_decal_leaves_a'], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 9, seed: 11 },
]);
