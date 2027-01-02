// ════════════════════════════════════════════════════════════════════════
// src/data/text/town.js — WHAT THE TOWN ITSELF SAYS OF A SURFACE WHOSE WORDS LOAD LATE (lane/town-perf-1217).
//
// The late surfaces' words come with the windows that read them (./late/<surface>.js), not with the town's first load. A row of such a
// surface that a module of the town's own load reads (an alert, the social strip, a window's loading line) stands here instead of in
// the surface's file; its id is the same ('farm.loading'). ./text-table.js holds these beside the town's own surfaces.
// tests/text-home.mjs TH-7 says which file a row belongs in.
// ════════════════════════════════════════════════════════════════════════

export const TOWN_TEXT = Object.freeze({
  /* an account being deleted, where the hero strip says so (src/app/iron/leaving.js) */
  annex: Object.freeze({
    ac_days: Object.freeze({ one: '{count} day', other: '{count} days' }),
    lv_when: 'Permanent Deletion',
    lv_in: 'In {time}',
    lv_date: 'Date',
    lv_so_far: 'Deleted So Far',
    lv_nothing: 'Nothing',
    lv_heroes: 'Heroes',
    lv_suspended: 'All suspended',
    lv_after: 'After Keep Account',
    lv_after_v: 'Every hero in town',
    lv_started: 'Started',
    lv_over: 'Recovery period over',
  }),
  catacomb: Object.freeze({
    bad_room: 'Room not available',
    /* THE HUNT BAR during a descent (display only: the live view's room and its clock, replaced by every server answer). */
    bar_room: 'Room {room}',
    bar_door: 'Room {room}, Keeper',
    /* A FALL IN THE CATACOMBS (session-modes.js `catacomb`: no death loss): Keeper Dunn carries the hero up, it never "died". One verb on every screen. */
    fell: '{name} was carried up',
    end_carried: 'Carried up, no XP lost',
    /* the same fall on its party's lines and panel (summary-model.js runFallWords) */
    seat_carried: 'Carried Up',
    alert_carried: '{name} was carried up from the Catacombs and lost no XP.',
    /* the same for the others it brought home (party-end-lines.js cameHomeLine) */
    alert_home: 'Your party returned to town. {member} was carried up from the Catacombs and lost no XP.',
    end_rooms: 'Rooms Cleared: {rooms}',
  }),
  clan: Object.freeze({
    /* the alerts (src/shell/social-watch.js, 1127-clan-nudge.sql) */
    invite_alert: '{by} invited you to {name}.',
    removed_alert: '{by} removed you from {name}.',
    /* 1572-clan-basics.sql: a request to join, its yes, and a leader who stopped playing */
    request_alert: '{by} asked to join {name}',
    requests_alert: Object.freeze({ one: '1 request to join {name}', other: '{count} requests to join {name}' }),
    accepted_alert: '{by} accepted the request to join {name}',
    claim_alert: 'The leader of {name} is absent. You can claim leadership.',
    /* ── THE PRESENCE STRIP (MM-20), on a ground's page ── */
    strip_count: Object.freeze({ one: '1 other party is hunting {ground}', other: '{count} other parties are hunting {ground}' }),
    /* the viewer's own party is set on this ground (QA pass 4: a joiner read "No other party" beside its own party), counted with the rest */
    strip_own: Object.freeze({ one: 'Party at {ground}', other: '{count} parties at {ground}, including this one' }),
    strip_party: '{name}, party of {size}',
    strip_tag: '[{tag}] {name}, party of {size}',
  }),
  crew: Object.freeze({
    /* a party's last death on a ground (windows/depth-limit.js) and every list of people */
    ago_m: '{n}m ago',
    ago_h: '{n}h ago',
    ago_d: '{n}d ago',
    ago_w: '{n}w ago',
  }),
  depth: Object.freeze({
    /* THE DEPTH LIMIT, which today's Hunts window draws too (windows/depth-limit.js, company-pane.js) */
    limit: 'Depth Limit',
    limit_tip: 'The deepest Depth your party can reach. Heroes can die only past Depth {safe}. When a hero dies, the hunt\'s Depth Limit drops to {drop} below that Depth.',
    higher_risk: 'Higher Death Risk',
    limit_range: 'Depth Limit: {min}–{max}',
    limit_less: 'Lower Depth Limit',
    limit_more: 'Raise Depth Limit',
    limit_now: 'Depth Limit {n} this hunt',
    limit_new: 'New ground: the limit starts at {n}',
    best_depth: 'Deepest Held',
    best_depth_tip: 'The deepest Depth every one of your heroes here has held in a fight.',
    last_death: 'Last Death',
    death_at: 'Depth {n}, {ago}',
    death_possible: 'Death Possible',
    no_deaths: 'No Deaths',
    at: 'Depth {n}',
  }),
  details: Object.freeze({
    why_town: 'Available in Town',
    /* a worn Signature that does not work, in an item's tooltip and on Character (windows/item-tip.js, iron-overview.js) */
    signature: 'Signature Effect',
    signature_off: 'Inactive',
  }),
  farm: Object.freeze({
    loading: 'Loading the farm…',
  }),
  hearth: Object.freeze({
    burn: 'Burn',
  }),
  market: Object.freeze({
    /* a market refusal and what can't be listed (src/shell/market-words.js, read by intent-words.js on every screen) */
    not_bought_by_the_shop_own_use_only: 'not bought by the shop, own use only',
    starting_kit: 'starting kit',
    gifts_and_trophies: 'gifts and trophies',
    premium_rewards: 'Premium rewards',
    these_cant_be_sold_to_other_players: 'These can\'t be sold to other players{whynot}',
    not_tradeable: 'not tradeable',
    stacks_here_cant_be_sold_to_other: Object.freeze({ one: 'Not Tradeable: {kept} Stack', other: 'Not Tradeable: {kept} Stacks' }),
    requires_level_or_a_bench_skill_at: 'Requires Level {minLevel} or a bench skill at {minSkill}',
    not_enough_left: 'Not enough left',
    below_the_shop_price: 'Below the shop price',
    below_the_shop_price_2: 'Below the shop price: {floor}{r}',
    above_the_highest_price: 'Above the highest price{whole}',
    storage_full_for_unsold_items_build: 'Storage has no room for unsold items. Build {name}.',
    the: 'the {name}',
    another_chest: 'another chest',
    max_listings: 'Max Listings: {limit}',
    daily_limit_listings_resets_at: 'You\'ve made all {limit} listings for today. Resets in {left}.',
    listing_fee_gold: 'Listing fee: {need} gp',
    need_gold_have: 'Need {need} gp, have {have}',
    there_arent_that_many_left_at_that: 'There aren\'t that many left at that price.',
    only_are_left_at_that_price: Object.freeze({ one: 'Only {available} is left at that price.', other: 'Only {available} are left at that price.' }),
    bag_full_send_it_to_storage: 'Your bag is full. Send the item to Storage.',
    each_word: ' each',
    /* another player's Wanted in the bag's and Storage's tips and on Dispatch's line (src/shell/market-demand.js) */
    want_tip_k: 'Wanted',
    want_tip: '{each} gp each',
    want_to_players: 'Sold {n} {item} to players for {gold}',
    want_to_players_many: Object.freeze({ one: 'Sold {n} stack to players for {gold}', other: 'Sold {n} stacks to players for {gold}' }),
    want_shop_would: 'The shop would have paid {gold}',
  }),
  phone: Object.freeze({
    /* a lesson about another hero: the four stand at the bottom here, where a computer has tabs at the top or a Party list */
    talents_hero: '{name} has Talent Points to spend. Select **{name}** at the bottom of the screen.',
    bar_hero: 'This party has a hero with one ability. Select **{name}** at the bottom of the screen to add a second.',
    gear_wear: '**{press}** puts it on your hero.',
  }),
  talents: Object.freeze({
    tab: 'Talents',
    /* the door while the map and its stylesheet load (src/shell/windows/talents.js) */
    loading: 'Loading the map…',
    /* the alert when Auto-Allocate placed points (src/shell/talent-news.js): {hero}, {count}, {roads} the Roads' names, `hearth` for points on the Hearth */
    hearth: 'The Hearth',
    auto_spent: Object.freeze({ one: '{hero}: Auto-Allocate spent {count} Talent Point ({roads}).', other: '{hero}: Auto-Allocate spent {count} Talent Points ({roads}).' }),
    /* ...the same lines of two or more heroes stand as one (src/data/alerts.js `merge`): {count} the heroes */
    auto_spent_heroes: 'Auto-Allocate spent Talent Points for {count} heroes.',
  }),
  tally: Object.freeze({
    follow: 'Auto-Accept Leader\'s Tasks',
    ask: '{who} accepted {task}. Accept it too?',
    ask_someone: 'A party member',
    /* the cards of several own heroes for ONE take as one line (src/shell/tally-asks.js tallyAskText): {heroes} their names; Take answers each */
    ask_heroes: '{who} accepted {task}. Accept it for {heroes} too?',
    /* why a hero can't take it yet, said once, naming the heroes it holds back: {why} in the refusal's own words */
    ask_why_heroes: '{heroes} can\'t accept it yet. {why}',
    own_wait: '{who} accepted {task}. {heroes} will get it on the next hunt.',
    own_full: '{who} accepted {task}. {heroes} will get it when a task slot is free.',
    /* the toast of her pay to two or more heroes at once, one line for the party (src/data/alerts.js merge): {count} heroes, {gold} the sum */
    paid_heroes: 'Tamsin paid {gold} to {count} heroes.',
    /* the same with the day's sealed caches among it: {caches} is caches_n, how many of the heroes got one */
    paid_heroes_cache: 'Tamsin paid {gold} and {caches} to {count} heroes.',
    caches_n: { one: '{count} Daily Cache', other: '{count} Daily Caches' },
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
    hold_hunting: Object.freeze({ one: '{list} is hunting.', other: '{list} are hunting.' }),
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
    off_no_key: 'Key not owned',
    before_idle: '{name}: {qty} {item}, not in use',
    /* ...and right after the press that used it, under its loot */
    off_last_key: 'Last key used',
    off_others: 'Key not owned. Keys on other heroes: {count}.',
    off_week: 'Weekly limit reached ({max})',
    /* The weapon families, as a label names them (gear-tiers.js WEAPON_FAMILIES keys; the crush family is "Hammer", Tyler 10-24). */
    family_sword: 'Sword',
    family_warhammer: 'Hammer',
    family_bow: 'Bow',
    family_staff: 'Staff',
    family_wand: 'Wand',
    family_grimoire: 'Grimoire',
    family_spirit_blades: 'Spirit Blades',
    family_scythe: 'Scythe',
    family_hatchets: 'Hatchets',
    family_crossbow: 'Crossbow',
    family_javelin: 'Javelin',
    /* THE HUNT BAR during a climb (display only: the live view's floor and the room's clock, replaced by every server answer). */
    bar_floor: 'Floor {floor}',
    bar_keeper: 'Floor {floor}, Keeper',
    bar_left: '{time} left',
    bar_keeper_tip: 'Keeper: {key}',
    /* a climb's end lines (src/shell/tower-words.js climbEnd) */
    end_best: '{floor} (+{plus})',
    end_cleared: 'Floors Cleared',
    end_climbed: '{from} to {to}',
    end_spat: 'Knocked out',
    /* what stopped a climb (playtest loop 10): the floor's monsters beside the hero */
    end_wall: 'The monsters on Floor {floor} are Level {level}, and {name} is Level {mine}. To climb higher, gain Levels or wear better gear.',
    end_ended: 'Ended',
    end_time: 'Floor time limit',
    end_member_out: 'Party member knocked out',
    end_xp: 'XP Lost',
    end_withheld: 'Key limit reached',
    end_not_dropped: '{count} not dropped',
    /* the gold a first climb past a landing paid (1375-tower-first-gold.sql) */
    end_first: 'First-Clear Reward',
    gold: '{gold} gp',
    /* the climb's place on the board (the section's last.board): "Rank: #12 (+3)", "Passed: <the best-placed hero it passed>" */
    end_rank_up: '{rank} (+{plus})',
    end_passed: 'Passed',
    /* "What happened" on a climb's card and in its Just now (death-explain.js words): a Tower fall costs nothing, so it never says "died". */
    fell: '{name} was knocked out',
    fell_blow: 'The last blow',
    alert_spat: '{name} was knocked out in the Burning Tower and lost no XP.',
    /* the same fall for the others it brought home (party-end-lines.js cameHomeLine) */
    alert_home: 'Your party returned to town. {member} was knocked out and lost no XP.',
  }),
  sheet: Object.freeze({
    max_health: 'Max Health',
    max_mana: 'Max Mana',
    critical_chance: 'Critical Chance',
  }),
});
