// ════════════════════════════════════════════════════════════════════════
// src/data/text/bench.js — THE WORK SCREEN'S OWN WORDS UNDER THE NEW INTERFACE (src/shell/windows/work-iron/*; the owner's approved Work
// screen, 2026-12-22): the rack of trades, the order by amount, the workstation tiers and the tool. Read by t('bench.<key>'); loaded with that
// body (src/data/text/late/bench.js), never on the town's load. The Jobs list's shared lines stay in ./work.js.
// ════════════════════════════════════════════════════════════════════════

export const BENCH_TEXT = Object.freeze({
  /* THE RACK: a trade's Level under its sign ({level} the company's) */
  rack_level: 'Lv {level}',
  rack_label: 'Trades',
  /* THE TRADE'S PAGE: its Level and XP as the server holds them, the next job it opens, and what the order on the board would do to them */
  level: 'Level',
  xp_of: '{into} / {need}',
  xp_top: 'Top Level',
  next_unlock: 'Next Unlock',
  next_at: '{name} at Level {level}',
  next_none: 'All Jobs Unlocked',
  level_after: 'Level After',
  then_same: 'Level {level}',
  then_rise: 'Level {from} to {to}',
  jobs: 'Jobs',
  pick_one: 'Choose a job from the list.',
  /* THE ORDER: an amount of the goods, in whole lots where the server makes them so ({lot} the lot) */
  amount: 'Amount',
  amount_any: 'Any amount',
  amount_lots: 'Made in lots of {lot}',
  amount_max: 'Max',
  amount_down: 'Fewer',
  amount_up: 'More',
  makes: 'Makes',
  yield: 'Expected Yield',
  yield_about: 'about {n} {item}',
  yield_n: '{n} {item}',
  takes: 'Duration',
  skill_xp: 'Skill XP',
  xp_about: 'about {n}',
  /* a kit's goods over an hour of the party's hunting (the jobs read's `use`: the company's rate over its hunts of the last 7 days; the owner's
     line, 2026-12-22, with the Work economy lane's "recent hunts" for the 7-day rate) */
  supply_real: 'Enough for {hours} of party hunting, based on recent hunts.',
  supply_est: 'Enough for about {hours} of party hunting.',
  supply_real_tip: 'Your party used {n} {item} an hour over its hunts of the last 7 days.',
  supply_est_tip: 'No recent hunt used {item}. The estimate assumes what one hero usually uses in an hour.',
  /* the company's one tool a trade (1502-work-benches.sql): replaced at the start that wears it out, at the server's price */
  tool: 'Tool',
  tool_left: '{name}, {time} of work left',
  tool_replaced: '{name} replaced at start for {gold}',
  tool_replaced_n: '{n} {name} replaced at start for {gold}',
  tool_stored: '{name} taken from Storage at start',
  tool_stored_n: '{n} {name} taken from Storage at start',
  tool_mixed: '{stored} from Storage, {bought} {name} bought at start for {gold}',
  cost: 'Cost',
  cost_none: 'None',
  /* what a short order lacks: the rows under the ingredient, and the press to the job that makes it */
  required: 'Required',
  owned: 'Owned',
  missing: 'Missing',
  go_gather: 'Go {trade}',
  go_open: 'Open {trade}',
  /* THE RUNNING JOB on its workstation */
  running: 'Working',
  time_left: 'Time Remaining',
  made_so_far: 'Made So Far',
  made_of: '{made} of {amount} {item}',
  /* THE WORK DAY in the foot: a length, never a clock time (the owner, 2026-12-22) */
  day_left: 'Job Time Left',
  day_resets: 'Resets in {left}',
  day_none: 'None today',
  buy_time: 'Buy Job Time',
  /* THE WORKSTATIONS (1502-work-benches.sql; the owner 2026-12-22 04:28Z named the tiers): one a making trade, bought tier by tier for the whole
     account, each tier faster than the last */
  stations: 'Workstations',
  stations_note: 'Workstations are account-wide. Each tier works {pct}% faster than the one before it.',
  station_tier: '{tier} {bench}',
  bench_cooking: 'Kitchen',
  bench_smithing: 'Forge',
  bench_woodcrafting: 'Workshop',
  bench_runecutting: 'Library',
  tier_1: 'Rustic',
  tier_2: 'Sturdy',
  tier_3: 'Artisan',
  tier_4: 'Masterwork',
  tier_5: 'Hearthforged',
  tier_owned: 'Owned',
  tier_opens: 'Unlocks at Level {level}',
  tier_buy: 'Buy for {gold}',
  tier_speed: '+{pct}% speed',
  tier_ask: 'Buy the {tier} {bench} for {gold}?',
  tier_buying: 'Buying…',
  tier_bought: '{tier} {bench} bought',
  tiers_close: 'Back to Jobs',
  /* the station's line while the trade has no workstation */
  /* TRAIN AFTER THIS JOB (1654-job-then-train.sql; Tyler 2026-12-21: "Train X skill when job completes", no limit on how long): the switch and
     its skill under the order, the tip, and the running job's Then row */
  after_job: 'Then',
  train_after: 'Train After This Job',
  train_skills: 'Skill to Train',
  train_tip_sub: 'Training Yard or Training Dummy',
  train_tip_starts: 'Starts',
  train_tip_starts_v: 'After the job',
  train_tip_stops: 'Ends',
  train_tip_stops_v: 'Stopped or out of gold',
  train_tip_long: 'Time Limit',
  train_tip_long_v: 'None',
  train_tip_cost: 'Cost',
  train_tip_cost_v: 'Training Yard fee, paid hourly',
  train_tip_early: 'Free on the Training Dummy. Stopping the job early cancels the training.',
  train_locked: 'Training unlocks at Level {level}',
  then_train: 'Trains {skill}',
  then_rest: 'Rests in town',
  train_waited: 'Training did not start after the last job.',
});
