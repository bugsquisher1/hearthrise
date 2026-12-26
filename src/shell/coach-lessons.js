// src/shell/coach-lessons.js — A LESSON CARD'S FOOT AND ITS TWO PRESSES (split out of launcher-coach.js by job; Tyler 2026-12-19).
// A lesson (src/data/hunt-tutorial.js `lesson`, the Mill Cellar's run) is never a forced press: it gives way by itself on the hunt's clock.
// Its foot says where it stands in its run ("2 of 7"); Back steps to the lesson before and Next moves on now (card.place, lessonPlace).
// Display scratch per character: gates, spends and stores no game state (CLAUDE.md §6).
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';

/* THE LESSON THE PLAYER STEPPED BACK TO (hunt-tutorial.js currentCard `pin`): gone on a reload, cleared by its Next. */
const PIN = new WeakMap();
/** The lesson `cs` is stepped back to (a card id), or null. */
export const lessonPinOf = (cs) => PIN.get(cs) || null;

/* HOW LONG A LESSON STANDS BEFORE THE NEXT ONE (Tyler: a steady run, time to read each, nothing to press). On screen this long, open or
   folded, the shell reads it for the player; a lesson drawn inside the window it points into is not on the clock (the player is at work). */
export const LESSON_SHOW_MS = 22000;
const SIGHT = new WeakMap();
/** The display tick's clock for a lesson card (launcher-coach.js noteCoachSight): true when it wrote the read. */
export function noteLessonSight(cs, card, onScreen, now, markRead) {
  if (!onScreen) { SIGHT.delete(cs); return false; }
  const s = SIGHT.get(cs);
  if (!s || s.id !== card.id) { SIGHT.set(cs, { id: card.id, since: now }); return false; }
  if (now - s.since < LESSON_SHOW_MS) return false;
  SIGHT.delete(cs);
  /* a lesson stepped back to lets go of its pin and the run goes on from where it stood */
  const pinned = PIN.get(cs) === card.id;
  if (pinned) PIN.delete(cs);
  const wrote = markRead(cs, card);
  if (pinned && !wrote) repaint(cs, card);
  return wrote;
}
/* no record changes on a pin alone: the residue write asks the box to draw again */
function repaint(cs, card) {
  if (typeof cs.setResidue === 'function' && cs.record) cs.setResidue('coach', Object.assign({}, (cs.record.residue && cs.record.residue.coach) || {}, { seen: card.id }));
}

/** The foot of a lesson card: Don't show tips, its place, Back (not on the first) and Next. */
export function lessonFootHtml(card) {
  const place = card.place;
  return '<span class="hs-coach-foot"><button type="button" class="hs-coach-off" data-hs-act="coach-off">' + esc(t('coach.no_tips')) + '</button>'
    + '<span class="hs-coach-place">' + esc(t('coach.lesson_place', { n: place.n, of: place.of })) + '</span>'
    + (place.prev ? '<button type="button" class="hs-coach-off" data-hs-act="coach-back">' + esc(t('coach.lesson_back')) + '</button>' : '')
    + '<button type="button" class="hs-coach-got" data-hs-act="coach-next">' + esc(t('coach.lesson_next')) + '</button></span>';
}

/** A lesson's Back or Next press on the card it was drawn on. `markRead(cs, card)`: the coach's read (launcher-coach.js). Always handled. */
export function actLesson(cs, card, action, ev, markRead) {
  const on = ev.target && ev.target.closest ? ev.target.closest('.hs-pointer') : null;
  if (!card.place || (on && on.getAttribute('data-tutorial') !== card.id)) return true;
  /* Back pins the lesson before; Next lets go of a pin and reads this lesson, so the next one's moment is now (lesson_open `after`) */
  if (action === 'coach-back') { if (card.place.prev) PIN.set(cs, card.place.prev); } else { PIN.delete(cs); markRead(cs, card); }
  repaint(cs, card);
  return true;
}
