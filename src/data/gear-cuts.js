// ════════════════════════════════════════════════════════════════════════
// src/data/gear-cuts.js — THE CUTS OF A PLAIN PIECE: THE SAME SLOT AND ITEM LEVEL IN ANOTHER SHAPE (loot sidegrades, 2026-12-13;
// docs/design/redesign/30-gear-cuts.md).
//
// RETIRED FROM THE DROPS (Tyler, 2026-12-26: "an Iron Platebody is just an Iron Platebody, so they stack"): a plain row lands as itself
// (src/core/drops.js), and what a cut chose is the hero's one Armor Expertise (src/data/roads.js EXPERTISE). The rows stay for the pieces heroes
// own: worn, sold and read as before.
//   Reinforced / Fitted      armor: more armor and less of the weight's aim, or the other way (src/data/gear-profiles.js GEAR_CUTS)
//   True / Heavy             weapons: more accuracy and less damage, or the other way
//   Fine                     either: the standard shape three item Levels up (gear-profiles.js FINE). Not a cut: its row says `fine: true`
// A cut sells for its base's price exactly (supabase/functions/hr-accrue/catalogue.js vendorPriceOf), a Fine piece for FINE.salePm of it.
//   Masterwork             a plain piece a crafter finished (gear-profiles.js MASTERWORK): `masterwork: true`, no `cut`, never dropped, sold at its base's price
//
// A CUT ROW is its base's row (every field: weight, family, hands, tier, book, rarity, Level) with `cut`, `cutOf` (the base's id) and
// `statsAs` (the base: its item Level, step and wear, src/data/items.js ITEM_LEVELS), its name the cut's word before the base's, and its
// stats the one formula's with the cut (tools/gen-gear.mjs). Only the plain ladders' armor and weapons are cut: shields, spellbooks, the
// cloak and the jewels (they drop only as Rares and Very Rares), named pieces, and a Trait piece's base (a Rare lands on the plain piece,
// src/data/base-drops.js PLAIN_PIECES) never are.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { GEAR_CUTS, FINE, MASTERWORK, cutDelta, gearStatsOf } from './gear-profiles.js';
import { GEAR_LADDERS } from './gear-tiers.js';
import { CUT_STEPS, FINE_STEPS, MASTERWORK_STEPS } from './gear-stats.generated.js';

/* the word a cut puts before its base's name (genre words, one a cut: 10 player text) */
export const CUT_WORDS = Object.freeze({ reinforced: 'Reinforced', fitted: 'Fitted', true: 'True', heavy: 'Heavy', fine: 'Fine', masterwork: 'Masterwork' });
/* the cuts each kind of piece comes in, in the order a drop's die lands them after the standard piece */
export const CUTS_BY_KIND = Object.freeze({ armor: Object.freeze(['reinforced', 'fitted', 'fine']), weapon: Object.freeze(['true', 'heavy', 'fine']) });

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The kind of cut a ladder takes ('armor' for the three weights' lines, 'weapon' for every weapon family), or null (the spellbook). */
const kindOfLadder = (key) => (key.startsWith('weapon:') ? 'weapon' : /^(plate|leather|cloth):/.test(key) ? 'armor' : null);

/* base id -> its ladder's gear profile (the ladder key's head for armor, its tail for a weapon: 'plate:body' plate, 'weapon:bow' bow) */
const PROFILE_OF = { willow_spellbook: 'spellbook', coppercap_shield: 'shield' };   // the off-hands with a Masterwork: neither has a cut (cutDelta)
/** The gear profile of base piece `id` ('plate', 'leather', 'cloth', 'sword', 'bow'...), or undefined. */
export const profileOf = (id) => (own(PROFILE_OF, id) ? PROFILE_OF[id] : undefined);
/* base id -> its slot, off the same key ('plate:body' body; every weapon's is weapon) */
const SLOT_OF = { willow_spellbook: 'shield', coppercap_shield: 'shield' };
export const slotOfBase = (id) => (own(SLOT_OF, id) ? SLOT_OF[id] : undefined);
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
      PROFILE_OF[id] = kind === 'weapon' ? l.key.slice('weapon:'.length) : l.key.split(':')[0];
      SLOT_OF[id] = kind === 'weapon' ? 'weapon' : l.key.split(':')[1];
    }
  }
  return out;
})());

/* THE MASTERWORK PIECES (base ids): the sample of five, then the rest of the Level 30 armor in its three weights, then its other weapons and the two off-hands (owner 2026-12-27: "Are we just doing
   weapons?"). A new one is a row here and its trade recipe (src/data/trades.js KIT_BATCHES), 20 or fewer at a time (CLAUDE.md section 10). */
export const MASTERWORK_BASES = Object.freeze(['steel_sword', 'steel_warhammer', 'steel_platebody', 'willow_staff', 'willow_longbow',
  'steel_helm', 'steel_platelegs', 'steel_boots', 'steel_gauntlets', 'steel_belt',
  'boarhide_helmet', 'boarhide_body', 'boarhide_pants', 'boarhide_boots', 'boarhide_gloves', 'boarhide_belt',
  'scholar_helmet', 'scholar_body', 'scholar_pants', 'scholar_boots', 'scholar_gloves', 'scholar_belt',
  'steel_scythe', 'steel_hatchets', 'steel_javelin', 'willow_crossbow', 'willow_wand', 'willow_grimoire', 'coppercap_shield', 'willow_spellbook']);
export const masterworkOf = (base) => base + '_masterwork';

