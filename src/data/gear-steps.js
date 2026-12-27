// ════════════════════════════════════════════════════════════════════════
// src/data/gear-steps.js — PLAIN GEAR COUNTED IN STEPS, AND THE TRAIT BUDGET (designer, lane/g-gear-steps and lane/traits-20, 2026-11-22).
//
// docs/design/redesign/04-math-strategy.md sections 1 and 10, 02-architecture.md package 2, 12-targets.md sections 3.3, 7 and 8.
// Tyler 2026-11-22: "we aren't using the old tier item levels". On a ground the Danger scale opens on (src/data/danger.js
// DANGER_GROUNDS) a piece is its ITEM LEVEL and nothing else: no armor table, no attack table, no value ladder. Grounds off the scale
// keep src/data/gear-tiers.js until R10 moves them.
//
// THE INTERFACE (the engine's power step, lane R9, reads it; .claude/coordination/HANDOFFS.md 2026-11-22 lane/g-gear-steps):
//   a worn piece of item Level iL in slot s adds   iL x GEAR_STEPS.slotPm[s] / 1000   steps to the hero's GEAR part
//   the slot weights sum to 1000, so a whole kit at item Level X is a gear part of exactly X (an empty slot adds 0)
//   a two-handed weapon also fills the shield's weight (GEAR_STEPS.twoHand), so no style loses a slot's share for its weapon
//   the gear part then enters the hero's rating at the engine's own `weightGear` (04 section 1; R9's lever, not this file's)
// A TIER is exactly `tierSteps` item Levels (tierLevel). Tier 0 is the starting kit. A ground drops ONE base tier at every depth
// (12-targets 3.3); depth raises only the Rare odds and the Trait's rank (rankDepths).
// WEAR AHEAD: a piece of item Level iL is worn from hero Level iL - wearAhead (never under 1), so a company at a ground's entry Level
// wears that ground's base, and a kit can never run more than wearAhead steps past its hero (04 section 10). FIXED at every Level (Tyler
// 2026-11-22, dropping lane L2's min(10, floor(L / 6)): "I don't want to punish people who are theory crafting or getting lucky with drops").
// THE RANK A GROUND ROLLS (lane loot-choices, 2026-12-12, replacing 19 section 2's ramp gate on drops): rank r rolls on a ground once its
// entry Level reaches GEAR_STEPS.rankFrom[r - 1]: rank 1 on every ground, rank 2 from entry 40, rank 3 from entry 85 (maxRankAt; src/data/
// danger.js DANGER_GROUNDS maxRank). The gate is on what DROPS, never on what a hero wears; depth still opens ranks inside a ground (rankDepths).
// CARRY-OVER (02 package 2, 19 section 5 L3): a crafter moves one Trait from an old piece onto a new base of the SAME slot whose tier is
// the old one's or higher (carryOver below), so a Trait never travels down to an easier base. The bench is wave 4's; this is its rule.
//
// STARTING VALUES, NOT RULINGS (the Lab tunes them; in band is enough):
//   tierSteps 20        04 section 1's worked value: at powerStep 0.35% a tier is +7.2% of power; R9 is done when a tier moves the
//                       held step by about 20 (11-build-audit R9)
//   wearAhead 10        JUDGMENT: half a tier. Muster Barrows opens at Level 55 and drops item Level 60, worn from 50
//   slotPm              the weapon over a third (owner 2026-12-25, "gear should matter a ton": a new weapon alone moved a party 1.5%), the rest as they
//                       stood to each other: the body the largest armor share, jewelry small. Sums to 1000
//   traitSteps 4/7/10   A TRAIT'S BUDGET, and what a carry is priced on (CARRY; the server's hr_carry_terms). 04 section 10: rank 1 to rank 3 spans 6 steps, under a third of a tier, so which Trait matters more than how
//                       high. A Trait's steps are steps of the hero's GEAR PART (the unit of a whole kit's item Level) and are NOT
//                       weighted by slot, so a rank is worth the same on a ring as on a weapon (04 guard 1)
//   traitPower 2        HOW HARD A BUDGET STEP LANDS (Tyler 2026-12-25, yes to Traits twice as strong): every Trait's steps, a trade's gain and its
//                       cost are this many times their budget in a fight and on their card (3 / 5 / 7%, shownPct). Apart from the budget, so no
//                       price moves and no server file changes. A set of nine damage Traits printed 16% and was worth 5: each holds about a
//                       third of the time. The one always on in a fight (Thin Ice, `in_fight`) lands its budget, not twice it: at twice it beat
//                       every other body Trait for any hero who heals nobody (5% at all times against about 2%)
//   conditionalStepsMax 20   the most ONE source is worth, one tier (04 guard 3): a Trait's budget, a trade's gain, a mark, an enchant, a
//                       bane (src/core/hunt/amount.js held), each saying that number on its card. NEVER a limit on their sum: it was one until
//                       2026-12-25 (Tyler: "all these %'s should add up"), so a hero with three Traits up got two and no card said so.
//                       A whole kit of Traits can now outlast a tier, on purpose. So can one piece: a rank 3 Trait outweighs its slot's next base (a weapon's tier is 20 x 36% = 7.2
//                       gear steps), so a good Rare lives several tiers, and carry-over (02 package 2) moves its Trait to a new base
//   traitAverageSharePm 500  a Trait's worth averaged over every ground is at most half its best case (04 guard 2)
//   dominanceMaxPm 400       no Trait in the best kit on more than 40% of slot, seat and ground cells (04 guard 4)
//   rankDepths 1/8/15        the depth each rank starts at on a 20-depth band (12-targets 3.3, re-cut to three ranks here)
//
// THE PIECE: one account-owned row (slot, base, tier, Traits and ranks, rarity, find line, escrow state) and its market rules, in
// docs/design/redesign/12-targets.md section 8 and 13-market.md section 2.3. Temper stays with the hero's slot, never the piece.
//
// TRAITS ROLL (v0.3.0, lane/traits-live). The 40 rows are src/data/traits.js (lane/traits-20); the 15 homed on an open ground roll, on
// Rares and Very Rares (src/core/trait-roll.js, DROP_HOURS.rolls), on the server's switches, and `traitsLive` below is their twin in data. The engine plays a
// worn Trait (src/core/hunt/trait-rules.js) only on a hero the server's read hands one. tests/gear-steps.mjs holds the rows' shape and who
// may import either file.
//
// PURE ESM. Data only. Imports only src/data/traits.js (re-exported below).
// ════════════════════════════════════════════════════════════════════════

