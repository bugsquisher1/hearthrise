// src/data/world/dressing/meadowbrook_thicket.js — THE MEADOWBROOK THICKET: wolf country along the brook. Rows read by ./dress.js.
// Lore (hunts.js): "Gray wolves den in the thicket along the brook."
export default Object.freeze([
  /* the wood's floor: leaf fall and moss at its edge (the leaves of the floors themselves are in the paint) */
  { ids: ['square_decal_leaves_a', 'square_decal_leaves_b', 'square_decal_moss_a', 'square_decal_moss_b'], where: 'edge', clusters: 8, per: [2, 3], spread: 1, gap: 6, seed: 2 },
  { ids: ['th_bracken', 'th_toadstools', 'mb_fern'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 6, seed: 5 },
  /* wolf sign: bones round the den and a trail of them along the lanes */
  { ids: ['bone_pile', 'skull', 'bones'], near: { id: 'th_den', r: 5 }, where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 3, seed: 6 },
  { ids: ['bones', 'skull'], where: 'lane', clusters: 2, per: [1, 1], spread: 1, gap: 10, seed: 7 },
  /* the poacher who came for the wolves (lane/art-gen-1209-env): his cold fire, and by the den his torn cloak, the deer the pack took and their tracks */
  { id: 'mb_poacher_fire', where: 'edge', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 21 },
  { id: 'mb_torn_cloak', near: { id: 'th_den', r: 8 }, where: 'edge', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 22 },
  { id: 'mb_gnawed_haunch', near: { id: 'th_den', r: 5 }, where: 'edge', clusters: 2, per: [1, 1], spread: 1, gap: 3, seed: 23 },
  { id: 'mb_wolf_tracks', near: { id: 'th_den', r: 9 }, where: 'edge', clusters: 3, per: [1, 1], spread: 1, gap: 8, seed: 24 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['mb_boar_wallow', 'mb_snapped_bow', 'mb_wolf_kill', 'mb_spilled_quiver', 'mb_fallen_nest'], where: 'edge', clusters: 1, per: [1, 2], spread: 2, gap: 6, seed: 41 },
]);
