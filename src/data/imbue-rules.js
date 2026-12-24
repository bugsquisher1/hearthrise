// ════════════════════════════════════════════════════════════════════════
// src/data/imbue-rules.js — IMBUEMENTS: three a hero, one on the weapon (kind `edge`), one on the body armor (`ward`), one on the helmet (`leech`),
// each made by Artificing from hunted parts and lasting 20 hunted hours while worn. THE FIRST NINE (owner 2026-12-24, "yes to all your
// suggestions", the imbuement audit): Human, Undead and Elemental Slayer, Might; Iron Ward, Fire Ward; Life Leech, Full Belly, Thrift, 25 recipes
// in three sizes. They replace the ten of 2026-11-22 and 2026-12-20 (RETIRED below).
//
// A ROW: { name, tier (1 to 3, its numeral), kind, raises ('offense' | 'defense' | 'heal' | 'food' | 'supply'), when (null, or the condition a
// blow must hold: { metric: 'target_family', eq: a class of monster-classes.js } on a blow the hero deals, { metric: 'hit_element', eq: an element,
// or 'physical' for a blow that has none } on one it takes), key (the stacking key), pm (THE SIZE, permille: the number on the card is the number
// the hero gets, at every Level), parts ({ item: count }: what a make spends beside the essence and the Remains) and tip ({pct} the size) }.
//   offense  the blow lands +pm          defense  the blow lands -pm         heal    pm of the HP a blow takes comes back (imbue-leech.js)
//   food     food and drinks restore +pm                                     supply  pm of the arrows, bolts and runes cost nothing, by count
// THE SIZE IS EXACT: src/core/imbue.js stepsForPm turns pm into ledger steps to the thousandth, so nothing is rounded to a whole step.
// THE ROOM. An offense or a defense row counts on the consumable slice (src/data/power-ledger.js, 12 steps: 4.2%). A row WITH a condition takes
// IMBUE.steps of room on its own side and counts its whole size over it; Might (no condition) adds up with a damage meal inside the 12.
// It takes room only on the side it works on, so a Ward never blocks a damage meal; the helmet's three take none.
// NO FADE. A size holds at every Level. Which ones a hero may wear is the tier's Level (IMBUE.bands less wearAhead: 15, 40 and 90).
//
// THE RECIPE is `parts`, IMBUE.essence of Magic Essence by tier, IMBUE.remains of the band's Remains and workPm of an Artificing hour. A PART'S
// COUNT FOLLOWS ITS DROP RATE (tests/imbue-supply.mjs holds every row to the hours it takes one hero to find): change the counts here only.
//
// RETIRED. The ten that came before cannot be made any more, and nobody loses one: a made or worn one keeps its item, its Level and its hours
// and plays as the row `as` names, which is never weaker. The two Mana Leeches have no heir yet, so they keep their own size.
// LIFE. Quality sets life, not strength: plain 20, fine 25, master 30 hunted hours (lifeRungPm 250 a rung over plain).
// THE SWITCH is the hr_flags row `imbuements`: off, nothing here is worn, counted or sold. tests/imbue.mjs holds the rows.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { GROUND_PACKS } from './grounds/index.js';
import { IMBUE_ITEMS } from './imbuements.js';
import { MONSTER_CLASSES } from './monster-classes.js';
import { ELEMENTS } from './elements.js';

