// ════════════════════════════════════════════════════════════════════════
// src/data/text/moderation.js — REPORTING A PLAYER AND ANSWERING IT: every word of the report window (src/shell/windows/report-player.js),
// and of the Game Master window's Reports section and Rename (src/shell/windows/game-master-body.js; 1326-player-reports.sql).
//
// One row per label or sentence, read by t('moderation.<key>'). {name} is the reported player's hero, {by} the reporter's, {was} the name
// the hero had when it was reported, {reason} a label of src/data/report-reasons.js, {at} the server's time. (report.js is the hunt report.)
// ════════════════════════════════════════════════════════════════════════

export const MODERATION_TEXT = Object.freeze({
  /* The report window */
  who: 'Report {name}',
  who_none: 'Report a player',
  about_whisper: 'About this whisper',
  about_line: 'About this chat line',
  about_player: 'About this player',
  none_keys: 'Right-click a player and pick Report.',
  none_touch: 'Hold a player’s name and pick Report.',
  reason: 'Reason',
  note: 'Note',
  note_optional: 'Note, optional',
  block_too: 'Block {name} too',
  send: 'Send report',
  sending: 'Sending…',
  sent: 'Sent',
  pick_reason: 'Pick a reason',
  report_sent: 'Report sent',
  /* {said}: Report sent, or why it was refused */
  said_blocked: '{said}. {name} is blocked.',

  /* The Game Master's Reports */
  list_title: 'Reports',
  list_open: '({count} open)',
  list_refresh: 'Refresh',
  list_closed_too: 'Closed too',
  list_ask: 'Press Refresh to see reports.',
  list_none: 'No reports waiting.',
  row: '{reason}, about {name}, by {by}, {at}',
  row_closed: '{reason}, about {name}, by {by}, {at}, closed',
  facts: '{reason}, {what}, about {name}, by {by}, {at} UTC',
  facts_was: '{reason}, {what}, about {name} (was {was}), by {by}, {at} UTC',
  what_whisper: 'a whisper',
  what_line: 'a line in {channel}',
  what_player: 'the player',
  their_note: 'Note: {note}',
  closed_note: 'Closed: {note}',
  no_note: 'No note',
  own: 'You\'re part of this report, so someone else has to decide it.',
  open_hero: 'Open hero',
  /* what Open hero writes as the reason the journal keeps */
  why: 'Report {id}: {reason}',
  close_note: 'Close note',
  close_note_hint: 'Close note, logged',
  close: 'Close',
  closed: 'Report closed.',

  /* The Game Master's Rename */
  rename: 'Rename',
  rename_ask: 'Take the name {name} away? Nobody else can use it, and the player has to pick a new one.',
  rename_yes: 'Rename {name}',
  renamed: "{name}'s name is taken back.",
});