import { TRAITS as TRAIT_ROWS } from './traits.js';

export const GEAR_STEPS = Object.freeze({
  tierSteps: 20,
  wearAhead: 10,
  /* permille of the gear part a slot carries at its item Level (src/data/gathering.js EQUIP_SLOTS, ammo excluded: ammo is a supply) */
  slotPm: Object.freeze({
    weapon: 360, shield: 64, body: 96, pants: 72, helmet: 56, boots: 48, gloves: 48, belt: 40, cape: 48,
    necklace: 56, ring1: 40, ring2: 40, earrings: 32,
  }),
  /* a two-handed weapon carries these slots' weights together */
  twoHand: Object.freeze(['weapon', 'shield']),
  /* a Trait of rank 1, 2, 3 is worth this many steps on the cell that suits it best (04 guard 1: one budget a rank, every Trait) */
  traitSteps: Object.freeze([4, 7, 10]),
  /* a TRADE Trait (traits.js trade, Hask's Bargain): its offense rises by tradeSteps while its defense falls by traitSteps of the same
     rank, so its net (7-4, 13-7, 18-10) stays under one rank's budget, and its gain under conditionalStepsMax (GS-3) */
  tradeSteps: Object.freeze([7, 13, 18]),
  traitPower: 2,
  /* THE PERCENT A TRAIT CARD SHOWS (the Coordinator 2026-11-22: clean numbers). The steps above x traitPower are the source: at powerStep
     0.35% a rank is 2.83 / 5.01 / 7.24%, a trade's gain 5.01 / 9.51 / 13.40%. These round them, each within a quarter of a point (GS-3) */
  shownPct: Object.freeze({ rank: Object.freeze([3, 5, 7]), tradeGain: Object.freeze([5, 9.5, 13.5]),
    /* one always on in a fight: its budget as it stands */
    always: Object.freeze({ rank: Object.freeze([1.5, 2.5, 3.5]), tradeGain: Object.freeze([2.5, 4.5, 6.5]) }) }),
  /* A TRAIT'S OWN SIZE (owner 2026-12-24; a row's `size`, else traitSteps and shownPct above). A Trait that waits on a party member or an
     ability is on for about a third of a hunt, so it is worth more while it is: `synergy`, or `synergyParty` where the whole party gains it, in
     the ledger's synergy slice (power-ledger.js), beside the ordinary ones: both add up. `rarely` is on for under about a
     seventh. Averaged over a hunt each is worth about what an ordinary Trait is, so a carry and the upgrade pick still price a rank alone */
  traitSizes: Object.freeze({
    synergy: Object.freeze({ steps: Object.freeze([11, 15, 19]), shown: Object.freeze([8, 11, 14]), slice: 'synergy' }),
    synergyParty: Object.freeze({ steps: Object.freeze([7, 10, 13]), shown: Object.freeze([5, 7, 9.5]), slice: 'synergy' }),
    /* the eight of Levels 32 to 50 (owner 2026-12-23), each at the percent agreed on the rank its home drops (twice it since 2026-12-25): at most 14%, so one
       that starts there grows no further. `top`: the last rank that adds anything; a carry raises it no higher and charges for no more */
    synergy6: Object.freeze({ steps: Object.freeze([17, 18, 19]), shown: Object.freeze([12.5, 13.5, 14]), slice: 'synergy' }),
    synergy7: Object.freeze({ steps: Object.freeze([19, 19, 19]), shown: Object.freeze([14, 14, 14]), slice: 'synergy', top: 1 }),
    synergy7Late: Object.freeze({ steps: Object.freeze([15, 19, 19]), shown: Object.freeze([11, 14, 14]), slice: 'synergy', top: 2 }),
    synergy6Late: Object.freeze({ steps: Object.freeze([14, 17, 19]), shown: Object.freeze([10.5, 12.5, 14]), slice: 'synergy' }),
    synergy5Late: Object.freeze({ steps: Object.freeze([11, 14, 17]), shown: Object.freeze([8, 10.5, 12.5]), slice: 'synergy' }),
    rarely: Object.freeze({ steps: Object.freeze([8, 11, 14]), shown: Object.freeze([5.5, 8, 10.5]), slice: 'gear' }),
  }),
  /* a Trait's slot (src/data/traits.js) and the equip slots it sits in: a ring Trait fits either ring */
  traitSlots: Object.freeze({
    weapon: Object.freeze(['weapon']), shield: Object.freeze(['shield']), body: Object.freeze(['body']), pants: Object.freeze(['pants']),
    helmet: Object.freeze(['helmet']), boots: Object.freeze(['boots']), gloves: Object.freeze(['gloves']), belt: Object.freeze(['belt']),
    cape: Object.freeze(['cape']), necklace: Object.freeze(['necklace']), ring: Object.freeze(['ring1', 'ring2']), earrings: Object.freeze(['earrings']),
  }),
  /* THE VERY RARE PAIR RULE (12-targets 8.1): the first Trait from the ground's pool for the slot, the second any other Trait of the
     slot, never two of one key, never a pair listed here (ids sorted, joined by '+'; the server refuses them too, hr_piece_rules).
       no wearer  (12-targets 8.14) the two Traits belong to two different heroes, so no one hero gets even a fifth of both: a healer's body
                  with a melee hero's Trait, a healing weapon with a bow's. A Very Rare that works like a Rare is a let-down
       runaway    a pair is NOT banned for being the best: the best pairs are the ones to hunt for (owner 2026-12-23). Only one past
                  veryRareRunaway would be: the best of its slot for cellsPm of the heroes measured, or leadSteps (a whole rank 3 Trait) ahead of
                  the next pair on average where it wins. None is: the widest lead is 3 steps */
  veryRareRunaway: Object.freeze({ cellsPm: 800, leadSteps: 10 }),
  veryRareBanned: Object.freeze([
    'damped_down+long_draw', 'bog_footing+briar_salve', 'bog_footing+empty_wagon', 'bog_footing+field_dressing', 'behind_the_bar+scorched_grip',
    'scorched_grip+slaked_lime', 'pyre_tender+short_drop', 'candle_stub+short_drop', 'high_and_dry+short_drop', 'liquor_soak+packed_ice',
    'crag_shelter+slag_skin', 'long_burn+scorched_grip',
    /* the eighteen of 2026-12-24 beside a Trait their hero cannot use */
    'smoke_sight+stair_bearer', 'hard_frost+smoke_sight', 'fresh_ash+liquor_soak', 'liquor_soak+throw_line', 'bottom_of_the_quiver+watering_round', 'bottom_of_the_quiver+going_under', 'cut_down+last_muster', 'dunns_warning+last_muster', 'last_muster+quench', 'evergreen+last_muster',
    /* the eight of 2026-12-24 beside a Trait their hero cannot use (traits.js `users`) */
    'pyre_tender+shoulder_to_shoulder', 'candle_stub+shoulder_to_shoulder', 'high_and_dry+shoulder_to_shoulder', 'empty_wagon+lingering_wounds',
    'briar_salve+lingering_wounds', 'field_dressing+lingering_wounds', 'behind_the_bar+haul_in', 'haul_in+slaked_lime', 'haul_in+long_burn', 'damped_down+spare_bolt',
    /* the eighteen beside the eight */
    'green_wood+lingering_wounds', 'last_muster+reciprocity',
  ]),
  /* THE ROLL (the designer, lane/band-floor 2026-11-22; 24-content-pipeline.md G8; the wave-4 roller follows it). A Rare is the piece
     that dropped, so its SLOT comes first (slotFirst: the drop table's own roll), then ONE Trait, uniformly, from the (ground, slot)
     CELL: the Traits whose home is the ground and whose slot is the piece's. A new Trait then dilutes only its own cell, never the
     ground's other chases, and at most cellMax Traits a cell means no chase slows past half (a third would cut each to a third). A
     cell whose ground never drops its slot rolls nothing (its Traits wait for a home that does: tests/content-coherence.mjs CC-8), and
     a scale ground's rollable Traits serve at least seatsMin seats (CC-1). tests/gear-steps.mjs GS-5 holds every cell to cellMax.
     baseFit 'worn' (the designer, lane/designer-pity 2026-11-26, 12-targets 8.6): the found piece's BASE is the ground's piece of that slot
     of the kind its finder wears there (src/core/drop-rate.js kindOf), so a Rare is a piece its finder can put on; any of them when it
     wears none there. The Trait stays the market's question; the base never is. 'uniform' is the Lab's what-if */
  /* baseFit 'seat' (the designer, lane loot-choices 2026-12-12): every account hunts as a four, so a Rare's base is the kind of the hero at the
     kill who plays the seat its Trait is sized for (traits.js best), else the finder's: a healer's Trait the tank finds comes as the
     healer's cloth, a piece the four can wear. 'worn' (the finder's always) and 'uniform' stay the Lab's what-ifs */
  /* soloCellMax (the designer, lane/hunt-drops 2026-12-20): a ground that drops ONE Trait slot (the Mill Cellar's helmets) holds its whole
     pool, up to one Trait a seat, in that cell. Slot first then changes nothing: one cell of five dilutes as five cells of one do */
  traitRoll: Object.freeze({ slotFirst: true, cellMax: 2, soloCellMax: 5, seatsMin: 2, baseFit: 'seat' }),
  conditionalStepsMax: 20,
  /* WHAT A PIECE'S RARITY ADDS, in item Levels on its slot (owner 2026-12-23; src/core/gear-level.js, stats only). A Very Rare is a whole
     tier's stats ahead of its plain base, so it is replaced a tier later, never kept for good; a Signature half a tier more. JUDGMENT, measured
     with a kit of each. `ownLevels`: an item whose row is its rarity: a Tower weapon (one Trait, the Tower's prize), a Catacombs helmet or
     boots (its own attribute), and a named item that always carries a Trait (a Rare in all but its name). Each
     carries 3 more since 2026-12-26 (Tyler: "every Rare gets the Fine bonus built in"), what a Fine piece had over its base (FINE.levels) */
  rarityLevels: Object.freeze({ rare: 13, very_rare: 23, hearthforged: 23, signature: 33 }),   // forging adds a Trait, never stats
  ownLevels: Object.freeze({ tower: 23, catacombs: 13, fixedTrait: 13 }),
  traitAverageSharePm: 500,
  dominanceMaxPm: 400,
  rankDepths: Object.freeze([1, 8, 15]),
  /* THE ENTRY LEVEL EACH RANK FIRST ROLLS AT (the designer, lane loot-choices 2026-12-12, /mnt/project-files/loot-choices/design-note.md;
     replaces 19 section 2 rule 2's ramp gate on drops): rank 1 on every ground from Level 1, rank 2 from entry 40 (Hask's Ford on, which opens at 40 since 2026-12-13), rank 3
     from entry 85 (Krell's Hold on). Tyler 2026-12-12: "when I get back from a hunt I expect some upgrades and choices to make". Under the
     ramp gate the first 45 Levels found no Rare at all. Rising whole Levels, one a rank, rank 1 at Level 1 */
  rankFrom: Object.freeze([1, 40, 85]),
  /* CARRY-OVER (the header): only onto a base of the same slot ('same') whose tier less the old base's tier is at least tierMin */
  carryOver: Object.freeze({ slot: 'same', tierMin: 0 }),
  /* how many Traits a piece of each rarity carries (02 package 2). Two Traits on one piece never share a stacking key */
  traitsByRarity: Object.freeze({ rare: 1, very_rare: 2, hearthforged: 3 }),
  /* 04 guard 5: each rarity's roll rises after each miss so the long-run rate is the stated one (the one pity, 12-targets 8.6: src/core/
     personal-loot.js pityChance and PERSONAL_LOOT its curve; src/data/drop-hours.js the hours it holds). One switch a rarity */
  pity: Object.freeze({ rare: true, very_rare: true }),
  /* TRAITS ROLL IN v0.3.0 (lane/traits-live, 2026-12-05): the data's twin of the server's switches, which 1136-arm-traits.sql lights
     (trait_drops: the settle's roll; trait_pieces: the piece table's readers, worn Traits included). The settle hands the engine a roll, and
     a hero its worn Traits, only from the server's own read (tests/drop-formula.mjs DF-6, tests/hunt-core/trait-rules.mjs `live`, both red
     if this goes back to false), and content-coherence CC-3 / CC-8 are reds now, not warnings. Which rarities: DROP_HOURS.rolls */
  traitsLive: true,
});

