// src/data/world/dressing/hasks_ford.js — HASK'S FORD: where Hask sold the crossing and Krell's men killed his company. Rows read by ./dress.js.
// Lore (hasks_ford/pack.js): "Captain Hask sold this river crossing to Lord Krell. Krell's men killed Hask's soldiers here, and they came back as undead."
export default Object.freeze([
  /* the Pike Files (south-west): the company died in its files, and the wagons that brought its pay stand where they were struck */
  { ids: ['hf_cart_axle', 'hf_arrow_cart_side', 'hf_dropped_goods'], box: [3, 26, 21, 37], where: 'floor', clusters: 2, per: [1, 2], spread: 3, gap: 8, seed: 1 },
  { ids: ['bones', 'skull', 'bone_pile'], box: [3, 26, 21, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 2 },
  /* the Toll Stone: Hask took coin for the ford, and the chest he took it into is still here, open */
  { id: 'hf_toll_chest', where: 'floor', box: [24, 27, 27, 30], clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 13 },
  { id: 'hf_looted_trunk', where: 'floor', box: [27, 29, 32, 33], clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 14 },
  { ids: ['coins_scattered', 'hf_dropped_goods'], box: [22, 26, 32, 34], where: 'floor', clusters: 1, per: [1, 2], spread: 2, gap: 3, seed: 3 },
  /* the Ford: a cart that went in with its team, a raft of barrels, reeds at the water */
  { id: 'hf_sunk_cart', where: 'shore', box: [18, 17, 38, 25], clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 4 },
  { id: 'hf_barrel_raft', where: 'shore', box: [30, 17, 44, 25], clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 5 },
  { ids: ['mb_reeds', 'mb_fern'], where: 'shore', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 6 },
  /* the Company Stores (north): wagons broke on the road in, and the cooks' fire is still ringed with stones */
  { ids: ['hf_broken_cart', 'hf_spilled_crates', 'hf_dropped_goods'], box: [22, 3, 40, 13], where: 'floor', clusters: 1, per: [2, 3], spread: 3, gap: 5, seed: 7 },
  { id: 'hf_hask_campfire', box: [22, 3, 40, 13], where: 'open', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 8 },
  /* the High Barrows and the Low Barrows: the officers' ground and the ranks' */
  { ids: ['hf_cart_wheel', 'hf_banded_shield', 'hf_helm_heap'], box: [40, 25, 56, 37], where: 'floor', clusters: 1, per: [2, 3], spread: 3, gap: 5, seed: 9 },
  { ids: ['skull', 'bones', 'bone_pile'], box: [6, 3, 21, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 4, seed: 10 },
  /* the ground: leaf fall, ferns on the heath, trampled mud at the verges */
  { ids: ['mb_leaf_litter', 'mb_fern', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'open', clusters: 5, per: [2, 3], spread: 2, gap: 10, seed: 11 },
  { ids: ['square_decal_moss_a', 'square_decal_moss_b', 'square_decal_puddle_a'], where: 'edge', clusters: 4, per: [1, 2], spread: 2, gap: 10, seed: 12 },
  /* Hask's pay and his pikes (lane/art-gen-1209-env): the company's ledger by the Toll Stone, pikes snapped in the Pike Files */
  { id: 'hf_pay_ledger', box: [22, 26, 32, 34], where: 'floor', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 21 },
  { id: 'hf_broken_pike', box: [3, 26, 21, 37], where: 'floor', clusters: 2, per: [1, 1], spread: 1, gap: 6, seed: 22 },
  /* the toll and the river (lane/art-gen-1210b): tally sticks and the toll bell, a torn net and soaked boots at the water */
  { ids: ['hf_tally_sticks', 'hf_toll_bell'], where: 'floor', clusters: 3, per: [1, 1], spread: 1, gap: 10, seed: 31 },
  { ids: ['hf_river_net', 'hf_soaked_boots'], where: 'shore', clusters: 4, per: [1, 1], spread: 1, gap: 9, seed: 32 },
]);