export const IMBUE = Object.freeze({
  hours: 20,
  /* the room a row with a condition takes on its side of the consumable slice */
  steps: 4,
  /* the most a row may count on one blow, in steps (a 12% Ward is 36.5) */
  fireMax: 40,
  lifeRungPm: 250,
  /* the band of tier I, II and III: worn from wearAhead under it, so from Level 15, 40 and 90 */
  bands: Object.freeze([25, 50, 100]),
  /* Magic Essence a make, by tier */
  essence: Object.freeze([10, 20, 20]),
  /* an hour-unit of a hunted stream in whole goods (src/core/trades.js huntedUnits), and the Remains a make takes */
  parts: 5,
  remains: 4,
  /* the apply fee in milli-hours of wage: none (owner 2026-12-23) */
  feeHoursPm: 0,
  /* work-hours of an Artificing hero a make, in permille (09 4.3: 0.53 work-hours each for 20 hunted hours) */
  workPm: 530,
  qualities: Object.freeze(['plain', 'fine', 'master']),
  /* a worn imbuement with less than this left takes its next one from Storage by itself (the longest window a settle plays, so it never runs out
     inside one while Storage holds another) */
  aheadHours: 6,
  /* so many of ONE boss's piece add these hours to a worn imbuement */
  extendPieces: 2,
  extendHours: 10,
});
/* the bosses' own pieces, any of which adds hours (hr_imbue_extend) */
export const EXTEND_PIECES = Object.freeze(['knotted_tails', 'grayjaw_whisker', 'orchard_boar_tusk', 'rooks_moss_charm', 'sluice_crust', 'yew_plume', 'brills_tally',
  'coppercaps_tallow', 'furnace_hinge', 'coldwell_key', 'hasks_coin', 'marls_thorn_crown', 'brannocks_tallow', 'kiln_door_hinge', 'sallows_cotton', 'smolder_coal',
  'nibbs_ore', 'crales_noose']);
export const ESSENCE = 'magic_essence';

/* the equip slot each kind sits in: one of each a hero, a new one takes the old one's place and its unused hours come back */
export const IMBUE_SLOTS = Object.freeze({ edge: 'weapon', ward: 'body', leech: 'helmet' });

const NUM = ['I', 'II', 'III'];
/* one row a tier of one imbuement: `sizes` and `parts` by tier, null where the tier is not made */
const family = (id, r, sizes, parts) => Object.fromEntries(sizes.map((pm, i) => [id + '_' + (i + 1), pm === null ? null : Object.freeze({ leech: null, when: null, ...r,
  name: r.name + ' ' + NUM[i], tier: i + 1, pm, ...(r.raises === 'heal' ? { leech: Object.freeze({ of: 'hp', pm }) } : {}), parts: Object.freeze(parts[i]) })]).filter(([, x]) => x));
const slays = (eq) => Object.freeze({ metric: 'target_family', eq }), from = (eq) => Object.freeze({ metric: 'hit_element', eq });
const old = (r) => Object.freeze({ leech: null, when: null, pm: 0, tier: 0, parts: null, ...r });

