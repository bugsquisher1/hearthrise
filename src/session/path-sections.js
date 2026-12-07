// ════════════════════════════════════════════════════════════════════════
// src/session/path-sections.js — THE PATH DECIDES WHICH WINDOWS THE TOP BAR SHOWS (02-architecture.md 8b.2 item 2, lane/ux-reveal).
//
// A brand-new hero saw eight icons and a Work window it could do nothing with. Now an icon shows once the Path row that opens its
// window (src/data/the-path.js `opens`) has been reached by the ACCOUNT, read only from what the server projects for the open heroes:
// the Level (levelOf), the grounds hunted (hunt_bests), a party seat, a hunt that ended on stamina, a trade job. An event row is also
// reached at its own expectLevel, so a hero who is past it never loses a window it has earned.
//
// FAIL OPEN, NEVER SHUT (CLAUDE.md section 6): until the server has told any open hero's Level, nothing is hidden. A window no Path row
// opens is always shown (the Menu's rows, the Book). The Settings switch Show every window (SHOW_EVERY_WINDOW) shows them all.
// Display only: a hidden window's icon and key are quiet, and the server still decides every press. Nothing here gates a capability.
// ════════════════════════════════════════════════════════════════════════
import { THE_PATH, levelsOf, SHOW_EVERY_WINDOW } from '../data/the-path.js';
import { HUNTS } from '../data/hunts.js';
import { levelOf } from './character-sections.js';
import { huntOf, huntBestsOf } from './hunt-sections.js';
import { partyMembershipOf } from './party-sections.js';
import { tradeJobsOf } from './trade-sections.js';
import { switchOn } from './player-switch.js';

/* The data a level row may read here. A row whose file is not listed has no Level (levelsOf answers []), so it counts as reached. */
const MODS = Object.freeze({ 'src/data/hunts.js': Object.freeze({ HUNTS }) });

/* Windows no Path row opens that still wait for a moment (8b.4: Friends and Clan arrive with the first party). */
const EXTRA = Object.freeze({ friends: 'party_ready', clan: 'party_ready' });

/** window id -> the ids of the Path rows that open it (any one reached shows it). Pure, built once. */
export const OPENED_BY = (() => {
  const m = new Map();
  for (const r of THE_PATH) for (const w of r.opens) { if (!m.has(w)) m.set(w, []); m.get(w).push(r.id); }
  for (const [w, id] of Object.entries(EXTRA)) m.set(w, [id]);
  return m;
})();

/**
 * The account's facts as the server projects them for the open heroes, or null when no hero's Level is known yet.
 * { level: the highest Level, events: Set of the Path events the server shows happened }. Pure.
 */
export function pathFactsOf(heroes) {
  let level = 0;
  const events = new Set(['start']);
  for (const cs of heroes || []) {
    const lv = levelOf(cs);
    if (!lv) continue;
    level = Math.max(level, lv.level);
    const h = huntOf(cs), bests = huntBestsOf(cs), party = partyMembershipOf(cs), jobs = tradeJobsOf(cs);
    const grounds = bests ? Object.values(bests.grounds) : [];
    if (grounds.length || (h && h.ended)) events.add('first_leave');
    if (party && party.seats.length >= 2) events.add('party_ready');
    if (grounds.some((g) => !!g.party)) { events.add('party_ready'); events.add('party_hunt_10min'); events.add('party_hunt_15min'); }
    /* a hunting day that ended, or a job in town: the hero works, so Work and its places are useful now (the rest_plan row too) */
    if ((h && h.ended && h.endReason === 'stamina') || (jobs && jobs.job)) { events.add('first_stamina_end'); events.add('party_hunt_10min'); }
  }
  return level > 0 ? { level, events } : null;
}

/** Has the account reached Path row `r`? An event row by its event or its expectLevel, a level row by its first Level. Pure. */
export function rowReached(r, facts) {
  if (r.opener.kind === 'event') return facts.events.has(r.opener.event) || (Number.isInteger(r.opener.expectLevel) && facts.level >= r.opener.expectLevel);
  if (r.opener.kind === 'level') { const at = levelsOf(r, MODS); return !at.length || facts.level >= Math.min(...at); }
  return true;
}

const ROW_BY_ID = new Map(THE_PATH.map((r) => [r.id, r]));

/** Is window `id` shown for these facts? null facts (nothing known yet) shows everything. Pure. */
export function windowShownFor(id, facts) {
  if (!facts) return true;
  const by = OPENED_BY.get(id);
  if (!by) return true;
  return by.some((rid) => rowReached(ROW_BY_ID.get(rid), facts));
}

/** The one reader the icon row, All characters and the keys use: (id) => shown, for the open heroes `heroes`. */
export function pathShows(heroes) {
  if (switchOn(heroes || [], SHOW_EVERY_WINDOW)) return () => true;
  const facts = pathFactsOf(heroes);
  return (id) => windowShownFor(id, facts);
}
