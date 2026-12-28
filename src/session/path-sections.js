// ════════════════════════════════════════════════════════════════════════
// src/session/path-sections.js — THE PATH DECIDES WHICH WINDOWS THE TOP BAR SHOWS (02-architecture.md 8b.2 item 2, lane/ux-reveal).
//
// A brand-new hero saw eight icons and a Work window it could do nothing with. Now an icon shows once the Path row that opens its
// window (src/data/the-path.js `opens`) has been reached by the ACCOUNT, read only from what the server projects for the open heroes:
// the Level (levelOf), the grounds hunted (hunt_bests), a party seat, a hunt that ended on stamina, a trade job. An event row is also
// reached at its own expectLevel, so a hero who is past it never loses a window it has earned.
//
// AN ACCOUNT LED BY QUESTS (src/data/quests.js) opens them by the quests' Levels instead, about one a Level.
// An account made before the quests keeps the rows above, so no window it has goes.
//
// FAIL OPEN, NEVER SHUT (CLAUDE.md section 6): until the server has told any open hero's Level, nothing is hidden. A window no Path row
// opens is always shown (the Menu's rows, the Book). The Settings switch Show every window (SHOW_EVERY_WINDOW) shows them all.
// Display only: a hidden window's icon and key are quiet, and the server still decides every press. Nothing here gates a capability.
// ════════════════════════════════════════════════════════════════════════
import { THE_PATH, levelsOf, SHOW_EVERY_WINDOW } from '../data/the-path.js';
import { HUNTS } from '../data/hunts.js';
import { levelOf } from './character-sections.js';
import { huntOf, huntBestsOf } from './hunt-sections.js';
import { partyMembershipOf, invitesOf } from './party-sections.js';
import { tradeJobsOf } from './trade-sections.js';
import { switchOn } from './player-switch.js';
import { benchLevelOf } from './tutorial-sections.js';
import { marketOpenFor, WEIGHHOUSE_LEVEL } from '../data/hunt-tutorial.js';
import { questWindowLevel } from '../data/quests.js';
import { questLed } from './quest-sections.js';

/* The data a level row may read here. A row whose file is not listed has no Level (levelsOf answers []), so it counts as reached. */
const MODS = Object.freeze({ 'src/data/hunts.js': Object.freeze({ HUNTS }) });

/* Windows no Path row opens that still wait for a moment (8b.4: the Clan arrives with the first party). FRIENDS FROM THE START (fast-forward
   round 3, pass I; Steam EA fit bar C7): a friend's request made at Level 2 had nowhere to be answered until Level 5, so Friends opens
   with the first row. */
const EXTRA = Object.freeze({ friends: 'start', clan: 'party_ready' });

/* A WINDOW THAT HOLDS AN ANSWER THE SERVER WAITS FOR is shown while it waits (fit bar C7: a party invite at Level 2 lived only in the
   hidden Party window's Invites tab): window id -> does this hero's projection hold one. */
const WAITING = Object.freeze({ 'hunt-party': (cs) => (invitesOf(cs) || []).length > 0 });

/* A WINDOW THE SERVER'S OWN GATE HAS OPENED is shown, whatever the Path's moment (EA fit pass, lane/market-reach): the Weighhouse trades for an
   account the server finds eligible (hr_market_eligible, 2027-03-03-market-bench-gate.sql: the Level OR a making trade at its bench level), and
   the coach's card says "The Weighhouse is open" on both routes (hunt-tutorial.js market_open). The Path read the Level route only, so a
   crafter the server let trade had no door, and the card about it was passed by. Read from the projection, failing safe to shut. */
const GATED = Object.freeze({ market: (cs, lv) => marketOpenFor(lv, benchLevelOf(cs)) });

/** window id -> the ids of the Path rows that open it (any one reached shows it). Pure, built once. */
export const OPENED_BY = (() => {
  const m = new Map();
  for (const r of THE_PATH) for (const w of r.opens) { if (!m.has(w)) m.set(w, []); m.get(w).push(r.id); }
  for (const [w, id] of Object.entries(EXTRA)) m.set(w, [id]);
  m.get('skills-trade').push('party_ready');   // the first meal is cooked before The Sewer (The First Adventure, chapter 2)
  return m;
})();

/**
 * The account's facts as the server projects them for the open heroes, or null when no hero's Level is known yet.
 * { level: the highest Level, events: Set of the Path events the server shows happened, waiting: Set of the window ids holding an answer the
 * server waits for (WAITING), gates: Set of the window ids whose server gate the projection shows met (GATED), quests: the account is led by
 * quests }. Pure.
 */
export function pathFactsOf(heroes) {
  let level = 0;
  const events = new Set(['start']), waiting = new Set(), gates = new Set();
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
    for (const [w, holds] of Object.entries(WAITING)) if (holds(cs)) waiting.add(w);
    for (const [w, open] of Object.entries(GATED)) if (open(cs, lv.level)) gates.add(w);
  }
  return level > 0 ? { level, events, waiting, gates, quests: questLed(heroes) } : null;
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
  if (facts.waiting && facts.waiting.has(id)) return true;
  if (facts.quests && questWindowLevel(id)) return facts.level >= questWindowLevel(id);
  if (facts.gates && facts.gates.has(id)) return true;
  const by = OPENED_BY.get(id);
  if (!by) return true;
  return by.some((rid) => rowReached(ROW_BY_ID.get(rid), facts));
}

/** The Level window `id` is shown at whatever else happens first, or 0 for one no Path row opens or whose rows name none. `quests`: for an account led by quests. Pure. */
export function opensAtLevel(id, quests = false) {
  if (quests && questWindowLevel(id)) return questWindowLevel(id);
  const at = (OPENED_BY.get(id) || []).map((rid) => { const r = ROW_BY_ID.get(rid); return r.opener.kind === 'level' ? Math.min(...levelsOf(r, MODS)) : r.opener.expectLevel; })
    .concat(id === 'market' ? WEIGHHOUSE_LEVEL : []).filter(Number.isFinite);   // the server's own gate (GATED above) opens the Market sooner than its row
  return at.length ? Math.min(...at) : 0;
}

/** The one reader the icon row, All characters and the keys use: (id) => shown, for the open heroes `heroes`. `account`:
 *  a clan it is in or is invited to opens the Clan window whatever the Path says (src/social/social-session.js clanDoor). */
export function pathShows(heroes, account) {
  if (switchOn(heroes || [], SHOW_EVERY_WINDOW)) return () => true;
  const facts = pathFactsOf(heroes);
  return (id) => (id === 'clan' && !!account?.social?.clanDoor) || windowShownFor(id, facts);
}
