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
  level_trains: 'Earned only from monster kills',
  level_feeds: 'Each Level: more health, harder hunting grounds',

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
  hit_words: 'Your attack: {base} + weapon skill Level + accuracy\nAttack at or over the monster\'s evasion: 100% − evasion ÷ (2 × attack)\nAttack under its evasion: attack ÷ (2 × evasion)\nWeakness: +{weak}%\nRange: {min}% to {max}%',
  hit_example: 'Melee {level}, no gear, vs the {monster}, {evasion} evasion: {result}%',
  max_name: 'Max Hit',
  max_words: 'Max Hit: {lvl} × weapon skill Level + {str} × gear strength + {flat}\nMonster defense: −{cut} × defense\nWeakness: +{weak}%\nEach blow: 1 to Max Hit',
  max_example: 'Melee {level}, no gear, vs the {monster}: Max Hit {result}',
  mon_hit_name: 'Monster hit chance',
  mon_hit_words: 'Your defense: {base} + Defense Level + guard\nThe monster\'s aim at or over it: 100% − defense ÷ (2 × aim)\nIts aim under it: aim ÷ (2 × defense)\nRange: {min}% to {max}%',
  mon_hit_example: 'The {monster}, {aim} aim, vs Defense {def}: {result}%',
  mon_max_name: 'Monster Max Hit',
  mon_max_words: 'Monster Max Hit: attack × {scale}\nTougher monsters: attack × {list}',
  mon_max_example: 'The {monster}, {atk} attack: Max Hit {result}',
  /* The two XP tables (Tyler 2026-11-17: an experience table, read like any MMO wiki's). */
  level_curve_name: 'Level XP',
  skill_xp_name: 'Combat skill XP',
  xp_level_col: 'Level',
  xp_skill_col: 'Skill Level',
  xp_next: 'XP to next Level',
  xp_total: 'Total XP',
  skill_uncapped: 'Combat skills: no max Level',
  skill_capped: 'Gathering and crafting: max Level {cap}',
  death_name: 'The cost of a death',
  death_words: 'Death: −{share}% total Level XP, at most {hours} hours of progress at your Level, −{share}% combat skill progress\nBlessings: {cuts}',
  death_cut: '−{pct}% loss with {count}',
  death_example: 'Level {level} ({xp} XP): −{result} XP, −{blessed} with 1 Blessing',

  /* TRAITS (wiki-traits.js): what one is, Carry over and Reroll folded under their short answers, then every Trait */
  tab_traits: 'Traits',
  trait_lead: 'A Trait is a bonus on a Rare piece. It has three ranks, and a higher rank gives more.',
  carry_sum: 'Carry over moves a Trait and can raise its rank',
  carry_p1: 'In your Inventory, press Carry over on a Rare you aren\'t wearing. Then pick a piece with no Trait for the same slot from your bag or Storage. It has to be the same tier or higher.',
  carry_p2: 'The Trait moves to the new piece, and the old piece is destroyed.',
  carry_p3: 'The Trait grows to the rank the new piece can hold. That\'s rank II on Item Level {il2} or higher, and rank III on Item Level {il3} or higher. It never loses a rank.',
  carry_p4: 'You pay gold, parts from the Trait\'s hunting ground and 1 hour of your hero\'s Work. A higher rank costs more. You see the whole price before you pay, and nothing is random.',
  reroll_sum: 'Reroll swaps a Trait for another one',
  reroll_p1: 'In your Inventory, press Reroll Trait on a Rare with one Trait. You pay gold and see up to two other Traits for the same slot, at the same rank.',
  reroll_p2: 'Take one of them or keep yours. The gold is spent either way.',
  trait_slots: 'Gear slot',
  trait_all: 'All',
  trait_rank: 'Rank {rank}',
  trait_rank_show: 'Show rank',
  trait_rank_1: 'Rank I drops on every hunting ground with Traits.',
  trait_rank_n: 'Rank {rank} only drops on hunting grounds from Level {level}. A Trait from a lower ground reaches it through Carry over, on Item Level {il} or higher.',
  trait_col_name: 'Trait',
  trait_col_home: 'Drops in',
  trait_col_rank: 'Drops up to',
  trait_pips: 'Drops up to rank {rank}',
  trait_only: 'Only on {item}',
  trait_fixed: 'Always on {item} at rank {rank}.',
  trait_none_slot: 'No Traits drop for this slot yet.',
  trait_later: { one: '1 Trait doesn\'t drop yet', other: '{count} Traits don\'t drop yet' },
  trait_later_note: 'They\'re here so you know what\'s coming.',
  trait_no_drop: 'Doesn\'t drop yet',
});
