// src/data/world/dressing/krells_hold.js — KRELL'S HOLD: a lord's fortress, kept well on the walls and badly underfoot. Rows read by ./dress.js.
// Lore (krells_hold/pack.js): "Lord Krell lives here. His men guard the walls, and the officers he dug up out of the Muster Barrows guard the crypt."
export default Object.freeze([
  /* the courtyards: cracked flags and tracked mud, a garrison's worth of wear */
  { ids: ['cracked_flagstone', 'exposed_dirt'], where: 'floor', clusters: 11, per: [2, 4], spread: 3, gap: 6, seed: 1 },
  { id: 'cw_puddle', where: 'open', clusters: 4, per: [1, 2], spread: 2, gap: 8, seed: 2 },
  { ids: ['cw_rubble', 'corner_rubble'], where: 'wallrow', clusters: 6, per: [1, 2], spread: 2, gap: 6, seed: 3 },
  { ids: ['cw_rubble', 'corner_rubble'], where: 'corner', clusters: 4, per: [1, 1], spread: 1, gap: 8, seed: 4 },
  /* the crypt wing: the dug-up officers' bones */
  { ids: ['bones', 'skull', 'bone_pile'], box: [24, 2, 46, 14], where: 'floor', clusters: 2, per: [1, 2], spread: 2, gap: 4, seed: 5 },
  /* the walls: banners between the arrow slits */
  { id: 'kh_banner_hung', where: 'wall', clusters: 5, per: [1, 1], spread: 1, gap: 9, seed: 6 },
  /* the garrison off watch (lane/art-gen-1209-env): a ration bowl dropped in the yard, a halberd left against the wall */
  { id: 'kh_ration_bowl', where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 21 },
  { id: 'kh_dropped_halberd', where: 'wallrow', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 22 },
  /* the garrison off watch, more of it (lane/art-gen-1210b): dice and wine in the yard, a helm, a snapped crossbow and the keys under the walls */
  { ids: ['kh_dice_cup', 'kh_spilled_wine'], where: 'open', clusters: 4, per: [1, 1], spread: 1, gap: 10, seed: 31 },
  { ids: ['kh_dropped_helm', 'kh_broken_crossbow', 'kh_key_ring'], where: 'wallrow', clusters: 5, per: [1, 1], spread: 1, gap: 9, seed: 32 },
]);
