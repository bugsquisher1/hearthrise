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
import burning_tower from './burning_tower.js';
import coppercap_warrens from './coppercap_warrens.js';
import hasks_ford from './hasks_ford.js';
import hobbs_fell from './hobbs_fell.js';
import krells_hold from './krells_hold.js';
import meadowbrook_thicket from './meadowbrook_thicket.js';
import mill_cellar from './mill_cellar.js';
import millrace_sewer from './millrace_sewer.js';
import mosslight_glade from './mosslight_glade.js';
import muster_barrows from './muster_barrows.js';
import pyre_field from './pyre_field.js';
import the_icehouse from './the_icehouse.js';
import the_saltings from './the_saltings.js';
import the_slake from './the_slake.js';
import wickstead from './wickstead.js';

/** Dressing rows by ground (map) id. */
export const DRESSING = Object.freeze({
  ash_gardens, burning_tower, coppercap_warrens, hasks_ford, hobbs_fell, krells_hold, meadowbrook_thicket, mill_cellar, millrace_sewer, mosslight_glade,
  muster_barrows, pyre_field, the_icehouse, the_saltings, the_slake, wickstead,
});

/** `row` with its dressing laid among its objects (the same row when it has none); `laid` names the pieces it added. */
export function dressed(row) {
  const rules = DRESSING[row.id];
  if (!rules) return row;
  const laid = Object.freeze(dressObjects(row, rules));
  return Object.freeze({ ...row, objects: Object.freeze([...row.objects, ...laid]), laid });
}