/** cut id -> { base, cut }: the shapes a drop lands in, and the Masterwork pieces a crafter makes. */
export const CUT_OF = Object.freeze(Object.fromEntries([...Object.entries(CUT_IDS).flatMap(([base, cuts]) =>
  Object.entries(cuts).map(([cut, id]) => [id, Object.freeze({ base, cut })])),
...MASTERWORK_BASES.map((base) => [masterworkOf(base), Object.freeze({ base, cut: 'masterwork' })])]));

/** The base piece of `id` (itself when it is no cut). */
export const baseOfCut = (id) => (own(CUT_OF, id) ? CUT_OF[id].base : id);

/**
 * A CUT'S STATS, OFF ITS BASE (no table of cut rows ships: the town loads none it does not show). The formula (src/core/gear-stats.js gearStats)
 * moves a cut's permille from one of the profile's stats to the other on the slot's share, rounded on its own: the same step up and down, a
 * deterministic function of the base. So a cut is its base's generated stats with cutDelta's two fields moved by the base's `step`
 * (gear-stats.generated.js CUT_STEPS, written by tools/gen-gear.mjs, whose --check reads every cut back against the formula as loaded),
 * a field the move leaves at zero dropped. { iL, ...stats } in GEAR_STAT_FIELDS order, as the table writes a piece; null for no base stats.
 */
export function cutStatsOf(base, cut, statFields, step) {
  const b = gearStatsOf(base);
  const d = Number.isInteger(step) && step > 0 ? cutDelta(cut, PROFILE_OF[base]) : null;
  if (!b || !d) return null;
  const out = { iL: b.iL };
  for (const k of statFields) {
    const v = (b[k] || 0) + (d[k] ? Math.sign(d[k]) * step : 0);
    if (v !== 0) out[k] = v;
  }
  return out;
}

/**
 * A FINE OR MASTERWORK PIECE'S STATS, OFF ITS BASE (no table of them ships either): its base's generated stats with each number the formula moves at `levels`
 * more item Levels. `step` is the base's word in gear-stats.generated.js FINE_STEPS or MASTERWORK_STEPS: a field's place in `statFields` (one base-36 digit) and the
 * points it moves (signed; a critical chance in thousandths), comma between fields, '-' for none. tools/gen-gear.mjs writes it and reads it back.
 */
export function raisedStatsOf(base, statFields, step, levels) {
  const b = gearStatsOf(base);
  if (!b || typeof step !== 'string') return null;
  const moved = new Map(step === '-' ? [] : step.split(',').map((w) => [statFields[parseInt(w[0], 36)], Number(w.slice(1))]));
  const out = { iL: b.iL + levels };
  for (const k of statFields) {
    const d = moved.get(k) || 0, v = k === 'critB' ? Math.round((b[k] || 0) * 1000 + d) / 1000 : (b[k] || 0) + d;
    if (v !== 0) out[k] = v;
  }
  return out;
}

/** The cut rows of a catalogue: for every base in CUT_IDS that `items` holds, its row (the base's stats left off), `cut`, `cutOf`,
    `statsAs`, its name and its stats (cutStatsOf). */
export function cutRowsOf(items, statFields) {
  const out = {};
  /* CUT_STEPS: one step a base the catalogue holds, in CUT_IDS order (the order these rows are made in) */
  const steps = CUT_STEPS ? CUT_STEPS.split(' ').map(Number) : [], fines = FINE_STEPS ? FINE_STEPS.split(' ') : [];
  let at = 0;
  for (const [base, cuts] of Object.entries(CUT_IDS)) {
    const b = own(items, base) ? items[base] : null;
    if (!b) continue;
    const step = steps[at], fine = fines[at];
    at += 1;
    for (const [cut, id] of Object.entries(cuts)) {
      const r = {};
      for (const [k, v] of Object.entries(b)) if (!statFields.includes(k)) r[k] = v;
      /* a base the generator has not stepped yet loads its cuts with no stats, as a row it has not written does: gen-gear --check names it */
      if (cut === 'fine') {
        out[id] = Object.assign(r, { n: CUT_WORDS.fine + ' ' + b.n, fine: true, cutOf: base, statsAs: base, levelsUp: FINE.levels }, raisedStatsOf(base, statFields, fine, FINE.levels) || {});
        continue;
      }
      out[id] = Object.assign(r, { n: CUT_WORDS[cut] + ' ' + b.n, cut, cutOf: base, statsAs: base }, cutStatsOf(base, cut, statFields, step) || {});
    }
  }
  const made = MASTERWORK_STEPS ? MASTERWORK_STEPS.split(' ') : [];
  MASTERWORK_BASES.filter((base) => own(items, base)).forEach((base, i) => {
    const r = Object.fromEntries(Object.entries(items[base]).filter(([k]) => !statFields.includes(k)));
    out[masterworkOf(base)] = Object.assign(r, { n: CUT_WORDS.masterwork + ' ' + items[base].n, masterwork: true, cutOf: base, statsAs: base, levelsUp: MASTERWORK.levels },
      raisedStatsOf(base, statFields, made[i], MASTERWORK.levels) || {});
  });
  return out;
}

/** The piece `id` and each of its cuts, the ids a bag may hold it as (the Shop keeps a bid for every one: tools/gen-hunt-sessions.mjs). */
export const landsAs = (id) => (own(CUT_IDS, id) ? [id, ...Object.values(CUT_IDS[id])] : [id]);
