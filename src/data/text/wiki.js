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
  trained_by: 'Trained By',
  good_for: 'Improves',
  top_level: 'Highest Level',
  no_cap: 'No cap',
  xp_head: 'XP to reach',
  xp_level: 'Level {level}',
  level_name: 'Level',
  level_trains: 'Killing monsters',
  level_feeds: 'Health, talent points and access to better equipment',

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
  ground_rating: 'Ground Rating',
  ground_item_level: 'Hunting Ground Item Level',
  ground_deals: 'Damage Types',
  blow_name: 'Damage per Hit',
  blow_words: 'Average hit: a share of a monster\'s base Health at the hunting ground\'s Level.\nShares: sword {sword}%, hatchet {axe}%, hammer {hammer}%, ranged {ranged}%, magic {magic}%.\nBase Health: {hp} + {per} × (Level − 1).\nMultiply by {step} for each point of Rating above the hunting ground\'s, or divide by {step} for each point below.\nHitting a weakness adds {weak}%.\nHitting a resistance takes off {resist}%.\nEach hit rolls from {lo}% to {hi}% of the average.\nCritical hits, ammo, food, Traits and talents are added after this.\nKrell\'s Hall, the Burning Tower and the Catacombs use your own Level in place of the hunting ground\'s.\nAgainst summoned bosses, your Max Hit is used instead of this average.',
  blow_example: '{ground} is a Level {level} ground with Rating {theirs}. At Rating {mine}, a sword hits for {result} on average.',
  rating_name: 'Rating',
  rating_words: 'Rating starts at your Level.\nGear above your Level adds {over} for each item Level above it.\nGear below your Level takes off {under} for each item Level below it.\nOn a hunting ground, gear counts a second time: each item Level above the ground\'s adds {again}, and each one below takes off {again}.\nAn item Level includes the usual Strength for that item. Strength above or below the usual raises or lowers your damage.\nThe expected weapon skill is {weapon}% of your Level, or {shield}% with a shield. The expected Defense is {defense}% of your Level, or {guard}% with a shield.\nEach skill Level above the expected one adds {skill}. Each of the first {full} below it takes off {skill}, and each one further below takes off {past}.\nEach skill Level from equipment adds {skill}. Weapon skill counts toward the damage and healing you do, and Defense toward the damage you take.\nYour hits use the item Level of all gear. Your defense also counts armor weight: heavy armor stops more physical damage, and light armor stops more elemental damage.',
  rating_example: 'At Level {level} with item Level {il} gear and weapon skill {skill}, your Rating is {result}.',
  max_name: 'Max Hit (Summoned Bosses)',
  max_words: 'Your Max Hit is {lvl} × your weapon skill Level + {str} × your gear\'s strength + {flat}.\nA monster\'s defense takes off {cut} × its defense.\nHitting a weakness adds {weak}%.\nHitting a resistance takes off {resist}%.\nEach blow does anywhere from 1 to your Max Hit.',
  max_example: 'At Melee {level} with no gear, your Max Hit on the {monster} is {result}.',
  mon_hit_name: 'Monster hit chance',
  mon_hit_words: 'Your defense is {base} + your Defense Level + your gear\'s guard.\nIf the monster\'s aim is at least your defense, its chance to hit you is 100% − defense ÷ (2 × aim).\nIf its aim is lower, its chance is aim ÷ (2 × defense).\nIts chance is never below {min}% or above {max}%.',
  mon_hit_example: 'The {monster} ({aim} aim) hits you {result}% of the time at Defense {def}.',
  mon_blow_name: 'Monster Max Hit',
  mon_blow_words: 'A monster\'s Max Hit is {share}% of its base damage × your base Health ÷ the base Health at the ground\'s Level.\nBase Health: {hp} + {per} × (Level − 1).\nDivide by {step} for each point your Rating is above the ground\'s, or multiply by {step} for each point below.\nA monster\'s page in the Bestiary shows its Max Hit on you.',
  mon_blow_example: '{ground} has Rating {theirs}, and the {monster} there has {base} base damage. At Level {me} with Rating {mine}, its Max Hit on you is {result}.',
  mon_max_name: 'Monster Max Hit (Summoned Bosses)',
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

  /* TRAITS (wiki-traits.js): what one is, Carry over and Reroll folded under their short answers, then every Trait */
  tab_traits: 'Traits',
  trait_lead: 'A Trait is a bonus on a piece of gear. A Rare has one Trait and a Very Rare has two. Each Trait has three ranks, and a higher rank gives more.',
  carry_sum: 'Move Trait puts a Trait on another item and can raise its rank',
  carry_p1: 'In your Inventory, press Move Trait on a Rare or Very Rare you aren\'t wearing. Then, from your bag or Storage, pick a piece with no Trait that goes in the same slot. It has to be the same tier or higher.',
  carry_p2: 'The Trait moves to the new piece, and the old piece is destroyed. A Very Rare moves both of its Traits, and you pay for each one.',
  carry_p3: 'The Trait grows to the rank the new piece can hold. That\'s rank II on Item Level {il2} or higher, and rank III on Item Level {il3} or higher. It never loses a rank.',
  carry_p4: 'You pay gold, parts from the Trait\'s hunting ground and 1 hour of your hero\'s Work. A higher rank costs more. You see the whole price before you pay, and nothing is random.',
  reroll_sum: 'Reroll swaps a Trait for another one',
  reroll_p1: 'In your Inventory, press Reroll Trait on a Rare or Very Rare and choose one of its Traits. You pay gold and see up to two other Traits for the same slot, at the same rank.',
  reroll_p2: 'Take one of them or keep yours. The gold is spent either way. The price depends on the Item Level and the Trait\'s rank, and it\'s the same every time.',
  trait_slots: 'Gear slot',
  trait_all: 'All',
  trait_rank: 'Rank {rank}',
  trait_rank_show: 'Show rank',
  trait_rank_1: 'Rank I drops on every hunting ground with Traits.',
  trait_rank_n: 'Rank {rank} only drops on hunting grounds of Level {level} or higher. To raise a lower Trait to rank {rank}, use Move Trait to put it on a piece with Item Level {il} or higher.',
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
  party_xp_name: 'Level XP in a party',
  party_xp_words: 'Every kill gives XP to every living hero in the party, whoever lands the blow.\nBase XP per kill depends on the hero\'s own Level. It is set so that each Level takes a fixed number of hours at {kills} kills an hour.\nA party can hunt a ground at different depths, and each depth step gives {step}% more XP. A hero below the ground\'s ideal Level earns XP as if hunting a few steps deeper, and a hero above its Level range as if hunting a few steps shallower.\nIn a party, the XP is split among the heroes alive at the kill, then multiplied by {party}, or by {coop} when those heroes belong to two or more players.\nA lower-Level hero has a smaller base XP but also needs less for each Level, so the whole party levels at about the same pace.',
  party_xp_example: 'On {ground} at its usual depth, in a party of {heroes}: a Level {lo} hero needs {lo_need} XP, meant to take {lo_hours}, and gets {result} XP a kill. A Level {hi} hero needs {hi_need} XP, meant to take {hi_hours}, and gets {other}.',
});
