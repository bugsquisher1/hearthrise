// ════════════════════════════════════════════════════════════════════════
// src/data/player-text.js — EVERY WORD A PLAYER READS, BY ITS ID (lane/b-text-home).
//
// PURE. `t('farm.tier_now', { tier: 2, crops })` reads one row of the text table
// (src/data/text/*) and fills its named placeholders. A row is a WHOLE sentence,
// never a piece to glue: a sentence built from fragments can't be reviewed,
// linted or translated. A row that changes with a number is an object of plural
// forms ({ one, other }), picked by `vars.count` (a number) through the
// language's own plural rules, so a translation can add the forms its language has.
// A placeholder's value is written as given (format it first: whole(), gold()).
// A missing id or a missing value is a slip: a node run (the tests, the tools)
// throws, the page logs it once and shows a blank, never a code token.
// tests/text-home.mjs checks every call site against the table. A row is read in the player's language (src/data/lang.js rowIn).
//
// IN THE DATA LAYER (moved down from src/render/player-text.js 2026-11-19, lane/c-delivery): it reads only the text table,
// and data rows build their sentences with it at load (src/data/hunt-tutorial.js), which made them import the render
// layer, a breach in tests/layering.baseline.json. src/render/player-text.js re-exports it for the views.
// ════════════════════════════════════════════════════════════════════════
import { TEXT } from './text/text-table.js';
import { rowIn, formOf, formsIn, wordOf, SLOT, slotWord } from './lang.js';

const STRICT = typeof document === 'undefined';
const told = new Set();
const own = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

/* THE LATE SURFACES (./text/late/<surface>.js): words only a window behind a door reads. Each joins when the first module that reads it
   loads, so the town's load never carries them; the module names its late file in an import, so its words are there before it draws. */
const LATE = new Map();
/** A late surface's rows, from now on read as any row is. */
export function addText(surface, rows) { LATE.set(surface, rows); }

function slip(what) {
  if (STRICT) throw new Error('player-text: ' + what);
  if (!told.has(what)) { told.add(what); console.error('player-text: ' + what); }
}

/** The row for 'surface.key' (a string or an object of plural forms), else undefined. */
function rowOf(id) {
  const s = String(id), dot = s.indexOf('.');
  if (dot <= 0) return undefined;
  const surface = s.slice(0, dot), key = s.slice(dot + 1);
  if (own(TEXT, surface) && own(TEXT[surface], key)) return TEXT[surface][key];
  const late = LATE.get(surface);
  return late && own(late, key) ? late[key] : undefined;
}

/** Whether the table holds `id` (a lookup keyed by a server code asks first). */
export function hasText(id) { return rowOf(id) !== undefined; }

/** The sentence `id` with its {placeholders} filled from `vars`. */
export function t(id, vars) {
  const en = rowOf(id);
  if (en === undefined) { slip('no row ' + id); return ''; }
  const row = rowIn(id, en);
  let s = row;
  if (typeof en === 'object') {
    const n = vars ? vars.count : undefined;
    if (typeof n !== 'number' || !Number.isFinite(n)) slip(id + ' picks its form by a number {count}');
    s = formOf(row, n);
  }
  if (s !== en) s = formsIn(s, vars);
  if (s.indexOf('{') < 0) return s;
  return s.replace(SLOT, (_, lead, prep, k1, k2, kase) => {
    const k = k1 || k2, v = own(vars, k) ? vars[k] : undefined;
    if (v === undefined || v === null) { slip(id + ' has no value for {' + k + '}'); return slotWord(lead, prep, '', kase); }
    return slotWord(lead, prep, wordOf(v), kase);
  });
}
