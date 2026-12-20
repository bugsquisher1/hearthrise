// ════════════════════════════════════════════════════════════════════════
// src/data/text/farm.js — THE FARM WINDOW'S WORDS (src/shell/windows/farm.js).
//
// One row per sentence, read by t('farm.<key>') (src/render/player-text.js).
// {name} is filled by the window; a row of { one, other } forms is picked by
// {count}. Rows that run on as one line are joined by a space, or by ". " for
// the plot's notes, which carry no final period.
// ════════════════════════════════════════════════════════════════════════

export const FARM_TEXT = Object.freeze({
  /* The farm's own refusals, by the server's code (some codes mean something else elsewhere: `not_ready` is the party's too). */
  refused_not_ready: 'Not ready yet',
  refused_empty_plot: 'Plot empty',
  refused_plot_occupied: 'Plot in use',
  refused_plot_cap: 'No room for another plot',
  refused_insufficient_seed: 'No seeds (sold at the Shop)',
  refused_level_too_low: 'Farming level too low',
  refused_plot_tier_locked: 'Requires a higher plot tier',
  refused_still_watered: 'Still watered',
  refused_water_capped: 'Plot fully watered',
  refused_already_ready: 'Ready to harvest',
  refused_day_budget: 'Daily farming limit reached',
  refused_farm_level_too_low: 'Farming level too low for the next tier',
  refused_cannot_afford: 'Not enough gold',
  refused_stale_level: 'Your plots changed. Check the price.',
  refused_max_plot_level: 'Plots at top tier',
  refused_no_seed_for_sale: 'Seed not sold in the Shop',
  refused_quote_changed: 'The seed price changed. Check it and press again.',
  refused_nothing_to_tend: 'Nothing to tend',

  /* The window's frame. */
  /* the land is the account's: a crop any hero planted is any hero's to harvest, into that hero's bag (tests/shared-farm.mjs F2; QA pass 14) */
  shared: 'All your heroes share this land and one Farming Level. Any of them can harvest any plot.',
  plots_aria: 'Plots',
  open_shop: 'Open Shop',
  tier_head: 'Soil',
  purse: 'Gold: {gold}',
  land_room: { one: 'You can plant {count} plot.', other: 'You can plant {count} plots.' },
  land_extra: { one: '{count} extra plot disappears after you harvest it.', other: '{count} extra plots disappear after you harvest them.' },

  /* One plot. */
  plot_aria_ready: '{crop}, ready',
  plot_aria_growing: '{crop}, growing',
  plot_aria_empty: 'Empty plot {n}: plant a seed',
  plot_empty: 'Empty',
  plot_ready: 'Ready',
  plot_left: '{time} left',
  plot_checking: 'Checking…',
  press_ready: '{crop} is ready to harvest.',
  press_growing: '{crop} is ready in {time}.',
  time_under_minute: 'under a minute',
  planted_by: 'Planted by {name}',
  planted_by_hero: 'Planted by another hero',
  note_extra: 'This extra plot goes away after you harvest it',
  note_regrows: 'Grows back after every harvest',
  note_last_harvest: 'Last harvest (withers after)',
  note_regrows_n: { one: 'Regrows {count} more time', other: 'Regrows {count} more times' },
  harvest: 'Harvest',
  harvest_regrows: 'Harvest (grows back)',
  harvest_regrows_n: { one: 'Harvest (grows back {count} more time)', other: 'Harvest (grows back {count} more times)' },
  harvest_replant: 'Harvest and replant',
  harvest_clear: 'Harvest and clear',
  harvest_only: 'Harvest only',
  plant: 'Plant',
  water: 'Water',
  watered: 'Watered',
  /* under the plots while one still grows: what the press does (src/core/farm.js WATER_RATE, WATER_WINDOW_H; hr_farm_water) */
  water_does: 'Watering makes a crop grow twice as fast for 2 h.',

  /* The seed picker. */
  sow_head: 'Plant in plot {n}',
  why_reading: 'Loading Farming level…',
  why_farming: 'Needs Farming {level}',
  why_tier: 'Needs plot tier {tier}',
  why_no_seeds: 'No seeds',
  /* No seed and the Shop sells it: the label after it is the link to the Shop's row for that seed (src/shell/goto.js); farm.js decides the link, never by these words. */
  why_no_seeds_head: 'No seeds',
  shop_sells_seeds: 'Shop: {price}',
  seed_line: 'Grows in {hours} h. {status}',
  seeds_in_bag: { one: '{held} seed in bag', other: '{held} seeds in bag' },
  seeds_in_bag_storage: { one: '{held} seed in bag and Storage', other: '{held} seeds in bag and Storage' },
  sow_all: 'Plant {n} empty plots',
  no_seed_to_plant: 'No seeds (sold at the Shop)',
  /* What a crop makes, under its seed row (src/data/drinks.js, then the Cooking rows that take it). */
  makes_drink: 'Makes {drink} (+{mana} mana)',
  makes_food: 'Cooked into {foods}',

  /* Tend the field (supabase/migrations/1017-tend-the-field.sql): the server's bill, then one press. */
  tend_head: 'Tend the field',
  tend_pick: 'Plant with',
  tend_pick_own: 'The same crop as before',
  /* a field never planted has no crop of its own to go back in (src/shell/windows/farm-tend.js ownCrop; QA pass 15) */
  tend_pick_none: 'Pick a crop',
  tend_harvest: { one: 'Harvests {count} ready plot', other: 'Harvests {count} ready plots' },
  tend_plant_own: { one: 'Replants {count} plot (same crop)', other: 'Replants {count} plots (same crop)' },
  tend_plant_pick: { one: 'Plants {crop} in {count} plot', other: 'Plants {crop} in {count} plots' },
  tend_water: { one: 'Waters {count} plot', other: 'Waters {count} plots' },
  tend_seed_have: 'Uses {qty} {seed} you have',
  tend_seed_have_buy: 'Uses {qty} {seed} and buys {more} more for {gold}',
  tend_seed_buy: 'Buys {qty} {seed} for {gold}',
  tend_empty_unplanted: { one: 'Plot {plots} is empty. Pick a crop to plant it.', other: 'Plots {plots} are empty. Pick a crop to plant them.' },
  tend_empty_level_too_low: { one: 'Plot {plots} stays empty. {crop} requires Farming {level}.', other: 'Plots {plots} stay empty. {crop} requires Farming {level}.' },
  tend_empty_plot_tier_locked: { one: 'Plot {plots} stays empty. {crop} needs better soil (tier {level}).', other: 'Plots {plots} stay empty. {crop} needs better soil (tier {level}).' },
  tend_empty_no_seed_for_sale: { one: 'Plot {plots} stays empty. You have no {seed}, and the Shop doesn\'t sell it.', other: 'Plots {plots} stay empty. You have no {seed}, and the Shop doesn\'t sell it.' },
  tend_empty_cannot_afford: { one: 'Plot {plots} stays empty. You have no {seed} and not enough gold to buy it.', other: 'Plots {plots} stay empty. You have no {seed} and not enough gold to buy it.' },
  tend_nothing: 'The field needs nothing now.',
  tend_go: 'Tend the field',
  tend_go_gold: 'Tend the field for {gold}',
  tending: 'Tending the field…',
  tended_harvest: 'Harvested {items}',
  tended_planted: { one: 'Planted {count} plot', other: 'Planted {count} plots' },
  tended_watered: { one: 'Watered {count} plot', other: 'Watered {count} plots' },
  tended_xp: '+{xp} Farming XP',
  tended_bought: 'Bought {seeds} for {gold}',
  tended_failed_harvest: 'Plot {n} was not harvested',
  tended_failed_plant: 'Plot {n} was not planted',
  tended_failed_water: 'Plot {n} was not watered',

  /* The plot tier. */
  tier_grows: 'Your soil grows {crops}.',
  tier_next: 'Better soil adds {crops}. Improving it needs Farming {level}.',
  tier_top: 'Your soil is the best there is.',
  tier_crop_needs: '{crop} (Farming {level})',
  improve: 'Improve the soil for {price}',
  improve_top: 'Top tier',

  /* What a press says, from the server's answer. */
  planting: 'Planting…',
  planting_in: 'Planting {crop} in plot {n}…',
  planted_in: 'Planted {crop} in plot {n}',
  planted_many: { one: 'Planted {crop} in {count} plot', other: 'Planted {crop} in {count} plots' },
  planted_stopped: 'Stopped at plot {n}: {why}',
  watering: 'Watering…',
  watered_done: 'Watered: grows twice as fast for 2 hours',
  harvesting: 'Harvesting…',
  harvested: 'Harvested {qty} {item}, +{xp} Farming XP',
  harvested_extra_gone: 'Extra plot gone',
  harvested_withered: 'Withered',
  harvested_regrows: 'It grows back',
  harvested_regrows_n: { one: 'It grows back, and {count} more time after that', other: 'It grows back, and {count} more times after that' },
  harvested_regrows_last: 'It grows back one last time',
  harvested_cleared: 'Plot cleared',
  replanted_bought: 'Replanted (seed bought: {price})',
  replanted: 'Replanted',
  not_replanted_price: 'Not replanted: seed costs {price}',
  not_replanted: 'Not planted again: {why}',
  improving: 'Improving the soil…',
  improved: 'Plots now tier {tier}',
});
