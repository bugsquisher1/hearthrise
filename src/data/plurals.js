// ════════════════════════════════════════════════════════════════════════
// src/data/plurals.js — THE NAME OF MORE THAN ONE (QA pass 11 A14: "Uses 2 Bronze Bar per 30 Coarse Whetstone", "5 Mudlark Hook").
//
//   manyName(name, n)   an item's name beside any count but one: its last word's plural ("Bronze Bars", "Seam Jaspers", "Ledger Leaves"), a mass noun
//                    ("Copper Ore", "Raw Shrimp") or a name already in the plural ("Big Bones") as it is; in "X of Y" the X counts ("Bundles of Bolts")
//
// src/shell/widgets/bits.js itemNameFor is the one caller beside a count on a screen (it also knows the one-form of a name in the plural, text
// row item.one_<id>); the data layer's own sentences (src/data/hunt-tutorial.js) call this. PURE ESM. Data and one pure reader.
// ════════════════════════════════════════════════════════════════════════

import { manyIn } from './lang.js';

/* THE WORDS THAT NEVER TAKE AN S: what a player counts by the stack (ore, fish, meat, cloth, drinks, herbs). Every other last word does, so a new
   item reads right with no row here unless it is one of these. */
const MASS = new Set(['Chitin', 'Choirbone', 'Cider', 'Coal', 'Cordial', 'Dust', 'Emberfruit', 'Essence', 'Fleece', 'Food', 'Frostfin', 'Fur', 'Gel', 'Gilding',
  'Goldenroot', 'Goldgill', 'Ichor', 'Jelly', 'Juice', 'Lobster', 'Meat', 'Moonbloom', 'Moonfish', 'Mortar', 'Ore', 'Pikeperch', 'Pithwood', 'Shark', 'Shrimp',
  'Steel', 'Swordfish', 'Tallow', 'Tea', 'Thread', 'Trout', 'Weed', 'Wheat', 'Wire']);
const ODD = Object.freeze({ Knife: 'Knives', Leaf: 'Leaves', Tooth: 'Teeth', Potato: 'Potatoes', Tomato: 'Tomatoes', Staff: 'Staves', Wolf: 'Wolves' });

/** The name of more than one; `n` the count beside it, where there is one (Polish counts three ways). Pure.
    @param {string} name
    @param {number} [n] */
export function manyName(name, n) {
  const other = manyIn(name, n);
  if (other !== null) return other;
  /* a roast is counted as meat: "23 Roast Wolf" (blind player 2026-12-20: "Roast Wolfs") */
  if (/^Roast /.test(String(name))) return name;
  /* a name with its tier keeps it: "2 Might II", never "Might IIs" */
  if (/ I{1,3}$/.test(String(name))) return name;
  /* "Bundle of Bolts": the counted word is the one before "of" ("Bundles of Bolts"), whatever the rest is */
  const of = /^(.+?) of (.+)$/.exec(String(name));
  if (of) return manyName(of[1]) + ' of ' + of[2];
  const m = /^(.* )?([A-Za-z'-]+)$/.exec(String(name));
  if (!m || MASS.has(m[2]) || /s$/.test(m[2])) return name;
  const w = m[2];
  const many = Object.hasOwn(ODD, w) ? ODD[w] : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(x|z|ch|sh)$/.test(w) ? w + 'es' : w + 's';
  return (m[1] || '') + many;
}

/** Is item name `name` already in the plural ("Leather Boots", "Bronze Gauntlets", "Bundle of Bolts" is not: its counted word is "Bundle")? Its
    counted word ends in an s that is no "ss", "us" or "is" ("Cuirass", "Lotus" are one). Pure. */
export function namedMany(name) {
  const of = /^(.+?) of /.exec(String(name));
  const w = /([A-Za-z'-]+)$/.exec(of ? of[1] : String(name));
  return !!w && /[^siu]s$/i.test(w[1]);
}

/** An item's name as a sentence starts it: "A bronze helm", "An iron helm", and a name in the plural with no article ("Leather boots", never
    "A leather boots": playtest 2026-12-20). Lower case after its first letter. Pure. */
export function aName(name) {
  const w = String(name).toLowerCase();
  if (namedMany(name)) return w.charAt(0).toUpperCase() + w.slice(1);
  return (/^[aeiou]/.test(w) ? 'An ' : 'A ') + w;
}
