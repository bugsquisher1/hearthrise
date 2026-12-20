// ════════════════════════════════════════════════════════════════════════
// src/data/chat-channels.js — THE CHAT WINDOW'S TABS, AS DATA.
//
// One row per fixed tab, in the order the window shows them. A whisper is a
// tab per open conversation (WHISPER below), made when one starts.
//   id           the tab id (and the store's key for its lines)
//   label        the tab's word
//   send         the channel KIND hr_chat_send takes (global | party | clan),
//                or null for a read-only tab
//   placeholder  the input's words: who you are talking to
//   needs        'party' shows the tab only while the character is in a party;
//                'clan' only while the account is in a clan (the server's answer
//                names the clan's channel: hr_chat_recent's `clan`)
//   unread       false: the tab never shows an unread dot (the combat log
//                streams for as long as a hunt runs; All is every channel at once)
//   merge        true: the tab shows every talk tab's lines in time order, each
//                with its channel's mark (All)
//   tab          false: a channel with no tab of its own; its lines read on All
//                (Global)
// The server names the concrete channel (the party, the clan): the client
// never sends one (supabase/migrations/2026-10-25-chat-channels.sql). There is
// no Local tab: hunts are instanced, so 'here' is a party, which has its tab, and
// criers speak in Global (GR-69, Tyler 2026-11-21; 1041-social-clans.sql).
// ════════════════════════════════════════════════════════════════════════

/**
 * One fixed tab of the chat window (the fields above).
 * @typedef {object} ChatTab
 * @property {string} id
 * @property {string} label
 * @property {'global'|'trade'|'party'|'clan'|null} send
 * @property {string} placeholder
 * @property {'party'|'clan'} [needs]
 * @property {false} [unread]
 * @property {true} [merge]
 * @property {false} [tab]
 */

/** @type {ReadonlyArray<Readonly<ChatTab>>} */
export const CHAT_TABS = Object.freeze([
  /* ALL (Tyler 2026-12-20 "take layouts from other games that do it successfully"): every channel in one log, each line marked with its
     channel, as an MMO's main chat tab reads. It sends to the channel its picker holds (ALL_SEND below). It counts no unread: it is the room. */
  Object.freeze({ id: 'all', label: 'All', send: null, placeholder: 'Message everyone…', unread: false, merge: true }),
  /* Global has no tab of its own (`tab: false`): its lines read on All, as an MMO's room channel does in the main tab, and the strip keeps to
     one row at the box's starting width. Its lines, its sends and the Town Crier are All's while the field's button says Global. */
  Object.freeze({ id: 'global', label: 'Global', send: 'global', placeholder: 'Message everyone…', tab: false }),
  /* TRADE (Tyler 2026-12-20 "no trade channel is crazy"): buying and selling, apart from Global's talk, with a slower slow mode of its own
     (TRADE_RULE). Item links work here as in every channel. */
  Object.freeze({ id: 'trade', label: 'Trade', send: 'trade', placeholder: 'Buy, sell or trade…' }),
  Object.freeze({ id: 'party', label: 'Party', send: 'party', placeholder: 'Message the party…', needs: 'party' }),
  Object.freeze({ id: 'clan', label: 'Clan', send: 'clan', placeholder: 'Message your clan…', needs: 'clan' }),
  Object.freeze({ id: 'system', label: 'System', send: null, placeholder: 'Game notices, alerts and drops' }),
  Object.freeze({ id: 'combat', label: 'Combat', send: null, placeholder: 'Combat log', unread: false }),
]);

/* THE TABS THE ALL TAB GATHERS, in the order its channel marks are told apart: every talk tab but All itself and Combat. */
export const ALL_SOURCES = Object.freeze(['global', 'trade', 'party', 'clan', 'system']);

/* WHERE A LINE TYPED ON ALL GOES: the first of these the hero can speak in (a party's own talk first, as in a party the player is
   talking to the party: friends playthrough 2026-12-13 F13), until the player picks another on the field's channel button or types a
   channel command (/g /t /p /c). */
export const ALL_SEND = Object.freeze(['party', 'global']);

/* A line's channel mark on All: the short word and the channel's colour token (src/styles/tokens.css). */
export const CHANNEL_MARK = Object.freeze({
  global: Object.freeze({ mark: 'Global', tone: 'global' }),
  trade: Object.freeze({ mark: 'Trade', tone: 'trade' }),
  party: Object.freeze({ mark: 'Party', tone: 'party' }),
  clan: Object.freeze({ mark: 'Clan', tone: 'clan' }),
  system: Object.freeze({ mark: 'System', tone: 'system' }),
  whisper: Object.freeze({ mark: 'Whisper', tone: 'whisper' }),
});

/* THE TRADE CHANNEL'S PACE (1440-chat-trade.sql hr_chat_send reads this number; tests/chat-social.mjs TR-1 holds the two equal): one
   account's Trade lines stand at least this many seconds apart, so an offer is said, not shouted. Global's crowd-based slow mode is
   for talk; a sell line repeated every few seconds is the spam every MMO's trade channel fights. JUDGMENT. */
export const TRADE_RULE = Object.freeze({ gapS: 30 });

/* THE TOWN CRIER's words on the Global tab (src/shell/windows/chat-crier.js). Prices and counts are the server's. */
export const CRIER = Object.freeze({
  label: 'Town Crier',
  mark: 'Crier',
  cry: 'Cry it',
  done: 'No more lines today',
  empty: 'Type the line first',
  note: (q) => 'Goes to everyone online, in gold. ' + q.n + ' of ' + q.perDay + ' today.',
});

