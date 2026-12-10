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
  /* Krell's priests at the burning (lane/art-gen-1209-env): a censer dropped by the great pyre, the roll of names half burnt, a dead man's boots */
  { id: 'pf_dropped_censer', near: { id: 'pf_great_pyre', r: 6 }, where: 'floor', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 21 },
  { id: 'pf_burnt_roll', near: { id: 'pf_great_pyre', r: 8 }, where: 'floor', clusters: 1, per: [1, 1], spread: 1, gap: 1, seed: 22 },
  { id: 'pf_charred_boots', where: 'open', clusters: 2, per: [1, 1], spread: 1, gap: 12, seed: 23 },
  /* the burning (lane/art-gen-1210b): ash rings where bodies burned, the priests' spent torches and oil, a scorched shield, marks where the dead crawled out */
  { ids: ['pf_ash_ring', 'pf_crawl_marks'], where: 'open', clusters: 5, per: [1, 2], spread: 2, gap: 8, seed: 31 },
  { ids: ['pf_spent_torch', 'pf_oil_jar', 'pf_scorched_shield'], where: 'floor', clusters: 5, per: [1, 1], spread: 1, gap: 9, seed: 32 },
]);
