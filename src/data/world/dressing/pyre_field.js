// src/data/world/dressing/pyre_field.js — THE PYRE FIELD: too many dead to bury, so Krell's priests burned them where they fell. Rows read by ./dress.js.
// Lore (pyre_field/pack.js): "There were too many of Hask's dead soldiers to bury, so Lord Krell's priests burned them here. They keep getting back up."
// The ash stays bare where the fights are; what the fire left lies at the foot of the pyres and along the wood.
export default Object.freeze([
  /* the Great Pyre: the bones the fire could not take */
  { ids: ['bones', 'skull'], near: { id: 'pf_great_pyre', r: 8 }, where: 'floor', clusters: 2, per: [2, 3], spread: 1, gap: 7, seed: 1 },
  /* the pyre rows' feet: raked cinders, a beam that rolled off, a helm the fire was not hot enough for */
  { ids: ['pf_charred_beam', 'pf_ember_pile', 'pf_ash_mound'], where: 'edge', clusters: 7, per: [2, 3], spread: 1, gap: 9, seed: 11 },
  { ids: ['pf_ash_ring', 'pf_cinder_ring', 'bones'], where: 'edge', clusters: 4, per: [2, 3], spread: 1, gap: 11, seed: 12 },
  /* what they wore and carried, thrown on the heap: the camp's own corner, then by the wood */
  { ids: ['hf_pikes_fallen', 'hf_banded_shield', 'hf_helm_heap'], box: [40, 3, 16, 10], where: 'edge', clusters: 1, per: [2, 3], spread: 1, gap: 8, seed: 4 },
  { ids: ['pf_spent_torch', 'pf_oil_jar', 'pf_charred_boots'], where: 'edge', clusters: 3, per: [2, 3], spread: 1, gap: 12, seed: 32 },
  /* the ones who got up again */
  { ids: ['pf_crawl_marks', 'pf_charred_boots'], box: [3, 15, 20, 11], where: 'edge', clusters: 1, per: [2, 2], spread: 1, gap: 8, seed: 31 },
]);
