// src/data/world/dressing/gallowgate.js — GALLOWGATE: the body-takers dig at night and drag what they find to the Shaft Head.
// Rows read by ./dress.js; the boxes are the pack's pockets (src/data/grounds/gallowgate/pack.js). The standing pieces are the map row's own.
export default Object.freeze([
  /* the Shaft Head: prints that come up out of the ground */
  { ids: ['gg_footprints', 'gg_rope_coil', 'gg_footprints'], box: [3, 25, 18, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 1 },
  /* the Grave Rows: turned earth and a left shovel */
  { ids: ['mu_dug_earth', 'mu_left_shovel', 'gg_footprints'], box: [19, 25, 37, 35], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the Kennels: torn shrouds and old bones */
  { ids: ['mu_torn_shroud', 'bones', 'gg_rope_coil'], box: [40, 23, 56, 37], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 3 },
  /* the Body Carts: a lid that fell off on the road */
  { ids: ['mu_coffin_lid', 'mu_torn_shroud', 'gg_footprints'], box: [22, 3, 38, 15], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  /* the Gibbet Mound: rope cut down and feathers under it */
  { ids: ['gg_rope_coil', 'mg_crow_feathers', 'bones'], box: [40, 3, 57, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* the Hangman's Crossroads */
  { ids: ['gg_rope_coil', 'skull', 'mu_dug_earth'], box: [6, 4, 20, 11], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 5, seed: 6 },
  /* the ground: what gathers against the bank */
  { ids: ['square_decal_tuft_a', 'square_decal_leaves_b', 'mg_crow_feathers'], where: 'edge', clusters: 4, per: [2, 3], spread: 2, gap: 8, seed: 7 },
]);
