// ════════════════════════════════════════════════════════════════════════
// src/data/text/hud.js — THE TOWN AND HUNT HUD'S WORDS: the vitals hub around the Level medal, the stamina
// refill, the Tally widget and the hunt's top bar (src/shell/widgets/vitals-hub.js, stamina-buy.js,
// tally-hud.js, hunt-topbar.js) and the HUD layout window (hud-settings.js).
//
// One row per label, read by t('hud.<key>'). Labels, not sentences (Tyler 2026-11-14): a tooltip or a status
// line is the short form players know from MMOs.
// ════════════════════════════════════════════════════════════════════════

export const HUD_TEXT = Object.freeze({
  /* THE HUD SETTINGS (src/shell/hud-settings.js). {name} a panel's label. */
  hudset_note: 'Show, hide or fade any part of the screen.',
  hudset_drag: 'Drag a panel title to move it.',
  hudset_put_back: 'Put back',
  hudset_put_back_label: 'Put the {name} back',
  hudset_reset: 'Reset layout',
  hudset_in_hunt: 'in a hunt',
  hudset_opacity: '{name} opacity',
  /* THE VITALS HUB. {rate} "0.6/s"; {level}, {next} Levels; {pct} a whole percent. */
  hp: 'Health',
  hp_k: 'HP',
  hp_rate: 'Health regen per second',
  /* QA pass 6: "rest" read wrong in a fight; the rate is the between-fights one, said in the title */
  hp_rate_rest: '+{rate}/s regen',
  hp_rate_fight: 'Health regen between fights, {rate} in a fight',
  mana: 'Mana',
  mana_k: 'MP',
  mana_rate: 'Mana regen per second',
  medal: 'Level and experience',
  lv: 'Lv',
  level: 'Level',
  level_to_next: 'Level {level}: {pct}% to {next}',
  stamina: 'Stamina: hunting time left',
  charm: 'Charm',
  /* The new action bar (iron-bar.js): its second row, its controls and its supply sockets. */
  second_row: 'Second Row',
  controls: 'Combat Controls',
  hide_controls: 'Hide Combat Controls',
  movement: 'Movement',
  keep_distance: 'Distance {n}',
  more: 'More',
  food: 'Food',
  drink: 'Drink',
  ammo: 'Ammo',
  supply_none: '{kind}: None',
  supply_carried: '{item} ×{n}',
  supply_store: 'Buying {item}: {price} each',
  charm_empty: 'Charm socket: empty',
  /* THE AMMO SOCKET (src/shell/widgets/vitals-hub.js patchAmmo): what a hero that shoots shoots when no condition holds. Short, so it fits
     beside the ring; the tooltip says it whole. {price} is the server's, {n} the shots one buy gives. */
  ammo_free: 'Ammo: free',
  ammo_n: 'Ammo ×{n}',
  ammo_store: '{n} for {price}',
  ammo_none: 'No ammo',
  ammo_free_title: 'Ammo: {item}, free and unlimited.',
  ammo_n_title: 'Ammo: {item}, {n} carried. More is bought from the store when it runs out.',
  ammo_store_title: 'Ammo: {item} from the store, {n} shots for {price}.',
  ammo_none_title: 'No ammo. The hero cannot attack.',
  ammo_press: 'Press to choose the ammo and when to switch.',
  /* out of own food, the store's price each, the server's (audit 2026-11-29 R-11: "Food: store" hid the spend); short, so it fits beside the
     ring (QA pass 11), under the store food's own face, and the socket's tooltip says which food. "each" says what the price is (critic 2026-12-21
     P2-14: "Food: 3 gp" read as a cost of nothing in particular). One shape in town too: its price is the hero's Level's and a hunt charges its
     depth's (QA pass 11 F5), which the tooltip says ("about"); a "~" before the price read as a minus sign (QA pass 16) */
  food_store: '{price} each',
  food_n: 'Food ×{n}',
  /* the socket's tooltip: {where} is where_hunt or where_town */
  where_hunt: 'the hunt bag',
  where_town: 'the bag and Storage',
  food_title: 'Food in {where}: {n}, mostly {item}.',
  /* in town a food the bar names counts the bag plus this hero's share of Storage (vitals-hub.js foodStockOf, 1197) */
  food_title_town: 'Food in the bag and the hero\'s share of Storage: {n}, mostly {item}.',
  food_store_title: 'No food in {where}. The Action Bar buys {item} for {price} each.',
  food_store_town_title: 'No food in {where}. The Action Bar buys {item} for about {price} each, depending on Depth.',
  food_none_title: 'No food in {where}, and no store food on the Action Bar.',
  /* own food carried that no bar slot names (fast-forward playtest 2026-12-06: the hunt bought store food past it) */
  food_idle: '{item} is in {where} but not on the Action Bar.',
  food_buys: 'The Action Bar buys {item} for {price} each.',
  /* the bar buys store food while the bag holds raw food a Cook job takes (src/shell/cook-next.js; critic audit 2026-12-11 P1-2): a press to Work on that job */
  food_cook: 'Cook {n} {item}',
  /* ...and the line it stands on, on the welcome back card */

  /* A BOUGHT HUNTING BLOCK (the "+" after the timer, and the Shop's Services tab asks the same). {hours} "2 h", {price} "1,750 gp". */
  stam_ask: 'Buy {hours} of stamina for {price}?',
  stam_buy: 'Buy stamina',
  stam_head: 'Stamina',
  /* {cap} the day: the cap plus today's bought blocks (stamina-buy.js staminaNowWords); past it, the cap it rests over (QA pass 15) */
  stam_now: '{left} of {cap}',
  stam_now_over: '{left} left. Daily cap {cap}, plus bought time.',
  stam_premium: 'Premium: +{hours} h stamina cap',
  stam_premium_on: 'Premium: {day} h hunting day',
  stam_premium_left: 'Premium: {day} h hunting day ({left})',
  stam_unpriced: 'No block price yet',
  stam_quote: 'One block: +{hours} for {price}',
  stam_day: 'Blocks today: {n} of {max}. Each one costs more than the last.',
  stam_go: 'Buy',
  stam_go_for: 'Buy for {price}',
  stam_go_plus: 'Buy +{hours} for {price}',
  stam_buying: 'Buying stamina…',
  stam_done: 'Stamina added',
  /* THE PARTY'S BLOCK (1090-party-hunting-blocks.sql): one press buys {hours} for every hero of the account seated in the party that can
     take one, each at its own price, {price} the total. {list} "Wren 55,356 gp, Bryn 83,034 gp and Tess 55,356 gp" or "Wren and Bryn". */
  stam_ask_for: 'Buy {hours} of stamina for {names} for {price}?',
  stam_ask_party: 'Buy {hours} of stamina each for {names} for {price}?',
  stam_quote_party: 'Party block: +{hours} each for {price}',
  stam_quote_one: 'Party block: +{hours} for {price}',
  stam_go_each: 'Buy +{hours} each for {price}',
  stam_for: 'For {list}',
  stam_for_each: 'For {list}, {price} each',
  stam_skip: 'Not covered: {list}',
  stam_skip_other: '{name} (another player)',
  stam_skip_limit: '{name} ({max} of {max} today)',
  stam_skip_full: '{name} (stamina full)',
  stam_hero: 'Hero',
  /* the hours of this company's own hunting pay the price is (the server's estimate, 1119-ground-pay.generated.sql), on the ground the Hunts window recommends */
  stam_cost: 'That\'s about {hours} of hunting pay in {ground}.',

  /* PLAYERS ONLINE (src/shell/widgets/online.js, src/social/players-online.js; Tyler 2026-11-18, OP-1 of 12-targets 20). The accounts of
     every hero playing in a browser or still active with the game closed; on hover or focus, those heroes and their lines by what they
     are doing. {n} a whole number. online_none: no fresh answer from the server. */
  online_n: { one: '{n} player online', other: '{n} players online' },
  online_none: '— players online',
  online_heroes: 'Heroes {n}',
  online_hunting: 'Hunting {n}',
  online_tower: 'Tower {n}',
  online_gathering: 'Gathering {n}',
  online_crafting: 'Crafting {n}',
  online_training: 'Training {n}',
  online_hearth: 'Feeding the Hearth {n}',
  online_town: 'In town {n}',

  /* THE TALLY WIDGET. {ground} a hunt's name. tally_none is the press on an empty tally in town: what a task pays (gold, and a piece of armor
     while one is owed), and the board it opens. */
  tally_aria: 'Tallies',
  tally_open: 'Open the Tally (drag to move)',
  tally: 'Tally',
  tally_none: 'Kill tasks pay gold and armor',
  tally_none_open: 'Open Tamsin\'s board',
  tally_done_row: 'done',
  tally_not_here_row: 'not here',
  tally_counts_in: 'Counts only in {ground}',

  /* THE HUNT'S TOP BAR. {s} seconds; {ground} the hunt's name. */
  top_aria: 'Hunt',
  top_clock: 'Time in this hunt',
  top_details_aria: 'Hunt Analyzer',
  top_details_word: 'Analyzer',
  top_hunt_word: 'Hunt',
  top_leave_word: 'Leave',
  top_leave_wide: 'Hunt',
  top_summary: 'Report',
  top_leave_aria: 'Leave Hunt',
  leaving: 'Leaving…',
  leaving_now: 'Leaving now…',
  leaving_late: 'Still leaving…',
  leaving_lost: 'No connection yet…',
  leaving_slow: 'Still connecting…',
  leaving_in: 'Leaving in {s} s',
  /* @sentence: the phone's one line under the bar says what the countdown is for */
  leave_why: 'Leaves after the current fight',
  hunting: 'Hunting',
  last_hunt: 'Last hunt: {ground}',
  /* the Danger scale's live depth beside the ground's name (hunt-topbar.js; danger-sections.js depthOf): {stance} Careful, Steady or Bold */
  depth_now: 'Risk {stance} · Depth {depth} of {of}',
  depth_after: 'Risk {stance} after a death · Depth {depth} of {of}',
  leave_failed: 'Still on the hunt. {why}',
  /* the held task on this ground and the ground's steps to its end (hunt-topbar.js taskLine, groundSteps) */
  task_line: '{label} {n} of {of}',
  task_done: '{label} done',
  steps_level: 'Ends at Level {n}',
  steps_level_aria: 'Level {at} of {n}. Level {n} ends this hunt',
  steps_depth_aria: 'Depth {depth} of {of}',
  /* THE PLACE BANNER under ?ui=iron (hunt-topbar.js ironTopbar): label and value facts. {depth}, {of} the Danger scale's depth and its band */
  risk: 'Risk',
  risk_after: 'Risk changed after a death.',
  depth: 'Depth',
  depth_value: '{depth} / {of}',
  /* this hunt's fall backs on the Danger scale, a count (hunt-topbar.js fellOf); the report keeps the last 12, so 12 reads {n}+ */
  fell_back_more: '{n}+',
  purse: 'Gold',
  /* the Leave key's first press (src/shell/window-focus.js, hunt-hud.js HOTKEYS `twice`): a leave cannot be taken back */
  leave_again: 'Press again to leave',
  leave_twice: 'Leave the hunt? Press Backspace again to leave, or Esc to stay.',

  /* THE HUNT ANALYZER (src/shell/widgets/analyzer.js). {min} minutes. */
  an_title: 'Hunt Analyzer',
  /* the row naming what the hero does when this hunt ends (analyzer.js; hunt-after.js thenValue gives the value) */
  an_after: 'After Hunt',
  an_skill: 'Skill',
  /* the hero line's two numbers (analyzer.js HERO_HTML): Profit/h is premium's, a free hero's is coins and loot */
  an_hero_xp: 'XP/h',
  an_hero_profit: 'Profit/h',
  an_hero_loot: 'Coins + Loot/h',
  an_hero_later: 'Rates after {min} min',
  an_hero_soon: 'Rates in a moment',
  an_later: 'Per hour: after {min} min',
  an_later_premium: 'Per hour: after {min} min',
  an_tab_session: 'Session',
  an_tab_training: 'Training',
  an_tab_taken: 'Taken',
  an_tab_dealt: 'Dealt',
  an_sec_totals: 'Totals',
  an_kills: 'Kills',
  an_level_xp: 'Level XP',
  /* the hunt's coins (the server's `coins`), so it is never read as the gold the purse kept: the cards' Gold is coins less supplies
     (src/shell/result-block.js goldFig; post-patch audit 2026-11-18). The Party tab's row is the same figure, summed. */
  an_gold: 'Coins',
  an_loot_value: 'Unsold Loot Value',
  /* the store's bill only (the server's waste): carried supplies cost nothing and stand in Supplies used (QA pass 15) */
  an_supplies_cost: 'Supplies Bought',
  an_balance: 'Profit',
  an_sec_rates: 'Per Hour',
  an_level_xp_h: 'XP/h',
  /* the even share of each kill (the server's raw_xp): what was paid less the party's class cell or the solo boost, the only Level XP
     bonuses. "Before bonuses" read as a party cutting a hero's XP (lane/a-honest-lines, re-landed by lane/a-honesty-rescue). The summary
     card's row says the same (hunt-summary.js). */
  /* Level XP before the party, solo and live-event shares (xp-share.js `raw`): it says the event too, so a weekend never goes unsaid */
  an_raw_xp_h: 'Base XP/h (no bonuses)',
  an_gold_loot_h: 'Coins + Loot/h',
  an_supplies_h: 'Supplies Bought/h',
  an_balance_h: 'Profit/h',
  an_sec_supplies: 'Supplies Used',
  an_sec_loot: 'Loot',
  an_sec_training: 'Training',
  an_training_xp: 'Training XP',
  an_training_xp_h: 'Training XP/h',
  an_sec_skill: 'By skill',
  an_sec_by_monster: 'Taken from each monster',
  an_sec_taken_el: 'Taken by damage type',
  an_sec_by_attack: 'Dealt by each attack',
  an_sec_dealt_el: 'Dealt by damage type',
  an_none: 'Nothing yet',
  an_scope: 'Statistics For',
  an_hero: 'Hero',
  an_party: 'Party',
  an_close: 'Close the hunt analyzer',
  an_close_title: 'Close',
  an_wait: 'Collecting data…',
  an_ended: 'Hunt ended: session summary',
  an_session: 'Session',
  /* THE NEW HUD'S OWN WORDS (?ui=iron; owner's language brief 2026-12-22 sections 1, 2 and 14): the lines beside them stay today's */
  /* the players-online line under the switch, short (the approved HUD's "214 online"), as it shares the line over the dock with the zoom */
  ir_online: '{n} online',
  ir_online_none: '— online',
  ir_party_xp: 'Party XP/h',
  ir_party_profit: 'Party Profit/h',
  ir_xp: 'XP Earned',
  ir_gold: 'Gold Collected',
  ir_loot: 'Loot Value',
  ir_cost: 'Supply Cost',
  ir_profit: 'Net Profit',
  ir_retreats: 'Retreats',
  ir_healed: 'Healing Done',
  ir_wait: 'No statistics yet.',
  ir_slot_empty: 'Empty',
  ir_base: 'Base XP/h',
  ir_income: 'Gold and Loot/h',
  ir_cost_h: 'Supply Cost/h',
  ir_by_skill: 'XP by Skill',
  ir_taken: 'Damage Taken',
  ir_dealt: 'Damage Dealt',
  ir_taken_by: 'Damage Taken by Creature',
  ir_taken_type: 'Damage Taken by Type',
  ir_dealt_by: 'Damage Dealt by Attack',
  ir_dealt_type: 'Damage Dealt by Type',
  ir_carried: 'Carried',
  ir_left: 'About {time} left',
  ir_next: 'Next Level: {time}',
  ir_duration: 'Session Duration',
  ir_stamina_left: 'Stamina Remaining',
  ir_leave_ask: 'Leave Hunt?',
  ir_runs_out: 'When Stamina or Supplies Run Out',
  ir_runs_out_by: 'When Stamina or Supplies Run Out (Set by {name})',
  ir_remove_ask: 'Remove?',
  ir_disband: 'Disband Party',
  ir_disband_ask: 'Disband Party?',
  ir_leave_party: 'Leave Party',
  ir_leave_party_ask: 'Leave Party?',
  ir_remove_tip: 'Remove {name} from the party',
  ir_gold_reserve: 'Gold Reserve',
  ir_ammo_store: 'Buying {item}: {n} shots for {price}',
  ir_unlimited: '{item}: Unlimited',
  ground_loot: 'Show Loot',
  ground_all: 'All',
  ground_value: 'Valuables',
  ground_rare: 'Rare Only',
  ground_none: 'Hidden',
  ground_tip: 'Loot Shown on the Ground',
  feed_none: 'No Loot Yet',
  an_next_level: 'Next Level',
  an_stock: 'Stamina & Supplies',
  an_page: 'Statistics',
  an_next: 'Next level in',
  an_more: 'More detail: premium',
  an_per_hour: '{n}/h',
  an_next_in: 'next level in {time}',
  an_from_bag: 'from bag',
  /* an own supply's time left in the hunt bag at this hunt's rate (analyzer.js ownSuppliesLast) */
  an_lasts: 'lasts about {time}',
  an_store_paid: 'Store total',
  an_own: '(own)',
  an_store: '(store)',
});
