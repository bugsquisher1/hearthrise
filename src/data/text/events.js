// ════════════════════════════════════════════════════════════════════════
// src/data/text/events.js — THE LIVE EVENTS' TIME WORDS: when an event starts or ends, on the plate over the World
// (src/shell/widgets/event-plate.js) and on a ground's page and its Call out (src/shell/live-events-view.js).
//
// One row per label or sentence, read by t('events.<key>'). Each event's own words (its name, what it does) are its row in
// src/data/live-events.js WORDS, the one home of an event. {left} is how long until it starts or ends
// (src/render/format.js timeLeft: "2d 5h", "4h 12m"), never a clock time (owner, 2026-12-22).
// ════════════════════════════════════════════════════════════════════════

export const EVENTS_TEXT = Object.freeze({
  /* The plate's quiet second half, after the event's name or its chip. */
  plate_starts: 'starts in {left}',
  /* ...a ground weekend's, which says what it gives before it starts (played 2026-12-23: the day before, nothing did) */
  plate_starts_finds: '+{pct}% Rare Drop Chance, starts in {left}',
  plate_ends: 'ends in {left}',
  /* The second sentence of a ground's line for an event. */
  starts_in: 'Starts in {left}',
  ends_in: 'Ends in {left}',
  /* The Character sheet's event line, after its chip, when the event names grounds: "+25% Level XP in Millrace Sewer". */
  sheet_where: 'in {where}',
  /* A quiet weekend's plate (D-7 section 1.5, the Week card's line): what the calendar holds next and in how many days. */
  next_in: Object.freeze({ one: 'Next: {event} in 1 day', other: 'Next: {event} in {count} days' }),
  /* ...and beside it what it gives: {low} and {high} percent, {count} days long */
  next_gives: Object.freeze({ one: '+{low}–{high}% Level XP for 1 day', other: '+{low}–{high}% Level XP for {count} days' }),
  /* ...and beside a Game Master's event, whose size is known: {pct} percent, {count} days long */
  next_xp: Object.freeze({ one: '+{pct}% Level XP for 1 day', other: '+{pct}% Level XP for {count} days' }),
  /* ...and beside a ground weekend's name: {pct} percent, {count} days long */
  next_finds: Object.freeze({ one: '+{pct}% Rare Drop Chance for 1 day', other: '+{pct}% Rare Drop Chance for {count} days' }),
});
