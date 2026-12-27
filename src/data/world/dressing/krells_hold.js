// src/data/world/dressing/krells_hold.js — KRELL'S HOLD: a lord's fortress, kept well on the walls and badly underfoot. Rows read by ./dress.js.
// Lore (krells_hold/pack.js): "Lord Krell lives here. His men guard the walls, and the officers he dug up out of the Muster Barrows guard the crypt."
export default Object.freeze([
  /* the crypt wing: the dug-up officers' bones, along its walls */
  { ids: ['bones', 'skull', 'bone_pile'], box: [24, 2, 46, 14], where: 'edge', clusters: 2, per: [2, 3], spread: 1, gap: 5, seed: 5 },
  /* the garrison off watch: supper, dice and wine left at the foot of a wall */
  { ids: ['kh_ration_bowl', 'kh_dice_cup', 'kh_spilled_wine'], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 12, seed: 31 },
  /* and what they dropped when they were called back to it */
  { ids: ['kh_dropped_helm', 'kh_dropped_halberd', 'kh_broken_crossbow', 'kh_key_ring'], where: 'wallrow', clusters: 3, per: [2, 3], spread: 1, gap: 10, seed: 32 },
]);
