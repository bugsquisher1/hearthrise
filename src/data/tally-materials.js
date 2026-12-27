// src/data/tally-materials.js — WHAT TAMSIN GIVES ONCE A GROUND'S PIECES ARE ALL GIVEN OR WORN: per task (src/data/tally-tasks.js), in turn.
// The server pays from hr_tally_materials, generated from here by tools/gen-tally-tasks.mjs, and the board's answer names what it will pay, so no
// client module reads this file (lane/qa12-design: it stood on the town's boot path). Why each is what it is: tally-tasks.js, above its row.
//
// PURE ESM. Data.
import { TALLY_TASKS } from './tally-tasks.js';

export const TALLY_MATERIALS = Object.freeze({
  cellar_giant_rats: [{ item: 'copper_ore', qty: 4 }, { item: 'silk_thread', qty: 1 }],
  thicket_gray_whelps: [{ item: 'bones', qty: 4 }, { item: 'copper_ore', qty: 2 }],
  thicket_briarcoats: [{ item: 'wolf_pelt', qty: 2 }, { item: 'bones', qty: 8 }],
  thicket_gray_wolves: [{ item: 'wolf_pelt', qty: 1 }, { item: 'bones', qty: 6 }],
  wickstead_turncoats: [{ item: 'silk_thread', qty: 4 }, { item: 'wolf_pelt', qty: 6 }],
  sewer_rat_king: [{ item: 'silk_thread', qty: 3 }, { item: 'copper_ore', qty: 8 }, { item: 'bone_chips', qty: 3 }],
  glade_poachers: [{ item: 'magic_essence', qty: 2 }, { item: 'bone_chips', qty: 4 }, { item: 'copper_ore', qty: 4 }],
  warrens_goblin_diggers: [{ item: 'copper_ore', qty: 8 }, { item: 'coal', qty: 4 }, { item: 'iron_ore', qty: 3 }],
  ford_fordsunk: [{ item: 'grave_dust', qty: 6 }, { item: 'bone_chips', qty: 8 }, { item: 'big_bones', qty: 6 }],
  slake_mudlarks: [{ item: 'grave_dust', qty: 8 }, { item: 'coal', qty: 8 }, { item: 'copper_ore', qty: 10 }],
  barrows_barrow_knights: [{ item: 'grave_dust', qty: 10 }, { item: 'big_bones', qty: 8 }, { item: 'bone_chips', qty: 10 }],
  pyre_stokers: [{ item: 'grave_dust', qty: 12 }, { item: 'coal', qty: 12 }, { item: 'big_bones', qty: 10 }],
  /* THE DAILY BOARD'S NINE (2026-12-22): goods a bench or Temper takes, never a part that only sells (catalogue-coherence C18b).
     Tempering Salts from the Glade up (Temper opens at Level 15) */
  wickstead_barn_spiders: [{ item: 'silk_thread', qty: 4 }, { item: 'copper_ore', qty: 8 }],
  wickstead_orchard_boars: [{ item: 'wolf_pelt', qty: 6 }, { item: 'bones', qty: 8 }],
  glade_walking_vines: [{ item: 'mosslight_tendril', qty: 5 }, { item: 'temper_salts', qty: 3 }],
  glade_brook_bears: [{ item: 'bear_pelt', qty: 4 }, { item: 'temper_salts', qty: 3 }],
  bellstone_deserters: [{ item: 'temper_salts', qty: 3 }, { item: 'wolf_pelt', qty: 6 }],
  bellstone_bowmen: [{ item: 'temper_salts', qty: 3 }, { item: 'wolf_pelt', qty: 6 }],
  bellstone_pit_drowned: [{ item: 'temper_salts', qty: 3 }, { item: 'grave_dust', qty: 6 }],
  warrens_goblin_skulkers: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'iron_ore', qty: 6 }],
  warrens_foremen: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'coal', qty: 8 }],
  /* THE NINETEEN (2026-12-27): the Tempering Salts of the gear worn there, then a good the ground drops that a bench or Temper takes */
  quickthorn_visitors: [{ item: 'silk_thread', qty: 4 }, { item: 'temper_salts', qty: 3 }],
  quickthorn_rosehips: [{ item: 'magic_essence', qty: 2 }, { item: 'temper_salts', qty: 3 }],
  quickthorn_topiary_bulls: [{ item: 'magic_essence', qty: 2 }, { item: 'temper_salts', qty: 3 }],
  smelter_slaglings: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'copper_ore', qty: 8 }],
  smelter_goblin_coalers: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'coal', qty: 8 }],
  smelter_turncoats: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'iron_ore', qty: 6 }],
  icehouse_ice_blocks: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'magic_essence', qty: 3 }],
  icehouse_ice_cutters: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'bone_chips', qty: 8 }],
  icehouse_frozen_pikemen: [{ item: 'fine_temper_salts', qty: 3 }, { item: 'iron_ore', qty: 8 }],
  fell_ogre_buckers: [{ item: 'mithril_temper_salts', qty: 3 }, { item: 'big_bones', qty: 8 }],
  fell_ogre_hurlers: [{ item: 'mithril_temper_salts', qty: 3 }, { item: 'coal', qty: 10 }],
  fell_camp_boars: [{ item: 'mithril_temper_salts', qty: 3 }, { item: 'bones', qty: 10 }],
  ash_sowers: [{ item: 'rune_temper_salts', qty: 3 }, { item: 'grave_dust', qty: 14 }],
  tanyards_hide_slingers: [{ item: 'ember_temper_salts', qty: 3 }, { item: 'coal', qty: 14 }],
  kilns_quicklime_wights: [{ item: 'ember_temper_salts', qty: 3 }, { item: 'grave_dust', qty: 14 }],
  moss_hags: [{ item: 'ember_temper_salts', qty: 3 }, { item: 'magic_essence', qty: 6 }],
  delvings_kobold_lampers: [{ item: 'ember_temper_salts', qty: 3 }, { item: 'coal', qty: 14 }],
  charwood_dead_colliers: [{ item: 'ember_temper_salts', qty: 3 }, { item: 'coal', qty: 14 }],
  gallowgate_body_takers: [{ item: 'ember_temper_salts', qty: 3 }, { item: 'grave_dust', qty: 14 }],
  hold_gatekeepers: [{ item: 'grave_dust', qty: 14 }, { item: 'coal', qty: 14 }, { item: 'rune_ore', qty: 6 }],
});

/** The task rows with their materials: what the generator and the checks read. */
export const tallyRows = (tasks = TALLY_TASKS) => tasks.map((t) => Object.freeze({ ...t, materials: Object.freeze(TALLY_MATERIALS[t.id].map((m) => Object.freeze({ ...m }))) }));