export const IMBUE_RULES = Object.freeze({
  ...family('human_slayer', { name: 'Human Slayer', kind: 'edge', raises: 'offense', when: slays('human'), key: 'slay_human', tip: 'You deal {pct}% more damage to Humans.' }, [30, 40, 50],
    [{ maze_ticket: 15, hawthorn_sprig: 10 }, { pike_ferrule: 20, kennel_tag: 4 }, { briar_hook: 20, sowers_bag: 10 }]),
  ...family('undead_slayer', { name: 'Undead Slayer', kind: 'edge', raises: 'offense', when: slays('undead'), key: 'slay_undead', tip: 'You deal {pct}% more damage to Undead.' }, [null, 40, 50],
    [null, { ice_shard: 15, cutters_tongs: 15 }, { flesher_blade: 15, nose_ring: 3 }]),
  ...family('elemental_slayer', { name: 'Elemental Slayer', kind: 'edge', raises: 'offense', when: slays('elemental'), key: 'slay_elemental', tip: 'You deal {pct}% more damage to Elementals.' }, [30, 40, 50],
    [{ glowing_copper_fleck: 15, foremans_lash: 2 }, { ford_weed: 20, toll_token: 5 }, { wisp_glass: 15, soldiers_badge: 7 }]),
  ...family('might', { name: 'Might', kind: 'edge', raises: 'offense', key: 'might', tip: 'You deal {pct}% more damage.' }, [15, 20, 25],
    [{ slag_glass: 15, coalers_scarf: 5 }, { green_rivet: 20, barge_nail: 7 }, { slag_core: 20, chalk_heart: 3 }]),
  ...family('iron_ward', { name: 'Iron Ward', kind: 'ward', raises: 'defense', when: from('physical'), key: 'ward_iron', tip: 'You take {pct}% less Physical damage.' }, [20, 40, 60],
    [{ jackdaw_hoard: 10, bowmans_fletching: 4 }, { pike_band: 25, toll_token: 3 }, { pit_rat_tail: 15, lime_ball: 5 }]),
  ...family('fire_ward', { name: 'Fire Ward', kind: 'ward', raises: 'defense', when: from('ember'), key: 'ward_fire', tip: 'You take {pct}% less Fire damage.' }, [80, 120],
    [{ crucible_handle: 5, smelters_tongs: 2 }, { mudlark_hook: 10, color_cord: 2 }]),
  ...family('life_leech', { name: 'Life Leech', kind: 'leech', raises: 'heal', key: 'leech_life', tip: 'You heal for {pct}% of the damage you deal.' }, [30, 45, 60],
    [{ rat_incisor: 8, culvert_bat_fang: 5 }, { coffin_nail: 25, sergeant_spur: 10 }, { barrow_nail: 15, lookouts_whistle: 6 }]),
  ...family('full_belly', { name: 'Full Belly', kind: 'leech', raises: 'food', key: 'full_belly', tip: 'Food and drinks restore {pct}% more.' }, [50, 100, 150],
    [{ granary_whisker: 15, torn_company_badge: 2 }, { green_rivet: 20, mudlark_hook: 7 }, { collier_rake_tine: 20, reek_jar: 10 }]),
  ...family('thrift', { name: 'Thrift', kind: 'leech', raises: 'supply', key: 'thrift', tip: 'You use {pct}% fewer arrows, bolts and runes.' }, [50, 100, 150],
    [{ crow_quill: 15, brook_bear_tooth: 2 }, { rake_tine: 8, warrant_seal: 3 }, { crossbow_bolt_bundle: 8, gibbet_feather: 8 }]),

  /* THE RETIRED TEN: `band` is the one each was made at, so whoever could wear one still can */
  fire_edge: old({ name: 'Fire Edge', kind: 'edge', raises: 'offense', key: 'edge_fire', band: 70, as: 'might_2' }),
  brute_edge: old({ name: 'Brute Edge', kind: 'edge', raises: 'offense', key: 'edge_brute', band: 70, as: 'might_2' }),
  small_brute_edge: old({ name: 'Lesser Brute Edge', kind: 'edge', raises: 'offense', key: 'edge_brute_small', band: 15, as: 'might_1' }),
  swarm_edge: old({ name: 'Swarm Edge', kind: 'edge', raises: 'offense', key: 'edge_swarm', band: 15, as: 'might_1' }),
  fire_ward: old({ name: 'Fire Ward', kind: 'ward', raises: 'defense', key: 'ward_fire_old', band: 40, as: 'fire_ward_1' }),
  brute_ward: old({ name: 'Brute Ward', kind: 'ward', raises: 'defense', key: 'ward_brute', band: 15, as: 'iron_ward_1' }),
  life_leech: old({ name: 'Life Leech', kind: 'leech', raises: 'heal', key: 'leech_life_old', band: 50, as: 'life_leech_2' }),
  small_life_leech: old({ name: 'Lesser Life Leech', kind: 'leech', raises: 'heal', key: 'leech_life_small', band: 15, as: 'life_leech_1' }),
  mana_leech: old({ name: 'Mana Leech', kind: 'leech', raises: 'mana', key: 'leech_mana', band: 55, pm: 20, leech: Object.freeze({ of: 'mana', pm: 20 }), tip: 'You restore Mana equal to {pct}% of the damage you deal.' }),
  small_mana_leech: old({ name: 'Lesser Mana Leech', kind: 'leech', raises: 'mana', key: 'leech_mana_small', band: 16, pm: 10, leech: Object.freeze({ of: 'mana', pm: 10 }), tip: 'You restore Mana equal to {pct}% of the damage you deal.' }),
});

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
/** Can this imbuement still be made? (A retired one is worn until its hours run out.) */
export const imbueMade = (id) => own(IMBUE_RULES, id) && IMBUE_RULES[id].parts !== null;
/** THE ROW AN IMBUEMENT PLAYS BY: a retired one's heir, else its own; null for no such id. Every size is read through here. */
export const imbueRuleOf = (id) => (own(IMBUE_RULES, id) ? IMBUE_RULES[IMBUE_RULES[id].as || id] : null);

/* the ground whose pack carries an item: where a part comes from, and whether that ground is open. The first grounds are rows of hunts.js,
   not packs, all open: their parts are IMBUE_ITEMS */
