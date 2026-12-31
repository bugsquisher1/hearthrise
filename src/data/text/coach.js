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
  /* THE BURNING TOWER, once at its Level while the server offers it (hunt-tutorial.js burning_tower) */
  tower_title: 'The Burning Tower',
  tower: 'A timed climb where no XP is lost. Open the Places menu and pick Burning Tower.',
  /* A CARD THAT IS READ (Next), and Replay Tutorial (src/shell/replay-cards.js) */
  start_cellar_title: 'The First Hunt',
  start_cellar: 'Rats have overrun Tamsin\'s mill. Send your party in to clear them out. Your heroes fight on their own.',
  start_sewer_go: 'Start Hunt',
  next_page: 'Next',
  press_open_bar: 'Press {name} to open the Action Bar.',
  press_add_supply: 'Everything the hero eats and drinks is listed here. Press Add Supply.',
  press_pick_food: 'The hero already carries some food. Press {press}.',
  press_save_food: 'A higher % is safer, and a lower % uses less food. Set it, then press Save.',
  replay_end: 'End Tutorial',
  replay_interrupt_t: 'Interrupts',
  replay_interrupt: 'Some abilities stop an attack before it lands. Save one for a boss\'s heavy attack.',
  recruit_pick_t: 'Choose Weapons',
  recruit_pick: 'Keep these three heroes or change their weapons, now or later in town. Press **Recruit 3 Heroes**.',
  first_gear_t: 'New Gear',
  first_gear_give: 'Your party found new equipment. Select a piece to see who it helps and by how much.',
  first_gear_wear: 'Green numbers show what your hero gains. Press **{press}**.',
  first_gear_all: 'The other pieces suit the rest of your party. Press **Equip All**.',
  recruit_report: 'Three recruits are ready to join. Press Recruit Heroes.',
  recruit_summary: 'Three recruits are ready to join. Press Recruit Party.',
  work_time: 'Work Time',
  talents_title: 'Talents',
  talents_auto: 'Under Auto-Allocate Points, pick a Talent Tree and press Follow Talent Tree. New points are then spent automatically.',
  cellar_press: 'Press {press}.',
  cook_first_title: 'Cook a Meal',
  cook_first: 'Cook the rat meat for the next hunt. Press Work.',
  cook_first_in: 'Press Start Cooking.',
  cook_first_phone: 'Pick Cook Rat Meat, then press Start.',
  stamina_out_title: 'Out of Stamina',
  stamina_low_title: 'Low Stamina',
  open_work: 'Open Work',
  stamina_out: 'Stamina refills in town, one hour for every hour of rest. Town jobs use Work Time instead.',
  next_stamina_out: 'Start a Town Job',
  bag_nearly_full: 'Once your bag is full, new finds go to Storage. **Sell All Junk** in the Shop makes room.',
  first_eat_none: '{item} runs out within the hour. In town, cook more in **Work** and withdraw it from Storage.',
  /* HOME FROM THE CELLAR (hunt-tutorial.js add_skill, recruit_town, go_below) */
  recruit_town_title: 'Recruit a Party',
  recruit_town: { one: 'Open Heroes and recruit 1 hero. Recruits join at this hero\'s Level.', other: 'Open Heroes and recruit {count} heroes.' },
  /* inside Heroes the card says the roles once (iron play-test: the town line and this one both printed them, with a standing instruction) */
  recruit_town_in: 'Party Roles: one Tank, one Healer, the rest DPS.',
  next_recruit_town: 'Recruit Heroes',
  go_below: 'Later hunts start from the Hunts window.',
  go_below_in: 'Press Start Hunt.',
  /* THE FARM, from town (audit 2026-11-18 A4): the way there first, since the Farm lives in the Places menu */
  plant_land: 'Open the Places menu, select Farm (J) and plant Turnip Seeds.',
  plant_land_in: 'Press Plant on each empty plot.',
  back_down_title: 'Mill Cellar',
  back_down: 'The tutorial hunt isn\'t finished. Go back to the Mill Cellar and carry on.',
  /* a hero in a party: the party's task on the party's ground (tally-tasks.js sewer_rat_king), never the lone wolves */
  tamsins_task_party: 'Open Tamsin\'s Tally (Q) and press Take beside {label}.',
  tamsins_task_party_in: 'Press Take. The whole party takes it.',
  /* a Talent point to spend (the `talents` section, 1064-roads-sample.sql): the Character window's Talents tab, then its two ways */
  talent_point_title: 'Talent Point',
  talent_point: 'Open Character, go to Talents and spend Talent Points.',
  talent_point_in: 'Open the Talents tab and spend Talent Points.',
  iron_talents: 'View Talents and spend Talent Points.',
  /* a Blessing matters only where a hero can die: Bold, or after a death */
  bless_title: 'Bless Before Going Deeper',
  /* stamina low: the redesign's top-up is a hunting block (src/data/time-blocks.js) */
  stamina_low: 'Your party is almost out of stamina. The hunt ends when it runs out, and stamina refills while your heroes rest in town.',
  /* the cards a builder states from the facts (hunt-tutorial.js SAY) */
  load_shot: 'Open Inventory, press {shot}, then Add to Action Bar.',
  load_shot_in: 'Press {shot}, then Add to Action Bar.',
  bless: 'Open the Shop, go to Services and press Bless. A Blessing reduces the XP lost on death.',
  first_eat: '{item} runs out within the hour. After that, your heroes buy Shop food with your gold. Cooking your own saves it.',
  /* a line's mouse press, and what it is on a touch screen (src/shell/key-words.js) */
  press_mouse: 'Right-click',
  press_touch: 'Hold',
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
  goal_house: 'Buy the House for 2 more farm plots and a Training Dummy (E)',
  /* the hall's next work, once the works are open and the purse covers it ({gold}: the server's hall_works quote; hunt-tutorial.js hallLine) */
  goal_work: 'Add a decoration to the House for {gold} (E)',
  goal_outfit: { one: 'Buy 1 better piece for the party in the Shop: {gold} (V)', other: 'Buy {count} better pieces for the party in the Shop: {gold} (V)' },
  goal_material: 'Collect {n} {item} in Work to upgrade to the {deed} (G)',
  goal_hearth: 'Light the Hearth for more Rare drops (Places menu)',
  goal_tower: 'Climb the Burning Tower for chest keys (Places menu)',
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
  next_enter: 'Enter {ground}',
  next_enter_party: 'Enter {ground} as a Party',
  next_load_shot: 'Load Ammo',
  next_talent_point: 'Spend Talent Points',
  next_first_eat: 'Cook More Food',
  next_storage: 'Deposit Stacks in Storage',
  next_tamsins_task: 'Take Tamsin\'s Next Task',
  /* what a tank is for (owner 2026-12-23), then the bag's first lesson with a party: Item Details' own comparison */
  sewer_away_title: 'Offline Hunting',
  sewer_away: 'The party keeps hunting with the game closed, until stamina or supplies run out.',
  /* TOWN WORK, FOUND IN THE FIRST HOUR (lane/work-discovery, blind audit 2026-12-07: nobody found Work in 85 minutes). Twenty minutes into the
     first Sewer hunt one hero comes home to cook while the rest hunt on; the cooked food goes back down with it. */
  what_next: 'Next Steps',
  iron_start: 'Open Hunts, pick {ground} and press Start Hunt.',
  iron_start_in: 'Select {ground}, then Start Hunt.',
  iron_start_party_in: 'Press Start Hunt.',
});
