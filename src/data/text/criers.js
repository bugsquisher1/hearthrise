// ════════════════════════════════════════════════════════════════════════
// src/data/text/criers.js — WHAT THE TOWN CRIERS CALL OUT (src/data/town-criers.js).
//
// Two rows per line, read by t('criers.say_<id>') and t('criers.go_<id>'):
// `say_` is one person talking to the hero in Global chat about something the
// hero hasn't done yet, or a pointer about the game they may not know; `go_` is the short link under it that opens the place
// (src/shell/goto.js). {label} and {ground} are Tamsin's own task (never its count:
// a line stays in the chat while the count moves on); every other number is its own
// system's row (src/shell/town-criers.js NUMBERS), never typed here. A pointer says only what the game does now: check the code before adding one.
// ════════════════════════════════════════════════════════════════════════

export const CRIERS_TEXT = Object.freeze({
  /* the Town Crier at the gate */
  say_gate: 'Hunts leave from the gate. A hunt runs on its own, watched or not.',
  go_gate: 'Open Hunts',
  say_blessing: 'Dying costs you XP. Each Blessing cuts that loss by {cut}%. The Shop sells them under Services.',
  go_blessing: 'Open Services',
  say_storage: 'Bag getting full? Storage holds the rest, and every hero on your account can take from it.',
  go_storage: 'Open Storage',
  /* the smith at the forges */
  say_temper: 'That gear of yours isn\'t tempered. Bring it to me under Services at the Shop and I\'ll make it hit harder and hold up better.',
  go_temper: 'Open Services',
  /* Tamsin Reeve at her board */
  say_board: 'Click on my board and see what I need help with. The jobs pay gold, and some pay armor.',
  go_board: 'Open my board',
  say_owe: 'You still have a task of mine open: {label}. Try {ground}.',
  go_owe: 'Open {ground}',
  /* the crier's pointers */
  say_bless_free: 'Blessings are free until Level {bless_level}. Hold one and a death costs {cut}% less.',
  go_bless_free: 'Open Services',
  say_away: 'Hunts keep running with the game closed, until stamina or supplies run out.',
  go_away: 'Open Hunts',
  say_stamina: 'Out of a hunt, stamina comes back as fast as hunting spends it, even offline. Town jobs use none.',
  go_stamina: 'Open Work',
  say_slots: 'The Action Bar is checked from left to right. Put what matters most in the first slot.',
  go_slots: 'Open the Book',
  say_own_food: 'Every bite of store food costs gold during a hunt. Food from your Storage is eaten first, for free.',
  go_own_food: 'Open Work',
  say_bold: 'Rares turn up {finds}% more often past Depth 20. Past Depth 25, heroes can die.',
  go_bold: 'Open Hunts',
  say_weakest: 'One struggling hero keeps the whole party from going deeper. Give that hero the next upgrade.',
  go_weakest: 'Open Inventory',
  say_one_home: 'One hero can leave a hunt and cook in town while the rest of the party fights on.',
  go_one_home: 'Open Work',
  say_after: 'A hero can go straight back to work when stamina runs out. Look for Completion Settings before the hunt.',
  go_after: 'Open Hunts',
  say_friend: 'Hunt with a friend\'s heroes and every kill pays {coop}% more Level XP.',
  go_friend: 'Open Party',
  say_early: 'Heroes near a ground\'s lowest Level earn bonus XP and gold there.',
  go_early: 'Open Hunts',
  say_familiar: 'A deep hunt on an easier ground can pay more than a struggle on a harder one. Compare the XP per hour.',
  go_familiar: 'Open Hunts',
  say_swap: 'There are no classes here. Change a hero\'s weapon in town and the role changes with it.',
  go_swap: 'Open Inventory',
  say_auto_talents: 'Turn on Auto-Allocate Points and Talent Points spend themselves, even offline.',
  go_auto_talents: 'Open Talents',
  say_free_talents: 'Talents can be reset for free until Level {talent_level}. A good time to try every build.',
  go_free_talents: 'Open Talents',
  say_no_rare: 'No Rare lately? The chance climbs until one drops, then starts over.',
  go_no_rare: 'Open Hunts',
  say_remains: 'Don\'t sell every bone. Burned at the Great Hearth, they give all your heroes more luck with rare drops.',
  go_remains: 'Open the Hearth',
  say_fuel: 'Throw a Rat King\'s Knot on the Great Hearth and the fire burns blue for a minute. Everyone in town sees it.',
  go_fuel: 'Open the Hearth',
  say_crops: 'A watered crop grows twice as fast for {hours} hours. Crops keep growing while you hunt or sleep.',
  go_crops: 'Open the Farm',
  say_from_storage: 'Town jobs take materials straight from Storage. There\'s no need to carry them.',
  go_from_storage: 'Open Work',
  say_chests: 'Storage too small? Build a chest in the House and it holds more.',
  go_chests: 'Open House',
  say_yard: 'The Training Yard raises one combat skill for as long as the gold lasts, even offline.',
  go_yard: 'Open Training',
  say_tower: 'Lose a fight in the Burning Tower and you keep all your XP. Every tenth floor up to 100 pays gold the first time.',
  go_tower: 'Open the Tower',
  /* the smith's */
  say_defense: 'Defense only rises while a hero wears armor and takes hits. Bare skin learns nothing.',
  go_defense: 'Open Inventory',
  say_spare: 'Sell Spare Gear clears out weak gear and extra copies, and keeps one of each piece a hero can use. Rares are never sold.',
  go_spare: 'Open the Shop',
  say_loot_rule: 'Mark an item Sell or Deposit once. From then on, one press in town clears it out of the bag.',
  go_loot_rule: 'Open Inventory',
  say_carry: 'Better gear, but the old Rare has the Trait you want? Carry Over moves it to a plain piece. The old one is destroyed.',
  go_carry: 'Open Inventory',
  say_slot_ranks: 'Tempering stays on the slot, not on the sword. Swap in another of the same tier and it still counts.',
  go_slot_ranks: 'Open Services',
  /* Tamsin's */
  say_weak_to: 'Look a creature up before you fight it. The Book says which weapon hurts it most.',
  go_weak_to: 'Open the Book',
  say_shooters: 'Archers aim at whoever stands farthest back. Remember that when you set Distance.',
  go_shooters: 'Open Hunts',
  say_challenge: 'Something chewing on your healer? Challenge pulls monsters onto the hero with the shield.',
  go_challenge: 'Open the Book',
  say_call_out: 'Beat the Rat King {wins} times and you can call him out: no long walk and less stamina. He drops loot, but no XP or gold.',
  go_call_out: 'Open The Sewer',
  say_menders: 'Some monsters heal the others. Kill those first or the fight never ends.',
  go_menders: 'Open Hunts',
});
