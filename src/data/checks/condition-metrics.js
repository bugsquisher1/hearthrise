// src/data/checks/condition-metrics.js: the row checks of src/data/condition-metrics.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { OPERATORS, PCT, METRICS, EFFECT_IDS, MOVE_IDS } from '../condition-metrics.js';

/** Every problem with the registry, as strings. Empty = valid. */
export function validate() {
  const out = [];
  const seen = new Set();
  const KINDS = ['pct', 'count', 'bool', 'effect', 'move'];
  for (const m of METRICS) {
    const at = 'metric ' + m.id + ': ';
    if (!/^[a-z_]{1,32}$/.test(m.id) || seen.has(m.id)) out.push(at + 'bad or duplicate id');
    seen.add(m.id);
    if (!KINDS.includes(m.value)) out.push(at + 'unknown value kind ' + m.value);
    if (!m.ops.length || !m.ops.every((o) => OPERATORS[o])) out.push(at + 'an unknown operator');
    const numeric = m.value === 'pct' || m.value === 'count';
    if (numeric !== !!m.range) out.push(at + 'a number value has a range, nothing else does');
    if (m.range && !(m.range.length === 2 && m.range.every(Number.isInteger) && m.range[0] <= m.range[1])) out.push(at + 'range is [min, max]');
    if (m.value === 'bool' && m.ops.join() !== 'eq') out.push(at + 'a bool takes eq only');
    if (m.value === 'effect' && m.ops.some((o) => !o.endsWith('_effect'))) out.push(at + 'an effect takes has_effect / lacks_effect only');
    if (m.value === 'move' && m.ops.some((o) => o !== 'eq' && o !== 'ne')) out.push(at + 'a move takes eq / ne only');
    if (m.tip !== undefined && !(typeof m.tip === 'string' && m.tip)) out.push(at + 'tip: a short label, or none');
    if (typeof m.tip === 'string' && m.tip.includes('{who}') && !m.subject) out.push(at + 'tip: {who} names a subject the row lacks');
    if (m.subject && !Object.keys(m.subject).every((k) => /^[a-z0-9_]{1,32}$/.test(k))) out.push(at + 'bad subject key');
    if (typeof m.say !== 'string' || !m.say) out.push(at + 'say: no words for the slot sentence');
    /* A number has its unit, read after it ("50%", "2 monsters"): a percent's %, a count's noun, or a subject read as its unit. */
    if (m.value === 'pct' && m.unit !== PCT) out.push(at + 'unit: a percent reads its % after the number');
    if (m.value === 'count' && !(Array.isArray(m.unit) && m.unit.length === 2 && m.unit.every((w) => typeof w === 'string' && w)) && !(m.subjectAfter && m.subject)) out.push(at + 'unit: a count needs [one, other] nouns or a subject after it');
    if (m.subjectAfter && !(numeric && m.subject)) out.push(at + 'only a number test with a subject reads it after the number');
    /* Every comparison it takes has words for its kind of value. */
    for (const o of m.ops) if (OPERATORS[o] && typeof OPERATORS[o][numeric ? m.value : 'say'] !== 'string') out.push(at + 'operator ' + o + ' has no words for a ' + m.value);
  }
  if (!EFFECT_IDS.length) out.push('no effect ids');
  if (!MOVE_IDS.length) out.push('no move ids');
  return out;
}
