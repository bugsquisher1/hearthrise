// src/data/world/dressing/the_saltings.js — THE SALTINGS: Krell's salt works, brine pans boiled on the Pyre Field's coals. Rows read by
// ./dress.js. Lore (the_saltings/pack.js): the priests boil brine in iron pans; the pockets are the pack's: the Cold Pans, the Boiling
// Shed, the Crust, the Spring, the Coal Stack and Ancel's Chapel. The standing pieces (the salt cones, the carts, the coal barrows, the
// drying racks, the lectern and the gull posts) are the map row's own; these are what lies on the ground.
export default Object.freeze([
  /* the Cold Pans: the settling pans, one cracked, the buckets that fill them */
  { ids: ['salt_pan_cracked', 'salt_brine_buckets', 'salt_pan_cracked'], box: [2, 25, 20, 36], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* the Boiling Shed: the boilers rake the pans and sack the salt */
  { ids: ['salt_rake', 'salt_sacks', 'salt_brine_buckets'], box: [21, 28, 38, 36], where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 5, seed: 2 },
  /* the Crust: the drying salt, raked and sacked, and what the gulls leave */
  { ids: ['salt_rake', 'salt_sacks', 'salt_pan_cracked', 'sl_heron_bones'], box: [39, 27, 57, 36], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 6, seed: 3 },
  /* the Spring: the brine comes up cold, carried off in buckets */
  { ids: ['salt_brine_buckets', 'salt_pan_cracked'], box: [25, 13, 38, 23], where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 6, seed: 4 },
  /* the Coal Stack: the Pyre Field's coals, raked up here to fire the pans */
  { ids: ['pf_ember_pile', 'pf_ash_mound', 'pf_ember_pile'], box: [40, 3, 58, 11], where: 'floor', clusters: 2, per: [2, 3], spread: 2, gap: 5, seed: 5 },
  /* Ancel's Chapel: the salt the priests keep back */
  { ids: ['salt_sacks', 'salt_brine_buckets'], box: [4, 3, 28, 10], where: 'floor', clusters: 1, per: [2, 3], spread: 2, gap: 4, seed: 6 },
  /* the ground: silt where the brine seeps, bird bones by the mud */
  { ids: ['mr_silt_stain', 'mr_silt_stain_small', 'sl_heron_bones'], where: 'edge', clusters: 4, per: [1, 2], spread: 2, gap: 8, seed: 7 },
]);
