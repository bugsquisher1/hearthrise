// ════════════════════════════════════════════════════════════════════════
// src/net/site-status.js — WHAT THE TEAM SAYS ABOUT A DEPLOY OR AN OUTAGE, READ FROM THE SITE, NOT THE SERVER (audit 2026-12-17
// launch #15: during a deploy or an outage the game said "Your heroes keep hunting", which may be untrue when the server is down).
//
// status.json at the site's root is a small static file, so it answers when the game server does not. The integrator writes it with
// `node tools/site-status.mjs` (set / clear / check; a release script imports its setSiteStatus and clearSiteStatus). Its shape:
//   { "kind": "deploy" | "outage", "from": ISO, "at": ISO (deploy only: when it starts), "until": ISO, "message"?: plain text }
// Beside a notice or alone, `"ui": "iron" | "off"` is the new interface's switch for everyone (src/render/ui-skin.js), and it never expires.
// A notice EXPIRES BY ITSELF: past `until` it says nothing, and no notice lasts longer than STATUS_MAX_MS from `from`, so one forgotten
// notice is gone within hours. Anything malformed says nothing. `{}` is the cleared file.
//   readStatus(text, now)          the notice in force: null | { kind, phase: 'soon' | 'now', at, until, words }
//   uiOf(text)                     the switch: 'iron' | 'off' | '' (it says neither), or null (the file could not be read: change nothing)
//   lostWords(state, online, st)   the connection line's words while the server cannot be reached (src/net/connection.js), or null
// Pure, its words in the page's language (src/data/lang.js; a written message is English, so another language reads the kind's own line):
// the tool reads it too. Fetching it is src/app/site-notice.js's (through src/session/server.js readServed: no-store
// and a ?n=<now> query, so neither the HTTP cache nor the service worker, which keeps only ?v= files (sw.js isKept), can answer it).
// ════════════════════════════════════════════════════════════════════════

import { say, pageLang } from '../data/lang.js';

export const STATUS_FILE = 'status.json';
export const STATUS_MAX_MS = 6 * 60 * 60 * 1000;
export const STATUS_MESSAGE_MAX = 160;
export const STATUS_KINDS = Object.freeze(['deploy', 'outage']);

export const SITE_WORDS = Object.freeze({
  soon: say('Update at {time}. The game pauses for a few minutes.'),
  deploy: say('Updating the game. Back in a few minutes.'),
  outage: say('Hearthrise is temporarily unavailable. Please try again later.'),
  unreachable: say('Connection lost. Reconnecting…'),
});

const ms = (v) => (typeof v === 'string' && v ? Date.parse(v) : NaN);

/** A clock time in the player's own zone, short ("2:30 PM"). */
export function clockOf(at, locale = pageLang() === 'en' ? undefined : pageLang()) {
  try { return new Date(at).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' }); } catch (e) { return new Date(at).toISOString().slice(11, 16) + ' UTC'; }
}

/** The notice the file holds at `now`, or null (none, expired, too long, malformed). Pure. */
export function readStatus(text, now, locale) {
  let s;
  try { s = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return null; }
  if (!s || typeof s !== 'object' || !STATUS_KINDS.includes(s.kind)) return null;
  const from = ms(s.from), until = ms(s.until);
  if (!(from <= now && now < until && until - from <= STATUS_MAX_MS)) return null;
  const at = s.kind === 'deploy' ? ms(s.at) : from;
  if (!(at >= from && at < until)) return null;
  const phase = now < at ? 'soon' : 'now';
  const message = pageLang() === 'en' && typeof s.message === 'string' && s.message.trim() && s.message.length <= STATUS_MESSAGE_MAX ? s.message.trim() : '';
  const words = phase === 'soon' ? SITE_WORDS.soon.replace('{time}', clockOf(at, locale)) : message || SITE_WORDS[s.kind];
  return Object.freeze({ kind: s.kind, phase, at, until, words });
}

export const STATUS_UI = Object.freeze(['iron', 'off']);
/** The new interface's switch as the file has it (above). Pure. */
export function uiOf(text) {
  let s;
  try { s = JSON.parse(text); } catch (e) { return null; }
  return s && typeof s === 'object' && !Array.isArray(s) ? (STATUS_UI.includes(s.ui) ? s.ui : '') : null;
}

/** The connection line's words for `state`, or null for its own (src/net/connection.js CONNECTION_WORDS). Offline, the browser is
    the cause and the heroes do keep hunting on the server; online and lost, the server may be down, so nothing is promised. */
export function lostWords(state, online, status) {
  if (state !== 'lost' || !online) return null;
  return status && status.phase === 'now' ? status.words : SITE_WORDS.unreachable;
}
