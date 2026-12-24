// ════════════════════════════════════════════════════════════════════════
// src/session/live-event-sections.js — THE LIVE EVENTS AS THE SERVER STATES THEM (supabase/migrations/2027-03-22-live-events.sql §3).
//
// Reads the envelope's `live_events` section (hr_live_events_view, 1043-hearthrise.sql): the next window of every event within one
// cycle (28 days) whose switch (hr_feature_switches: event_xp_bonus, event_world_boss, event_ground_finds) is on for this account. THE SWITCH IS THE SERVER'S: a switch off for
// everyone answers null, and null is no event at all, so a half-built or switched-off event shows nothing anywhere.
// Every envelope replaces the section; nothing here holds a number of its own. The dial (`pm`), the window (`starts`, `ends`)
// and the scope are the server's rows, bounded and nothing more. What a dial does is the server's (the settle). A world boss's row has
// no dial (it opens his room and moves no number). The Hearthrise's pm is its lit size, or before it lights the size the fire would
// light at now (`lit` says which).
// AN EVENT A GAME MASTER MADE (2060-gm-events.sql, an id `gm_<n>`) carries its own name and an optional line in the languages it was given: they
// join the page's language here, so every sentence around them, and System's lines in chat, read them in it.
// ════════════════════════════════════════════════════════════════════════

import { LIVE_EVENTS, WORDS } from '../data/live-events.js';
import { LANG, addPack, say } from '../data/lang.js';
import { serverNowOf } from './hunt-sections.js';

/* More rows than any week holds: a malformed section can't make the plate a wall. */
const MAX_ROWS = 32;
const DIALS = new Set(['xpPm', 'findPm']);
const id = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,64}$/.test(v) ? v : null);
const at = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };

/* A Game Master's words, { en, 'pt-BR', 'pl-PL' }: the English, with its translation put in the page's language. One the language already has stands. */
const text = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : '');
const learned = new Map();
function wordsIn(w, max) {
  const en = w && typeof w === 'object' ? text(w.en, max) : '', mine = en && LANG() !== 'en' ? text(w[LANG()], max) : '';
  if (mine && learned.get(en) !== mine && (learned.has(en) || say(en) === en)) { learned.set(en, mine); addPack({ src: { [en]: mine } }); }
  return en;
}
/** A Game Master's words in the page's language, the English where it has none; '' for none. */
export const ownWords = (w, max) => say(wordsIn(w, max));
/** An event's words: its catalogue row's, or a Game Master's event's (WORDS.made_*) around its own name; null for one this client has none for. */
export function eventWordsOf(e) {
  if (e.name) return { ...(e.dial === 'findPm' ? WORDS.made_finds : WORDS.made_xp), name: say(e.name) };
  const row = Object.hasOwn(LIVE_EVENTS, e.id) ? LIVE_EVENTS[e.id] : null;
  return row && row.type === e.type ? row.words : null;
}

const decorSeen = new WeakMap();
/** The town decorations of the events on now, by the server's clock (['tree', 'snow']), or null for none. Read each frame, worked out once a section. */
export function decorOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('live_events') : null;
  if (!Array.isArray(s)) return null;
  if (!decorSeen.has(s)) decorSeen.set(s, (liveEventsOf(cs) || []).filter((e) => e.decor.length));
  const with_ = decorSeen.get(s), now = with_.length ? serverNowOf(cs) : null;
  const on = now === null ? null : with_.find((e) => now >= e.startsMs && now < e.endsMs);
  return on ? on.decor : null;
}

/**
 * The events the server lists for this hero: [{ id, type, dial, pm, scope, startsMs, endsMs, live, sized, lit, boss, name, decor }], or null when the server
 * sent none (every switch off, or nothing within the week). A row that is not well formed is left out, never guessed at.
 */
export function liveEventsOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('live_events') : null;
  if (!Array.isArray(s)) return null;
  const out = [];
  for (const e of s.slice(0, MAX_ROWS)) {
    if (!e || typeof e !== 'object') continue;
    const startsMs = at(e.starts), endsMs = at(e.ends);
    const dial = e.dial === null && id(e.boss) ? null : DIALS.has(e.dial) ? e.dial : undefined;
    if (!id(e.id) || !id(e.type) || dial === undefined || !Number.isSafeInteger(e.pm) || e.pm < 0 || startsMs === null || endsMs === null || endsMs <= startsMs) continue;
    /* the server's words of a page event are taken even once it is over (`over`): its lines in chat still name it */
    const made = e.id.startsWith('gm_'), name = made ? wordsIn(e.names, 60) : '';
    if (made) wordsIn(e.said, 200);
    if (made && (!name || e.over === true)) continue;
    const scope = Array.isArray(e.scope) ? e.scope.filter((x) => id(x)).slice(0, 32) : [];
    out.push({ id: e.id, type: e.type, dial, pm: e.pm, scope, startsMs, endsMs, live: e.live === true,
      sized: e.sized === 'fire' ? 'fire' : null, lit: e.lit === true, boss: dial === null ? e.boss : null,
      name, decor: made && Array.isArray(e.decor) ? e.decor.filter((d) => d === 'tree' || d === 'snow') : [] });
  }
  return out.length ? joined(out) : null;
}

/* AN EVENT WRITTEN AS ROWS THAT MEET (src/data/live-events.js `joins`) is one event: the row that carries another on lengthens it and is not listed
   itself. Once the first is over the server lists the last alone, under the same words. */
function joined(list) {
  const out = [], heads = new Map();
  for (const e of list.slice().sort((a, b) => a.startsMs - b.startsMs)) {
    const row = /** @type {{ joins?: string } | null} */ (Object.hasOwn(LIVE_EVENTS, e.id) ? LIVE_EVENTS[e.id] : null);
    const head = row && row.joins ? heads.get(row.joins) : null;
    if (head && head.endsMs === e.startsMs && head.pm === e.pm) { head.endsMs = e.endsMs; heads.set(e.id, head); continue; }
    out.push(e); heads.set(e.id, e);
  }
  return out;
}

/**
 * THE GREAT HEARTH'S FIRE as the server states it (the `hearth_fire` section, 1043-hearthrise.sql hr_hearth_fire_view), or null while
 * the XP switch is off for this account or the section is malformed: { marks, of, fuel, goal, need, pm, full, next: {id, startsMs, endsMs}
 * | null, lit: {id, pm, startsMs, endsMs} | null }. `need` is the fuel to the next mark (null when full); `pm` the size it would light at now.
 */
export function fireOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('hearth_fire') : null;
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const n = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
  const win = (w, withPm) => {
    if (!w || typeof w !== 'object' || !id(w.id)) return null;
    const startsMs = at(w.starts), endsMs = at(w.ends);
    if (startsMs === null || endsMs === null || endsMs <= startsMs || (withPm && n(w.pm) === null)) return null;
    return withPm ? { id: w.id, pm: w.pm, startsMs, endsMs } : { id: w.id, startsMs, endsMs };
  };
  if (n(s.marks) === null || n(s.of) === null || n(s.fuel) === null || n(s.goal) === null || n(s.pm) === null) return null;
  return { marks: s.marks, of: s.of, fuel: s.fuel, goal: s.goal, need: n(s.need), pm: s.pm, full: s.full === true,
    next: win(s.next, false), lit: win(s.lit, true) };
}
