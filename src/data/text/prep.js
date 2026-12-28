// ════════════════════════════════════════════════════════════════════════
// src/data/text/prep.js — THE HUNT PREP WINDOW'S WORDS (src/shell/windows/hunt-prep.js and its
// hunt-prep/ modules: the setups column, the builder and its footer).
//
// One row per label, read by t('prep.<key>'). LABELS, NOT SENTENCES (Tyler 2026-11-14): a hint, status or requirement is the
// short form players know from MMOs ("Requires a staff", "Need 50 gp more"). The controls (Use, Use equipped, New setup, Delete,
// Cancel, Close, Sort, Clear) read the glossary, src/data/text/controls.js; Save and Save and use are the builder's own.
// ════════════════════════════════════════════════════════════════════════

export const PREP_TEXT = Object.freeze({
  /* Before `hunt_presets` has arrived: the none line. */
  setups_reading: 'Loading setups…',
  /* Before `setup_slots` has arrived: no slot is free until the server says how many, and Save is off. */
  slots_reading: 'Loading setup slots…',

  /* THE SETUPS COLUMN. */
  setups: 'Setups',
  setups_what: 'Gear, Action Bar and Fighting Style',
  setups_none: 'No Saved Setups',
  in_use: 'In Use',
  /* the setup in use after a mid-hunt swap: its bar is on, another setup's gear is still worn */
  in_use_bar: 'In Use (Bar Only)',
  gear_count: { one: '{count} piece of gear', other: '{count} pieces of gear' },
  /* a setup whose Trait piece was sold (1074-setup-pieces.sql `gone`): Use refuses it until the setup is saved again */
  piece_sold: 'Piece sold',
  not_saved: 'not saved',
  setup_n: 'Setup {n}',
  name_this: 'Name this setup',
  setup_name: 'Setup name',
  rename_label: 'New name for this setup',
  save: 'Save',
  use_equipped_hint: 'Copy worn gear into {name}',
  /* Use equipped, off with no saved setup picked */
  use_equipped_none: 'Select a Saved Setup',
  use_equipped_ask: 'Replace {name} with worn gear?',
  count_line: '{n} of {max} setups',
  /* While hunting (Tyler 2026-11-17, "Bar only, keep gear"): Use swaps the bar; New and Use equipped take the worn gear, in town. */
  town_only: 'During a hunt, a setup only changes your Action Bar. Change gear in town.',
  /* A row's Use, off in a hunt: the setup fights with another weapon type (its ability list, the server's discipline). */
  needs_shield: 'This setup needs a sword and a shield. You can only equip it in town.',
  needs_sword: 'This setup needs a sword with no shield. You can only equip it in town.',
  needs_dual_axe: 'This setup needs hatchets. You can only equip it in town.',
  needs_club: 'This setup needs a club or a hammer. You can only equip it in town.',
  needs_ranged: 'This setup needs a bow. You can only equip it in town.',
  needs_crossbow: 'This setup needs a crossbow. You can only equip it in town.',
  needs_destruction: 'This setup needs a wand. You can only equip it in town.',
  needs_grimoire: 'This setup needs a grimoire. You can only equip it in town.',
  needs_spirit_blades: 'This setup needs Spirit Blades. You can only equip them in town.',
  needs_scythe: 'This setup needs a scythe. You can only equip it in town.',
  needs_javelin: 'This setup needs a javelin. You can only equip it in town.',
  needs_restoration: 'This setup needs a staff. You can only equip it in town.',
  needs_weapon: 'This setup needs another weapon. You can only equip it in town.',

  /* FIGHTS AS: read only, the worn weapon decides it. A dim role says how to get it. */
  fights_as: 'Combat Role',
  fights_weapon: 'Weapon: {weapon}',
  fights_weapon_shield: 'Weapon: {weapon} and {shield}',
  fights_none: 'Weapon: None',
  fights_tank: 'Requires a sword and a shield',
  fights_melee_dps: 'Requires hatchets, a hammer, a club, a scythe or Spirit Blades',
  fights_ranger: 'Requires a bow or a crossbow',
  fights_skirmisher: 'Requires a javelin',
  fights_mage: 'Requires a wand or a grimoire',
  fights_healer: 'Requires a staff',

  /* STANCE, TARGET, DISTANCE AND GOLD: the setup's own fight options. */
  /* the fight setting's one word, never "stance" (Steam EA fit bar B5: Risk is the other choice, Careful / Steady / Bold) */
  stance: 'Fighting Style',
  stance_balanced: 'Damage Dealt and Taken: Normal',
  stance_more: 'Damage Dealt +{dealt}% · Damage Taken +{taken}%',
  stance_less: 'Damage Dealt −{dealt}% · Damage Taken −{taken}%',
  target: 'Target',
  target_line: 'Attack Priority',
  distance: 'Distance',
  chase: 'Chase',
  closer: 'Closer',
  farther: 'Farther',
  chase_on: 'Moves to Target',
  chase_off: { one: 'Holds at {count} Tile', other: 'Holds at {count} Tiles' },
  /* THE GOLD RESERVE (core/action-rules.js floorOf): a store buy never takes the purse below it; one that would sells this hunt's
     loot, cheapest first, just enough to pay, and only when that is not enough does the hunt end gold_out. */
  gold: 'Gold Reserve',
  keep_at_least: 'Gold Reserve (gp)',
  gold_word: 'gp',
  /* the server's cap on the reserve (GOLD_FLOOR.max), said beside the field so a bigger number is held there visibly */
  gold_max: 'The most you can keep is {gold}.',
  gold_line_max: 'When you\'re down to this much gold, you stop buying supplies. The hunt ends when they run out. You can keep up to {gold}.',

  /* THE ACTION BAR GRID. */
  bar: 'Action Bar',
  bar_hint: 'Drag to reorder slots by priority.',
  slot_empty: 'Slot {n}: empty',
  slot_filled: 'Slot {n}: {name}',
  slot_off: 'Off',
  slot_always: 'Fires when ready',
  sorted: 'Sorted: Spells, Food and Drink, Ammo',
  cleared: 'Action Bar cleared. Weapon spells kept.',
  /* a label, not a sentence (Tyler 2026-11-14: everything outside lore is a genre-standard label) */
  basic_loaded: 'Basic Setup Loaded (Unsaved)',
  /* THE BASIC SETUP PRESS names what it loads under its name: the weapon type the server says the setup fights as (its ability
     discipline, src/data/basic-setups.js), bare hands on the club's list (builder.js basicPress). Tyler 2026-11-17: he did not find it. */
  basic_for: 'Basic setup: {weapon}',
  basic_weapon_shield: 'Sword and shield',
  basic_weapon_sword: 'Sword',
  basic_weapon_dual_axe: 'Hatchets',
  basic_weapon_club: 'Club or hammer',
  basic_weapon_bare: 'Bare hands',
  basic_weapon_ranged: 'Bow',
  basic_weapon_crossbow: 'Crossbow',
  basic_weapon_javelin: 'Javelin and Shield',
  basic_weapon_destruction: 'Wand',
  basic_weapon_grimoire: 'Grimoire',
  basic_weapon_spirit_blades: 'Spirit Blades',
  basic_weapon_scythe: 'Chain Scythe',
  basic_weapon_restoration: 'Staff',
  basic_none: 'Weapon type unknown',
  basic_replaces: 'Replaces action bar and style',

  /* THE FOOTER. */
  save_and_use: 'Save and Use',
  unsaved: 'Unsaved changes',
  changed: 'The Action Bar changed after this window opened. Reload before saving.',
  load_again: 'Reload',
  reading_setup: 'Loading setup…',
  ready_head: 'Readiness',
  ready_label: 'Party Readiness',

  /* THE ANSWERS. */
  saving: 'Saving…',
  saved: 'Saved {name}',
  /* saved while the hero hunts: the hunt takes it after the server's hold (src/shell/windows/hunt-prep/builder.js savedWords) */
  saved_live: 'Saved {name}. It takes effect in about 30 seconds.',
  saved_on: 'Saved and equipped {name}',
  putting_on: 'Equipping setup…',
  swapping: 'Swapping bar…',
  bar_swapped: 'Action Bar swapped. Your gear stays the same.',
  put_on: 'Setup equipped',
  replaced: 'Saved equipped gear and Action Bar to {name}.',
  deleting: 'Deleting…',
  deleted: 'Deleted {name}',
  renaming: 'Renaming…',
  renamed: 'Renamed to {name}',

  /* STORE FOOD TOO WEAK HERE (src/shell/weak-food.js, the one rule): a ground's Before you go and a keyed hall's door. {where} the bar's
     slots holding it (food_where*), {food} the bar's best store food, {want} its Level's. */
  food_weak: '{food} in {where} is too weak here. Use {want}.',
  /* the same with the server's numbers, when it has sent this hero's HP: {heal} what one {food} heals, {hp} the hero's full HP */
  food_weak_hp: '{food} in {where} heals only {heal} of {hp} HP. Use {want}.',
  /* {n} the slot number ("4"), or the numbers ("4 and 6"); {name} another hero of this account in the party */
  food_where: 'slot {n}',
  food_where_many: 'slots {n}',
  food_where_peer: '{name}\'s slot {n}',
  food_where_peer_many: '{name}\'s slots {n}',

  /* CARRY IN, while this hero hunts (src/shell/carry-in.js). */
  carry_head: 'Carry into this hunt',
  /* what the hunt spends: only what a bar slot names (bar-assign.js; fast-forward playtest 2026-12-06: "carried first" read true over 400
     Cooked Shark no slot named, and the hunt bought store Lobster) */
  carry_note: 'You only use what\'s on your Action Bar.',
  carry_none: 'Nothing to carry in',
  carry_line: '{have} in bag, {inHunt} in this hunt',
  carry_press: 'Carry {n}',
  put_on_bar: 'Add to Action Bar',
  putting_on_bar: 'Putting it on the bar…',
  /* A FOOD OR DRINK THE BAR NAMES, NONE CARRIED, SOME IN STORAGE (QA pass 7: a job's goods land in Storage and a hunt packs the bag):
     Before you go says where it is (src/shell/hunt-go.js supplyWords) and offers to move it into this hero's bag (one Storage move, the
     Storage window's own word: bag.store_taking / store_took say the press) */
  in_storage: '{n} {item} in Storage',
  plus_storage: '{n} in Storage',
  withdraw_storage: 'Withdraw {n} {item}',
  /* a store supply's price on a ground not yet entered: the ground's range (hunt-go.js onGround) */
  price_range: '{from}–{to}',
  /* a store rune's or arrow's price buys a sheaf (supply-basics.js CHARGE_SHEAF) */
  per_casts: 'per {n} casts',
  per_shots: 'per {n} shots',

  /* BEFORE YOU GO, THE BLESSINGS (src/shell/hunt-go.js blessingWords). Every number is the server's Blessings section:
     {on} held of {of}, {pct} the cut they give now, {price} the next one's price, {level} the Level they stop being free at.
     `_free` while the next one costs nothing, `_cost` once it has a price, the bare row if the server hasn't said which. */
  blessings_none: 'Blessings: None (Shop › Services)',
  blessings_none_cost: 'Blessings: None. Next Blessing: {price} (Shop › Services)',
  blessings_some: 'Blessings: {on} / {of} (−{pct}% XP loss on death)',
  blessings_some_cost: 'Blessings: {on} / {of} (−{pct}% XP loss on death). Next: {price}',
  blessings_all: 'Blessings: {of} / {of} (−{pct}% XP loss on death)',
  /* How long the gold lasts (readiness.js): the gold, and the analyzer's supply spend an hour on the running hunt or, in town, the last one. */
  /* BEFORE YOU GO's own lines (src/shell/hunt-go.js). {left} "2 h 5 min"; {gold} "500 gp"; {setup} a setup's name. */
  go_bare_food: 'HP regenerates only between fights',
  /* the store buys the food while the bag holds raw food a Cook job takes (src/shell/cook-next.js; critic audit 2026-12-11 P1-2) */
  go_cook: 'Cook {n} {item} in Work',
  go_bare_drink: 'Mana regenerates only between fights',
  go_no_cast: 'No spells on the Action Bar',
  go_no_tamsin: 'Your Tamsin tasks don\'t count here. They count {counts}.',
  go_no_food_drink: 'Food and drink: none',
  go_other_setup: 'Supplies: {setup}’s Action Bar',
  go_no_weapon: 'Weapon: none',
  go_no_stamina: 'Stamina: none',
  go_stamina_low: 'Stamina: {left} left',
  go_stamina: 'Stamina: {left}',
  go_gold: 'Gold: {gold}',
  go_gold_under: 'Gold: {gold}. Below the Gold Reserve of {keep}, so no supplies will be bought.',
  go_no_gold: 'Gold: none. The hunt ends when your supplies run out.',
  /* EVERY HERO'S CHECKLIST (src/shell/readiness.js); a hero not named yet reads heroes.slot_name. */
  ready_loading: 'Loading this hero…',
  ready_short_loading: 'not loaded yet',
  ready_weapon: 'Weapon: {item}',
  ready_no_weapon: 'Weapon: none',
  ready_short_weapon: 'no weapon',
  /* every ability on the bar is another weapon type's, so the hunt locks them all (src/shell/hunt-go.js barLine): the line, its short word after a hero's
     name, and the press that adds the worn weapon's own abilities */
  ready_bar_weapon: 'Action Bar: wrong weapon type',
  ready_bar_locked: Object.freeze({ one: 'Action Bar: {count} locked ability', other: 'Action Bar: {count} locked abilities' }),
  ready_short_bar: 'locked abilities',
  add_abilities: 'Add Abilities',
  ready_short_ammo: 'no ammo',
  /* the bag's spaces (src/shell/readiness.js; a full bag ends the hunt): short from 80 of 100 */
  ready_bag: 'Bag: {used} / {cap} Slots',
  ready_short_bag: 'bag nearly full',
  ready_short_bag_full: 'bag full',
  /* Before you go: an own hero the press sends whose bag is at the near-full line (src/shell/hunt-go.js beforeLines) */
  go_bag_of: '{name}’s Bag: {used} / {cap} Slots',
  ready_bar_later: 'Your Action Bar is checked when you pick a hunt.',
  ready_stamina: 'Stamina: {left} left',
  ready_no_stamina: 'Stamina: none',
  ready_short_stamina: 'no stamina',
  /* the bar's store food heals less than the hero's ground is measured safe on (readiness.js, the one weak-food rule) */
  ready_short_food_weak: 'weak food',
  gold_only: 'Gold: {gold} gp',
  gold_spend_now: 'Gold: {gold} gp. That lasts about {hours}h of this hunt, at {spend} gp an hour.',
  gold_spend_last: 'Gold: {gold} gp. That lasts about {hours}h, at the {spend} gp an hour your last hunt cost.',
  ready_word: 'ready',
  roles: 'Other ways to fight',
});
