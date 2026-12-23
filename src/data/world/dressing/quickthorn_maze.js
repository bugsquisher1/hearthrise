// src/data/world/dressing/quickthorn_maze.js — QUICKTHORN MAZE: what the visitors dropped, and what the gardener left. Rows read by ./dress.js.
// Lore (quickthorn_maze/pack.js): people paid a penny to walk this maze, and the ones who were inside the day the hedges woke never got out. The
// arches, benches, urns and the fountain are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the Gate Lawn: a morning out, dropped at the gate */
  { ids: ['tc_lost_hat', 'tc_child_toys', 'mb_forager_basket', 'square_decal_leaves_a'], box: [2, 14, 15, 24], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the west walks: people who looked for the gate */
  { ids: ['bones', 'tc_lost_hat', 'square_decal_leaves_b'], box: [2, 25, 21, 36], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 7, seed: 2 },
  /* the Rose Walk and the Sundial Court: the gardener's tools, where she put them down */
  { ids: ['wk_dropped_scythe', 'mu_left_shovel', 'wk_spilled_pail', 'square_decal_leaves_a'], box: [5, 2, 54, 9], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 8, seed: 3 },
  /* the east walks and the Fountain: what the hedges grew over */
  { ids: ['mg_vined_bones', 'bones', 'square_decal_moss_a'], box: [42, 14, 57, 36], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 6, seed: 4 },
  /* clippings under the hedges */
  { ids: ['square_decal_leaves_a', 'square_decal_leaves_b', 'square_decal_tuft_a', 'square_decal_tuft_b'], where: 'edge', clusters: 8, per: [2, 3], spread: 2, gap: 6, seed: 5 },
]);
