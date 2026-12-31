// ============================================================
// src/core/hunt/signature-ultimates.js — A SIGNATURE BESIDE THE ULTIMATE THAT TOOK ITS ABILITY'S PLACE (Tyler, 2026-12-31).
//
// An Ultimate blocks an everyday ability, and a Signature named for that ability heard nothing from the Ultimate (abilities.js isMove leaves
// `tree` rows out on purpose): the piece did nothing. A Signature that names the Ultimate in its `ultimate` list (src/data/signatures.js) is
// set off by it once a use, by the row written there: an Ultimate is used about a fifth as often as what it replaces, so a row's size or time
// is its own, never the everyday one's. Nothing here shortens the Ultimate's own wait.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { signaturesOf } from '../../data/signatures.js';
import { isUltimate } from '../../data/abilities.js';
import { queueRows } from './react-queue.js';

const NONE = Object.freeze([]);
/* one frozen list a Signature and Ultimate: every cast of an Ultimate asks */
const ROWS = new Map();
function rowsFor(s, id) {
  const key = s.id + '|' + id;
  let rows = ROWS.get(key);
  if (!rows) ROWS.set(key, (rows = Object.freeze((s.ultimate || NONE).filter((e) => e.react && e.of.includes(id)).map((e) => Object.freeze({ kind: 'react', id: s.id, on: 'cast', ...e.react, sig: true })))));
  return rows;
}

/** The rows Ultimate `id` sets off for hero `u`, from every Signature it plays; an empty list for any other ability. */
export const ultimateRows = (u, id) => (isUltimate(id) && typeof u.signature === 'string' ? signaturesOf(u).flatMap((s) => rowsFor(s, id)) : NONE);

/** Hero `u` used Ultimate `id`: what it sets off joins the queue. `ctx` the use's own moment (react-queue.js), read as a cast's is. */
export const setOffBy = (inst, u, id, ctx) => { const rows = ultimateRows(u, id); if (rows.length) queueRows(inst, u, rows, ctx); };
