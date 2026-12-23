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
  got_it: 'Got it',
  /* the card's own presses, and what a screen reader hears for them (src/shell/launcher-coach.js coachHtml) */
  close: 'Close',
  close_card: 'Close {title}',
  minimize: 'Minimize',
  minimize_card: 'Minimize {title}',
  show: '{title}: show',
  show_new: '{title} (new): show',
  more: 'More',
  less: 'Less',
  no_tips: 'Don\'t show tips',
  /* Tamsin's rats, the first ten minutes (designer 2026-11-10). They name her icon and its key, the real control (QA pass 8: "Town" read as the header's Town press) */
  tamsins_rats_title: 'Tamsin\'s rats',
  tamsins_rats: 'Open Tamsin\'s tally (Q) and press Take on {label}. She pays you for the kills.',
  tamsins_rats_in: 'Press Take on {label}.',
  rats_count_title: 'Tamsin\'s count',
  rats_count: 'Tamsin pays for {count} {label} when you\'re back in town.',
  /* THE BURNING TOWER, once at its Level while the server offers it (hunt-tutorial.js burning_tower) */
  tower_title: 'The Burning Tower',
  tower: 'Open the Town menu, pick Burning Tower and press Enter.',
  /* THE GREAT HEARTH, once, with Remains in the bag and the fire out (hunt-tutorial.js great_hearth) */
  hearth_title: 'Burn Bones for better drops',
  hearth: 'Open the Town menu, pick Hearth and press Burn all. A lit fire gives more rare drops.',
  hearth_in: 'Press Burn all to raise your luck.',
  next_hearth: 'Burn your Remains at the Hearth',
  tamsin_owes_title: 'Rats done',
  tamsin_owes: 'That\'s all {count} {label}. Press Leave hunt. Tamsin pays you in town.',
  /* ...on a ground that ends by itself ({end}: its Level): stay, nothing to press (Tyler 2026-12-19, one trip) */
  tamsin_stay: 'Keep hunting. This hunt ends by itself at Level {end}, and Tamsin pays you in town.',
  /* THE MILL CELLAR'S LESSONS (Tyler 2026-12-19; hunt-tutorial.js CELLAR_LESSONS). Lessons, as the Sewer's: two short sentences at most, each
     stated from the bar the server shows. {slot} "slot 1", {item} the food or drink on it, {pct} its rule's percent, {hp} what one heals,
     {skill} a skill on the bar and {mana} what one use spends, {end} the Level the Cellar ends at. */
  lesson_next: 'Next',
  lesson_back: 'Back',
  lesson_place: '{n} of {of}',
  cellar_hp_title: 'Food heals you',
  cellar_hp: 'Your hero eats {item} from {slot} when HP drops under {pct}%. Food is how a hero heals in a hunt.',
  cellar_hp_any: 'Food on the action bar heals your hero during a hunt.',
  cellar_mana_title: 'Mana and drinks',
  cellar_mana_skill: '{skill} spends {mana} mana each use.',
  cellar_mana_skills: 'Skills spend mana.',
  cellar_mana_drink: 'Your hero drinks {item} from {slot} when mana drops under {pct}%.',
  cellar_mana_none: 'A drink on the action bar gives mana back.',
  cellar_mana_any: 'Skills spend mana. A drink on the action bar gives it back.',
  cellar_bar_title: 'Left to right',
  cellar_bar: 'Your hero reads the action bar left to right, again and again. It uses the first slot whose rule is met.',
  cellar_rule_title: 'Every slot has a rule',
  cellar_rule: 'Press {slot} to see its rule. Right now it eats when HP is under {pct}%.',
  cellar_rule_any: 'Press a slot to see its rule and change it.',
  cellar_rule_in: 'The rule here is HP under {pct}%. Change the number with − and +, then press Save.',
  cellar_rule_in_any: 'This is the slot\'s rule. Change when it fires, then press Save.',
  cellar_waits_title: 'Why a slot waits',
  cellar_waits: 'A slot waits while it cools down, mana is short, or its rule isn\'t met. Press a slot to read why.',
  cellar_loot_title: 'Loot',
  cellar_loot: 'Loot goes into your bag. Open Inventory to look.',
  cellar_loot_in: 'Everything your hero carries is here. Sell or wear it in town.',
  cellar_end_title: 'When this hunt ends',
  cellar_end: 'It ends by itself at Level {end}. Then gear up in town and recruit your party.',
  /* HOME FROM THE CELLAR (hunt-tutorial.js add_skill, recruit_town, go_below) */
  add_skill_title: 'Add to your bar',
  add_skill_any: 'Press an empty slot and pick a skill for it.',
  add_skill: 'Press {slot}, an empty one, and add {skill}. It costs mana and helps your hero survive.',
  add_skill_in: 'Pick {skill}. Its rule is HP under {pct}%, and you can add more conditions. Then press Save.',
  recruit_town_title: 'Recruit your party',
  recruit_town: { one: 'Open Heroes and recruit 1 hero. It joins at your Level.', other: 'Open Heroes and recruit {count} heroes. One holds the monsters, one heals, the rest deal damage.' },
  recruit_town_in: 'One hero holds the monsters, one heals, the rest deal damage. Pick a weapon for each one, then recruit them. Later, any hero can stay in town to gather and craft.',
  next_recruit_town: 'Get your recruits',
  go_below: 'Open Hunts, pick The Sewer and press Enter with party. Its monsters are harder and made for a party of four.',
  go_below_in: 'Press Enter with party. The monsters here are harder and made for a party of four.',
  /* a finished trade job holds its hero until it is collected: the server refuses a hunt while the job is unsettled (trade_job_open), and its own
     sweep collects a finished job within about a minute (1073-k1-job-slice.sql section 5), so the line never says "until you do" */
  job_due_title: 'Job done',
  job_due: 'Open Work and press Collect. Your hero can hunt again once the job is collected.',
  job_due_in: 'Press Collect.',
  /* THE FARM, from town (audit 2026-11-18 A4): the way there first, since the Farm lives in the Town menu */
  plant_land: 'Open the Town menu, pick Farm (J) and plant your Turnip Seeds.',
  plant_land_in: 'Press Plant on each empty plot.',
  back_down_title: 'Back for Level {level}',
  back_down: 'Open Hunts, pick the {ground} and press Enter.',
  back_down_in: 'Press the {ground}, then Enter.',
  /* THE FIRST DANGEROUS RUN (board 2026-11-15 F5: Normal costs no food to Level 15, Dangerous does and gives more XP); {ground} a ground in the
     hero's range with a Dangerous tier */
  /* the second trip down (hunt-tutorial.js ENDS): {end} the Cellar's own end, the Level its hunt stops at (audit 2026-11-29 R-01) */
  keep_hunting: 'This hunt ends by itself at Level {end}. Then you\'re ready for {next}.',
  brook: 'This hunt ends by itself at Level {level}. Then recruit your party, or go on alone.',
  /* Tamsin's wolves */
  tamsins_task: 'Open Tamsin\'s tally (Q) and press Take on {count} {label}.',
  /* a hero in a party: the party's task on the party's ground (tally-tasks.js sewer_rat_king), never the lone wolves */
  tamsins_task_party: 'Open Tamsin\'s tally (Q) and press the Take button beside {label}.',
  tamsins_task_party_in: 'Press the Take button beside {label}.',
  tamsins_task_in: 'Pick {weight} armor, then press Take on {label}.',
  tamsins_task_in_any: 'Pick an armor weight, then press Take on {label}.',
  tamsin_pays: 'Kill {count} {label}, then collect {gold} gp from Tamsin.',
  /* her task's count is done, the server's row says so (audit 2026-11-15 F3): while hunting, then back in town */
  count_done: 'Leave the hunt and collect {gold} gp from Tamsin.',
  count_done_town: 'Open Tamsin\'s tally (Q) and collect your {gold} gp.',
  /* THE REDESIGN'S FIRST HOUR (lane/first-hour-rewrite, 2026-11-23; docs/design/redesign/20-v030-the-roads.md section 3). Each card reads
     the server's own section and is passed by while it sends none, so the chain reads right with the Roads switch on or off, and before
     or after a ground joins the Danger scale. */
  /* a Talent point to spend (the `talents` section, 1064-roads-sample.sql): the Character window's Talents tab, then its two ways */
  talent_point_title: 'Talent point',
  talent_point: 'Open Character, go to Talents and choose how your points are spent.',
  talent_point_in: 'Press Talents, then choose how your points are spent.',
  /* hunting a ground on the Danger scale (the `danger` section): the depth the party holds, said as the HUD says it */
  depth_title: 'Depth {depth} of {of}',
  depth: 'Your hero goes deeper as they hunt. Deeper monsters are tougher and give more XP and loot.',
  /* the newest hunt's report holds a fall back (1057-danger-falls.sql falls, a hero left standing) */
  fell_back_title: 'Fell back',
  fell_back: 'Your party backed off one Depth to stay alive. Your Risk decides when it does that.',
  /* the Risk pick, met at the first party ground on the scale ({ground}): Steady is the default, Bold the only stance that can die */
  risk_pick_title: 'Pick a Risk',
  risk_pick: 'Open Hunts, pick {ground} and choose a Risk.',
  risk_pick_in: 'You\'re on Steady, where your heroes can\'t die. On Bold, Rares are 25% more likely, but monsters hit 15% harder and heroes can die.',
  /* a Blessing matters only where a hero can die: Bold, or after a death */
  bless_title: 'Bless before Bold',
  /* stamina low: the redesign's top-up is a hunting block (src/data/time-blocks.js) */
  stamina_low: 'Press + beside stamina to buy more hunting time.',
  /* the cards a builder states from the facts (hunt-tutorial.js SAY) */
  styles: 'Equip another weapon in town to switch style.',
  styles_in: 'Press a weapon, then Equip.',
  load_shot: 'Open Inventory, press {shot}, then Put on the bar.',
  load_shot_in: 'Press {shot}, then Put on the bar.',
  bar_intro: 'Press a slot to change what it does.',
  why_waits: 'Press {slot} to change when it fires.',
  spell_runes: 'Press {slot}, pick {rune}, then Save.',
  food_when: 'Press {slot} and use − or + to set how low your HP gets before your hero eats.',
  food_when_to: 'Press {slot} and set it to {pct}% HP.',
  food_when_both: 'Press {slot} and {other}, and set both to {pct}% HP.',
  food_order_lower: 'Press {slot} and lower it to {pct}% HP.',
  food_order_later: 'Press {slot}, then Later until it\'s after {own}.',
  food_order_both: 'Press {slot}, lower it to {pct}%, then press Later.',
  first_spell: 'Press {slot}, open {tab}, then pick {spell} and {rune}.',
  leave_cellar: 'Press Leave hunt to go back to town. Sell your loot, collect any pay and gear up.',
  more_heroes: { one: 'Open Heroes and recruit 1 hero for your party.', other: 'Open Heroes and recruit {count} heroes for your party.' },
  leave_party: 'Tell your party, then leave the hunt.',
  bless: 'Open the Shop, go to Services and press Bless. A Blessing cuts the XP you lose when you die.',
  first_eat: 'Make more {item} in town. Open Work and go to Jobs.',
  first_drink_store: 'Plant turnips for juice.',
  first_drink_own: 'Brew more {item} before it runs out.',
  /* a line's mouse press, and what it is on a touch screen (src/shell/key-words.js) */
  press_mouse: 'Right-click',
  press_touch: 'Hold',
  /* Hunt together (hunt-tutorial.js party_own): the ground page's one press. {bring} is "Bring all" or "Bring {name}" */
  party_own: 'Open Hunts and press {bring}.',
  party_own_at: 'Open Hunts, pick {ground} and press {bring}.',
  harvest_ready: 'Harvest your turnips on the Farm, then press them into juice in Work.',
  harvest_cook: 'Open Work, go to Jobs and start {recipe}.',
  juice_slot: 'Put {item} in an empty slot.',
  juice_slot_before: 'Put {item} in a slot before {slot}.',
  home_gather: 'Gather {item}: {have} of {qty}',
  /* ...once stamina has run out (plan L08): the job is set for the count still short, and the hero waits in town when it is done. */
  home_job: '{verb} {n} {item} while stamina refills.',
  /* ...or the first time a hero is home after its first town job (lane/work-discovery): the same count, for the house */
  home_job_first: '{verb} {n} {item} for your first house.',
  home_buy: 'Open House and buy the {deed}.',
  purse_goal: 'Buy a House deed.',
  /* WHAT NEXT: one goal a line (hunt-tutorial.js nextGoal) */
  goal_armor: 'Buy gloves or a belt in the Shop to train Defense',
  goal_recruits: { one: 'Open Heroes and recruit 1 hero', other: 'Open Heroes and recruit {count} heroes' },
  goal_slot: 'Buy a {nth} hero slot for {gold}',
  goal_top_up: 'Press + beside stamina to buy {hours} h for {gold}',
  goal_step_up: 'Better gear: {ground}, Level {level}',
  goal_harvest: 'Harvest {crops} on the Farm (J)',
  goal_tally: 'Take a task on Tamsin\'s tally (Q)',
  goal_deed: 'Buy the {deed} in the House',
  goal_house: 'Buy the House (E)',
  /* the hall's next work, once the works are open and the purse covers it ({gold}: the server's hall_works quote; hunt-tutorial.js hallLine) */
  goal_work: 'Build the next hall work for {gold} (E)',
  goal_hearth: 'Light the Hearth for more rare drops (Town menu)',
  goal_tower: 'Climb the Burning Tower (Town menu)',
  goal_saving: 'Next goal: a {nth} hero slot, {gold}',
  goal_party: 'Find a party for {ground}',
  goal_gear: 'Next gear at Level {level}: {gear}',
  goal_gear_at: 'Next gear at Level {level}: {gear} ({ground})',
  goal_ground: 'Next ground: {ground}, Level {level}+',
  goal_plant: 'Plant a seed on the Farm (J)',
  goal_skill: 'Next at {skill} {level}: {unlock}',
  /* THE BLOCK RULE'S ONE OFFER (src/shell/time-offer-card.js, 12-targets 9.3): the purse first holds 3 days of pay. {n} a choice the
     server offers, {hours} a hunting block, {price} the next one's price (the server's) */
  offer_title: 'Extra hunting time',
  offer: 'Your purse is filling up. Gold can buy extra hunting time every day.',
  /* ...once the purse covers the House deed or the next hall work, the card names it first (critic 2026-12-13 C1-F26): {name} the deed, the server's */
  offer_goal: 'Your purse covers the {name}. Gold can also buy extra hunting time every day.',
  offer_goal_work: 'Your purse covers the next hall work. Gold can also buy extra hunting time every day.',
  offer_block: 'Hunting block: +{hours} each',
  offer_block_price: 'Hunting block: +{hours} for {price}',
  /* the card opens the place the rule is set and sets none itself (2026-12-18) */
  offer_later: 'Set blocks to buy daily in Services',
  offer_open: 'Open Services',
  offer_not_now: 'Not now',
  offer_saving: 'Saving…',
  /* THE WORKS RULE'S ONE OFFER (the same card, 12-targets 9.5): once the hall is whole and the purse holds 3 days of pay. {price} the next
     work's price (the server's hall_works quote) */
  offer_works_title: 'Hall works',
  offer_works: 'Your purse is filling up. Gold can build the next work on your hall.',
  offer_works_price: 'Next work: {price}',
  offer_works_open: 'Open House',
  /* THE NEXT PRESS (the hunt summary's "Next: …", src/shell/windows/hunt-summary.js): a card whose title says what happened ("Better gear
     found", QA pass 9) names the action here, a verb first; a card whose title is already one ("Sell junk") needs none. {ground} a hunting
     ground, {label} and {count} Tamsin's task, {level} the Level that opens the Thicket (tests/tutorial-once.mjs TO-5) */
  next_tamsins_rats: 'Take Tamsin\'s task',
  next_enter: 'Enter {ground}',
  next_enter_party: 'Enter {ground} with your party',
  next_load_shot: 'Load arrows on your bar',
  next_tamsin_owes: 'Collect from Tamsin',
  next_talent_point: 'Spend your talent points',
  next_stamina_low: 'Buy a hunting block',
  next_first_eat: 'Cook more food',
  next_first_drink: 'Brew your own drinks',
  next_job_due: 'Collect your job',
  next_equip_upgrades: 'Equip upgrades',
  next_storage: 'Deposit stacks in Storage',
  next_no_defense: 'Buy and wear Leather Gloves',
  next_spell_runes: 'Pick a rune for your spell',
  next_food_order: 'Move your own food first',
  next_rats_count: 'Kill {count} {label}',
  next_earn_the_thicket: 'Hunt here to Level {level}',
  next_tamsins_task: 'Take Tamsin\'s next task',
  next_tamsin_pays: 'Finish Tamsin\'s task',
  next_harvest_juice: 'Harvest your turnips',
  next_bless_paid: 'Buy a Blessing',
  /* THE FIRST SEWER HUNT (Tyler 2026-12-06: it must teach how the game works; lane/teach-first-hunt). These are lessons, so each line
     says the press AND why, in two short sentences at most. {roles} is the party's jobs, built from the sewer_you_ and sewer_role_ rows. */
  next_sewer: 'Hunt on with your party',
  sewer_party_title: 'Your party',
  sewer_party: '{roles}.',
  sewer_party_any: 'Each hero in a party has a job.',
  sewer_you_tank: 'You hold the monsters',
  sewer_you_melee_dps: 'You hit up close',
  sewer_you_ranger: 'You shoot from the back',
  sewer_you_mage: 'You cast from the back',
  sewer_you_healer: 'You heal',
  sewer_role_tank: '{name} holds the monsters',
  sewer_role_melee_dps: '{name} hits up close',
  sewer_role_ranger: '{name} shoots from the back',
  sewer_role_mage: '{name} casts from the back',
  sewer_role_healer: '{name} heals',
  sewer_target_title: 'Target',
  sewer_target: 'Your hero hits whatever {tank} is fighting. Change it under Target.',
  sewer_target_any: 'Target sets which monster your hero hits first. Pick Follow to hit whatever the tank is fighting.',
  sewer_distance_title: 'Distance',
  sewer_distance: 'Distance sets how far a hero stands from its target. Keep ranged heroes back.',
  sewer_bar_title: 'Your action bar',
  sewer_bar: 'Your hero uses the first slot whose rule is met. Press a slot to change its rule.',
  sewer_bars_title: 'Every hero has a bar',
  sewer_bars: 'Press {name}\'s tab up top to set that hero\'s bar and Distance.',
  sewer_bars_any: 'Press a hero\'s tab up top to set that hero\'s bar.',
  sewer_aggro_title: 'Who gets hit',
  sewer_aggro: 'Kobolds shoot the farthest hero. Lower Distance or let the tank Challenge.',
  sewer_analyzer_title: 'Hunt analyzer',
  sewer_analyzer: 'It shows XP, gold and supplies per hour for free. Premium adds Training, Taken, Dealt and Party.',
  sewer_away_title: 'It hunts without you',
  sewer_away: 'Your party hunts on with the game closed until stamina or supplies run out.',
  /* TOWN WORK, FOUND IN THE FIRST HOUR (lane/work-discovery, blind audit 2026-12-07: nobody found Work in 85 minutes). Twenty minutes into the
     first Sewer hunt one hero comes home to cook while the rest hunt on; the cooked food goes back down with it. */
  sewer_work_title: 'Send one to cook',
  sewer_work: 'Press Leave hunt on one hero. The rest hunt on.',
  next_sewer_work: 'Cook food in town',
  cook_food_title: 'Cook food',
  cook_food: 'Open Work, go to Jobs and start Cook Shrimp. Your own food saves you gold.',
  cook_food_in: 'Press Start on Cook Shrimp.',
  back_to_party_title: 'Back to your party',
  back_to_party: 'Open Hunts, pick {ground} and press Enter. Your party is still hunting there.',
  back_to_party_in: 'Press Enter on {ground}.',
  what_next: 'What next',
});
