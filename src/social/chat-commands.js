// ════════════════════════════════════════════════════════════════════════
// src/social/chat-commands.js — "/w Name message" IN THE CHAT FIELD (QA pass 7: it went out on Global).
//
// A line starting with "/" is a command, never a chat line. "/w", "/whisper", "/msg" and "/tell" whisper a player by name: one
// this account already knows (an open or past conversation, a friend) goes to that id; any other name goes AS A NAME, and the
// server finds the hero (hr_whisper_send resolves it, hr_social_target; QA pass 14: "/w Maelis" read "Player not found" while
// she was online, because only known names were tried). The client never turns a name into an id itself. Anything else is refused.
// PURE: the caller sends (WhisperStore.send).
// ════════════════════════════════════════════════════════════════════════

const WHISPER_CMD = /^\/(?:w|whisper|msg|tell)(?:\s+([\s\S]*))?$/i;

/* A name and the rest of the line. A HERO'S NAME MAY BE TWO WORDS (systems audit item 21: "/w Bren Ashby hi" went to "Bren", who may be somebody
   else): a name in quotes is that name whole; else the longest known name the line starts with; else its first word. A name nobody here knows may
   still be two words (played 2026-12-23: "/w Hester Quill thanks" went to "Hester"), so `two` reads the line that way and is asked first. */
function nameAndBody(rest, known) {
  const quoted = /^["“”„]([^"“”„]+)["“”„]\s*([\s\S]*)$/.exec(rest);
  if (quoted) return { name: quoted[1].trim(), body: quoted[2].trim() };
  const low = rest.toLowerCase();
  let best = null;
  for (const p of known) {
    if (!p || typeof p.name !== 'string' || !p.name) continue;
    if (low.startsWith(p.name.toLowerCase()) && /^(\s|$)/.test(rest.slice(p.name.length)) && (!best || p.name.length > best.name.length)) best = p;
  }
  const n = best ? best.name.length : (/^\S*/.exec(rest) || [''])[0].length;
  const pair = best ? null : /^(\S+)\s+(\S+)\s+([\s\S]+)$/.exec(rest);
  return { name: rest.slice(0, n), body: rest.slice(n).trim(), ...(pair ? { two: { name: pair[1] + ' ' + pair[2], body: pair[3].trim() } } : {}) };
}

/**
 * The chat field's text read as a command.
 * @param {string} text
 * @param {Array<{id: string, name: string}>} known  the players this account knows (conversations first, then friends)
 * @returns {null | {kind: 'whisper', id: string|null, name: string, body: string, two?: {name: string, body: string}} | {kind: 'refuse', error: string}}
 *   null: a plain chat line; id null: a name the server is to find, `two` (when the line can be read so) before it
 */
export function chatCommand(text, known) {
  const s = String(text || '').trim();
  if (!s.startsWith('/')) return null;
  const m = WHISPER_CMD.exec(s);
  if (!m) return { kind: 'refuse', error: 'chat_unknown_command' };
  const people = Array.isArray(known) ? known : [];
  const { name, body, two } = nameAndBody((m[1] || '').trim(), people);
  if (!name || !body) return { kind: 'refuse', error: 'whisper_usage' };
  const want = name.toLowerCase();
  const who = people.find((p) => p && typeof p.name === 'string' && p.name.toLowerCase() === want);
  return who ? { kind: 'whisper', id: who.id, name: who.name, body } : { kind: 'whisper', id: null, name, body, ...(two ? { two } : {}) };
}
