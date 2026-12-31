// ════════════════════════════════════════════════════════════════════════
// src/data/text/shop.js — THE SHOP WINDOW'S WORDS (src/shell/windows/shop.js).
//
// One row per sentence or label, read by t('shop.<key>'). The rest of the
// window's words still sit in its code (tests/text-home.mjs ratchets them down);
// what is here moved first: a seed's planting needs, said on its Buy row before
// the purchase (v0.2.109, coverage bot 2026-11-07).
// ════════════════════════════════════════════════════════════════════════

export const SHOP_TEXT = Object.freeze({
  /* THE WARDROBE TAB (src/shell/windows/wardrobe.js; the wardrobe calls of 2026-12-14): its tab, its two shelves, a look's state for this
     hero, and the Crowns line that shows only while the server's store is open */
  wd_tab: 'Wardrobe',
  wd_place: 'Regional Looks',
  wd_show: 'Showpieces',
  wd_other: 'Other Weapons',
  wd_for: 'For: {weapon} heroes',
  wd_for_only: '{weapon} heroes only',
  wd_worn: 'Wearing',
  wd_premium: 'Premium',
  wd_kept: 'Owned',
  wd_needs_premium: 'Requires Premium',
  wd_no_version: 'No {weapon} version',
  wd_no_role: 'Weapon unknown',
  wd_kept_line: 'Owned by All Heroes',
  wd_premium_line: 'Available while Premium is active',
  wd_keep: 'Keep: {crowns} Crowns',
  wd_balance: 'Crowns: {balance}',
  wd_short: 'Need {crowns} More Crowns',
  wd_day: 'Daily limit reached',
  wd_loading: 'Loading wardrobe…',
  wd_cosmetic: 'Cosmetic Only',
  wd_turn: 'Turn',
  /* the big figure's label for screen readers, and the Equip and Keep presses while the server answers */
  wd_preview: 'Look Preview',
  wd_saving: 'Saving…',
  wd_saved: 'Saved.',
  wd_take_off: 'Unequip',
  wd_keeping: 'Keeping…',
  /* a Works gift the server had already taken, asked about again (its totals are not kept) */
  works_gave: 'Gave {gold}',
  /* Equip upgrades (src/shell/upgrade-plan.js): the way of fighting, and the sheet line each part of a set's def moves. */
  style_melee: 'Melee',
  style_ranged: 'Ranged',
  style_magic: 'Magic',
  def_guard: 'Defense',
  def_heavy: 'Heavy',
  def_medium: 'Medium',
  def_light: 'Light',
  /* Built but switched off (audit 2026-11-29b B-07: no reason was given): trading stays off until the pre-launch security review signs it off.
     The player is told it is coming and that their listings are safe, never the team's review (newcomer audit 2026-12-05, CLAUDE.md §10). */
  /* PREMIUM, SAID (fit bar D7; src/shell/premium-words.js): the Services tab's block and its status, every figure from the data that grants it */
  premium_head: 'Premium',
  premium_loading: 'Loading Premium…',
  premium_on_open: 'Active for All Heroes (Beta)',
  premium_on_until: 'On until {when} ({left})',
  premium_left_days: { one: '1 day left', other: '{count} days left' },
  premium_left_hours: '{hours}h left',
  premium_ended: 'Ended {when}. Hunting Day: {free}h',
  premium_off: 'Inactive. Hunting Day: {free}h',
  premium_hunt_day: 'Hunting Day: {on}h (base {off}h)',
  premium_work_day: 'Work Time: {on}h a day (base {off}h)',
  premium_reset: 'Daily Talent Reset: Free',
  premium_analyzer: 'Hunt Analyzer: Full Statistics',
  premium_outfits: 'Outfits: {names}',
  premium_wardrobe: { one: 'Wardrobe: 1 Shop Look', other: 'Wardrobe: {count} Shop Looks' },
  /* A paid Blessing asks first (audit 2026-11-29b B-10), the price the server quotes now. Bless all names the next tier's price only:
     each later tier is priced by the server as it is bought. */
  bless_confirm_label: 'Confirm Blessing',
  bless_for: 'Bless for {price}',
  market_buy_confirm: 'Confirm: {count} for {price}',
  market_buy_ask: 'Buy {count} {name} for {price}?',
  market_buy_ask_left: 'Buy {count} {name} for {price}? Gold After Purchase: {left}',
  market_paused_line: 'Trading paused. Listings are kept.',
  bless_ask: 'Buy {name} for {price}? One death uses it up.',
  bless_all_ask: 'Bless all heroes? {cost} Each death uses up one Blessing.',
  /* {cost}: free is said as the row says it (QA pass 10 F4: "Next costs 0 gp" under "Bless for free") */
  bless_cost: 'Cost: {price}.',
  /* WHAT A BLESSING IS, ABOVE THE ROWS (Tyler 2026-12-18: "why not explain what a blessing is instead of just having a toggle") */
  bless_why: 'Consumed by one death.',
  bless_cost_one: 'Cost: {price}.',
  bless_cost_free: 'Cost: Free.',
  bless_cost_next_free: 'Next Blessing: Free.',
  market_closed_head: 'Trading Paused',
  market_closed_body: 'Listings are kept and can be withdrawn under Your Listings.',
  /* Open, with nothing for sale: what goes here and how to put something up. */
  market_empty_head: 'No Listings',
  market_empty_body: 'List items from Inventory or Storage.',
  /* What a seed still needs before the Shop sells it (1089-shop-seed-gate.sql: its planting gates, the company's Farming and the
     account's plot tier, the server's `needs`): on its row, as its Buy button's why, and as the server's offer_locked refusal. */
  seed_needs_farming: 'Requires Farming {level}',
  seed_needs_tier: 'Requires plot tier {tier}',
  seed_needs_both: 'Requires Farming {level} and plot tier {tier}',
  /* an offer the server holds shut on a gate this client has no word for; one it does not sell at all */
  offer_locked: 'Not for sale yet',
  offer_not_served: 'Not sold here',
  /* The Sell tab's one bulk sale: the Junk only, never a Material (Tyler 2026-11-08). */
  sell_junk: 'Sell All Junk',
  sell_junk_for: 'Sell All Junk for {total}',
  /* A perk a piece adds that its name does not say (a jewelry row's name says its own). */
  upgrade_adds_perk: 'adds {perk}',
  /* The Equip upgrades line (src/shell/upgrade-plan.js upgradeWords), in the Shop and the bag, when every slot it could fill is a tie. Pieces that
     each beat what the slot wears are an upgrade the player picks (v0.3.12 playthrough: a Level 40 hero in the Practice Sword read "No clear
     upgrade" over a Steel Sword and a True Steel Sword); only a trade with the worn piece (a bane or a resistance it would lose) is no clear upgrade. */
  upgrade_pick: 'Choose an Upgrade: {ties}',
  upgrade_tie: 'No Clear Upgrade: {ties}',
  /* One tie's words when a plain stronger weapon in the bag would lose the worn one's bane (designer 2026-11-11): `more` is item.bane_more's line, the tooltip's. */
  upgrade_tie_bane: '{plain} hits harder, {bane} does {more}',
  /* The same for a worn piece's resistance (src/shell/upgrade-plan.js, lane/a-next-steps): a plain piece that adds a number would lose it where a monster in range
     deals that damage. {gain} is the piece's first gain ("+4 Defense"), {cuts} what the worn one keeps off ("fire damage by 10%"). */
  upgrade_tie_resist: '{plain} adds {gain}, {worn} cuts {cuts}',
  upgrade_resist_cut: '{element} damage by {pct}%',
  /* A resistance a pick adds, in the preview: "-10% Fire damage taken" ({element} is the monster page's own word, monster.el_*). */
  upgrade_resist_gain: '−{pct}% {element} damage taken',
  /* Why Dispatch loot is off in town (src/shell/loot-dispatch.js dispatchBlock): no plan yet, or a plan with nothing left in the bag to move. */
  dispatch_none_set: 'No loot rules set',
  dispatch_all_moved: 'Nothing left to move',
  /* ...and its answer when the store refused the sale (dispatchWords): the day's town goods went first (store_left says what is left), or {why} */
  dispatch_unsold: 'Nothing sold',
  dispatch_unsold_why: 'Nothing sold: {why}',
  /* Blessings in the Services tab (src/shell/windows/services.js): all of them in one press, one server purchase each. */
  bless_all: 'Bless All',
  bless_all_busy: 'Blessing…',
  /* ...one Blessing (lane/level-costs, 2026-11-22) reads Blessed; several, how many are on. {count} the server's tiers. */
  bless_all_done: { one: 'Blessed', other: 'All {count} Blessings on' },
  /* Why Bless all is off, said under it. */
  bless_all_on: { one: 'Blessed', other: 'All Blessings on' },
  /* A Blessing's row and its answer: one Blessing is just "Blessing"; several carry their tier ({n} "II"). */
  bless_name: { one: 'Blessing', other: 'Blessing {n}' },
  bless_gained: { one: 'Blessed', other: '{name} gained' },
  bless_all_short: 'Not enough gold for the next Blessing',
  /* Bless all over every hero on the account (QA pass 7) */
  bless_heroes_ask: { one: 'Bless 1 hero? {cost} Each death uses up one Blessing.', other: 'Bless {count} heroes? {cost} Each death uses up one Blessing.' },
  bless_heroes_done: 'Blessed {count} heroes',
  /* A bought hunting block in the Services tab (1058-hunting-blocks.sql, the `time_blocks` section): 2 h each, dearer each time, a daily cap. */
  block_quote: 'Available Today: {left}',
  block_quote_short: 'Need {short} more',
  block_house: 'House Discount: {pct}%',
  block_full: 'Stamina Full',
  block_used: 'Daily Limit Reached ({max}), Resets in {left}',
  /* THE BUY TAB'S GOAL LINE (12-targets 26.5 SG-1; src/shell/next-buy.js shopGoals): its head over the next buy, and the next hunting block
     while the purse holds it ({price}: the server's quote) */
  goal_head: 'Next Purchase',
  goal_block: 'Hunting block ({price})',
  /* the cheapest buy on the whole shelf the purse does not cover yet (next-buy.js shopGoals, designer 2026-12-11): {what} summary.what_price */
  /* the hero's next weapon of its own family, under it the ground that drops it (next-buy.js shopGoals) */
  goal_next: 'Next Weapon: {item} (Level {level})',
  goal_next_armor: 'Next Armor: {item} (Level {level})',
  goal_next_price: 'Shop Price: {price}',
  goal_save: 'Saving for: {what}',
  /* the House deed or the hall's next work the purse covers, when the buy above names something else (next-buy.js shopGoals hallRows) */
  goal_hall: 'Affordable: {what}',
  /* the House deed the purse covers, kept named until it is bought (critic 2026-12-13 C1-F13), and where it is bought */
  goal_ready: 'Ready to Buy: {what}',
  goal_where_house: 'Sold in the House',
  /* the whole party's next pieces in one press (src/shell/party-outfit.js): {who} the hero or how many, {left} what the purse keeps */
  outfit_party: 'Party Upgrades',
  outfit_one: 'Gear Upgrades',
  outfit_words: '{who} · Gold After Purchase: {left}',
  outfit_buy: { one: 'Buy 1 Piece for {price}', other: 'Buy {count} Pieces for {price}' },
  shelf_weapons: 'Weapons',
  shelf_armor: 'Armor',
  shelf_jewelry: 'Jewelry',
  outfit_busy: 'Buying {n} of {count}',
  outfit_done: 'Gear bought and equipped: {count}, for {total}',
  outfit_owned: 'Owned Gear Equipped: {count}',
  outfit_part: 'Bought {n} of {count}',
  /* Temper in the Services tab (src/shell/windows/temper-pane.js; 21-flame-temper-imbue-loot.md 2.6, the `temper_steps` section): each worn
     slot's rank, the next one's price as the server quotes it (the band's salts and a fee), and a re-seat on a higher tier. */
  temper_head: 'Temper',
  temper_note: Object.freeze({ one: 'Each rank adds 1 Item Level to an equipment slot. Equipping a higher-tier item in that slot deactivates its ranks until they are restored for a fee.', other: 'Each rank adds {count} Item Levels to an equipment slot. Equipping a higher-tier item in that slot deactivates its ranks until they are restored for a fee.' }),
  temper_none: 'No gear equipped',
  temper_opens: 'Requires Level {level}',
  temper_status: '{slot}: Temper {rank} of {max}, Item Level {level}',
  temper_status_plus: '{slot}: Temper {rank} of {max}, Item Level {level} (+{plus})',
  temper_status_unseated: '{slot}: Temper {rank} of {max}, inactive',
  temper_needs: 'Cost: {kits} {kit} (Owned: {held})',
  temper_next_at: 'Next rank at Level {level}',
  temper_full: 'Fully Tempered',
  temper_seat_next: 'The equipped item is a higher tier. Restore the ranks to use them again.',
  temper_kits_short: 'Requires {more} more {kit}',
  temper_press: 'Temper — {gold}',
  temper_seat_press: 'Restore for {gold}',
  temper_ask: 'Temper {slot} to {next} for {kits} {kit} and {gold}? Gold After Purchase: {left}.',
  temper_seat_ask: 'Restore the {slot} ranks for {gold}? Gold After Purchase: {left}.',
  temper_busy: 'Tempering…',
  temper_seat_busy: 'Restoring…',
  temper_done: '{slot} tempered to {rank}',
  temper_seat_done: '{slot} ranks restored',
  /* THE SELL TAB'S RARES (src/shell/windows/shop.js pieceSales; 1072-piece-verbs.sql hr_piece_sell): the account's free pieces over the bag's
     stacks, each at the server's price. {name} the piece's step, name and Traits (src/shell/piece-words.js nameWithTraits, each Trait by
     name and rank), {n} the server's sales left today */
  pieces_head: 'Rares',
  stacks_head: 'Bag',
  piece_sell_for: 'Sell for {gold}',
  piece_sell_q: 'Sell {name}?',
  piece_sales_left: 'Store sales left today: {n}',
  piece_paid: 'Sold for {gold}.',
  /* the store buys an hour of pay in town goods a day (12-targets 25.3, 1288-store-day-budget.sql): its day is spent, or {gold} of it is left.
     The label names the goods, since one sale holds others too ("Sell 3 stacks? The store buys 40 gp more today" stood over "Sell for 72 gp") */
  store_spent: 'Daily limit on town goods reached',
  store_left: 'Town goods limit: {gold} left today',
  /* the Sell tab's note, one label a part, each naming its sale (audit 2026-11-18 A14: two parts ran on with no stop between them) */
  spare_keeps: 'Kept: Equipped Gear, Upgrades, Rares',
  sale_cap: 'Max {n} per sale',
  junk_keeps: { one: 'Kept by Sell All Junk: {count} Material stack', other: 'Kept by Sell All Junk: {count} Material stacks' },
  /* TRADE BETWEEN PLAYERS (1092-market-reserved.sql; 13-market.md 2.10 "list for a friend"): the Weighhouse's Trade tab
     (src/shell/windows/market/offers.js). An offer is a listing from Storage that only the named player sees and can take,
     on the book's own fee and cut. Labels (Tyler 2026-11-14). {name} is always the server's name for a player. */
  offer_tab: 'Trade',
  offer_in_head: 'Received Offers',
  offer_out_head: 'Sent Offers',
  offer_make_head: 'Make an Offer',
  offer_in_none: 'No offers received.',
  offer_out_none: 'No offers sent.',
  offer_in_more: 'Newest {shown} of {total} shown',
  offer_in_row: '{name} offers {qty} at {each} each ({left})',
  offer_in_row_short: '{name} offers {qty} at {each} gp each. Expires in {left}. Requires {need} gp.',
  offer_out_row: 'Offered to {name}: {qty} at {each} each ({left})',
  offer_item: 'Item',
  offer_qty: 'Quantity',
  offer_price: 'Unit Price',
  offer_to: 'To',
  offer_to_hint: 'Player name',
  offer_pick: 'Select an item from Storage',
  offer_storage_empty: 'Storage empty',
  offer_need_name: 'Enter a player name',
  offer_min: 'Minimum price: {floor} each',
  offer_max: 'Maximum price: {ceiling} each',
  offer_qty_max: 'Max: {have}',
  offer_not_tradeable: 'Can\'t be traded to players',
  offer_press: 'Offer {qty} at {each} each',
  offer_terms: 'Offer Fee: {fee} gp (non-refundable). Weighhouse Cut: {cut}% on acceptance. Visibility: Recipient only. Expiry: {days} days, then items return to Storage.',
  offer_take_short: 'Need {need} gp',
  offer_sent: 'Offered {qty} {item} to {name}',
  offer_taken: 'Took {qty} {item} from {name}',
  offer_declined: 'Declined, {qty} {item} back to {name}',
  offer_cancelled: 'Canceled, {qty} {item} back to Storage',
  offer_gone: 'Offer gone',
  offer_too_many: 'Max offers to one player: {limit}',
  offer_sending: 'Making the offer…',
  offer_lost: 'Connection failed. Try again.',
  /* the arrival line (src/shell/offer-watch.js; the designer 2026-11-29, CONFLICTS.md (9)): one offer by its maker, or how many wait */
  offer_alert: '{name} offered you {qty} {item}',
  offer_alert_many: { one: '{count} trade offer for you', other: '{count} trade offers for you' },
  /* the sale notices (src/shell/market-news.js): one sale seen as it happens, several at once, what sold while away, a stack sent home */
  news_sold: 'The Weighhouse sold {qty} {item} for {price} gp. Received: {got} gp',
  news_sold_lots: { one: 'The Weighhouse sold {count} lot for {price} gp. Received: {got} gp', other: 'The Weighhouse sold {count} lots for {price} gp. Received: {got} gp' },
  news_sold_away: { one: 'The Weighhouse sold {count} lot for {price} gp while you were away. Received: {got} gp', other: 'The Weighhouse sold {count} lots for {price} gp while you were away. Received: {got} gp' },
  news_back: '{qty} {item} unsold. Returned to Storage',
  /* several listings home at once, a Wanted met by a seller, and one that ran out: its held gold comes back, not goods */
  news_back_lots: '{count} listings unsold, goods returned',
  /* an offer to one player, sent back by that player */
  news_declined: 'Offer declined: {qty} {item}. Returned to Storage',
  news_declined_lots: '{count} offers declined, goods returned',
  news_bought: 'Wanted listing: {qty} {item} bought for {price} gp. Sent to Storage',
  news_bought_piece: 'Wanted listing: {name} bought for {price} gp. Sent to Rares',
  news_bought_lots: 'Wanted listings: {count} lots bought for {price} gp',
  news_want_back: 'Wanted listing expired: {qty} {item}. Returned: {gold} gp',
  news_want_back_lots: { one: '{count} Wanted listing expired. Returned: {gold} gp', other: '{count} Wanted listings expired. Returned: {gold} gp' },
  /* A SINGLE PIECE ON THE WEIGHHOUSE (src/shell/market-pieces.js, windows/market/rares.js and sell-pieces.js; 1271-market-pieces.sql): a
     Rare, Very Rare or Signature listed, browsed and bought as itself, its numbers the server's. Unsold, it comes back to the account's
     Rares (the bag's strip, bag.piece_strip). */
  piece_all_slots: 'All Slots',
  piece_all_rarities: 'All Rarities',
  piece_found: 'Found at {where}',
  set_price: 'Set Price',
  piece_min: 'Minimum Price: {floor}',
  piece_max: 'Maximum Price: {ceiling}',
  piece_fee_short: 'Listing fee: {fee}',
  terms_fee: 'Listing Fee: {fee}, not refunded if unsold',
  terms_cut: 'Market Cut: {cut}% per sale',
  terms_net: 'Net Proceeds: {net}',
  piece_terms_time: 'Listed: {days} days, unsold back to Rares',
  piece_under: 'Below the Shop price of {ask}.',
  piece_list_for: 'List for {price}',
  piece_match: 'Match Shop ({ask})',
  piece_last: 'Last Price: {ask}',
  piece_shop_pays: 'Shop Pays: {gold}',
  piece_kept_worn: 'Worn: {count}',
  piece_kept_listed: 'Listed: {count}',
  pieces_none: 'No Rares to sell',
  pieces_pick: 'Select a Rare to price',
  fact_shop: 'Shop Pays',
  fact_low: 'Lowest Price',
  fact_high: 'Highest Price',
  fact_none_listed: 'None listed',
  piece_price: 'Price',
  scales_busy: 'Listing…',
  piece_listed: 'Listed {name} for {price}. Fee: {fee}',
  rares_none: 'No Rares listed',
  rares_more: 'More',
  rares_reading: 'Loading listings…',
  piece_yours: 'Yours',
  piece_buy_confirm: 'Confirm: {price}',
  piece_buy_ask: 'Buy {name} for {price}?',
  piece_buy_ask_left: 'Buy {name} for {price}? Gold After Purchase: {left}',
  piece_bought: 'Bought {name} for {price}',
  piece_price_moved: 'The price is now {price} gp. Nothing was bought.',
  piece_need_gold: 'Need {gold} More',
  piece_buying: 'Buying…',
  /* CANCEL ASKS FIRST (src/shell/windows/market/browse.js askCancel): the server keeps the listing's fee and sends the goods home */
  cancel_note: 'Canceling returns the goods, but not the listing fee.',
  cancel_ask: 'Cancel this listing? Goods return to {where}. The listing fee is not refunded.',
  cancel_ask_fee: 'Cancel this listing? Goods return to {where}. The {fee} fee is not refunded.',
  cancel_yes: 'Cancel Listing',
  to_storage: 'Storage',
  to_rares: 'Rares',
  piece_cancelled: 'Canceled, {name} back to Rares',
  piece_cancelled_plain: 'Canceled, back to Rares',
  piece_mine: '{price} ({left})',
  piece_returning: 'returning to Rares',
  piece_mine_by: '{price} ({left}), listed by {hero}',
  hist_piece_sold: 'Sold {name} for {price}. Received: {got}',
  hist_piece_bought: 'Bought {name} for {price}',
  hist_piece_listed: 'Listed {name} at {price}, fee {fee}',
  hist_piece_cancelled: 'Canceled, {name} back to Rares',
  hist_piece_returned: '{name} unsold. Returned to Rares',
  news_sold_piece: 'The Weighhouse sold {name} for {price} gp. Received: {got} gp',
  news_back_piece: '{name} unsold. Returned to Rares',
  /* "My listings" and History name an offer as one (the server's `for` and `declined`, hr_market_mine) */
  offer_listing: 'For {name}, {rest}',
  offer_history_declined: 'Offer declined: {what}. Returned to Storage',
  /* the weapon a look swings (src/data/outfits.js `swing`) */
  swing_axe: 'Hatchet',
  swing_bow: 'Bow',
  swing_mace: 'Hammer',
  swing_staff: 'Staff',
  swing_sword: 'Sword',
  bless_free_until: 'Free Below Level {level}',
});
