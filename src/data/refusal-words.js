// ════════════════════════════════════════════════════════════════════════
// src/data/refusal-words.js — EVERY REFUSAL THE CLIENT CAN RECEIVE, IN PLAIN WORDS.
//
// Andy live 10-21: equipping Iron Platelegs said "Not done. The server refused
// it." while the server knew exactly why (requirement_not_met, the item named).
// ONE table: every code a server RPC, the hr-accrue edge or the client itself
// can answer with reads as a sentence a player understands. A code with no line
// of its own reads by its FAMILY (bad_*, unknown_*, too_many_*, …); a code in no
// family reads as REFUSAL_FALLBACK, which still says nothing changed.
// tests/refusal-words.mjs walks every client RPC's server bodies, the edge's
// codes and the client's own, and goes red on a code that would read as the
// fallback. src/shell/intent-words.js is the only reader. PURE ESM, data only.
// ════════════════════════════════════════════════════════════════════════

import { MAX_CONDITIONS, MAX_IGNORED } from './condition-metrics.js';
import { ROAD_RULES } from './roads.js';

export const REFUSAL_FALLBACK = 'The action failed. Nothing changed.';

/* The Weighhouse's refusals (2027-01-12-market-account.sql's taxonomy; the design's words: PRIORITY_BOARD "Marketplace design").
   One with the server's number or the hero's name is src/shell/market-words.js's. */
const MARKET_WORDS = Object.freeze({
  market_closed: 'The Weighhouse is closed. Your listings are safe.',
  rate_limited: 'That was too fast. Try again.',
  not_tradeable: 'Can\'t be sold to players',
  item_locked: 'Item locked',
  gone: 'Listing no longer available',
  expired: 'Listing expired',
  own_listing: 'Own listing',
  storage_full: 'Storage full',
  market_spend_daily_cap: 'Daily spending limit reached',
  market_proceeds_daily_cap: 'That listing isn\'t available. Try the next one.',
  price_above_max: 'The price went up, so nothing was bought.',
  listing_too_large: 'Too much gold for one listing',
  trade_too_large: 'Too much gold for one purchase',
  not_yours: 'Another player\'s listing',
});

/* A single piece on the Weighhouse (1271-market-pieces.sql): the stacks' words, and the piece verbs' own. A piece's numbers are
   src/shell/market-words.js's. */
const PIECE_MARKET_WORDS = Object.freeze({
  ...MARKET_WORDS,
  unknown_piece: 'Piece gone',
  piece_worn: 'You\'re wearing it. Take it off first.',
  piece_escrowed: 'Already listed',
  piece_twin: 'This hero already has a piece from that kill. Buy it with another hero.',
  not_tradeable: 'Can\'t be sold to players',
  pieces_dark: 'Not open yet',
});

/* The Talents verbs' own lines (src/session/talent-intents.js, each verb its askVia name) */
const TALENT_WORDS = Object.freeze({
  hunt_open: 'Talents can only be switched in town.',
  bad_name: 'Name must be 1 to 24 characters',
});
/* and a reset's and a saved build's, which cost gold (hr_talent_reset, hr_talent_build_use): the price is the server's quote, re-read when it moved */
const TALENT_PRICE_WORDS = Object.freeze({
  quote_changed: 'The price changed. Check it again.',
  reset_limit: 'No more resets today',
  insufficient_gold: 'Not enough gold',
});

/* The Trait reroll's own lines (1368-trait-reroll.sql) */
const REROLL_WORDS = Object.freeze({
  not_open: 'Trait rerolls aren\'t open yet.',
  hunt_open: 'Traits can\'t be rerolled during a hunt.',
  signature: 'Signature pieces keep their own Trait.',
  no_trait: 'There\'s no Trait to reroll.',
  trait_gone: 'That Trait isn\'t on this piece anymore.',
  piece_worn: 'Another hero is wearing this. Take it off first.',
  fixed_trait: 'This piece always has this Trait.',
  no_other_trait: 'There\'s no other Trait for this slot yet.',
  bad_quote: 'Price unavailable. Try again.',
  quote_changed: 'The price changed. Check it again.',
  reroll_day_cap: 'Daily reroll limit reached',
  no_offer: 'That offer is gone. Reroll to see new Traits.',
  not_offered: 'Pick one of the Traits shown.',
  insufficient_gold: 'Not enough gold',
});

/* Salvage, and the second Trait it buys (3690-salvage.sql; src/session/salvage.js) */
const SALVAGE_WORDS = Object.freeze({
  quote_changed: 'The price changed. Check it again.',
  not_open: 'Not open yet',
  piece_worn: 'Unequip It First',
  piece_escrowed: 'In Use or Listed for Sale',
  not_salvaged: 'Not a Rare',
  salvage_short: 'Not enough parts',
  hunt_open: 'Traits can\'t be added during a hunt.',
  unknown_piece: 'That Rare Is Gone',
  insufficient_gold: 'Not enough gold',
});

const RARE_OPEN_WORDS = Object.freeze({ unknown_piece: 'That Rare Is Gone', pieces_dark: 'Rares Cannot Be Opened Now', bad_slot: 'Hero Not Found', no_character: 'Hero Not Found',
  bad_value: 'Seal Setting Not Saved', bad_intent: 'The Rare Did Not Open' });
/* A Rare into Storage or out of it (1512-rare-storage.sql; src/session/piece-intents.js storePieces) */
const RARE_STORE_WORDS = Object.freeze({ unknown_piece: 'That Rare Is Gone', piece_worn: 'Unequip It First', piece_escrowed: 'In Use or Listed for Sale',
  piece_sealed: 'Break Its Seal First', bad_slot: 'Hero Not Found', no_character: 'Hero Not Found', bad_pieces: 'The Rare Did Not Move', bad_value: 'The Rare Did Not Move',
  bad_intent: 'The Rare Did Not Move', hunt_open: 'Storage can only be used in town.' });   // in town only (1627-rare-storage-town.sql)
/* A chest of Storage's own: items moved into it, and its name (1540-storage-chests-apart.sql; src/session/storage-chests.js) */
const CHEST_WORDS = Object.freeze({ ...RARE_STORE_WORDS, insufficient_bank: 'That item is no longer in Storage.', unknown_chest: 'That chest is not built.',
  bad_items: 'Nothing was moved.', bad_intent: 'Nothing was moved.', bad_name: 'Name not allowed' });
/* A ground's cache (1438-ground-caches.sql, src/session/ground-caches.js): the open, the pick and the planned stack */
const CACHE_WORDS = Object.freeze({
  not_open: 'Caches can\'t be opened yet.',
  hunt_open: 'Caches can\'t be opened during a hunt.',
  unknown_cache: 'Not a cache',
  no_cache: 'This cache is no longer available.',
  offer_open: 'Choose a reward from the open cache first.',
  no_offer: 'This cache\'s reward is already chosen.',
  not_offered: 'Choose one of the rewards shown.',
  cache_day_cap: 'Daily cache limit reached',
  no_plan: 'Choose how to open this cache first.',
  pieces_dark: 'Rares are unavailable right now. Choose another reward.',
  bad_quote: 'Price unavailable. Try again.',
  quote_changed: 'The price changed. Check it again.',
  insufficient_gold: 'Not enough gold',
  bag_and_storage_full: 'Bag and Storage full. Sell an item first.',
});

/* A code that reads better for the verb the engine refused (its answer echoes `verb`): verb -> code -> line, checked
   before REFUSAL_WORDS. Gear is changed in town (equip.js refuses an equip while the hero's hunt is open). */
