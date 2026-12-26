// src/data/world/dressing/the_slake.js — THE SLAKE: where the river slows and drops its copper, and the dead it carried from the Ford. Rows read by ./dress.js.
// Lore (the_slake/pack.js): "The river slows down here and drops its copper in the mud, along with the dead soldiers it carried down from Hask's Ford."
export default Object.freeze([
  /* what the banks grow: reeds gone to straw */
  { ids: ['sl_straw_reeds_low'], where: 'shore', clusters: 6, per: [2, 2], spread: 1, gap: 6, seed: 1 },
  /* the dead the river carried down, in the mud along the banks and under the reeds */
  { ids: ['sl_mud_dead', 'sl_mud_dead_sword'], where: 'edge', clusters: 3, per: [2, 2], spread: 2, gap: 9, seed: 3 },
  { ids: ['hf_banded_shield', 'mr_greened_shield', 'mr_green_harness'], where: 'edge', clusters: 3, per: [2, 3], spread: 2, gap: 9, seed: 6 },
  /* what the mudlarks dig for, and what they leave */
  { ids: ['sl_mudlark_basket', 'sl_greened_helm', 'sl_mud_helm'], where: 'shore', clusters: 2, per: [2, 2], spread: 1, gap: 14, seed: 21 },
  { ids: ['sl_eel_trap', 'sl_sunk_oar', 'sl_rotten_rope'], where: 'shore', clusters: 2, per: [2, 2], spread: 1, gap: 12, seed: 41 },
]);
