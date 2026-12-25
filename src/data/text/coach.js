// ════════════════════════════════════════════════════════════════════════
// src/data/text/coach.js — THE COACH'S WORDS (src/data/hunt-tutorial.js).
//
// One row per card line, read by t('coach.<key>') (src/render/player-text.js).
// A coach card is a short title and a sentence or two that tell a new player what
// to do and, where it helps, why (Tyler 2026-12-19: no arrow trails, no facts strung
// on dots; "Open Hunts and set Risk to Steady."). A direction names the window and
// the button as the screen writes them. A card sentence ends in a period; a What next
// goal (goal_*) and a Next press (next_*) are labels and take none. {label} is
// Tamsin's task monster as her board counts it, {count} its kills, {ground} and
// {next} are hunting grounds, {level} the Level that opens {next}, {slot} a bar
// slot ("slot 4"); goal_* rows are the What next line's goals.
// ════════════════════════════════════════════════════════════════════════

export const COACH_TEXT = Object.freeze({
  /* every card's two presses (Tyler 2026-11-11: no tip is mandatory): Got it closes this one, Don't show tips hides them all */
  got_it: 'Got It',
  /* the card's own presses, and what a screen reader hears for them (src/shell/launcher-coach.js coachHtml) */
  close: 'Close',
  close_card: 'Close {title}',
  minimize: 'Minimize',
  minimize_card: 'Minimize {title}',
  show: 'Show: {title}',
  show_new: 'Show: {title} (New)',
  more: 'More',
  less: 'Less',
  no_tips: 'Hide Tips',
  /* Tamsin's rats, the first ten minutes (designer 2026-11-10). They name her icon and its key, the real control (QA pass 8: "Town" read as the header's Town press) */
  tamsins_rats_title: 'Tamsin\'s Rats',
  tamsins_rats: 'Open Tamsin\'s Tally (Q) and press Take on {label}. Tamsin pays for the kills.',
  tamsins_rats_in: 'Press Take on {label}.',
  rats_count_title: 'Task Progress',
  rats_count: 'Tamsin pays for {count} {label} on the return to town.',
  /* THE BURNING TOWER, once at its Level while the server offers it (hunt-tutorial.js burning_tower) */
  tower_title: 'The Burning Tower',
  tower: 'Open the Town menu, pick Burning Tower and press Enter.',
  /* THE GREAT HEARTH, once, with Remains in the bag and the fire out (hunt-tutorial.js great_hearth) */
  hearth_title: 'Burn Bones for Better Drops',
  hearth: 'Open the Town menu, pick Hearth and press Burn All. A lit fire gives more Rare drops.',
  hearth_in: 'Press Burn All to raise Rare Drop Chance.',
  next_hearth: 'Burn Remains at the Hearth',
  tamsin_owes_title: 'Task Complete',
  tamsin_owes: 'All {count} {label} killed. Press Leave Hunt. Tamsin pays in town.',
  /* ...on a ground that ends by itself ({end}: its Level): stay, nothing to press (Tyler 2026-12-19, one trip) */
  tamsin_stay: 'Keep hunting until Level {end}. Tamsin pays in town.',
  /* THE MILL CELLAR'S LESSONS (Tyler 2026-12-19; hunt-tutorial.js CELLAR_LESSONS). Lessons, as the Sewer's: two short sentences at most, each
     stated from the bar the server shows. {slot} "slot 1", {item} the food or drink on it, {pct} its rule's percent, {hp} what one heals,
     {skill} a skill on the bar and {mana} what one use spends, {end} the Level the Cellar ends at. */
  lesson_next: 'Next',
  lesson_back: 'Back',
  lesson_place: '{n} of {of}',
  cellar_bar_title: 'Action Bar',
  cellar_bar: '{skill} is used by itself whenever it is ready and there is mana for it.',
  cellar_rule_title: 'Slot Rules',
  cellar_rule: 'Press {slot} to see its rule. The hero eats when health is under {pct}%.',
  cellar_rule_any: 'Press a slot to see its rule and change it.',
  cellar_rule_in: 'The rule here is HP under {pct}%. Change the number with − and +, then press Save.',
  cellar_rule_in_any: 'This is the slot\'s rule. Change when it fires, then press Save.',
  cellar_food_title: 'Add Food',
  cellar_food: 'Food heals, but only when it is on the Action Bar. Press the food slot under Supplies, then Add Supply. Pick {item} and press Save.',
  cellar_crowd_title: 'Several Enemies',
  cellar_crowd: 'Six Cellar Spiders attack together ahead. Press the highlighted +, pick {skill} and press Save.',
  cellar_crowd_in: 'Pick {skill}, then press Save. It is made for several enemies at once.',
  cellar_crowd_held: 'Six Cellar Spiders attack together ahead. Press {skill} and turn it on.',
  cellar_crowd_rule: 'Turn {skill} on, then press Save.',
  cellar_interrupt_title: 'Interrupt the Gnawler',
  cellar_interrupt: 'The Gnawler stops to wind up a heavy bite, and {skill} can interrupt it. Press the highlighted +, pick {skill} and press Save.',
  cellar_interrupt_in: 'Pick {skill}, then press Save. It waits for a wind-up and interrupts it.',
  cellar_interrupt_in_rule: 'Add Condition: Target Is Winding Up. Then Save.',
  cellar_interrupt_held: 'The Gnawler stops to wind up a heavy bite. {skill} interrupts it when used at that moment. Press {skill} on the Action Bar.',
  cellar_interrupt_rule: 'Set Use When to Target Is Winding Up, then press Save.',
  cellar_gear_title: 'Better Gear Found',
  cellar_gear: 'Open Inventory and press Equip Upgrades to wear it.',
  cellar_gear_in: 'Press Equip Upgrades to wear it.',
  cook_first_title: 'Cook a Meal',
  cook_first: 'Each hero has 10 hours of Work Time a day for jobs in town. Open Work and cook 20 shrimp. Cooked food saves gold on the Shop\'s food.',
  cook_first_in: 'Press 20, then Start Cooking. It takes about a minute.',
  meal_stored_title: 'Meals in Storage',
  meal_stored: 'Finished jobs go to Storage. Open Storage and withdraw the Cooked Shrimp to take it on a hunt.',
  meal_stored_in: 'Pick Cooked Shrimp and withdraw it.',
  king_ahead_title: 'Boss: The Rat King',
  king_ahead: 'The Rat King holds the last room of The Sewer. His Squeal hits the whole party after a wind-up. {skill} interrupts it, the same as with the Gnawler.',
  king_ahead_add: 'The Rat King holds the last room of The Sewer. His Squeal hits the whole party after a wind-up. Put {skill} on the Action Bar and set it to Target Is Winding Up.',
  king_ahead_any: 'The Rat King holds the last room of The Sewer. His Squeal hits the whole party after a wind-up. An interrupt stops it.',
  king_down_title: 'Rat King Defeated',
  king_down: 'Task progress: {n} of {count}. The party walks The Sewer again and meets the Rat King each time around. He can drop rare items.',
  stamina_out_title: 'Out of Stamina',
  stamina_out: 'Hunting uses Stamina, and the hunt ends when it runs out. It refills in town, one hour for every hour of rest. Town jobs use Work Time instead, so open Work and start one.',
  stamina_out_in: 'Pick a job and press Start. It uses Work Time, not Stamina.',
  stamina_buy_title: 'Extra Hunting Time',
  stamina_buy: 'Press + beside Stamina to buy more hunting time with gold. Waiting refills it for free.',
  next_stamina_out: 'Start a Town Job',
  bag_nearly_full: 'When the bag is full, new finds go to Storage, shared by all heroes. In town, press Sell All Junk in the Shop to make room and earn gold.',
  first_cache_title: 'Sealed Loot Found',
  first_cache: 'Open Inventory and select {item} to open it. It shows {count} finds and the hero keeps one.',
  first_cache_hunt: '{item} opens in town, from the Inventory. It shows {count} finds and the hero keeps one.',
  next_first_cache: 'Open the Sealed Loot',
  cook_catch: 'Raw Shrimp from hunts is food once it is cooked. Open Work and cook 100.',
  cook_catch_in: 'Press 100, then Start Cooking.',
  first_eat_none: '{item} runs out within the hour. In town, cook more in Work, then withdraw it from Storage before the next hunt.',
  cellar_interrupt_in_clear: 'Use When: only Target Is Winding Up. Then Save.',
  cellar_interrupt_rule_clear: 'Use When: only Target Is Winding Up. Then Save.',
  cellar_end_title: 'End of Hunt',
  cellar_end: 'The hunt ends when the Gnawler dies. Three recruits join in town at Level {end}.',
  /* HOME FROM THE CELLAR (hunt-tutorial.js add_skill, recruit_town, go_below) */
  add_skill_title: 'Add an Ability',
  add_skill_any: 'Press an empty slot and pick a skill for it.',
  add_skill: 'Click {slot} on the Action Bar and add {skill}.',
  add_skill_in: 'Select {skill}, set the rule to HP under {pct}%, then press Save.',
  recruit_town_title: 'Recruit a Party',
  recruit_town: { one: 'Open Heroes and recruit 1 hero. Recruits join at this hero\'s Level.', other: 'Open Heroes and recruit {count} heroes.' },
  /* inside Heroes the card says the roles once (iron play-test: the town line and this one both printed them, with a standing instruction) */
  recruit_town_in: 'Party Roles: one Tank, one Healer, the rest DPS.',
  next_recruit_town: 'Recruit Heroes',
  go_below: 'Open Hunts, pick The Sewer and press Enter with Party. Its monsters are harder and made for a party of four.',
  go_below_in: 'Press Enter with Party. The monsters here are harder and made for a party of four.',
  /* a finished trade job holds its hero until it is collected: the server refuses a hunt while the job is unsettled (trade_job_open), and its own
     sweep collects a finished job within about a minute (1073-k1-job-slice.sql section 5), so the line never says "until you do" */
  job_due_title: 'Job Complete',
  job_due: 'Open Work and press Collect. Hunting is locked until the job is collected.',
  job_due_in: 'Press Collect.',
  /* THE FARM, from town (audit 2026-11-18 A4): the way there first, since the Farm lives in the Town menu */
  plant_land: 'Open the Town menu, select Farm (J) and plant Turnip Seeds.',
  plant_land_in: 'Press Plant on each empty plot.',
  back_down_title: 'Requires Level {level}',
  back_down: 'Open Hunts, pick the {ground} and press Enter.',
  back_down_in: 'Select {ground}, then the Enter button.',
  /* THE FIRST DANGEROUS RUN (board 2026-11-15 F5: Normal costs no food to Level 15, Dangerous does and gives more XP); {ground} a ground in the
     hero's range with a Dangerous tier */
  /* the second trip down (hunt-tutorial.js ENDS): {end} the Cellar's own end, the Level its hunt stops at (audit 2026-11-29 R-01) */
  keep_hunting: 'Hunt here until Level {end}. Next Hunting Ground: {next}.',
  brook: 'Hunt here until Level {level}, then recruit a party.',
  /* Tamsin's wolves */
  tamsins_task: 'Open Tamsin\'s Tally (Q) and press Take on {count} {label}.',
  /* a hero in a party: the party's task on the party's ground (tally-tasks.js sewer_rat_king), never the lone wolves */
  tamsins_task_party: 'Open Tamsin\'s Tally (Q) and press Take beside {label}.',
  tamsins_task_party_in: 'Press Take beside {label}. Taking a task takes it for the whole party.',
  tamsins_task_in: 'Pick {weight} armor, then press Take on {label}.',
  tamsins_task_in_any: 'Pick an armor weight, then press Take on {label}.',
  tamsin_pays: 'Kill {count} {label}, then collect {gold} gp from Tamsin.',
  /* her task's count is done, the server's row says so (audit 2026-11-15 F3): while hunting, then back in town */
  count_done: 'Leave the hunt and collect {gold} gp from Tamsin.',
  count_done_town: 'Open Tamsin\'s Tally (Q) and collect {gold} gp.',
  /* THE REDESIGN'S FIRST HOUR (lane/first-hour-rewrite, 2026-11-23; docs/design/redesign/20-v030-the-roads.md section 3). Each card reads
     the server's own section and is passed by while it sends none, so the chain reads right with the Roads switch on or off, and before
     or after a ground joins the Danger scale. */
  /* a Talent point to spend (the `talents` section, 1064-roads-sample.sql): the Character window's Talents tab, then its two ways */
  talent_point_title: 'Talent Point',
  talent_point: 'Open Character, go to Talents and spend Talent Points.',
  talent_point_in: 'Open the Talents tab and spend Talent Points.',
  iron_talents: 'View Talents and spend Talent Points.',
  /* hunting a ground on the Danger scale (the `danger` section): the depth the party holds, said as the HUD says it */
  depth_title: 'Depth {depth} of {of}',
  depth: 'The party goes deeper when fights go well. Deeper monsters are tougher and give more XP and loot.',
  /* the newest hunt's report holds a fall back (1057-danger-falls.sql falls, a hero left standing) */
  fell_back_title: 'Party Retreated',
  fell_back: 'The party retreated to a lower Depth to avoid a death. Better gear, Talents and food take it deeper. The Risk setting decides when a retreat happens.',
  /* the Risk pick, met at the first party ground on the scale ({ground}): Steady is the default, Bold the only stance that can die */
  risk_pick_title: 'Choose a Risk',
  risk_pick: 'Open Hunts, pick {ground} and choose a Risk.',
  risk_pick_in: 'On Steady, heroes cannot die. On Bold, Rares are 25% more likely and the party can go past Depth 20, but heroes can die.',
  /* a Blessing matters only where a hero can die: Bold, or after a death */
  bless_title: 'Bless Before Bold',
  /* stamina low: the redesign's top-up is a hunting block (src/data/time-blocks.js) */
  stamina_low: 'Stamina is almost used up. The hunt ends by itself when it runs out, and Stamina refills in town.',
  /* the cards a builder states from the facts (hunt-tutorial.js SAY) */
  styles: 'Equip another weapon in town to switch style.',
  styles_in: 'Press a weapon, then Equip.',
  load_shot: 'Open Inventory, press {shot}, then Add to Action Bar.',
  load_shot_in: 'Press {shot}, then Add to Action Bar.',
  bar_intro: 'Press a slot to change what it does.',
  why_waits: 'Press {slot} to change when it fires.',
  spell_runes: 'Press {slot}, pick {rune}, then Save.',
  food_when: 'Press {slot} and use − or + to set the HP at which the hero eats.',
  food_when_to: 'Press {slot} and set it to {pct}% HP.',
  food_when_both: 'Press {slot} and {other}, and set both to {pct}% HP.',
  food_order_lower: 'Press {slot} and lower it to {pct}% HP.',
  food_order_later: 'Press {slot}, then Later until it\'s after {own}.',
  food_order_both: 'Press {slot}, lower it to {pct}%, then press Later.',
  first_spell: 'Press {slot}, open {tab}, then pick {spell} and {rune}.',
  leave_cellar: 'Press Leave Hunt to return to town. Sell loot, collect pay and gear up.',
  more_heroes: { one: 'Open Heroes and recruit 1 hero for the party.', other: 'Open Heroes and recruit {count} heroes for the party.' },
  leave_party: 'Tell the party in chat, then press Leave Hunt.',
  bless: 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.',
  first_eat: '{item} runs out within the hour. The Shop\'s food is bought after that, for gold. Cooking more in Work saves the gold.',
  first_drink_store: 'Plant turnips for juice.',
  first_drink_own: 'Brew more {item} before it runs out.',
  /* a line's mouse press, and what it is on a touch screen (src/shell/key-words.js) */
  press_mouse: 'Right-click',
  press_touch: 'Hold',
  /* Hunt together (hunt-tutorial.js party_own): the ground page's one press. {bring} is "Bring all" or "Bring {name}" */
  party_own: 'Open Hunts and press {bring}.',
  party_own_at: 'Open Hunts, pick {ground} and press {bring}.',
  harvest_ready: 'Harvest the turnips on the Farm, then press them into juice in Work.',
  harvest_cook: 'Open Work, go to Jobs and start {recipe}.',
  juice_slot: 'Put {item} in an empty slot.',
  juice_slot_before: 'Put {item} in a slot before {slot}.',
  home_gather: 'Gather {item}: {have} of {qty}',
  /* ...once stamina has run out (plan L08): the job is set for the count still short, and the hero waits in town when it is done. */
  home_job: '{verb} {n} {item} while stamina refills.',
  /* ...or the first time a hero is home after its first town job (lane/work-discovery): the same count, for the house */
  home_job_first: '{verb} {n} {item} to build the first house.',
  home_buy: 'Open House and buy the {deed}.',
  /* NEXT STEPS: a press the player can make now, one a line (hunt-tutorial.js nextGoal) */
  goal_armor: 'Buy gloves or a belt in the Shop to train Defense',
  goal_recruits: { one: 'Open Heroes and recruit 1 hero', other: 'Open Heroes and recruit {count} heroes' },
  goal_top_up: 'Press + beside stamina to buy {hours}h for {gold}',
  goal_step_up: 'Open Hunts and start {ground} for better equipment',
  goal_hunt: 'Open Hunts and start {ground}',
  goal_hunt_in: 'Select {ground} to start the hunt.',
  goal_harvest: 'Harvest {crops} on the Farm (J)',
  goal_tally: 'Take a task on Tamsin\'s Tally (Q)',
  goal_tally_in: 'Press Take beside a task.',
  goal_deed: 'Buy the {deed} in the House',
  goal_house: 'Buy the House (E)',
  /* the hall's next work, once the works are open and the purse covers it ({gold}: the server's hall_works quote; hunt-tutorial.js hallLine) */
  goal_work: 'Build the next hall work for {gold} (E)',
  goal_hearth: 'Light the Hearth for more Rare drops (Town menu)',
  goal_tower: 'Climb the Burning Tower (Town menu)',
  goal_plant: 'Plant a seed on the Farm (J)',
  /* THE BLOCK RULE'S ONE OFFER (src/shell/time-offer-card.js, 12-targets 9.3): the purse first holds 3 days of pay. {n} a choice the
     server offers, {hours} a hunting block, {price} the next one's price (the server's) */
  offer_title: 'Extra Hunting Time',
  offer: 'Gold can buy extra hunting time each day.',
  /* ...once the purse covers the House deed or the next hall work, the card names it first (critic 2026-12-13 C1-F26): {name} the deed, the server's */
  offer_goal: 'Enough gold for the {name}. Gold also buys extra hunting time each day.',
  offer_goal_work: 'Enough gold for the next hall upgrade. Gold also buys extra hunting time each day.',
  offer_block: 'Hunting block: +{hours} each',
  offer_block_price: 'Hunting block: +{hours} for {price}',
  /* the card opens the place the rule is set and sets none itself (2026-12-18) */
  offer_later: 'Set blocks to buy daily in Services',
  offer_open: 'Open Services',
  offer_not_now: 'Not Now',
  offer_saving: 'Saving…',
  /* THE WORKS RULE'S ONE OFFER (the same card, 12-targets 9.5): once the hall is whole and the purse holds 3 days of pay. {price} the next
     work's price (the server's hall_works quote) */
  offer_works_title: 'Hall Works',
  offer_works: 'Enough gold to build the next hall upgrade.',
  offer_works_price: 'Next work: {price}',
  offer_works_open: 'Open House',
  /* the same offers under ?ui=iron, in the words of Services and the House (town review T75: the block is Extra Hunting Time there) */
  io_time: '+{hours} for {price}',
  io_time_party: '+{hours} per Hero, {price} Total',
  io_time_each: '+{hours} per Purchase',
  io_goal: 'Gold buys extra hunting time each day. There is also enough gold for the {name} ({price}).',
  io_goal_work: 'Gold buys extra hunting time each day. There is also enough gold for the next House project ({price}).',
  io_works: 'Enough gold for the next House project.',
  io_works_price: 'Next Project: {price}',
  /* THE NEXT PRESS (the hunt summary's "Next: …", src/shell/windows/hunt-summary.js): a card whose title says what happened ("Better gear
     found", QA pass 9) names the action here, a verb first; a card whose title is already one ("Sell junk") needs none. {ground} a hunting
     ground, {label} and {count} Tamsin's task, {level} the Level that opens the Thicket (tests/tutorial-once.mjs TO-5) */
  next_tamsins_rats: 'Take Tamsin\'s Task',
  next_enter: 'Enter {ground}',
  next_enter_party: 'Enter {ground} as a Party',
  next_load_shot: 'Load Ammo',
  next_tamsin_owes: 'Collect from Tamsin',
  next_talent_point: 'Spend Talent Points',
  next_stamina_low: 'Buy Extra Hunting Time',
  next_first_eat: 'Cook More Food',
  next_first_drink: 'Brew Drinks',
  next_job_due: 'Collect Job Rewards',
  next_equip_upgrades: 'Equip Upgrades',
  next_storage: 'Deposit Stacks in Storage',
  next_no_defense: 'Buy and Equip Leather Gloves',
  next_spell_runes: 'Choose a Spell Rune',
  next_food_order: 'Set Food Priority',
  next_food_when: 'Set Food Timing',
  next_party_own: 'Hunt as a Party',
  next_juice_slot: 'Add Turnip Juice to the Action Bar',
  next_home: 'Buy a House',
  next_own_runes: 'Craft Runes',
  next_rats_count: 'Kill {count} {label}',
  next_earn_the_thicket: 'Hunt Here Until Level {level}',
  next_tamsins_task: 'Take Tamsin\'s Next Task',
  next_tamsin_pays: 'Finish Tamsin\'s Task',
  next_harvest_juice: 'Harvest Turnips',
  next_bless_paid: 'Buy a Blessing',
  /* THE FIRST SEWER HUNT (Tyler 2026-12-06: it must teach how the game works; lane/teach-first-hunt). These are lessons, so each line
     says the press AND why, in two short sentences at most. {roles} is the party's jobs, built from the sewer_role_ rows. */
  next_sewer: 'Continue Hunting',
  sewer_party_title: 'Party Roles',
  /* the card's title already says Party Roles (iron play-test P2-7: printed twice) */
  sewer_party: '{roles}',
  sewer_party_any: 'Each hero in a party has a role.',
  sewer_role_tank: 'Tank ({name})',
  sewer_role_melee_dps: 'Melee DPS ({name})',
  sewer_role_ranger: 'Ranged DPS ({name})',
  sewer_role_skirmisher: 'Off-Tank ({name})',
  sewer_role_mage: 'Magic DPS ({name})',
  sewer_role_healer: 'Healer ({name})',
  /* what a tank is for (owner 2026-12-23), then the bag's first lesson with a party: Item Details' own comparison */
  sewer_challenge_title: 'Challenge',
  sewer_challenge_any: 'Challenge forces nearby enemies to attack the tank.',
  sewer_challenge: 'Challenge forces nearby enemies to attack {tank} instead of the rest of the party. Press {tank}\'s tab to see it on the Action Bar.',
  sewer_challenge_me: 'Challenge forces nearby enemies to attack {tank} instead of the rest of the party. It is used automatically.',
  sewer_gear_title: 'Equipment',
  sewer_gear: 'Monsters drop equipment. Open Inventory and select a piece to compare it. Green stats are better.',
  sewer_gear_in: 'Select a piece to compare it. Green stats are better.',
  sewer_gear_up: 'Select a piece to compare it, or press Equip Upgrades.',
  sewer_target_title: 'Target',
  sewer_target: 'The hero hits whatever {tank} is fighting. Change it under Target.',
  sewer_target_any: 'Target sets which monster the hero hits first. Follow hits whatever the tank is fighting.',
  sewer_distance_title: 'Distance',
  sewer_distance: 'Distance sets how far a hero stands from its target. Keep ranged heroes back.',
  sewer_bar_title: 'Action Bar',
  sewer_bar: 'A hero uses the first slot whose rule is met. Press a slot to change its rule.',
  sewer_bars_title: 'One Bar per Hero',
  sewer_bars: 'Press {name}\'s tab at the top of the screen to set that hero\'s Action Bar and Distance.',
  sewer_bars_any: 'Press a hero\'s tab at the top of the screen to set that hero\'s Action Bar.',
  sewer_aggro_title: 'Monster Targeting',
  sewer_aggro: 'Kobolds shoot the farthest hero. Lower Distance or let the tank Challenge.',
  sewer_analyzer_title: 'Hunt Analyzer',
  sewer_analyzer: 'XP, gold and supplies per hour are free. Premium adds Training, Taken, Dealt and Party.',
  sewer_away_title: 'Offline Hunting',
  sewer_away: 'The party keeps hunting with the game closed, until stamina or supplies run out.',
  /* TOWN WORK, FOUND IN THE FIRST HOUR (lane/work-discovery, blind audit 2026-12-07: nobody found Work in 85 minutes). Twenty minutes into the
     first Sewer hunt one hero comes home to cook while the rest hunt on; the cooked food goes back down with it. */
  sewer_work_title: 'Town Work',
  sewer_work: 'Press Leave Hunt on one hero. The party hunts on.',
  next_sewer_work: 'Cook Food in Town',
  cook_food_title: 'Cook Food',
  cook_food: 'Open Work, go to Jobs and start Cook Shrimp. Cooked food saves gold.',
  cook_food_in: 'Press Start on Cook Shrimp.',
  back_to_party_title: 'Rejoin the Party',
  back_to_party: 'Open Hunts, pick {ground} and press Enter. The party is still hunting there.',
  back_to_party_in: 'Press Enter on {ground}.',
  what_next: 'Next Steps',
  loot_rules_iv: 'In the Inventory, press More, then Loot Rules, and set one item to Sell.',
  iron_start: 'Open Hunts, pick {ground} and press Start Hunt.',
  iron_start_in: 'Select {ground}, then Start Hunt.',
  iron_start_party: 'Open Hunts, pick {ground} and press Start Hunt. Its monsters are harder and made for a party of four.',
  iron_start_party_in: 'Press Start Hunt. The monsters here are harder and made for a party of four.',
  iron_loadout_head: 'Save a Loadout',
  iron_loadout: 'Open Loadouts (P), then press New Loadout and Save Loadout.',
  iron_loadout_in: 'Press New Loadout and enter a name, then press Save Loadout.',
});
