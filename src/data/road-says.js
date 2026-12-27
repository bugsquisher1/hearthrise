// src/data/road-says.js — WHAT THE TALENTS WINDOW SAYS ABOUT EACH ROAD, beside its rules (src/data/roads.js; owner approved 2026-12-23).
// For the page alone: the engine and the server never read it. One row a Road:
//   c1, c2    the names of its two picks of two        plus, minus   Strength and Tradeoff, where a hero picks the Road to follow
//   traits    three Traits (src/data/traits.js) that work toward the same end and add up: three slots, three keys (one of a key counts)
// tests/talents-iron.mjs holds every Road to one row, and its Traits to real ones a hero can find and wear together.
const says = (c1, c2, plus, minus, traits) => Object.freeze({ c1, c2, plus, minus, traits: Object.freeze(traits) });

export const ROAD_SAYS = Object.freeze({
  gatehouse: says('Defense Focus', 'Resilience', 'Damage reduction, health', 'Lower damage', ['last_file', 'first_rank', 'deep_roots']),
  vanguard: says('Attack Focus', 'Endurance', 'Primary and Rune Attack damage', 'More damage taken', ['rat_catcher', 'scorched_grip', 'hasks_bargain']),
  shieldwall: says('Cover', 'Command', 'Allies take less damage', 'Little personal protection', ['deep_roots', 'low_beam', 'floodmark']),
  duel: says('Attack Focus', 'Timing', 'Primary damage', 'Weaker Area abilities', ['pruning_cut', 'seam_sense', 'captains_due']),
  crosswind: says('Footing', 'Edge', 'Area damage', 'Lower health', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  blood_debt: says('Recovery', 'Repayment', 'Self-healing, damage while wounded', 'Less healing received', ['behind_the_bar', 'hasks_bargain', 'short_drop']),
  siege: says('Attack Focus', 'Timing', 'Primary damage, low-health enemies', 'More damage taken', ['pruning_cut', 'rat_catcher', 'captains_due']),
  landslide: says('Footing', 'Momentum', 'Area damage, lower enemy damage', 'Weaker basic attacks', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  anvil: says('Grit', 'Weight', 'Damage reduction, health', 'Lower damage', ['first_rank', 'low_beam', 'deep_roots']),
  bloodletting: says('Wounds', 'Pressure', 'Bleed damage', 'Weaker basic attacks', ['worrier', 'rat_catcher', 'lingering_wounds']),
  thresher: says('Swing', 'Momentum', 'Damage against groups', 'More damage taken', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  old_scars: says('Recovery', 'Grit', 'Self-healing, damage reduction', 'Lower damage', ['behind_the_bar', 'deep_roots', 'first_rank']),
  long_shot: says('Timing', 'Attack Focus', 'Single-target damage', 'Higher mana costs', ['hayloft', 'long_draw', 'seam_sense']),
  arrow_storm: says('Spread', 'Pace', 'Area and Rune Attack damage', 'Weaker Primary abilities', ['file_breaker', 'slack_water', 'wide_embers']),
  pathfinder: says('Signals', 'Trail Craft', 'Party damage', 'Lower personal damage', ['hayloft', 'raised_colors', 'slack_water']),
  breach: says('Bolts', 'Timing', 'Primary damage, armored targets', 'Weaker basic attacks', ['first_bloom', 'soft_scale', 'captains_due']),
  firing_line: says('Spread', 'Nerve', 'Area and Rune Attack damage', 'Higher mana costs', ['file_breaker', 'wide_embers', 'slack_water']),
  long_watch: says('Stores', 'Cover', 'Lower mana costs, stronger party food', 'Lower damage', ['slack_water', 'floodmark', 'first_rank']),
  hearthkeeper: says('Healing Focus', 'Care', 'Healing', 'Lower damage', ['field_dressing', 'high_and_dry', 'long_rite']),
  reckoning: says('Attack Focus', 'Timing', 'Staff damage', 'Lower healing', ['spore_dust', 'soft_scale', 'hard_frost']),
  withering: says('Curse Effect', 'Spread', 'Enemies deal less damage', 'Lower healing', ['spore_dust', 'long_rite', 'high_and_dry']),
  wildfire: says('Attack Focus', 'Timing', 'Area and Primary damage', 'More damage taken, higher mana costs', ['file_breaker', 'down_the_drain', 'low_lamp']),
  deep_frost: says('Chill Effect', 'Depth of Cold', 'Enemies deal less damage', 'Lower damage', ['snuffed', 'numbed', 'full_wick']),
  still_water: says('Barrier', 'Composure', 'Shields, lower mana costs', 'Less healing received', ['pike_wall', 'low_lamp', 'floodmark']),
  long_throw: says('Attack Focus', 'Timing', 'Single-target damage', 'Little personal protection', ['hayloft', 'seam_sense', 'early_start']),
  pinned_down: says('Timing', 'Pressure', 'Damage to slowed enemies', 'Higher mana costs', ['file_breaker', 'seam_sense', 'slack_water']),
  rear_guard: says('Footing', 'Cover', 'Allies take less damage', 'Lower damage', ['deep_roots', 'low_beam', 'first_rank']),
  harvest: says('Attack Focus', 'Momentum', 'Area damage', 'Weaker Primary abilities', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  short_chain: says('Momentum', 'Pressure', 'Damage to pulled enemies', 'Higher mana costs', ['file_breaker', 'sluice_rush', 'haul_in']),
  full_barn: says('Recovery', 'Care', 'Healing', 'Lower damage', ['behind_the_bar', 'long_rite', 'deep_roots']),
  pinwheel: says('Orbit', 'Pace', 'Area damage', 'Weaker Primary abilities', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  true_flight: says('Attack Focus', 'Timing', 'Single-target damage', 'Weaker Area abilities', ['hayloft', 'soft_scale', 'seam_sense']),
  near_at_hand: says('Cover', 'Care', 'Allies take less damage', 'Lower damage', ['deep_roots', 'low_beam', 'first_rank']),
  spreading_ink: says('Curse Effect', 'Pace', 'Curse damage', 'Weaker Primary abilities', ['spore_dust', 'low_lamp', 'file_breaker']),
  broken_seals: says('Curse Effect', 'Timing', 'Damage to Unwritten enemies', 'More damage taken', ['rams_head', 'down_the_drain', 'low_lamp']),
  red_ledger: says('Recovery', 'Endurance', 'Self-healing', 'Lower health', ['behind_the_bar', 'low_lamp', 'hasks_bargain']),
});
