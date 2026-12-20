// ════════════════════════════════════════════════════════════════════════
// src/social/chat-commands.js — "/w Name message" IN THE CHAT FIELD (QA pass 7: it went out on Global).
//
// A line starting with "/" is a command, never a chat line. "/w", "/whisper", "/msg" and "/tell" whisper a player by name: one
// this account already knows (an open or past conversation, a friend) goes to that id; any other name goes AS A NAME, and the
// server finds the hero (hr_whisper_send resolves it, hr_social_target; QA pass 14: "/w Maelis" read "Player not found" while
// she was online, because only known names were tried). The client never turns a name into an id itself.
// A CHANNEL COMMAND (the chat redesign, Tyler 2026-12-20): "/g", "/t", "/p", "/c" (or "/global", "/trade", "/party", "/clan") with words
// sends those words to that channel; alone, it points the field at that channel (the All tab's picker). Anything else is refused.
// PURE: the caller sends (WhisperStore.send).
// ════════════════════════════════════════════════════════════════════════

const WHISPER_CMD = /^\/(?:w|whisper|msg|tell)(?:\s+(\S+))?(?:\s+([\s\S]*))?$/i;
const CHANNEL_CMD = /^\/(g|global|t|trade|p|party|c|clan)(?:\s+([\s\S]*))?$/i;
const CHANNEL_OF = Object.freeze({ g: 'global', global: 'global', t: 'trade', trade: 'trade', p: 'party', party: 'party', c: 'clan', clan: 'clan' });

/**
 * The chat field's text read as a command.
 * @param {string} text
 * @param {Array<{id: string, name: string}>} known  the players this account knows (conversations first, then friends)
 * @returns {null | {kind: 'whisper', id: string|null, name: string, body: string} | {kind: 'channel', channel: string, body: string}
 *   | {kind: 'refuse', error: string}}
 *   null: a plain chat line; id null: a name the server is to find; a channel's body '' only points the field there
 */
export function chatCommand(text, known) {
  const s = String(text || '').trim();
  if (!s.startsWith('/')) return null;
  const ch = CHANNEL_CMD.exec(s);
  if (ch) return { kind: 'channel', channel: CHANNEL_OF[ch[1].toLowerCase()], body: (ch[2] || '').trim() };
  const m = WHISPER_CMD.exec(s);
  if (!m) return { kind: 'refuse', error: 'chat_unknown_command' };
  const name = m[1] || '';
  const body = (m[2] || '').trim();
  if (!name || !body) return { kind: 'refuse', error: 'whisper_usage' };
  const want = name.toLowerCase();
  const who = (Array.isArray(known) ? known : []).find((p) => p && typeof p.name === 'string' && p.name.toLowerCase() === want);
  return who ? { kind: 'whisper', id: who.id, name: who.name, body } : { kind: 'whisper', id: null, name, body };
}
