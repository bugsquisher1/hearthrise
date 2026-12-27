// src/data/grounds/pyre_field/map.js — THE PYRE FIELD's map row: what stands on it. Its walk is grid.js. Shape: src/data/grounds/shape.js.
import grid from './grid.js';
export default Object.freeze({
  id: grid.id,
  name: 'The Pyre Field',
  kind: 'hunt',
  hunts: Object.freeze(['pyre_field']),
  outdoor: true,
  light: 'day',
  ground: 'pyre_field_ground',
  legend: grid.legend,
  rows: grid.rows,
  blocks: grid.blocks,
  faces: Object.freeze([]),
  objects: Object.freeze([
    /* the Great Pyre, and the four braziers Krell's priests keep fed round it */
    { id: 'pf_great_pyre', x: 25, y: 16 }, { id: 'pf_brazier', x: 23, y: 15 }, { id: 'pf_brazier', x: 37, y: 15 }, { id: 'pf_brazier', x: 23, y: 21 }, { id: 'pf_brazier', x: 37, y: 21 },
    { id: 'pf_burnt_roll', x: 27, y: 14 }, { id: 'pf_dropped_censer', x: 36, y: 19 }, { id: 'bones', x: 30, y: 15 }, { id: 'skull', x: 33, y: 15 }, { id: 'bone_pile', x: 26, y: 21 },
    /* the pyres still alight, of all the ones on the field's own paint */
    { id: 'pf_pyre_fire', x: 4, y: 14 }, { id: 'pf_pyre_fire_turned', x: 18, y: 14 }, { id: 'pf_pyre_fire', x: 21, y: 14 }, { id: 'pf_pyre_fire', x: 29, y: 14 }, { id: 'pf_pyre_fire_turned', x: 36, y: 14 }, { id: 'pf_pyre_fire', x: 40, y: 14 }, { id: 'pf_pyre_fire', x: 54, y: 14 }, { id: 'pf_pyre_fire', x: 18, y: 28 }, { id: 'pf_pyre_fire', x: 32, y: 28 }, { id: 'pf_pyre_fire', x: 39, y: 28 }, { id: 'pf_pyre_fire_turned', x: 45, y: 28 }, { id: 'pf_pyre_fire', x: 54, y: 28 }, { id: 'pf_pyre_fire_turned', x: 41, y: 33 },
    /* the biers: who burns next, laid out in a row under the lower pyres */
    { id: 'pf_brazier', x: 13, y: 23 }, { id: 'pf_shroud_bier', x: 14, y: 24 }, { id: 'pf_shroud_bier', x: 16, y: 24 }, { id: 'pf_shroud_bier', x: 18, y: 24 }, { id: 'pf_shroud_bier', x: 15, y: 25 }, { id: 'pf_bier_half_burned', x: 17, y: 26 }, { id: 'pf_brazier', x: 19, y: 23 },
    { id: 'pf_shroud_pair', x: 20, y: 25 }, { id: 'pf_shroud_pair', x: 13, y: 26 },
    /* the carts that bring them, on the road in */
    { id: 'pf_death_cart', x: 24, y: 24 }, { id: 'pf_bone_ash_urn', x: 27, y: 23 }, { id: 'pf_urn_spilled', x: 24, y: 26 }, { id: 'pf_bone_ash_urn', x: 26, y: 26 },
    { id: 'cart_wheel', x: 25, y: 31 }, { id: 'pf_torch_stand', x: 26, y: 33 }, { id: 'pf_death_cart', x: 15, y: 36 }, { id: 'hf_wagon_tipped', x: 13, y: 35 }, { id: 'pf_shroud_pair', x: 14, y: 33 }, { id: 'bone_pile', x: 12, y: 33 }, { id: 'ma_burnt_ash', x: 36, y: 33 }, { id: 'pf_crawl_marks', x: 35, y: 36 },
    /* the woodyard: what the pyres are built from, cut and stacked in the corner the wind keeps clean */
    { id: 'ma_log_stack', x: 5, y: 4 }, { id: 'ma_log_stack', x: 6, y: 4 }, { id: 'pf_split_logs', x: 8, y: 4 }, { id: 'pf_chopping_block', x: 6, y: 6 }, { id: 'pf_kindling_bundle', x: 8, y: 6 }, { id: 'pf_kindling_heap', x: 10, y: 3 }, { id: 'pf_pitch_pot', x: 4, y: 8 }, { id: 'ma_log_stack', x: 18, y: 3 },
    { id: 'pf_oil_jar', x: 5, y: 9 }, { id: 'ma_burnt_ash', x: 4, y: 10 }, { id: 'ma_fire_rake', x: 9, y: 9 },
    /* where they rake the ash out, and what they find in it */
    { id: 'ma_ash_barrow', x: 23, y: 4 }, { id: 'pf_shovel_ash', x: 24, y: 5 }, { id: 'pf_ash_mound', x: 23, y: 6 }, { id: 'pf_pyre_collapsed', x: 22, y: 8 }, { id: 'pf_water_buckets', x: 23, y: 10 }, { id: 'pf_scorched_shield', x: 25, y: 9 },
    { id: 'pf_charred_stump', x: 37, y: 3 }, { id: 'pf_burnt_stakes', x: 52, y: 4 }, { id: 'bones', x: 51, y: 5 }, { id: 'ma_burnt_ash', x: 54, y: 11 },
    /* Hask's last stand: the ones who were still alive when the priests lit it */
    { id: 'ma_charred_stake', x: 40, y: 24 }, { id: 'pf_helm_in_ash', x: 40, y: 25 }, { id: 'pf_burnt_stakes', x: 39, y: 26 }, { id: 'pf_sword_in_ash', x: 40, y: 26 }, { id: 'pf_pyre_collapsed', x: 42, y: 26 }, { id: 'pf_scorched_banner', x: 41, y: 25 }, { id: 'pf_charred_shield', x: 38, y: 25 },
    { id: 'pf_burnt_stakes', x: 48, y: 16 }, { id: 'pf_charred_stump', x: 54, y: 20 }, { id: 'pf_crawl_marks', x: 55, y: 18 },
  ]),
  buildings: Object.freeze([]),
  /* the Great Pyre's own fire, over its coals */
  ambient: Object.freeze([{ id: 'pf_pyre_fire', x: 27, y: 20, lift: 60 }, { id: 'pf_pyre_fire_turned', x: 29, y: 20, lift: 74, dx: 14 }, { id: 'pf_pyre_fire', x: 32, y: 20, lift: 60 }]),
  /* the patrol loop, on the road in */
  path: Object.freeze([[27, 35], [32, 35], [32, 37], [27, 37]]),
  spawns: Object.freeze([
    [20, 31], [21, 32], [20, 33], [19, 32], [21, 31], [21, 33], [19, 33], [19, 31],
    [9, 19], [10, 20], [9, 21], [8, 20], [10, 19], [10, 21], [8, 21], [8, 19],
    [14, 6], [15, 7], [14, 8], [13, 7], [15, 6], [15, 8], [13, 8], [13, 6],
    [45, 6], [46, 7], [45, 8], [44, 7], [46, 6], [46, 8], [44, 8], [44, 6],
    [51, 20], [52, 21], [51, 22], [50, 21], [52, 20], [52, 22], [50, 22], [50, 20],
    [32, 23], [33, 24], [32, 25], [31, 24], [33, 23], [33, 25], [31, 25], [31, 23],
  ]),
  stations: Object.freeze({}),
  exits: Object.freeze([{ x: 29, y: 39, to: 'town_common' }]),
  start: Object.freeze([29, 38]),
  maskHash: '4d5ecae2',
});
