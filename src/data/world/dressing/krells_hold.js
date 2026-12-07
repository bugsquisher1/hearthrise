// src/data/world/dressing/krells_hold.js — KRELL'S HOLD: a lord's fortress, kept well on the walls and badly underfoot. Rows read by ./dress.js.
// Lore (krells_hold/pack.js): "Lord Krell lives here. His men guard the walls, and the officers he dug up out of the Muster Barrows guard the crypt."
export default Object.freeze([
  /* the courtyards: cracked flags and tracked mud, a garrison's worth of wear */
  { ids: ['cracked_flagstone', 'exposed_dirt'], where: 'floor', clusters: 26, per: [2, 4], spread: 3, gap: 6, seed: 1 },
  { id: 'cw_puddle', where: 'open', clusters: 8, per: [1, 2], spread: 2, gap: 8, seed: 2 },
  { ids: ['cw_rubble', 'corner_rubble'], where: 'wallrow', clusters: 12, per: [1, 2], spread: 2, gap: 6, seed: 3 },
  { ids: ['cw_rubble', 'corner_rubble'], where: 'corner', clusters: 8, per: [1, 1], spread: 1, gap: 8, seed: 4 },
  /* the crypt wing: the dug-up officers' bones */
  { ids: ['bones', 'skull', 'bone_pile'], box: [24, 2, 46, 14], where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 4, seed: 5 },
  /* the walls: banners between the arrow slits */
  { id: 'kh_banner_hung', where: 'wall', clusters: 10, per: [1, 1], spread: 1, gap: 9, seed: 6 },
]);
