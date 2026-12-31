// src/data/road-says.js — WHAT THE TALENTS WINDOW SAYS ABOUT EACH ROAD, beside its rules (src/data/roads.js; owner approved 2026-12-23).
// For the page alone: the engine and the server never read it. One row a Road:
//   c1, c2    the names of its two picks of two
//   traits    three Traits (src/data/traits.js) that work toward the same end and add up: three slots, three keys (one of a key counts)
// tests/talents-iron.mjs holds every Road to one row, and its Traits to real ones a hero can find and wear together.
const says = (c1, c2, traits) => Object.freeze({ c1, c2, traits: Object.freeze(traits) });

export const ROAD_SAYS = Object.freeze({
  gatehouse: says('Defense Focus', 'Resilience', ['last_file', 'first_rank', 'deep_roots']),
  vanguard: says('Attack Focus', 'Endurance', ['rat_catcher', 'scorched_grip', 'hasks_bargain']),
  shieldwall: says('Cover', 'Command', ['deep_roots', 'low_beam', 'floodmark']),
  duel: says('Attack Focus', 'Timing', ['pruning_cut', 'seam_sense', 'captains_due']),
  crosswind: says('Footing', 'Edge', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  blood_debt: says('Recovery', 'Repayment', ['behind_the_bar', 'hasks_bargain', 'short_drop']),
  siege: says('Attack Focus', 'Timing', ['pruning_cut', 'rat_catcher', 'captains_due']),
  landslide: says('Footing', 'Momentum', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  anvil: says('Grit', 'Weight', ['first_rank', 'low_beam', 'deep_roots']),
  bloodletting: says('Wounds', 'Pressure', ['worrier', 'rat_catcher', 'lingering_wounds']),
  thresher: says('Swing', 'Momentum', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  old_scars: says('Recovery', 'Grit', ['behind_the_bar', 'deep_roots', 'first_rank']),
  long_shot: says('Timing', 'Attack Focus', ['hayloft', 'long_draw', 'seam_sense']),
  arrow_storm: says('Spread', 'Pace', ['file_breaker', 'slack_water', 'wide_embers']),
  pathfinder: says('Signals', 'Trail Craft', ['hayloft', 'raised_colors', 'slack_water']),
  breach: says('Bolts', 'Timing', ['first_bloom', 'soft_scale', 'captains_due']),
  firing_line: says('Spread', 'Nerve', ['file_breaker', 'wide_embers', 'slack_water']),
  long_watch: says('Stores', 'Cover', ['slack_water', 'floodmark', 'first_rank']),
  hearthkeeper: says('Healing Focus', 'Care', ['field_dressing', 'high_and_dry', 'long_rite']),
  reckoning: says('Attack Focus', 'Timing', ['spore_dust', 'soft_scale', 'hard_frost']),
  withering: says('Curse Effect', 'Spread', ['spore_dust', 'long_rite', 'high_and_dry']),
  wildfire: says('Attack Focus', 'Timing', ['file_breaker', 'down_the_drain', 'low_lamp']),
  deep_frost: says('Chill Effect', 'Depth of Cold', ['snuffed', 'numbed', 'full_wick']),
  still_water: says('Barrier', 'Composure', ['pike_wall', 'low_lamp', 'floodmark']),
  long_throw: says('Attack Focus', 'Timing', ['hayloft', 'seam_sense', 'early_start']),
  pinned_down: says('Timing', 'Pressure', ['file_breaker', 'seam_sense', 'slack_water']),
  rear_guard: says('Footing', 'Cover', ['deep_roots', 'low_beam', 'first_rank']),
  harvest: says('Attack Focus', 'Momentum', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  short_chain: says('Momentum', 'Pressure', ['file_breaker', 'sluice_rush', 'haul_in']),
  full_barn: says('Recovery', 'Care', ['behind_the_bar', 'long_rite', 'deep_roots']),
  pinwheel: says('Orbit', 'Pace', ['file_breaker', 'sluice_rush', 'rat_catcher']),
  true_flight: says('Attack Focus', 'Timing', ['hayloft', 'soft_scale', 'seam_sense']),
  near_at_hand: says('Cover', 'Care', ['deep_roots', 'low_beam', 'first_rank']),
  spreading_ink: says('Curse Effect', 'Pace', ['spore_dust', 'low_lamp', 'file_breaker']),
  broken_seals: says('Curse Effect', 'Timing', ['rams_head', 'down_the_drain', 'low_lamp']),
  red_ledger: says('Recovery', 'Endurance', ['behind_the_bar', 'low_lamp', 'hasks_bargain']),
});
