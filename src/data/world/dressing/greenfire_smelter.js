// src/data/world/dressing/greenfire_smelter.js — THE GREENFIRE SMELTER: what a goblin smelting yard leaves lying about. Rows read by ./dress.js.
// Lore (greenfire_smelter/pack.js): the goblins melt the Warrens' copper here and burn anything that will burn. The furnaces, the crane, the sheds and the
// slag heaps are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the Coal Yard: coal off the carts, and what the goblins ate */
  { ids: ['lk_coal_heap', 'cw_goblin_supper', 'square_decal_soot'], box: [3, 26, 17, 36], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the Ore Sheds: spilled ore and somewhere to sleep */
  { ids: ['cw_ore_spill', 'cw_goblin_bedroll', 'cw_pot_heap'], box: [3, 5, 17, 24], where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 6, seed: 2 },
  /* Furnace Row: ash raked out of the mouths */
  { ids: ['tower_ash_heap', 'tower_cinders_pile', 'square_decal_soot', 'lk_broken_kiln_door'], box: [21, 3, 38, 13], where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 5, seed: 3 },
  /* the Casting Floor: copper scrap, and where a pour went wrong */
  { ids: ['cw_pot_heap', 'tower_scorch_mark', 'cw_ore_spill'], box: [43, 3, 57, 20], where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 6, seed: 4 },
  /* the Slag Tip */
  { ids: ['tower_ash_heap', 'tower_cinders_pile', 'tower_scorch_mark'], box: [43, 21, 57, 36], where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 5, seed: 5 },
  /* the Pit: the grate the Old Furnace broke on its way out */
  { ids: ['gs_fire_grate', 'tower_scorch_mark', 'tower_cinders_pile'], box: [22, 27, 38, 37], where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 5, seed: 6 },
  /* soot at the foot of every heap */
  { ids: ['square_decal_soot', 'tower_cinders_pile'], where: 'edge', clusters: 6, per: [1, 2], spread: 2, gap: 7, seed: 7 },
]);
