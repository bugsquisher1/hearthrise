// src/data/checks/monster-spells.js: the row checks of src/data/monster-spells.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { HUNT_TUNING } from '../hunt-tuning.js';
import { isElement } from '../elements.js';
import { SHAPE_KINDS, shapeProblem } from '../shape-kinds.js';
import { FAIR_WARNING, SPELL_SHAPES, mends, MAX_SPELLS, MONSTER_SPELLS, UNPLACED, boundsOf, hasCounter, specOf } from '../monster-spells.js';
import { FOE_ATTACKS } from '../foe-attacks.js';

/** THE FAIR WARNING (a wiki formula): the least windup a spell row may have, with r its radius (1 for a cone, a line or
    a group spell):  minWindup = FAIR_WARNING.baseMs + FAIR_WARNING.perRadiusMs x (r - 1). */
export function minWindupMs(row) {
  const r = row && (row.shape === 'ring' || row.shape === 'blast') && Number.isInteger(row.r) ? row.r : 1;
  return FAIR_WARNING.baseMs + FAIR_WARNING.perRadiusMs * (r - 1);
}

const own = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(MONSTER_SPELLS, id);
const ID = /^[a-z0-9_]{1,32}$/;

/** Every problem with row `row` of id `id`, as strings. Empty = valid. */
export function validateSpell(row, id) {
  if (!row || typeof row !== 'object') return ['spell row is not an object'];
  const out = [];
  const at = 'spell ' + id + ': ';
  if (typeof id !== 'string' || !ID.test(id)) out.push('spell id ' + id + ' is not [a-z0-9_]');
  if (row.id !== undefined && row.id !== id) out.push(at + 'its id field is not its key');
  if (typeof row.n !== 'string' || !row.n) out.push(at + 'needs a name (n)');
  if (!SPELL_SHAPES.includes(row.shape)) out.push(at + 'shape must be one of ' + SPELL_SHAPES.join('/'));
  else if (mends(row)) {
    /* A mend lands on one packmate: no tiles, so no r or len, and it heals, so no element. */
    for (const p of ['r', 'len']) if (row[p] !== undefined) out.push(at + 'mend reads no ' + p);
    if (row.element !== null) out.push(at + 'a mend has no element (null), got ' + row.element);
  } else if (UNPLACED.includes(row.shape)) {
    for (const p of ['r', 'len']) if (row[p] !== undefined) out.push(at + row.shape + ' reads no ' + p);
    if (!hasCounter(row)) out.push(at + row.shape + ' is an attack\'s shape: it needs a counter');
  } else {
    const bad = shapeProblem(specOf(row));
    if (bad) out.push(at + bad);
    /* The parameter its shape does not read is a typo, never ignored (`n` is the row's name: a monster casts no square). */
    for (const p of ['r', 'len']) if (p !== SHAPE_KINDS[row.shape].param && row[p] !== undefined) out.push(at + row.shape + ' reads no ' + p);
  }
  for (const [k, [lo, hi]] of Object.entries(boundsOf(row))) {
    /* (an attack that only lays a status, or calls others in, lands no hit of its own) */
    if (k === 'hitPm' && (row.lays !== undefined || row.calls !== undefined) && row.hitPm === undefined) continue;
    if (!Number.isInteger(row[k]) || row[k] < lo || row[k] > hi) out.push(at + k + ' must be an integer ' + lo + '..' + hi + ', got ' + row[k]);
  }
  for (const k of ['windupMs', 'cdMs']) if (Number.isInteger(row[k]) && row[k] % HUNT_TUNING.stepMs) out.push(at + k + ' is not a whole number of ' + HUNT_TUNING.stepMs + ' ms sub-steps');
  if (Number.isInteger(row.windupMs) && row.windupMs < minWindupMs(row)) out.push(at + 'windupMs ' + row.windupMs + ' is under the fair warning ' + minWindupMs(row) + ' (minWindupMs)');
  if (Number.isInteger(row.cdMs) && Number.isInteger(row.windupMs) && row.cdMs <= row.windupMs) out.push(at + 'cdMs must outlast the windup');
  if (row.element !== null && !isElement(row.element)) out.push(at + 'element must be an elements.js id or null, got ' + row.element);
  if ('dmgPm' in row) out.push(at + 'the strength is hitPm (dmgPm is the old name)');
  return out;
}

/** Every problem with the table against the roster `monsters` (src/data/monsters.js MONSTERS). Empty = valid. */
export function validate(monsters) {
  const out = [];
  for (const [key, row] of Object.entries(MONSTER_SPELLS)) out.push(...validateSpell(row, key));
  const cast = new Set();
  for (const [id, m] of Object.entries(monsters || {})) {
    if (m.spell !== undefined) out.push('monster ' + id + ' names `spell`, where a monster lists its `spells`');
    if (m.spells === undefined) continue;
    const list = m.spells;
    if (!Array.isArray(list) || !list.length || list.length > MAX_SPELLS || new Set(list).size !== list.length) {
      out.push('monster ' + id + ' spells must list 1..' + MAX_SPELLS + ' different spell ids'); continue;
    }
    for (const s of list) { if (!own(s)) out.push('monster ' + id + ' names spell ' + s + ', which no row holds'); else cast.add(s); }
  }
  for (const list of Object.values(FOE_ATTACKS)) for (const a of list) cast.add(a.id);
  /* A row no monster casts is content nothing plays (every row has a use). */
  for (const key of Object.keys(MONSTER_SPELLS)) if (!cast.has(key)) out.push('spell ' + key + ' is cast by no monster');
  return out;
}
