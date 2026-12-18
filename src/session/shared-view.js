// ════════════════════════════════════════════════════════════════════════
// src/session/shared-view.js — A WINDOW'S REMEMBERED VIEW IS THE PLAYER'S, NOT ONE HERO'S (audit 2026-12-18: six heroes, the same sort set six times).
//
// The bag's, Storage's and the Market's category, sort and picks (residue `bagView`, `storeView`, `marketView`). The residue is per
// character, so a pick goes to EVERY open hero of the account stamped `at`, and what shows is the newest any open hero holds (the town
// zoom's rule, src/world/town-zoom.js): a hero that was closed for a pick can't put its older one back. Views from before the stamp
// stay each hero's own until the next pick. ONE field is written and nothing else of a hero's residue moves. Display only: nothing
// here gates or spends.
// ════════════════════════════════════════════════════════════════════════
import { serverNowOf } from './hunt-sections.js';
import { writersHeroes } from './residue-put.js';

const viewIn = (cs, field) => { const r = cs && cs.record && cs.record.residue; return (r && r[field]) || null; };
const atOf = (v) => (v && Number.isSafeInteger(v.at) ? v.at : -1);
/* this hero first: it wins a tie, so an unstamped view is its own */
const heroesOf = (cs) => [cs, ...writersHeroes(cs).filter((h) => h !== cs)];

/** The view this hero's window shows: the newest pick any open hero holds, or null. */
export function sharedView(cs, field) {
  return heroesOf(cs).map((h) => viewIn(h, field)).reduce((best, v) => (atOf(v) > atOf(best) ? v : best), viewIn(cs, field));
}

/** A pick: the whole view, newer than any held, into every open hero's `field`. */
export function setSharedView(cs, field, view) {
  const now = serverNowOf(cs), was = atOf(sharedView(cs, field));
  const pick = Object.assign({}, view, { at: Math.max(Math.floor(Number.isFinite(now) ? now : Date.now()), was + 1) });
  for (const h of heroesOf(cs)) h.setResidue(field, pick);
}
