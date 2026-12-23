// src/data/text/chatbox.js — THE SEE-THROUGH CHAT'S OWN WORDS (?ui=iron: src/shell/windows/chat-iron.js), read by t('chatbox.<key>') and brought
// by ./late/chatbox.js with the new HUD, so the switch off carries none of them. {room} a channel's label or a player's name, {wait} whole seconds.
export const CHATBOX_TEXT = Object.freeze({
  all: 'All',
  trade: 'Trade',
  whisper: 'Whisper',
  send_to: 'Send a message to {room}…',
  change_channel: 'Change Channel',
  settings: 'Chat Settings',
  opacity: 'Background Opacity',
  times: 'Timestamps',
  larger: 'Larger Chat',
  smaller: 'Smaller Chat',
  newest: 'Newest Messages',
  trade_busy: 'Trade is busy. You can send again in {wait}s.',
});
