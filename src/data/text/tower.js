// ════════════════════════════════════════════════════════════════════════
// src/data/text/tower.js — THE BURNING TOWER'S AND THE HEARTH CHEST'S WORDS (src/shell/windows/tower.js, tower-chest.js,
// src/shell/tower-words.js, the hunt bar and the end card).
//
// One row per label, read by t('tower.<key>'). LABELS, NOT SENTENCES (Tyler 2026-11-14, widened; 2026-11-16 on this window: "weird AI
// text"): everything outside the Story is a genre-standard label and value ("Best Floor: 50", "Key drop: every 10th floor", "Opened this
// week: 2 / 6"), never an explanation and never "you". The story is Tyler's, LOCKED (2026-11-14, "I like it for the lore / story"): the
// only sentences here; never reword it. Every number in a row is the server's (the `tower` section, a refusal's or an answer's own figures).
// The rows the town itself reads (the hunt bar, the alerts, a climb's end lines, the refusals) stand in ./town.js (TH-7).
// ════════════════════════════════════════════════════════════════════════

export const TOWER_TEXT = Object.freeze({
  /* The window's two tabs and its one link. */
  tab_climb: 'Climb',
  tab_chest: 'Chest',
  story_link: 'Story',
  story_hide: 'Hide',

  /* a record never set (Best Floor, and the Catacombs' Deepest Room): the game's empty mark, never the word None (2026-11-18 review) */
  best_none: '—',
  next_head: 'Next Key',
  /* the gold a hero's first clear of an early landing pays (src/data/tower.js TOWER_FIRST_GOLD), until the hero has it */
  first_gold: 'Floor {floor}: {gold} gp',
  climb_head: 'Climb',
  stat_xp: 'Kill XP',
  /* of what (audit 2026-11-18 A5: a bare "37.5%" never said): a kill pays this share of what the same kill pays on a hunt */
  xp_pct: '{pct}% of hunting',
  stat_death: 'Death penalty',
  stat_uses: 'Uses',
  uses_value: 'Stamina, supplies',
  stat_time: 'Time limit',
  time_value: '{floor} min per floor',
  stat_party: 'Party start',

  /* THE TOWER DRAWN (src/shell/tower-stage.js): a landing's metal, the picked start, the next key's landing. */
  metal_bronze: 'Bronze',
  metal_silver: 'Silver',
  metal_gold: 'Gold',
  metal_platinum: 'Platinum',
  stage_start: 'Start {floor}',
  stage_next: 'Next key',
  /* a hero's marker on the tower: the floor it stands on (its climb's, else its best), labelled (audit 2026-11-29 R-26: a bare "0" under
     each name); a hero with no floor yet stands on the ledge and says nothing */
  mark_floor: 'Floor {floor}',

  /* The story (LOCKED, Tyler 2026-11-14). Keeper Rowe, not Holly, greets you on the ledge (Tyler 2026-11-16 "Keeper Rowe is cool"; the exact
     words are lane/d-coherence-fixes E row, C8: Holly leads the First Flame and Havora's Hearth is neutral). */
  story_1: 'The Great Hearth has a chimney, and everybody in Havora calls it the Burning Tower. It goes up a lot farther on the inside than it does on the outside, and nobody\'s found the top.',
  story_2: 'For a few hundred years people brought their dead to the Hearth, and they\'d leave the dead person\'s sword or bow on the ledge, the way you\'d leave flowers. Nobody wanted to sell a dead man\'s sword, and nobody wanted to throw it out either. So the Keepers locked them all in one big chest on the ledge, with a different lock for the better ones, and hung the keys up inside the chimney. One key every ten floors, the good ones higher up, so no hearth-hand would get ideas.',
  story_3: 'Then the fire got into the chimney, and it\'s never gone out. That fire has eaten every bone anybody ever fed the Hearth, and it remembers all of them. Climb up there and it throws them at you, floor after floor. The old Keepers are still on the landings holding the keys, and they don\'t hand them over.',
  story_4: 'Here\'s the good part. It can\'t kill you. It\'s the Hearth\'s own fire, and the Hearth only takes the dead. The second you feel death coming for you, it spits you out. You land on the ledge smelling like smoke, no worse off, and Keeper Rowe tells you to mind the ash pile.',
  story_5: 'Keeper Rowe says any key you can reach is yours. Harry says he\'s hauled wood to that Hearth for years and never seen anybody carry a stick of it up there, so he\'d like to know what\'s burning.',

  /* THE CLIMB. */
  /* under the door's Level: what it is and when it opens, over the tower */
  locked: 'The Burning Tower opens at Level {level}. Climb its floors to win keys for the Hearth Chest.',
  start_head: 'Start Floor',
  week_resets: 'Week resets: {when}',
  run_now: '{name} is on floor {floor}.',
  run_ready: '{name} is entering at floor {floor}.',
  busy_start: 'Entering…',
  started: '{name} started the climb.',

  /* Why Enter is off, said before the press; the same words answer the server's refusal. */
  off_climbing: 'Already climbing',
  off_leader: 'Party leader only',
  off_pick: 'Pick a floor',
  off_no_start: 'No start floor available',
  /* The door's Level (2027-05-05-entry-gates.sql, Tyler 2026-11-18): the server's own numbers, the hero's and each seat's under it. */
  off_checking: 'Checking…',
  seat_level: '{name}: Level {level}',

  /* THE CHEST (the design's "one menu that shows all of it"). */
  keys_head: 'Keys',
  no_keys: 'You have no keys yet.',
  count: 'x{count}',
  /* a key slot's count, labelled (audit 2026-11-29 R-26: a bare "x0" under the metal named nothing) */
  key_held: 'Held: {count}',
  opens_left: 'Opens left',
  /* a family's keys on every hero and in Storage against the account's limit (hr_chest_family_held), beside a key slot's own "Held: 1",
     this hero's (qa-late-1211 b: "Held: 1" beside "Keys held 4 / 120" named no scope) */
  held_head: 'Keys held (all heroes)',
  of: '{count} / {max}',
  stoke_head: 'Stoke',
  stoke_none: 'None',
  stoke_x: 'x{count}',
  /* a stoke's price on its button, with its unit (audit 2026-11-18 A5: "150 / 350 / 600" named nothing) */
  stoke_cost: '{cost} Cinders',
  stoke_option: '{label}: {cost} Cinders',
  stoke_short: 'Not enough Cinders',
  off_cinders: 'You need {cost} Cinders for that, but you have {have}. Pick fewer stokes above.',
  chance_head: 'Chance',
  /* a key slot's base weapon chance (QA gate 2026-11-17: a bare "16%" said nothing) */
  weapon_chance: 'Weapon chance: {pct}',
  warm_head: 'Hearth\'s Warmth',
  times: 'x{times}',
  own: 'Equipped type ({family}): {pct}',
  inside: 'Contents: {list}',
  skill_plus: 'Weapon bonus: +{plus} combat skill',
  /* the Trait the key's weapon of the hero's equipped type always carries (lane/d-tower-chests: traits.js fixedOn), on the key's tip */
  own_trait: '{family} Trait: {trait}',
  plus: '+{plus}',
  /* THE SUPER-RARE OUTFIT (the Key Warden, 2027-04-27-tower-chest.sql hr_chest_outfits): its chance on the key's tip, its label in the loot */
  outfit_chance: '{name}: {pct}',
  /* THE CHEST'S SIGNATURES (1163-chest-signatures.sql): each one a key's lock finds, on its tip */
  signature_chance: '{name} (Signature): {pct}',
  super_rare: 'Super Rare',
  busy_open: 'Opening…',
  busy_stoke: 'Saving…',
  loot_head: 'Loot',
  opened_many: 'Keys used: {count}',

  /* THE END CARD of a climb (src/shell/tower-end-card.js, tower-words.js climbEnd): label rows, the run's words on the tower, its presses.
     A fall is "knocked out", the genre's word for a fall that costs nothing (QA pass 16 A: "Corwenna spat out" told a stranger nothing; the
     lore keeps the Hearth spitting climbers out). */
  end_key_count: '{key} x{count}',
  /* the end card's keys: what this climb earned, and the landings each kind came from (Andy 2026-11-19: 18 keys from one climb read as
     keys the chest gave back) */
  end_keys_head: 'Keys earned',
  end_key_floors: 'Floors {from} to {to}',
  end_new_best: 'New Best',
  end_old_best: 'Old best',
  end_start: 'Start',
  again_off: 'Open the Burning Tower and press Enter on the Climb tab.',
  end_open: 'Open chest',
  climb_again: 'Climb again',
});
