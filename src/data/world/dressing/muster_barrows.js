// src/data/world/dressing/muster_barrows.js — THE MUSTER BARROWS: Krell's proper burial for Hask's officers, so nobody would ask how they died. Rows read by ./dress.js.
// Lore (muster_barrows/pack.js): "Lord Krell gave Hask's officers a proper burial here so nobody would ask how they really died. Then he buried Hask with them to keep him quiet."
export default Object.freeze([
  /* grave goods at every mound's foot, the way the families left them */
  { ids: ['mb_grave_urn', 'mb_offering_bowl', 'mb_horn_cup', 'mb_grave_torque'], near: { id: 'mu_barrow_mound_a', r: 5 }, where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 3, seed: 1 },
  { ids: ['mb_grave_urn', 'mb_offering_bowl', 'mb_bronze_mask', 'mb_grave_goods_pile'], near: { id: 'mu_barrow_mound_b', r: 5 }, where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 3, seed: 2 },
  { ids: ['mb_grave_urn', 'mb_horn_cup', 'mb_grave_goods_pile', 'mb_shield_cairn'], near: { id: 'mu_barrow_mound_c', r: 5 }, where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 3, seed: 3 },
  /* the officers' markers: swords in the turf, helms on spears, shields in cairns */
  { ids: ['mb_barrow_sword', 'mb_helm_on_spear'], where: 'open', clusters: 3, per: [1, 2], spread: 3, gap: 12, seed: 4 },
  { ids: ['mb_shield_cairn', 'mb_ring_of_spears'], where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 14, seed: 5 },
  /* graves dug and robbed since */
  { id: 'mb_dug_grave', where: 'open', clusters: 2, per: [1, 2], spread: 3, gap: 14, seed: 6 },
  { ids: ['mu_coffin_lid', 'mu_grave_open', 'mu_standard_fallen'], where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 16, seed: 7 },
  { ids: ['bone_pile', 'skull', 'bones'], where: 'edge', clusters: 3, per: [1, 2], spread: 2, gap: 12, seed: 8 },
  /* heath and moss between the graves */
  { ids: ['square_decal_moss_a', 'square_decal_moss_b', 'square_decal_tuft_a', 'square_decal_tuft_b', 'square_decal_leaves_a'], where: 'open', clusters: 5, per: [2, 3], spread: 2, gap: 10, seed: 9 },
  { ids: ['square_decal_puddle_a', 'square_decal_puddle_b'], where: 'edge', clusters: 3, per: [1, 2], spread: 2, gap: 12, seed: 10 },
  /* Krell's diggers (lane/art-gen-1209-env): he dug his officers up out of these barrows; an emptied coffin and a shovel left by the mounds */
  { id: 'mu_emptied_coffin', where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 14, seed: 21 },
  { id: 'mu_left_shovel', where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 14, seed: 22 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['mu_grave_lantern', 'mu_bone_scatter', 'mu_torn_shroud', 'mu_rusted_sword', 'mu_dug_earth'], where: 'open', clusters: 2, per: [1, 2], spread: 2, gap: 6, seed: 41 },
]);
