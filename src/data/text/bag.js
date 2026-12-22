// ════════════════════════════════════════════════════════════════════════
// src/data/text/bag.js — THE INVENTORY WINDOW'S WORDS (src/shell/windows/inventory/*).
//
// One row per sentence or label, read by t('bag.<key>'). The rest of the
// window's words still sit in its code (tests/text-home.mjs ratchets them down);
// what is here moved first: the selection and its bulk tools (Tyler 2026-11-11:
// "Inventory management still kind of sucks"), and the key help line.
// ════════════════════════════════════════════════════════════════════════

export const BAG_TEXT = Object.freeze({
  /* the item's context menu (src/shell/windows/inventory/menu.js): its entries and the reason an entry is off */
  no_slot: '{item} does not go in any slot.',
  eat: 'Eat',
  burn: 'Burn',
  on_bar: 'On the bar (key {key})',
  put_on_bar: 'Put on the bar',
  bar_loading: 'Loading the bar…',
  shop_loading: 'Loading the shop…',
  shop_wont: 'Shop won\'t buy this',
  locked_first: 'Unlock it first.',
  link: 'Link in chat',
  plans_loading: 'Loading loot plans…',
  loot_plan: 'Loot plan',
  on_pickup: 'On pickup',
  /* a named fuel's burn: the server's answer, with the company flame's rise while the flame is lit (1155, burst_mpts) */
  fuel_burned: 'Burned in the Great Hearth',
  fuel_burned_flame: 'Burned in the Great Hearth. Your luck rises.',
  /* +SKILL while worn (src/core/combat.js SKILL_PLUS_FIELDS: a tower weapon's), the item card's stat names */
  stat_max_hp: 'Max health',
  stat_max_mana: 'Max mana',
  stat_melee_plus: 'Melee skill',
  stat_ranged_plus: 'Ranged skill',
  stat_magic_plus: 'Magic skill',
  stat_defense_plus: 'Defense skill',
  /* COPY LOOT PLAN FROM <HERO> (audit 2026-11-15 F11; src/shell/windows/inventory/plan-copy.js, 2027-04-24-loot-plan-copy.sql): one press per
     other hero of the account, a confirm that says what the copy does, then the server's plan on screen. */
  plan_copy_from: 'Copy loot plan from {hero}',
  plan_copy_hero: 'Hero {slot}',
  plan_copy_this: 'This hero',
  plan_copy_confirm_label: 'Confirm copying the loot plan',
  plan_copy_q: 'Copy {from}\'s loot plan to {to}: {count} items',
  plan_copy_q_one: 'Copy {from}\'s loot plan to {to}: 1 item',
  plan_copy_q_unread: 'Copy {from}\'s loot plan to {to}',
  plan_copy_note: 'Items {from} keeps are reset to Keep. Locks don\'t change.',
  plan_copy_yes: 'Copy',
  plan_copy_busy: 'Copying…',
  plan_copy_done: 'Loot plan copied from {from}',
  plan_copy_skipped: '{count} skipped (not usable by this hero)',
  /* The selection line over the bulk tools: how many stacks, and what the shop would pay for them (the server's bids). */
  selected: '{count} selected',
  selected_worth: '{count} selected, worth {worth}',
  selected_worth_unpriced: '{count} selected, worth {worth}, {unpriced} unpriced',
  /* (The bulk tools beside it say the glossary's words: controls.sell_selected, deposit, lock / unlock, clear.) */
  /* Select outgrown (audit F18): the selection becomes the gear below what the hero wears in its slot, Rares in, locked stacks out. */
  select_outgrown: 'Select Outgrown Gear ({count})',
  select_outgrown_tip: 'Gear at or below the tier worn in its slot',
  /* A sale's confirmation: the Rares in it, and the stacks one sale leaves for the next press (64 a sale). */
  confirm_rares: 'Rares: {count}',
  confirm_super_rares: 'Super Rare: {count}',
  confirm_remaining: { one: 'Remaining: {count} stack', other: 'Remaining: {count} stacks' },
  /* Deposit: ONE storage move of every selected stack, whole (all or nothing); the count is the server's. */
  putting_away: 'Depositing…',
  put_away: { one: 'Put away {count} stack', other: 'Put away {count} stacks' },
  storage_away: 'Come back to town to use Storage.',
  /* Lock and Unlock: ONE lock of every selected stack (all or nothing). */
  locking: 'Locking…',
  unlocking: 'Unlocking…',
  locked_n: { one: 'Locked {count} stack', other: 'Locked {count} stacks' },
  unlocked_n: { one: 'Unlocked {count} stack', other: 'Unlocked {count} stacks' },
  locks_reading: 'Loading locks…',
  /* An outfit's bundle (the Key Warden): Use owns the outfit for this hero (src/shell/windows/inventory/outfit-bundle.js). Labels. */
  bundle_owned: 'Outfit already owned',
  /* the first press arms the use (a tradeable item, used for good): the second unlocks it */
  bundle_confirm: 'Press again to unlock for good',
  /* a shield over a two-handed weapon (or the reverse) takes the other hand off: the first press says which (inventory/actions.js wear) */
  unequips_hands: 'This unequips {item}, because a two-handed weapon needs both hands. Press Sure? to equip.',
  bundle_busy: 'Unpacking…',
  bundle_used: 'Outfit unlocked: {outfit}',
  /* The Storage window (src/shell/windows/storage.js). Its Expand reads the server's offer (hr_bag_expand_view). */
  store_search: 'Search items',
  store_in_storage: 'In storage',
  store_in_bag: 'In bag',
  /* the bag's count beside its head, worded as the storage's beside it ('3 of 100 stacks'): side by side, 'In bag Bag 23 / 100' said Bag twice */
  store_bag_of: '{n} of {cap} stacks',
  store_no_match: 'No matches',
  store_empty: 'Storage empty',
  store_bag_empty: 'Bag empty',
  store_reading: 'Loading storage…',
  /* a worn slot with a trade-off Equip upgrades leaves to the player (the doll's mark) */
  slot_choice: 'Gear choice waiting',
  /* what a plain press moves, remembered (storePrefsOf `press`) */
  store_press: 'Press',
  store_press_one: 'Move one',
  store_press_all: 'Move all',
  store_help_touch: 'Press a stack to move one. Hold it to choose how many.',
  store_help_touch_all: 'Press a stack to move all of it. Hold it to choose how many.',
  store_help_mouse: 'Press a stack to move one, or Shift-press to move all of it. Right-click to choose how many.',
  store_help_mouse_all: 'Press a stack to move all of it. Right-click to choose how many.',
  store_more_room: 'Build the {name} at your House for {n} more stacks.',
  store_all_built: 'You have built every storage chest.',
  store_taking: 'Withdrawing…',
  store_putting: 'Depositing…',
  /* the answer: {n} the count, {item} its name, {slower} the tool-loss line or nothing */
  store_took: 'Withdrew {n} {item}',
  store_put: 'Deposited {n} {item}',
  store_aria_take: '{item}: withdraw',
  store_aria_put: '{item}: deposit',
  store_kept: { one: '+{count} reserved for market listings', other: '+{count} reserved for market listings' },
  /* beside "No loot plans set" (shop.dispatch_none_set): what a plan is and where one is set, and the press that opens the Inventory */
  store_plan_what: 'Dispatch Loot sells or stores each item by its loot plan, set in Inventory.',
  store_plan_open: 'Open Inventory',
  store_dispatch_tip: 'Deposits and sells each stack as planned',
  /* DEPOSIT ALL MATERIALS (audit 2026-11-18 A8): one press for every Material stack that fits; {n} the stacks it names now */
  store_mats_n: 'Deposit all materials ({n})',
  store_mats_tip: 'Every Material stack in the bag, unlocked, whole',
  store_mats_left: { one: 'Storage full: {count} material stack left in bag', other: 'Storage full: {count} material stacks left in bag' },
  /* a press made while another is out waits its turn (the same audit: fast presses were dropped or refused) */
  store_queued: { one: 'Moving… {count} more waiting', other: 'Moving… {count} more waiting' },
  store_took_stacks: { one: 'Withdrew {count} stack', other: 'Withdrew {count} stacks' },
  store_how_many: '{verb} how many {item}?',
  store_how_many_label: '{verb} how many',
  store_grow_reading: 'Loading bag size…',
  store_grow_top: 'Bag at max size',
  store_gold_reading: 'Loading gold…',
  store_grow_short: 'Need {gold} more to expand',
  store_expand_at: 'Expand (+{n}) for {gold}',
  store_expand_tip: 'Room for {n} more stacks',
  store_expanding: 'Expanding bag…',
  store_expanded: 'Bag now holds {n} stacks',
  store_expanded_plain: 'Bag expanded',
  /* The Key Ring tab (src/shell/windows/inventory/key-ring.js; Tyler 2026-11-16): labels, the server's price. */
  ring_tab: 'Key Ring',
  ring_locked: 'Locked',
  ring_empty: 'No keys',
  ring_unlock: 'Unlock: {gold}',
  ring_unlocking: 'Unlocking…',
  ring_unlocked: 'Key Ring unlocked',
  /* The key help at the window's foot, one hint a row: the key, then "to" and what it does (grid.js keyHintHtml sets the key apart). */
  key_search: '/ to search',
  key_move: 'Arrows to move',
  key_use: 'Enter to use',
  key_select: 'Space or Ctrl+click to select',
  key_range: 'Shift+click or Shift+arrows to select a range',
  key_all: 'Ctrl+A to select or deselect all',
  key_clear: 'Esc to deselect',
  key_sell: 'Delete to sell',
  key_lock: 'L to lock',
  /* a press out to the server (inventory/actions.js) */
  equipping: 'Equipping…',
  taking_off: 'Taking it off…',
  /* an upgrade put on in a hunt (src/session/hunt-equip-intents.js, 1175-hunt-equip.sql): it leaves the bag at once and goes on at the seed
     horizon, 32 s on, saved at the next settle (46 s on live 2026-12-19); the hunt's rules, said where the press is (src/shell/gear-gate.js huntSwapWords) */
  hunt_goes_on: 'Your hero puts it on within a minute.',
  hunt_going_on: 'Going on: {item}',
  hunt_weapon_only: 'Only another {type} while hunting',
  hunt_weapon_town: 'Take up a weapon after the hunt',
  hunt_type_axe: 'pair of axes',
  /* the Club way's weapons are hammer-typed (items.js practice_club, stone_maul): a club hero reads its own word (blind newcomer audit v0.3.10) */
  hunt_type_hammer: 'club or hammer',
  hunt_role: 'That would change your role. Swap it in town.',
  hunt_vitals_health: 'That would lower your max health. Swap it in town.',
  hunt_vitals_mana: 'That would lower your max mana. Swap it in town.',
  hunt_take_off: 'Take gear off in town',
  hunt_ammo: 'Ammo stays as it is while hunting',
  hunt_pending: 'Already going on',
  hunt_rares_town: 'Rares go on in town',
  selling: 'Selling…',
  /* a Trait piece (inventory/doll.js): the strip, its Sell, the rules that hold Sell off */
  piece_strip: 'Rares',
  /* a fit row's change against the worn piece (inventory/doll.js fitDeltaHtml): none, the very piece worn, a Rare at its worn base's stats */
  no_change: 'No change',
  same_as_worn: 'Same as worn',
  same_stats: 'Same stats',
  /* the item menu's List on market while the server says trading is off (inventory/menu.js; windows/market-door.js tradingShut) */
  trading_later: 'Trading opens with the Market',
  /* the Valuables pick's empty grid while the strip under it holds the account's Rare pieces (inventory/grid.js noneWords) */
  rares_below: 'Rare pieces: {n}, shown below',
  /* a search under a category that finds nothing there names the categories it does find in (critic 2 F23, 2026-12-13: "Rook" on Gear read No matches) */
  none_found_in: 'No matches here. Found in {cats}.',
  piece_sell_ask: 'Sell for {gold}?',
  /* WHO OF THE ACCOUNT A FREE RARE SUITS (src/shell/piece-suits.js): on its row, the press that puts it on that hero, and Sell's second words */
  piece_suits: 'Suits {name}',
  piece_wear_on: 'Equip on {name}',
  piece_suit_hunting: '{name} is hunting',
  piece_sell_ask_suit: 'This suits {name}. Sell it for {gold}?',
  piece_worn_on: '{name} wears it now',
  piece_sold: 'Sold for {gold}',
  piece_store_none: 'The shop won\'t buy this',
  piece_sales_spent: 'The shop won\'t buy more today',
  /* BREAK DOWN (1408-break-down.sql; core/break-down.js): a free Rare destroyed for parts of its Trait's home ground. The second press names them, and what the piece
     is worth another way: whom it suits, else the store's price (a blind player traded a 6,465 gp Rare for 12 gp of parts, 2026-12-20) */
  break_down: 'Break down',
  break_ask: 'The shop pays {gold}. Break it down for {parts} instead?',
  break_ask_suit: 'This suits {name}. Break it down for {parts}?',
  break_part: '{count} {name}',
  breaking: 'Breaking down…',
  broke: 'Received {parts}',
  /* GIVE A RARE TO A FRIEND WHO WAS IN THE HUNT (inventory/piece-give.js, 1267-piece-give.sql): the press, its ask, its answer, its off words */
  piece_give_to: 'Give to {name}',
  piece_give_ask: 'Give to {name}?',
  piece_given_to: '{name} has it now',
  piece_gives_spent: 'No gifts left today',
  giving: 'Giving…',
  /* THE IMBUEMENTS on a worn slot's line (inventory/imbue-line.js; 21-flame-temper-imbue-loot.md 3.6): what the slot wears, each one held
     with what it does for this hero, what it replaces, and Imbue at the server's fee. {effect} is the card's own line (shell/imbue-words.js) */
  imbue_head: 'Imbuement',
  imbue_none: 'None',
  imbue_worn: '{name}: {effect} ({left} left)',
  imbue_have: 'Lasts {hours} h. You have {count}.',
  imbue_replaces: 'Lasts {hours} h. Replaces {name} ({left} left).',
  imbue_press: 'Imbue for {gold}',
  imbue_plain: 'Imbue',
  imbue_ask: 'Replace {name} for {gold}?',
  imbue_busy: 'Imbuing…',
  imbue_done: '{name} on, {hours} h',
  imbue_needs_level: 'Requires Level {level}',
  imbue_needs_piece: 'Wear a piece here first',
  imbue_short_gold: 'Not enough gold',
  /* Carry over (inventory/carry.js; 1144-carry-over.sql): every Trait of a free piece onto a plain base, the old base destroyed */
  reroll: 'Reroll Trait',
  carry: 'Carry over',
  carrying: 'Carrying over…',
  carried: 'Carried over onto {name}',
  /* THE NEW INVENTORY (?ui=iron, inventory/iron.js): its section heads, the worn set's sums (inventory/iron-sums.js) and its foot */
  iv_equipment: 'Equipment',
  iv_combat: 'Combat',
  iv_hero: 'Hero',
  iv_attack: 'Attack',
  iv_strength: 'Strength',
  iv_ranged: 'Ranged Attack',
  iv_magic: 'Magic Attack',
  iv_level: 'Level',
  iv_sort_value: 'Sort by Value',
  iv_sell_junk: 'Sell Junk',
  iv_more: 'More',
  iv_this_hunt: 'This Hunt',
  iv_rules_apply: 'Apply Loot Rules',
  iv_rules_applying: 'Applying loot rules…',
  iv_rules_note: 'Loot rules deposit and sell items in town',
  iv_rules_tip: 'Deposits every stack set to Deposit and sells every stack set to Sell',
  iv_rule: 'Loot Rule',
  iv_rules_none: 'No loot rules set',
  iv_rule_saving: 'Saving the loot rule…',
  iv_rules_loading: 'Loading loot rules…',
  iv_rules_copy: 'Copy Loot Rules from {hero}',
  iv_rules_copy_ask: 'Copy Loot Rules',
  iv_rules_copied: 'Loot rules copied from {from}',
  iv_sell: 'Sell',
  iv_sell_selected: 'Sell Selected',
  iv_market: 'List on Market',
  iv_break: 'Break Down',
  iv_advanced: 'Advanced View',
  iv_effects: 'Active Effects',
  iv_worn_set: 'Equipment',
  iv_effects_none: 'No active effects',
  iv_worth: 'Shop Value: {gold}',
  iv_no_kind: 'No {kind}',
});
