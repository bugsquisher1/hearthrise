// src/data/world/dressing/the_slake.js — THE SLAKE: where the river slows and drops its copper, and the dead it carried from the Ford. Rows read by ./dress.js.
// Lore (the_slake/pack.js): "The river slows down here and drops its copper in the mud, along with the dead soldiers it carried down from Hask's Ford."
export default Object.freeze([
  /* the river's drop: wrack and reeds on every bank, driftwood */
  { ids: ['mb_reeds', 'mr_silt_stain_small'], where: 'shore', clusters: 12, per: [2, 3], spread: 2, gap: 4, seed: 1 },
  { id: 'mb_fallen_log', where: 'shore', clusters: 4, per: [1, 1], spread: 1, gap: 10, seed: 2 },
  /* the dead it carried: a pike and a shield every so often, bones in the silt */
  { ids: ['hf_helm_heap', 'hf_banded_shield', 'hf_pikes_fallen'], where: 'shore', clusters: 5, per: [1, 1], spread: 1, gap: 8, seed: 3 },
  { ids: ['bones', 'skull', 'bone_pile'], where: 'shore', clusters: 8, per: [1, 2], spread: 2, gap: 6, seed: 4 },
  { ids: ['square_decal_puddle_a', 'square_decal_puddle_b'], where: 'edge', clusters: 8, per: [1, 2], spread: 2, gap: 6, seed: 5 },
  /* wrack and the dead's gear on the open silt, away from the banks */
  { ids: ['mr_green_harness', 'mr_greened_shield', 'bones', 'pebbles'], where: 'open', clusters: 12, per: [1, 3], spread: 3, gap: 8, seed: 6 },
  { ids: ['square_decal_moss_a', 'mb_reeds', 'mr_silt_ripples'], where: 'floor', clusters: 12, per: [1, 3], spread: 2, gap: 6, seed: 7 },
]);
