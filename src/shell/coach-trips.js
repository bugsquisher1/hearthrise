// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-trips.js — ONE LESSON A TRIP TO TOWN (Tyler 2026-12-26: "Talents, food and tasks are taught later, one per trip to town").
//
// A tutorial row that teaches a subject names it (`lesson`, src/data/hunt-tutorial.js). The first one up after a party comes home is that trip's: it is
// noted on the hero on screen, with the visit it was up in (residue `coach.lesson` and `coach.lessonIn`), and every open hero of the account reads it, so
// switching heroes teaches nothing more. A card of another lesson waits for the next trip. Display state: it gates and spends nothing.
//
//   tripLesson(cs, open)   the lesson this visit to town has already had up, or null. `open`: the account's open heroes
//   noteLesson(cs, card, open)  `card` is up: true when it was written
// ════════════════════════════════════════════════════════════════════════
import { groundsSeenOf } from '../session/hunt-sections.js';
import { visitOf } from './coach-rest.js';

const coachRes = (cs) => (cs && cs.record && cs.record.residue && cs.record.residue.coach) || null;
const inTown = (cs) => visitOf(cs).endsWith(':town');

export function tripLesson(cs, open = []) {
  for (const c of [cs, ...open]) {
    const r = coachRes(c);
    if (r && typeof r.lesson === 'string' && r.lessonIn === visitOf(c) && inTown(c)) return r.lesson;
  }
  return null;
}

/* Points left later on are a reminder, not a lesson: past the first ground they never take the trip from the next subject. */
const reminds = (cs, card) => card.lesson === 'talents' && !!groundsSeenOf(cs) && groundsSeenOf(cs).has('millrace_sewer');

export function noteLesson(cs, card, open = []) {
  if (!card || !card.lesson || !cs || !cs.record || typeof cs.setResidue !== 'function' || !inTown(cs) || reminds(cs, card) || tripLesson(cs, open)) return false;
  return cs.setResidue('coach', Object.assign({}, coachRes(cs), { lesson: card.lesson, lessonIn: visitOf(cs) }));
}
