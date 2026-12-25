// src/data/checks/runes.js: the row checks of src/data/runes.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { RUNE_TIERS, isRune, runeTierOf } from '../runes.js';

/** Every problem with the vocabulary and the rune rows of `items`, as strings. Empty = valid. */
export function validate(items) {
  const out = [];
  RUNE_TIERS.forEach((t, i) => {
    if (t.tier !== i + 1) out.push('tier ' + t.name + ' is not number ' + (i + 1));
    if (!Number.isInteger(t.level) || t.level < 1 || (i && t.level <= RUNE_TIERS[i - 1].level)) out.push('tier ' + t.name + ': its level must rise');
    if (!Number.isInteger(t.stepPm) || (i && t.stepPm <= RUNE_TIERS[i - 1].stepPm)) out.push('tier ' + t.name + ': its step must rise');
  });
  if (RUNE_TIERS[0].level !== 1) out.push('version I must cast at level 1');
  if (RUNE_TIERS[0].stepPm !== 1000) out.push('version I lands the spell\'s own share (stepPm 1000)');
  for (const [id, it] of Object.entries(items || {})) {
    if (!it || (it.family === undefined && it.runeTier === undefined)) continue;
    if (!isRune(it)) out.push(id + ': unknown rune family ' + it.family);
    else if (!runeTierOf(it)) out.push(id + ': runeTier ' + it.runeTier + ' is not 1..' + RUNE_TIERS.length);
    if (it.slot !== 'ammo' || it.reqSkill !== 'magic') out.push(id + ': a rune is a carried magic supply (slot ammo, reqSkill magic)');
  }
  return out;
}