/* CARRY-OVER'S PRICE (systems, lane/flame-temper-build, 2026-11-22; docs/design/redesign/21-flame-temper-imbue-loot.md section 2.3). An
   Artificing job moves EVERY Trait of a piece, with its rank and the piece's rarity (D-6), onto a PLAIN base of the same slot and the same or a
   higher tier (carryOver above); the old piece is destroyed and nothing rolls. For each Trait it takes partsBase + rank rare parts from the
   Trait's home ground (its `source` pack's uncommon rows), and hoursPerStepPm / 1000 hours of wage a Trait step (traitSteps) at the new base's
   item Level, burned; workPm / 1000 work-hours of an Artificing hero. The price rule: a carry stays under the same piece bought new at the
   new tier (13-market 3.2): at 0.65 a rank 3 carry is 6.5 hours of wage. STARTING VALUES (21 levers, bands): hoursPerStepPm 500 (300 to 1000),
   partsBase 2 (1 to 4), workPm 1000 (500 to 2000). src/core/carry-over.js quotes it; the job (hr_carry_over) is owed with trait_pieces. */
/* hoursPerStepPm 650 (lane loot-choices 2026-12-12; was 500): every ground from the Mill Cellar is a Trait home, so a piece of item Level 0
   can be carried to Level 160 and sold, and at 500 a Very Rare 1+1 did that for 17,060 gold over selling it as found (tests/carry-over-db.mjs
   CO-7, Security R-1). 650 holds every rarity and rank with margin (the edge is about 590), inside the band */
