// src/data/world/dressing/sallow_moss.js — THE SALLOW MOSS: a company marched into the bog and the peat kept them.
// Rows read by ./dress.js; the boxes are the pack's pockets (src/data/grounds/sallow_moss/pack.js). The standing pieces are the map row's own.
export default Object.freeze([
  /* the turf banks: cotton over the cuttings */
  { ids: ['sm_cotton_tufts', 'square_decal_puddle_a', 'sm_cotton_tufts'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the drowned company: helmets and boots the peat gave back */
  { ids: ['sm_sunk_helmet', 'sm_sunk_boots', 'sm_broken_pike'], box: [19, 25, 37, 35], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the lights' pools: red cloth tied to mark a way that moved */
  { ids: ['sm_red_cloth', 'square_decal_puddle_b', 'sm_cotton_tufts'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  /* the hags' digging: boots without their soldiers */
  { ids: ['sm_sunk_boots', 'bones', 'sm_red_cloth'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the oak roots: a pike line that went down standing */
  { ids: ['sm_broken_pike', 'sm_cotton_tufts', 'sm_sunk_helmet'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Old Sallow's stone */
  { ids: ['sm_red_cloth', 'skull', 'sm_cotton_tufts'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  /* the ground: what gathers against the bank */
  { ids: ['square_decal_moss_a', 'square_decal_moss_b', 'sm_cotton_tufts'], where: 'edge', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 7 },
]);
