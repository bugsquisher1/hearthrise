// ════════════════════════════════════════════════════════════════════════
// src/data/text/away.js — WHAT A HERO DID AFTER ITS HUNT ENDED, AND WHAT WOULD HAVE FILLED THE TIME
// (src/shell/after-hunt.js: the away card and the hunt summary's reason line).
//
// One row per sentence, read by t('away.<key>'). Every fact behind a row is the server's: the hunt's end
// reason and time, and the hero's activity pointer (player_state.active_kind / active_id / active_since).
// ════════════════════════════════════════════════════════════════════════

export const AWAY_TEXT = Object.freeze({
  /* {name} when the server has not sent the hero's name yet. */
  your_hero: 'Hero',
  /* Out of stamina (after-hunt.js NEXT.stamina): what uses none while it comes back. {loops} the free_* words this hero has open
     (after-hunt.js staminaFreeOf: "train at the yard, work a job or farm"). */
  next_stamina: 'While your stamina refills, you can {loops}.',
  free_yard: 'train at the yard',
  free_work: 'work a job',
  free_farm: 'farm',
  /* THE RETURN WITH STAMINA SHORT (audit 2026-11-19 L4: 1 h 9 min of 12 h and one press, Hunt again): the away card's line and its presses,
     each opening that loop's window. Said as the refill's own words (QA pass 16 A: "No stamina needed" stood beside "Stamina 2 h 44 min"). */
  rest_head: 'While stamina refills',
  /* THE HALL'S WORKS (12-targets 9.5): the work the plan built while the player was away, {work} its name (src/data/hall-works.js) */
  built_work: 'Built the {work}',
  free_go_yard: 'Training Yard',
  free_go_work: 'Jobs',
  free_go_farm: 'Farm',
  /* A training session that reached its longest run (after-hunt.js TRAIN_NEXT). */
  next_train_again: 'You can start training again.',
  /* A span over two days (after-hunt.js spanWords): whole days, rounded down. */
  span_days: { one: '{count} day', other: '{count} days' },
  /* A span under a minute (after-hunt.js spanWords): whole seconds, never "0 min". */
  span_seconds: '{count}s',
  /* THE AWAY CARD (away-recap.js, away-work.js), one sentence a fact (QA audit 2026-11-18 N6: "Away 176 h 2 min: Wren hunted ...: Level 5 to 10"
     ran three clauses together on colons). {time} "2 h 5 min" or "7 days"; {who} what the hero did ("Wren hunted Mill Cellar"). */
  card_head: 'Away {time} · {who}',
  card_hunted: '{name} hunted {ground}',
  /* ...when the yard took over from a hunt whose ground neither the stamp nor a death row names (a stamp from an older build) */
  card_hunted_off: '{name} went hunting',
  /* THE NIGHT AFTER A HUNT THAT ENDED ITSELF (src/shell/away-recap.js idle line, audit 2026-11-29 R-01): the hero, and the card's place for it */
  card_idle: '{name} waited in town',
  card_in_town: 'In town',
  /* how long ago the hunt ended ({time}), or that it has with no time said */
  card_ended_ago: 'Hunt Ended {time} ago',
  card_ended: 'Hunt Ended',
  /* A run of fuel still burning says how it ends (retention dive 2026-11-20); its press opens the Work window. */
  work_change: 'Change or Stop Job',
  /* THE WHILE YOU WERE AWAY CARD (src/shell/windows/away.js, UI audit 2026-11-18 #2): its head, each hero's labels and the line under the figures. */
  card_gone: 'Away {time}',
  /* THE RESULTS SCREEN (src/shell/away-party.js; Tyler 2026-12-07). WHAT ENDED, said once under the card's head (card_gone, the whole party's):
     one hero by {name}, two or more as the party, by the reason their hunts share (the server's end reason); hunts that ended for different
     reasons say nothing here, each hero's row says its own. */
  lead_hunting_one: '{name} is still hunting.',
  lead_hunting_party: 'Your party is still hunting.',
  lead_stamina_one: '{name} ran out of stamina.',
  lead_stamina_party: 'Your party ran out of stamina.',
  lead_hours_one: '{name} hunted the full time.',
  lead_hours_party: 'Your party hunted the full time.',
  lead_died_one: '{name} died.',
  lead_died_party: 'Your heroes died.',
  lead_died_rest: '{name} died. The party continues hunting.',
  lead_died_times: '{name} died {n} times.',
  lead_party_on: 'The party continues hunting.',
  lead_heals_out_one: '{name} ran out of food and returned to town.',
  lead_heals_out_party: 'Your party ran out of food and returned to town.',
  lead_ammo_out_one: '{name} ran out of ammo and returned to town.',
  lead_ammo_out_party: 'Your party ran out of ammo and returned to town.',
  lead_runes_out_one: '{name} ran out of runes and returned to town.',
  lead_runes_out_party: 'Your party ran out of runes and returned to town.',
  lead_gold_out_one: '{name} stopped hunting. There wasn\'t enough gold for more supplies.',
  lead_gold_out_party: 'Your party stopped hunting. There wasn\'t enough gold for more supplies.',
  lead_bag_full_one: '{name} returned to town. Bag and Storage full.',
  lead_bag_full_party: 'Your party returned to town. Bags and Storage full.',
  lead_outgrown_one: '{name} outgrew the hunting ground.',
  lead_outgrown_party: 'Your party outgrew the hunting ground.',
  lead_town_one: '{name} stayed in town. Hunts continue with the game closed.',
  lead_town_party: 'Your party stayed in town. Hunts continue with the game closed.',
  lead_event_over_one: 'The event ended.',
  lead_event_over_party: 'The event ended.',
  boss_points: 'Event Points: {n}.',
  boss_ready: 'Event Points: {n}. Claim rewards in Hunts.',
  lead_ended_one: '{name}\'s hunt ended.',
  lead_ended_party: 'Your party\'s hunts ended.',
  /* THE CARD IN SENTENCES (Tyler 2026-12-20, "this is confusing"; src/shell/away-party.js). now_* what a hero is doing now, beside its name ({job} "Mine
     Copper Ore"); lead_yard_* a training session's end, which is no hunt; next_* what the player can do, over the one press; go_* that press */
  lead_gold_kept_one: '{name} stopped hunting. Gold Reserve of {gold} reached.',
  lead_gold_kept_party: 'Your party stopped hunting. Gold Reserve reached.',
  lead_yard_hunting_one: '{name} is still training.',
  lead_yard_hunting_party: 'Your heroes are still training.',
  lead_yard_hours_one: '{name} trained the full time.',
  lead_yard_hours_party: 'Your heroes trained the full time.',
  lead_yard_gold_out_one: '{name} stopped training. There wasn\'t enough gold for the next hour at the yard.',
  lead_yard_gold_out_party: 'Your heroes stopped training. There wasn\'t enough gold for the next hour at the yard.',
  lead_yard_target_level_one: '{name} reached the Target Level and stopped training.',
  lead_yard_target_level_party: 'Your heroes reached their Target Levels and stopped training.',
  lead_yard_gold_reserve_one: '{name} stopped training. The next hour would cut into the Gold Reserve.',
  lead_yard_gold_reserve_party: 'Your heroes stopped training. The next hour would cut into the Gold Reserve.',
  lead_yard_ended_one: '{name}\'s training ended.',
  lead_yard_ended_party: 'Your heroes\' training ended.',
  now_job: '{job}. Time Remaining: {time}',
  now_job_part: '{made} of {amount}',
  now_job_made: '{job}. Finished with {made} {item} and {xp} {trade} XP.',
  now_job_done: '{job}. Finished.',
  now_job_ordered: '{job}. Finished. Ordered: {goods}.',
  job_trade_level: '{trade} reached Level {level}.',
  now_hunting: 'Still hunting {ground}.',
  now_training: '{doing}.',
  now_town: 'In town.',
  now_idle: 'Idle in Town',
  got_level_gold: 'Reached Level {level} and earned {gold}.',
  got_level: 'Reached Level {level}.',
  got_level_lost: 'Dropped to Level {level}.',
  got_gold: 'Earned {gold}.',
  got_gold_lost: 'Supplies cost {gold} more than the loot paid.',
  /* a hunt, then the yard that took over: the yard's fee, said apart from what the hunt's supplies and loot came to */
  got_gold_yard: 'Training cost {fee}.',
  /* a Burning Tower climb of the absence, in the Tower's own words (away-party.js climbOf) */
  got_climb: 'Floors cleared: {from} to {to}.',
  got_climb_gold: 'First-clear reward: {gold}.',
  got_climb_keys: 'Keys earned: {keys}.',
  got_skill: 'Reached {skill} {level}.',
  got_skill_xp: 'Earned {xp} {skill} XP.',
  total_gold: 'All heroes together: {gold}',
  next_head: 'Next Step',
  next_ready_one: '{name} has stamina to hunt for {time}.',
  next_busy: 'All heroes are busy.',
  next_tally: 'Tamsin\'s task is complete. The reward is paid in town.',
  next_job: '{name} is free for a new job.',
  next_earn: 'The next hour of training costs {fee} and you have {gold}. A hunt earns the rest.',
  next_sell: 'Sell some loot first, so there\'s gold to spend.',
  go_hunt: 'Pick a hunt',
  go_sell: 'Open Inventory',
  work_next: 'Choose New Job',
  next_tower: 'The Burning Tower is unlocked. A defeat there costs you no XP.',
  tower_next: 'See the Tower',
  cook_why: '{name} has no cooked food, so hunts buy {item}.',
  needs_change_reserve: 'Change Gold Reserve',
  /* CAN THEY HUNT NOW, AND FOR HOW LONG ({time} the server's stamina): still hunting, all out and resting, all able, some of each ({n} of {count}) */
  next_hunting: 'Stamina Remaining: {time}',
  /* ...said after the first thing that does need the player (a row of Needs You, in its own words) */
  next_more: 'There\'s stamina for another {time} of hunting.',
  next_rest: 'Out of stamina. Full again in {time}.',
  /* ...and what an idle hero can do meanwhile, said after either (the press is Pick a new job) */
  next_rest_work: 'Jobs use no stamina.',
  next_rest_now: 'Out of stamina. Full again soon.',
  next_ready: 'Stamina Remaining: {time}',
  next_some: 'Heroes with Stamina: {n}/{count}',
  /* Tamsin's pay while away, once for the party: {tasks} the tasks she paid, {gold} the sum */
  card_tally: 'Tasks Completed: {tasks} ({gold})',
  /* the one press while every hero is out of stamina: the card read, the heroes rest in town */
  lead_rest: 'Rest',
  /* THE PARTY'S LINES UNDER THE TOTALS (src/shell/away-party.js, lane/ux-first-screen-2, 8b.4). The store bill: {gold} what the store took for
     supplies while the player was away, then the hero whose bill is a real share of its coins ({name}, {gold}), said as part of the first
     figure (qa-mid-1211: "· Mirela 32,541 gp" read as a second bill) */
  card_bill: 'Supplies bought: {gold}',
  card_bill_share: '{name}\'s Share: {gold}',
  /* ONE Talent line for the party ({what}: the parts below, joined by a middle dot) and its press */
  card_talent: 'Talents: {what}',
  card_talent_auto: { one: 'spent for {count} hero', other: 'spent for {count} heroes' },
  card_talent_auto_one: 'spent for {name}',
  card_talent_left: { one: '{n} point to spend', other: '{n} points to spend' },
  card_talent_open: 'View Talents',
  /* the fold the heroes' own blocks stand in once the card has a totals line */
  card_details: 'Details',
  card_best: 'Best find',
  card_still: 'Still hunting',
  card_still_stamina: 'Still hunting, {time} of stamina left',
  card_ended_when: 'It ended {time} ago.',
  /* the stamina the hero has now ({time}), the server's: "now", since it sits beside an end that ran it out */
  card_stamina: 'Stamina Remaining: {time}',
  card_summary: 'Hunt Summary',
  card_ok: 'OK',
  /* THE INNER FLAME ON THE RETURN (21 section 1.5, lane/f1-inner-flame): {n} the Remains the hunt burned on the company's fire, {pct} the
     Rare chance it rolled at, the server's own (flame-sections.js flameHuntOf). One of the three, by what the server says happened. */
  card_flame: 'The Great Hearth burned {n} Remains for +{pct}% Luck.',
  card_flame_burned: 'The Great Hearth burned {n} Remains.',
  card_flame_luck: 'The Great Hearth gave +{pct}% Luck.',
  card_flame_sold: 'The rest sold for {gold} gp.',
  card_flame_sold_only: 'The Great Hearth sold the rest for {gold} gp.',
  /* Under the Gold figure, which is what the purse kept (QA audit 2026-11-18 A6): {looted} the coins, {paid} the store's supplies. */
  card_gold_both: 'Gold Collected: {looted}, Supply Cost: {paid}',
  card_gold_looted: 'Gold Collected: {looted}',
  /* ...and when the yard took over from the hunt (post-140 audit C3: the card said +29,219 while the purse moved +25,925), {yard} what the yard billed. */
  card_gold_yard_both: 'Gold Collected: {looted}, Supply Cost: {paid}, Training Cost: {yard}',
  card_gold_yard: 'Gold Collected: {looted}, Training Cost: {yard}',
  /* A hero still training: its door is the Training window (a training session is no hunt, Tyler 2026-11-16). */
  /* {doing} is the server's job in words ("mining the Copper Rock", party-sections.js townActivityWords). */
  /* {time} is "5 h 45 min", from the hunt's end (plus the walk home) to the server's now. */
  after_waited: 'Waited in town for {time}.',
  /* The one next thing that would have filled the time, by what ended the hunt (after-hunt.js NEXT). */
  /* Any other automatic end: what comes next is the hunt page's own control (Tyler 2026-11-15, the itinerary). */
  next_gather: 'Choose what your hero does after the hunt under Completion Settings.',
  next_died: 'Open Hunts and lower the Depth Limit.',
  /* A party end the party's one rule chose (party_member_left / party_member_died; 1093-party-rule.sql, the leader's line): it names the
     switch by its own label and the pick that keeps the rest hunting, word for word (line_falls, line_hunt_on; shell-core R3p). */
  next_party: 'Set "When Stamina or Supplies Run Out" to "Keep Hunting" in the Party window.',
  next_bag: 'Sell or deposit items to make room.',
  next_longer: 'You can set a longer hunt, up to the stamina you have left.',
  next_food: 'Pack more food next time.',
  next_ammo: 'Pack more ammo next time.',
  next_runes: 'Pack more runes next time.',
  next_gold: 'Lower the Gold Reserve, or pack supplies.',
  next_gold_gone: 'Sell some loot, or pack your own supplies.',
  /* outgrown (src/data/hunt-grounds.js endsAtLevel: the Mill Cellar's hunt ends at Level 5): the hunt summary names the ground, Hunts tags it */
  next_outgrown: 'Recruit your party, then take it to the Sewer.',
  /* gold_out with food or drink in the bag that no slot of the bar uses (after-hunt.js spareSupplyOf): {item} its name. */
  next_bar: 'Put {item} on your Action Bar, so you use it before buying more.',

  /* WHEN THE HUNT ENDS (Tyler 2026-11-15, the itinerary; src/shell/hunt-after.js). The hunt page's one control: its heading,
     its choices ({doing} the server's job in words, {skill} a skill's name) and the line under the picked one. */
  when_ends: 'Completion Settings',
  opt_wait: 'Wait in Town',
  opt_job: 'Resume {doing}',
  opt_train: 'Train {skill} at the Training Yard',
  /* {job} the hero's last town job by its name ("Mine Copper Ore"); it starts again only when stamina ends the hunt (1575-stamina-to-work.sql) */
  opt_work: 'Repeat: {job}',
  note_job: 'Works until you stop the job.',
  /* {n} what the bench still had to make, the server's count. */
  note_job_left: 'Makes the last {n}',
  note_work: 'Starts when stamina runs out. If the hunt ends any other way, your hero waits in town.',
  note_no_job: 'No job to resume',
  /* {fee} the yard's fee for an hour at this hero's skill, {hours} its longest stay; both the server's. Each hour is billed whole at its
     start (src/data/training.js; Tyler 2026-11-08, 11-15): the Training window's own label (post-140 audit C13). */
  train_cost: 'Training costs {fee} gp/h for up to {hours}h. If you run out of gold, your hero waits in town.',
  train_cost_open: 'Costs {fee} gp an hour until you stop it. If you run out of gold, your hero waits in town.',
  train_level: 'The yard opens at Level {level}.',
  after_hunting: 'You can change this when the hunt ends.',
  saving: 'Saving…',
  /* The running session's own plan, on the analyzer: a label (Tyler 2026-11-14), the same for a hunt and a training session. */
  then_wait: 'After this, your hero waits in town.',
  then_job: 'After this, your hero goes back to {doing}.',
  then_job_left: 'After this, your hero goes back to {doing} ({n} left).',
  then_work: 'When stamina runs out, your hero repeats the last job: {job}.',
  then_work_event: 'When the event ends or stamina runs out, your hero goes back to the last job: {job}.',
  then_train: 'After this, your hero trains {skill} at the yard.',
  /* ...and once it happened: the hero is back at that job (src/shell/after-hunt.js), on the summary and the away card */
  went_job: 'Back to {doing}',
  /* What came of the ended hunt's choice, on the summary and the away card. */
  done_pending: '{name} is heading to the yard to train {skill}.',
  done_started: '{name} is training {skill} at the yard.',
  done_gold: '{name} waited in town. You couldn\'t pay the Training Yard\'s {fee} gp an hour.',
  done_gold_purse: '{name} waited in town. The Training Yard costs {fee} gp an hour, and you had {purse}.',
  done_level: '{name} waited in town. The yard requires Level {level}.',
  done_party: '{name} waited in town. Leave the party to train.',
  done_no_train: '{name} waited in town. You can\'t train {skill} at the yard.',
  done_work_pending: '{name} is going back to work. Job: {job}.',
  done_work_started: '{name} went back to work. Job: {job}.',
  done_work_goods: '{name} waited in town. There weren\'t enough materials for the last job: {job}.',
  done_work_gold: '{name} waited in town. There wasn\'t enough gold for the last job: {job}.',
  done_work_dearer: '{name} waited in town. The last job costs more gold now: {job}.',
  done_work_bench: '{name} waited in town. The last job ({job}) requires a higher Workstation tier.',
  done_work_no: '{name} waited in town. The last job couldn\'t start: {job}.',
  /* KEEP GOING (1186-keep-going.sql): the hunt waits a minute for the server's press, then it went out ({ground} where it went). */
  done_keep: '{name} is heading back out.',
  done_kept: '{name} kept hunting {ground}.',
  done_back: '{name} returns to {ground} {minutes} minutes after the death.',
  done_returned: '{name} returned to {ground}.',
  done_back_no: '{name} could not return to the hunt.',

  /* CARRY ON (Tyler RULED 27-1, 2026-11-20; src/shell/carry-on.js, 1024-carry-on.sql): the return card's one press for the whole account, and
     what it will do for each hero, every fact the server's plan. {name} the hero, {ground} its ground, {tier} the tier's name, {items}
     "40 Cooked Swordfish, 20 Mana Potion", {gold} a gold figure. One hero a line, short sentences, no semicolons. */
  carry_press: 'Continue',
  /* fewer go than are free: {n} heroes of the {free} in town with no job */
  carry_press_some: 'Continue ({n} of {free} Heroes)',
  carry_head: 'Return to Last Hunt',
  /* {ground} with the Risk it would play in brackets, none off the scale or where another account's hunt picks it */
  carry_go: '{name}: {ground}',
  carry_party: 'Goes with the party.',
  carry_storage: 'Takes {items} from Storage.',
  /* a crafted line the store never sells (designer 2026-12-02, QA pass 6): no refill is promised */
  /* what is short is of what the last hunt USED (1024 hr_carry_on_plan_of: its spend less the bag and Storage), said as that (QA pass 15 B:
     "Short: 149 Cooked Shrimp" said neither what nor why) */
  carry_short: 'You\'re {items} short of what the last hunt used.',
  /* a line the store sells (BASIC_INDEX, src/data/supply-basics.js) */
  carry_short_store: 'You\'re {items} short of what the last hunt used. The store sells more during the hunt.',
  /* ...unless the purse sits at or under the hero's gold to keep, when the store sells nothing (src/shell/carry-on.js reserveOf): {gold} that reserve */
  /* {sold} is the part of {items} the store has */
  carry_short_mixed: 'You\'re {items} short of what the last hunt used. During the hunt the store only sells {sold}.',
  carry_short_reserve: 'You\'re {items} short of what the last hunt used. The Gold Reserve of {gold} stops further purchases.',
  carry_bless: 'Bless Again — {gold}',
  carry_bless_line: 'Blessings renewed for {gold}.',
  carry_loot: 'Applies loot rules first.',
  carry_job_gather: 'Stops gathering.',
  carry_job_artisan: 'Stops crafting.',
  carry_job_training: 'Stops training.',
  carry_no: '{name} stays in town: {why}.',
  carry_leader: '{name} is waiting for {leader}, the party leader.',
  /* a hero at a job (1073): it stays at it, and the press leaves it out */
  carry_working: '{name} is working: {job}',
  carry_busy: '{name} is hunting {ground}.',
  carry_training: '{name} is training.',
  carry_went: { one: '{count} hero sent out', other: '{count} heroes sent out' },
  carry_went_none: 'No heroes sent out',
  /* The end card's press for a party of the player's own heroes (21-combat change 9): {count} the party's own heroes. */
  again_both: 'Hunt again, both',
  again_all_three: 'Hunt again, all three',
  again_all_four: 'Hunt again, all four',
  /* ...with the Risk the party goes on, on a Danger scale ground: {press} one of the three above, {stance} Careful / Steady / Bold */
  again_on: '{press} ({stance})',

  /* THE COMPANY'S PLAN LINES on the return card (1051-company-start.sql, designer D-2): set once for every hero. */
  line_wear: 'Equip Upgrades',
  line_wear_tip: 'Equips better gear from the bag before each hunt.',
  /* KEEP GOING (Tyler 2026-12-07; 1186-keep-going.sql): off by default, the Carry on press given in advance */
  line_keep: 'Continue Hunting',
  line_keep_tip: 'When a hunt ends, the next one starts on the Recommended ground. If the party has not yet hunted a ground of that difficulty at the current Depth Limit without a death, the last ground repeats instead.',
  line_on: 'On',
  line_off: 'Off',
  /* ONE label for the one rule, on the party's switch and the plan code's row (1093-party-rule.sql: the leader's line is the party's). It names
     what the rule answers, the two ends a company meets every day (game designer, lane/d-tower-dials 2026-12-11: "If one comes home" read as
     if a Leave sent all home, and "runs out" said of a hero reads as one running off); party.rule_tip names the rest */
  line_falls: 'When Stamina or Supplies Run Out',
  /* the party's second line, for the two ends that are one hero's own (1913-party-fall-together.sql, hunt-sessions.js ENDS_ALONE) */
  line_down: 'When a Hero Dies or a Bag Fills',
  line_hunt_on: 'Keep Hunting',
  line_all_home: 'Everyone Returns',
  line_mixed: 'Set per Hero',
  carry_wore: 'Equipped {items}.',
  carry_wear_refused: 'Gear unchanged.',
  carry_task: 'Took Tamsin\'s task.',
  carry_joins: '{name} joins {partner} after this hunt.',
  carry_seated: 'Joined {partner}\'s party.',

  /* "NEEDS YOU" (designer D-2 section 2.3): one row a kind, three shown, the rest counted. src/shell/needs-you.js. */
  needs_head: 'Alerts',
  needs_more: { one: '{count} more', other: '{count} more' },
  needs_outgrown: '{name} outgrew {ground}.',
  /* the top of a Danger-scale ground (src/shell/needs-you/outgrown.js, lane/r10): a label, the next open ground on the scale, a Go button */
  /* under the card's Level XP when the hero died: the figure is what it kept (QA pass 10) */
  card_xp_net: 'after losing {xp} to a death',
  needs_top_next: '{name} is ready for {ground}.',
  needs_top_max: '{name} reached the maximum Depth.',
  needs_top_go: 'Go',
  /* far under the floor of the ground it hunts (src/shell/needs-you/under-level.js) */
  needs_under: { one: '{name} is {count} Level too low for {ground}.', other: '{name} is {count} Levels too low for {ground}.' },
  needs_bag_full: '{name}\'s bag and Storage are full.',
  needs_empty_bag: 'Empty Bag',
  needs_storage_full: 'Storage is full, so {name} can\'t deposit.',
  needs_open_storage: 'Open Storage',
  needs_ran_out: '{name} ran out of {thing}.',
  /* gold_out is the gold to keep reached, not an empty purse (src/shell/needs-you/cannot-start.js): {gold} the hero's reserve, the server's */
  needs_gold_out: '{name} reached the Gold Reserve of {gold}.',
  needs_gold_out_plain: '{name} reached the Gold Reserve.',
  needs_gold_gone: '{name} ran out of gold.',
  needs_thing_heals_out: 'food',
  needs_thing_runes_out: 'runes',
  needs_thing_ammo_out: 'ammo',
  needs_change_plan: 'Change the plan',
  /* the death's own Blessing is joined after these, from the server's death row (src/shell/death-popup.js deathBlessingWords) */
  needs_death: '{name} died and lost {xp}.',
  needs_death_some: '{name} died.',
  needs_bless: 'Bless',
  needs_unblessed: { one: '{name} has no Blessing. It\'s free until Level {level}.', other: '{count} heroes have no Blessing. It\'s free until Level {level}.' },
  needs_bless_all: { one: 'Bless', other: 'Bless all' },
  needs_blessed: { one: '{count} hero is blessed.', other: '{count} heroes are blessed.' },
  needs_gear: { one: '{count} hero has better gear in the bag.', other: '{count} heroes have better gear in their bags.' },
  needs_gear_choose: 'Choose',
  needs_gear_hunting: { one: '{count} hero is hunting with better gear in the bag.', other: '{count} heroes are hunting with better gear in their bags.' },
  needs_gear_held: '{items} can\'t be equipped during a hunt.',
  needs_gear_lower: 'Returning to the hunt can reduce its Depth.',
  needs_equipped: { one: '{count} upgrade will be equipped within a minute, or on return to town.', other: '{count} upgrades will be equipped within a minute, or on return to town.' },
  needs_equip: 'Equip Upgrades',
  needs_regear: 'Equip Upgrades and Hunt',
  /* ...while it runs: {s} the seconds to the server's leave instant */
  regear_busy: 'Coming home…',
  regear_in: 'Returning to town in {s}s. Keep this page open.',
  regear_soon: 'Coming home. Keep this page open.',
  regear_going: 'Going back in…',
  regear_dress: 'Equipping and going back in. Keep this page open.',
  /* the recruit press (src/shell/needs-you/recruits.js, 1053-recruits.sql): {count} the recruits, {name} the first hero, {level} their Level */
  needs_talents: { one: '{name} has {count} Talent Point to spend.', other: '{name} has {count} Talent Points to spend.' },
  needs_recruits: { one: '{count} recruit is ready to join {name} at Level {level}.', other: '{count} recruits are ready to join {name} at Level {level}.' },
  needs_recruits_go: 'Recruit',
  /* THE NEW INTERFACE (?ui=iron, UI overhaul lane 3: src/shell/windows/hunt-summary-iron.js, away-iron.js) */
  ir_title: 'Welcome Back',
  ir_next: 'Next Hunt',
  /* ...while every hero is still out: the rows are the hunt on now */
  ir_now: 'Current Hunt',
  ir_ground: 'Hunting Ground',
  ir_time: 'Stamina',
  ir_none: 'None',
  ir_first: 'First to Return',
  ir_stamina: 'Stamina',
  ir_status: 'Status',
  ir_st_ready: 'Ready',
  ir_st_rest: 'Resting',
  ir_st_short: 'Low Supplies',
  ir_st_busy: 'Hunting',
  ir_st_work: 'Working',
  ir_party: 'Party Result',
  ir_st_town: 'In Town',
  ir_st_train: 'Training',
});
