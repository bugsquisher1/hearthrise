// src/data/world/dressing/quickthorn_maze.js — QUICKTHORN MAZE: what the visitors dropped, and what the gardener left. Rows read by ./dress.js.
// Lore (quickthorn_maze/pack.js): people paid a penny to walk this maze, and the ones who were inside the day the hedges woke never got out. The
// arches, benches, urns and the fountain are the map row's own; these are what lies on the ground.
// The lawns, the raked gravel, the ash under the roots and the leaves off the hedges are in the paint: tools/world-art/maze-ground.mjs.
// The middle of every court is left bare, so nothing on the ground is mistaken for loot or for a body in a fight.
export default Object.freeze([
  /* the way in from the gate: a morning out, dropped */
  { ids: ['tc_lost_hat', 'mb_forager_basket', 'bones'], box: [2, 22, 21, 36], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 6, seed: 1 },
  /* the Rose Walk and the Sundial Court: the gardener's tools, where she put them down */
  { ids: ['wk_dropped_scythe', 'mu_left_shovel', 'square_decal_leaves_a'], box: [2, 2, 57, 13], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 9, seed: 3 },
  /* the walks nobody walks out of: what the hedges grew over */
  { ids: ['mg_vined_bones', 'bones', 'square_decal_moss_a'], box: [22, 10, 57, 36], where: 'edge', clusters: 6, per: [2, 3], spread: 1, gap: 7, seed: 4 },
  /* clippings under the hedges */
  { ids: ['square_decal_leaves_a', 'square_decal_leaves_b', 'square_decal_tuft_a'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 6, seed: 5 },
]);
