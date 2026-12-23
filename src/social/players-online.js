// ════════════════════════════════════════════════════════════════════════
// src/social/players-online.js — HOW MANY PLAYERS ARE ONLINE, AS THE SERVER COUNTS, AND WHAT THEIR HEROES ARE DOING.
//
// Tracker r16, widened by Tyler 2026-11-18 ("for the sake of transparency"): every hero playing in a browser now PLUS every
// hero still active on the server with the game closed (each character once). The line is the ACCOUNTS those heroes belong to
// (OP-1, 12-targets 20: one player and three recruits read "4 online"), and on hover the heroes and their lines by activity. One per SocialSession (the account's social side), answered on the social poll (hr_social_poll), so it costs no
// timer and no request of its own. The poll names this account's OPEN character slots (the server stamps those of its own
// characters present); the count itself is the world tick's, once a fire, read by the poll as one row
// (2027-05-05-players-online-by-activity.sql, 1114-players-online-accounts.sql): `online` the heroes, `online_by` their seven
// lines, which add up to it, `online_players` their accounts. Counts only, no one's name or id.
//
// All are the server's, REPLACED together by each answer. An answer that fails, is stale or is malformed (lines that are
// not the seven whole numbers adding up to the heroes, more accounts than heroes, heroes of nobody) shows nothing ("—" and no lines), never the last numbers as if they
// were still true. Nothing can spend them or gate on them.
// ════════════════════════════════════════════════════════════════════════
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';

/** The server's lines, in the order the hover lists them (each a row hud.online_<id>). */
const ONLINE_LINES = Object.freeze(['hunting', 'tower', 'gathering', 'crafting', 'training', 'hearth', 'town']);

const count = (n) => Number.isSafeInteger(n) && n >= 0;

/** The counter's words: "14 players online" (OP-1: accounts, never heroes); "— online" before (or without) a server answer. Pure. */
export function onlineWords(n) {
  return count(n) ? t('hud.online_n', { count: n, n: whole(n) }) : t('hud.online_none');
}

/** The same, short, for the line it shares with the zoom over the dock under ?ui=iron: "214 Players Online", and nothing before a server answer
 *  (copy-tonight QA #11: "— online" read as a broken number). Pure. */
export function onlineShort(n) {
  return count(n) ? t('hud.ir_online', { count: n, n: whole(n) }) : '';
}

/** The hover's lines, [{ id, text: "Hunting 3" }]: the heroes in all, then ONLINE_LINES in order; a line at 0 is left out; none without a breakdown. Pure. */
export function onlineLines(by) {
  if (!by) return [];
  const n = Object.assign({ heroes: ONLINE_LINES.reduce((sum, id) => sum + by[id], 0) }, by);
  return ['heroes', ...ONLINE_LINES].filter((id) => n[id] > 0).map((id) => ({ id, text: t('hud.online_' + id, { n: whole(n[id]) }) }));
}

/** The server's answer as one reading: { n (the players), by } when the heroes and the seven lines are whole numbers that add up and the accounts are
    whole, as many as a hero each at most and none without one; else null. Pure. */
function readOnline(b) {
  const online = b && b.online, by = b && b.online_by, n = b && b.online_players;
  if (!count(online) || !count(n) || n > online || (n === 0) !== (online === 0) || !by || typeof by !== 'object' || Array.isArray(by)) return null;
  let sum = 0;
  const lines = {};
  for (const id of ONLINE_LINES) {
    if (!count(by[id])) return null;
    lines[id] = by[id];
    sum += by[id];
  }
  return sum === online ? { n, by: Object.freeze(lines) } : null;
}

export class PlayersOnline {
  /**
   * @param {object} o
   * @param {() => number[]} o.slots     the account's open character slots
   * @param {() => void} [o.changed]     told when the count or its lines change
   */
  constructor(o) {
    this._slots = o.slots;
    this._changed = o.changed || (() => {});
    this._dead = false;
    /** The players the server counts, or null when there is no fresh answer. */
    this.count = null;
    /** Their heroes by activity, the server's lines ({ hunting, tower, ... }), or null with the count. */
    this.by = null;
  }

  /** The slots the poll names. */
  slots() { return (this._slots() || []).filter((s) => Number.isInteger(s) && s >= 0 && s <= 32).slice(0, 8); }

  /** The poll's answer (null when the server gave none): its counts replace the last ones together; anything else shows nothing. */
  take(body) {
    if (this._dead) return null;
    const r = readOnline(body);
    const n = r ? r.n : null, lines = r ? r.by : null;
    if (n !== this.count || JSON.stringify(lines) !== JSON.stringify(this.by)) { this.count = n; this.by = lines; this._changed(); }
    return n;
  }

  /** The number the counter shows: the server's, never under this account while a hero of it is open (QA pass 8: "0 online" while signed in,
      the world tick had not stamped it yet). Display only; null with the count. */
  shown() { return this.count === null ? null : Math.max(this.count, this.slots().length ? 1 : 0); }

  destroy() { this._dead = true; this.count = null; this.by = null; }
}
