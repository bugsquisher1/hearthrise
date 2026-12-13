// ════════════════════════════════════════════════════════════════════════
// src/data/gear-cuts.js — THE CUTS OF A PLAIN PIECE: THE SAME SLOT AND ITEM LEVEL IN ANOTHER SHAPE (loot sidegrades, 2026-12-13;
// docs/design/redesign/30-gear-cuts.md).
//
// The owner, 2026-12-12: "when i get back from a hunt i expect some upgrades and choices to make. right now i just either know what those
// choices are going to be or the gear to be so 'progressive' that there are no real decisions to make." A plain piece was its slot and
// item Level and nothing else, so every later copy of a ground's piece was vendor gold. Now every plain armor piece and weapon a ground
// drops lands in one of three cuts (src/core/drops.js cutOfDrop, read off the drop's own die, no new draw):
//   the standard piece       as before
//   Reinforced / Fitted      armor: more armor and less of the weight's aim, or the other way (src/data/gear-profiles.js GEAR_CUTS)
//   True / Heavy             weapons: more accuracy and less damage, or the other way
// A cut is a SIDEGRADE: same budget, another shape. Which one a hero wants is the seat it plays and the ground it hunts, so a four comes
// home to "the Reinforced boots are the tank's, the Fitted ones the ranger's", and Wear upgrades never puts one on by itself (a trade is
// the player's call: src/core/upgrade-pick.js). A cut sells for its base's price exactly (supabase/functions/hr-accrue/catalogue.js
// vendorPriceOf), so the coin a hunt pays is unmoved.
//
// A CUT ROW is its base's row (every field: weight, family, hands, tier, book, rarity, Level) with `cut`, `cutOf` (the base's id) and
// `statsAs` (the base: its item Level, step and wear, src/data/items.js ITEM_LEVELS), its name the cut's word before the base's, and its
// stats the one formula's with the cut (tools/gen-gear.mjs). Only the plain ladders' armor and weapons are cut: shields, spellbooks, the
// cloak and the jewels (made at the bench, the Trait craft's), named pieces, and a Trait piece's base (a Rare lands on the plain piece,
// src/data/base-drops.js PLAIN_PIECES) never are.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { GEAR_CUTS } from './gear-profiles.js';
import { GEAR_LADDERS } from './gear-tiers.js';

/* the word a cut puts before its base's name (genre words, one a cut: 10 player text) */
export const CUT_WORDS = Object.freeze({ reinforced: 'Reinforced', fitted: 'Fitted', true: 'True', heavy: 'Heavy' });
/* the cuts each kind of piece comes in, in the order a drop's die lands them after the standard piece */
export const CUTS_BY_KIND = Object.freeze({ armor: Object.freeze(['reinforced', 'fitted']), weapon: Object.freeze(['true', 'heavy']) });

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The kind of cut a ladder takes ('armor' for the three weights' lines, 'weapon' for every weapon family), or null (the spellbook). */
const kindOfLadder = (key) => (key.startsWith('weapon:') ? 'weapon' : /^(plate|leather|cloth):/.test(key) ? 'armor' : null);

/** base id -> { cut: cut id }, for every plain ladder piece a cut fits (every rung of every armor line, and every weapon family's rung past the practice kit's). */
export const CUT_IDS = Object.freeze((() => {
  const out = {};
  for (const l of GEAR_LADDERS) {
    const kind = kindOfLadder(l.key);
    if (!kind) continue;
    for (const [i, id] of l.ids.entries()) {
      /* a weapon's first rung is the practice kit's (gear-tiers.js WEAPON_FAMILIES: null, or a copy the kit holds), never dropped */
      if (!id || (kind === 'weapon' && i === 0)) continue;
      out[id] = Object.freeze(Object.fromEntries(CUTS_BY_KIND[kind].map((c) => [c, id + '_' + c])));
    }
  }
  return out;
})());

/** cut id -> { base, cut }. */
export const CUT_OF = Object.freeze(Object.fromEntries(Object.entries(CUT_IDS).flatMap(([base, cuts]) =>
  Object.entries(cuts).map(([cut, id]) => [id, Object.freeze({ base, cut })]))));

/** The base piece of `id` (itself when it is no cut). */
export const baseOfCut = (id) => (own(CUT_OF, id) ? CUT_OF[id].base : id);
/** The cut `id` is ('reinforced', 'fitted', 'true', 'heavy'), or null for a piece that is no cut. */
export const cutKeyOf = (id) => (own(CUT_OF, id) ? CUT_OF[id].cut : null);

/**
 * WHICH CUT A DROPPED PIECE LANDS AS: `u` in [0, 1) is where the drop's own die fell inside the row's chance (src/core/drops.js: the draw
 * that landed the drop, over the chance, so no new draw moves the seeded stream). The standard piece takes what the cuts leave, then each
 * cut its GEAR_CUTS dropPm in CUTS_BY_KIND's order. A piece no cut fits is itself.
 */
export function cutOfDrop(id, u) {
  if (!own(CUT_IDS, id)) return id;
  const cuts = CUT_IDS[id];
  const list = Object.keys(cuts);
  const cutsPm = list.reduce((n, c) => n + GEAR_CUTS[c].dropPm, 0);
  const x = Math.max(0, Math.min(0.999999, Number(u) || 0)) * 1000;
  let edge = 1000 - cutsPm;
  if (x < edge) return id;
  for (const c of list) { edge += GEAR_CUTS[c].dropPm; if (x < edge) return cuts[c]; }
  return cuts[list[list.length - 1]];
}

/** The cut rows of a catalogue: for every base in CUT_IDS that `items` holds, its row (stats left off: the generated table gives them),
    `cut`, `cutOf`, `statsAs` and its name. */
export function cutRowsOf(items, statFields) {
  const out = {};
  for (const [base, cuts] of Object.entries(CUT_IDS)) {
    const b = own(items, base) ? items[base] : null;
    if (!b) continue;
    for (const [cut, id] of Object.entries(cuts)) {
      const r = {};
      for (const [k, v] of Object.entries(b)) if (!statFields.includes(k)) r[k] = v;
      out[id] = Object.assign(r, { n: CUT_WORDS[cut] + ' ' + b.n, cut, cutOf: base, statsAs: base });
    }
  }
  return out;
}

/** Every id a drop row naming `id` can land as: the piece itself and each of its cuts (the settle's item bounds name each one, one unit a row:
    tools/gen-hunt-sessions.mjs hr_hunt_kill_bounds). */
export const landsAs = (id) => (own(CUT_IDS, id) ? [id, ...Object.values(CUT_IDS[id])] : [id]);

/** The share of a row naming `id` each id it lands as takes, in permille: [[id, pm], ...] summing to 1000 (cutOfDrop's slices), the piece
    itself first. A boss call's page lists each (tools/gen-hunt-sessions.mjs hr_boss_calls.drops: what the page says is what the settle lets drop). */
export function landShares(id) {
  if (!own(CUT_IDS, id)) return [[id, 1000]];
  const cuts = Object.entries(CUT_IDS[id]).map(([c, cid]) => [cid, GEAR_CUTS[c].dropPm]);
  return [[id, 1000 - cuts.reduce((n, [, pm]) => n + pm, 0)], ...cuts];
}
