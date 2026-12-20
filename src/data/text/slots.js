// ════════════════════════════════════════════════════════════════════════
// src/data/text/slots.js — THE CHARACTERS SCREEN'S HERO-SLOT WORDS: the line over the roster (src/app/slot-offer.js).
//
// One row per sentence, read by t('slots.<key>'). All four hero slots are the account's from the start (Tyler
// 2026-11-21), so nothing here is a price or an offer.
// ════════════════════════════════════════════════════════════════════════

export const SLOTS_TEXT = Object.freeze({
  /* the card's own words (src/app/character-list.js) */
  title: 'Heroes',
  signed_in: 'Signed in as {email}.',
  unnamed: 'Unnamed hero',
  empty: 'Empty slot',
  level: 'Level {level}',
  name_hero: 'Name hero',
  create_hero: 'Create hero',
  loading: 'Loading heroes…',
  /* a read the server did not answer, or not yet */
  no_answer: 'No answer from the server. Trying again…',
  still_loading: 'Still loading. The server is slow to answer…',
  open_lost: 'No answer from the server, press Play again',
  /* a hero opened past the play limit (src/app/boot.js); {count} how many may play at once */
  play_full: { one: 'You can play 1 hero at a time. Close it first.', other: 'You can play {count} heroes at a time. Close one first.' },
  /* one hero: the rest come in one press (RECRUITS.atLevel), in the game's All characters */
  play_recruit: 'Heroes: {have} of {most} · Recruit more at Level {level}',
  play_recruit_now: 'Heroes: {have} of {most} · Recruit more in Heroes',
  /* the line over the roster while a slot stands empty ({count}); a full account has no line */
  play_to_make: { one: 'Room for 1 more hero', other: 'Room for {count} more heroes' },
});
