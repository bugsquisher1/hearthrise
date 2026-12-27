// src/data/world/dressing/sallow_moss.js — THE SALLOW MOSS: a company marched into the bog and the peat kept them.
// Rows read by ./dress.js. The standing pieces and the lights are the map row's own (src/data/grounds/sallow_moss/map.js); this lies at the foot of the banks.
export default Object.freeze([
  /* bog cotton, wherever it is too soft to stand */
  { ids: ['sm_cotton_tufts', 'sm_cotton_tufts', 'sm_cotton_tufts'], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 9, seed: 1 },
  /* what the peat gave back of the company */
  { ids: ['sm_sunk_helmet', 'sm_sunk_boots', 'sm_broken_pike'], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 9, seed: 2 },
  /* red cloth, tied to mark a way that moved */
  { ids: ['sm_red_cloth', 'sm_red_cloth', 'sm_cotton_tufts'], where: 'edge', clusters: 4, per: [2, 2], spread: 1, gap: 12, seed: 3 },
  /* and the ones the hags had first */
  { ids: ['bones', 'skull'], where: 'edge', clusters: 3, per: [2, 2], spread: 1, gap: 14, seed: 4 },
]);
