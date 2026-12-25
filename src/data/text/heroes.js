// ════════════════════════════════════════════════════════════════════════
// src/data/text/heroes.js — THE ALL CHARACTERS WINDOW'S WORDS: each hero's
// card, renaming, parties, alerts and the phone's routes
// (src/shell/windows/characters.js), and the character strip's heroes that
// are not open (src/app/character-strip.js).
//
// One row per sentence or label, read by t('heroes.<key>'). The parties line
// is two sentences: how many heroes are in one, then how to invite.
// ════════════════════════════════════════════════════════════════════════

export const HEROES_TEXT = Object.freeze({
  /* A TITLE EARNED (src/shell/town-news.js; QA audit 2026-11-18 A24: titles unlocked with nobody told). {title} its name, {price} the
     server's, {count} how many more are waiting. */
  title_ready: '{name} earned the title {title}. Claim it for {price}.',
  title_ready_free: '{name} earned the title {title}. It\'s free to claim.',
  title_ready_more: { one: '{name} earned {title} and 1 more title.', other: '{name} earned {title} and {count} more titles.' },
  /* the lines of several heroes at once, one line (widgets/alerts.js shownAlerts; QA pass 16: four over the fight) */
  title_ready_heroes: '{count} heroes earned new titles.',
  crops_ready: { one: '{count} plot ready to harvest', other: '{count} plots ready to harvest' },
  /* A HERO NOT NAMED YET reads its slot, {n} 1 first (src/shell/readiness.js, tally-asks.js). */
  slot_name: 'Hero {n}',
  /* INSPECT (src/shell/windows/inspect.js): another player's hero. */
  inspect_found: 'Found the Game Master',
  inspect_found_n: '{n}/3',
  inspect_won: 'Title Earned',
  inspect_none: 'Press another hero in town, or a name on the Leaderboards',
  inspect_looking: 'Looking…',
  inspect_bare: 'Nothing worn',
  inspect_hp: 'Max health',
  inspect_mana: 'Max mana',
  inspect_worn: 'Worn',
  inspect_temper: 'Temper {rank}',
  inspect_actions: 'Actions',
  inspect_actions_aria: 'Actions for {name}',
  /* The phone's routes. */
  icons_head: 'Windows',
  character_list: 'Hero List',
  hero_list: 'Hero List',

  /* A hero's card. */
  alerts_waiting_aria: 'Alerts waiting',
  gauge_health: 'Health',
  gauge_mana: 'Mana',
  gauge_stamina: 'Stamina',
  hp_unknown: 'HP –',
  mana_unknown: 'Mana –',
  bag_worth: 'Inventory Value {gold}',
  /* a hunting hero's card (QA pass 3: it read Ready to hunt): the server's hunt pointer says it is out */
  party_in: 'Party: {hunt}',
  party_leads: 'Party leader: {hunt}',
  /* no ground picked yet (QA pass 9: "Party leader: a hunt") */
  party_in_bare: 'In a party',
  party_leads_bare: 'Party leader',
  no_party: 'No party',
  on_screen: 'Viewing',

  /* Renaming. */
  new_name: 'New name',
  confirm_aria: 'Confirm the new name',
  rename_head: 'Rename {name}',
  rename_unpriced: 'Loading the rename price…',
  rename_quote: 'Rename at Level {level}: {price}',
  rename_quote_free: 'The first rename is free. Later renames cost {price} at Level {level}.',
  rename_hunting: '{name} is hunting. Rename after the hunt.',
  rename_training: '{name} is training. Rename after training ends.',
  rename_today: '{name} was already renamed today. You get 1 rename a day.',
  rename_cant: '{name} can\'t be renamed right now.',
  rename_short: 'You have {gold}.',
  rename_price: 'Rename — {price}',
  rename_price_free: 'Rename for free',
  confirm_q_free: 'Rename {name} to {typed}?',
  confirm_q: 'Change {name} to {typed} for {price}?',
  confirm_note: 'No refunds. Other players can take the name {name} after this.',
  confirm_note_free: 'This uses the free rename. Other players can take the name {name} after this.',
  pay: 'Pay {price}',
  name_length: 'Names are 3 to 20 characters.',
  name_same: 'Same name',
  renaming: 'Renaming…',
  renamed: 'Renamed to {name}',
  /* A NAME A GAME MASTER TOOK BACK (1325-mod-force-rename-heroes.sql): the alert line, and the panel's free branch */
  rename_needed: 'A Game Master reset {name}\'s name. Choose a new one.',
  rename_free_head: 'Choose a new name for {name}',
  rename_moderated: 'A Game Master reset this name. The new one is free.',
  rename_free: 'Save name',

  /* Parties and alerts. */
  parties_head: 'Parties',
  parties_some: 'In a Party: {count} / {total}',
  parties_none: 'In a Party: None',
  parties_how_phone: 'To invite, tap Invite or press and hold a name.',
  /* the Parties line's tooltip on a desktop (characters.js): never a standing line under it (iron play-test P1-4) */
  parties_how: 'Right-click a player or a hero tab to invite.',
  sending: 'Sending…',
  invite_failed: 'The invite didn\'t go through. Try again.',
  alerts_from: 'Alert Settings',
  /* the old list's fold names its hero (the hero on screen); the new interface's stands under the hero's name */
  alerts_from_hero: 'Alert Settings: {name}',
  /* each Alerts checkbox's screen-reader name (characters.js alertBoxName) */
  alert_box: '{name}\'s alerts: {alert}',

  /* The character strip's heroes this tab has not open (src/app/character-strip.js): each is listed, so none seems missing,
     with its Level and what it was last doing, and one press plays it. Tyler's voice (11-11): what the player can do, plain words. */
  strip_no_name: 'Hero {number}',
  strip_level: 'Level {level}',
  strip_level_doing: 'Level {level}, {doing}',
  strip_play_title: 'Play {name} too',
  strip_full: { one: 'You can play 1 hero at a time. Sign out to pick {name}.',
    other: 'You can play {count} heroes at a time. Sign out to swap in {name}.' },
  strip_open_failed: '{name} couldn’t be opened. Try again.',
  /* ONE PARTY, ONE UNIT (src/app/party-unit.js): the frame's head, and another player's hero standing in it */
  strip_party: 'Party of {count}',
  strip_ally_hunting: 'Hunting',
  strip_ally_town: 'In town',
  strip_ally_title: '{name} · Another player',

  /* THE STRIP'S TOOLS (src/app/character-strip.js) */
  strip_all: 'Heroes',
  strip_all_title: 'All heroes on one screen (O)',
  strip_key: 'Shift+{n}',
  strip_all_short: 'Heroes',
  strip_characters: 'Heroes',
  /* a hero's alert number (src/app/character-strip.js badgeTitle): its hover lists the waiting lines, then says what a click does */
  strip_alert_more: { one: '1 more', other: '{count} more' },
  strip_alert_go: 'Left-click the number to see the newest alert.',
  strip_alert_hero: { one: '{name}: 1 alert', other: '{name}: {count} alerts' },

  /* HERO CREATION (src/app/hero-create.js): the step's labels, the name rules, the answers. */
  create_title: 'Create Hero',
  create_preview: 'Hero',
  /* a region's colors, one radio group (the arrows pick): {region} Head, Body, Legs or Feet */
  create_dyes: '{region} Color',
  create_name: 'Name',
  /* two recruits typed one name (QA pass 11 A14: "Name taken" named neither) */
  recruits_same: 'Two recruits are named {name}. Pick another name for one of them.',
  create_name_hint: '3 to 20 characters',   // fits the phone's 200 px form (QA pass 14: "3 to 20 letters or num"); a refusal names the rule whole
  create_go: 'Play',
  create_more: 'More below',
  /* the form's rows (hero-create.js startRowsHtml) */
  create_start: 'Outfit',
  create_start_none: 'Set by weapon',
  create_gold: 'Starting Gold',
  create_gold_n: '{gold} gp',
  /* how-to-play.js HOW_YOU_FIGHT_ROWS */
  create_class: 'Class',
  create_class_none: 'None',
  create_role: 'Role',
  create_role_by: 'Set by weapon',
  create_swap: 'Weapon Change',
  create_swap_when: 'Any time in town',
  /* a color region's legend: the part it dyes on the outfit shown (hero-create.js regionWords). A region that outfit leaves as drawn is not
     offered at all (QA pass 16 A: "Legs: Pants (hidden)"), as on the Outfit tab: regionShown */
  create_region_part: '{region}: {part}',
  /* where the colors stand before a weapon is picked: the weapon sets the outfit they dye */
  colors_pick_first: 'Pick a weapon first',
  name_short: 'A name needs 3 to 20 characters.',
  name_long: 'A name needs 3 to 20 characters.',
  name_charset: 'Use letters A–Z, numbers, spaces and - \' . _ only. Start and end with a letter or number.',
  name_reserved: 'That name is reserved. Try another.',
  name_blocked: 'That name isn\'t allowed. Try another.',
  create_failed: 'Your hero wasn\'t created. Try again.',
  creating: 'Creating hero…',
  entering: 'Starting…',
  enter_failed: 'Your hero was created, but the game didn\'t open. Press Play again.',
  /* THE WEAPON PICK (GR-24, chapter 08 section 2.1): a card for each way to fight, none picked for the player */
  /* never "Fighting Style", the bar's prep.stance */
  create_pick: 'Starting Weapon',
  pick_needed: 'Choose a starting weapon first.',
  bad_set: 'Choose a starting weapon first.',
  /* THE RECRUITS (1053-recruits.sql; Tyler RD-Q6 a 2026-11-22): one hero first, then ONE press makes the rest of the company at the first hero's
     Level, each in a job the company lacks (src/shell/windows/recruits-pane.js, in All characters). {name} the first hero, {count} the recruits,
     {level} the Level they arrive at, {at} the Level the press opens at, {names} the recruits made */
  recruits_head: 'Recruits',
  /* WHAT THE RECRUITS ARE FOR (Tyler 2026-12-18, a fresh account on live: "the creation of your next 3 characters need to be HEAVILY
     explained"): under the press, the same whether they are ready or still to come (recruits-pane.js) */
  recruits_why: 'A party of four hunts together and takes on grounds one hero can\'t. The next ground, the Sewer, is built for a party.',
  recruits_roles: 'Recommended party: 1 Tank (Sword and Shield), 1 Healer (Staff), 2 DPS.',
  /* any hero equips any weapon in town (how-to-play.js HOW_YOU_FIGHT_LEAD) */
  recruits_change: 'The weapon sets how a hero fights. You can change it later by equipping another weapon in town.',
  recruits_work: 'Between hunts, every hero can also work a trade in town, like mining, fishing, farming or cooking. Open Work to start one. Trade Levels are shared by all your heroes.',
  recruits_next: 'Then open Hunts and take your party to the Sewer.',
  recruits_wait: { one: '{count} recruit joins when {name} reaches Level {at}', other: '{count} recruits join when {name} reaches Level {at}' },
  /* two rows, never a dot chain (iron play-test P1-4) */
  recruits_count: 'Recruits Available',
  recruits_level: 'Recruit Level',
  recruits_name: 'Name (optional)',
  /* each recruit's way, a pick of the six (1214-recruit-way-pick.sql) */
  recruits_way: 'Starting Weapon',
  recruits_go: { one: 'Recruit 1 Hero', other: 'Recruit {count} Heroes' },
  recruiting: 'Recruiting…',
  recruits_done: 'Recruited: {names}',
  /* the same press seated them in the first hero's party (recruits-pane.js) */
  recruits_partied: '{names} joined the party',

  /* The Character window's sheet (src/shell/windows/character/sheet.js): its combat numbers wait on the engine's answer, and an
     ask that never settles says so with Retry (QA pass 8). */
  sheet_loading: 'Loading combat stats…',
  sheet_failed: 'Combat stats unavailable. Try again.',
  ready_short: 'Missing: {what}',
});
