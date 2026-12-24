// ════════════════════════════════════════════════════════════════════════
// src/data/live-events.js — THE CALENDAR: TIMED WORLD EVENTS WRITTEN AS ROWS ON THE SERVER CLOCK (Tyler 2026-11-07 approved "live events
// from data"; the 28 day cycle and the Hearthrise are the designer's ruling D-7, docs/design/overhaul/review/06-designer-rulings-w1.md
// section 1, built by lane/c-social, FB-12).
//
// THE ONE HOME of every event: what a type may move (one permille dial, its range, how two live rows of it combine, what its scope names),
// when each event runs (an offset in days from CALENDAR_ANCHOR, its hours, how often it comes back, until when) and the words it says.
// tools/gen-live-events.mjs writes the server's catalogue from here (hr_live_event_types, hr_live_events, and the Hearthrise's fire rule
// hr_hearth_fire_rule from src/data/hearth.js) and its --check holds them equal. Nothing under src/core imports this file, so adding or
// moving an event never moves the edge: the settle reads the server's rows (hr_live_xp_windows) and the engine only multiplies by what it
// is handed (src/core/live-events.js).
//
// THE RULES (designer, binding): an event moves a permille of something the server already computes (Level XP a kill), never gold into
// a purse, never coin, skill XP or the death loss, and a drop only through a ground weekend's own dial: the chance of a Rare on the one
// ground it names (MM-42; Very Rares, Signatures and the Rare band's rows with them; never a Trophy, a key, a cache or plain loot). No event over +25% and never two at once (27-5). Two live rows of one
// dial combine by the type's `stack` and the type's `range` caps the result. A switch arms each type (hr_feature_switches: off, accounts,
// testers, everyone): an event is live for an account only when its window holds the server instant AND hr_feature_on(type switch,
// account). The curve and every balance guard are fit with no event (the sim never sets an event), so missing one costs nothing.
//
// THE CYCLE (D-7 section 1.1): 28 days, four weekends, each Friday 12:00 to Monday 12:00 UTC. Weekend 1 the Hearthrise, weekend 3 a
// world boss, weekend 2 a ground's own (MM-42: three grounds take turns, one a cycle), weekend 4 quiet until the arena season is built. Later systems take an empty slot and never
// move a live row. Open Halls is retired: Call out has cost no gold since 2026-11-20 (src/data/boss-calls.js), so it waived nothing.
//
// A HOLIDAY sits outside the cycle: `from` names its first instant instead of an offset. The server holds a window to 168 hours, so a longer one is
// rows that meet exactly, each after the first naming the one before it (`joins`). They read as one event: the client merges them
// (src/session/live-event-sections.js), and the generator marks the edges between them as already announced, so System says one start and one end.
// The steps for the next one: docs/how-to-add-a-live-event.md.
//
// THE HEARTHRISE'S SIZE is never typed here: `pm: 'fire'` says the server reads it from the Great Hearth's fire once, at the instant it
// lights (+10% on an empty fire, +3% a mark, +25% at five marks; src/data/hearth.js HEARTHRISE_FIRE). The catalogue stores the floor.
//
// THE WORDS: plain English, no semicolons, no dashes, no colon-joined clauses, XP is earned. `{pct}` is the dial as a percent (1250 reads
// 25), `{ground}` a ground weekend's ground by name, `{last}` the day and time a holiday is over (its last row's end), `{start}`, `{end}` and `{next}` are server instants. The client shows them in the player's local time; the System lines the server
// writes itself (start, end) name the time in UTC, since a chat line can't know the reader's clock.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

/* THE ANCHOR (D-7 section 1.2): one instant every row is an offset from, the first Friday 12:00 UTC at least 7 days after the release
   window applies. THE COORDINATOR SETS IT IN THE RELEASE COMMIT and regenerates the catalogue (node tools/gen-live-events.mjs): moving
   the calendar is one new generated file, never a hand edit of the server's rows. The value below is a placeholder Friday. */
export const CALENDAR_ANCHOR = '2027-01-01T12:00:00Z';

/* WHAT A TYPE MAY MOVE: one dial a type, a permille, its range, how two live rows of it combine, what its scope may name. A type with no
   dial (`dial: null`) moves no number: it only opens something on its window, and the generator takes one only when it names a boss. */
