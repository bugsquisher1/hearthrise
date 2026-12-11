// src/data/world/dressing/coppercap_warrens.js — THE COPPERCAP WARRENS: goblins dig copper, and the pots on their heads are stolen. Rows read by ./dress.js.
// Lore (hunts.js): "Goblins dig copper here, and the pots on their heads are stolen."
export default Object.freeze([
  /* the dig: ore stain and spent rock round every vein, tailings in the lanes */
  { ids: ['cw_ore_stain', 'cw_copper_vein_spent'], near: { id: 'cw_copper_vein', r: 3 }, where: 'floor', clusters: 5, per: [1, 2], spread: 2, gap: 4, seed: 1 },
  { ids: ['cw_rubble', 'corner_rubble'], where: 'wallrow', clusters: 12, per: [1, 3], spread: 2, gap: 5, seed: 2 },
  { ids: ['cw_rubble', 'cw_puddle'], where: 'lane', clusters: 6, per: [1, 2], spread: 3, gap: 6, seed: 3 },
  /* seep water gathers under the chasm's lip and the tunnel foots */
  { id: 'cw_puddle', where: 'shore', clusters: 8, per: [1, 3], spread: 2, gap: 5, seed: 4 },
  { ids: ['exposed_dirt', 'cracked_flagstone'], where: 'floor', clusters: 12, per: [2, 3], spread: 2, gap: 6, seed: 5 },
  /* the loot: coins by the pots they stole, bones where the digging went wrong */
  { ids: ['coins_scattered', 'pebbles'], near: { id: 'cw_copper_pots', r: 3 }, where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 3, seed: 6 },
  { ids: ['bones', 'skull', 'bone_pile'], where: 'edge', clusters: 6, per: [1, 2], spread: 2, gap: 6, seed: 7 },
  { ids: ['web', 'wall_chunk', 'hanging_chains'], where: 'wall', clusters: 8, per: [1, 1], spread: 1, gap: 6, seed: 8 },
  /* the goblins at home (lane/art-gen-1209-env): the pots they stole heaped by their hoard, a pick that broke on the vein, a rat supper on a pot lid */
  { id: 'cw_pot_heap', near: { id: 'cw_copper_pots', r: 4 }, where: 'floor', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 21 },
  { id: 'cw_snapped_pick', near: { id: 'cw_copper_vein', r: 3 }, where: 'floor', clusters: 2, per: [1, 1], spread: 1, gap: 6, seed: 22 },
  { id: 'cw_goblin_supper', where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 10, seed: 23 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['cw_ore_spill', 'cw_torn_bedroll', 'cw_candle_stubs', 'cw_broken_cart', 'cw_bone_dice'], where: 'open', clusters: 2, per: [1, 2], spread: 2, gap: 6, seed: 42 },
]);
