// src/data/world/dressing/ash_gardens.js — THE ASH GARDENS: walled beds sown with the Pyre Field's ashes. Rows read by ./dress.js.
// Lore (ash_gardens/pack.js): the priests plant the ashes under Krell's Hold and what grows there grabs anyone who walks through. The
// standing pieces (the urns, the cold frames, the trellises, the thorn clumps) are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the south-west beds: the path in, and the ash spilled along it */
  { ids: ['ag_stepping_stones', 'ag_ash_spill', 'pf_ash_mound'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the middle beds round the ash heap: tipped loads and raked rings */
  { ids: ['ag_ash_spill', 'pf_ash_mound', 'pf_ash_ring'], box: [19, 17, 37, 35], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the east beds: someone the briars kept */
  { ids: ['ag_stepping_stones', 'bones', 'pf_charred_boots'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the north beds, where the Carriers set their baskets down */
  { ids: ['ag_ash_spill', 'ag_stepping_stones', 'pf_ash_mound'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 4 },
  /* the north-east beds: the Spitters' husks over old bones */
  { ids: ['bones', 'ag_ash_spill', 'square_decal_leaves_a'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Sister Marl's bed: the priests' censer, dropped where she took them */
  { ids: ['pf_dropped_censer', 'bone_pile', 'ag_stepping_stones'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 4, seed: 6 },
  /* the ground: dead leaves and moss under the growth */
  { ids: ['square_decal_leaves_a', 'square_decal_leaves_b', 'square_decal_moss_a'], where: 'edge', clusters: 4, per: [1, 2], spread: 2, gap: 8, seed: 7 },
]);
