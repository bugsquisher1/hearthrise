// ════════════════════════════════════════════════════════════════════════
// src/data/text/party.js — THE PARTY WINDOW'S WORDS: the party line (what a party earns over its heroes
// alone: the deeper hold, lane/a29-econ 2026-11-29) and the leader's words (src/shell/windows/party-roster.js).
//
// One row per line, read by t('party.<key>'). Labels in Tyler's voice (2026-11-14): short, no colon-joined sentences.
// ════════════════════════════════════════════════════════════════════════

export const PARTY_TEXT = Object.freeze({
  /* a seat the server cannot name */
  a_member: 'A party member',
  /* ON A DANGER SCALE GROUND (every open ground): a party's bonus is the deeper hold, and depth pays each hero more (12-targets C-6) */
  /* a party's edge on the scale is the depth it holds (12-targets C-6, measured: tests/party-pay.mjs) */
  /* a label and its value, the why in its tooltip (iron play-test P1-4: "...so each of you gets more XP and gold.") */
  depth_label: 'Party Bonus',
  depth_pay: 'Higher Depth in {place}',
  /* THE CO-OP BONUS (src/data/danger.js PAY.friendPay, owner 2026-12-22): one fact row of the Your party tab, what it pays or what it needs */
  coop_label: 'Co-op Bonus',
  coop_on: '+{pct}% Level XP',
  coop_needs: 'Requires another player',
  coop_tip: 'Extra Level XP per kill while heroes from two or more players are alive in the same hunt. Not paid in the Burning Tower or the Catacombs.',
  depth_tip: 'A party holds a higher Depth than one hero alone, and each hero earns more XP and gold there.',
  /* THE LEADER (designer D-2 section 2.2): the words under a party of the account's own heroes, and its two presses */
  /* the crown beside the leader's name on the party panel (src/shell/widgets/party-panel.js): its label and tooltip */
  leader_mark: 'Party Leader',
  details: 'Party Details',
  show_hero: 'Show {name}',
  /* a lone first hero's seats to come (party-panel.js recruitRows): dim until the server's Level, then lit */
  recruit_at: { one: '{count} recruit joins at Level {n}', other: '{count} recruits join at Level {n}' },
  recruit_ready: { one: '{count} recruit is ready in town', other: '{count} recruits are ready in town' },
  lead_words: 'Party Leader: {name}',
  kick_ask: 'Remove {name} from the party?',
  /* Leave party's first press (widgets/party-panel.js leaveOrDisband): the second leaves */
  leave_ask: 'Leave the party?',
  kicked: '{name} was removed from the party.',
  lead_pin: 'Lead',
  lead_unpin: 'Reset Leader',
  lead_pinned: 'The party has a new leader',
  /* the leader handed the lead to another seat, a friend's included (1207-party-lead-give.sql) */
  lead_given: 'Party leadership transferred.',
  lead_unpinned: 'The front hero is the party leader again.',
  /* An invite by name refused `already_in_party`: the server says it of the hero invited, never of the one inviting
     (hr_party_seat_own; audit 2026-11-15 F16 read "You are already in a party" to a hero in none). A label (Tyler 2026-11-14). */
  /* An own hero invited while one of the two hunts (1051 hr_party_seat_own `pending`): no party yet, it forms at the next Start (QA pass 2) */
  joins_later: '{name} joins when you start the next hunt. One of you is hunting now.',
  invitee_partied: '{name} is already in a party. Switch to them and press Leave Party.',
  /* A FRIEND'S JOIN (1238-party-join-with.sql): the invited hero out hunting is named, with the way on; a full company's invite says who
     makes room for the friend's share (display only: the server steps out the newest seats at the Join). */
  join_hunting: '{name} is still out hunting. Try Join again in a moment.',
  join_coming_home: 'Returning to town to join…',
  /* an Invite pressed from a hunt: the hero came home for it (party-home.js homeThenInvite); still walking home when the page stopped
     reading, the server invites when it is home (1268-leave-then.sql) */
  invite_from_hunt: 'You left the hunt and invited {name}.',
  invite_coming_home: 'Returning to town to invite {name}…',
  room_hunt: 'Open Hunts: {names}',
  invite_room: 'Invite sent to {name}. {room} will leave the party when {name} joins. {more} may also leave.',
  invite_room_may: 'Invite sent to {name}. {more} may leave the party when {name} joins.',
  invite_room_one: 'Invite sent to {name}. {room} will leave the party when {name} joins.',
  /* the Party window of a full party whose own heroes can make room, before an invite goes out */
  invite_full: 'Party full. One or two of your heroes leave when a friend joins.',
  invite_hunting: 'Party out hunting',
  /* THE PARTY'S ONE RULE (1093-party-rule.sql, src/shell/widgets/party-leave.js): its label is away.line_falls, its picks away.line_hunt_on
     and away.line_all_home (the company card's own words). A seat that does not lead reads who picks it. */
  rule_read: 'When Stamina or Supplies Run Out (Set by {name})',
  /* the rule's other ends, in the seat and summary words (gold_out, rule, outgrown: hunt-sessions.js "All come home answers"), then the
     ends that send only that hero home under either line (LEAVES_ALONE, ENDS_ALONE) */
  rule_tip: 'The same choice applies when a hero reaches the Gold Reserve, meets a stop rule or outgrows the hunting ground. A hero told to leave the hunt always returns alone.',
  /* ...and the second line (1913-party-fall-together.sql): a death or a full bag */
  down_read: 'When a Hero Dies or a Bag Fills (Set by {name})',
  down_tip: 'Everyone Returns ends the hunt for the whole party at the first death, or when a hero\'s bag and Storage are full. This always applies in boss rooms and never in the Burning Tower or the Catacombs.',
  /* ONE PRESS BRINGS THE ACCOUNT'S OWN HEROES HOME (src/shell/widgets/party-leave.js, PRIORITY_BOARD 2026-12-11 item 4): under the switch,
     by how many of this account's heroes hunt the party's hunt; the first press arms it */
  /* one word per action (iron play-test P2-17): the top bar's Leave Hunt, with how many own heroes go */
  leave_own_both: 'Leave Hunt (Both)',
  leave_own_three: 'Leave Hunt (All 3)',
  leave_own_four: 'Leave Hunt (All 4)',
  leave_own_mine: 'Leave Hunt (Your Heroes)',
  leave_own_arm: 'Press again to confirm',
  /* A SEAT'S OWN END while the party hunts on (the party view's members[].ended): its board row, and the line the rest read once */
  seat_left: 'Left the hunt',
  /* a friend's seat whose player is offline (the friends list's presence; widgets/party-panel.js seatWords) */
  offline: 'Offline',
  /* the party's leader removed it (1124-removed-by.sql: the server names that hero) */
  seat_removed: 'Removed by {name}',
  seat_died: 'Died',
  /* A FRIEND LEADS ON BOLD (friends playthrough 2026-12-13 F5): the members' own line once the hunt runs (party-end-lines.js boldPickLine) */
  bold_pick: '{who} set a Depth Limit past {n}, so {name} can die here.',
  bold_pick_bare: '{who} set a Depth Limit past {n}, so {name} can die here and has no Blessing.',
  bold_by: '{who} set a Depth Limit past {n}. Heroes can die in this hunt.',
  bold_by_bare: '{who} set a Depth Limit past {n}. Heroes can die in this hunt. No Blessing: {names}.',
  /* OWN HEROES OUT ON ONE GROUND, EACH ALONE (src/shell/own-party.js): the alert and the ground page; then its press, on its way and done */
  split: '{names} are each hunting {ground} alone. In one party they hunt deeper, and each of them gets more XP and gold.',
  split_tank: '{name} holds enemy attention.',
  split_healer: '{name} heals the whole party.',
  split_risk: '{name} will lead, so everyone hunts to Depth Limit {limit}.',
  split_bold: '{name} will lead, so everyone hunts to Depth Limit {limit}. Heroes can die past Depth {n}.',
  split_go: 'Invite All',
  /* the top bar's Invite all (character-strip.js): what it does, its press under way, and the second press a Bold leader asks for */
  invite_all_title: 'Invite every hero on the account',
  invite_all_going: 'Inviting…',
  invite_all_again: 'Press Invite All again to confirm.',
  split_going: 'Returning to town to form the party. The hunt starts afterward.',
  split_done: '{names} are now hunting {ground} as one party.',
  split_home: 'Your heroes are all in town. Open Hunts and press Enter with Party.',
  split_formed: 'Party formed.',
  open_hunts: 'Open Hunts',
  seat_stamina: 'Out of stamina',
  seat_supplies: 'Out of supplies',
  /* gold_out is the reserve reached, the summary's and the away card's one reason (QA pass 7) */
  seat_gold: 'Gold Reserve Reached',
  seat_home: 'Back in town',
  /* a full bag is that hero's own end, never the party's (lane/bag-full-party): "Wren: Bag full · The rest hunt on" */
  seat_bag: 'Bag full',
  seat_end_rest: '{member}: {why}. The party continues hunting.',
  seat_end_alone: '{member}: {why}. {name} hunts on alone.',
  /* THE INVITES OUT (R-27): a party of one that has asked is waiting, not alone */
  invited_wait: 'Invited: {names} · Awaiting Reply',
  invited_more: 'Invited: {names} · Hunt: Not Selected',
  asked: 'Invited',
  ask_cancel: 'Cancel Invitation',
  ask_canceled: 'Invitation canceled.',
  /* the Targeted tag's tooltip (targeting.js: no threat meter; shooters.js: a shooter aims at the farthest hero) */
  targeted_why: 'A monster is attacking this hero. It stays on them until they fall, someone hits it, or the tank uses Challenge. Shooters aim at the hero standing farthest away.',
});
