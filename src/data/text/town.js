// ════════════════════════════════════════════════════════════════════════
// src/data/text/town.js — WHAT THE TOWN ITSELF SAYS OF A SURFACE WHOSE WORDS LOAD LATE (lane/town-perf-1217).
//
// Eleven surfaces' words come with the windows that read them (./late/<surface>.js), not with the town's first load. A row of such a
// surface that a module of the town's own load reads (an alert, the social strip, a window's loading line) stands here instead of in
// the surface's file; its id is the same ('farm.loading'). ./text-table.js holds these beside the town's own surfaces.
// tests/text-home.mjs TH-7 says which file a row belongs in.
// ════════════════════════════════════════════════════════════════════════

export const TOWN_TEXT = Object.freeze({
  catacomb: Object.freeze({
    bad_room: 'Room not available',
    /* THE HUNT BAR during a descent (display only: the live view's room and its clock, replaced by every server answer). */
    bar_room: 'Room {room}',
    bar_door: 'Room {room}, Keeper',
    /* A FALL IN THE CATACOMBS (session-modes.js `catacomb`: no death loss): Keeper Dunn carries the hero up, it never "died". One verb on every screen. */
    fell: '{name} was carried up',
    end_carried: 'Carried up, no XP lost',
    /* the same fall on its party's lines and panel (summary-model.js runFallWords) */
    seat_carried: 'Carried up',
    alert_carried: '{name}: carried up from the Catacombs · No XP lost',
    /* the same for the others it brought home (party-end-lines.js cameHomeLine) */
    alert_home: 'Party came home · {member} carried up · No XP lost',
    end_rooms: 'Rooms cleared: {rooms}',
  }),
  clan: Object.freeze({
    /* the alerts (src/shell/social-watch.js, 1127-clan-nudge.sql) */
    invite_alert: '{by} invited you to {name}',
    removed_alert: 'Removed from {name} by {by}',
    /* ── THE PRESENCE STRIP (MM-20), on a ground's page ── */
    strip_count: Object.freeze({ one: '1 other party is hunting {ground}', other: '{count} other parties are hunting {ground}' }),
    strip_none: 'No other party hunting {ground}',
    /* the viewer's own party is set on this ground (QA pass 4: a joiner read "No other party" beside its own party), counted with the rest */
    strip_own: Object.freeze({ one: 'Your party is at {ground}', other: '{count} parties are at {ground}, yours included' }),
    strip_party: '{name}, party of {size}',
    strip_tag: '[{tag}] {name}, party of {size}',
  }),
  farm: Object.freeze({
    loading: 'Loading the farm…',
  }),
  hearth: Object.freeze({
    burn: 'Burn',
  }),
  talents: Object.freeze({
    tab: 'Talents',
    /* the door while the map and its stylesheet load (src/shell/windows/talents.js) */
    loading: 'Loading the map…',
    /* the alert when Spend as suggested placed points (src/shell/talent-news.js): {hero}, {count}, {roads} the moves' names */
    auto_spent: Object.freeze({ one: '{hero}: {count} Talent point spent as suggested ({roads})', other: '{hero}: {count} Talent points spent as suggested ({roads})' }),
    /* ...the same lines of two or more heroes stand as one (src/data/alerts.js `merge`): {count} the heroes */
    auto_spent_heroes: 'Talent points spent as suggested for {count} heroes',
  }),
  tally: Object.freeze({
    follow: 'Auto-accept the party leader\'s choices',
    ask: '{who} took {task}. Take it too?',
    ask_someone: 'Your party',
    /* the cards of several own heroes for ONE take as one line (src/shell/tally-asks.js tallyAskText): {heroes} their names; Take answers each */
    ask_heroes: '{who} took {task}. Should {heroes} take it too?',
    /* why a hero can't take it yet, said once, naming the heroes it holds back: {why} in the refusal's own words */
    ask_why_heroes: '{heroes} can\'t take it yet. {why}',
    own_wait: '{who} took {task}. It goes to {heroes} on the next hunt.',
    own_full: '{who} took {task}. It goes to {heroes} when there is room.',
    /* the toast of her pay to two or more heroes at once, one line for the party (src/data/alerts.js merge): {count} heroes, {gold} the sum */
    paid_heroes: 'Tamsin paid {count} heroes for their tallies · {gold}',
  }),
  wiki: Object.freeze({
    loading: 'Loading the Book…',
  }),
});
