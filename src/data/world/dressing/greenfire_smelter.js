// src/data/world/dressing/greenfire_smelter.js — THE GREENFIRE SMELTER: what a goblin smelting yard leaves lying about. Rows read by ./dress.js.
// Lore (greenfire_smelter/pack.js): the goblins melt the Warrens' copper here and burn anything that will burn. The furnaces, the crane, the sheds and the
// slag heaps are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the fire under the yard comes up through the cobbles beside the slag */
  { ids: ['gs_vent', 'gs_vent_low'], at: [[16, 20], [16, 21], [44, 23], [45, 24], [54, 22], [53, 23], [8, 24], [7, 25], [36, 8], [37, 7]] },
  /* the Coal Yard: coal off the carts, and what the goblins ate */
  { ids: ['gs_coal_spill', 'cw_goblin_supper', 'gs_coal_spill'], box: [3, 26, 17, 36], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 1 },
  /* the Ore Sheds: spilled ore and somewhere to sleep */
  { ids: ['cw_ore_spill', 'cw_goblin_bedroll', 'cw_ore_chips'], box: [3, 5, 17, 24], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 2 },
  /* Furnace Row: ash raked out of the mouths */
  { ids: ['gs_coal_spill', 'tower_ash_heap', 'square_decal_soot'], box: [21, 3, 38, 13], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 16 },
  /* the Casting Floor: copper scrap, and where a pour went wrong */
  { ids: ['cw_pot_heap', 'gs_scorch_mark', 'cw_ore_chips'], box: [43, 3, 57, 20], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 14 },
  /* the Slag Tip */
  { ids: ['gs_slag_spill', 'tower_ash_heap', 'gs_slag_spill'], box: [43, 21, 57, 36], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 5, seed: 5 },
  /* the Pit: the grate the Old Furnace broke on its way out */
  { ids: ['gs_fire_grate', 'gs_scorch_mark', 'gs_slag_spill'], box: [22, 27, 38, 37], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 5, seed: 6 },
  /* soot at the foot of every heap */
  { ids: ['square_decal_soot', 'gs_slag_spill'], where: 'edge', clusters: 4, per: [2, 2], spread: 1, gap: 8, seed: 7 },
]);