export const CARRY = Object.freeze({ hoursPerStepPm: 650, partsBase: 2, workPm: 1000 });

/** The item Level of base tier `tier` (tier 0 is the starting kit). */
export const tierLevel = (tier) => tier * GEAR_STEPS.tierSteps;

/** The highest Trait rank (1-based; 0 = none rolls) on a ground whose entry Level is `entryLevel`: the ranks whose GEAR_STEPS.rankFrom
    Level it has reached (the header's THE RANK A GROUND ROLLS, re-cut by lane loot-choices). 0 for anything but a whole Level of 1 or more. */
export const maxRankAt = (entryLevel) => {
  if (!Number.isInteger(entryLevel) || entryLevel < 1) return 0;
  return GEAR_STEPS.rankFrom.filter((from) => entryLevel >= from).length;
};

/* THE TRAITS live in src/data/traits.js (lane/traits-20: the 40 Tyler picked). Re-exported here so a scale ground row reads its pool
   from the gear table it already imports (danger.js DANGER_GROUNDS traits). */
export { TRAITS, traitPool } from './traits.js';

/* A PLAIN ITEM'S OWN TRAITS (a named piece's, traits.js fixedOn: the Barrow-King's Mantle and the Tower weapons), item -> [{ id, rank }] in
   the Traits' order. The server plays them on whoever wears the item (tools/gen-trait-pieces.mjs hr_piece_fixed, hr_worn_traits_of); the
   screens name them on the item (src/shell/piece-words.js). */