export const REFUSAL_VERB_WORDS = Object.freeze({
  /* opening a Rare, and Auto Open (1510-rare-open.sql; src/session/rare-open.js) */
  piece_open: RARE_OPEN_WORDS,
  piece_salvage: SALVAGE_WORDS,
  salvage_raise: SALVAGE_WORDS,
  piece_auto_open: RARE_OPEN_WORDS,
  piece_store: RARE_STORE_WORDS,
  piece_lock: (({ unknown_piece, piece_escrowed, piece_sealed }) => Object.freeze({ unknown_piece, piece_escrowed, piece_sealed }))(RARE_STORE_WORDS),   // 2950-rare-lock.sql
  storage_chest_put: CHEST_WORDS,
  storage_chest_name: CHEST_WORDS,
  market_list: MARKET_WORDS,
  market_cancel: MARKET_WORDS,
  market_buy: MARKET_WORDS,
  market_browse: MARKET_WORDS,
  market_item: MARKET_WORDS,
  market_mine: MARKET_WORDS,
  market_piece_list: PIECE_MARKET_WORDS,
  market_piece_buy: PIECE_MARKET_WORDS,
  market_pieces: PIECE_MARKET_WORDS,
  offer_send: Object.freeze({ ...MARKET_WORDS, gone: 'That offer is gone.' }),   // 1091: an offer between players is a listing
  offer_decline: Object.freeze({ ...MARKET_WORDS, gone: 'That offer is gone.' }),
  equip: Object.freeze({ hunt_open: 'Leave the hunt to change gear' }),
  /* An imbuement onto a worn slot (hr_imbue_apply, 1078-imbue-fee-timer.sql; src/session/imbue-intents.js): the server's reasons, in its order.
     A bag and Storage short of the made imbuement reads as the server's counts (intent-words.js insufficient_item). */
  imbue_apply: Object.freeze({
    not_open: 'Imbuements are not open yet',
    bad_imbue: 'Not an imbuement',
    wrong_slot: 'Wrong equipment slot',
    hunt_open: 'Leave the hunt to imbue',
    no_piece: 'Equip an item in this slot first',
    band_locked: 'Requires a higher Level',
    quote_changed: 'The price changed. Check it again.',
    insufficient_item: 'None held',
    insufficient_gold: 'Not enough gold',
  }),
  /* A boss's pieces for more hours (hr_imbue_extend, 2755-imbue-nine.sql) */
  imbue_extend: Object.freeze({
    not_open: 'Imbuements are not open yet',
    bad_piece: 'This item adds no hours',
    piece_far: 'This item adds hours to imbuements of another Tier',
    hunt_open: 'Leave the hunt to add hours',
    no_imbue: 'This slot has no imbuement',
    insufficient_item: 'You do not have enough of this item',
  }),
  /* A Temper rank and a re-seat on a gear slot (hr_temper_rank, hr_temper_seat: 1071-tp-im-server.sql, 1130-lever-sweep.sql;
     src/session/temper-intents.js): the server's reasons. A bag and Storage short of the band's salts reads as the server's counts
     (intent-words.js insufficient_item). */
  temper_rank: Object.freeze({
    not_open: 'Tempering is not open yet',
    hunt_open: 'Leave the hunt to temper',
    no_piece: 'Equip an item in this slot first',
    not_seated: 'Restore the slot\'s ranks first.',
    rank_max: 'Fully tempered',
    rank_locked: 'Requires a higher Level',
    kits_owed: 'No Tempering Salts for this metal yet',
    quote_changed: 'The price changed. Check it again.',
    insufficient_item: 'Not enough Tempering Salts',
    insufficient_gold: 'Not enough gold',
  }),
  /* The Trait reroll (1368-trait-reroll.sql, src/session/trait-reroll.js): the paid press and the pick */
  trait_reroll: REROLL_WORDS,
  reroll_pick: REROLL_WORDS,
  cache_open: CACHE_WORDS,
  cache_pick: CACHE_WORDS,
  cache_open_best: CACHE_WORDS,
  cache_open_many: CACHE_WORDS,
  /* One share of the party's guide (1369-party-guide.sql hr_guide_hire, src/session/party-guide.js) */
  guide_hire: Object.freeze({
    not_open: 'Party guides aren\'t open yet.',
    bad_guide: 'Pick one of the guides shown.',
    no_party: 'Join a party first.',
    small_party: 'Your party needs at least 2 heroes.',
    party_hunting: 'Guides can\'t be hired during a hunt.',
    guide_locked: 'Your party already has the other guide.',
    guide_full: 'All shares bought',
    bad_quote: 'Price unavailable. Try again.',
    quote_changed: 'The price changed. Check it again.',
    insufficient_gold: 'Not enough gold',
  }),
  temper_seat: Object.freeze({
    not_open: 'Tempering is not open yet',
    hunt_open: 'Leave the hunt to restore the ranks.',
    no_piece: 'Equip an item in this slot first',
    nothing_to_seat: 'There are no ranks to restore.',
    already_seated: 'Already seated',
    quote_changed: 'The price changed. Check it again.',
    insufficient_gold: 'Not enough gold',
  }),
  /* A workstation's next tier (2392-early-goods-orders.sql hr_bench_buy_shown, src/session/trade-intents.js buyBench); rung_locked is said with its numbers
     (src/shell/windows/work-bench.js, work-iron/benches.js). */
  bench_buy: Object.freeze({
    not_open: 'Workstations aren\'t open yet',
    bench_complete: 'This workstation is at its top tier',
    bench_out_of_order: 'Workstation tiers are bought in order',
    rung_locked: 'Trade Level too low for this tier',
    quote_changed: 'The price changed. Check it again.',
    insufficient_gold: 'Not enough gold',
  }),
  /* A trade's tool fitting (1693-tool-fittings.sql hr_work_fit_set, src/session/trade-intents.js setFit). */
  work_fit_set: Object.freeze({
    not_open: 'Tool fittings aren\'t available yet',
    bad_trade: "This trade doesn't use tool fittings",
    bad_fit: 'Not a tool fitting',
  }),
  /* The hall's works (1099-hall-work-buy.sql hr_hall_work_buy, src/session/hall-works-intents.js). */
  hall_work_buy: Object.freeze({
    hall_incomplete: 'Buy the House first',
    works_complete: 'Every work built',
    work_daily_cap: 'Daily limit reached. Resets in {reset}.',
    work_out_of_order: 'Works are built in order',
    bad_work: 'Not a hall work',
    bad_quote: 'Price unavailable. Try again.',
    quote_changed: 'The price changed. Check it again.',
    insufficient_gold: 'Not enough gold',
    catalogue_missing: 'Not for sale yet',
  }),
  /* A hero's weapon glow (1101-weapon-glow.sql hr_weapon_glow_buy / hr_weapon_glow_pick, src/session/weapon-glow-intents.js). */
  weapon_glow_buy: Object.freeze({
    bad_tier: 'Not a glow',
    unknown_tier: 'Not a glow',
    glow_owned: 'Glow already owned',
    glow_out_of_order: 'Glows are bought in order',
    bad_quote: 'Price unavailable. Try again.',
    quote_changed: 'The price changed. Check it again.',
    insufficient_gold: 'Not enough gold',
    catalogue_missing: 'Not for sale yet',
  }),
  weapon_glow_pick: Object.freeze({
    bad_tier: 'Not a glow',
    glow_not_owned: 'Glow not owned',
  }),
  /* The town mounts (1569-mounts.sql hr_mount_buy / hr_mount_pick, src/session/mount-intents.js). */
  mount_buy: Object.freeze({
    bad_mount: 'Unknown mount',
    unknown_mount: 'Unknown mount',
    mount_owned: 'Mount already owned',
    mounts_closed: 'Not for sale yet',
    bad_quote: 'Price unavailable. Try again.',
    quote_changed: 'The price changed. Check it again.',
    insufficient_gold: 'Not enough gold',
  }),
  mount_pick: Object.freeze({
    bad_mount: 'Unknown mount',
    mount_not_owned: 'Mount not owned',
    mounts_closed: 'Mounts unavailable',
  }),
  /* A solo hunt can't grow a party, and a pending Leave is still a hunt until the hero is home (panel 2026-11-01). */
  party_invite: Object.freeze({ hunt_open: 'Leave your hunt to invite', party_hunting: 'The party is hunting. Invite after it returns to town.' }),
  party_join: Object.freeze({ hunt_open: 'Leave your hunt to join', party_hunting: 'That party is out hunting. Join when it comes home.' }),
  /* The leader's far-pick warning (hr_hunt_party_warn): the press waits for it, so a burst says how long (the server's window is one minute, hr_rpc_gate 'party'). */
  hunt_party_warn: Object.freeze({ rate_limited: 'Too many changes at once. Try again in a minute.' }),
  /* Dispatch loot (2027-01-23-loot-dispatch.sql): Storage is at home and the shop in town. */
  loot_dispatch: Object.freeze({
    hunting: 'Loot Rules can only be applied in town.',
    storage_full: 'Storage is full, so nothing was stored.',
  }),
  /* The Talents (1946-talent-roads.sql): the codes of their own are REFUSAL_WORDS', these are the ones another verb says differently */
  talent_learn: TALENT_WORDS,
  talent_auto: TALENT_WORDS,
  talent_expertise: TALENT_WORDS,
  talent_build: TALENT_WORDS,
  talent_reset: Object.freeze({ ...TALENT_PRICE_WORDS, hunt_open: 'Talents can only be reset in town.' }),
  talent_use: Object.freeze({ ...TALENT_PRICE_WORDS, hunt_open: 'Builds can only be changed in town.' }),
  /* A kit-trade job (1073-k1-job-slice.sql hr_trade_job_start / hr_trade_job_end): the server's own reasons, in its order. */
  trade_job: Object.freeze({
    /* 1645-work-amounts.sql hr_trade_order_start: an amount that is not whole lots of the good (the screen rounds to lots, so rarely seen) */
    bad_amount: 'Order a whole number of lots',
    not_open: 'Jobs are not open yet',
    bad_recipe: 'Not a job you can run',
    bad_count: 'Pick how many first',
    bad_quote: 'Price unavailable. Try again.',
    busy: 'This hero is busy',
    rung_locked: 'Trade Level too low',
    band_locked: 'Requires a hunt on a hunting ground with this metal',
    work_cap: 'No Work Time left today. Resets in {reset}.',
    count_cap: 'Longer than one day of Work Time',
    quote_changed: 'The price changed. Check it again.',
    short_inputs: 'Not enough materials',
    storage_full: 'Storage is full. Make room first.',
  }),
  /* The Work Queue (3621-work-queue.sql hr_job_queue_add): what a pressed Start meets for the job itself, a full queue, and a job that ended as this one was added. */
  job_queue_add: Object.freeze({
    not_open: 'Jobs are not open yet',
    bad_amount: 'Order a whole number of lots',
    bad_recipe: 'Not a job you can run',
    rung_locked: 'Trade Level too low',
    band_locked: 'Requires a hunt on a hunting ground with this metal',
    queue_full: 'Work queue full',
    no_job: 'No job running',
  }),
  trade_job_end: Object.freeze({
    not_open: 'Jobs are not open yet',
    no_job: 'No job running',
    not_due: 'Not done yet',
  }),
  /* loot the bag can't hold goes to Storage (2580-hunt-loot-to-storage.sql), so only both full keep a hero home */
  hunt_enter: Object.freeze({ bag_full: 'Bag and Storage full' }),
  quest_claim: Object.freeze({ bag_full: 'Bag and Storage full' }),
  daily_claim: Object.freeze({ bag_full: 'Bag and Storage full', premium_required: 'Premium Required', bad_reward: 'Reward Not Available' }),
  bank_move: Object.freeze({ bank_full: 'Storage full' }),
  key_ring_store: Object.freeze({ bank_full: 'Storage full' }),
  /* Many stacks in one press (2027-04-13-bank-move-many.sql): all of them went, or none did. */
  bank_move_many: Object.freeze({
    hunt_open: 'Storage is in town, so nothing moved.',
    bank_full: 'Storage is full, so nothing moved.',
    bag_full: 'Your bag is full, so nothing was taken out.',
    item_locked: 'A locked item blocked the move. Nothing moved.',
    too_many_items: 'Too many stacks selected',
    unknown_chest: 'That chest is not built.',
  }),
  item_lock_many: Object.freeze({
    too_many_items: 'Too many items selected',
  }),
  /* One hero hands a stack to another (1456-item-give.sql): both must be in town, and the taker needs room. */
  item_give: Object.freeze({
    hunt_open: 'Both heroes must be in town, so nothing moved.',
    bag_full: 'The other hero\'s bag is full, so nothing moved.',
  }),
  /* Several stacks at once, all or none (1991-item-give-many.sql). */
  item_give_many: Object.freeze({
    hunt_open: 'Both heroes must be in town, so nothing moved.',
    bag_full: 'The other hero\'s bag is full, so nothing moved.',
    item_locked: 'A locked item blocked the move. Nothing moved.',
    too_many_items: 'Too many stacks selected',
  }),
  /* Bought back from the Shop at the price it paid (1992-store-buyback.sql). */
  store_buyback: Object.freeze({
    hunt_open: 'Items can\'t be bought back during a hunt.',
    bag_full: 'Inventory Full',
  }),
  /* The First target on one ground (2027-04-22-target-kind.sql hr_hunt_target_kind_set). */
  hunt_target_kind_set: Object.freeze({
    bad_hunt: 'No monsters to pick here',
    bad_kind: 'Monster not on this hunt',
  }),
  /* An upgrade put on in a hunt (1175-hunt-equip.sql): its own lines where they read better; the rules' are shared (below) */
  hunt_equip: Object.freeze({
    no_hunt: 'Not hunting',
    no_change: 'Already equipped',
  }),
  /* Carrying supplies into a running hunt (2027-02-21-hunt-carry-in.sql hr_hunt_restock). */
  hunt_restock: Object.freeze({
    no_hunt: 'Not hunting',
    hunt_leaving: 'Already heading back to town',
    too_many_lines: 'Max 10 supply kinds per hunt',
    unknown_supply: 'Only food, drinks, ammo and runes',
    bad_qty: 'Carry 1 to 100,000 at a time',
  }),
  /* the company flame's burn (src/session/flame-intents.js); a burn past the room takes nothing (21 section 1.5) */
  flame_burn: Object.freeze({
    not_open: 'Inner Flame not lit yet',
    flame_full: 'The Flame is full, so nothing was burned.',
    none_held: 'None in bag',
    bad_item: 'Not a Remains',
    bad_count: 'Burn 1 to 100,000 at a time',
  }),
  /* the stoke rule is read by every hunt's settle, so it changes while no hero of the account hunts (Security C-2) */
  flame_stoke: Object.freeze({
    not_open: 'Inner Flame not lit yet',
    hunt_open: 'Not while a hero is hunting',
    bad_rule: 'Keep full, Keep 2/3 or Off only',
  }),
  /* A named fuel in the Great Hearth (2027-01-31-inner-flame.sql hr_hearth_burn): the Hearth is in Havora's square. */
  hearth_burn: Object.freeze({
    hunting: 'Great Hearth is in town',
    no_item: 'Fuel not in bag',
  }),
  /* What gold buys in town (2027-02-27-town-shows.sql hr_town_show): src/shell/sink-words.js says those with a number. */
  town_powder: Object.freeze({
    hunting: 'Great Hearth is in town',
    show_limit: 'Daily limit of 5 powders reached. Resets in {reset}.',
    show_busy: 'The powders are already booked. You weren\'t charged.',
  }),
  /* The Town Crier (2027-02-27-town-crier.sql hr_crier_send): a mute is refused before the charge (2027-03-16-crier-muted.sql). */
  crier: Object.freeze({
    muted: 'The Crier is unavailable while you\'re muted.',
  }),
  town_round: Object.freeze({
    hunting: 'Tavern is in town',
    show_limit: 'Daily limit of 3 rounds reached. Resets in {reset}.',
    show_busy: 'A round is already active. You weren\'t charged.',
  }),
  /* Combat training (lane/c-combat-training hr_training_start, hr_house_dummy_unlock). The ones with the server's numbers are
     src/shell/training-words.js's. */
  training_start: Object.freeze({
    quote_changed: 'Price changed',
    low_level: 'Level too low',
    hunt_open: 'Not available while hunting',
    in_party: 'Not available in a party',
    insufficient_gold: 'Not enough gold',
    not_owned: 'Skill locked on the home dummy',
    dummy_busy: 'Dummy in use',
    bad_skill: 'Melee, Ranged, Magic or Defense only',
    bad_stop: 'Training did not start. Try again.', /* hr_training_start refused a limit (p_stop); those with numbers: training-words.js */
  }),
  /* The training items (2027-04-23-training-gear.sql). The ones with the server's numbers are src/shell/training-words.js's. */
  training_gear_buy: Object.freeze({
    quote_changed: 'Price changed',
    feature_off: 'Not for sale yet',
    not_for_sale: 'Not for sale',
    bad_item: 'Not a training item',
    buy_limit: 'Daily limit reached',
    insufficient_gold: 'Not enough gold',
    bag_full: 'Bag full',
  }),
  training_gear_open: Object.freeze({
    feature_off: 'Not available yet',
    bad_item: 'Not a training item',
    still_open: 'Training item already active',
    none_held: 'None in bag or Storage',
  }),
  training_gear_switch: Object.freeze({
    feature_off: 'Not available yet',
    bad_skill: 'Melee, Ranged, Magic or Defense only',
  }),
  /* When the hunt ends (hr_hunt_after_set): the page lists only what the server offers, so these answer a page that fell behind. */
  hunt_after_set: Object.freeze({
    bad_choice: 'Choice no longer offered',
    bad_skill: 'Yard doesn\'t train that skill',
  }),
  /* An outfit's bundle (2027-04-30-sweeps-coat.sql hr_outfit_bundle_use): labels, as the Tower's are. */
  outfit_bundle_use: Object.freeze({
    already_owned: 'Outfit already owned',
    none_held: 'Not in bag or Storage',
    bad_item: 'Not an outfit',
  }),
  /* A pattern (2026-09-14-recipe-learn.sql hr_recipe_learn, src/data/patterns.js): labels, as the bundle's are. */
  recipe_learn: Object.freeze({
    already_learned: 'Pattern already learned',
    insufficient_item: 'Not in bag',
    unknown_recipe: 'Not a pattern',
    recipe_daily_cap: 'Daily limit reached',
  }),
  house_dummy: Object.freeze({
    quote_changed: 'The price changed. Check it and try again.',
    no_home: 'Requires a House. Buy one in the House window.',
    insufficient_gold: 'Not enough gold',
    dummy_max: 'Every skill unlocked',
    already_owned: 'Already unlocked',
  }),
  /* The clan (1041-social-clans.sql, FB-12): its codes share names with the party's and the sides', so they read in the clan's words. */
  clan: Object.freeze({
    already_in_clan: 'Already in a clan',
    not_member: 'Not in a clan',
    not_permitted: 'Leader or officer only',
    not_leader: 'Clan leader only',
    already_member: 'Already in your clan',
    target_in_clan: 'Already in another clan',
    invite_only: 'Invite only',
    clan_full: 'Clan full',
    banned: 'You were removed from this clan. Try again later.',
    no_such_player: 'No hero by that name',
    cannot_invite_self: 'This is your own hero.',
    cannot_kick_self: 'Use Leave Clan instead',
    cannot_kick_leader: 'The leader can\'t be removed',
    cannot_rank_self: 'This is your own hero.',
    name_taken: 'Clan name taken',
    tag_taken: 'Tag taken',
    bad_name: 'Name must be 3 to 24 letters or digits',
    name_charset: 'Use letters A–Z, numbers, spaces and - \' . _ only. Start and end with a letter or number.',
    name_blocked: 'Pick another name',
    bad_tag: 'Tag must be 2 to 4 letters or digits',
    tag_blocked: 'Pick another tag',
    /* 1129-clan-review-d.sql (Security part D): a staff word in a name or tag, an officer lifting the leader's ban, a no that holds */
    name_reserved: 'That name is reserved. Pick another.',
    tag_reserved: 'That tag is reserved. Pick another.',
    target_banned: 'Only the leader can lift that ban',
    declined: 'Invitation declined. Try again later.',
    quote_changed: 'The price changed. Check it and try again.',
    insufficient_gold: 'Not enough gold',
    unavailable: 'Player unavailable',
    no_clan: 'This clan no longer exists.',
    /* 1572-clan-basics.sql: requests to join, and an absent leader's place */
    clan_open: 'This clan is open. Search again and press Join.',
    has_invite: 'Invitation already received. Accept it under Invitations.',
    request_declined: 'This clan declined your request. Try again later.',
    too_many_requests: 'Too many open requests. Cancel one first.',
    no_request: 'That request is no longer open',
    already_leader: 'Already the clan leader',
    leader_active: 'The leader was online too recently',
    too_new: 'Not enough time in the clan',
  }),
  /* Inspect (1305-inspect-hero.sql): deleted, moved, or hidden (1652: a hero that hides answers as an empty slot), so it never reads as deleted. */
  inspect: Object.freeze({ no_character: 'Player unavailable' }),
  chat: Object.freeze({ rate_limited: 'Too many messages at once. Try again in a moment.', http_429: 'Too many messages at once. Try again in a moment.' }),
  /* Report a player (1326-player-reports.sql): every refusal about the other player is one answer, said one way. */
  report_player: Object.freeze({ no_player: 'Can\'t report that', day_limit: 'Report limit reached for today', rate_limited: 'Too many reports at once. Try again in a minute.' }),
  /* Boss Trials (3281-boss-trials.sql; hr-accrue trial.js) */
  boss_trials: Object.freeze({ no_tries: 'No tries left today', trial_over: 'This boss has left. The next trial has begun.', no_replay: 'No fight to watch', no_role: 'Equip a weapon first', feature_off: 'Not open yet', test_busy: 'The fight didn\'t finish. Fight again to finish it.',
    rate_limited: 'Too many tries at once. Try again in a minute.' }),
  /* A Scroll of Wrongful Death (2380-death-scrolls.sql). */
  scroll_use: Object.freeze({ hunt_open: 'Available in Town', hero_busy: 'Available in Town', no_scroll: 'That scroll is no longer in your bag' }),
  /* The friend link at sign-up (1044-friend-link.sql, GR-72). */
  friend_link: Object.freeze({
    bad_code: 'Friend link not found',
    own_link: 'This is your own link.',
    used: 'You already joined by a friend link',
    not_new: 'Friend links only work for new players',
    unavailable: 'Player unavailable',
    too_many: 'Friends list full',
  }),
});

