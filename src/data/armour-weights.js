// ════════════════════════════════════════════════════════════════════════
// src/data/armour-weights.js — WHAT EACH ARMOR WEIGHT GIVES, IN PLAIN WORDS.
//
// Tyler 2026-10-25: "we need to better explain somewhere in the game that
// different armor weights provide different inherent bonuses (hp/mp %)".
// The one source of those words: the item tooltip (src/shell/windows/item-tip.js),
// the Inventory's worn-weight line (src/shell/windows/inventory/doll.js), Tamsin's
// tally card (src/data/hunt-tutorial.js) and the Help note (how-to-play.js).
//
// Every number is read off the rules, never restated:
//   heavy   max HP up to VITALS.heavyHpPermille for a full set (src/core/vitals.js
//           maxHpFor), and Absorb: a share of each landed blow (ARMOUR_MITIGATION.absorb)
//   medium  no HP or mana; Dodge: the blow misses outright (ARMOUR_MITIGATION.dodge)
//   light   max mana up to VITALS.lightManaPermille (maxManaFor), and Ward: a flat
//           amount off each landed blow (ARMOUR_MITIGATION.ward)
// The share is by ARMOUR_SLOTS worn of that weight (ruling K7: mixed pieces blend,
// no mixing penalty); shields and capes carry no weight. PURE: no DOM.
// ════════════════════════════════════════════════════════════════════════
import { VITALS, ARMOUR_WEIGHT, ARMOUR_SLOTS } from './core-model.js';
import { ITEMS } from './items.js';
import { dec, loc, say } from './lang.js';

/* The vital the weight raises: an id, so it is kept out of the words (loc), which are read in the player's language. */
const POOL = Object.freeze({ heavy: 'hp', medium: null, light: 'mana' });
/* fullPm: that raise for a full set, permille. */
const WEIGHT_RULES = loc(Object.freeze({
  heavy: Object.freeze({ name: 'Heavy', fullPm: VITALS.heavyHpPermille, guard: 'absorbs part of each blow', fact: ['Damage per Hit', 'Reduced by a Percentage'] }),
  medium: Object.freeze({ name: 'Medium', fullPm: 0, guard: 'more blows miss', fact: ['Enemy Hit Chance', 'Reduced'] }),
  light: Object.freeze({ name: 'Light', fullPm: VITALS.lightManaPermille, guard: 'takes a set amount off each blow', fact: ['Damage per Hit', 'Reduced by a Fixed Amount'] }),
}));
export const WEIGHT_ORDER = Object.freeze(['heavy', 'medium', 'light']);
const POOL_WORDS = loc(Object.freeze({ hp: 'max HP', mana: 'max mana' }));

/** "+4.6%" from a permille (one decimal, none when whole). */
const pct = (pm) => '+' + dec(Math.round(pm) / 10) + '%';

/** The weight of item `id` ('heavy' | 'medium' | 'light'), or null (not armor, or a shield or cape). */
function weightOf(id) {
  const it = ITEMS[id];
  return (it && it.slot && ARMOUR_WEIGHT[it.armourClass]) || null;
}

/** What `n` pieces of weight `w` add to their vital, permille: the server's own integer, in the order
    src/core/vitals.js maxHpFor / maxManaFor and hr_max_hp / hr_max_mana compute it (tests/alpha-windows.mjs AW-34 pins
    the three to one sum). */
function sharePm(w, n) {
  const r = WEIGHT_RULES[w];
  return r ? Math.floor((r.fullPm * Math.max(0, Math.floor(Number(n) || 0))) / ARMOUR_SLOTS.length) : 0;
}

/** One sentence per weight: "Heavy armor adds max HP (up to +28% for a full set) and absorbs part of each blow that lands." */
export function weightSentence(w) {
  const r = WEIGHT_RULES[w];
  if (!r) return '';
  return POOL[w] ? say('{name}: {pool} up to {pct}, {guard}', { name: r.name, pool: POOL_WORDS[POOL[w]], pct: pct(r.fullPm), guard: r.guard })
    : say('{name}: no HP or mana, {guard}', { name: r.name, guard: r.guard });
}

/** The tooltip's rows for an armor piece, a label and a value a fact: { head, rows: [[label, value]] }, or null. */
export function pieceWords(id) {
  const w = weightOf(id);
  if (!w) return null;
  const r = WEIGHT_RULES[w];
  const head = say('{name} Armor', { name: r.name });
  if (!POOL[w]) return { head, rows: [[say('Max Health and Mana'), say('No Bonus')], r.fact] };
  const pool = POOL[w] === 'hp' ? say('Max Health') : say('Max Mana');
  return { head, rows: [[pool, pct(sharePm(w, 1))], [say('Total, Full Set of {n}', { n: ARMOUR_SLOTS.length }), pct(r.fullPm)], r.fact] };
}

/** What one piece adds to its hero, as a fact: { pool: 'hp' | 'mana', pm: 46, pct: '+4.6%' }, or null (no armor weight, or one that adds neither). */
export function pieceVital(id) {
  const w = weightOf(id);
  return w && POOL[w] ? { pool: POOL[w], pm: sharePm(w, 1), pct: pct(sharePm(w, 1)) } : null;
}

/** The worn set's weights, from the server's `equipment`: [{ w, n, text }] heavy, medium, light ("2 heavy (+9.3% max HP)"). */
export function wornWeights(equipment) {
  const n = { heavy: 0, medium: 0, light: 0 };
  for (const id of Object.values(equipment || {})) { const w = id ? weightOf(id) : null; if (w) n[w] += 1; }
  /* Nothing worn says so, once, and why the hero still looks armored (blind playtest 2026-10-31: a plate sprite beside
     "0 heavy (+0% max HP) 0 medium 0 light"); a weight with no piece says nothing. */
  const none = WEIGHT_ORDER.every((w) => !n[w]);
  return WEIGHT_ORDER.map((w, i) => {
    const r = WEIGHT_RULES[w];
    if (!n[w]) return { w, n: 0, text: none && i === 0 ? say('None worn') : '' };
    return { w, n: n[w], text: n[w] + ' ' + r.name.toLowerCase() + ', ' + (POOL[w] ? pct(sharePm(w, n[w])) + ' ' + POOL_WORDS[POOL[w]] : r.guard) };
  });
}

/** The same as facts, for a label and value row: [{ w, n, of, pool: 'hp' | 'mana' | null, pct: '+28%' | '' }], a weight with nothing worn left out. */
export function wornShares(equipment) {
  const n = { heavy: 0, medium: 0, light: 0 };
  for (const id of Object.values(equipment || {})) { const w = id ? weightOf(id) : null; if (w) n[w] += 1; }
  return WEIGHT_ORDER.filter((w) => n[w]).map((w) => ({ w, n: n[w], of: ARMOUR_SLOTS.length, pool: POOL[w], pct: POOL[w] ? pct(sharePm(w, n[w])) : '' }));
}
