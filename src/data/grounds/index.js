// ════════════════════════════════════════════════════════════════════════
// src/data/grounds/index.js — EVERY GROUND PACK, ONE IMPORT AND ONE ROW EACH (lane/b-ground-pack). Nothing globs: a pack is
// served only once it is named here. Written by `node tools/pack.mjs new <id>` (and checked by tests/ground-pack.mjs):
// the rows are in id order, so two lanes adding two packs merge as two lines.
//
// The data files fold these in (hunts.js, hunt-grounds.js, monsters.js, items.js, item-descriptions.js, world/maps/index.js,
// balance-sheet.js); see ./shape.js for a pack's shape.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
/* pack imports (tools/pack.mjs index) */
import pack_ash_gardens from './ash_gardens/pack.js';
import pack_bellstone_cut from './bellstone_cut/pack.js';
import pack_carters_rest from './carters_rest/pack.js';
import pack_charwood from './charwood/pack.js';
import pack_cobalt_delvings from './cobalt_delvings/pack.js';
import pack_fx_coppercap_warrens from './fx_coppercap_warrens/pack.js';
import pack_fx_meadowbrook_thicket from './fx_meadowbrook_thicket/pack.js';
import pack_fx_mill_cellar from './fx_mill_cellar/pack.js';
import pack_fx_millrace_sewer from './fx_millrace_sewer/pack.js';
import pack_fx_mosslight_glade from './fx_mosslight_glade/pack.js';
import pack_fx_wickstead from './fx_wickstead/pack.js';
import pack_gallowgate from './gallowgate/pack.js';
import pack_greenfire_smelter from './greenfire_smelter/pack.js';
import pack_hasks_ford from './hasks_ford/pack.js';
import pack_hobbs_fell from './hobbs_fell/pack.js';
import pack_krells_hold from './krells_hold/pack.js';
import pack_lime_kilns from './lime_kilns/pack.js';
import pack_muster_barrows from './muster_barrows/pack.js';
import pack_ox_road from './ox_road/pack.js';
import pack_pyre_field from './pyre_field/pack.js';
import pack_quickthorn_maze from './quickthorn_maze/pack.js';
import pack_sallow_moss from './sallow_moss/pack.js';
import pack_the_icehouse from './the_icehouse/pack.js';
import pack_the_saltings from './the_saltings/pack.js';
import pack_the_slake from './the_slake/pack.js';
import pack_the_tanyards from './the_tanyards/pack.js';
import pack_unmarked_catacombs from './unmarked_catacombs/pack.js';
import pack_wyvern_roost from './wyvern_roost/pack.js';

export const GROUND_PACKS = Object.freeze([
  /* pack rows (tools/pack.mjs index) */
  pack_ash_gardens,
  pack_bellstone_cut,
  pack_carters_rest,
  pack_charwood,
  pack_cobalt_delvings,
  pack_fx_coppercap_warrens,
  pack_fx_meadowbrook_thicket,
  pack_fx_mill_cellar,
  pack_fx_millrace_sewer,
  pack_fx_mosslight_glade,
  pack_fx_wickstead,
  pack_gallowgate,
  pack_greenfire_smelter,
  pack_hasks_ford,
  pack_hobbs_fell,
  pack_krells_hold,
  pack_lime_kilns,
  pack_muster_barrows,
  pack_ox_road,
  pack_pyre_field,
  pack_quickthorn_maze,
  pack_sallow_moss,
  pack_the_icehouse,
  pack_the_saltings,
  pack_the_slake,
  pack_the_tanyards,
  pack_unmarked_catacombs,
  pack_wyvern_roost,
]);
