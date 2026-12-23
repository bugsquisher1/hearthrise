// src/data/text/tasks.js — THE TASKS LIST'S WORDS (?ui=iron: src/shell/widgets/iron-tasks.js), read by t('tasks.<key>') and brought by
// ./late/tasks.js with the new HUD, so the switch off carries none of them. Labels, not sentences (HEARTHRISE-LANGUAGE-GUIDE.md §15, early game).
export const TASKS_TEXT = Object.freeze({
  tasks: 'Tasks',
  count_new: 'Tasks ({count} new)',
  close: 'Minimize Tasks',
  /* the three groups; {n} paid today of {max} a day */
  completed: 'Completed',
  suggested: 'Suggested Actions',
  hunting: 'Hunting Tasks',
  claimed_of: 'Rewards Claimed',
  claimed_tip: 'Daily limit per hero. Resets in {left}.',
  more: 'Show {count} More',
  board: 'Task Board',
  /* a paid task: {name} the creature as the board counts it */
  defeated: '{name} Defeated',
  claimed: 'Claimed',
  /* a hero's first task: paid on top of the day's limit */
  bonus: 'Bonus Claimed',
  bonus_tip: 'Not counted toward the daily limit',
  cache_claimed: 'Daily Cache: Claimed',
  /* a held task, and why a finished one is not paid yet */
  none: 'No Active Hunting Tasks',
  limit: 'Daily Limit Reached',
  resets: 'Resets in {left}',
  full: 'Inventory Full',
  after_hunt: 'Pays When the Hunt Ends',
  complete: 'Complete',
  pays: 'Pays {gold}',
  /* the suggested actions: title, the fact under it, the press */
  recruit: 'Recruit Heroes',
  recruit_n: Object.freeze({ one: '1 Hero Available', other: '{count} Heroes Available' }),
  recruit_go: 'Recruit',
  equip: 'Equip an Upgrade',
  choose: 'Choose an Upgrade',
  view: 'View',
  sell: 'Sell Hunt Loot',
  spare: 'Sell Spare Gear',
  deposit: 'Deposit Loot',
  deposit_n: Object.freeze({ one: '1 Stack', other: '{count} Stacks' }),
  hunt: 'Recommended Hunt',
  hunt_go: 'Travel',
  buy: 'Suggested Purchase',
  bless: 'Receive a Blessing',
  bless_free: 'Free Until Level {level}',
  bless_go: 'Bless',
  /* the crew's free Blessings in one press: for one other hero, for more, and what it answers */
  bless_one: 'Free for {name}',
  bless_crew: Object.freeze({ one: 'Free for 1 Hero', other: 'Free for {count} Heroes' }),
  blessed: Object.freeze({ one: '1 Hero Blessed', other: '{count} Heroes Blessed' }),
  tower: 'No XP Loss on Defeat',
});
