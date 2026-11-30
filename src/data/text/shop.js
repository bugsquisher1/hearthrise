// ════════════════════════════════════════════════════════════════════════
// src/data/text/shop.js — THE SHOP WINDOW'S WORDS (src/shell/windows/shop.js).
//
// One row per sentence or label, read by t('shop.<key>'). The rest of the
// window's words still sit in its code (tests/text-home.mjs ratchets them down);
// what is here moved first: a seed's planting needs, said on its Buy row before
// the purchase (v0.2.109, coverage bot 2026-11-07).
// ════════════════════════════════════════════════════════════════════════

export const SHOP_TEXT = Object.freeze({
  /* The Market window (src/shell/windows/market/index.js) while trading is off AND Havora's Works is still raising the building the
     Market is named for: the Works' own story, with its numbers from the server, and where to give (audit 2026-11-15 F19: the Market
     read "isn't trading right now", an outage, while the Works said it was being built). Two facts side by side, no promise of when. Labels (Tyler 2026-11-14). */
  /* While Havora's Works still raises the Weighhouse: the window's one-line state (and a closed press's reason), and its Browse page's
     empty state, which says what the place is for and where it is built (UI audit 2026-11-18: one long sentence, and nothing under it). */
  market_fund: 'Being built: {total} / {goal} gp',
  market_unbuilt_head: 'Not open yet',
  /* What it takes, plainly (audit 2026-11-29 R-08: "250k shared, 25k per player a day" was nowhere on the page): the goal is every
     player's gold together, and the Works' own daily cap is per player (one purse per account). Both numbers the Works read's. */
  market_unbuilt_body: 'Opens at {goal} gp, given by all players together · Up to {per_day} gp per player a day · Give at Havora > Works',
  /* the same with no daily cap read (an older Works answer) */
  market_unbuilt_body_nocap: 'Opens at {goal} gp, given by all players together · Give at Havora > Works',
  market_fund_given: '{total} / {goal} gp given',
  market_to_works: 'Go to Works',
  /* Built but switched off (audit 2026-11-29b B-07: no reason was given): trading stays off until the pre-launch security review signs it off. */
  /* A paid Blessing asks first (audit 2026-11-29b B-10), the price the server quotes now. Bless all names the next tier's price only:
     each later tier is priced by the server as it is bought. */
  bless_confirm_label: 'Confirm the Blessing',
  bless_for: 'Bless for {price}',
  market_buy_confirm: 'Confirm: {count} for {price}',
  market_buy_ask: 'Buy {count} {name} for {price}?',
  market_buy_ask_left: 'Buy {count} {name} for {price}? Left after: {left}',
  market_paused_line: 'Trading paused for security review, listings safe',
  bless_ask: 'Buy {name} for {price}? · Used up on death',
  bless_all_ask: 'Bless all? Next costs {price} · Each priced when bought · Used up on death',
  market_closed_head: 'Trading paused',
  market_closed_body: 'Security review before launch · Listings safe (take them back in My listings)',
  /* Open, with nothing for sale: what goes here and how to put something up. */
  market_empty_head: 'The scales are empty',
  market_empty_body: 'No listings yet · List items from your bag or Storage',
  /* What a seed still needs before the Shop sells it (1089-shop-seed-gate.sql: its planting gates, the company's Farming and the
     account's plot tier, the server's `needs`): on its row, as its Buy button's why, and as the server's offer_locked refusal. */
  seed_needs_farming: 'Requires Farming {level}',
  seed_needs_tier: 'Requires plot tier {tier}',
  seed_needs_both: 'Requires Farming {level} and plot tier {tier}',
  /* an offer the server holds shut on a gate this client has no word for; one it does not sell at all */
  offer_locked: 'Not for sale yet',
  offer_not_served: 'Not sold here',
  /* The Sell tab's one bulk sale: the Junk only, never a Material (Tyler 2026-11-08). */
  sell_junk: 'Sell all junk',
  sell_junk_for: 'Sell all junk for {total}',
  junk_keeps_it: 'Kept by Sell all junk',
  /* The Equip upgrades line (src/shell/upgrade-plan.js upgradeWords), in the Shop and the bag, when every slot it could fill is a tie. An armor weight
     picked at Tamsin's settles a tie between weights, so only that tie says so (a Keen ring against a Surge ring is not one). */
  /* A perk a piece adds that its name does not say (a jewelry row's name says its own). */
  upgrade_adds_perk: 'adds {perk}',
  upgrade_tie: 'No clear upgrade: {ties}',
  upgrade_tie_weights: 'No clear upgrade: {ties}',
  /* One tie's words when a plain stronger weapon in the bag would lose the worn one's bane (designer 2026-11-11): `more` is item.bane_more's line, the tooltip's. */
  upgrade_tie_bane: '{plain} hits harder, {bane} does {more}',
  /* The same for a worn piece's resistance (src/shell/upgrade-plan.js, lane/a-next-steps): a plain piece that adds a number would lose it where a monster in range
     deals that damage. {gain} is the piece's first gain ("+4 Defense"), {cuts} what the worn one keeps off ("fire damage by 10%"). */
  upgrade_tie_resist: '{plain} adds {gain}, {worn} cuts {cuts}',
  upgrade_resist_cut: '{element} damage by {pct}%',
  /* A resistance a pick adds, in the preview: "-10% Fire damage taken" ({element} is the monster page's own word, monster.el_*). */
  upgrade_resist_gain: '-{pct}% {element} damage taken',
  /* Why Dispatch loot is off in town (src/shell/loot-dispatch.js dispatchBlock): no plan yet, or a plan with nothing left in the bag to move. */
  dispatch_none_set: 'No loot plans set',
  dispatch_all_moved: 'Nothing left to move',
  /* Blessings in the Services tab (src/shell/windows/services.js): all of them in one press, one server purchase each. */
  bless_all: 'Bless all',
  bless_all_busy: 'Blessing…',
  /* ...one Blessing (lane/level-costs, 2026-11-22) reads Blessed; several, how many are on. {count} the server's tiers. */
  bless_all_done: { one: 'Blessed', other: 'All {count} Blessings on' },
  /* Why Bless all is off, said under it. */
  bless_all_on: { one: 'Blessed', other: 'All Blessings on' },
  /* A Blessing's row and its answer: one Blessing is just "Blessing"; several carry their tier ({n} "II"). */
  bless_name: { one: 'Blessing', other: 'Blessing {n}' },
  bless_gained: { one: 'Blessed', other: '{name} gained' },
  bless_all_short: 'Not enough gold for the next Blessing',
  /* A bought hunting block in the Services tab (1058-hunting-blocks.sql, the `time_blocks` section): 2 h each, dearer each time, a daily cap. */
  block_quote: '+{hours} for {price} · Blocks today: {n} of {max} · Price rises per block',
  block_quote_short: '+{hours} for {price} · Need {short} more · Blocks today: {n} of {max}',
  block_full: 'Full day of stamina banked',
  block_used: 'All {max} blocks bought today · Resets 00:00 UTC',
  /* the Sell tab's note, one label a part, each naming its sale (audit 2026-11-18 A14: two parts ran on with no stop between them) */
  spare_keeps: 'Sell spare gear: keeps worn, higher-tier and Rare pieces',
  sale_cap: 'Max {n} per sale',
  junk_keeps: { one: 'Sell all junk: keeps {count} Material stack ({worth})',
    other: 'Sell all junk: keeps {count} Material stacks ({worth})' },
  /* TRADE BETWEEN PLAYERS (1092-market-reserved.sql; 13-market.md 2.10 "list for a friend"): the Weighhouse's Trade tab
     (src/shell/windows/market/offers.js). An offer is a listing from Storage that only the named player sees and can take,
     on the book's own fee and cut. Labels (Tyler 2026-11-14). {name} is always the server's name for a player. */
  offer_tab: 'Trade',
  offer_in_head: 'Offers for you',
  offer_out_head: 'Your offers',
  offer_make_head: 'Make an offer',
  offer_in_none: 'No offers for you',
  offer_out_none: 'No offers made',
  offer_in_more: 'Newest {shown} of {total} shown',
  offer_in_row: 'From {name} · {qty} at {each} each · {left}',
  offer_in_row_short: 'From {name} · {qty} at {each} each · {left} · Need {need} gold',
  offer_out_row: 'To {name} · {qty} at {each} each · {left}',
  offer_item: 'Item',
  offer_qty: 'Quantity',
  offer_price: 'Price each',
  offer_to: 'To',
  offer_to_hint: 'Player name',
  offer_pick: 'Pick an item from Storage',
  offer_storage_empty: 'Storage empty',
  offer_need_name: 'Enter a player name',
  offer_min: 'Minimum price: {floor} each',
  offer_max: 'Maximum price: {ceiling} each',
  offer_qty_max: 'Max: {have}',
  offer_not_tradeable: 'Can\'t be traded to players',
  offer_press: 'Offer {qty} at {each} each',
  offer_terms: 'Listing fee: {fee} gold, kept if declined · Cut: {cut}% when taken · Only that player sees it · Back to Storage after {days} days',
  offer_take_short: 'Need {need} gold',
  offer_sent: 'Offered {qty} {item} to {name}',
  offer_taken: 'Took {qty} {item} from {name}',
  offer_declined: 'Declined, {qty} {item} back to {name}',
  offer_cancelled: 'Canceled, {qty} {item} back to Storage',
  offer_gone: 'Offer gone',
  offer_too_many: 'Max offers to one player: {limit}',
  offer_sending: 'Making the offer…',
  offer_lost: 'No answer, safe to press again',
  /* the arrival line (src/shell/offer-watch.js; the designer 2026-11-29, CONFLICTS.md (9)): one offer by its maker, or how many wait */
  offer_alert: '{name} offered you {qty} {item}',
  offer_alert_many: { one: '{count} trade offer for you', other: '{count} trade offers for you' },
  /* "My listings" and History name an offer as one (the server's `for` and `declined`, hr_market_mine) */
  offer_listing: 'For {name}, {rest}',
  offer_history_declined: '{what} declined, returned to storage',
});
