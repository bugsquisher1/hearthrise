// ════════════════════════════════════════════════════════════════════════
// src/data/text/events.js — THE LIVE EVENTS' TIME WORDS: when an event starts or ends, on the plate over the World
// (src/shell/widgets/event-plate.js) and on a ground's page and its Call out (src/shell/live-events-view.js).
//
// One row per label or sentence, read by t('events.<key>'). Each event's own words (its name, what it does) are its row in
// src/data/live-events.js WORDS, the one home of an event. {at} is a server instant in the player's own clock
// (src/render/format.js localWhen); {mins} the whole minutes left, rounded up.
// ════════════════════════════════════════════════════════════════════════

export const EVENTS_TEXT = Object.freeze({
  /* The plate's quiet second half, after the event's name or its chip. */
  plate_starts: 'starts {at}',
  plate_ends: 'ends {at}',
  plate_ends_in: 'ends in {mins} min',
  /* The second sentence of a ground's line for an event. */
  ends_at: 'Ends {at}',
  ends_in: 'Ends in {mins} min',
  /* The Character sheet's event line, after its chip, when the event names grounds: "+25% Level XP in Millrace Sewer". */
  sheet_where: 'in {where}',
  /* A quiet weekend's plate (D-7 section 1.5, the Week card's line): what the calendar holds next and in how many days. */
  next_in: Object.freeze({ one: 'Next: {event} in 1 day', other: 'Next: {event} in {count} days' }),
  /* ...and beside it what it gives: {low} and {high} percent, {count} days long */
  next_gives: Object.freeze({ one: '+{low}–{high}% Level XP for 1 day', other: '+{low}–{high}% Level XP for {count} days' }),
  /* ...and beside a ground weekend's name: {pct} percent, {count} days long */
  next_finds: Object.freeze({ one: '+{pct}% Rare Drop Chance for 1 day', other: '+{pct}% Rare Drop Chance for {count} days' }),
});