export const REFUSAL_WORDS = Object.freeze({
  buyback_gone: 'This sale can no longer be bought back.',
  /* The factions (2027-04-22-faction-standing.sql, 2027-04-23-faction-section.sql). The ones with the server's numbers are
     src/shell/faction-words.js's. feature_off is every switched-off feature's line (the training items' too), written once. */
  feature_off: 'Not open yet',
  /* The Hearth Mold and the forging (2672-hearth-molds.sql), and a boss's piece on an imbuement of another Tier (2755-imbue-nine.sql) */
  wrong_part: 'A Part Did Not Fit',
  mold_empty: 'The mold is empty.',
  mold_not_full: 'Mold Not Full',
  piece_far: 'This item adds hours to imbuements of another Tier',
  /* The Talents' switch (1946-talent-roads.sql hr_talent_config); their other codes are further down */
  talents_closed: 'Not open yet',
  /* The Trait pieces (1072-piece-verbs.sql: hr_piece_wear, hr_piece_sell, hr_apply's piece op; 1267-piece-give.sql: a give to a friend). quote_changed is the sale's own line. */
  pieces_dark: 'Not open yet',
  piece_worn: 'A hero is wearing it. Take it off first.',
  piece_escrowed: 'Listed for sale',
  piece_stored: 'In Storage. Withdraw it first.',   // 1512-rare-storage.sql: the sale, Break Down, a gift, Carry Over, a reroll
  piece_sealed: 'Break Its Seal First',   // 2031-flat-rerolls.sql: a reroll's read or press on a Rare still sealed (RARE_STORE_WORDS says the same)
  not_sellable: 'The Shop doesn\'t buy this',
  salvage_short: 'Not enough parts',
  not_salvaged: 'Not a Rare',
  sell_day_cap: 'Daily Shop sales limit reached',
  store_budget: 'Daily limit on town goods reached',   // 1288-store-day-budget.sql; with gold left in the day, src/shell/intent-words.js storeWords says how much
  not_giftable: 'Only a Rare or Very Rare can be given',
  piece_given: 'Already given once',
  not_shared: 'Not in that hunt',
  give_expired: 'The 48-hour limit has passed',
  piece_changed: 'Carried over since it dropped',
  not_friend: 'Not on your friends list',
  piece_twin: 'Already has a piece from that kill',
  give_day_cap: 'Daily gift limit reached',
  receive_day_cap: 'Recipient gift limit reached (3 a day)',
  /* Carry over (1144-carry-over.sql: hr_carry_over, hr_carry_quotes), and a Signature's upgrade (2833) */
  signature: 'A Signature cannot be carried over',
  not_signature: 'Only Signature weapons, armor and shields can be upgraded',
  wrong_kind: 'The item consumed must be the same item type as the Signature',
  not_higher: 'The item consumed must have a higher Item Level than the Signature',
  no_trait: 'No Trait to move',
  lower_tier: 'Lower tier than the piece',
  not_plain: 'Already carries a Trait',
  no_item_level: 'Cannot take a Trait',
  no_base: 'None in bag or Storage',
  short_parts: 'Not enough parts',
  carry_day_cap: 'Daily carry-over limit reached',
  /* The Trait reroll and the party guide (1368, 1369), for a reader with no verb to go by */
  trait_gone: 'That Trait isn\'t on this piece anymore.',
  fixed_trait: 'This piece always has this Trait.',
  no_other_trait: 'There\'s no other Trait for this slot yet.',
  reroll_day_cap: 'Daily reroll limit reached',
  no_offer: 'That offer is gone.',
  /* A ground's cache (1438), for a reader with no verb to go by */
  offer_open: 'Choose a reward from the open cache first.',
  cache_day_cap: 'Daily cache limit reached',
  small_party: 'Your party needs at least 2 heroes.',
  guide_locked: 'Your party already has the other guide.',
  guide_full: 'All shares bought',
  equip_slot_needed: 'Pick a slot',
  owned: 'Already learned',
  /* The Talents (1946-talent-roads.sql hr_talent_build_problem and the verbs; core/roads.js buildProblems says the same) */
  no_points: 'No Talent Points available',
  vow_level: 'Requires a higher Level',
  both_level: 'Requires a higher Level',
  favored_level: 'Unlocks at Level ' + ROAD_RULES.favoredLevel,
  one_road: 'Only one Talent Tree can pass step ' + ROAD_RULES.half + ' before Level ' + ROAD_RULES.secondRoadLevel,
  hearth_full: 'The Hearth is full at ' + ROAD_RULES.hearthPoints + ' points',
  needs_reset: 'Requires a Reset. Learned Talents stay learned until then.',
  build_empty: 'No Talents learned',
  build_active: 'Build already in use',
  no_build: 'That build is no longer saved',
  too_many_builds: 'Saved Build limit reached',
  /* A ground's cache (1438-ground-caches.sql) with nothing planned */
  no_plan: 'No plan for this hunt',
  /* Testing a talent build (supabase/functions/hr-accrue/talent-test.js) */
  test_no_fight: 'The test fight didn\'t start. No enemy was found.',
  test_busy: 'The test didn\'t finish. Try again in a moment.',
  join_locked: 'Requires a Lord Krell kill',
  already_joined: 'Already on a side',
  same_faction: 'Already on that side',
  swap_open: 'Swap already under way',
  swap_cooldown: 'Changed sides too recently',
  no_swap: 'No swap under way',
  swap_short: 'Faction swap locked. Requires more kills on the faction\'s hunting grounds.',
  piece_owned: 'Already owned',
  /* 1068-faction-company.sql: a closed piece, a paid piece pressed as a claim, a free piece pressed as a buy */
  piece_closed: 'Not on offer',
  piece_priced: 'Buy this piece',
  piece_free: 'Free to claim',
  standing_short: 'Not enough standing',
  not_member: 'No side yet',
  /* The Game Master's wall and his tools (2027-03-13-gm-tools.sql). */
  gm_walled: 'Not with a Game Master\'s account',
  gm_locked: 'Game Master tools are locked',
  gm_off: 'Game Master tools are off',
  gm_code: 'Needs a new two-step code',
  gm_device: 'This authenticator is not approved in the Supabase dashboard',
  gm_code_wrong: 'Wrong code',
  /* the Events page (2060-gm-events.sql) and Bug Reports (2181-bug-digest.sql); each page adds its own numbers */
  event_off: 'This bonus is turned off for players',
  event_start_past: 'Start time has passed',
  event_start_far: 'Start date too far ahead',
  event_too_short: 'Event too short',
  event_too_long: 'Event too long',
  event_clash: 'Overlaps another event',
  words_short: 'Text too short',
  words_long: 'Text too long',
  blocked_words: 'Contains a blocked word',
  off: 'Feature currently disabled',
  digest_running: 'Summary in progress',
  digest_nothing_new: 'No new reports',
  muted: 'Muted by the Game Master',
  needs_reason: 'Write a reason first',
  nothing_to_stop: 'Nothing to stop',
  hero_busy: 'Stop this hero first',
  target_is_gm: 'Game Master account',
  already_there: 'Already at or past that Level',
  day_limit: 'Daily limit reached',
  bad_reason: 'Pick a reason first',
  bad_note: 'Note too long',
  no_report: 'Report gone',
  own_report: 'You are part of this report',
  report_closed: 'Report already closed',
  reason_required: 'Write a reason first',
  no_user: 'No player by that name',
  no_profile: 'No player by that name',
  /* The Weighhouse: market-words.js says these with the server's numbers. */
  market_closed: MARKET_WORDS.market_closed,
  market_locked: 'Requires a higher Level or bench skill',
  market_spend_daily_cap: MARKET_WORDS.market_spend_daily_cap,
  market_proceeds_daily_cap: MARKET_WORDS.market_proceeds_daily_cap,
  price_below_shop: 'Below the shop price',
  price_above_cap: 'Above the highest listing price',
  price_above_max: MARKET_WORDS.price_above_max,
  storage_no_room: 'Storage has no room for a new kind',
  list_daily_cap: 'Daily listing limit reached',
  listing_too_large: MARKET_WORDS.listing_too_large,
  trade_too_large: MARKET_WORDS.trade_too_large,
  /* The connection and the session. */
  rate_limited: 'Too many changes at once. Try again in a moment.',
  /* The Great Hearth (hr_hearth_burn, 1155-retire-old-flame-regen.sql: no Level asked; intent-words.js adds the numbers it sent) */
  not_a_fuel: 'Not a named fuel',
  no_item: 'Not in bag',
  /* The company flame (hr_flame_burn): the fire stands at its room, nothing burned (the Hearth panel's own line is REFUSAL_VERB_WORDS') */
  flame_full: 'Flame is full',
  hearth_limit: 'Daily fuel limit reached',
  hearth_busy: 'The Great Hearth is busy. Try again soon.',
  /* What gold buys in town (2027-02-27-town-shows.sql, -town-crier.sql). Every one of these leaves the purse alone. */
  not_a_show: 'Havora doesn\'t sell that',
  show_limit: 'Daily limit reached. Resets in {reset}.',
  show_busy: 'Someone already booked that. You weren\'t charged.',
  crier_off: 'The Crier is off duty. You weren\'t charged.',
  crier_word: 'That word isn\'t allowed. You weren\'t charged.',
  crier_link: 'Web addresses aren\'t allowed. You weren\'t charged.',
  crier_links: 'Only one item link fits in a line. You weren\'t charged.',
  crier_long: 'A line can be 120 letters at most. You weren\'t charged.',
  crier_level: 'Requires Level 10',
  crier_limit: 'Daily limit of 5 Crier lines reached. Resets in {reset}.',
  crier_busy: 'The Crier is busy. You weren\'t charged.',
  /* The Town Works (2027-03-04-town-works.sql hr_town_works_give): src/shell/sink-words.js says those with a number. */
  not_a_project: 'Not a current Town Project',
  bad_amount: 'Whole gold pieces only',
  works_limit: 'Daily donation limit reached. Resets in {reset}.',
  works_over: 'Over today\'s limit',
  works_short: 'More than the project still needs',
  works_small: 'Minimum donation: 100 gp',
  works_done: 'Project complete. No other project is open.',
  settle_first: 'The hunt is still updating. Try again in a moment.',
  /* The connection (src/session/server.js, press-keys.js): an answer that never came says nothing of what the server did. */
  network: 'Couldn\'t connect. Try again.',
  unanswered: 'Couldn\'t connect. It\'s safe to try again.',
  held: 'The last action is still in progress. Try again in a moment.',
  offline: 'You\'re offline. Nothing was sent.',
  timeout: 'Couldn\'t connect. Try again.',
  busy: 'Still saving. Try again in a moment.',
  count_stale: 'Updating players online…',
  town_full: 'No free spot in town. Try again.',
  no_token: 'You were signed out. Sign in again.',
  not_signed_in: 'You were signed out. Sign in again.',
  unauthenticated: 'You were signed out. Sign in again.',
  auth_unavailable: 'Sign-in isn\'t working right now. Try again soon.',
  closed: 'Character closed',
  http_404: 'Not available yet',
  http_429: 'Too many changes at once. Try again in a moment.',
  http_500: 'The action could not be completed. Nothing changed.',
  server_error: 'The action could not be completed. Nothing changed.',
  engine_unconfigured: 'The game is starting up. Try again in a moment.',
  tick_failed: 'The action could not be completed. Nothing changed.',
  refused: 'Action not allowed. Nothing changed.',
  apply_failed: 'The action failed. Nothing changed.',
  sqlstate: 'The action could not be completed. Nothing changed.',
  idem_required: 'The action could not be completed. Nothing changed.',
  body_too_large: 'Too much at once',
  method_not_allowed: 'The action could not be completed. Nothing changed.',
  bad_option: 'Not available yet',
  bad_intent: 'The action was not completed. Nothing changed.',
  /* Items, gold and the bag. */
  insufficient_item: 'Not enough left',
  insufficient_gold: 'Not enough gold',
  /* Gold on a town window (1079-one-town-work-cut.sql, which dropped the bench tax and its five codes): no edge proposes one; the window is
     owed, and the next try reads it fresh. */
  town_window_gold: 'Job results are still updating. Try again.',
  cannot_afford: 'Not enough gold',
  gold_short: 'Not enough gold',
  item_locked: 'Item locked',
  item_not_sellable: 'Shop doesn\'t buy that',
  item_not_food: 'Not food',
  /* eat.js: at full HP an eat that brings no buff is refused and the food stays (2026-10-31) */
  already_full: 'HP already full',
  not_auto_eatable: 'Not food',
  not_tradeable: 'Can\'t be traded',
  not_in_bag: 'Not in bag',
  not_owned: 'Not owned',
  /* a look drawn with another weapon (1265-outfit-versions.sql): the Wardrobe says which weapon before the press */
  no_version: 'No version for this weapon',
  gift_taken: 'Skin already chosen on this account',
  gift_closed: 'Christmas gift ended',
  quest_level: 'Level Too Low',
  quest_unfinished: 'Quest Not Complete',
  unknown_quest: 'Quest Not Available',
  /* the Crowns store (1263-crowns-book.sql): closed until Crowns can be bought; a balance short of the price */
  crowns_closed: 'Crowns store not open yet',
  short_crowns: 'Not enough Crowns',
  not_yours: 'Belongs to someone else',
  bag_full: 'Bag full',
  bag_and_storage_full: 'Bag and Storage full',
  bag_empty: 'Bag empty',
  bag_short: 'Not enough left',
  bank_full: 'Bag full',   // the engine's `bank` is the hero's bag (hr_apply); a move into Storage says Storage (REFUSAL_VERB_WORDS bank_move)
  chest_full: 'Chest full',
  storage_full: 'Storage full',
  queue_full: 'Work queue full',
  insufficient_bank: 'Not enough in Storage',
  /* The loot plan and Dispatch loot (2027-01-23-loot-dispatch.sql). */
  nothing_to_dispatch: 'No Deposit or Sell rules set',
  start_kit: 'Starting kit items sell from the Inventory',
  not_a_cache: 'Only sealed caches can be set to Open.',
  /* The House window (2026-11-29-house-home.sql, hr_unlock_buy) and the storage chests (hr_storage_chest_build). */
  already_owned: 'Already owned',
  prereq_property_tier: 'Requires a larger house. Upgrade it in the House window.',
  prereq_item: 'Requires a plan',
  unlock_daily_cap: 'Daily building limit reached',
  already_built: 'Chest already built',
  needs_previous_chest: 'Build the previous chest first',
  needs_property_tier: 'Requires a larger house. Upgrade it in the House window.',
  unknown_chest: 'Unknown chest',
  version_conflict: 'Your hero changed. Check the price and try again.',
  quote_changed: 'Prices changed. Check the total and try again.',
  offer_unsupported: 'Shop doesn\'t sell that',
  unknown_offer: 'Shop doesn\'t sell that',
  not_for_sale: 'Shop doesn\'t sell that',
  not_offered: 'Shop doesn\'t sell that',
  kind_not_sold: 'Shop doesn\'t sell that',
  nothing_to_buy: 'Nothing to buy',
  duplicate_line: 'An item was listed twice, so nothing changed.',
  /* The hall's works (1099 hr_hall_work_buy): the verb's own lines are REFUSAL_VERB_WORDS.hall_work_buy; this one reads anywhere. */
  work_out_of_order: 'Works are built in order',
  /* A weapon glow (1101 hr_weapon_glow_buy / hr_weapon_glow_pick): the verbs' own lines are REFUSAL_VERB_WORDS.weapon_glow_*; these read anywhere. */
  glow_owned: 'Glow already owned',
  glow_out_of_order: 'Glows are bought in order',
  glow_not_owned: 'Glow not owned',
  bench_complete: 'This workstation is at its top tier', /* a workstation's next tier (1502-work-benches.sql): the same words anywhere */
  bench_out_of_order: 'Workstation tiers are bought in order',
  /* The town mounts (1569): the same words anywhere. */
  mount_owned: 'Mount already owned',
  mount_not_owned: 'Mount not owned',
  mounts_closed: 'Mounts unavailable',
  /* Gear. Said with its numbers (intent-words.js requirementWords): a Level for gear, a skill for ammo. This is the line with no item named. */
  requirement_not_met: 'Requirement not met',
  level_too_low: 'Skill too low',
  unknown_equip_slot: 'Wrong slot',
  not_equippable: 'Can\'t be worn',
  wrong_slot: 'Wrong slot',
  /* an imbuement whose good is no item yet (hr_imbue_apply; the verb's own lines are REFUSAL_VERB_WORDS.imbue_apply) */
  imbue_owed: 'Not made yet',
  /* Temper (hr_temper_rank, hr_temper_seat; the verbs' own lines are REFUSAL_VERB_WORDS.temper_*): these read anywhere */
  rank_max: 'Fully tempered',
  kits_owed: 'No Tempering Salts for this metal yet',
  nothing_to_seat: 'There are no ranks to restore.',
  two_handed: 'This weapon needs both hands. Unequip the off-hand item first.',
  would_confiscate: 'This hero is busy. Stop the current activity first.',
  /* Services. A bought hunting block (1058-hunting-blocks.sql hr_time_buy): stamina_full = a full day of blocks is already banked. */
  stamina_full: 'Stamina full',
  block_limit: 'Daily stamina purchase limit reached. Resets in {reset}.',
  stamina_ahead: 'Stamina full',
  /* Bought town work (1071-work-blocks.sql): a work block is today's, sold only while today can still use it whole. */
  day_ending: 'Not enough time is left today to use this purchase. Resets in {reset}.',
  /* The block rule's one offer (1071 hr_time_offer_answer): already answered, or not offered on this server yet. */
  offer_answered: 'Already answered',
  offer_closed: 'Not offered yet',
  /* Town work (1059-company-trades.sql hr_apply): the hero's town work for the day is used up (Tyler 2026-11-22 CR-Q3 b). */
  work_cap: 'No Work Time left today. Resets in {reset}.',
  /* a kit-trade job (1073-k1-job-slice.sql): more attempts than one work day, and materials short across the bag and Storage */
  count_cap: 'Longer than one day of Work Time',
  short_inputs: 'Not enough materials',
  already_blessed: 'Already blessed',
  needs_previous: 'Buy the previous Blessing first',
  unknown_tier: 'No such Blessing',
  name_taken: 'Name taken',
  bad_name: 'Names are 3 to 20 characters: letters A–Z, numbers, spaces and - \' . _ only.',
  needs_name: 'Name this hero first',
  /* A new name (2026-12-04-hero-rename.sql): the first name is free, a change costs gold. */
  same_name: 'Same name',
  already_named: 'This hero already has a name. Renaming costs gold.',
  not_named: 'Name this hero first',
  renamed_today: 'One name change a day',
  /* not a server code: the words for bad_name with reason reserved / blocked (intent-words.js refusalText) */
  bad_name_rule: 'Name not allowed',
  already_created: 'Slot already has a hero',
  /* The recruits (1053-recruits.sql): one press, once an account, when the first hero reaches the press's Level. */
  recruits_not_ready: 'Your first hero needs a few more Levels',
  recruits_taken: 'Every recruit has already joined',
  name_needed: 'Type a name for this recruit',
  bad_names: 'One name for each recruit',
  slot_not_owned: 'Hero slot not owned',
  slot_cap: 'Every hero slot owned',
  requires_previous_slot: 'Buy the previous slot first',
  bad_colors: 'Pick a color for every part',
  bad_region: 'Pick a color for every part',
  bad_dye: 'Pick a color for every part',
  /* The action bar (bar-draft.js). */
  no_bar: 'Start a hunt to set up the Action Bar',
  bar_full: 'Action Bar full',
  not_for_bar: 'Only food, drinks, arrows and bolts',
  not_on_bar: 'Not on the Action Bar',
  no_room: 'No empty slot after it',
  bad_condition: 'This condition can\'t be used here',
  bad_metric: 'Unknown condition',
  bad_op: 'Comparison doesn\'t fit this condition',
  bad_value: 'Value out of range',
  bad_action: 'Slot can\'t do that',
  bad_subject: 'Choice doesn\'t fit this condition',
  bad_join: 'Choose all or any',
  bad_slot: 'This slot can\'t be used',
  same_hero: 'Choose a different hero to give to.',   // hr_item_give (1456): a hero cannot give to itself
  bad_store: 'Store item doesn\'t fit this slot',
  bad_own: 'Runes don\'t fit this spell',
  bad_on_empty: 'Choose what happens when runes run out',
  choose_item: 'Pick the food or drink for this slot',
  none_left: 'None left. The next slot is used instead.',
  too_many_slots: 'Bar full',
  too_many_conditions: 'Max ' + MAX_CONDITIONS + ' conditions per slot',
  bad_enabled: 'Slot on or off only',
  bad_ignore: 'Pick each monster to ignore once',
  too_many_ignored: 'Max ' + MAX_IGNORED + ' ignored monsters per slot',
  store_off: 'Store buying off for this slot',
  /* Hunts. */
  hunt_open: 'Not during a hunt',   // an equip's own line: REFUSAL_VERB_WORDS
  hunting: 'Not during a hunt',
  hunt_leaving: 'Already heading back to town',
  no_hunt: 'No hunt running',
  db_busy: 'Still connecting…',
  gm_account: 'A Game Master account is removed by the team',
  purge_started: 'Too late to keep this account',
  account_gone: 'This account has already been deleted',
  export_limit: 'Daily limit reached. Try again tomorrow.',
  /* An upgrade put on in a hunt (1175-hunt-equip.sql); the bag names the weapon type first (gear-gate.js huntSwapWords) */
  training_open: 'Stop training to change gear',
  hunt_weapon_type: 'Same weapon type only while hunting',
  hunt_role: 'This changes the hero\'s role. Equip it in town.',
  hunt_vitals: 'This lowers max health or mana. Equip it in town.',
  hunt_ammo: 'Ammo can\'t be changed during a hunt',
  hunt_take_off: 'Take gear off in town',
  equip_pending: 'Already being equipped',
  no_ground: 'Hunt not open yet',
  hunts_paused: 'Hunts are paused. Try again soon.',
  no_stamina: 'No stamina left',
  /* Carry on (1024-carry-on.sql): a hero in another account's party waits for that leader's Start; a press with every hero busy. */
  party_leader: 'The party leader must start the hunt',
  /* a friend's hero a Carry on does not take into a hunt that can kill it (1588-carry-on-with-friends.sql). */
  bold_own: 'Each player must join a hunt past Depth 25 themselves',
  /* 1912-party-told-before-bold.sql: a friend's running hunt plays another Risk than the page showed; a Start on Bold that is still telling the party. */
  risk_changed: 'The Depth Limit changed. Check it again.',
  party_told: 'Party notified. Press again to enter.',
  nothing_to_carry_on: 'Every hero is busy. There is no hunt to continue.',
  activity_locked: 'Level too low for that hunt',
  /* A ground whose hunt ends at a Level (2027-05-28-cellar-outgrown.sql; hunt-grounds.js endsAtLevel: the Mill Cellar's 5): the hero is at it. */
  outgrown: 'The hero has outgrown this hunting ground. Choose a harder one.',
  activity_running: 'This hero is busy. Stop the current activity first.',
  /* A hero at a trade job does nothing else (1073 hr_trade_job_busy; 1080-job-busy-truth.sql: every hunt door says so by name). */
  trade_job_open: 'This hero is at a job. Stop the job first.',
  same_hunt: 'Already hunting there',
  training_only: 'That\'s a training spot. Use the Training window.',
  dummy_max: 'Every skill unlocked',
  /* The Burning Tower (2027-04-24-tower-climb.sql): its one door is hr_tower_start. Drafts: the window and art lane words the Tower. */
  tower_only: 'Enter at the Great Hearth',
  in_party: 'Already in a party',
  bad_landing: 'Start Floor not reached',
  /* The Tower's Level (2027-05-05-entry-gates.sql, Tyler 2026-11-18): the refusal carries need, have (and who for a seat); the window says the numbers. */
  tower_level: 'Level too low for the Tower',
  tower_party_level: 'Party member\'s Level too low for the Tower',
  /* The world boss (1562-world-boss.sql: hr_world_boss_enter and _claim; the ordinary door answers world_boss_only for his room). */
  world_boss_only: 'Enter from the World Boss panel',
  world_boss_closed: 'World boss not active',
  world_boss_level: 'Level too low for the world boss',
  world_boss_party_level: 'Party member\'s Level too low for the world boss',
  nothing_to_claim: 'No rewards to claim',
  /* The Clan Boss (2785-clan-boss.sql: hr_clan_boss_call, _enter, _claim and _collect; the ordinary door answers clan_boss_only for his room). */
  clan_boss_only: 'Enter from the Clan window',
  clan_boss_closed: 'Clan Boss not active',
  clan_boss_none: 'The Rat King has not been called',
  clan_boss_rank: 'Clan Leader or Officer only',
  clan_boss_open: 'The clan is already fighting the Rat King',
  clan_boss_called: 'Already called this week',
  clan_boss_level: 'Level too low for the Clan Boss',
  clan_boss_new_member: 'Joined the clan after the Rat King was called',
  clan_boss_join_over: 'Too late to join this fight',
  clan_boss_hours: 'No fight time left this week',
  clan_boss_other_clan: 'Already fought in another clan this week',
  clan_boss_one_hunt: 'Already hunting in the Great Drain',
  clan_boss_own_party: 'Party has another player\'s heroes',
  clan_boss_no_claims: 'Claims are closed',
  clan_boss_short: 'Not enough fight time or Rat King defeats to claim',
  clan_boss_no_piece: 'That piece is not in the Spoils',
  /* The Torn Map (3902-clan-map.sql: hr_clan_map_share, _dig and _collect). */
  clan_map_closed: 'The Torn Map is not available yet',
  clan_map_none: 'No torn map right now',
  clan_map_no_scrap: 'No scrap to share',
  clan_map_no_foe: 'That creature is not on this map',
  clan_map_ruled_out: 'Creature already ruled out',
  clan_map_dig_wait: 'Next dig not ready',
  /* Supply Requests (3903-clan-requests.sql: hr_clan_goods, hr_clan_ask, _cancel and hr_clan_give). */
  clan_requests_closed: 'Supply Requests are not available yet',
  clan_request_level: 'Hero Level too low for Supply Requests',
  clan_request_item: 'That item cannot be requested',
  clan_request_large: 'Request is over the daily limit',
  clan_request_open: 'Request already open',
  clan_request_wait: 'No requests left today',
  clan_request_gone: 'Request filled or expired',
  clan_request_own: 'Another clan member must fill this request',
  clan_give_new: 'Sending opens 3 days after your first hero is created',
  clan_give_cap: 'Daily sending limit reached',
  clan_got_cap: 'Daily receiving limit reached for that player',
  clan_give_room: 'That player\'s Storage is full',
  clan_give_short: 'Not enough in Storage',
  /* The Unmarked Catacombs' descent (2027-05-08-catacombs.sql: hr_catacomb_start, the wing row's Level). Drafts for the Catacombs tab's lane. */
  catacomb_level: 'Level too low for the Catacombs',
  catacomb_party_level: 'Party member\'s Level too low for the Catacombs',
  bad_wing: 'Unknown wing',
  /* The Hearth Chest (2027-04-27-tower-chest.sql: hr_chest_open). Drafts, read when the window lane wires the chest. */
  chest_not_ready: 'Key not ready',
  in_hunt: 'Out on a hunt',
  bad_chest: 'Unknown chest',
  bad_key: 'Not a chest key',
  bad_count: 'Keys per open: 1 to 20',
  bad_stokes: 'Stokes: 0 to 3',
  week_limit: 'Weekly limit reached',
  short_cinders: 'Not enough Cinders for this boost. No key was used.',
  /* The training items (2027-04-23-training-gear.sql); the verbs' own lines are above, these read anywhere. */
  buy_limit: 'Daily limit reached',
  still_open: 'Training item already active',
  none_held: 'None in bag or Storage',
  /* The play cap (1183-play-cap-account.sql; Tyler 2026-12-07): at most four heroes play at once per ACCOUNT, never per
     connection. The number is SESSION_CONFIG.maxConcurrentCharacters (tests/play-cap.mjs holds the words to it). */
  /* It opens the centered popup (src/shell/windows/play-cap.js), never a window's foot line. */
  too_many_playing: 'Four heroes are already playing on this account. Stop one first.',
  unknown_hunt: 'Unknown hunt',
  hunt_unknown: 'Unknown hunt',   // hr_hunt_records (1643)
  unknown_preset: 'That setup is gone. Pick another.',
  /* hr_hunt_preset_apply: a piece the setup wears is no longer in the bag (Go as on the Hunts window stops there). */
  missing_item: 'Some of this setup\'s gear is missing, so nothing was equipped.',
  /* hr_hunt_preset_apply (1074-setup-pieces.sql): a Trait piece the setup wears was sold; nothing is worn in its place. */
  piece_gone: 'A piece of this setup was sold, so nothing was equipped.',
  unknown_action_set: 'That setup is gone. Pick another.',
  /* Naming, saving and removing a setup (2026-11-15-preset-names.sql). */
  bad_preset_name: 'Names are 1 to 24 characters.',
  setup_in_use: 'That setup is in use. Equip another one first.',
  /* hr_hunt_preset_apply in a hunt (2027-05-04-setup-swap-mid-hunt.sql): the bar swaps only to a setup of the worn weapon type. */
  setup_needs_weapon: 'This setup needs another weapon, so equip it in town.',
  /* Setup slots and titles (2027-02-28-setup-slots.sql, 2027-02-28-titles.sql). With the server's numbers these read from intent-words.js refusalText. */
  setup_locked: 'Setup slots full',
  /* THE COMPANY (1051-company-start.sql, hr-accrue company-wear.js): the plan's lines and the visiting press */
  still_hunting: 'Your heroes are still out hunting. Try again in a moment.',
  bad_slots: 'Pick your heroes again',
  not_own_party: 'Only a party of your own heroes',
  bad_line: 'Pick the plan line again',
  wear_refused: 'Gear not put on',
  /* A hero's colors (2027-03-05-hero-colors.sql). With the server's number the limit reads from intent-words.js refusalText. */
  colors_same: 'These colors are already applied. You weren\'t charged.',
  colors_limit: 'Daily color change limit reached',
  title_kills: 'Requires more kills',
  title_owned: 'Title already owned',
  title_not_owned: 'Title not claimed yet',
  /* The Hallmark step (2027-03-14-jewelry-hallmark.sql). With the server's numbers these read from intent-words.js refusalText. */
  hallmark_level: 'Requires a higher Smithing level',
  hallmark_limit: 'Daily limit of 10 Hallmarks reached. Resets in {reset}.',
  unknown_hallmark: 'This Hallmark doesn\'t fit the item. Choose another perk.',
  /* The jewel reforge (2027-05-09-jewel-reforge.sql), the same: intent-words.js says the bench and both levels when the server sends them. */
  reforge_level: 'Requires a higher Smithing level',
  reforge_limit: 'Daily limit of 10 reforges reached. Resets in {reset}.',
  unknown_reforge: 'Can\'t reforge that piece that way',
  /* A verb naming a ground the server has no row for. */
  bad_hunt: 'No monster count to set here',
  unknown_supply: 'Not a hunt supply',
  bad_bag: 'Those supplies don\'t work. Nothing was sent.',
  too_many_lines: 'Too many supply kinds',
  bad_weapon: 'Unknown weapon',
  no_character: 'Pick a character first',
  /* The party. */
  already_in_party: 'You\'re already in a party. Leave it in the Party window first.',
  party_full: 'Party full',
  bad_bring: 'Those heroes can\'t join together',
  no_party: 'This party no longer exists.',
  not_leader: 'Party leader only',
  not_party_leader: 'Party leader only',
  /* Call out (2027-03-12-boss-call.sql). The press's own section reads src/data/boss-calls.js, with the boss's name; these are the codes' lines anywhere else. */
  call_leader: 'Party leader only',
  /* The series (2027-04-24-boss-call-series.sql): the count picked, and a hero who can't pay the first fight. */
  bad_fights: 'Pick how many fights first. You weren\'t charged.',
  call_stamina: 'You don\'t have enough stamina for a fight. You weren\'t charged.',
  party_stamina: 'A party member doesn\'t have enough stamina for a fight. Nobody was charged.',
  party_gold: 'A party member doesn\'t have enough gold for a fight. Nobody was charged.',
  call_unknown: 'Nobody answers that call. You weren\'t charged.',
  /* Natural wins before the call (2027-05-05-entry-gates.sql, Tyler 2026-11-18): the quote's `wins` has the numbers; the pane says them. */
  call_wins: 'You need more wins on this boss\'s ground first. You weren\'t charged.',
  party_wins: 'A party member needs more wins on this boss\'s ground first. Nobody was charged.',
  call_only: 'This is a boss room. Use Call Out on the hunting ground\'s page.',
  called_pays: 'Called fights pay nothing',
  /* A keyed hall (2027-04-20-boss-hall.sql). The press's own section reads src/data/boss-halls.js, with the key's name; these are the codes' lines anywhere else. */
  hall_only: 'Requires the hall\'s key',
  hall_leader: 'Party leader only',
  hall_unknown: 'The hall isn\'t open. Nothing was used.',
  no_key: 'You need its key. Nothing was used.',
  bad_seat: 'That party spot is empty',
  not_a_tank: 'Requires a sword and shield',
  member_hunting: 'Member still hunting',
  party_hunt_mismatch: 'The party is hunting elsewhere',
  party_hunt: 'A party hunts one ground. Leave the party to hunt somewhere else.',
  party_hunting: 'Party still hunting',
  party_hunt_running: 'Party still hunting',
  no_such_name: 'No character by that name',
  not_ready: 'Party not ready',
  already_ready: 'Already ready',
  already_member: 'Already in the party',
  too_many_invites: 'Too many pending invitations',
  invite_expired: 'Invitation expired',
  invite_gone: 'Invitation no longer available',
  no_invite: 'Invitation no longer available',
  /* What followed a Leave (1268-leave-then.sql): the server dropped the Join or the Invite it was to send once the heroes were home. */
  bad_leave: 'Choose the returning heroes again',
  plan_expired: 'The heroes took too long to return. The party request was canceled.',
  plan_replaced: 'Replaced by a newer choice',
  moved_on: 'The heroes started another hunt. The party request was canceled.',
  already_hunting: 'Party already hunting',
  away: 'Player away',
  /* the Shop's refusal of a row it does not sell (hr-accrue catalogue.js offerRefusal); the party finder's use went with it (FB-12) */
  not_listed: 'Not sold here',
  not_in_party: 'Not in a party',
  /* One Global with a slow mode (1041-social-clans.sql, 31-1); the Clan tab. */
  slow_mode: 'Global chat is busy. Wait a moment.',
  chat_level: 'Requires a higher Level',   // 3010: said with its two Levels by windows/chat.js
  whisper_level: 'Requires a higher Level',
  not_in_clan: 'Not in a clan',
  /* Clans and the friend link (1041-social-clans.sql, 1044-friend-link.sql): the codes no other verb answers. */
  name_charset: 'Use letters A–Z, numbers, spaces and - \' . _ only. Start and end with a letter or number.',
  name_blocked: 'Pick another name',
  tag_blocked: 'Pick another tag',
  name_reserved: 'That name is reserved. Pick another.',
  tag_reserved: 'That tag is reserved. Pick another.',
  tag_taken: 'Tag taken',
  /* 1129-clan-review-d.sql: an invite the clan's leader must lift the ban for, or one the player already declined */
  target_banned: 'Only the leader can lift that ban',
  declined: 'Invitation declined. Try again later.',
  /* 1572-clan-basics.sql: a request to join, asked and answered, wherever it is read without its verb */
  banned: 'You were removed from this clan. Try again later.',
  target_in_clan: 'Already in another clan',
  clan_open: 'This clan is open. Search again and press Join.',
  has_invite: 'Invitation already received. Accept it under Invitations.',
  request_declined: 'This clan declined your request. Try again later.',
  cannot_invite_self: 'This is your own hero.',
  cannot_rank_self: 'This is your own hero.',
  clan_full: 'Clan full',
  own_link: 'This is your own link.',
  used: 'Already used',
  try_again: 'That didn\'t go through. Try again.',
  /* Chat and the social side. */
  empty: 'Type a message first',
  too_long: 'Message too long',
  too_many_links: 'Max 3 item links per message',
  bad_link: 'Invalid item link',
  no_player: 'No player by that name',
  self: 'This is your own hero.',
  unavailable: 'Player unavailable',
  /* 1682-contact-picks.sql: the player's own Whispers From and Invitations From shut the sender out. Never which of the two picks it is. */
  whispers_closed: 'This player is not accepting your whispers.',
  invites_closed: 'This player is not accepting your invitations.',
  already_friends: 'Already friends',
  too_many: 'List full',
  no_request: 'Request no longer available',
  read_only: 'Read only',
  /* Tamsin's tally (2026-12-23-tally-tasks.sql). */
  weight_needed: 'Pick an armor weight first',
  tally_full: 'Your tally is full. Finish or abandon a task first.',
  tally_in_town: 'Tamsin\'s board is in town',
  not_posted: 'Not on today\'s board',
  tally_pays_in_town: 'Tamsin pays in town',
  unknown_task: 'No such task',
  not_held: 'Task not held',
  already_held: 'Task already held',
  bad_order: 'Each slot once in the order',
  bad_weight: 'Pick heavy, medium or light',
  ask_gone: 'That offer is gone.', // a party tally card answered, expired, or its party changed (1177-tally-party.sql)
  /* Older features a server body can still answer with. */
  on_cooldown: 'On cooldown',
  not_yet: 'Not yet. Try again later.',
  expired: 'Expired',
  gone: 'No longer available',
  not_enough: 'Not enough',
  not_complete: 'Not finished yet',
  incomplete: 'Not finished yet',
  not_claimable: 'Nothing to claim yet',
  already_claimed: 'Already claimed',
  reward_unavailable: 'Reward unavailable',
  login_reward_off: 'Daily reward: premium heroes only',
  gems_retired: 'Gems removed',
  wrong_skill: 'Wrong skill',
  wrong_period: 'Not open right now',
  not_reached: 'Not reached yet',
  rung_skipped: 'Buy the previous one first',
  own_listing: 'Own listing',
  seller_unavailable: 'Seller unavailable',
  listing_moved: 'The listing changed. Look at it again.',
  bounty_active: 'Bounty already active',
  bounty_mismatch: 'Wrong bounty',
  no_active_bounty: 'No active bounty',
  press_queued: 'Already on its way',
  companion_not_equipped: 'No companion equipped',
  crew_cap_reached: 'Crew full',
  trait_not_owned: 'Trait not owned',
  vigour_ceiling: 'Limit reached. Try again later.',
  no_vigour: 'Limit reached. Try again later.',
  empty_plot: 'Plot empty',
  plot_occupied: 'Plot in use',
  plot_unavailable: 'Plot not open',
  extra_plot: 'Extra plot gone',
  plot_cap: 'Every plot owned',
  max_plot_level: 'Plot at top tier',
  still_watered: 'Still watered',
  water_capped: 'Plot fully watered',
  /* Tend the field (1017-tend-the-field.sql): every plot is already planted and watered, nothing is ready to harvest. */
  nothing_to_tend: 'The field is already tended. There\'s nothing to do.',
  crop_untiered: 'Crop can\'t grow here',
  farm_level_too_low: 'Farming level too low',
  difficulty_locked: 'Not unlocked yet',
  tier_locked: 'Not unlocked yet',
  hero_slot_daily_cap: 'Daily hero slot limit reached',
  buff_at_max: 'Bonus already at maximum duration',
  buff_not_paid: 'The boost wasn\'t paid for. Nothing changed.',
  nothing_to_commit: 'Nothing to save',
});

