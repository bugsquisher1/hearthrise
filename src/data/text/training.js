// ════════════════════════════════════════════════════════════════════════
// src/data/text/training.js — THE TRAINING YARD'S AND THE HOUSE DUMMY'S WORDS (src/shell/windows/training.js,
// src/shell/windows/house-dummy.js, src/shell/training-words.js).
//
// One row per line, read by t('training.<key>'). Labels, not sentences (Tyler 2026-11-14: everything outside lore reads as the genre's
// standard UI, "Requires Level 30", "Not enough gold"; lane/c-training-gear-arm swept the Training window, its refusals, the hunt bar
// and the world line to it; the House dummy's rows are still to sweep). Every number in a row is the server's (the `training` section,
// a refusal's own figures); the windows fill them in and never work one out.
// ════════════════════════════════════════════════════════════════════════

export const TRAINING_TEXT = Object.freeze({
  /* What the yard is, said once at the top. */
  lead: 'Pay gold to train a skill while not hunting.',
  lead_house: 'The home dummy trains {skill} with no fee.',
  lead_gold_out: '{name} ran out of gold while training {skill}.',
  lead_gold_reserve: '{name} stopped training {skill}. Another hour would have cut into the gold you\'re keeping.',
  lead_hours: '{name} trained {skill} for the full {hours}.',
  lead_run: '{name} is training {skill}.',
  lead_run_left: '{name} is training {skill} and stops in {time}.',
  lead_run_gold: '{name} is training {skill} until the gold runs out in {time}.',
  press_start_fee: 'Start Training ({gold} gp/h)',
  gear_use_left: 'Use {item} at 200% XP ({time} left)',
  /* under the yard's Level: what it is and when it opens, alone in the window */
  lead_locked: 'The Training Yard opens at Level {level} and trains a skill for gold.',

  /* The choices. */
  skill_head: 'Skill',
  where_head: 'Location',
  where_yard: 'Training Yard',
  where_house: 'Home',

  /* The picked skill's quote, every number the server's. */
  fee: '{gold} gp/h',
  xp: '{xp} {skill} XP/h',
  xp_item: '{xp} {skill} XP/h at 200%',
  /* the server's hours are rounded up: "About 1 hour" stood for 16 minutes (QA pass 13) */
  to_level: '{skill} {level} within {hours}',
  max_hours: 'Max session: {hours}h',
  covers: 'Gold covers {hours} of {max}h, paid hourly in advance',
  covers_all: 'Gold covers the full {max}h, paid hourly in advance',
  covers_open: 'Gold covers {hours}h, paid hourly in advance',
  covers_week: 'Gold covers more than a week, paid hourly in advance',
  /* 1790-training-gold-reserve.sql: the gold a start keeps (the server's Gold Reserve, said as the hunt's "Gold to keep"), then the yard's cost an hour and a day, every training hero of the account together */
  reserve: 'Gold to keep: {gold} gp',
  cost: 'Cost: {hour} gp/h, {day} gp/day',
  cost_all: 'Cost for {count} heroes: {hour} gp/h, {day} gp/day',

  /* The press and its answer. */
  press_start: 'Start Training',
  busy_start: 'Starting…',
  busy_stop: 'Stopping…',
  started: 'Training started',

  /* While it runs. */
  run_clock: 'Elapsed: {time}',
  run_paid: 'Paid: {gold} gp',

  /* Why the last run ended (the section's last_stop.reason, a training session's end reason): a label, never a hunt's words (Tyler
     2026-11-16), in the end card's label form (src/data/text/summary.js end_*). The Training window, the end card, the away line and
     the alert all read these. {hours} the longest session. */
  ended_gold_out: 'Training ended (no gold for the next hour)',
  ended_hours: 'Training ended ({hours}h reached)',
  ended_duration: 'Training ended (Duration reached)',
  ended_target_level: 'Training ended (Target Level reached)',
  ended_gold_reserve: 'Training ended (Gold Reserve reached)',
  ended_left: 'Training stopped',
  ended_other: 'Training ended',
  /* THE AWAY LINE (src/shell/away-recap.js) and THE ALERT (src/shell/alerts.js) for a training session. {at} the bar's place words,
     {why} one of the labels above, {time} how long ago it ended. */
  away_trained: '{name} trained {skill} {at}',
  away_still: 'Still training',
  away_ended_ago: '{why} ({time} ago)',
  alert_ended: '{name}: {why}',

  /* Why Start is off, said before the press; the same words answer the server's refusal. */
  closed: 'Training Yard closed',
  hunting: 'Not available while hunting',
  /* WHILE A HERO TRAINS, a town-only control is off for the training, never for "the hunt" (src/shell/training-words.js busyWords, post-140
     audit C7): the server refuses it during any open session, and the press that frees it is Stop. */
  busy: 'Not available while training',
  busy_gear: 'Stop training to change gear',
  busy_upgrades: 'Stop training to equip',
  /* Storage and the bag's Deposit at the yard (src/shell/storage-model.js storeAwayWords): "Storage is in town" read as if the hero had left it */
  busy_storage: 'Stop training to use Storage',
  /* the Hunts window's lead line while the hero trains: {doing} "Training Melee", {at} "at the Training Yard" (trainingPhrase) */
  busy_hunts: '{doing} {at}. Stop training to pick a hunt.',
  /* why a hunt can't start while heroes train, and the press beside it (../../shell/stop-jobs.js; Mossback's Enter says the first too) */
  hold: Object.freeze({ one: '{list} is training. Stop the training first.', other: '{list} are training. Stop their training first.' }),
  /* the same line once this ground is the next hunt: nothing starts it by itself */
  hold_next: '{name} is training. Stop the training, then start the next hunt.',
  press_stop: 'Stop Training',
  stop_tip: 'The hour already paid for is not refunded.',
  /* it trains alone, so the line is the way out, in the presses' own names (beta audit 2026-12-18: every company of four read only that it was off) */
  in_party: 'Unavailable while in a party.',
  short_gold: 'Not enough gold (need {fee}, have {purse})',
  bad_hours: 'Duration must be {min} to {max} hours.',
  bad_level: 'Target Level must be {min} to {max}.',
  bad_reserve: 'Gold Reserve must be {min} to {max} gp.',
  low_level: 'Requires Level {need}',
  dummy_busy: 'Dummy in use by {who}',

  /* THE TRAINING ITEMS (2027-04-23-training-gear.sql, Tyler 2026-11-14): labels, the server's numbers, and one card line. */
  /* {item} is the catalogue's name with its size, "Training Sword (12 h)" (src/data/training.js). */
  /* what the day's count counts (audit 2026-11-18 A14: "Daily limit: 0/10" named nothing) */
  gear_closed: 'Not for sale yet',
  press_buy: 'Buy',
  press_open: 'Open',
  gear_short: 'Not enough gold (need {price}, have {purse})',
  gear_limit: 'Daily limit reached ({max}/{max})',
  gear_still_open: 'Training item already active',
  gear_none_held: 'None in bag or Storage',

  /* THE HOUSE DUMMY (the House window). */
  dummy_all: 'All skills unlocked',
  dummy_short: 'Next Upgrade: {price} gp (Available Gold: {purse})',

  /* A span of time. */
  time_hours: { one: '{count} hour', other: '{count} hours' },
  time_minutes: { one: '{count} minute', other: '{count} minutes' },
  time_both: '{hours} {minutes}',
  time_under_minute: 'less than a minute',

  /* A SESSION'S END CARD (src/shell/windows/hunt-summary.js; the designer's coherence pass 2026-11-15): what it gave and cost, each
     figure the server's last stop for it, as the result block's labels (its level line is the summary's "Defense 12 → 14"). {skill} the skill's name. */
  card_xp: '{skill} XP',
  card_fee: 'Paid at the yard',
  card_again: 'Train Again',
  card_again_title: 'Open Training',

  /* THE HUNT BAR AND THE ANALYZER WHILE A HERO TRAINS (src/shell/training-now.js): what it does, where, and the server's figures.
     The hero's tab line says the two together ("Training Melee at the Training Yard", src/session/party-sections.js). */
  bar_doing: 'Training {skill}',
  bar_at_yard: 'at the Training Yard',
  bar_at_house: 'on the House Dummy',
  bar_left: '{time} left',
  bar_left_title: 'Time before this training session stops',
  bar_fee: '{gold} gp/h',
  bar_details: 'Details',
  bar_stop: 'Stop',
  bar_stop_wide: 'Training',
  an_title: 'Training',
  an_level: '{skill} Level {level}',
  an_xp_h: '{skill} XP/h',
  an_xp_h_item: '{xp} at 200%',
  an_fee_h: 'Fee',
  an_fee_house: 'None at home',
  an_paid: 'Total Paid',


  /* THE WORLD WHILE A HERO TRAINS (src/world/world-boot.js): where it is, and the window that runs it. */
  world_line: 'Training {skill} at the Training Yard',
  world_line_house: 'Training {skill} on the House Dummy',
  world_open: 'Open Training',
});
