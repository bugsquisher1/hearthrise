// ════════════════════════════════════════════════════════════════════════
// src/data/power-ledger.js — THE POWER LEDGER'S RAMP AND SLICES (systems, lane/ledger-l1-l3, 2026-11-22).
//
// docs/design/redesign/19-power-ledger.md sections 1, 2 and 5 (lane L1). Every source of hero power past its Level and its gear base is a
// SLICE with one cap in steps (one step is one Level of rating, DANGER.powerStep). What a hero GROWS INTO ramps in to full size at
// rampLevel with one formula, never per node:
//   ramp(L) = min(1, L / rampLevel)
// THE RAMP NEVER TOUCHES WHAT A HERO FINDS (Tyler 2026-11-22: "Gear scaling with level seems wrong right? I don't want to punish people who
// are theory crafting or getting lucky with drops"): gear, Traits, Signatures and Temper count whole at every Level, and so do
// imbuements and the rest of the consumable slice, goods a hero buys with a band (21 D-16). Where luck comes from
// is the ground's gate on what drops (src/data/gear-steps.js maxRankAt), never a cap on what the hero wears.
// THE SLICES (19 section 1; the engine's clamp is src/core/power-ledger.js):
//   gear        Traits and the Signature together, at most conditionalStepsMax (src/data/gear-steps.js: it stays there), at every Level
//   build       talent ranks, crossroads, waystones and vows, at most buildStepsMax x ramp, on the NET of gains and costs (a
//               vow's cost always bites, so it may buy past the cap only by paying for it; costs are never clamped)
//   consumable  imbuements, the draught and the camp pot, at most consumableStepsMax, at every Level (they are BOUGHT with a band, not grown
//               into: an imbuement's band is its Level gate, wearAhead and the contest curve, 21 D-16, lane/designer-imbue-calls 2026-11-27)
//   temper      a steady meal's cut, at most temperStepsMax, at every Level. Temper's own ranks are item Levels in the gear part, at most
//               temperGearStepsMax on a whole kit (src/data/temper.js; tools/gen-flame-temper.mjs refuses a table past it)
//   clan        clan, castle, arena and event buffs, at most clanStepsMax, ZERO until clans ship (20-v030-the-roads.md: "a new clan slice
//               of 4 steps, zero until clans ship"; ledger row 16: a new source takes a slice or is refused)
// Party-scope rows count once a party, in the wearer's slice. Level, the gear base, Inner Flame, the risk stance, roles, party size,
// Premium and Blessings take no slice (19 section 1, rows 1 to 3 and 11 to 15), and neither does a side: the factions are looks and social
// only, row 17 at 0 steps (src/data/factions.js validateFactions refuses a side or a piece that names any key outside its shape).
//
// STARTING VALUES, NOT RULINGS (the Lab tunes them; in band is enough):
//   rampLevel 200          19 section 2: Level 200 is where a whole build is at full size (the third vow, the final form). Lever band 120 to 200 (V8)
//   buildStepsMax 14       19 section 1 row 7: the choice ceiling, 10% pace (1b and 17 v3 section 9: 5 to 10%)
//   consumableStepsMax 12  imbuement 4 each, draught 3, camp pot 2, held to 12 (owner 2026-12-23: imbuements twice the size; 6 before)
//   temperStepsMax 5       the slice's cap, which a steady meal's cut reads (src/core/hunt/amount.js heroRows)
//   temperGearStepsMax 10  19 section 1 row 4: ranks 1 to 5 on a whole kit, two gear steps a rank (one until 2026-12-22, systems audit item 16)
//   rankStepsMax 4         the Challenge's ranks at Level 200 with every spare point in it (owner 2026-12-22), on hits taken while taunting alone
//   synergyStepsMax 19     Traits that wait on a party member or an ability, 7% together beside the gear slice's 7.2% (owner 2026-12-24)
//   clanStepsMax 4         20-v030-the-roads.md: everything at once 55 + 4 = 59, under three tiers (60)
//
// PURE ESM. Data only. Imports nothing (src/data/gear-steps.js reads rampLevel here for maxRankAt).
// ════════════════════════════════════════════════════════════════════════

export const POWER_LEDGER = Object.freeze({
  rampLevel: 200,
  buildStepsMax: 14,
  consumableStepsMax: 12,
  /* the most a damage meal adds, alone or beside them: what it did before the imbuements doubled */
  mealStepsMax: 6,
  temperStepsMax: 5,
  temperGearStepsMax: 10,
  rankStepsMax: 4,
  clanStepsMax: 4,
  synergyStepsMax: 19,
});

/* THE SLICES, by the name a ledger row names (`slice`). `max` the cap in steps (null: the gear table's conditionalStepsMax), `ramps` true
   when the cap and its rows grow in with the hero's Level (only what a hero grows into), `signed` true when the cap holds the net of gains
   and costs (else gains only). */
export const LEDGER_SLICES = Object.freeze({
  gear: Object.freeze({ max: null, ramps: false, signed: false }),
  synergy: Object.freeze({ max: POWER_LEDGER.synergyStepsMax, ramps: false, signed: false }),
  build: Object.freeze({ max: POWER_LEDGER.buildStepsMax, ramps: true, signed: true }),
  /* whole at every Level (21 D-16): x ramp it made a Level 60 imbuement 0.6 of a step, a fraction the whole-step rounding then gave one hero
     and not another (CONFLICTS 2026-11-27 worn imbuements (2)) */
  consumable: Object.freeze({ max: POWER_LEDGER.consumableStepsMax, ramps: false, signed: false }),
  temper: Object.freeze({ max: POWER_LEDGER.temperStepsMax, ramps: false, signed: false }),
  /* the rows no lane writes since the three Roads (2026-12-23): they counted idle Talent points and the Challenge's ranks */
  ranks: Object.freeze({ max: POWER_LEDGER.rankStepsMax, ramps: false, signed: true }),
  /* closed (`open: false`): its cap is 0 until clans ship, so a row written early counts nothing */
  clan: Object.freeze({ max: POWER_LEDGER.clanStepsMax, ramps: false, signed: false, open: false }),
});

/** The ramp at hero Level `level`: min(1, L / rampLevel), 0 under Level 1 or for no Level. One division: exact on every engine. */
export const ramp = (level) => {
  const L = Number.isFinite(level) && level > 0 ? level : 0;
  return L >= POWER_LEDGER.rampLevel ? 1 : L / POWER_LEDGER.rampLevel;
};
