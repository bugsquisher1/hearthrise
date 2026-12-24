// src/data/checks/auras.js: the row checks of src/data/auras.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { LEDGER_SLICES } from '../power-ledger.js';
import { AURAS } from '../auras.js';

const ID = /^[a-z0-9_]{1,32}$/;

const CHANNELS = Object.freeze(['offense', 'defense', 'heal']);

/** Every problem with the table (or `rows`, one of its shape), as strings. Empty = valid. */
export function validate(rows = AURAS) {
  const out = [];
  for (const [id, r] of Object.entries(rows)) {
    const bad = (m) => out.push('aura ' + id + ': ' + m);
    if (!r || r.id !== id || !ID.test(id)) { bad('its key must equal its [a-z0-9_] id'); continue; }
    if (typeof r.name !== 'string' || !r.name) bad('needs a name');
    if (typeof r.key !== 'string' || !ID.test(r.key)) bad('key is a [a-z0-9_] party key');
    if (!Number.isInteger(r.radius) || r.radius < 1 || r.radius > 12) bad('radius is a whole 1..12 tiles');
    if (!Object.prototype.hasOwnProperty.call(LEDGER_SLICES, r.slice)) bad('slice ' + r.slice + ' is no ledger slice');
    if (!CHANNELS.includes(r.raises)) bad('raises is offense, defense or heal');
    if (!Number.isInteger(r.steps) || r.steps < 1 || r.steps > 40) bad('steps is a whole 1..40 (an aura raises; a cost is a vow\'s)');
    for (const k of Object.keys(r)) if (!['id', 'name', 'key', 'radius', 'slice', 'raises', 'steps'].includes(k)) bad(k + ' is no aura field');
  }
  return out;
}
