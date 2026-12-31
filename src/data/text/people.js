// ════════════════════════════════════════════════════════════════════════
// src/data/text/people.js — THE NAMES OF THE PEOPLE A PLAYER MEETS, ONE ROW EACH (the board's "2026-11-14 The Morrow Hills" §4).
//
// A name may change (Tyler 2026-11-14: "for now lets just call him Harry"), so every line that says one reads it from here, and no
// item, place or piece id spells it (src/data/factions.js validateFactions). Renaming a person is one edit.
// ════════════════════════════════════════════════════════════════════════

export const PEOPLE_TEXT = Object.freeze({
  /* The First Flame's hero. A hero joins that side through her. */
  hearth_hand: 'Ellie',
  /* The Last Ember's quartermaster. A hero joins that side through her. */
  venn: 'Quartermaster Venn',
  /* Ellie's teacher, the Keeper at the Great Hearth. Neutral. */
  rowe: 'Rowe',
  /* Venn's cart driver. */
  harry: 'Harry',

  /* What the two say in town when pressed (src/data/world/town/folk.js), in turn. Their words only (@sentence: NPC talk is lore). They
     stand there from a hero's first day: nothing of the road past Lord Krell, and nothing of either side. */
  say_hearth_hand_1: 'I do all the work here.',
  say_hearth_hand_2: '{harry}\'s on break again.',
  say_hearth_hand_3: 'I ate {harry}\'s lunch.',
  say_harry_1: 'I do all the work here.',
  say_harry_2: 'Don\'t tell {hearth_hand} I\'m on break.',
  say_harry_3: 'Someone ate my lunch.',

  /* The Copper Tankard's owner, on the street before it and behind its bar (src/shell/windows/havora-iron.js). */
  tavern_keeper: 'Kiara',
  tavern_keeper_role: 'Tavern Owner',
  say_tavern_keeper_1: 'I wouldn\'t have to do this if my husband would get off his ass.',
  say_tavern_keeper_2: 'What are you having?',
  say_tavern_keeper_3: 'Pay first. I know you.',
  say_tavern_keeper_4: 'I\'m not cleaning that up.',
});
