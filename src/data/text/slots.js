// ════════════════════════════════════════════════════════════════════════
// src/data/text/slots.js — THE CHARACTERS SCREEN'S HERO-SLOT WORDS: the line over the roster (src/app/slot-offer.js).
//
// One row per sentence, read by t('slots.<key>'). All four hero slots are the account's from the start (Tyler
// 2026-11-21), so nothing here is a price or an offer.
// ════════════════════════════════════════════════════════════════════════

export const SLOTS_TEXT = Object.freeze({
  /* The line over the roster (labels, Tyler 2026-11-14). {most} how many heroes can play at once, {count} the empty slots. */
  /* the card's own words (src/app/character-list.js) */
  title: 'Characters',
  signed_in: 'Signed in as {email}.',
  unnamed: 'Unnamed hero',
  empty: 'Empty slot',
  level: 'Level {level}',
  name_hero: 'Name hero',
  create_hero: 'Create hero',
  loading: 'Loading characters…',
  /* the beta's doors while they are shut for the wipe (src/app/closed-notice.js). {time} the opening, in the player's zone */
  doors_soon: 'Doors open at {time}',
  doors_late: 'Opening any minute',
  doors_ready: 'Your account is ready',
  doors_shut: 'Not open yet',
  /* a read the server did not answer, or not yet */
  no_answer: 'No answer from the server. Trying again…',
  still_loading: 'Still loading. The server is slow to answer…',
  open_lost: 'No answer from the server, press Play again',
  play_one: 'Heroes at once: 1',
  play_up_to: 'Heroes at once: up to {most}',
  /* one hero: the rest come in one press (RECRUITS.atLevel), in the game's All characters */
  play_recruit: 'Heroes: {have} of {most} · Recruit more at Level {level}',
  play_recruit_now: 'Heroes: {have} of {most} · Recruit more in All characters',
  play_to_make: { one: 'Heroes at once: up to {most} · {count} more to create', other: 'Heroes at once: up to {most} · {count} more to create' },
});
