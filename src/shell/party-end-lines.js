/* PARTY END LINES: when a party's "came home" line is over and what it says, for the alert centre (src/shell/alerts.js, which re-exports
   these for its tests). Pure: reads the character's party section, writes nothing. Split from alerts.js (client-module-size). */
import { partyMembershipOf } from '../session/party-sections.js';
import { cameHomeWords } from '../data/party-words.js';

/** A "came home, the rest hunt on" line (`partyend:<party>:<seat>:<at>`) that is over: this hero's hunt is no longer open, or the server shows
    that seat hunting again (QA pass 5: the line outlived a rejoin and a death). Pure. */
export function seatBack(cs, id, open) {
  if (typeof id !== 'string' || !id.startsWith('partyend:')) return false;
  if (!open) return true;
  const p = partyMembershipOf(cs), seat = Number(id.split(':')[2]);
  return !p || p.seats.some((s) => s.seat === seat && s.hunting);
}

/** Does the server's party section still show a seat hunting? Then no "Party came home" line. Pure. */
export function partyStillHunts(cs) {
  const p = partyMembershipOf(cs);
  return !!p && p.anyHunting;
}

/** A ticked hero's way home (LEAVE TOGETHER): who ended first and why, by the server's `end_by` and `end_by_why` ("A party
    member" when it cannot say), and this hero's name. Pure; exported for tests/party-ui.mjs. */
export function cameHomeLine(h, hero) {
  return h ? cameHomeWords(h.endReason, h.endBy, h.endWhy, hero) : '';
}
