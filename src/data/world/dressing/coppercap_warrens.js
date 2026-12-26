// src/data/world/dressing/coppercap_warrens.js — THE COPPERCAP WARRENS: goblins dig copper, and the pots on their heads are stolen. Rows read by ./dress.js.
// Lore (hunts.js): "Goblins dig copper here, and the pots on their heads are stolen."
// The floor's own wear (slabs, seeps, coal dust, straw, rock along the walls) is in the paint: tools/world-art/warrens-ground.mjs.
export default Object.freeze([
  /* the dig: what fell off the carts round every heap of ore, green stone where the water comes down the Copper Face */
  { ids: ['cw_ore_chips', 'cw_ore_spill'], near: { id: 'cw_ore_lumps', r: 3 }, where: 'floor', clusters: 5, per: [1, 2], spread: 2, gap: 4, seed: 1 },
  { ids: ['cw_green_rocks', 'cw_ore_chips'], box: [23, 3, 46, 15], where: 'edge', clusters: 5, per: [1, 2], spread: 2, gap: 5, seed: 2 },
  { ids: ['cw_rubble', 'cw_ore_chips'], where: 'wallrow', clusters: 7, per: [1, 2], spread: 2, gap: 6, seed: 3 },
  { ids: ['cw_puddle', 'cw_green_rocks'], where: 'shore', clusters: 4, per: [1, 2], spread: 2, gap: 5, seed: 4 },
  /* the loot: coins by the pots they stole, bones where the digging went wrong */
  { ids: ['coins_scattered', 'cw_pot_heap'], near: { id: 'cw_pot_stack_tall', r: 3 }, where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 3, seed: 6 },
  { ids: ['bones', 'cw_bone_heap', 'skull'], where: 'edge', clusters: 6, per: [1, 2], spread: 2, gap: 6, seed: 7 },
  { ids: ['hanging_chains'], where: 'wall', clusters: 4, per: [1, 1], spread: 1, gap: 9, seed: 8 },
  /* the goblins at home: a pick that broke on the vein, a rat supper on a pot lid */
  { id: 'cw_snapped_pick', near: { id: 'cw_ore_lumps', r: 3 }, where: 'floor', clusters: 2, per: [1, 1], spread: 1, gap: 6, seed: 22 },
  { id: 'cw_goblin_supper', where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 10, seed: 23 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['cw_torn_bedroll', 'cw_candle_stubs', 'cw_broken_cart', 'cw_bone_dice'], where: 'edge', clusters: 3, per: [1, 2], spread: 2, gap: 6, seed: 42 },
]);
