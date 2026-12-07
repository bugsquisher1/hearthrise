// src/data/world/dressing/pyre_field.js — THE PYRE FIELD: too many dead to bury, so Krell's priests burned them where they fell. Rows read by ./dress.js.
// Lore (pyre_field/pack.js): "There were too many of Hask's dead soldiers to bury, so Lord Krell's priests burned them here. They keep getting back up."
export default Object.freeze([
  /* scorch: black rings and blasted earth, thickest round the great pyre */
  { ids: ['cw_ore_stain', 'exposed_dirt'], near: { id: 'pf_great_pyre', r: 12 }, where: 'floor', clusters: 12, per: [2, 3], spread: 2, gap: 4, seed: 1 },
  { ids: ['cw_ore_stain', 'exposed_dirt'], where: 'open', clusters: 14, per: [1, 3], spread: 2, gap: 6, seed: 2 },
  /* what the fire left of a company: helms and shield bosses in the ash, pikes down where they fell */
  { ids: ['hf_helm_heap', 'hf_banded_shield', 'hf_pikes_fallen'], where: 'open', clusters: 8, per: [1, 2], spread: 3, gap: 7, seed: 3 },
  { ids: ['bones', 'skull', 'bone_pile'], where: 'floor', clusters: 12, per: [2, 3], spread: 2, gap: 5, seed: 4 },
  { ids: ['corner_rubble', 'pebbles'], where: 'edge', clusters: 8, per: [1, 2], spread: 2, gap: 6, seed: 5 },
]);
