// src/data/world/dressing/hasks_ford.js — HASK'S FORD: where Hask sold the crossing and Krell's men killed his company. Rows read by ./dress.js.
// Lore (hasks_ford/pack.js): "Captain Hask sold this river crossing to Lord Krell. Krell's men killed Hask's soldiers here, and they came back as undead."
export default Object.freeze([
  /* the Pike Files (south-west): the company died in its files, and lies where the mud kept it */
  { ids: ['hf_mud_dead', 'hf_mud_dead_sword', 'hf_broken_pike', 'bones'], box: [3, 26, 21, 37], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 1 },
  { ids: ['hf_helm_grave', 'hf_helm_grave_old'], at: [[4, 28], [5, 28], [6, 28], [9, 27], [8, 27]] },
  /* the Toll Stone: Hask took coin for the ford, and the chest he took it into is still here, open */
  { ids: ['hf_toll_chest', 'coins_scattered', 'hf_pay_ledger', 'hf_tally_sticks'], where: 'edge', box: [22, 26, 27, 34], clusters: 2, per: [2, 3], spread: 1, gap: 4, seed: 13 },
  { ids: ['hf_looted_trunk', 'hf_dropped_goods', 'hf_toll_bell'], where: 'edge', box: [28, 27, 35, 35], clusters: 2, per: [2, 3], spread: 1, gap: 4, seed: 14 },
  /* the Ford: a cart that went in with its team, a raft of barrels, reeds and wet rock at the water */
  { ids: ['hf_sunk_cart', 'hf_soaked_boots', 'hf_river_net'], where: 'shore', box: [20, 17, 28, 25], clusters: 1, per: [2, 3], spread: 1, gap: 1, seed: 4 },
  { ids: ['hf_barrel_raft', 'hf_river_rocks', 'hf_mud_dead'], where: 'shore', box: [30, 17, 38, 25], clusters: 1, per: [2, 3], spread: 1, gap: 1, seed: 5 },
  { ids: ['hf_cattails', 'mb_reeds', 'hf_river_rocks'], where: 'shore', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 6 },
  /* the Company Stores (north): wagons broke on the road in, and the cooks' fire is still ringed with stones */
  { ids: ['hf_broken_cart', 'hf_spilled_crates', 'hf_dropped_goods'], box: [22, 3, 40, 13], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 7 },
  { ids: ['hf_hask_campfire', 'hf_arrow_cart_side'], at: [[40, 8], [41, 9]] },
  /* the High Barrows and the Low Barrows: the officers' ground and the ranks', a helm on a stake over every one that was buried */
  { ids: ['hf_helm_grave', 'hf_helm_grave_old', 'hf_mud_dead_sword', 'hf_helm_grave'], box: [44, 22, 56, 37], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 4, seed: 9 },
  { ids: ['skull', 'bones', 'hf_helm_grave_old'], box: [6, 3, 21, 11], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 4, seed: 10 },
  /* the ground: leaf fall and ferns under the wood */
  { ids: ['mb_leaf_litter', 'mb_fern', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 9, seed: 11 },
]);