/* A code with no line of its own reads by its shape: [pattern, words | (match) => words]. First match wins. */
const noun = (s) => String(s).replace(/_/g, ' ');
export const REFUSAL_FAMILIES = Object.freeze([
  [/^(bad|missing)_[a-z0-9_]+$|_shape$|^unknown_(verb|op|delta_key|rpc)$/, 'The action could not be completed. Nothing changed.'],
  [/^unknown_([a-z0-9_]+)$/, (m) => 'Unknown ' + noun(m[1])],
  [/^insufficient_([a-z0-9_]+)$/, (m) => 'Not enough ' + noun(m[1])],
  [/^too_many_/, 'Too many. Choose fewer.'],
  [/daily_cap$|^daily_|_budget$|_cap_reached$|^fenced_/, 'Limit reached. Try again later.'],
  [/_clamp$|_over$|_over_paid$|_ceiling$|^cover_unspent$/, 'Amount not allowed. Nothing changed.'],
  [/_too_large$|_too_big$/, 'Too much at once'],
  [/_unpriced$/, 'No price yet'],
  [/^already_/, 'Already done'],
  [/_locked$|^prereq_|_too_low$/, 'Not unlocked yet'],
  [/^(window|channel|shadow|tick|session|stale|intent|collect|uncollectable|delta_would|end_|member_(uncollectable|unpayable|set|sat_out)|party_(settle|window|member_recovering|busy))|_settle_refused$|_in_flight$|_moved$|_mismatch$|_disarmed$|_not_in_cohort$|^past_horizon$|^version_conflict$|_while_armed$|_required$|^level_xp_outside_hunt$|_not_proven$|^type_not_server_verifiable$|^not_(tick_owned|latest|chain_head|board_eligible|coverable)$|^kind_not_used$|^catalogue_missing$|_retired$/,
    'Still updating. Try again in a moment.'],
  [/^forbidden_/, 'Not allowed'],
  [/^party_/, 'Not possible with this party'],
  [/^(no|not)_/, 'Not possible right now'],
]);
