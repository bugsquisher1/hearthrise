// ════════════════════════════════════════════════════════════════════════
// src/data/text/setguide.js — the guide's words, Settings, Help (?ui=iron: src/shell/windows/settings-iron/guide.js). Its numbers come from the rules (guide.js facts).
//
// Read by t('setguide.<key>') and loaded with that window (./late/setguide.js), never on the town's load. A row's help is its key with _h.
// ════════════════════════════════════════════════════════════════════════

export const SETGUIDE_TEXT = Object.freeze({

  /* Auto-Fight */
  fight: 'Auto-Fight',
  fight_1: 'Heroes move, fight and loot automatically during a hunt.',
  fight_2: 'The Action Bar sets which abilities and supplies each hero uses, and when.',

  /* Offline Hunting */
  away: 'Offline Hunting',
  away_1: 'Hunts continue while the game is closed.',
  away_2: 'A hunt ends when stamina runs out, a hero dies, gold for supplies runs out, or the party leaves.',

  /* Stamina */
  stamina: 'Stamina',
  stamina_1: 'Hunting uses 1 minute of stamina per minute. Stamina recovers at the same rate outside hunts, including offline.',
  stamina_r1: 'Maximum',
  stamina_v1: '{max}h ({premium}h with Premium)',
  stamina_r2: 'Hunting Block',
  stamina_v2: '+{block}h, up to {blocks} per day',

  /* Depth and Risk */
  depth: 'Depth and Risk',
  depth_1: 'Each hunting ground has {depths} Depths. The party advances while fights go well and retreats when they become too dangerous.',
  depth_2: 'Deeper monsters are stronger and give more XP, gold and loot.',
  depth_r1: 'Careful',
  depth_v1: 'Retreat early',
  depth_r2: 'Steady (Default)',
  depth_v2: 'Balanced progression',
  depth_r3: 'Bold',
  depth_v3: 'Push deeper. Heroes can die.',

  /* Talents */
  talents: 'Talents',
  talents_1: 'Each Level from Level {opens} grants 1 Talent Point.',
  talents_2: 'Points can be spent automatically on the recommended build or on a planned route, including offline. Change this in Character, under Talents.',
  talents_3: 'Talents can be reset at any time, free until Level {resetFree}.',

  /* Weapons and Roles */
  weapon: 'Weapons and Roles',
  weapon_1: 'There are no classes. A hero\'s role comes from the equipped weapon. Equip a different weapon to change roles.',
  weapon_r1: 'Sword and Shield',
  weapon_v1: 'Tank',
  weapon_r2: 'Hatchets or Club',
  weapon_v2: 'Melee Damage',
  weapon_r3: 'Bow or Crossbow',
  weapon_v3: 'Ranged Damage',
  weapon_r4: 'Wand and Spellbook',
  weapon_v4: 'Magic Damage',
  weapon_r5: 'Staff',
  weapon_v5: 'Healer',

  /* Food and Drinks */
  food: 'Food and Drinks',
  food_1: 'Food restores health. Drinks restore mana.',
  food_2: 'Carried supplies are used first. When they run out, more can be bought automatically with gold. The hunt ends when gold runs out.',
  food_3: 'Raw fish and meat must be cooked at Work before use.',

  /* Action Bar */
  bar: 'Action Bar',
  bar_1: 'Each slot holds one ability with up to 3 conditions.',
  bar_2: 'The first available ability is used, so place the highest priority first.',
  bar_3: 'Food, drinks and ammunition are set under Supplies.',

  /* Loot */
  loot: 'Loot',
  loot_1: 'Loot goes to the Inventory. Materials are used in recipes, House upgrades and Tempering.',
  loot_2: 'Set an item to Sell or Deposit once. Apply Loot Rules then sells and deposits every such item in town.',
  loot_3: 'Hunting grounds drop caches. Open one in town and choose 1 of 3 rewards.',
  loot_r1: 'Sell All Junk',
  loot_v1: 'Sells all junk items',
  loot_r2: 'Outgrown Gear',
  loot_v2: 'Sold from the Shop, never equipped or Rare items',

  /* Gold */
  gold: 'Gold',
  gold_1: 'Supplies bought during a hunt cost gold as they are used.',
  gold_r1: 'Shop',
  gold_v1: 'Starter weapons, gloves, belts, capes, jewelry and seeds',
  gold_r2: 'Services',
  gold_v2: 'Stamina and Blessings',

  /* Armor and Defense */
  armor: 'Armor and Defense',
  armor_1: 'Defense increases when a hero takes hits while wearing armor. Armor types can be mixed.',
  armor_2: 'Monsters drop helmets, body armor, legs and boots. The Shop sells gloves and belts.',
  armor_r1: 'Heavy',
  armor_v1: 'Most Physical Protection, up to +{heavy}% max HP',
  armor_r2: 'Medium',
  armor_v2: 'Even protection, no HP or MP bonus',
  armor_r3: 'Light',
  armor_v3: 'Most Elemental Protection, up to +{light}% max MP',

  /* Farm */
  farm: 'Farm',
  farm_1: 'Crops grow during hunts and while offline. New accounts start with Turnip Seeds.',
  farm_2: 'Watering doubles growth speed for {water} hours. Some crops regrow after a harvest.',
  farm_r1: 'Open Farm',
  farm_r2: 'Harvest and Replant',
  farm_v2: 'Plants the same crop again',
  farm_r3: 'Harvest Only',
  farm_v3: 'Leaves the plot empty',

  /* Levels and Skills */
  levels: 'Levels and Skills',
  levels_1: 'Kills grant XP. Each Level increases maximum health and mana. There is no Level cap.',
  levels_2: 'Equipment requires a hero Level. Arrows, whetstones and runes require a skill level. Combat skills increase with use.',

  /* Work */
  work: 'Work',
  work_1: 'Heroes gather, farm and craft in town, including offline. Stop a job before starting a hunt.',
  work_2: 'Crafting uses materials from the Inventory first, then Storage. Finished items go to Storage.',
  work_3: 'After a hunt, a hero can return to work, wait or train.',
  work_r1: 'Open Work',

  /* Training */
  training: 'Training',
  training_1: 'Training raises one combat skill in exchange for gold. It uses no stamina or supplies and gives no Level XP, gold or loot.',
  training_2: 'The fee is charged at the start of each hour and rises with skill level. Training continues while offline.',
  training_3: 'Training items double XP. Their hours count down only while training that skill and do not expire.',
  training_r1: 'Required Level',
  training_r2: 'Melee, Ranged and Magic',
  training_v2: '{trainXp} XP/h',
  training_r3: 'Defense',
  training_v3: '{defenseXp} XP/h',
  training_r4: 'Hourly Fee',
  training_v4: '{feeBase} gp + {feeLevel} gp per skill level',

  /* Burning Tower */
  tower: 'Burning Tower',
  tower_1: 'Each floor must be cleared in {floorMin}m. A Keeper guards every tenth floor and must be defeated within {keeperMin}m.',
  tower_2: 'A party can start just above the highest landing that every hero has cleared.',
  tower_3: 'A defeated hero loses no XP. The Catacombs follow the same rules and lead down.',
  tower_r1: 'Bronze Key',
  tower_r2: 'Silver Key',
  tower_r3: 'Gold Key',
  tower_r4: 'Platinum Key',
  tower_from: 'From Floor or Room {n}',
  tower_r5: 'First-Clear Gold',
  tower_v5: 'Floors {goldFrom} to {goldTo}, once per account',

  /* Hearth Chest */
  chest: 'Hearth Chest',
  chest_1: 'Keys from the Tower open the chest for a chance at a weapon. Catacomb keys give a chance at armor.',
  chest_2: 'Final Chance is Base Chance × Hearth\'s Warmth × Cinder Boost, up to 100%.',
  chest_3: 'Hearth\'s Warmth starts at ×1 and gains {warmStep} with each chest that has no equipment, up to ×{warmCap}. A find resets it.',
  chest_r1: 'Base Chance',
  chest_v1: 'Bronze {c1}%, Silver {c2}%, Gold {c3}%, Platinum {c4}%',
  chest_r2: 'Cinder Boost',
  chest_v2: '×{b1}, ×{b2} or ×{b3}',
  chest_r3: 'Weekly Limit',
  chest_v3: '{towerWeek} Tower keys and {crypts} Catacomb keys',

  /* Recruits */
  recruits: 'Recruits',
  recruits_1: 'Each account starts with one hero. Recruits join at Level {recruitAt}: {recruitN}.',
  recruits_2: 'All {heroes} heroes play at once and join the party automatically.',

  /* Death */
  death: 'Death',
  death_1: 'Heroes can only die on Bold. On Careful and Steady, the party retreats before a death.',
  death_2: 'Death ends that hero\'s hunt and returns the hero to the Great Hearth. A hero can lose a Level, but never drops below Level 1.',
  death_r1: 'XP Loss on Death',
  death_v1: '{lossPct}% of total XP, up to {lossHours}h of hunting',
  death_r2: 'Blessing',
  death_v2: 'XP and skill loss −{blessPct}%, consumed on death',
  death_r3: 'Blessing Price',
  death_v3: 'Free Until Level {blessFree}',
});