export const LIVE_EVENT_TYPES = Object.freeze({
  xp_bonus: Object.freeze({
    switch: 'event_xp_bonus',            // the hr_feature_switches row that arms it: off = nobody, then testers, then everyone
    dial: 'xpPm',                        // Level XP a kill, per hero (xp-share.js xpMultOf, at the kill's own combat time)
    range: Object.freeze([1100, 1250]),  // the Hearthrise's floor (+10%, CE-8) to the ruled ceiling (+25%, 27-5)
    stack: 'add',                        // two live rows add, then the range caps them (never two at once by the cycle)
    scope: 'grounds',                    // 'world' or ground ids
  }),
  /* A WORLD BOSS STANDS (D-7; FB-13 reads it): the window opens the boss room and moves no number. Its switch is FB-13's: off until the
     boss ships, so the calendar names him only once he can be fought. */
  world_boss: Object.freeze({
    switch: 'event_world_boss',
    dial: null,
    range: null,
    stack: null,
    scope: 'world',
  }),
  /* A GROUND WEEKEND (MM-42, the owner's yes of 2026-11-21): one ground's Rares come likelier for every hero hunting there: its Rares, its
     Very Rares, its Signatures and its Rare band's rows (src/core/hunt-rewards.js reads the dial by each kill's own time). It never stacks and never names more than one
     ground, and it moves no coin, no XP and no other drop. */
  ground_finds: Object.freeze({
    switch: 'event_ground_finds',
    dial: 'findPm',                      // the chance of a Rare a kill, per hero
    range: Object.freeze([1100, 1250]),  // the Hearthrise's own floor and the ruled ceiling (+25%, 27-5)
    stack: 'none',                       // one row on at a time; were two ever on, the larger holds and nothing adds
    scope: 'ground',                     // exactly one ground id
  }),
});

/* THE WORDS, one set an event. `name`, `start` and `end` are the server's too (the generated catalogue); the rest only the client reads
   (src/shell/live-events-view.js): `soon` and `on` the plate's tooltip, `chip` the plate, `hunts` a Hunts line, `page` the ground's page, `next` the same page in the week before it starts,
   `analyzer` the Analyzer's row. The designer's exact words (D-7 section 1.5, D-6 section 2.7). `start` and `end` are the SERVER'S
   announcer lines. */
export const WORDS = Object.freeze({
  hearthrise: Object.freeze({
    name: 'Hearthrise',
    soon: 'Hearthrise starts in {start}',
    on: '+{pct}% Level XP on every hunt. Ends in {end}.',
    chip: '+{pct}% Level XP',
    start: 'Hearthrise: +{pct}% Level XP until {end}',
    end: 'Hearthrise over. Next: {next}',
    hunts: '+{pct}% Level XP this weekend',
    page: '+{pct}% Level XP this weekend',
    analyzer: 'Event XP',   // a session's tally counts every event's in one number, so the row names none of them
  }),
  /* THE CHRISTMAS EVENT (Tyler 2026-12-24: "lets do a 25% level xp event", "all of this should end jan 1") */
  christmas: Object.freeze({
    name: 'Christmas Event',
    soon: 'Christmas Event starts in {start}',
    on: '+{pct}% Level XP on every hunt. Ends in {end}.',
    chip: '+{pct}% Level XP',
    start: 'Christmas Event: +{pct}% Level XP until {last}',
    end: 'Christmas Event ended',
    hunts: '+{pct}% Level XP',
    page: '+{pct}% Level XP',
    analyzer: 'Event XP',
  }),
  mossback: Object.freeze({
    name: 'Mossback',
    soon: 'Mossback comes to the Mill Pond in {start}',
    on: 'Mossback is at the Mill Pond. Leaves in {end}.',
    chip: 'Mossback',
    start: 'Mossback is at the Mill Pond until {end}',
    end: 'Mossback went back up the brook. Next: {next}',
  }),
  /* every ground weekend's, {ground} its own ground */
  ground_weekend: Object.freeze({
    name: '{ground} Weekend',
    soon: '+{pct}% Rare, Very Rare and Signature drop chance in {ground}. Starts in {start}.',
    on: '+{pct}% Rare, Very Rare and Signature drop chance in {ground}. Ends in {end}.',
    chip: '{ground}: +{pct}% Rare Drop Chance',
    start: '{ground} Weekend: +{pct}% Rare Drop Chance until {end}',
    end: '{ground} Weekend over',
    hunts: '+{pct}% Rare Drop Chance this weekend',
    page: '+{pct}% Rare Drop Chance this weekend',
    next: '+{pct}% Rare Drop Chance',
  }),
  /* AN EVENT A GAME MASTER MADE on the Events page (2060-gm-events.sql): {name} is the server's own, in the languages it was given */
  made_xp: Object.freeze({
    soon: '{name} starts in {start}',
    on: '+{pct}% Level XP on every hunt. Ends in {end}.',
    chip: '+{pct}% Level XP',
    hunts: '+{pct}% Level XP',
    page: '+{pct}% Level XP',
  }),
  made_finds: Object.freeze({
    soon: '+{pct}% Rare, Very Rare and Signature drop chance in {ground}. Starts in {start}.',
    on: '+{pct}% Rare, Very Rare and Signature drop chance in {ground}. Ends in {end}.',
    chip: '{ground}: +{pct}% Rare Drop Chance',
    hunts: '+{pct}% Rare Drop Chance',
    page: '+{pct}% Rare Drop Chance',
    next: '+{pct}% Rare Drop Chance',
  }),
});

