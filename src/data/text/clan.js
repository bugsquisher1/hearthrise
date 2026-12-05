// ════════════════════════════════════════════════════════════════════════
// src/data/text/clan.js — THE CLAN WINDOW, THE FRIEND LINK AND THE PRESENCE STRIP, IN WORDS (lane/c-social, FB-12).
//
// Read by t('clan.<key>') (src/render/player-text.js). Genre labels where a label will do, a sentence only where the screen must say what
// a room is for (S-18 c: on a server of a few accounts, an empty list says what it is for, never only that it is empty). Plain English,
// American spelling, no semicolons, no dashes, no colon-joined clauses (player-text-plain-english). Every number is the server's.
// ════════════════════════════════════════════════════════════════════════

export const CLAN_TEXT = Object.freeze({
  /* ── NO CLAN YET ── */
  none_title: 'Find a clan',
  none_explain: 'Clan: one tag and chat tab for all your heroes · Join one below or found your own',
  invites_head: 'Invites for you',
  invited_by: 'Invited by {name}',
  search_label: 'Search clans',
  search_hint: 'Clan name or tag',
  search_go: 'Search',
  list_head: 'Clans',
  list_empty: 'No clans yet · Found the first one below',
  list_no_match: 'No matching clans',
  members: '{n} of {cap} members',
  policy_open: 'Open',
  policy_invite: 'Invite only',
  leader: 'Led by {name}',
  join: 'Join',
  full: 'Clan full',
  joined: 'Joined {name}',
  /* an invite's no (1129-clan-review-d.sql hr_clan_invite_decline): that clan can't ask again for a while */
  decline: 'Decline',
  declined: 'Declined {name}',
  found_head: 'Found a clan',
  found_name: 'Clan name',
  found_tag: 'Tag',
  found_tag_hint: '2 to 4 letters',
  found_open: 'Anyone can join',
  found_go: 'Found for {gold} gold',
  found_wait: 'Waiting for the price',
  found_done: '{name} founded (Leader: you)',
  /* ── IN A CLAN ── */
  roster_head: 'Members',
  rank_leader: 'Leader',
  rank_officer: 'Officer',
  rank_member: 'Member',
  level: 'Level {level}',
  online: 'Online',
  offline: 'Offline',
  hunting: 'Hunting in {ground}',
  in_town: 'In town',
  only_you: 'Members: just you · Invite by name below',
  make_officer: 'Make officer',
  make_member: 'Make member',
  hand_over: 'Make leader',
  hand_ask: 'Make {name} the clan leader? You become an officer',
  hand_done: '{name} leads the clan now',
  remove: 'Remove',
  /* an action on another player asks once (QA pass 16: Remove took a member out on one press) */
  kick_ask: 'Remove {name} from the clan?',
  officer_ask: 'Make {name} an officer?',
  member_ask: 'Make {name} a member?',
  invite_head: 'Invite',
  invite_hint: 'A hero\'s name',
  invite_go: 'Invite',
  invite_sent: 'Invite sent: {name}',
  invited_head: 'Invited',
  withdraw: 'Withdraw',
  set_open: 'Let anyone join',
  set_invite: 'Invite only',
  leave: 'Leave clan',
  leave_confirm: 'Leave for good',
  left: 'Left the clan',
  /* the alerts (src/shell/social-watch.js, 1127-clan-nudge.sql) */
  invite_alert: '{by} invited you to {name}',
  removed_alert: 'Removed from {name} by {by}',
  loading: 'Loading the clan…',
  /* ── THE FRIEND LINK (GR-72), in the Friends window ── */
  link_head: 'Your friend link',
  link_explain: 'Sign-ups via this link: added to your friends list',
  link_copy: 'Copy link',
  link_copied: 'Link copied',
  link_wait: 'Getting your link…',
  link_none: 'No link available',
  /* ── THE PRESENCE STRIP (MM-20), on a ground's page ── */
  strip_count: Object.freeze({ one: '1 other party is hunting {ground}', other: '{count} other parties are hunting {ground}' }),
  strip_none: 'No other party hunting {ground}',
  /* the viewer's own party is set on this ground (QA pass 4: a joiner read "No other party" beside its own party), counted with the rest */
  strip_own: Object.freeze({ one: 'Your party is at {ground}', other: '{count} parties are at {ground}, yours included' }),
  strip_party: '{name}, party of {size}',
  strip_tag: '[{tag}] {name}, party of {size}',
  /* ── QUIET PRESENCE (MM-20), in the Friends window ── */
  quiet_label: 'Quiet presence',
  quiet_hint: 'Hide your heroes from public lists',
  quiet_wait: 'Waiting for server',
});
