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
  say_hearth_hand_1: 'Careful of the sparks. They like new boots.',
  say_hearth_hand_2: 'This fire has never gone out. It won\'t on my watch.',
  say_hearth_hand_3: 'Cold? Stand closer. There\'s room.',
  say_harry_1: 'Half the wood in that fire came off my cart.',
  say_harry_2: '{hearth_hand} says I stack it wrong. The fire never complains.',
  say_harry_3: 'Heading out? Come back safe.',
});