/* WHEN THE PLATE SHOWS (display only, the mocks' decision, .claude/coordination/mocks/2026-11-10/SPEC.md §2): an event on now, or
   starting within `soonMs`; its last `endingMs` counts down. The server lists one cycle ahead (the Week card's "Next" line reads it), so
   the plate keeps to a day; with none on, what comes next shows from `nextDays` out and `nextLevel` up. None moves a number: every window is the server's. */
export const LIVE_EVENT_SHOWN = Object.freeze({ soonMs: 24 * 3600000, endingMs: 3600000, nextDays: 7, nextLevel: 10 });

/* THE SCHEDULE (D-7 section 1.2): a window starts `offsetDays` after CALENDAR_ANCHOR and lasts `hours`. With `everyDays` it starts again
   that many days after each start, until `until` (null: for good). Mossback stands from the anchor (his pool is sized by weekly active
   accounts with a floor, so he works on day one); the fire needs time to fill, so the first Hearthrise comes two weeks after him.
   THE GROUND WEEKENDS take the weekend between the two: Mosslight Glade, Bellstone Cut, Coppercap Warrens, one a cycle, each back every
   third (84 days). A fourth ground is a row at offset 91 and `everyDays` 112 on all four; the range allows at most 90, so it takes a new
   file of the server's CHECK too.
   CHRISTMAS runs through January 1, US Central, and ends as the square's tree comes down (src/data/world/season.js). Mossback's first weekend starts
   in its last 18 hours: he moves no number (`beside`), so Level XP stays at +25%. */
export const LIVE_EVENTS = Object.freeze({
  christmas: Object.freeze({ type: 'xp_bonus', pm: 1250, scope: 'world',
    from: '2026-12-25T06:00:00Z', hours: 96, everyDays: null, until: null, words: WORDS.christmas }),
  christmas_rest: Object.freeze({ type: 'xp_bonus', pm: 1250, scope: 'world', joins: 'christmas', beside: Object.freeze(['mossback']),
    from: '2026-12-29T06:00:00Z', hours: 96, everyDays: null, until: null, words: WORDS.christmas }),
  hearthrise: Object.freeze({ type: 'xp_bonus', pm: 'fire', scope: 'world',
    offsetDays: 14, hours: 72, everyDays: 28, until: null, words: WORDS.hearthrise }),
  mossback: Object.freeze({ type: 'world_boss', boss: 'mossback', scope: 'world',
    offsetDays: 0, hours: 72, everyDays: 28, until: null, words: WORDS.mossback }),
  glade_weekend: Object.freeze({ type: 'ground_finds', pm: 1250, scope: Object.freeze(['mosslight_glade']),
    offsetDays: 7, hours: 72, everyDays: 84, until: null, words: WORDS.ground_weekend }),
  bellstone_weekend: Object.freeze({ type: 'ground_finds', pm: 1250, scope: Object.freeze(['bellstone_cut']),
    offsetDays: 35, hours: 72, everyDays: 84, until: null, words: WORDS.ground_weekend }),
  warrens_weekend: Object.freeze({ type: 'ground_finds', pm: 1250, scope: Object.freeze(['coppercap_warrens']),
    offsetDays: 63, hours: 72, everyDays: 84, until: null, words: WORDS.ground_weekend }),
});

/** The UTC instant (ISO) a row's first window starts: a holiday's own `from`, else the anchor plus its offset in days. */
export function firstOf(row) {
  if (row.from) return new Date(row.from).toISOString();
  return new Date(Date.parse(CALENDAR_ANCHOR) + row.offsetDays * 86400000).toISOString();
}
