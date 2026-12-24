// src/data/checks/statuses.js: the row checks of src/data/statuses.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { STATUS_KEYS, STATUSES, effectsOf, validateStatus } from '../statuses.js';

const ID = /^[a-z0-9_]{1,32}$/;
/** Every problem with the table, as strings. Empty = valid. */
/** @param {Record<string, any>} [rows] */
export function validate(rows = /** @type {Record<string, any>} */ (STATUSES)) {
  const out = [];
  const byKey = new Map();
  for (const [key, row] of Object.entries(rows)) {
    if (!row || row.id !== key) out.push('status key ' + key + ' must equal its row id');
    out.push(...validateStatus(row));
    if (row && row.lays !== undefined && !(Object.prototype.hasOwnProperty.call(rows, row.lays) && !rows[row.lays].ground)) out.push('status ' + key + ': lays ' + row.lays + ', no status row that is not a ground');
    if (row && Object.prototype.hasOwnProperty.call(STATUS_KEYS, row.key)) { if (!byKey.has(row.key)) byKey.set(row.key, []); byKey.get(row.key).push(row); }
  }
  /* ONE KEY, ONE EFFECT: rows sharing a key do the same things (so "the stronger" compares like with like), stack to the same count,
     and either all tick or none do */
  for (const [key, list] of byKey) {
    const shape = (r) => effectsOf(r).join() + '|' + r.maxStacks + '|' + (r.refresh || 'restart');
    if (new Set(list.map(shape)).size > 1) out.push('stacking key ' + key + ': its rows ' + list.map((r) => r.id).join(', ') + ' differ in effect, maxStacks or refresh');
  }
  for (const [key, kRow] of Object.entries(STATUS_KEYS)) {
    /** @type {any} */ const k = kRow;
    if (!ID.test(key)) out.push('stacking key ' + key + ' is not [a-z0-9_]');
    if (!k || (k.combine !== 'strongest' && k.combine !== 'add')) out.push('stacking key ' + key + ': combine is strongest or add');
    if (k && k.capPm !== undefined && !(k.combine === 'add' && Number.isInteger(k.capPm) && k.capPm > 0 && k.capPm <= 1000)) out.push('stacking key ' + key + ': capPm is an add key\'s whole cap 1..1000');
  }
  return out;
}
