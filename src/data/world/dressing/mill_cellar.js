// src/data/world/dressing/mill_cellar.js — THE MILL CELLAR: damp, small, and full of what the mill spilled. Rows read by ./dress.js.
// Lore (hunts.js): "Rats, slimes and wasps live in the damp cellar under the mill."
export default Object.freeze([
  { ids: ['cracked_flagstone', 'exposed_dirt'], where: 'floor', clusters: 4, per: [1, 2], spread: 2, gap: 4, seed: 1 },
  { ids: ['straw', 'grain_spill'], near: { id: 'sack_pile', r: 4 }, where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 4, seed: 2 },
  { ids: ['bones', 'bone_pile', 'pebbles'], where: 'edge', clusters: 3, per: [1, 2], spread: 1, gap: 4, seed: 3 },
  { ids: ['web', 'herbs_hanging'], where: 'wall', clusters: 3, per: [1, 1], spread: 1, gap: 4, seed: 4 },
]);
