// src/data/world/dressing/mill_cellar.js — THE MILL CELLAR: damp, small, and full of what the mill spilled. Rows read by ./dress.js.
// Lore (hunts.js): "Rats, slimes and wasps live in the damp cellar under the mill."
export default Object.freeze([
  { ids: ['cracked_flagstone', 'exposed_dirt'], where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 4, seed: 1 },
  { ids: ['straw', 'grain_spill'], near: { id: 'sack_pile', r: 4 }, where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 4, seed: 2 },
  { ids: ['bones', 'bone_pile', 'pebbles'], where: 'edge', clusters: 3, per: [1, 2], spread: 1, gap: 4, seed: 3 },
  { ids: ['web', 'herbs_hanging'], where: 'wall', clusters: 3, per: [1, 1], spread: 1, gap: 4, seed: 4 },
  /* the cellar's three tenants (lane/art-gen-1209-env): a slime that ate a boot, rats in the flour, the miller's traps and crates they beat */
  { id: 'mc_slime_boot', where: 'floor', clusters: 1, per: [1, 1], spread: 1, gap: 5, seed: 21 },
  { id: 'mc_flour_trail', near: { id: 'sack_pile', r: 5 }, where: 'floor', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 23 },
  { id: 'mc_sprung_mousetrap', where: 'edge', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 22 },
  { id: 'mc_chewed_crate', where: 'edge', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 24 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['mc_burst_sack', 'mc_slime_trail', 'mc_rat_nest', 'mc_dropped_sieve', 'mc_broken_lamp'], where: 'open', clusters: 1, per: [1, 1], spread: 2, gap: 6, seed: 41 },
]);
