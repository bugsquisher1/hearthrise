// src/data/checks/elements.js: the row checks of src/data/elements.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { ELEMENTS, ELEMENT_ON_HERO, ELEMENT_PCT, PHYSICAL, HERO_RESIST_PM, isElement } from '../elements.js';

const SET = new Set(ELEMENTS);
/** Every problem with one `elements` profile, as strings. Empty = valid. */
export function elementProfileProblems(profile) {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return ['elements must be a map of element to percent'];
  const out = [];
  for (const [e, pct] of Object.entries(profile)) {
    if (!isElement(e)) out.push('elements "' + e + '" is not an element');
    else if (!Number.isInteger(pct) || pct === 0 || pct < ELEMENT_PCT.min || pct > ELEMENT_PCT.max) {
      out.push('elements.' + e + ' = ' + pct + ' must be a non-zero integer in ' + ELEMENT_PCT.min + '..' + ELEMENT_PCT.max);
    }
  }
  return out;
}

/** Every problem with the vocabulary itself, as strings. Empty = valid. */
export function validate() {
  const out = [];
  if (SET.size !== ELEMENTS.length) out.push('ELEMENTS has a duplicate id');
  for (const e of ELEMENTS) if (!/^[a-z]{1,16}$/.test(e)) out.push('element id ' + e + ' is not [a-z]');
  if (SET.has(PHYSICAL)) out.push('physical is not an element');
  const p = ELEMENT_PCT;
  if (!(Number.isInteger(p.min) && Number.isInteger(p.max) && p.min >= -100 && p.min < 0 && p.max > 0 && p.max < 100)) {
    out.push('ELEMENT_PCT: integers, -100 <= min < 0 < max < 100');
  }
  const h = HERO_RESIST_PM;
  if (!(Number.isInteger(h.max) && Number.isInteger(h.physicalMax) && h.min === 0 && h.max > 0 && h.max < 1000 && h.physicalMax > 0 && h.physicalMax <= h.max)) {
    out.push('HERO_RESIST_PM must be whole permille with 0 = min < physicalMax <= max < 1000, so no resistance is ever an immunity');
  }
  /* A fixed rule belongs to a real element and does one of the two things; the status it names is statuses.js's to hold
     (tests/hunt-core/necrotic-storm.mjs sample-rows reads both tables). */
  for (const [e, row] of Object.entries(ELEMENT_ON_HERO)) {
    /** @type {{ withers?: string, manaBurnPm?: number }} */
    const r = row;
    if (!SET.has(e)) out.push('ELEMENT_ON_HERO.' + e + ' is not an element');
    const keys = Object.keys(r || {});
    if (keys.length !== 1 || !['withers', 'manaBurnPm'].includes(keys[0])) out.push('ELEMENT_ON_HERO.' + e + ' withers or burns mana, one of the two');
    else if (keys[0] === 'withers' && !/^[a-z0-9_]{1,32}$/.test(r.withers)) out.push('ELEMENT_ON_HERO.' + e + '.withers is a status id');
    else if (keys[0] === 'manaBurnPm' && !(Number.isInteger(r.manaBurnPm) && r.manaBurnPm > 0 && r.manaBurnPm <= 1000)) out.push('ELEMENT_ON_HERO.' + e + '.manaBurnPm is a whole permille 1..1000');
  }
  return out;
}