const FIXED = new Map();
for (const [id, t] of Object.entries(TRAIT_ROWS).sort(([, a], [, b]) => a.n - b.n)) {
  for (const [item, rank] of Object.entries(t.fixedOn || {})) FIXED.set(item, Object.freeze([...(FIXED.get(item) || []), Object.freeze({ id, rank })]));
}
const NO_TRAITS = Object.freeze([]);
/** The Traits plain item `itemId` always carries, [{ id, rank }] ([] for none: a plain piece rolls its Traits, never carries one). */
export const fixedTraitsOf = (itemId) => (typeof itemId === 'string' && FIXED.has(itemId) ? FIXED.get(itemId) : NO_TRAITS);

const lands = (steps) => Object.freeze(steps.map((n) => n * GEAR_STEPS.traitPower));
const PLAIN_SIZE = Object.freeze({ steps: lands(GEAR_STEPS.traitSteps), shown: GEAR_STEPS.shownPct.rank, gain: lands(GEAR_STEPS.tradeSteps), gainShown: GEAR_STEPS.shownPct.tradeGain, slice: 'gear' });
const ALWAYS_SIZE = Object.freeze({ steps: GEAR_STEPS.traitSteps, shown: GEAR_STEPS.shownPct.always.rank, gain: GEAR_STEPS.tradeSteps, gainShown: GEAR_STEPS.shownPct.always.tradeGain, slice: 'gear' });
const SIZES = Object.freeze(Object.fromEntries(Object.entries(GEAR_STEPS.traitSizes).map(([k, z]) => [k, Object.freeze({ ...PLAIN_SIZE, ...z, steps: lands(z.steps) })])));
/* an act's (traits.js `does`): its own amounts shown, a plain Trait's steps for what a rank costs */
const ACT_SIZES = new Map(Object.values(TRAIT_ROWS).filter((t) => t.does).map((t) => [t, Object.freeze({ ...PLAIN_SIZE, shown: t.amounts })]));
/** What Trait row `row` is worth by rank: { steps (as a fight adds them: the budget x traitPower), shown (what its card says), gain and gainShown (a trade's gain, the same two), slice (the ledger's), top? (the last rank that adds anything) }. @returns {any} */
export const traitSizeOf = (row) => (row && row.does ? ACT_SIZES.get(row) || PLAIN_SIZE : row && row.size ? SIZES[row.size] : row && row.when && row.when.metric === 'in_fight' ? ALWAYS_SIZE : PLAIN_SIZE);
