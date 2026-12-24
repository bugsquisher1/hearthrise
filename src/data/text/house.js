// ════════════════════════════════════════════════════════════════════════
// src/data/text/house.js — THE HOUSE WINDOW'S WORDS (src/shell/windows/house.js).
//
// One row per sentence, read by t('house.<key>'). A room's line is one row per
// shape (built or not, finished or not, what the next rung waits on); {now} is
// the room's rung ("Kitchen, 2 of 5") and {does} what that rung does, a list of
// the perk_* phrases joined by commas.
// ════════════════════════════════════════════════════════════════════════

export const HOUSE_TEXT = Object.freeze({
  /* What a room rung does (src/data/perks.js), each a phrase in a comma list. */
  perk_cook_speed: 'cooking {pct}% faster',
  perk_no_burn: '{pct}% less burnt food',
  perk_smith_speed: 'smithing {pct}% faster',
  perk_craft_speed: 'crafting {pct}% faster',
  perk_craft_save: '{pct}% chance to save the materials',
  perk_flame_speed: 'fueling the Great Hearth {pct}% faster',
  perk_rune_speed: 'rune binding {pct}% faster',
  perk_buff_duration: 'food and drink effects last {pct}% longer',
  perk_farm_plots: { one: '{count} more shared farm plot', other: '{count} more shared farm plots' },
  perk_trophy_mounts: 'a trophy wall with room for {count} bestiary trophies',

  /* A step's cost, line by line, against the bag and the Storage. */
  held_none: 'none in bag',
  held_none_anywhere: 'none in bag or Storage',
  held_hunting: '{held}, {count} in the hunt bag',
  held_bag: '{count} in bag',
  held_storage: '{count} in Storage',
  held_both: '{bag} in bag + {storage} in Storage',
  cost_gold_short: '{price} (have {purse})',
  cost_item: '{item} {qty}',
  cost_item_held: '{item} {qty} ({held})',

  /* The window's frame. */
  cost_aria: 'Cost',
  deed_head: 'Upgrade House',
  deed_aria: 'Next house size',
  deed_max: 'Largest house owned',
  rooms_head: 'Rooms',
  chests_head: 'Storage Chests',
  confirm_aria: 'Confirm the purchase',
  tier_n: 'tier {n}',
  your_house: 'House',
  loading: 'Loading the house…',
  head_note: 'Shared by All Heroes',

  /* The deed. */
  deed_yours: 'Owned',
  deed_yours_home: 'Owned, current home',
  deed_opens: 'Opens: {rooms}',
  deed_opens_room: '{room}',
  /* the beds the deed itself adds (src/data/homestead-tiers.js `plots`), in front of the rooms it opens */
  deed_beds: { one: 'Farm Plots: +{count}', other: 'Farm Plots: +{count}' },
  /* what the deed takes off every bought hunting block (src/data/homestead-tiers.js `blockOffPm`), after the beds and rooms */
  deed_block_off: 'Extra Hunting Time Price: −{pct}%',
  deed_next_home: 'Next Size',
  deed_after: 'Requires {tier}',
  upgrade_house: 'Upgrade House',
  upgrade_room: 'Upgrade Room',
  build_room: 'Build Room',
  build: 'Build',

  /* A room. */
  rung_named: '{rung}, {level} of {rungs}',
  rung_first: 'Tier {level}',
  rung_next: 'rung {rung}',
  room_not_built: 'Not Built',
  room_opens_with: 'Requires {tier}',
  room_opens_with_does: 'Requires {tier}\nEffect: {does}',
  room_nothing: 'Nothing to Build',
  room_nothing_built: '{now}\nNothing to Build',
  room_finished: '{now}\nComplete',
  room_finished_does: '{now}: {does}\nComplete',
  room_next_after: '{now}\nNext: {next}, Requires {tier}',
  room_next_after_does: '{now}: {does}\nNext: {next}, Requires {tier}',
  room_next: '{now}\nNext: {next}, {nextDoes}',
  room_next_does: '{now}: {does}\nNext: {next}, {nextDoes}',

  /* The Storage chests. */
  chests_used: '{used} / {cap} Stacks',
  chest_stacks: 'Capacity: +{stacks} Stacks',
  chest_built: 'Built',
  chest_needs: 'Requires {tier}',

  /* The confirmation, and what a press says. */
  confirm_build: 'Build the {name}?',
  confirm_buy: 'Buy the {name}?',
  mat_qty: '{qty} {item}',
  confirm_cost: 'Costs {price} from the shared purse',
  confirm_cost_mats: 'Costs {price} and {mats}',
  /* each material names where it comes from (src/shell/windows/house.js matSource: the bag first, then Storage, as the server takes it) */
  mat_from: '{mat} from {from}',
  mat_split: '{mat} ({bag} from {from}, {storage} from Storage)',
  from_bag_named: '{name}\'s bag',
  from_bag: 'the bag',
  from_storage: 'Storage',
  pay: 'Pay {price}',
  step_room: '{room}: {rung}',
  building: 'Building…',
  built: '{name} built',
  buying: 'Buying…',
  bought: 'Bought the {name}',
  /* a deed's answer, with the rooms it opened (critic 2026-12-13 C1-F13); {rooms} deed_opens_room's, joined */
  bought_opens: 'Bought the {name}. Opens {rooms}.',

  /* THE HALL'S WORKS (src/shell/windows/house-works.js, 12-targets 9.5): shown once the account holds the House deed (12-targets 9.5b). {name} a work
     (src/data/hall-works.js), {price} the server's quote, {n} the server's daily limit. */
  works_head: 'Hall Works',
  works_lead: 'Yard decorations. No stat bonuses.',
  works_count: '{owned} of {count}',
  works_next: 'Next: {name} for {price}',
  works_all: 'All Works Built',
  works_day_cap: 'Daily build limit reached ({n}). Resets in {left}.',
  works_short: 'Cost: {price}. Available Gold: {purse}.',
  /* the works rule's switch (1103-works-rule-switch.sql): the server's rule, shown once the works card was answered */
  works_rule: 'Save for the next work',
  works_rule_on: 'On',
  works_rule_off: 'Off',
  works_rule_saving: 'Saving…',
  /* THE TRAINING DUMMY (src/shell/windows/house-dummy.js): one skill at a time, free by the hour */
  dummy_head: 'Training Dummy',
  dummy_lead: 'Hourly Fee: None\nLimit: 1 per Account',
  dummy_owned: 'Unlocked',
  dummy_locked: 'Locked',
  dummy_next: 'Next Unlock: {price} gp',
  dummy_needs_home: 'Requires the {home}',
  dummy_need: 'Need {gold} more',
  dummy_in_use: 'In Use: {who}',
  dummy_confirm: 'Unlock {skill} on the dummy for {price} gp?',
  dummy_buying: 'Unlocking…',
  dummy_bought: 'Dummy now trains {skill}',
});
