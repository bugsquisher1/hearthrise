// src/data/world/dressing/pyre_field.js — THE PYRE FIELD: too many dead to bury, so Krell's priests burned them where they fell. Rows read by ./dress.js.
// Lore (pyre_field/pack.js): "There were too many of Hask's dead soldiers to bury, so Lord Krell's priests burned them here. They keep getting back up."
// Few pieces, in places that mean something, with the open ash left bare between them.
export default Object.freeze([
  /* the great pyre: black scorch in a ring round it, and the bones the fire could not take */
  { ids: ['cw_ore_stain', 'exposed_dirt'], near: { id: 'pf_great_pyre', r: 7 }, where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 6, seed: 1 },
  { ids: ['bones', 'skull', 'bone_pile'], near: { id: 'pf_great_pyre', r: 9 }, where: 'floor', clusters: 3, per: [2, 3], spread: 2, gap: 6, seed: 2 },
  /* the barricade lines: spent log stacks and the bones of those who held them */
  { ids: ['bones', 'skull', 'pebbles'], near: { id: 'ma_log_stack', r: 3 }, where: 'floor', clusters: 3, per: [1, 2], spread: 2, gap: 8, seed: 3 },
  /* a fallen camp in the north-west corner: shields, a helm heap and the pikes they dropped */
  { ids: ['hf_pikes_fallen', 'hf_banded_shield', 'hf_helm_heap'], box: [4, 4, 18, 11], where: 'floor', clusters: 1, per: [3, 4], spread: 3, gap: 1, seed: 4 },
  /* rubble where the thicket meets the ash */
  { ids: ['corner_rubble', 'pebbles'], where: 'edge', clusters: 2, per: [1, 2], spread: 2, gap: 14, seed: 5 },
]);
