// ════════════════════════════════════════════════════════════════════════
// src/data/text/tally.js — TAMSIN'S TALLY WINDOW'S WORDS (src/shell/windows/tally.js).
//
// One row per sentence or label, read by t('tally.<key>'). Tamsin talks in the
// first person, one line per state (the mock lane 2026-11-11, Tyler: "the menu /
// ui itself sucks"): the window picks the line from the server's tally section
// and her board, never from anything the client counted. Every number in a line
// is the server's (kills, target, gold, the pick, the day's count).
// ════════════════════════════════════════════════════════════════════════

export const TALLY_TEXT = Object.freeze({
  /* HER LINE, one per state (@sentence: Tamsin talking, and NPC talk is lore). {task} is "25 Giant Rats" or "The Rat King, 5 times"; {ground} the hunt's name. */
  say_first: 'Rats took over my mill, so now I pay people to hunt. Take a task, do it, and come back for your pay.',
  say_none: 'Board\'s full of work. Take one and go hunt, and I\'ll pay you when you\'re back.',
  say_taken: '{task} in {ground}. Every kill counts, even while you\'re away, so off you go.',
  say_counting: '{down} down, {left} to go. Every one counts, even while you\'re away.',
  say_done_hunting: 'That\'s all {count}. Come back to town and I\'ll pay you.',
  say_done_town: 'That\'s all {count}. Let me get your pay.',
  say_done_bag: 'That\'s all {count}, but there isn\'t enough room in your bag or Storage. Make some and I\'ll pay you.',
  say_paid: 'There you go, {gold} gp and {pick}. Want another?',
  say_paid_cache: 'There you go, {gold} gp, {pick} and {cache}. Want another task?',
  /* the bag had no room, so some or all of the pay went to Storage: {items} what went there, {kept} what she handed over */
  say_paid_stored: 'There you go, {gold} gp. Your bag was full, so I sent {items} to Storage.',
  say_paid_part: 'There you go, {gold} gp and {kept}. Your bag was full, so I sent {items} to Storage.',
  say_capped: 'That\'s {n} today, and {n}\'s all I pay for. Bring the {label} back tomorrow.',
  say_capped_none: 'That\'s {n} today, and {n}\'s all I pay for. Come back tomorrow.',
  count_1: 'one',
  count_2: 'two',
  count_3: 'three',

  /* The day's count beside her name, from the server's cap fields. {left} is "6 h" or "20 m". */
  day_paid: 'Paid Today: {paid} / {perDay}',
  day_resets: 'Resets in {left}',

  /* Section heads. */
  head_mine: 'Tallies',
  head_mine_count: '{held} of {max}',
  head_board: 'Task Board',

  /* A held task's entry: what she pays for it (her board's own line), and a done one's next step. */
  /* her pick follows what the hero wears when she pays (2027-04-08-tally-worn.sql) */
  get_swap: 'If a hero already wears equal or better gear in that slot, another item is given instead.',
  get: 'Reward per Hero: {gold} and {pick}',
  /* ...and what the player's heroes that hold it get together: {n} items, each hero its own */
  get_party: { one: 'Party Total: {gold} and {n} item', other: 'Party Total: {gold} and {n} items' },
  pay_each: '{gold} per\u00a0Hero',
  pay_party: 'Party Total: {gold}',
  /* THE DAILY CACHE (1555-tally-daily-board.sql): a task whose ground pays its sealed cache today; one a hero a day */
  get_cache: 'Reward per Hero: {gold} and {pick}. Daily Cache: {cache}',
  cache_open: 'Daily Cache: Available',
  cache_claimed: 'Daily Cache: Claimed',
  cache_why: 'You can earn one cache a day, from the first cache task you finish. Opening it costs gold, and you choose one of the three items inside.',
  /* {items} the pieces two of her tasks pay (tally.js onceWords) */
  once: 'First Completed Task Only: {items}',
  pick_once: '{pick} (first completed task only)',
  done_hunting: 'Complete. Collect in town.',
  done_town: 'Complete. Paying out…',
  /* her day's pay is used up: paid after the reset her header counts down to (critic 1 F8, 2026-12-13: "tomorrow" beside "resets in 2 h") */
  done_tomorrow: 'Complete. Paid after the daily reset.',
  done_bag: 'Complete. Not enough room in the Inventory or Storage to collect.',
  counting_here: 'Counting in {ground}',
  not_here: 'Not counting here',
  /* the box on a held task (audit 2026-11-15 F6: it read "Keep" beside Abandon, and nothing said keep what): its label, and its hover */
  keep: 'Repeat',
  keep_why: 'Takes this task again as soon as Tamsin pays for it.',
  keep_on: 'Repeat: On',
  keep_off: 'Repeat: Off',
  given_up: 'Abandoned {label}. Progress lost.',
  /* the first press of Abandon on a finished task (played 2026-12-23: one press threw 5,100 gp away) */
  drop_ask: 'This task is done. Abandon it and lose its reward of {gold} and {pick}?',
  drop_ask_plain: 'This task is done. Abandon it and lose its reward?',
  taken: 'Taken: {counts}',
  taken_weight: 'Taken: {counts}. Reward: {weight} armor.',

  /* Her board: the rows she still has for you, and the one line that says why every Take is off. */
  board_loading: 'Loading tasks…',
  board_hunting: 'Tasks can only be taken in town.',
  board_full: 'Task limit reached ({n}). Finish or abandon one first.',
  board_level: 'Level {level}',
  /* how long a task's count is to hunt at its ground's floor, "1 h" or "5 m" (tally.js rowLevelParts), alone ("1.5–2.5 h") and in a party of four ("30 m"), each its own piece */
  /* on every board row while her day's pay is used up: a task taken now is paid after the reset (critic 1 F8) */
  /* the tasks this hero holds already take today's last pay, or all but one (tally.js takeWhyOf) */
  board_spent: 'All {n} paid tasks taken today. New tasks pay after the daily reset.',
  board_last: 'You can take 1 more paid task today.',
  board_after_reset: 'Daily paid task limit reached. Tasks pay again after the daily reset.',
  /* a task far above the hero's Level (hunt-list.js FAR_UNDER_LEVELS, as the Hunts list says it): the row says so and Take asks once (critic 1 F21) */
  board_far: 'Far Above Level',
  /* the line the tasks far above the hero wait behind (tally.js foldBoard), as the Hunts page's far grounds do: {level} the lowest among them */
  far_more: { one: '{count} more task from Level {level}', other: '{count} more tasks from Level {level}' },
  far_ask: 'Task is far above the hero\'s Level. Press Take again to confirm.',
  take_held_why: 'Already taken',
  no_weight: 'Select an armor weight first.',

  /* Her pick, folded to one line at the foot; Change opens the picker (Take, Abandon, Keep and Close are the glossary's, src/data/text/controls.js). */
  pick_label: 'Reward Armor Weight',
  order_label: 'Reward Slot Order',
  pick_line: 'Reward: {weight} armor',
  pick_none: 'Reward Armor: None',
  /* Before the server answers her first-visit ask (tally.js suggestedWeight): the weight that suits and why, said once. {role} is "a shield tank". */
  suggest_worn: 'Suggested: {weight} (most worn)',
  suggest_role: 'Suggested: {weight} (for {role})',
  role_tank: 'a shield tank',
  role_melee_dps: 'a Melee hero',
  role_skirmisher: 'an Off-Tank',
  role_ranger: 'a Ranger',
  role_mage: 'a Mage',
  role_healer: 'a Healer',
  change: 'Change',
  weight_heavy: 'Heavy',
  weight_medium: 'Medium',
  weight_light: 'Light',
  task_count: '{n} {task}',
  weight_set: 'Reward set to {weight} armor.',
  order_how: 'Select a slot to move it to the top.',
  slot_first_why: 'Already first',
  rule_worn: 'Slots already equipped with this tier or better are skipped. If none remain, the reward is paid in materials.',
  slot_helmet: 'Head',
  slot_body: 'Body',
  slot_pants: 'Legs',
  slot_boots: 'Feet',
  slot_gloves: 'Hands',
  slot_belt: 'Waist',

  /* IN A PARTY (1177-tally-party.sql): the setting at her foot, and the card another hero's take raises. {who} took {task}; {why} the
     reason this hero can't take it yet, in the refusal's own words. */
  follow_on: 'Auto-Accept: On',
  follow_off: 'Auto-Accept: Off',
  /* A STANDING TAKE (1203-tally-own-take.sql): {who}, one of the player's own heroes, took {task}; {heroes}, the player's others in that
     party, could not yet (hunting, or no room) and get it by themselves, with no Take to press (src/shell/tally-asks.js tallyAskText) */

  /* While an ask is out, and what she says when it lands. */
  checking: 'Checking tasks…',
  paid_for: { one: 'Tamsin paid for {count} task', other: 'Tamsin paid for {count} tasks' },
  /* HER BOARD'S PAID LIST (windows/tally.js): what she paid this hero over the last day, a task a row: {task}, {gold}, {pick} */
  head_paid: 'Paid (Last 24h)',
  paid_row: '{task}: {gold} and {pick}',
  paid_row_cache: '{task}: {gold}, {pick} and {cache}',
  /* the end of a paid row */
  stored: 'Sent to Storage: {items}',
  taking: 'Taking it…',
  giving_up: 'Abandoning…',
  saving: 'Saving…',
  board_about: 'about {time}',
});
