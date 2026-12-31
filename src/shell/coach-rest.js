// src/shell/coach-rest.js — HOW LONG A COACH CARD STAYS OPEN (split out of launcher-coach.js by job: when a card folds, not what it says).
// launcher-coach.js re-exports both, so its readers and tests keep one door. Display scratch per character: gates, spends and stores nothing.
import { huntOf } from '../session/hunt-sections.js';
import { gmOf, levelOf } from '../session/character-sections.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { bossFought } from './widgets/boss-bar.js';
import { uiIron } from '../render/ui-skin.js';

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
   whole Cellar read as empty. Under the Sewer's floor (the Cellar, Levels 1-4) a card stays open and a Got it quiets nothing. */
const FIRST_HOUR_BELOW = HUNT_INDEX.millrace_sewer.band[0];
/** Is `cs` a hero in its first hour (under the Sewer's floor)? Display only. */
export function firstHourOf(cs) {
  const lv = cs ? levelOf(cs) : null;
  return !!lv && !gmOf(cs) && Number.isInteger(lv.level) && lv.level < FIRST_HOUR_BELOW;
}
/* THE FIRST THREE DAYS' TOWN ALWAYS SAYS WHAT IS NEXT (round 0, 2026-12-25: back in town at Level 7, one Got it left the screen with nothing to do until the
   next Level): under this Level a Got it in town quiets nothing. A goal's own Got it still ends that goal for good (hunt-tutorial.js nextGoal `read`). */
const FIRST_DAY_BELOW = 25;
/** Is `cs` a hero of the first three days, standing in town? Display only. */
export function firstTownOf(cs) {
  const lv = cs ? levelOf(cs) : null, h = cs ? huntOf(cs) : null;
  return !!lv && !gmOf(cs) && Number.isInteger(lv.level) && lv.level < FIRST_DAY_BELOW && !(h && !h.ended);
}
/* A TIP LEFT ALONE GIVES WAY TO THE NEXT LESSON (played 2026-12-23: "Party Roles" folded unread, and Challenge, Distance and Equipment waited behind it for
   the whole first Sewer hunt). A card a read finishes that has had its open time under the hunt bar is passed by for the next PACED card, at that card's own
   moment; with none due it stays as its tab. The player's press on the tab still opens it. Per character, display scratch. */
const RESTED = new WeakMap(), HALF_S = 500;
const openedBy = (cs, card) => { const r = cs.record && cs.record.residue ? cs.record.residue.coach : null; return !!r && r.seen === card.id && r.min !== true; };
const isRead = (d) => !!d && (d.kind === 'read' || (d.kind === 'any' && d.of.some(isRead)));
const hadTime = (s, card, now) => now - s.since >= Math.max(COACH_HUNT_OPEN_MS, 2 * readMs(card));
/** The card to show for the chain's `card`: `after(ids)` answers the chain's card with those passed by. Asked twice a second at most. */
export function pastRested(ctx, card, after) {
  const cs = ctx.character, now = typeof ctx.now === 'function' ? ctx.now() : null, s = cs && OPEN_SINCE.get(cs);
  if (!cs || !card || now === null || openedBy(cs, card)) return card;
  let mine = RESTED.get(cs);
  if (!mine) RESTED.set(cs, mine = { ids: new Set(), at: -HALF_S, of: '', out: null });
  if (mine.of === card.id && now - mine.at < HALF_S && now >= mine.at) return mine.out || card;
  const up = mine.of === card.id && mine.out ? mine.out : card;   // the card that is up: the chain's, or the lesson that took its place
  if (s && s.id === up.id && isRead(up.done) && hadTime(s, up, now)) mine.ids.add(up.id);
  let next = null;
  if (mine.ids.has(card.id)) {
    const by = new Set(mine.ids);
    for (next = after(by); next && !next.paced; next = by.has(next.id) ? null : after(by.add(next.id)));
  }
  Object.assign(mine, { at: now, of: card.id, out: next });
  return next || card;
}
export function restsNow(ctx, card) {
  const cs = ctx.character, r = cs.record && cs.record.residue ? cs.record.residue.coach : null, pressed = openedBy(cs, card);
  /* A BOSS FIGHT IS WATCHED (new-player test 2026-12-22, phone: a tip stood over the first boss's HP): any card is its title until he falls or
     walks off, in the first hour too, unless the player opened it */
  const at = typeof ctx.now === 'function' ? ctx.now() : null, up = OPEN_SINCE.get(cs);
  if ((card.claim || card.ofBoss) && uiIron(ctx.doc)) return false;   // what the boss himself teaches (quest-card.js quest_watch_boss), and a reward to claim stands in the Party's column, off the fight (reviewed 2026-12-28: it shrank as the boss came)
  if (!pressed && bossFought(cs)) {
    if (up && up.id === card.id && at !== null && !hadTime(up, card, at)) OPEN_SINCE.delete(cs);   // cut short: its open time starts over once he is down
    return true;
  }
  /* A card whose title says nothing alone keeps its words (newcomer panel 2026-11-01: "Cash in", "Your first Level"). */
  if (card.holdOpen) return false;
  if (firstHourOf(cs)) return false;
  if (at === null || pressed) return false;
  /* BACK FROM AN ABSENCE the away line speaks first (away-recap.js): no card opens over the hunt the player came back to */
  const h = huntOf(cs);
  if (r && r.back && h && h.sessionId === r.back) return true;
  const s = OPEN_SINCE.get(cs);
  if (!s || s.id !== card.id) { OPEN_SINCE.set(cs, { id: card.id, since: at }); return false; }
  return hadTime(s, card, at);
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

export const visitOf = (cs) => { const h = huntOf(cs); return (h && h.sessionId ? String(h.sessionId).slice(0, 56) : 'none') + (h && h.huntId && !h.ended ? ':in' : ':town'); };
/* A NEW LEVEL IS A CHANGE (the designer's 2026-12-10 re-read: a Got it on Depth kept "Your recruits are ready" quiet for a whole Thicket hunt, Level 5 to
   10 in 2 h 45 min, one visit): the quiet is this visit's at the server's Level, so a hunting day that climbs shows the card at the next Level */
export const quietKey = (cs) => { const lv = levelOf(cs); return (visitOf(cs) + '.' + (lv ? lv.level : 0)).slice(-64); };
/* a PACED card (the first Sewer hunt's lessons) already waits for its own moment on the hunt's clock: a Got it never quiets it for the visit */
export const quietOn = (cs, card) => { if (card && card.paced) return false; const r = cs && cs.record && cs.record.residue && cs.record.residue.coach; return !!r && !!card && r.quiet === card.id && r.quietIn === quietKey(cs); };
/* the card a Got it raised waits for its own moment, and never holds back a PACED one behind it whose moment is now (round 0: food ran low and the Rat King
   fell with nothing said, a quiet card standing in front) */
export function pacedBehind(cs, card, without) {
  const past = [];
  for (let c = card; c && past.length < 12; c = without(past)) { if (c.paced && !quietOn(cs, c)) return c; if (past.includes(c.id)) return null; past.push(c.id); }
  return null;
}
