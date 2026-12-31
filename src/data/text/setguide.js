// ════════════════════════════════════════════════════════════════════════
// src/data/text/setguide.js — the guide's words, Settings, Help (?ui=iron: src/shell/windows/settings-iron/guide.js). Its numbers come from the rules (guide.js facts).
//
// Read by t('setguide.<key>') and loaded with that window (./late/setguide.js), never on the town's load. A row's help is its key with _h.
// ════════════════════════════════════════════════════════════════════════

export const SETGUIDE_TEXT = Object.freeze({

  /* Auto-Fight */
  top_fight: 'Auto-Fight',
  top_fight_1: 'Heroes move, fight and loot automatically during a hunt.',
  top_fight_2: 'The Action Bar sets which abilities and supplies each hero uses, and when.',

  /* Offline Hunting */
  top_away: 'Offline Hunting',
  top_away_1: 'Hunts continue while the game is closed.',
  top_away_2: 'A hero\'s hunt ends when stamina runs out, the hero dies, gold for supplies runs out, or the party leaves.',

  /* Stamina */
  top_stamina: 'Stamina',
  top_stamina_1: 'Hunting uses 1 minute of stamina per minute. Stamina recovers at the same rate outside hunts, including offline.',
  top_stamina_r1: 'Maximum',
  top_stamina_v1: '{max}h ({premium}h with Premium)',
  top_stamina_r2: 'Extra Hunting Time',
  top_stamina_v2: '+{block}h, up to {blocks} times per day',

  /* Depth and Risk */
  top_depth: 'Depth',
  top_depth_1: 'The party advances while fights go well and retreats when they become too dangerous. The Depth Limit sets how deep it can go.',
  top_depth_2: 'Deeper monsters are stronger and give more XP, gold and loot.',
  top_depth_r1: 'To Depth 25',
  top_depth_v1: 'No Deaths',
  top_depth_r2: 'Past Depth 25',
  top_depth_v2: 'Heroes can die. Danger grows with every Depth.',
  top_depth_r3: 'Default Depth Limit',
  top_depth_v3: '25',

  /* Talents */
  top_talents: 'Talents',
  top_talents_1: 'Each Level from Level {opens} to {steady} grants 1 Talent Point, for the Talent Trees of the equipped weapon type or for The Hearth. Later points come less often.',
  top_talents_2: 'Auto-Allocate spends points on the chosen Talent Tree first, then on the other Trees, including offline.',
  top_talents_3: 'Talents can be reset in town. Resets are free until Level {resetFree}.',

  /* Weapons and Roles */
  top_weapon: 'Weapons and Roles',
  top_weapon_1: 'There are no classes. A hero\'s role comes from the equipped weapon. Equip a different weapon to change roles.',
  top_weapon_r1: 'Sword and Shield',
  top_weapon_v1: 'Tank',
  top_weapon_r2: 'Hatchets, Club or Scythe',
  top_weapon_v2: 'Melee Damage',
  top_weapon_r3: 'Bow or Crossbow',
  top_weapon_v3: 'Ranged Damage',
  top_weapon_r4: 'Wand or Grimoire',
  top_weapon_v4: 'Magic Damage',
  top_weapon_r5: 'Staff',
  top_weapon_v5: 'Healer',
  top_weapon_r6: 'Javelin and Shield',
  top_weapon_v6: 'Off-Tank',

  /* Food and Drinks */
  top_food: 'Food and Drinks',
  top_food_1: 'Food restores health. Drinks restore mana.',
  top_food_2: 'Heroes take food and drinks from Storage when a hunt starts, and refill from it while they hunt. When Storage has none left, more can be bought automatically with gold. The hunt ends when supplies run out and no more can be bought.',
  top_food_3: 'Raw fish and meat must be cooked in Work before use.',

  /* Action Bar */
  top_bar: 'Action Bar',
  top_bar_1: 'Each slot holds one ability with up to 3 conditions.',
  top_bar_2: 'The first available ability is used, so place the highest priority first.',
  top_bar_3: 'Food, drinks and ammunition are set under Supplies.',

  /* Loot */
  top_loot: 'Loot',
  top_loot_1: 'Loot goes to the Inventory. Materials are used in recipes, House upgrades and Tempering.',
  top_loot_2: 'Set an item to Sell or Deposit once. Apply Loot Rules then sells and deposits every such item in town.',
  top_loot_3: 'Hunting grounds drop caches. Open one in town and choose 1 of 3 rewards.',
  top_loot_r1: 'Sell All Junk',
  top_loot_v1: 'Sells items with no other use',
  top_loot_r2: 'Outgrown Gear',
  top_loot_v2: 'Sold to the Shop, except equipped and Rare items',

  /* Gold */
  top_gold: 'Gold',
  top_gold_1: 'Supplies bought during a hunt cost gold as they are used.',
  top_gold_r1: 'Shop',
  top_gold_v1: 'Starter weapons, gloves, belts, capes, jewelry and seeds',
  top_gold_r2: 'Services',
  top_gold_v2: 'Stamina and Blessings',

  /* Armor and Defense */
  top_armor: 'Armor and Defense',
  top_armor_1: 'Defense increases when a hero takes hits while wearing armor. Armor types can be mixed.',
  top_armor_2: 'Monsters drop helmets, body armor, legs and boots. The Shop sells gloves and belts.',
  top_armor_r1: 'Heavy',
  top_armor_v1: 'Most Physical Protection, up to +{heavy}% max HP',
  top_armor_r2: 'Medium',
  top_armor_v2: 'Even protection, no HP or MP bonus',
  top_armor_r3: 'Light',
  top_armor_v3: 'Most Elemental Protection, up to +{light}% max MP',

  /* Farm */
  top_farm: 'Farm',
  top_farm_1: 'Crops grow during hunts and while offline. New accounts start with Turnip Seeds.',
  top_farm_2: 'Watering doubles growth speed for {water} hours. Some crops regrow after a harvest.',
  top_farm_r1: 'Open Farm',
  top_farm_r2: 'Harvest and Replant',
  top_farm_v2: 'Plants the same crop again',
  top_farm_r3: 'Harvest Only',
  top_farm_v3: 'Leaves the plot empty',

  /* Levels and Skills */
  top_levels: 'Levels and Skills',
  top_levels_1: 'Kills grant XP. Each Level increases maximum health and mana. There is no Level cap.',
  top_levels_2: 'Equipment requires a hero Level. Arrows, whetstones and runes require a skill level. Combat skills increase with use.',

  /* Work */
  top_work: 'Work',
  top_work_1: 'Heroes gather, farm and craft in town, including offline. Stop a job before starting a hunt.',
  top_work_2: 'Crafting uses materials from the Inventory first, then Storage. Finished items go to Storage.',
  top_work_3: 'After a hunt, a hero can return to work, wait or train.',
  top_work_r1: 'Open Work',

  /* Training */
  top_training: 'Training',
  top_training_1: 'Training raises one combat skill in exchange for gold. It uses no stamina or supplies and gives no Level XP, gold or loot.',
  top_training_2: 'The fee is charged at the start of each hour and rises with skill level. Training continues while offline.',
  top_training_3: 'A training item triples XP in one skill. Its hours count down only while that skill is trained and do not expire.',
  top_training_r1: 'Required Level',
  top_training_r2: 'Melee, Ranged and Magic',
  top_training_v2: '{trainXp} XP/h',
  top_training_r3: 'Defense',
  top_training_v3: '{defenseXp} XP/h',
  top_training_r4: 'Hourly Fee',
  top_training_v4: '{feeBase} gp + {feeLevel} gp per skill level',

  /* Burning Tower */
  top_tower: 'Burning Tower',
  top_tower_1: 'Each floor must be cleared in {floorMin}m. A Keeper guards every tenth floor and must be defeated within {keeperMin}m.',
  top_tower_2: 'A party can start just above the highest landing that every hero has cleared.',
  top_tower_3: 'A defeated hero loses no XP. The Catacombs follow the same rules and lead down.',
  top_tower_r1: 'Bronze Key',
  top_tower_r2: 'Silver Key',
  top_tower_r3: 'Gold Key',
  top_tower_r4: 'Platinum Key',
  tower_from: 'From Floor or Room {n}',
  top_tower_r5: 'First-Clear Gold',
  top_tower_v5: 'Floors {goldFrom} to {goldTo}, once per account',

  /* Hearth Chest */
  top_chest: 'Hearth Chest',
  top_chest_1: 'Tower Keys open the chest for a chance at a weapon. Catacomb Keys give a chance at armor.',
  top_chest_2: 'Final Chance is Base Chance × Hearth\'s Warmth × Cinder Boost, up to 100%.',
  top_chest_3: 'Hearth\'s Warmth starts at ×1 and gains {warmStep} with each chest that has no equipment, up to ×{warmCap}. A find resets it.',
  top_chest_r1: 'Base Chance',
  top_chest_v1: 'Bronze {c1}%, Silver {c2}%, Gold {c3}%, Platinum {c4}%',
  top_chest_r2: 'Cinder Boost',
  top_chest_v2: '×{b1}, ×{b2} or ×{b3}',
  top_chest_r3: 'Weekly Limit',
  top_chest_v3: '{towerWeek} Tower Keys and {crypts} Catacomb Keys',

  /* Recruits */
  top_recruits: 'Recruits',
  top_recruits_1: 'Each account starts with one hero and recruits {recruitN} more before the first hunt.',
  top_recruits_2: 'All {heroes} heroes play at once and join the party automatically.',

  /* Death */
  top_death: 'Death',
  top_death_1: 'Heroes can die only past Depth 25. Anywhere else, the party retreats before a death.',
  top_death_2: 'A slain hero goes to the Great Hearth and returns to the hunt after {backMin} minutes, unless you select Stay in Town or the party uses Everyone Returns. A hero can lose a Level, but never drops below Level 1.',
  top_death_r1: 'XP Loss on Death',
  top_death_v1: '{lossPct}% of total XP, at most {lossHours}h of hunting XP',
  top_death_r2: 'Blessing',
  top_death_v2: 'XP and skill loss −{blessPct}%, consumed on death',
  top_death_r3: 'Blessing Price',
  top_death_v3: 'Free Until Level {blessFree}',
});
