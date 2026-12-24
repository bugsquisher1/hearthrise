// src/data/text/link.js — PLAYER TEXT (lane/pt-br): whole sentences and their endings, read with t('link.…').
// PURE ESM. Data only. The Portuguese is src/data/text/pt-BR/link.js.
export const LINK_TEXT = Object.freeze({
  hero: 'Hero',
  a_member: 'A member',
  adventurer: 'Adventurer',
  a_hunt: 'a hunt',
  hunting_in: 'Hunting in {hunt}',
  not_read_yet: 'Not read yet',
  in_town_idle: 'Idle in {town}',
  idle: 'Idle',
  in_town: 'In town, {what}',
  /* the town activity by itself, as {what} above and as {doing} in "Back to {doing}" */
  training: 'training',
  tally: 'Tally',
  in: '{label} in {where}',
  done_tamsin_pays_for_tasks_a_day_so: 'Done. Tamsin pays for {perDay} tasks a day, so this one\'s paid {left}.',
  after_the_reset_in: 'after the reset in {left}',
  done_make_room_in_your_bag_for_what: 'Finished. Make room in your bag for Tamsin\'s reward.',
  /* a done task while hunting: the status, never a sentence about the player (iron play-test P1-4); the HUD drops the "Done. " */
  done_tamsin_pays_when_you_are_back_in: 'Finished. You get the reward when you return to town.',
  done_visit_tamsin_to_be_paid: 'Done. Visit Tamsin to be paid.',
  an_item: 'an {item}',
  a_item: 'a {item}',
  tomorrow: 'tomorrow',
});
