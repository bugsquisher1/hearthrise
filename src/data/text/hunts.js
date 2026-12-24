// ════════════════════════════════════════════════════════════════════════
// src/data/text/hunts.js — THE HUNTS LIST'S WORDS: a ground's band, packs, Risk,
// who may come, the advice and the warnings (src/shell/hunt-list.js).
//
// One row per label, read by t('hunts.<key>'). LABELS, NOT SENTENCES (Tyler 2026-11-14: "Recommended: 4+ players" is
// "Perfect. Now do it like that for everything outside of actual lore"): a fact, warning or hint here is the short form
// players know from MMOs, no period. A line built from several labels puts each on its own line (hunt-list.js joins
// with a line break).
// ════════════════════════════════════════════════════════════════════════

export const HUNTS_TEXT = Object.freeze({
  /* the Tally widget's folded title when every held task is done (src/shell/widgets/tally-hud.js) */
  tally_done: 'Done',
  /* Who lives here: one note under the line names each area caster's spells (src/shell/windows/hunt-detail.js), so no card grows a line. */
  casts: 'Abilities: {list}',
  cast_by: '{spell} ({names})',
  /* a keyed hall's tips: the party it would take, each role from that hero's kit (boss-hall-pane.js tipLines) */
  hall_your_party: 'Party: {roles}',
  hall_recommended: 'Recommended: {who}',
  /* A BOSS ROOM'S OWN RISK PICK (src/shell/windows/room-risk.js riskHtml), named apart from the ground's Risk under Enter (fast-forward round 3,
     pass H: Krell's Hold showed two rows both called Risk, the hall's first; Bold pressed there left the ground on Steady) */
  hall_risk: 'Hall risk',
  call_risk: 'Boss risk',
  /* "Bring your heroes" empty because this account's other heroes sit in a party this one is not in (audit 2026-11-15 F23):
     who, whose party, and the way out. {names} is a list ("Corwen, Ilsa and Maren"); {count} how many it names. Labels (Tyler 2026-11-14). */
  party_others_in: {
    one: '{names} is in {leader}\'s party. Switch to that hero and press Leave Party.',
    other: '{names} are in {leader}\'s party. Switch to each one and press Leave Party.',
  },
  party_others_in_a: {
    one: '{names} is in another party. Switch to that hero and press Leave Party.',
    other: '{names} are in another party. Switch to each one and press Leave Party.',
  },
  /* A ground where a hero alone spends more on food than the hunt pays (supplies.js healerWanted, measured): said under the ground's
     name to a party with no Healer. A warning, never a gate. {monster} is the ground's hardest hitter. The party_size shape. */
  wants_healer: 'Recommended: Healer ({monster} hits too hard for food)',

  /* How crowded a ground is. {size} is a count or pack_range. */
  pack_range: '{min}–{max}',
  packs: { one: '{count} pack of {size}, respawn {secs}s', other: '{count} packs of {size}, respawn {secs}s' },
  packs_boss: { one: '{count} pack of {size} + boss, respawn {secs}s', other: '{count} packs of {size} + boss, respawn {secs}s' },

  /* The band, and a ground above the hero. */
  band: 'Levels {lo}–{hi}',
  band_you: 'Levels {lo}–{hi} (hero: {level})',
  /* Three lines (Tyler 2026-11-14): "{n} Levels under" / "Higher risk, better loot" / "Death: −6% Level XP" */
  above_level: 'Higher risk, better loot',
  far_above_level: 'Much higher risk, better loot',
  /* on Careful and Steady nobody dies; under the entry a hero whose gear and skill are far behind lands weaker blows and heals (src/core/hunt/amount.js underEntrySteps) */
  above_level_safe: 'Fewer kills, better loot',
  far_above_safe: 'Few kills, little XP or gold',
  /* further under, where the store bill passes the pay (hunt-list.js LOSES_GOLD_UNDER, measured) */
  far_may_lose: 'Few kills, can lose gold',
  far_loses_gold: 'Few kills, loses gold',
  /* under what, said (QA pass 16 A: "4 Levels under · Fewer kills, better loot" named nothing), the death popup's own words (death.js why_under) */
  range_under: { one: '{count} Level under this ground', other: '{count} Levels under this ground' },
  range_die: 'Death: −{loss}% Level XP',
  /* the same, with Blessings on: the share a death would really take, the server's held cut (hr_blessing_view permille) */
  range_die_blessed: 'Death: −{loss}% Level XP (with Blessings)',
  /* the same in the hero's own XP (QA pass 2), the unit the death notice uses; "about": the XP earned before a death raises it (QA pass 4) */
  range_die_none: 'Death: No Level XP to lose',
  range_die_xp: 'Death: about −{xp} Level XP + skill XP',
  range_die_xp_blessed: 'Death: about −{xp} Level XP + skill XP (with Blessings)',
  /* the same for another own hero of the party walking into a boss room (src/shell/room-death.js) */
  seat_die: 'Death, {name}: about −{xp} Level XP + skill XP',
  seat_die_blessed: 'Death, {name}: about −{xp} Level XP + skill XP (with Blessings)',
  seat_die_none: 'Death, {name}: No Level XP to lose',
  /* a called room or a keyed hall on its Risk (BR-1, 12-targets 15.2 part 7): {pct} the stance's own line, {tank} the holding tank's
     (danger.js HOLDER: QA pass 12, a Steady four won with its tank at 22% under 'Falls back under 25% health'); Bold never falls back */
  room_die: 'Death: Possible',
  room_safe: 'Retreat: Below {pct}% Health (Tank {tank}%)',
  room_leader: 'Death: Bold Only',
  room_warned: 'Party warned',
  /* a seat in the danger lines (under the floor, Bold's floor): 'Brennick (5)' */
  seat_lv: '{name} ({level})',
  seats_under_safe: { one: 'Under Level {level}: {who}', other: 'Under Level {level}: {who}' },
  seats_under: { one: 'Under Level {level} (death risk): {who}', other: 'Under Level {level} (death risk): {who}' },
  share_you: 'Level XP share: {pct}% (far under Level {top})',
  share_seat: '{name}\'s Level XP share: {pct}% (far under Level {top})',

  levels_range: 'Levels {lo}–{hi}',
  tag_right_level: 'Recommended',
  tag_next_step: 'Better Gear',

  /* This hero's bests. */
  best_rate: '{xp} Level XP/h, {gold} Profit/h',
  best: 'Best: {rate}',
  best_line: 'Best {xp} Level XP/h',
  /* what the ground pays the company at today's Level, in the record's place on the list (hunt-list.js bestLine) */

  /* the line the far grounds wait behind (hunts.js foldRows): {level} the lowest first Level among them */
  far_more: { one: '{count} more ground from Level {level}', other: '{count} more grounds from Level {level}' },
  far_hide: { one: 'Hide {count} ground from Level {level}', other: 'Hide {count} grounds from Level {level}' },
  /* ...and the outgrown, behind their own line (?ui=iron, hunt-fold.js pastWords) */
  past_more: 'Show Outgrown Grounds ({count})',
  past_hide: 'Hide Outgrown Grounds',

  /* Where the hero stands, and who may come. */
  /* the three the map's legend says too (hunt-list.js fitWords): far above keeps its own tone, and every ground under the hero is Outgrown, a
     ground whose hunt ends at a Level this hero stands at (hunt-grounds.js endsAtLevel: the Mill Cellar's 5) too, which the server refuses */
  fit_in: 'In Range',
  fit_outgrown: 'Outgrown',
  heroes_up_to: 'Heroes: 1–{max}',
  heroes_one: 'Heroes: 1',

  /* THE WINDOW (src/shell/windows/hunts.js, hunt-detail.js): heads, the lead line, presses and answers. {ground} a hunt's name. */
  win_list: 'Hunts',
  win_page: 'Selected Hunt',
  head_packs: 'Packs',
  head_lives: 'Enemies',
  head_drops: 'Drops',
  head_mats: 'Loot',
  /* THE PAGE IN TABS (?ui=iron, hunt-detail.js ironPageHtml): the tabs, and the Loot tab's two heads (no head repeats its tab) */
  tab_overview: 'Overview',
  tab_creatures: 'Creatures',
  /* the ground's creatures in one line, and a worn imbuement on the Preparation tab (src/shell/imbue-hints.js) */
  foes_most: 'Mostly {kinds}.',
  foes_deal: 'Deals {types} damage.',
  imbue_idle: '{left}, does nothing here',
  tab_loot: 'Loot',
  tab_prepare: 'Preparation',
  head_gear: 'Equipment',
  head_materials: 'Materials',
  /* the loot rows past the first few (hunt-detail.js LOOT_SHOWN): {count} more, the press that lists them */
  loot_more: { one: '+{count} more', other: '+{count} more' },
  head_rares: 'Rare Drops',
  head_best: 'Personal Best',
  head_go_as: 'Go as',
  ir_go_as: 'Loadout',
  edit_loadouts: 'Edit Loadouts',
  /* THE COMPANY'S PLAN ON A GROUND (src/shell/windows/company-pane.js, 1051-company-start.sql) */
  plan_here: 'Set as Next Hunt',
  /* the press once set, pressed (company-pane.js patchPlan); what each does is its tooltip: "Set as next hunt" never said that nothing starts (2026-12-18) */
  plan_is: '✓ Next Hunt',
  plan_tip: 'Sets the next hunt. Press Continue to start it.',
  ir_plan_tip: 'Sets the next hunt. Start it with "Continue" in the Hunt Report.',
  plan_clear_tip: 'Clear Next Hunt',
  /* nothing starts a hunt by itself, a job's end included (Tyler 27-1: one press, no hunt without one); QA pass 16 set it while a job ran
     and waited for it to start */
  plan_saved: 'Next hunt: {ground}. Press Continue to start it.',
  ir_plan_saved: 'Next hunt: {ground}. Start it with "Continue" in the Hunt Report.',
  /* ...set while the hero trains */
  plan_train_saved: 'Next hunt: {ground}. Stop training, then start it.',
  plan_train_tip: 'Sets the next hunt. Stop training, then start it.',
  plan_undone: 'Next hunt: same as last',
  setup_saved: 'Setup set to {ground}',
  head_before: 'Before Entering',
  head_party: 'Party',
  rares_per: 'chance per kill of its creature',
  per_kill_alone: 'chance per kill, solo',
  per_kill_party: 'chance per kill for each hero, party of {n}',
  level_band: 'Levels {lo}–{hi}',
  /* the Traits a Rare found on this ground may carry (src/render/source-names.js groundTraits, the server's own cells), said as what they are:
     a list of bare Trait names told a first-hour player nothing (2026-12-18). The word Trait itself is explained in the window's ? (glossary.js) */
  traits_line: 'Rare and Very Rare gear found here has one of these bonuses: {names}.',
  /* the lead line over the list */
  lead_hunting: 'You\'re hunting {ground}. Leave to pick another hunt.',
  lead_leaving: 'Leaving {ground}',
  lead_party_out: 'You\'re hunting {ground}. Pick a ground to move your party there.',
  lead_rejoin: 'Your party is hunting {ground}. Rejoin to go back.',
  /* a hero new to the party, that never went (hunts.js rejoinWord) */
  lead_join: 'Your party is hunting {ground}. Join to hunt with them.',
  lead_room: 'Your party is in {ground}. You can\'t get in until the fight ends.',
  rejoin: 'Rejoin',
  join: 'Join',
  /* R-12: own heroes in no party that Enter alone would leave behind */
  alone_left: 'Not in your party: {names}.',
  bring_enter: 'Bring All and Enter',
  bring_enter_one: 'Bring {name} and Enter',
  enter_alone: 'Enter Alone',
  /* Bold at the ground's floor Level: a death takes some total XP, so it CAN take the Level, under the floor (levelDeathLoss) */
  bold_floor: 'Bold: a death can drop a hero below Level {level}: {who}',
  bold_floor_you: 'Bold: a death can drop the hero below Level {level}',
  lead_follower: 'Your party leader picks the hunt.',
  lead_party: 'Pick a hunt, then press Enter with Party.',
  /* @sentence: the first line a new player reads in the window; it teaches the loop */
  lead_solo: 'Pick a hunt, then press Enter.',
  off_follower: '{leader} leads the party and picks the hunt.',
  /* the leader home while its party hunts on (QA pass 10 F13): no other ground starts till every seat is in */
  off_party_out: 'Your party is still hunting {ground}.',
  /* THE LEADER MOVES THE PARTY (src/shell/party-move.js, newcomer audit 2026-12-11): one press brings every own hero home, then the party goes */
  move_here: 'Move Party Here',
  move_risk: 'Restart on {stance}',
  move_off: '{names} still hunting {ground}',
  moving: 'Party returning to town…',
  party_home: 'Return to Town',
  party_home_done: 'Party returned to town',
  /* A ground whose hunt ends at a Level (hunt-grounds.js endsAtLevel), reached by this hero or a seat (hunt-list.js seatsOutgrown): Enter is off,
     the door would refuse it. {level} the exit Level, {who} "Wren, Level 5" per seat. */
  off_outgrown: 'You\'ve outgrown this hunting ground. Maximum Level: {level}.',
  off_outgrown_party: '{who} outgrew this hunting ground. Maximum Level: {level}.',
  /* ...and the server's own seat refusal of it (hr_hunt_party_start not_ready, a seat's `outgrown`), after the hero's name: "Wren has outgrown Mill Cellar" */
  seat_outgrown: 'has outgrown {ground}',
  seat_outgrown_that: 'that ground',
  your_leader: 'the leader',
  bag_empty: 'Hunt bag: empty',
  bag_holds: 'Hunt bag: {items}',
  party_lead: { one: 'Party leader, {count} hero', other: 'Party leader, {count} heroes' },
  party_invite: 'Invite a player',
  /* @sentence: how a second hero joins; the Characters screen is a step a label can't name */
  party_others: 'To bring your other heroes, open Heroes.',
  party_bring: 'Bring {name}',
  /* every hero of this account in town and in no party, in one press (hunt-detail.js, party-intents.js bringOwnHeroes) */
  party_bring_all: 'Bring All',
  bringing_all: 'Adding Heroes…',
  joined_all: '{names} joined the party',
  go_on_now: 'Active',
  risk_next: 'Applies to your next hunt.',
  go_puts_on: 'Entering equips {setup} first',
  /* THE DANGER SCALE ON A GROUND'S PAGE (src/shell/windows/company-pane.js, 1056-danger-scale.sql). {depth} of {of}: the depth bar's notch. */
  head_stance: 'Risk',
  stance_careful: 'Careful',
  stance_steady: 'Steady',
  stance_bold: 'Bold',
  /* RD-Q3 a (Tyler 2026-11-22): Careful and Steady fall back before a death, only Bold dies (lane/first-hour-rewrite: the old lines said
     "Rare deaths" and "Occasional deaths", which the ruling makes a bug) */
  /* the three stand together, each under its Risk's name on its own press (2026-12-18): death first, then what it pays or does, two short parts with one ' · ' between;
     each part as short as the old "Can't die" (a phone's foot holds the three Risks, Set as Next Hunt and Enter on one row: phone-touch PH-52, PH-25) */
  stance_line_careful: 'No Death · Shallow',
  stance_line_steady: 'No Death · Deeper',
  stance_line_bold: 'Death Risk · Rares +25%',
  /* under the ground's entry: the same without the pay (company-pane.js) */
  stance_under_careful: 'No Death · Retreats',
  stance_under_steady: 'No Death · Safe Depth',
  stance_under_bold: 'Death Risk · Rares +25%',
  /* the ground held at its top Depth (company-pane.js, critics 2026-12-13 C1-F11): the engine climbs no step past it, so Bold goes no deeper */
  stance_saved: 'Risk set to {stance}, starting with your next hunt.',
  stance_saved_now: 'Risk set to {stance}.',
  stance_next_is: 'Your next hunt is on {stance}.',
  /* the open hunt after a death (12-targets 2.4): it plays one Risk safer to its end, the plan keeps the pick */
  stance_after: 'Risk was lowered after a death.',
  stance_next: 'Applies from next hunt',
  stance_leader: 'Risk set by party leader',
  /* the pick is off until the server's `danger` section has come (say-why SW-2) */
  stance_reading: 'Loading Risk…',
  /* said as the report's cause line says it (visual pass 2: "Held depth: Depth 1 of 20" said depth twice) */
  depth_now: 'Now at Depth {depth} of {of}',
  depth_held: 'Last held Depth {depth} of {of}',
  depth_new: 'Starts at Depth 1',
  /* how Depth works, on the ground's page (tests/danger-client.mjs DC-17 holds the figures to src/core/hunt/danger.js) */
  depth_how: 'Depth Rules',
  depth_how_moves: 'Every ground has {of} Depths, and a party on Bold Risk can go past them. Your party goes deeper by itself while fights go well, and backs off when a fight gets too dangerous.',
  depth_how_pays: 'Each Depth has tougher monsters that give more XP, gold and loot. A kill at Depth {of} gives about two to four times the XP of one at Depth 1.',
  depth_how_low: 'Heroes near a hunting ground\'s lowest Level earn extra XP there. The bonus shrinks with each Level a hero is under it, and is gone at 10 Levels under. Heroes whose gear and skills are far too weak for the ground also deal less damage and heal less.',
  /* what an hour here makes this company on Steady, from the depth it opens at, as the server measured it (1119-ground-pay.generated.sql) */
  /* the recommendation with both its numbers, over the list */
  bringing: 'Bringing {name}…',
  joined: '{name} joined the party.',
  telling: 'Notifying party…',
  /* a Start on Bold with a friend seated: the friend is told first, and the hunt goes when the seconds are up (1912-party-told-before-bold.sql) */
  told_wait: 'Party notified. Hunt starts in {n}s.',
  party_warned: 'Party notified. Press again to enter.',
  /* the same under the new interface (?ui=iron): the press already reads Enter Anyway */
  party_warned_iron: 'Party notified.',
  /* the far-pick warning was refused or never reached the server: {why} is the refusal's own words (src/shell/intent-words.js) */
  party_not_warned: 'Party not warned. {why}',
  /* "Press again" (QA pass 14: "Press Enter" read as the keyboard's key, and a phone has none) */
  enter_anyway_hint: 'Press again to go.',
  /* a friend's running hunt, before a hero joins it or goes back to it (go-ask.js boldJoin) */
  join_bold: 'This hunt is on Bold. Heroes can die.',
  /* a going hero's bag at the near-full line (src/shell/go-ask.js withBags; a full bag ends that hero's hunt): one a hero, before the hint */
  bag_near: '{name}\'s bag is at {used} of {cap}.',
  /* the purse at the Gold Reserve, which the store never spends (src/shell/hunt-go.js reserveWords): under Needs Attention, and asked before a hunt a supply is already out for */
  reserve_ends: 'No supplies can be bought below the {keep} Gold Reserve. The hunt ends when supplies run out.',
  /* Set as next hunt over a ground above the hero (QA pass 10 F3): the same ask, its press named */
  plan_anyway_hint: 'Press Set Anyway to plan it',
  /* one press sending heroes to their own grounds (src/shell/go-ask.js groupAskOf): {who} is seats_under's line */
  ask_ground: '{ground}: {who}',
  gathering: 'Gathering the party for {ground}…',
  party_on_way: 'Your party is heading to {ground}.',
  /* A LEADER'S START TAKES THE SEATS THAT ARE HERE (1127-party-start-leaves-away.sql; QA pass 15 B): the ask before it, its two presses,
     and the line after it when a seat stayed in town (its seat kept, it joins the hunt when it is back) */
  seat_away: '{names} is away.',
  seats_away: '{names} are away.',
  go_without: 'Go without {names}',
  /* a friend in the party who is here and cannot go yet (go-ask.js friendsLeftOf); also a friend's seat another write held this instant */
  stay_town: '{names} stays in town',
  stay_town_many: '{names} stay in town',
  wait: 'Wait',
  /* a boss's room has no Join: the way in for a hero that fell in a party's hunt (2130-party-start-rules.sql) */
  stay_room: 'To enter a boss room after a death, {names} must leave the party and rejoin it.',
  party_left: '{names} stayed in town and kept a spot in the party.',
  setting_off: 'Setting off for {ground}…',
  on_way: 'Heading to {ground}',
  hall_party_tip: 'Party: ',
  /* THE NEW INTERFACE'S STAT BLOCK (?ui=iron, src/shell/windows/hunt-facts.js; CLAUDE.md §11: label and value rows) */
  map_label: 'Hunting Grounds Map',
  region_greenhaven: 'Greenhaven',
  region_barrow_march: 'The Barrow March',
  /* the map's own names (src/data/hunt-chart.js names): places of the world, so title case like the grounds */
  map_bellstone_ridge: 'Bellstone Ridge',
  map_copper_hill: 'Copper Hill',
  map_meadowbrook: 'The Meadowbrook',
  map_to_barrow_march: 'To the Barrow March',
  map_south_road: 'South Road',
  map_hasks_river: 'Hask\'s River',
  map_from_havora: 'From Havora',
  map_pine_slope: 'The Pine Slope',
  map_havora: 'Havora',
  map_to_morrow: 'To Morrow',
  map_from_krells_hold: 'From Krell\'s Hold',
  map_zoom_in: 'Zoom In',
  map_zoom_out: 'Zoom Out',
  key_hunted: 'Hunted',
  key_not_hunted: 'Not Yet Hunted',
  key_last_depth: 'Depth {n}',
  f_death: 'Death Risk',
  f_death_possible: 'Possible',
  f_death_none: 'None',
  f_blessing: 'Blessing',
  f_blessings: 'Blessings',
  f_blessing_on: 'Active',
  f_next_blessing: 'Next Blessing',
  f_none: 'None',
  f_xp_loss: 'XP Loss on Death',
  f_xp: '{xp} XP',
  f_up_to: 'Up to {xp} XP',
  f_best: 'Personal Best',
  f_per_h: '{n} {unit}/h',
  f_of: '{n}/{of}',
  /* THE HUNTS WINDOW OF THE NEW INTERFACE (hunts-iron.js, hunt-iron-page.js; the owner-approved prototype, 2026-12-22) */
  band_short: 'Level {lo}–{hi}',
  next_mark: 'Next Hunt',
  region_morrow_hills: 'The Morrow Hills',
  strip_stamina: 'Stamina',
  strip_open: 'Open Spot',
  cr_casts: 'Casts {spells}',
  cr_rare: 'Drops {items}',
  how_common: 'Common',
  how_uncommon: 'Uncommon',
  how_rare: 'Rare',
  how_boss: 'Boss',
  /* a hero far under the party's highest Level keeps less Level XP (hunt-facts.js): the row's label, its tooltip */
  f_share: 'Level XP Share',
  f_share_seat: 'Level XP Share · {name}',
  f_share_tip: 'A hero far below the party\'s highest Level ({top}) earns less Level XP.',
  f_skill_loss: 'Skill Loss on Death',
  f_skill_loss_of: '{pct}% of skill level progress',
  f_skill_loss_to: 'Up to {pct}% of skill level progress',
  f_price: '{price} gp {each}',
  f_gold_reserve: 'Gold Reserve',
  /* the new interface's own words for lines today's shares (the owner's language brief, 2026-12-22): today's keep theirs until it is on */
  enter_party: 'Start Hunt',
  not_slotted: 'Not on the Action Bar: {item} ×{qty}',
  add_to_bar: 'Add to Action Bar',
  odds_in: '1 in {n}',
  current: 'Current Hunt',
  fit_under: 'Above Your Level',
  move_party: 'Switch Hunting Ground',
  return_town: 'Return to Town',
  party_at: 'Party Hunting: {ground}',
  rejoin_party: 'Rejoin Party',
  rejoin_anyway: 'Rejoin Anyway',
  return_town_ask: 'Return to Town?',
  floor_n: 'Can Drop Below Level {level} on Death: {n} of {of} Heroes',
  floor_one: 'Can Drop Below Level {level} on Death: This Hero',
  risk_this: 'This Hunt: {from} → {to}',
  risk_plan: 'Next Hunt: {stance}',
  unlimited: 'Unlimited',
});
