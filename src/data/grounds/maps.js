// ════════════════════════════════════════════════════════════════════════
// src/data/grounds/maps.js — EVERY GROUND PACK'S MAP ROW, FOR THE CLIENT (lane/props-off-edge 2026-12-05). Written with ./index.js
// by `node tools/pack.mjs index` (checked by tests/ground-pack.mjs GP-1): one import and one row a pack, in id order.
//
// A pack carries its map's GRID alone (./<id>/grid.js, { id, legend, rows, blocks }: what the engine walks), because every pack ships in
// the hr-accrue edge payload. Its map row (./<id>/map.js) takes that grid and adds what is drawn on it: the props, faces,
// buildings, path, exits and the mask hash. Only the renderer's index (src/data/world/maps/index.js) reads it, through this
// file, so a prop placed on a ground ships no byte to the edge; an edge payload that reaches a map row is red
// (tests/edge-bundle.mjs EB-8).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
/* map imports (tools/pack.mjs index) */
import map_ash_gardens from './ash_gardens/map.js';
import map_bellstone_cut from './bellstone_cut/map.js';
import map_carters_rest from './carters_rest/map.js';
import map_charwood from './charwood/map.js';
import map_cobalt_delvings from './cobalt_delvings/map.js';
import map_fx_coppercap_warrens from './fx_coppercap_warrens/map.js';
import map_fx_meadowbrook_thicket from './fx_meadowbrook_thicket/map.js';
import map_fx_mill_cellar from './fx_mill_cellar/map.js';
import map_fx_millrace_sewer from './fx_millrace_sewer/map.js';
import map_fx_mosslight_glade from './fx_mosslight_glade/map.js';
import map_fx_wickstead from './fx_wickstead/map.js';
import map_gallowgate from './gallowgate/map.js';
import map_greenfire_smelter from './greenfire_smelter/map.js';
import map_hasks_ford from './hasks_ford/map.js';
import map_hobbs_fell from './hobbs_fell/map.js';
import map_krells_hold from './krells_hold/map.js';
import map_lime_kilns from './lime_kilns/map.js';
import map_muster_barrows from './muster_barrows/map.js';
import map_ox_road from './ox_road/map.js';
import map_pyre_field from './pyre_field/map.js';
import map_quickthorn_maze from './quickthorn_maze/map.js';
import map_sallow_moss from './sallow_moss/map.js';
import map_the_icehouse from './the_icehouse/map.js';
import map_the_saltings from './the_saltings/map.js';
import map_the_slake from './the_slake/map.js';
import map_the_tanyards from './the_tanyards/map.js';
import map_unmarked_catacombs from './unmarked_catacombs/map.js';
import map_wyvern_roost from './wyvern_roost/map.js';

export const PACK_MAPS = Object.freeze({
  /* map rows (tools/pack.mjs index) */
  ash_gardens: map_ash_gardens,
  bellstone_cut: map_bellstone_cut,
  carters_rest: map_carters_rest,
  charwood: map_charwood,
  cobalt_delvings: map_cobalt_delvings,
  fx_coppercap_warrens: map_fx_coppercap_warrens,
  fx_meadowbrook_thicket: map_fx_meadowbrook_thicket,
  fx_mill_cellar: map_fx_mill_cellar,
  fx_millrace_sewer: map_fx_millrace_sewer,
  fx_mosslight_glade: map_fx_mosslight_glade,
  fx_wickstead: map_fx_wickstead,
  gallowgate: map_gallowgate,
  greenfire_smelter: map_greenfire_smelter,
  hasks_ford: map_hasks_ford,
  hobbs_fell: map_hobbs_fell,
  krells_hold: map_krells_hold,
  lime_kilns: map_lime_kilns,
  muster_barrows: map_muster_barrows,
  ox_road: map_ox_road,
  pyre_field: map_pyre_field,
  quickthorn_maze: map_quickthorn_maze,
  sallow_moss: map_sallow_moss,
  the_icehouse: map_the_icehouse,
  the_saltings: map_the_saltings,
  the_slake: map_the_slake,
  the_tanyards: map_the_tanyards,
  unmarked_catacombs: map_unmarked_catacombs,
  wyvern_roost: map_wyvern_roost,
});
