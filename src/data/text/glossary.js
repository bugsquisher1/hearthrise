// ════════════════════════════════════════════════════════════════════════
// src/data/text/glossary.js — THE GAME'S WORDS, EACH SAID ONCE (src/data/glossary.js names the rows; 02-architecture.md 8b.2 part 3).
//
// One pair a word, read by t('glossary.word_<id>') and t('glossary.tip_<id>'). The word is the label as the screen shows it. The tip is
// one or two short sentences, the way a player would tell a friend: plain words, no semicolons or dashes, American spelling. A
// number in a tip is a placeholder filled from its system's own row (glossary.js `vars`), so a retuned number never goes stale.
// The same pair is the hover tip, the line in a window's ?, and the Book's page: a word is explained once.
// ════════════════════════════════════════════════════════════════════════

export const GLOSSARY_TEXT = Object.freeze({
  /* hunting */
  word_depth: 'Depth',
  tip_depth: 'How deep your party is hunting. It climbs by itself while fights go well, and deeper pays more.',
  word_risk: 'Risk',
  tip_risk: 'How much risk your party takes before it falls back one Depth. On Careful, attacks that have a Counter deal only a quarter of their damage. On Bold, monsters hit 15% harder and heroes can die, but Rares drop 25% more often.',
  word_stamina: 'Stamina',
  tip_stamina: 'Daily hunting time: {free} hours, or {premium} with Premium. When it runs out, your heroes can return to their last job in town.',
  word_hunting_block: 'Hunting block',
  tip_hunting_block: '{hours} more hours of stamina, bought with gold. Each one costs more than the last, up to {perDay} a day.',
  word_target: 'Target',
  tip_target: 'Which monster your hero hits first. Set the order in Hunt prep.',
  word_distance: 'Distance',
  tip_distance: 'How far your hero stays from its target. Turn Chase on and it runs right up instead.',
  word_dps: 'DPS',
  tip_dps: 'Damage per second. The party panel shows it for each hero.',
  word_hps: 'HPS',
  tip_hps: 'Healing per second. The party panel shows it for each hero.',
  word_party: 'Party',
  tip_party: 'Up to {size} heroes who hunt together. Some grounds are built for a party and hit too hard alone.',
  word_blessing: 'Blessing',
  tip_blessing: 'Cuts what a death costs you by {pct}%. It\'s free under Level {level}.',
  word_rare: 'Rare',
  tip_rare: 'A drop that hardly ever falls. Luck from the Great Hearth makes them a little more likely.',
  word_trait: 'Trait',
  tip_trait: 'A bonus on a piece of gear: a Rare has one and a Very Rare has two. Each hunting ground has its own Traits, and the item\'s card says what each one does.',

  /* your hero */
  word_level: 'Level',
  tip_level: 'Your hero\'s main number. You raise it only by killing monsters, and there\'s no max.',
  word_defense: 'Defense',
  tip_defense: 'Makes monsters miss you more. It trains while you get hit wearing armor.',
  word_roads: 'Talents',
  tip_roads: 'You get 1 point each Level from Level {level}, spent on the talent map. At a choice you pick 1 of 3.',
  word_vows: 'Vows',
  tip_vows: 'A big bonus that only works in the right situation, plus a small cost you always pay. Your first Vow opens at Level {level}.',
  word_temper: 'Temper',
  tip_temper: 'The smith adds ranks to a gear slot, and each rank is +1 item Level. Swap the piece and the ranks stay on the slot.',

  /* the hall and the town */
  word_inner_flame: 'Luck',
  tip_inner_flame: 'Your account\'s bonus to rare drops. Burn Remains at the Great Hearth to raise it, and hunting slowly uses it up.',
  word_imbuement: 'Imbuement',
  tip_imbuement: 'A bonus you add to gear you\'re wearing, and it lasts for a set number of hunting hours. Make one in Jobs under Artificing, then add it from your bag in town.',
  word_monster_kind: 'Monster kinds',
  tip_monster_kind: 'Brutes hit your front row hard and Swarms come in packs. Shooters and Casters hit your back row, Stalkers go for your weakest hero, and Warders heal the other monsters.',
  word_carry_over: 'Carry over',
  tip_carry_over: 'Moves the Traits from an old Rare onto a better piece for the same slot. It costs gold and a few monster parts from the hunting ground the Trait comes from.',
  word_remains: 'Remains',
  tip_remains: 'Bones, claws and dust from monsters. Burn them at the Great Hearth for luck.',
  word_stoke: 'Auto-burn',
  tip_stoke: 'Burns spare Remains for you while you hunt, to keep the Hearth\'s fire full or at 2/3. Remains a craft needs are kept.',
  word_storage: 'Storage',
  tip_storage: 'Your chest in town. Park stacks here to free up bag space.',
  word_town_work: 'Jobs',
  tip_town_work: 'Work your heroes do in town when they aren\'t hunting, up to a set number of hours a day. A job makes goods and trains its skill.',
  word_tally: 'Tally',
  tip_tally: 'Tamsin\'s board of hunting tasks. Kill the count, then collect the gold.',
  /* a bar slot: src/core/hunt/conditions.js pickSlot (a lane each for attacks, abilities and supplies) and runeSupplyOf */
  word_slot_order: 'Slot order',
  tip_slot_order: 'Your hero tries slot 1 first, then 2, and uses the first one that is ready. Attacks, spells and food are each picked on their own.',
  word_condition: 'Condition',
  tip_condition: 'When a slot is allowed to fire. If it has more than one, you choose whether all of them or any one has to be true.',
  word_runes: 'Runes',
  tip_runes: 'Some spells spend runes, and the ones you tick are used first. When they run out, the slot buys from the rune shop or your hero leaves the hunt.',
});
