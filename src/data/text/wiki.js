// ════════════════════════════════════════════════════════════════════════
// src/data/text/wiki.js — THE WIKI'S WORDS (src/shell/windows/wiki.js, from src/shell/wiki-model.js).
//
// One row per sentence or label, read by t('wiki.<key>'). Every number in a row is a placeholder the
// model fills from the data rows and the engine's own constants, so a retuned number never leaves a
// stale sentence behind. The pages themselves are generated: nothing here names a skill, a ground or
// a monster.
// ════════════════════════════════════════════════════════════════════════

export const WIKI_TEXT = Object.freeze({
  /* The search and the three sections. */
  search: 'Search the book',
  tab_skills: 'Skills',
  tab_grounds: 'Hunting grounds',
  tab_formulas: 'Formulas',
  tab_words: 'Words',
  see: 'More in {section}',
  none: 'No results for "{query}"',

  /* A skill's page. */
  trained_by: 'Trained by',
  good_for: 'Good for',
  top_level: 'Highest Level',
  no_cap: 'No cap',
  xp_head: 'XP to reach',
  xp_level: 'Level {level}',
  level_name: 'Level',
  level_trains: 'Killing monsters, and nothing else',
  level_feeds: 'More health each Level, and you can handle harder hunting grounds',

  /* A ground's page. */
  band: 'Levels {lo}–{hi}',
  monsters: 'Monsters',
  monster_line: 'Level {level}',
  monster_boss: 'Level {level} boss',
  drops: 'Notable drops',
  drop_from: 'from the {monster}',
  drop_here: 'from any kill here',
  no_drops: 'No rare drops yet',

  /* The formulas. Each page states the rule as labels, then works one example with the engine's own function. A tougher
     monster's own factors are listed by value ({list}, joined with `or`): no page shows a monster's tier. */
  example: 'Worked example',
  or: 'or',
  /* The two hit chances are one rule, your rating against theirs (src/data/to-hit.js, 2026-11-20). */
  hit_name: 'Hit chance',
  hit_words: 'Your attack is {base} + your weapon skill Level + your gear\'s accuracy.\nIf your attack is at least the monster\'s evasion, your chance to hit is 100% − evasion ÷ (2 × attack).\nIf it\'s lower, your chance is attack ÷ (2 × evasion).\nHitting a weakness adds {weak}%.\nYour chance is never below {min}% or above {max}%.',
  hit_example: 'At Melee {level} with no gear, you hit the {monster} ({evasion} evasion) {result}% of the time.',
  max_name: 'Max Hit',
  max_words: 'Your Max Hit is {lvl} × your weapon skill Level + {str} × your gear\'s strength + {flat}.\nA monster\'s defense takes off {cut} × its defense.\nHitting a weakness adds {weak}%.\nEach blow does anywhere from 1 to your Max Hit.',
  max_example: 'At Melee {level} with no gear, your Max Hit on the {monster} is {result}.',
  mon_hit_name: 'Monster hit chance',
  mon_hit_words: 'Your defense is {base} + your Defense Level + your gear\'s guard.\nIf the monster\'s aim is at least your defense, its chance to hit you is 100% − defense ÷ (2 × aim).\nIf its aim is lower, its chance is aim ÷ (2 × defense).\nIts chance is never below {min}% or above {max}%.',
  mon_hit_example: 'The {monster} ({aim} aim) hits you {result}% of the time at Defense {def}.',
  mon_max_name: 'Monster Max Hit',
  mon_max_words: 'A monster\'s Max Hit is its attack × {scale}.\nTougher monsters hit for their attack × {list}.',
  mon_max_example: 'The {monster} has {atk} attack, so its Max Hit is {result}.',
  /* The two XP tables (Tyler 2026-11-17: an experience table, read like any MMO wiki's). */
  level_curve_name: 'Level XP',
  skill_xp_name: 'Combat skill XP',
  xp_level_col: 'Level',
  xp_skill_col: 'Skill Level',
  xp_next: 'XP to next Level',
  xp_total: 'Total XP',
  skill_uncapped: 'Combat skills have no max Level.',
  skill_capped: 'Gathering and crafting skills stop at Level {cap}.',
  death_name: 'The cost of a death',
  death_words: 'A death takes {share}% of your total Level XP, but never more than {hours} hours of hunting at your Level.\nIt also takes {share}% of your combat skill progress.\nBlessings shrink the loss: {cuts}.',
  death_cut: '{pct}% less with {count}',
  death_example: 'At Level {level} ({xp} XP), a death costs {result} XP, or {blessed} with 1 Blessing.',
  party_xp_name: 'Level XP in a party',
  party_xp_words: 'Every kill pays each hero a slice of that hero\'s own next Level.\nThe slice is the XP to your next Level, spread over the hours that Level should take at {kills} kills an hour.\nHolding deeper pays {step}% more a step. A hero under the ground\'s best Level gets a few steps more, one past its band a few less.\nIn a party the slice is split between the heroes alive at the kill, then × {party} for hunting together.\nEvery hero is paid for every kill, whoever lands the blow.\nSo a lower hero gets less XP a kill, but needs less for its Level: every hero takes about the same time per Level.',
  party_xp_example: 'On {ground} at its usual depth, in a party of {heroes}: a Level {lo} hero needs {lo_need} XP, meant to take {lo_hours}, and gets {result} XP a kill. A Level {hi} hero needs {hi_need} XP, meant to take {hi_hours}, and gets {other}.',
});
