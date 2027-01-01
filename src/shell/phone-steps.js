// ════════════════════════════════════════════════════════════════════════
// src/shell/phone-steps.js — WHERE A TUTORIAL CARD STANDS ON A PHONE (the new interface's twin is ./iron-steps.js).
//
//   phoneCard(ctx, card)   `card` as it stands over the sheet that is open, with the ring on that sheet's own press
// Display only: reads what is open and the server's state, stores nothing.
// ════════════════════════════════════════════════════════════════════════
import { coachWindow } from '../data/hunt-tutorial.js';
import { groundsSeenOf } from '../session/hunt-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { t } from '../render/player-text.js';
import { gotoKey, targetOf } from './goto.js';
import { FOLLOW_TREE, otherSlot, talentsCard } from './step-cards.js';

/* ON A PHONE A SHEET HIDES THE TIP FOR THE NEXT STEP (played on one, 2026-12-25): after the recruits joined the Heroes sheet said nothing, and the Gnawler's
   report offered The Sewer past the Talents. A new party's next step stands beside the sheet the last one left open, its ring on the
   next icon (a phone's sheets take each other's place), and Talents open rings Follow Road. */
const FIRST_STEPS = new Set(['talent_point', 'cook_first', 'sewer_task', 'roast_wait', 'first_roast', 'go_below']), LEFT_OPEN = ['hunt-summary', 'characters', 'talents', 'skills-trade', 'tally'];
/* the later trips' lessons (./coach-trips.js): beside whatever sheet is open too, the first ground behind the party */
const TRIPS = new Set(['cook_first', 'sewer_task', 'roast_wait', 'first_roast']);
const FOLLOW = [...FOLLOW_TREE, '[data-hs-win="talents"] [data-pop="auto"][aria-expanded="false"]'];
export function phoneCard(ctx, c) {
  /* a phone's bar is set in Configure Action, which covers the World and any card on it; it opens on the tab the last pick was on */
  if (c && ctx.wm && otherSlot(ctx, c)) return otherSlot(ctx, c);
  if (c && ctx.wm && (c.id === 'few_abilities' || c.id === 'crowd_ability' || c.id === 'king_ahead' || c.id === 'first_spell' || c.id === 'first_roast') && ctx.wm.isOpen('configure-action')) return { ...c, win: 'configure-action', door: true };   // no Got It there: its row cut the words in half
  if (c && ctx.wm && c.id === 'recruit_town' && ctx.wm.isOpen('hunt-summary')) return { ...c, win: 'hunt-summary', door: true, said: true, text: t('coach.recruit_summary'), textIn: null, rings: ['[data-hs-win="hunt-summary"] [data-hs-act="next-ground"][data-hs-goto="' + gotoKey(targetOf({ kind: 'recruits' })) + '"]'] };
  if (c && ctx.wm && c.id === 'recruit_town' && ctx.wm.isOpen('characters')) return { ...c, door: true };   // ...and none beside Recruit 3 Heroes: pressed there, it left the hero to hunt alone
  if (!c || !ctx.wm || !FIRST_STEPS.has(c.id) || !inParty(ctx.character) || (!TRIPS.has(c.id) && !sewerAhead(ctx.character))) return c;
  if (c.id === 'cook_first' && ctx.wm.isOpen('skills-trade')) return { ...c, textIn: t('coach.cook_first_phone') };   // its press reads Start
  if (c.id === 'roast_wait') c = { ...c, text: t('coach.roast_wait_phone') };   // no Work Time bar here
  if (c.id === 'talent_point' && ctx.wm.isOpen('talents')) return { ...c, rings: FOLLOW };
  const over = LEFT_OPEN.find((id) => ctx.wm.isOpen(id));
  return over && coachWindow(c) !== over && !ctx.wm.isOpen(coachWindow(c)) ? { ...c, win: over, beside: true, textIn: c.text, startIn: !!c.stays } : c;
}
/* a new party, its first ground for four still ahead */
const sewerAhead = (cs) => { const seen = groundsSeenOf(cs); return seen instanceof Set && !seen.has('millrace_sewer'); };
const inParty = (cs) => { const p = partyMembershipOf(cs); return !!p && p.seats.length > 1; };
