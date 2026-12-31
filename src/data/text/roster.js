// src/data/text/roster.js — THE HEROES WINDOW'S OWN WORDS UNDER ?ui=iron (src/shell/windows/characters-iron.js): one row a hero, then the picked
// hero's Hero, Rename and Alerts tabs. Read by t('roster.<key>'); the words both interfaces share stay in heroes.js.

export const ROSTER_TEXT = Object.freeze({
  /* THE COMMAND CENTRE UNDER ?ui=iron (src/shell/windows/characters-iron.js): one row a hero, then the picked hero's Hero, Rename and Alerts tabs. */
  tab_hero: 'Hero',
  tab_rename: 'Rename',
  tab_alerts: 'Alerts',
  row_party: 'Party',
  row_stash: 'Bag Value',
  row_price: 'Price',
  row_next: 'Later Renames',
  row_needed: 'Gold Needed',
  row_cost: 'Cost',
  row_available: 'Available',
  after_hunt: 'After the Hunt',
  price_free: 'Free',
  row_limit: 'Rename Limit',
  row_limit_v: '1 per day',
  row_length: 'Name Length',
  /* {left} what is left of the job or {time} what the hunt has run, beside the hero's row */
  job_left: '{left} Remaining',
  talent_points: { one: '{n} Talent Point', other: '{n} Talent Points' },
  time_hunted: 'Session {time}',
  stamina_bar: 'Stamina {time}',
  confirm_q: 'Rename {name} to {typed}?',
  confirm_note: 'No refund. The old name becomes available to other players.',
  old_name: 'The old name becomes available to other players.',
  /* a name a Game Master took back: the next one costs nothing */
  name_reset: 'A Game Master reset this hero\'s name. Renaming is free of charge.',
  new_name: 'New Name',
  recruits_go: { one: 'Recruit 1 Hero', other: 'Recruit {count} Heroes' },
  view: 'View Hero',
  view_tip: 'Switches the game view to this hero. Other heroes keep hunting and working.',
  view_sheet: 'View Character',
  alert_count: { one: '1 Alert', other: '{count} Alerts' },
  alerts_none: 'No Alerts',
  alert_now: 'Now',
  alert_ago: '{time} ago',
  alerts_read: 'Mark All Read',
  /* the row's own states: at rest in town, ready, and its party ({name} the leader) */
  in_town: 'In Town',
  ready: 'Ready to Hunt',
  party_leads: 'Party Leader',
  party_of: '{name}\'s Party',
  party_in: 'In a Party',
  party_none: 'No Party',
});
