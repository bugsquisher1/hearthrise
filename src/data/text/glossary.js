// ════════════════════════════════════════════════════════════════════════
// src/data/text/glossary.js — THE GAME'S WORDS, EACH SAID ONCE (src/data/glossary.js names the rows; 02-architecture.md 8b.2 part 3).
//
// One pair a word, read by t('glossary.<id>') and t('glossary.<id>_tip'). The word is the label as the screen shows it. The tip is
// one or two short sentences, the way a player would tell a friend: plain words, no semicolons or dashes, American spelling. A
// number in a tip is a placeholder filled from its system's own row (glossary.js `vars`), so a retuned number never goes stale.
// The same pair is the hover tip, the line in a window's ?, and the Book's page: a word is explained once.
// ════════════════════════════════════════════════════════════════════════

export const GLOSSARY_TEXT = Object.freeze({
  /* hunting */
  depth: 'Depth',
  depth_tip: 'How deep your party is hunting. It climbs by itself while fights go well, and deeper pays more.',
  risk: 'Risk',
  risk_tip: 'How hard your party pushes before it backs off a Depth. Steady is set, and only Bold can die.',
  stamina: 'Stamina',
  stamina_tip: 'Your hunting time today, {free} hours or {premium} with Premium. When it runs out your heroes go to work in town.',
  hunting_block: 'Hunting block',
  hunting_block_tip: '{hours} more hours of stamina, bought with gold. Each one costs more than the last, up to {perDay} a day.',
  target: 'Target',
  target_tip: 'Which monster your hero hits first. Set the order in Hunt prep.',
  distance: 'Distance',
  distance_tip: 'How far your hero stays from its target. Turn Chase on and it runs right up instead.',
  dps: 'DPS',
  dps_tip: 'Damage per second. The party panel shows it for each hero.',
  hps: 'HPS',
  hps_tip: 'Healing per second. The party panel shows it for each hero.',
  party: 'Party',
  party_tip: 'Up to {size} heroes who hunt together. Some grounds are built for a party and hit too hard alone.',
  blessing: 'Blessing',
  blessing_tip: 'Cuts what a death costs you by {pct}%. It is free under Level {level}.',
  rare: 'Rare',
  rare_tip: 'A drop that hardly ever falls. Your Inner Flame makes them a little more likely.',

  /* your hero */
  level: 'Level',
  level_tip: 'Your hero\'s main number. It only goes up by killing monsters, and it has no top.',
  defense: 'Defense',
  defense_tip: 'Makes monsters miss you more. It trains while you get hit wearing armor.',
  roads: 'Talents',
  roads_tip: 'You get 1 point each Level from Level {level}, spent on the Roads map. A fork lets you pick 1 of 3.',
  vows: 'Vows',
  vows_tip: 'A big bonus when its condition is met, with a small cost all the time. Your first Vow opens at Level {level}.',
  temper: 'Temper',
  temper_tip: 'Ranks the smith puts on a gear slot, each one +1 item Level. Swap the piece and the ranks stay on the slot.',

  /* the hall and the town */
  inner_flame: 'Inner Flame',
  inner_flame_tip: 'Your company\'s luck, kept in the Great Hearth. Burn Remains to raise it, and a higher flame finds more Rares.',
  remains: 'Remains',
  remains_tip: 'Bones, claws and dust your heroes bring back. Burn them in the Great Hearth to feed your Inner Flame.',
  stoke: 'Stoke',
  stoke_tip: 'How full your heroes keep the flame by themselves. Remains no trade needs get burned up to that line.',
  storage: 'Storage',
  storage_tip: 'Your chest in town. Park stacks here to free up bag space.',
  town_work: 'Town work',
  town_work_tip: 'What your heroes do in town once their stamina runs out. A job makes goods and trains its skill.',
  tally: 'Tally',
  tally_tip: 'Tamsin\'s board of hunting tasks. Kill the count, then collect the gold.',
});
