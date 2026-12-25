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
//   Fine                     either: the standard shape three item Levels up (lane/hunt-drops, gear-profiles.js FINE). Not a cut: a plain
//                            upgrade on its base, at the same wear Level, never cut as well. Its row says `fine: true` and no `cut`
//   Masterwork             a Fine piece a crafter finished (gear-profiles.js MASTERWORK): `masterwork: true`, no `cut`, and never dropped
// A cut is a SIDEGRADE: same budget, another shape. Which one a hero wants is the seat it plays and the ground it hunts, so a four comes
// home to "the Reinforced boots are the tank's, the Fitted ones the ranger's", and Wear upgrades never puts one on by itself (a trade is
// the player's call: src/core/upgrade-pick.js). A cut sells for its base's price exactly (supabase/functions/hr-accrue/catalogue.js
// vendorPriceOf), so the coin a hunt pays is unmoved.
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
/* the share of a plain drop each shape takes, permille */
const dropPmOf = (c) => (c === 'fine' ? FINE.dropPm : GEAR_CUTS[c].dropPm);

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** The kind of cut a ladder takes ('armor' for the three weights' lines, 'weapon' for every weapon family), or null (the spellbook). */
const kindOfLadder = (key) => (key.startsWith('weapon:') ? 'weapon' : /^(plate|leather|cloth):/.test(key) ? 'armor' : null);

/* base id -> its ladder's gear profile (the ladder key's head for armor, its tail for a weapon: 'plate:body' plate, 'weapon:bow' bow) */
const PROFILE_OF = {};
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
    }
  }
  return out;
})());

/* THE MASTERWORK PIECES (base ids): the sample of five (CLAUDE.md section 10, no mass generation), Steel's weapon for a tank, a hammer, a healer and an
   archer and the heaviest slot of armor. A new one is a row here and its trade recipe (src/data/trades.js FINISH_KINDS, KIT_BATCHES). */
export const MASTERWORK_BASES = Object.freeze(['steel_sword', 'steel_warhammer', 'steel_platebody', 'willow_staff', 'willow_longbow']);
export const masterworkOf = (base) => base + '_masterwork';

/** cut id -> { base, cut }: the shapes a drop lands in, and the Masterwork pieces a crafter makes. */
export const CUT_OF = Object.freeze(Object.fromEntries([...Object.entries(CUT_IDS).flatMap(([base, cuts]) =>
  Object.entries(cuts).map(([cut, id]) => [id, Object.freeze({ base, cut })])),
...MASTERWORK_BASES.map((base) => [masterworkOf(base), Object.freeze({ base, cut: 'masterwork' })])]));

/** The base piece of `id` (itself when it is no cut). */
export const baseOfCut = (id) => (own(CUT_OF, id) ? CUT_OF[id].base : id);

/**
 * WHICH CUT A DROPPED PIECE LANDS AS: `u` in [0, 1) is where the drop's own die fell inside the row's chance (src/core/drops.js: the draw
 * that landed the drop, over the chance, so no new draw moves the seeded stream). The standard piece takes what the cuts leave, then each
 * cut its GEAR_CUTS dropPm (Fine its own) in CUTS_BY_KIND's order. A piece no cut fits is itself.
 */
export function cutOfDrop(id, u) {
  if (!own(CUT_IDS, id)) return id;
  const cuts = CUT_IDS[id];
  const list = Object.keys(cuts);
  const cutsPm = list.reduce((n, c) => n + dropPmOf(c), 0);
  const x = Math.max(0, Math.min(0.999999, Number(u) || 0)) * 1000;
  let edge = 1000 - cutsPm;
  if (x < edge) return id;
  for (const c of list) { edge += dropPmOf(c); if (x < edge) return cuts[c]; }
  return cuts[list[list.length - 1]];
}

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

/** Every id a drop row naming `id` can land as: the piece itself and each of its cuts (the settle's item bounds name each one, one unit a row:
    tools/gen-hunt-sessions.mjs hr_hunt_kill_bounds). */
export const landsAs = (id) => (own(CUT_IDS, id) ? [id, ...Object.values(CUT_IDS[id])] : [id]);

/** The share of a row naming `id` each id it lands as takes, in permille: [[id, pm], ...] summing to 1000 (cutOfDrop's slices), the piece
    itself first. A boss call's page lists each (tools/gen-hunt-sessions.mjs hr_boss_calls.drops: what the page says is what the settle lets drop). */
export function landShares(id) {
  if (!own(CUT_IDS, id)) return [[id, 1000]];
  const cuts = Object.entries(CUT_IDS[id]).map(([c, cid]) => [cid, dropPmOf(c)]);
  return [[id, 1000 - cuts.reduce((n, [, pm]) => n + pm, 0)], ...cuts];
}