/* A whisper conversation's tab: id 'w:<user id>', one of the other player's heroes as the label (it reaches the player on any of them, so the field says so: windows/chat.js). */
export const WHISPER = Object.freeze({ prefix: 'w:', placeholder: (name) => 'Message ' + name + '…' });

/* The client mirrors the server's body rules so a refusal is rare, never so it can be skipped. */
export const CHAT_LIMITS = Object.freeze({
  bodyMax: 240,          // hr_chat_body_fault c_max_len
  linksMax: 3,           // hr_chat_body_fault c_max_links
  linesPerTab: 200,      // kept in memory per tab; older lines drop off the top
  whisperTabsMax: 6,     // open conversations; the oldest quiet one closes first
  friendsPollMs: 30000,  // hr_social_state (also the presence stamp, floor 20 s server-side)
  /* A hidden page's slower poll, only the stamp that keeps the account online for its friends (SocialSession.setAway). The server
     reads "online" as seen inside 75 s (hr_social_state c_online), and a browser may hold a hidden page's timer to once a minute:
     under 60 s so that minute's firing still asks, whichever cadence the page gets. */
  friendsPollAwayMs: 55000,
  /* A friend's ask, answer or removal pushed to the inbox (1091-social-nudge.sql) re-reads hr_social_state at most once in this long:
     15 a minute at worst, plus the poll's 2, inside the server's social:read limit of 20. */
  friendsNudgeGapMs: 4000,
  /* An OPEN Clan window reads its roster again this often (src/shell/windows/clan.js; QA pass 16 A): a join, a leave, a rank and who is
     online push this account nothing. 4 a minute while open, inside hr_clan_roster's clan:read limit of 30. */
  clanRosterMs: 15000,
  /* Private broadcast topics one client may join for chat at once (src/social/realtime.js): global,
     system and trade are three, and the account's inbox (its whispers, its party's lines and its clan's lines) is the
     fourth; the rest is slack. Each join is one authorization and one socket subscription on Realtime,
     so the ceiling is a cost bound, not a feature (2026-12-26-chat-broadcast.sql, 1041-social-clans.sql). */
  realtimeBindingsMax: 5,
  /* After a topic (re)joins, the history is re-read this long later, once for the whole burst of joins,
     to add the lines the socket missed while it was down. */
  catchUpMs: 250,
});

/* THE WORLD'S NOTICES: lines only the SERVER writes, never a player (Tyler's "super-rare drop moments": a
   broadcast). One row per kind; supabase/migrations/2026-11-24-rare-broadcast.sql seeds hr_world_notice_rules
   from it and tests/chat-social.mjs RB-1 holds the two equal.
     channel             the chat channel a notice is written to (System: no player can write it)
     perCharacterPerDay  notices one character may post per UTC day; a streak past it is journalled, not posted */
export const WORLD_NOTICES = Object.freeze({
  rare_drop: Object.freeze({ channel: 'system', perCharacterPerDay: 3 }),
});

/* ONE GLOBAL FOR THE WHOLE SERVER, IN SMALL BATCHES WITH A SLOW MODE WHEN CROWDED (Tyler 2026-11-20, 28-6, and 2026-11-21, 31-1).
   tools/gen-social-catalogue.mjs writes the server's rows from these (hr_chat_global_rule, hr_chat_slow_mode; --check holds them equal).
   GLOBAL_BATCH  the server sends Global's new lines to everyone listening once every `everyS` seconds, as one message, never one a line:
                 a line is sent once it is `settleS` old (so a send still committing is not skipped), at most `maxLines` a batch. The
                 sender sees its own line at once, from its send's answer. JUDGMENT: a few seconds is chat, and one message a batch is the
                 whole of the bill (31-1: "it costs nothing extra").
   SLOW_MODE     how long one account waits between Global lines, by how many lines the whole room sent in the last minute: the
                 busiest row at or under the room's rate applies; under the first row only the send limit holds. JUDGMENT, the
                 playtest reads it: a room of a few is never slowed, a crowded one tightens as it grows. */
export const GLOBAL_BATCH = Object.freeze({ everyS: 5, settleS: 2, maxLines: 100 });
export const SLOW_MODE = Object.freeze([
  Object.freeze({ linesPerMin: 12, gapS: 10 }),
  Object.freeze({ linesPerMin: 30, gapS: 30 }),
  Object.freeze({ linesPerMin: 60, gapS: 60 }),
]);

/* THE FRIEND LINK AT SIGN-UP (GR-72; 1044-friend-link.sql): an account this many hours old or newer may arrive by a friend's link, once. */
export const FRIEND_LINK = Object.freeze({ newAccountHours: 24 });

/* THE WORDS A SLOW MODE REFUSAL READS (the server's `wait_s`). */
/* A '/' command's refusals in the chat field (src/social/chat-commands.js): short labels, a hint each. */
export const COMMAND_WORDS = Object.freeze({
  whisper_usage: 'Whisper: /w Name message',
  channel_closed: 'You can\'t talk there yet. Join a party or clan first.',
  whisper_unknown: 'Player not found · Right-click a name, then Message',
  chat_unknown_command: 'Unknown command · Whisper: /w Name message',
});

export const SLOW_MODE_WORDS = Object.freeze({
  wait: (s) => 'Global is busy. You can send again in ' + s + (s === 1 ? ' second.' : ' seconds.'),
  trade: (s) => 'Trade lines stand ' + TRADE_RULE.gapS + ' seconds apart. You can send again in ' + s + (s === 1 ? ' second.' : ' seconds.'),
});
