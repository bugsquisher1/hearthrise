// src/data/world/dressing/millrace_sewer.js — THE SEWER'S DRESSING: the mill race run underground, its rats, and what the town threw down.
// Rows read by ./dress.js. Lore (hunts.js): "The mill race runs under town, and its rats follow the Rat King."
export default Object.freeze([
  /* the floor's wear: cracked flags in drifts, never one to a room */
  { ids: ['cracked_flagstone'], where: 'floor', clusters: 12, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  /* damp: the channel's banks are wet, and each outflow stains the floor under it */
  { ids: ['moss_puddle', 'sw_sludge_puddle'], where: 'shore', clusters: 9, per: [2, 3], spread: 2, gap: 4, seed: 2 },
  { id: 'sw_sludge_puddle', beneath: 'pipe_outflow', dy: 1 },
  { id: 'moss_puddle', beneath: 'pipe_outflow', dy: 2 },
  /* drains: a grate every few steps down a one-tile lane, the way water would be led off a corridor */
  { id: 'floor_grate', where: 'lane', clusters: 6, per: [2, 3], spread: 3, gap: 6, seed: 3 },
  { id: 'sw_broken_grate', where: 'lane', clusters: 3, per: [1, 1], spread: 1, gap: 9, seed: 4 },
  /* fallen wall: rubble and cracked masonry heaped at the foot of the walls and in the corners */
  { ids: ['sw_rubble', 'sw_cracked_wall', 'corner_rubble'], where: 'wallrow', clusters: 9, per: [1, 2], spread: 2, gap: 5, seed: 5 },
  { ids: ['sw_rubble', 'corner_rubble'], where: 'corner', clusters: 4, per: [1, 1], spread: 1, gap: 7, seed: 6 },
  /* the rats' leavings: bones around every nest */
  { ids: ['bones', 'sw_bone_pile'], near: { id: 'rat_nest', r: 3 }, where: 'floor', clusters: 5, per: [2, 3], spread: 2, gap: 3, seed: 7 },
  { id: 'sw_rat_trap', near: { id: 'rat_nest', r: 6 }, where: 'edge', clusters: 2, per: [1, 1], spread: 1, gap: 8, seed: 8 },
  /* what the town threw down the race: sacks and rotten barrels by the old barrels, a cart in the water's edge, a ladder that went nowhere */
  { ids: ['sw_sack_pile', 'sw_rotten_barrel'], near: { id: 'barrels', r: 3 }, where: 'floor', clusters: 4, per: [1, 2], spread: 2, gap: 3, seed: 9 },
  { id: 'sw_drowned_cart', where: 'shore', clusters: 2, per: [1, 1], spread: 1, gap: 14, seed: 10 },
  { id: 'sw_ladder_broken', where: 'wallrow', clusters: 2, per: [1, 1], spread: 1, gap: 14, seed: 11 },
  { id: 'sw_fallen_sign', where: 'edge', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 12, box: [3, 18, 19, 23] },
  /* the walls: chains, a broken outflow, a block that fell out of the course */
  { ids: ['hanging_chains', 'wall_chunk', 'pipe_outflow'], where: 'wall', clusters: 8, per: [1, 1], spread: 1, gap: 6, seed: 13 },
  /* who works and dies down here (lane/art-gen-1209-env): a kobold tosher's sieve at the water, bat leavings in the corners, a rat the spiders wrapped */
  { id: 'sw_tosher_sieve', where: 'shore', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 21 },
  { id: 'sw_bat_guano', where: 'corner', clusters: 3, per: [1, 1], spread: 1, gap: 9, seed: 22 },
  { id: 'sw_webbed_rat', where: 'edge', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 23 },
  /* the leavings of who came before (lane/art-gen-1210b, p2) */
  { ids: ['sw_rat_bones', 'sw_lost_coins', 'sw_sludge_pool', 'sw_bent_grate', 'sw_tosher_boot'], where: 'open', clusters: 1, per: [1, 2], spread: 2, gap: 6, seed: 41 },
]);
