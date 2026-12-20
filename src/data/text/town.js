// ════════════════════════════════════════════════════════════════════════
// src/data/text/town.js — WHAT THE TOWN ITSELF SAYS OF A SURFACE WHOSE WORDS LOAD LATE (lane/town-perf-1217).
//
// Twelve surfaces' words come with the windows that read them (./late/<surface>.js), not with the town's first load. A row of such a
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
    alert_carried: '{name} was carried up from the Catacombs and lost no XP.',
    /* the same for the others it brought home (party-end-lines.js cameHomeLine) */
    alert_home: 'Your party came home. {member} was carried up and lost no XP.',
    end_rooms: 'Rooms cleared: {rooms}',
  }),
  clan: Object.freeze({
    /* the alerts (src/shell/social-watch.js, 1127-clan-nudge.sql) */
    invite_alert: '{by} invited you to {name}',
    removed_alert: '{by} removed you from {name}',
    /* ── THE PRESENCE STRIP (MM-20), on a ground's page ── */
    strip_count: Object.freeze({ one: '1 other party is hunting {ground}', other: '{count} other parties are hunting {ground}' }),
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
    /* the alert when the hero's way placed points (src/shell/talent-news.js): {hero}, {count}, {roads} the moves' names */
    auto_spent: Object.freeze({ one: '{hero}: {count} Talent point spent ({roads})', other: '{hero}: {count} Talent points spent ({roads})' }),
    /* ...the same lines of two or more heroes stand as one (src/data/alerts.js `merge`): {count} the heroes */
    auto_spent_heroes: 'Talent points spent for {count} heroes',
  }),
  tally: Object.freeze({
    follow: 'Auto-accept the party leader\'s Tally tasks',
    ask: '{who} took {task}. Take it too?',
    ask_someone: 'Your party',
    /* the cards of several own heroes for ONE take as one line (src/shell/tally-asks.js tallyAskText): {heroes} their names; Take answers each */
    ask_heroes: '{who} took {task}. Should {heroes} take it too?',
    /* why a hero can't take it yet, said once, naming the heroes it holds back: {why} in the refusal's own words */
    ask_why_heroes: '{heroes} can\'t take it yet. {why}',
    own_wait: '{who} took {task}. It goes to {heroes} on the next hunt.',
    own_full: '{who} took {task}. It goes to {heroes} when there is room.',
    /* the toast of her pay to two or more heroes at once, one line for the party (src/data/alerts.js merge): {count} heroes, {gold} the sum */
    paid_heroes: 'Tamsin paid {count} heroes {gold} for their tallies',
  }),
  wiki: Object.freeze({
    loading: 'Loading the Book…',
  }),
  tower: Object.freeze({
    /* every value is the server's */
    best_head: 'Best Floor',
    rank: 'Rank',
    rank_n: '#{rank}',
    /* past the board's depth (the server's `over`, 1,000): the genre's "#1,000+" */
    rank_over: '#{rank}+',
    none: 'None',
    /* The Havora window's Hearth tab: the Tower's second door (a button, no line). */
    havora_open: 'Burning Tower',
    start_floor: 'Floor {floor}',
    off_hunting: 'Not available while hunting',
    off_party_hunting: 'Party member still hunting',
    bad_floor: 'Floor not available',
    off_level: 'Requires Level {level}',
    refused_seat_level: '{name} is Level {level}, and this requires Level {need}.',
    not_ready: 'Not available yet',
    loot_item: '{item} x{count}',
    /* KEY FAMILIES (Tyler 2026-11-16): the cap is chests OPENED a week per hero per family, and a family's held keys have a limit. Both
       numbers and the family's name are the server's (src/session/tower-sections.js familyOf, hr_chest_section's families). */
    key_family: '{name} Keys',
    /* Why Use is off (the screen's own knowledge of the server's numbers; the server still judges). */
    off_no_key: 'You don\'t have this key',
    /* ...and right after the press that used it, under its loot */
    off_last_key: 'That was your last key',
    off_others: 'This hero has no more keys. Your other heroes hold {count}.',
    before_idle: '{name} has {qty} {item} in the bag but none on the action bar, so {name} won\'t eat any.',
    off_week: 'Weekly limit reached ({max})',
    /* The weapon families, as a label names them (gear-tiers.js WEAPON_FAMILIES keys; the crush family is "Hammer", Tyler 10-24). */
    family_sword: 'Sword',
    family_warhammer: 'Hammer',
    family_bow: 'Bow',
    family_staff: 'Staff',
    family_wand: 'Wand',
    family_hatchets: 'Hatchets',
    family_crossbow: 'Crossbow',
    /* THE HUNT BAR during a climb (display only: the live view's floor and the room's clock, replaced by every server answer). */
    bar_floor: 'Floor {floor}',
    bar_keeper: 'Floor {floor}, Keeper',
    bar_left: '{time} left',
    bar_keeper_tip: 'Keeper: {key}',
    /* a climb's end lines (src/shell/tower-words.js climbEnd) */
    end_best: '{floor} (+{plus})',
    end_cleared: 'Floors cleared',
    end_climbed: '{from} to {to}',
    end_spat: 'Knocked out',
    /* what stopped a climb (playtest loop 10): the floor's monsters beside the hero */
    end_wall: 'The monsters on Floor {floor} are Level {level}, and {name} is Level {mine}. To climb higher, gain Levels or wear better gear.',
    end_ended: 'Ended',
    end_time: 'Floor time limit',
    end_member_out: 'Party member knocked out',
    end_xp: 'XP lost',
    end_withheld: 'Key limit reached',
    end_not_dropped: '{count} not dropped',
    /* the gold a first climb past a landing paid (1375-tower-first-gold.sql) */
    end_first: 'First-clear reward',
    gold: '{gold} gp',
    /* the climb's place on the board (the section's last.board): "Rank: #12 (+3)", "Passed: <the best-placed hero it passed>" */
    end_rank_up: '{rank} (+{plus})',
    end_passed: 'Passed',
    /* "What happened" on a climb's card and in its Just now (death-explain.js words): a Tower fall costs nothing, so it never says "died". */
    fell: '{name} was knocked out',
    fell_blow: 'The last blow',
    alert_spat: '{name} was knocked out in the Burning Tower and lost no XP.',
    /* the same fall for the others it brought home (party-end-lines.js cameHomeLine) */
    alert_home: 'Your party came home. {member} was knocked out and lost no XP.',
  }),
});
