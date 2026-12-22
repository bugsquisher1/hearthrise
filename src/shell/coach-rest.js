// src/shell/coach-rest.js — HOW LONG A COACH CARD STAYS OPEN (split out of launcher-coach.js by job: when a card folds, not what it says).
// launcher-coach.js re-exports both, so its readers and tests keep one door. Display scratch per character: gates, spends and stores nothing.
import { huntOf } from '../session/hunt-sections.js';
import { levelOf } from '../session/character-sections.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { bossFought } from './widgets/boss-bar.js';

/** How long a card stays up before a later one replaces it: about 4 words a second, 4 to 9 s. */
export function readMs(card) {
  const words = String(card.title + ' ' + card.text).split(/\s+/).filter(Boolean).length;
  return Math.max(4000, Math.min(9000, 1500 + words * 250));
}

/* THE COACH STANDS ASIDE IN A HUNT (the panel 2026-10-31: What next, Plant your land and the rest sat over the hero for a
   whole hunt): a card open under the hunt bar folds to its title once it has had its reading time, twice over and at least
   COACH_HUNT_OPEN_MS. The player's own press on the tab opens it for good (residue seen = this card, not min). Its ring stays. */
export const COACH_HUNT_OPEN_MS = 20000;
const OPEN_SINCE = new WeakMap();

/* THE FIRST HOUR TALKS (Tyler 2026-12-18, a fresh account played on live: "nothing is being explained to me yet and I've been in the Mill
   Cellar for like 5 minutes"): every card folded to a bare title after 20 s and a Got it kept the next one quiet to the next Level, so the
   whole Cellar read as empty. Under the Thicket's floor (the Cellar, Levels 1-4) a card stays open and a Got it quiets nothing. */
const FIRST_HOUR_BELOW = HUNT_INDEX.meadowbrook_thicket.band[0];
/** Is `cs` a hero in its first hour (under the Thicket's floor)? Display only. */
export function firstHourOf(cs) {
  const lv = cs ? levelOf(cs) : null;
  return !!lv && Number.isInteger(lv.level) && lv.level < FIRST_HOUR_BELOW;
}
export function restsNow(ctx, card) {
  const cs = ctx.character, r = cs.record && cs.record.residue ? cs.record.residue.coach : null, pressed = !!r && r.seen === card.id && r.min !== true;
  /* A BOSS FIGHT IS WATCHED (new-player test 2026-12-22, phone: a tip stood over the first boss's HP): any card is its title until he falls or
     walks off, in the first hour too, unless the player opened it */
  if (!pressed && bossFought(cs)) return true;
  /* A card whose title says nothing alone keeps its words (newcomer panel 2026-11-01: "Cash in", "Your first Level"). */
  if (card.holdOpen) return false;
  if (firstHourOf(cs)) return false;
  const now = typeof ctx.now === 'function' ? ctx.now() : null;
  if (now === null || pressed) return false;
  /* BACK FROM AN ABSENCE the away line speaks first (away-recap.js): no card opens over the hunt the player came back to */
  const h = huntOf(cs);
  if (r && r.back && h && h.sessionId === r.back) return true;
  const s = OPEN_SINCE.get(cs);
  if (!s || s.id !== card.id) { OPEN_SINCE.set(cs, { id: card.id, since: now }); return false; }
  return now - s.since >= Math.max(COACH_HUNT_OPEN_MS, 2 * readMs(card));
}

/* IN TOWN A WINDOW OPENED OR CLOSED IS A CHANGE (the designer 2026-12-10, CONFLICTS 12-10 b; 12-targets 24.7 rule 2): no Level moves in town,
   so one Got it kept the whole town walk quiet (Sell junk, Tamsin's wolves, Into the Thicket). The player's next window, opened or closed (Chat
   aside: it stands beside the card), lets the tip a Got it kept quiet show. A hunt keeps the Level rule (launcher-coach.js quietKey): a hunt's
   windows move all the time. The last window set seen, per window manager: display scratch. */
const WINDOWS_SEEN = new WeakMap();
/** The shell's window change (shell.js onWm). True when written. */
export function noteCoachWindows(ctx) {
  const wm = ctx && ctx.wm, cs = ctx && ctx.character;
  if (!wm || typeof wm.openIds !== 'function') return false;
  const beside = new Set((typeof wm.rows === 'function' ? wm.rows() : []).filter((r) => r.besideCoach === true).map((r) => r.id));
  const now = wm.openIds().filter((id) => !beside.has(id)).sort().join(','), was = WINDOWS_SEEN.get(wm);
  WINDOWS_SEEN.set(wm, now);
  const r = cs && cs.record && cs.record.residue ? cs.record.residue.coach : null, h = cs ? huntOf(cs) : null;
  if (was === undefined || was === now || !r || typeof r.quiet !== 'string' || typeof cs.setResidue !== 'function' || (h && h.huntId && !h.ended)) return false;
  const left = Object.assign({}, r);
  delete left.quiet; delete left.quietIn;
  return cs.setResidue('coach', left);
}