const PART_OPEN = (() => {
  const out = new Map(Object.keys(IMBUE_ITEMS).map((id) => [id, true]));
  for (const p of GROUND_PACKS) for (const id of Object.keys(p.items || {})) if (!out.has(id) || p.status === 'open') out.set(id, p.status === 'open');
  return out;
})();
/* what a condition may name (anything else would never hold) */
const METRICS = Object.freeze({ target_family: (v) => own(MONSTER_CLASSES, v), hit_element: (v) => v === 'physical' || ELEMENTS.includes(v) });

/** The item a made imbuement is: one stack an imbuement id. */
export const imbueItemOf = (id) => 'imbue_' + id;

/** The band of an imbuement: its tier's, or the one a retired one was made at. */
export const imbueBandOf = (id) => (own(IMBUE_RULES, id) ? (IMBUE_RULES[id].tier ? IMBUE.bands[IMBUE_RULES[id].tier - 1] : IMBUE_RULES[id].band) : null);

/** The imbuement parts, item id -> the imbuement ids it makes (catalogue-coherence's use for the part). */
export const imbuePartUses = () => {
  const out = new Map();
  for (const [id, r] of Object.entries(IMBUE_RULES)) for (const part of Object.keys(r.parts || {})) out.set(part, [...(out.get(part) || []), id]);
  return out;
};

/** Every problem with the rows (the table, or a planted copy), as text; [] when sound (tests/imbue.mjs; tools/gen-flame-temper.mjs refuses to write on any). */
export function validateImbues(rows = IMBUE_RULES) {
  const out = [];
  for (const [id, r] of Object.entries(rows)) {
    if (!own(IMBUE_SLOTS, r.kind)) out.push(id + ': kind ' + r.kind + ' has no slot');
    if (!['offense', 'defense', 'heal', 'mana', 'food', 'supply'].includes(r.raises)) out.push(id + ': raises ' + r.raises);
    if (r.as !== undefined) {
      const heir = own(rows, r.as) ? rows[r.as] : null;
      if (!heir || heir.as !== undefined || heir.kind !== r.kind) out.push(id + ': plays as ' + r.as + ', no row of its slot');
    } else {
      if (!(Number.isInteger(r.pm) && r.pm > 0 && r.pm < 1000)) out.push(id + ': size ' + r.pm + ' is no permille');
      if (typeof r.tip !== 'string' || !/\{pct\}/.test(r.tip)) out.push(id + ': tip has no {pct}');
      if (['heal', 'mana'].includes(r.raises) !== !!r.leech || (r.leech && r.leech.pm !== r.pm)) out.push(id + ': a leech pays its own size, and only a leech pays');
    }
    if (r.when && !(own(METRICS, r.when.metric) && METRICS[r.when.metric](r.when.eq))) out.push(id + ': condition ' + r.when.metric + ' ' + r.when.eq + ' matches nothing the fight has');
    if (r.when && (r.when.metric === 'target_family') !== (r.raises === 'offense')) out.push(id + ': ' + r.when.metric + ' is no condition of ' + r.raises);
    if (r.parts === null) { if (!(Number.isInteger(r.band) && r.band > 0)) out.push(id + ': a retired row keeps the band it was made at'); continue; }
    if (!(Number.isInteger(r.tier) && r.tier >= 1 && r.tier <= IMBUE.bands.length)) out.push(id + ': tier ' + r.tier);
    const parts = Object.entries(r.parts || {});
    if (!parts.length) out.push(id + ': no part');
    for (const [part, n] of parts) {
      if (!(Number.isInteger(n) && n > 0)) out.push(id + ': ' + n + ' of ' + part);
      if (PART_OPEN.get(part) !== true) out.push(id + ': part ' + part + ' is on no open ground');
    }
  }
  const keys = Object.values(rows).map((r) => r.key + ':' + (r.tier || 0));
  if (new Set(keys).size !== keys.length) out.push('two imbuements share a stacking key and a tier');
  for (const kind of Object.keys(IMBUE_SLOTS)) if (!Object.values(rows).some((r) => r.kind === kind && r.parts)) out.push('no ' + kind + ' row: a hero could not fill its three slots');
  return out;
}
