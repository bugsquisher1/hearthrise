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
  tip_depth: 'How deep the party is hunting. It rises while fights go well, and deeper Depths pay more.',
  word_risk: 'Risk',
  tip_risk: 'How hard the party pushes before it retreats to a lower Depth. On Bold, Rares are 25% more likely and the party can go past Depth 20, but heroes can die.',
  word_stamina: 'Stamina',
  tip_stamina: 'Daily hunting time: {free} hours, or {premium} with Premium. When it runs out, heroes can return to their last town job.',
  word_hunting_block: 'Extra Hunting Time',
  tip_hunting_block: '{hours} more hours of stamina, bought with gold. Each one costs more than the last, up to {perDay} a day.',
  word_target: 'Target',
  tip_target: 'Which monster the hero attacks first. Set the order in Hunt prep.',
  tip_target_iron: 'Which creature a hero attacks first, such as the nearest or the strongest.',
  word_distance: 'Distance',
  tip_distance: 'How far the hero stays from its target. With Chase on, the hero closes in instead.',
  word_dps: 'DPS',
  tip_dps: 'Damage per second. The party panel shows it for each hero.',
  word_hps: 'HPS',
  tip_hps: 'Healing per second. The party panel shows it for each hero.',
  word_party: 'Party',
  tip_party: 'Up to {size} heroes who hunt together. Some hunting grounds are too dangerous for one hero.',
  word_blessing: 'Blessing',
  tip_blessing: 'Cuts the cost of a death by {pct}%. Free under Level {level}.',
  word_rare: 'Rare',
  tip_rare: 'A very uncommon drop. Luck from the Great Hearth raises its chance.',
  word_seal: 'Seals',
  tip_seal: 'A Rare or better item from a hunt, still closed. Break the Seal in the Hunt Report to see the item.',
  word_trait: 'Trait',
  tip_trait: 'A bonus on a piece of gear: a Rare has one and a Very Rare has two. Each hunting ground has its own Traits, and the item\'s card says what each one does.',

  /* your hero */
  word_level: 'Level',
  tip_level: 'The hero\'s main progression. Raised only by killing monsters, with no cap.',
  word_defense: 'Defense',
  tip_defense: 'Makes monsters miss more often. Trains from blows taken while wearing armor.',
  word_roads: 'Talents',
  tip_roads: '1 point each Level from Level {level} to {steady}, less often after that. Spent on the 3 Talent Trees of each weapon type or in The Hearth.',
  word_vows: 'Vows',
  tip_vows: 'The last Talent of a Talent Tree: a large bonus with a permanent drawback. Unlocks at Level {level}.',
  word_ultimate: 'Ultimate Abilities',
  tip_ultimate: 'The strongest ability of a Talent Tree, learned with its 8th Talent Point. One at a time on the Action Bar.',
  word_temper: 'Temper',
  tip_temper: 'Adds ranks to an equipment slot, and each rank is +4 Item Levels. The ranks stay on the slot, but a higher-tier item turns them off until they are restored for a fee.',

  /* the hall and the town */
  word_inner_flame: 'Luck',
  tip_inner_flame: 'The account\'s bonus to rare drops. Burning Remains at the Great Hearth raises it, and hunting slowly uses it up.',
  word_imbuement: 'Imbuement',
  tip_imbuement: 'A bonus added to worn gear that lasts a set number of hunting hours. Made in Work under Artificing and applied from the bag in town.',
  word_monster_kind: 'Monster Kinds',
  tip_monster_kind: 'Brutes hit the front row hard and Swarms come in packs. Shooters and Casters hit the back row, Stalkers go for the weakest hero, and Warders heal the other monsters.',
  word_carry_over: 'Move Trait',
  tip_carry_over: 'Moves the Traits from an old Rare onto a better piece for the same slot. It costs gold and a few monster parts from the hunting ground the Trait comes from.',
  word_remains: 'Remains',
  tip_remains: 'Bones, claws and dust from monsters. Burn them at the Great Hearth for luck.',
  word_stoke: 'Auto-Burn',
  tip_stoke: 'Burns spare Remains during hunts to keep the Hearth\'s fire at the chosen level, full or 2/3. Bones burn only above the amount set at the Hearth.',
  word_storage: 'Storage',
  tip_storage: 'The account\'s chest in town. Deposit stacks here to free bag space.',
  word_town_work: 'Jobs',
  tip_town_work: 'Work heroes do in town between hunts, up to a set number of hours a day. A job makes goods and trains its skill.',
  word_tally: 'Tally',
  tip_tally: 'Tamsin\'s board of hunting tasks. A finished task pays when the hero returns to town.',
  /* a bar slot: src/core/hunt/conditions.js pickSlot (a lane each for attacks, abilities and supplies) and runeSupplyOf */
  word_slot_order: 'Slot Order',
  tip_slot_order: 'Slot 1 is tried first, then 2, and the first ready slot is used. Attacks, spells and food are each picked separately.',
  word_condition: 'Condition',
  tip_condition: 'When a slot may be used. With more than one condition, choose whether all or any must be true.',
  word_runes: 'Runes',
  tip_runes: 'Some spells spend runes, and ticked runes are used first. When they run out, the slot buys from the rune shop or the hero leaves the hunt.',
});
