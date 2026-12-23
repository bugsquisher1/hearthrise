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
  say_done_bag: 'That\'s all {count}, but your bag\'s full. Make room and I\'ll pay you.',
  say_paid: 'There you go, {gold} gold and {pick}. Want another?',
  say_paid_cache: 'There you go, {gold} gold, {pick} and {cache}. Want another task?',
  say_capped: 'That\'s {n} today, and {n}\'s all I pay for. Bring the {label} back tomorrow.',
  say_capped_none: 'That\'s {n} today, and {n}\'s all I pay for. Come back tomorrow.',
  /* a held task on a ground the hero has outgrown, let go at the town visit (1133-tally-outgrown.sql; QA pass 16: the crier kept waiting) */
  say_released: 'You\'ve outgrown {ground}, so I took {task} off your tally. Pick a harder one.',
  count_1: 'one',
  count_2: 'two',
  count_3: 'three',

  /* The day's count beside her name, from the server's cap fields. {left} is "6 h" or "20 m". */
  day_paid: 'Paid today: {paid} of {perDay}',
  day_resets: 'resets in {left}',

  /* Section heads. */
  head_mine: 'Tallies',
  head_mine_count: '{held} of {max}',
  head_board: 'Her board',

  /* A held task's entry: what she pays for it (her board's own line), and a done one's next step. */
  get: 'Reward: {gold} and {pick}',
  /* THE DAILY CACHE (1555-tally-daily-board.sql): a task whose ground pays its sealed cache today; one a hero a day */
  get_cache: 'Reward: {gold} and {pick}. Daily Cache: {cache}',
  cache_open: 'Daily Cache: Available',
  cache_claimed: 'Daily Cache: Claimed',
  cache_why: 'Only the first cache task you finish each day pays its cache.',
  /* {items} the pieces two of her tasks pay (tally.js onceWords) */
  once: 'She gives each of these once, for the first task you finish: {items}.',
  done_hunting: 'Done. Collect in town.',
  done_town: 'Done. She\'s paying you now.',
  /* her day's pay is used up: paid after the reset her header counts down to (critic 1 F8, 2026-12-13: "tomorrow" beside "resets in 2 h") */
  done_tomorrow: 'Done. She pays after the reset.',
  done_bag: 'Done, but your bag is full.',
  counting_here: 'Counting in {ground}',
  not_here: 'Not counting here',
  /* the box on a held task (audit 2026-11-15 F6: it read "Keep" beside Abandon, and nothing said keep what): its label, and its hover */
  keep: 'Repeat',
  keep_why: 'When ticked, you take this task again as soon as she pays.',
  keep_on: 'Repeats as soon as she pays',
  keep_off: 'Doesn\'t repeat after she pays',
  given_up: 'You abandoned {label} and lost the count.',
  taken: 'Taken: {counts}',
  taken_weight: 'Taken: {counts}. She pays in {weight} armor.',

  /* Her board: the rows she still has for you, and the one line that says why every Take is off. */
  board_loading: 'Loading her board…',
  board_hunting: 'You can take more tasks in town.',
  board_full: 'You already have {n} tasks. Finish or abandon one first.',
  board_level: 'Level {level}',
  /* how long a task's count is to hunt at its ground's floor, "1 h" or "5 m" (tally.js rowLevelParts), alone ("1.5–2.5 h") and in a party of four ("30 m"), each its own piece */
  /* on every board row while her day's pay is used up: a task taken now is paid after the reset (critic 1 F8) */
  /* the tasks this hero holds already take today's last pay, or all but one (tally.js takeWhyOf) */
  board_spent: 'You\'ve taken today\'s {n} paid tasks. Tamsin pays for a new one after the daily reset.',
  board_last: 'She pays for one more task today.',
  board_after_reset: 'Tamsin is done paying for today. Take a task now and she pays after the reset.',
  /* a task far above the hero's Level (hunt-list.js FAR_UNDER_LEVELS, as the Hunts list says it): the row says so and Take asks once (critic 1 F21) */
  board_far: 'Far above your Level',
  /* the line the tasks far above the hero wait behind (tally.js foldBoard), as the Hunts page's far grounds do: {level} the lowest among them */
  far_more: { one: '{count} more task from Level {level}', other: '{count} more tasks from Level {level}' },
  far_ask: 'This one is far above your Level. Press again to take it.',
  take_held_why: 'You already have this task',
  no_weight: 'Pick an armor weight first',

  /* Her pick, folded to one line at the foot; Change opens the picker (Take, Abandon, Keep and Close are the glossary's, src/data/text/controls.js). */
  pick_label: 'Reward armor weight',
  order_label: 'Reward slot order',
  pick_line: 'She pays in {weight} armor.',
  pick_none: 'Armor weight: none',
  /* Before the server answers her first-visit ask (tally.js suggestedWeight): the weight that suits and why, said once. {role} is "a shield tank". */
  suggest_worn: 'Suggested: {weight}, because you wear it most',
  suggest_role: 'Suggested: {weight}, for {role}',
  change: 'Change',
  weight_heavy: 'Heavy',
  weight_medium: 'Medium',
  weight_light: 'Light',
  task_count: '{n} {task}',
  weight_set: 'Now paid in {weight} armor',
  order_how: 'Tap a slot to move it first',
  slot_first_why: 'Already first',
  rule_worn: 'She skips any slot where you already wear that tier or better. When none are left, she pays in materials.',
  slot_helmet: 'Head',
  slot_body: 'Body',
  slot_pants: 'Legs',
  slot_boots: 'Feet',
  slot_gloves: 'Hands',
  slot_belt: 'Waist',

  /* IN A PARTY (1177-tally-party.sql): the setting at her foot, and the card another hero's take raises. {who} took {task}; {why} the
     reason this hero can't take it yet, in the refusal's own words. */
  follow_on: 'Taking the leader\'s tasks',
  follow_off: 'Asking about the leader\'s tasks',
  /* A STANDING TAKE (1203-tally-own-take.sql): {who}, one of the player's own heroes, took {task}; {heroes}, the player's others in that
     party, could not yet (hunting, or no room) and get it by themselves, with no Take to press (src/shell/tally-asks.js tallyAskText) */

  /* While an ask is out, and what she says when it lands. */
  checking: 'Checking tasks…',
  paid_for: { one: 'Tamsin paid for {count} task', other: 'Tamsin paid for {count} tasks' },
  /* HER BOARD'S PAID LIST (windows/tally.js): what she paid this hero over the last day, a task a row: {task}, {gold}, {pick} */
  head_paid: 'Paid',
  paid_row: '{task}: {gold} and {pick}',
  paid_row_cache: '{task}: {gold}, {pick} and {cache}',
  taking: 'Taking it…',
  giving_up: 'Giving it up…',
  saving: 'Saving…',
  board_about: 'about {time}',
});
