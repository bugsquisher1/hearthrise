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
  title_ready: 'New title for {name}: {title} · Claim for {price} in Character → Titles',
  title_ready_free: 'New title for {name}: {title} · Claim in Character → Titles',
  title_ready_more: { one: 'New titles for {name}: {title} +1 more · Claim in Character → Titles',
    other: 'New titles for {name}: {title} +{count} more · Claim in Character → Titles' },
  /* the lines of several heroes at once, one line (widgets/alerts.js shownAlerts; QA pass 16: four over the fight) */
  title_ready_heroes: 'New titles for {count} heroes · Claim in Character → Titles',
  /* A HERO NOT NAMED YET reads its slot, {n} 1 first (src/shell/readiness.js, tally-asks.js). */
  slot_name: 'Hero {n}',
  /* INSPECT (src/shell/windows/inspect.js): another player's hero. */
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
  icons_head: 'What the icons open',
  character_list: 'Hero list',

  /* A hero's card. */
  alerts_waiting_aria: 'Alerts waiting',
  gauge_health: 'Health',
  gauge_mana: 'Mana',
  gauge_stamina: 'Stamina',
  hp_unknown: 'HP –',
  mana_unknown: 'Mana –',
  bag_worth: 'Bag worth {gold}',
  /* a hunting hero's card (QA pass 3: it read Ready to hunt): the server's hunt pointer says it is out */
  ready_hunting: 'On a hunt',
  party_in: 'Party: {hunt}',
  party_leads: 'Party leader: {hunt}',
  /* no ground picked yet (QA pass 9: "Party leader: a hunt") */
  party_in_bare: 'In a party',
  party_leads_bare: 'Party leader',
  no_party: 'No party',
  on_screen: 'On screen',

  /* Renaming. */
  new_name: 'New name',
  confirm_aria: 'Confirm the new name',
  rename_head: 'Rename {name}',
  rename_unpriced: 'Rename price not set yet',
  rename_quote: 'Rename cost: {price} at Level {level}',
  rename_hunting: '{name}: hunting · Rename after the hunt',
  rename_today: '{name}: already renamed today (1 per day)',
  rename_cant: '{name}: can\'t rename now',
  rename_short: 'Gold: {gold}',
  rename_price: 'Rename for {price}',
  confirm_q: 'Change {name} to {typed} for {price}?',
  confirm_note: 'No refund · {name} becomes free for others',
  pay: 'Pay {price}',
  name_length: 'Names: 3 to 20 letters, numbers and spaces',
  name_same: 'Same name',
  renaming: 'Renaming…',
  renamed: 'Renamed to {name}',
  /* A NAME A GAME MASTER TOOK BACK (1325-mod-force-rename-heroes.sql): the alert line, and the panel's free branch */
  rename_needed: '{name} needs a new name · Name reset by a Game Master',
  rename_free_head: 'Choose a new name for {name}',
  rename_moderated: 'Name reset by a Game Master · New name free',
  rename_free: 'Save name',

  /* Parties and alerts. */
  parties_head: 'Parties',
  parties_some: { one: 'In a party: {count} of {total} heroes', other: 'In a party: {count} of {total} heroes' },
  parties_none: 'No heroes in a party',
  parties_how_phone: 'Invite: press Invite on a hero, or hold a name',
  parties_how: 'Invite: right-click a player or a hero tab',
  sending: 'Sending…',
  invite_failed: 'Invite failed, try again',
  alerts_from: 'Alerts from {name}',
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
  strip_open_failed: '{name} didn’t load, try again',
  /* ONE PARTY, ONE UNIT (src/app/party-unit.js): the frame's head, and another player's hero standing in it */
  strip_party: 'Party of {count}',
  strip_ally_hunting: 'Hunting',
  strip_ally_town: 'In town',
  strip_ally_title: '{name} · Another player',

  /* THE STRIP'S TOOLS (src/app/character-strip.js) */
  strip_all: 'Heroes',
  strip_all_title: 'All heroes on one screen (O)',
  strip_all_short: 'Heroes',
  strip_characters: 'Heroes',
  /* a hero's alert number (src/app/character-strip.js badgeTitle): its hover lists the waiting lines, then says what a click does */
  strip_alert_more: { one: '1 more', other: '{count} more' },
  strip_alert_go: 'Click the number to go there',
  strip_alert_hero: { one: '{name}: 1 alert', other: '{name}: {count} alerts' },

  /* HERO CREATION (src/app/hero-create.js): the step's labels, the name rules, the answers. */
  create_title: 'Create your hero',
  create_preview: 'Hero',
  create_preview_in: 'Hero in the {outfit}',
  /* a region's colors, one radio group (the arrows pick): {region} Head, Body, Legs or Feet */
  create_dyes: '{region} color',
  create_name: 'Name',
  /* two recruits typed one name (QA pass 11 A14: "Name taken" named neither) */
  recruits_same: 'Two recruits named {name} · Pick another name',
  create_name_hint: '3 to 20 characters',   // fits the phone's 200 px form (QA pass 14: "3 to 20 letters or num"); a refusal names the rule whole
  create_go: 'Play',
  create_more: 'More below',
  /* {outfit} the starting outfit, {parts} the parts the colors change ("hood and tunic") */
  create_start: 'Starting outfit: {outfit}',
  create_start_none: 'Outfit: set by the weapon',
  /* a color region's legend: the part it dyes on the outfit shown (hero-create.js regionWords). A region that outfit leaves as drawn is not
     offered at all (QA pass 16 A: "Legs: Pants (hidden)"), as on the Outfit tab: regionShown */
  create_region_part: '{region}: {part}',
  /* where the colors stand before a weapon is picked: the weapon sets the outfit they dye */
  colors_pick_first: 'Pick a weapon first',
  name_short: 'Name: 3 to 20 characters',
  name_long: 'Name: 3 to 20 characters',
  name_charset: 'Letters, numbers, spaces, hyphens and apostrophes only',
  name_reserved: 'Name reserved, try another',
  name_blocked: 'Name not allowed, try another',
  create_failed: 'Hero not created, try again',
  creating: 'Creating hero…',
  entering: 'Starting…',
  enter_failed: 'Hero created, press Play again',
  /* THE WEAPON PICK (GR-24, chapter 08 section 2.1): a card for each way to fight, none picked for the player */
  create_pick: 'How this hero fights',
  pick_needed: 'Pick how this hero fights first',
  bad_set: 'Pick how this hero fights first',
  /* THE RECRUITS (1053-recruits.sql; Tyler RD-Q6 a 2026-11-22): one hero first, then ONE press makes the rest of the company at the first hero's
     Level, each in a job the company lacks (src/shell/windows/recruits-pane.js, in All characters). {name} the first hero, {count} the recruits,
     {level} the Level they arrive at, {at} the Level the press opens at, {names} the recruits made */
  recruits_head: 'Your recruits',
  /* WHAT THE RECRUITS ARE FOR (Tyler 2026-12-18, a fresh account on live: "the creation of your next 3 characters need to be HEAVILY
     explained"): under the press, the same whether they are ready or still to come (recruits-pane.js) */
  recruits_why: 'A party of four hunts together and takes on grounds one hero can\'t. The next ground, the Sewer, is built for a party.',
  recruits_roles: 'A strong party has one hero holding the monsters (Sword and shield), one healing (Staff) and two dealing damage. Pick how each recruit fights.',
  /* any hero equips any weapon in town (how-to-play.js HOW_YOU_FIGHT_LEAD) */
  recruits_change: 'The weapon sets how a hero fights. You can change it later by equipping another weapon in town.',
  recruits_work: 'Between hunts every hero also works a trade in town (Work): mining, fishing, farming, cooking and more. Trade Levels are shared by all your heroes.',
  recruits_next: 'Then open Hunts and take your party to the Sewer.',
  recruits_wait: { one: '{count} recruit joins you when {name} reaches Level {at}.', other: '{count} recruits join you when {name} reaches Level {at}.' },
  recruits_lead: { one: '{count} recruit is ready to join {name} at Level {level}. Pick a weapon for them.', other: '{count} recruits are ready to join {name} at Level {level}. Pick a weapon for each one.' },
  recruits_name: 'Name (optional)',
  /* each recruit's way, a pick of the six (1214-recruit-way-pick.sql) */
  recruits_way: 'Fights with',
  recruits_go: { one: 'Recruit 1 hero', other: 'Recruit {count} heroes' },
  recruiting: 'Recruiting…',
  recruits_done: 'Joined: {names} · Ready in town',
  /* the same press seated them in the first hero's party (recruits-pane.js) */
  recruits_partied: '{names} joined your party',

  /* The Character window's sheet (src/shell/windows/character/sheet.js): its combat numbers wait on the engine's answer, and an
     ask that never settles says so with Retry (QA pass 8). */
  sheet_loading: 'Loading combat stats…',
  sheet_failed: 'Combat stats not loaded',
  ready_short: 'Short: {what}',
});
