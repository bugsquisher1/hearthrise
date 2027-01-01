// ════════════════════════════════════════════════════════════════════════
// src/data/world/dressing/index.js — EVERY GROUND'S DRESSING, ONE IMPORT AND ONE ROW EACH (lane/ground-variety).
//
// A ground's dressing is a list of rows (./dress.js says what a row is) in ./<ground id>.js. `dressed(row)` is the map row with its
// dressing laid among its objects: the map index (../maps/index.js) shows every shipped hunt map through it. A ground with no file here
// is drawn as authored. The edge never reads this: a map row is the renderer's (tests/edge-bundle.mjs EB-8).
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { dressObjects } from './dress.js';
import ash_gardens from './ash_gardens.js';
import bellstone_cut from './bellstone_cut.js';
import burning_tower from './burning_tower.js';
import carters_rest from './carters_rest.js';
import charwood from './charwood.js';
import cobalt_delvings from './cobalt_delvings.js';
import coppercap_warrens from './coppercap_warrens.js';
import gallowgate from './gallowgate.js';
import greenfire_smelter from './greenfire_smelter.js';
import hasks_ford from './hasks_ford.js';
import hobbs_fell from './hobbs_fell.js';
import krells_hold from './krells_hold.js';
import lime_kilns from './lime_kilns.js';
import meadowbrook_thicket from './meadowbrook_thicket.js';
import mill_cellar from './mill_cellar.js';
import millrace_sewer from './millrace_sewer.js';
import mosslight_glade from './mosslight_glade.js';
import muster_barrows from './muster_barrows.js';
import ox_road from './ox_road.js';
import pyre_field from './pyre_field.js';
import quickthorn_maze from './quickthorn_maze.js';
import sallow_moss from './sallow_moss.js';
import the_icehouse from './the_icehouse.js';
import the_saltings from './the_saltings.js';
import the_slake from './the_slake.js';
import the_tanyards from './the_tanyards.js';
import wickstead from './wickstead.js';
import wyvern_roost from './wyvern_roost.js';

/** Dressing rows by ground (map) id. */
export const DRESSING = Object.freeze({
  ash_gardens, bellstone_cut, burning_tower, carters_rest, charwood, cobalt_delvings, coppercap_warrens, gallowgate, greenfire_smelter, hasks_ford, hobbs_fell, krells_hold, lime_kilns,
  meadowbrook_thicket, mill_cellar, millrace_sewer, mosslight_glade, muster_barrows, ox_road, pyre_field, quickthorn_maze, sallow_moss, the_icehouse, the_saltings,
  the_slake, the_tanyards, wickstead, wyvern_roost,
});

/** `row` with its dressing laid among its objects (the same row when it has none); `laid` names the pieces it added. Laid the first time either is
    read: every ground's at once held the page 70 ms as the maps arrived, for the one a hero stands on. */
export function dressed(row) {
  const rules = DRESSING[row.id];
  if (!rules) return row;
  let all = null;
  const lay = () => { if (!all) { const laid = Object.freeze(dressObjects(row, rules)); all = { laid, objects: Object.freeze([...row.objects, ...laid]) }; } return all; };
  return Object.freeze(Object.defineProperties({ ...row }, {
    objects: { get: () => lay().objects, enumerable: true }, laid: { get: () => lay().laid, enumerable: true } }));
}
