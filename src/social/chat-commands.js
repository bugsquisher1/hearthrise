// ════════════════════════════════════════════════════════════════════════
// src/social/chat-commands.js — "/w Name message" IN THE CHAT FIELD (QA pass 7: it went out on Global).
//
// A line starting with "/" is a command, never a chat line. "/w", "/whisper", "/msg" and "/tell" whisper a player this
// account already knows by name: an open or past conversation, or a friend (the server has no lookup by name, and
// a name is never trusted to pick an id the client has not been given). Anything else is refused with a hint.
// PURE: the caller sends (WhisperStore.send).
// ════════════════════════════════════════════════════════════════════════

const WHISPER_CMD = /^\/(?:w|whisper|msg|tell)(?:\s+(\S+))?(?:\s+([\s\S]*))?$/i;

/**
 * The chat field's text read as a command.
 * @param {string} text
 * @param {Array<{id: string, name: string}>} known  the players this account knows (conversations first, then friends)
 * @returns {null | {kind: 'whisper', id: string, name: string, body: string} | {kind: 'refuse', error: string}}
 *   null: a plain chat line
 */
export function chatCommand(text, known) {
  const s = String(text || '').trim();
  if (!s.startsWith('/')) return null;
  const m = WHISPER_CMD.exec(s);
  if (!m) return { kind: 'refuse', error: 'chat_unknown_command' };
  const name = m[1] || '';
  const body = (m[2] || '').trim();
  if (!name || !body) return { kind: 'refuse', error: 'whisper_usage' };
  const want = name.toLowerCase();
  const who = (Array.isArray(known) ? known : []).find((p) => p && typeof p.name === 'string' && p.name.toLowerCase() === want);
  if (!who) return { kind: 'refuse', error: 'whisper_unknown' };
  return { kind: 'whisper', id: who.id, name: who.name, body };
}
