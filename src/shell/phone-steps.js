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
import { otherSlot, talentsCard } from './step-cards.js';

/* ON A PHONE A SHEET HIDES THE TIP FOR THE NEXT STEP (played on one, 2026-12-25): after the recruits joined the Heroes sheet said nothing, and the Gnawler's
   report offered The Sewer past the meal, the Talents and the task. A new party's next step stands beside the sheet the last one left open, its ring on the
   next icon (a phone's sheets take each other's place), and Talents open rings Follow Road. */
const FIRST_STEPS = new Set(['last_room', 'talent_point', 'cook_first', 'sewer_task', 'roast_wait', 'first_roast', 'go_below']), LEFT_OPEN = ['hunt-summary', 'characters', 'talents', 'skills-trade', 'tally'];
const FOLLOW = ['[data-hs-act="tl-auto-on"]', '[data-pop="auto"][aria-expanded="false"]'].map((q) => '[data-hs-win="talents"] ' + q);
export function phoneCard(ctx, c) {
  if (c && ctx.wm && c.id === 'cellar_talents' && ctx.wm.isOpen('talents')) return { ...talentsCard(c), rings: FOLLOW, textIn: null };
  /* a phone's bar has no Supplies: food is picked in Configure Action, which covers the World and any card on it */
  if (c && ctx.wm && c.id === 'cellar_food' && ctx.wm.isOpen('configure-action')) return { ...c, win: 'configure-action', textIn: t('coach.cellar_food_in') };
  /* ...and so are the abilities, on the tab the last pick was on: after the food lesson that is Food & Drink, and the step has to lead back to Spells */
  if (c && ctx.wm && otherSlot(ctx, c)) return otherSlot(ctx, c);
  if (c && ctx.wm && (c.id === 'cellar_crowd' || c.id === 'cellar_interrupt' || c.id === 'first_roast') && ctx.wm.isOpen('configure-action')) return { ...c, win: 'configure-action', door: true };   // no Got It there: its row cut the words in half
  if (c && ctx.wm && c.id === 'recruit_town' && ctx.wm.isOpen('hunt-summary')) return { ...c, win: 'hunt-summary', door: true, said: true, text: t('coach.recruit_summary'), textIn: null, rings: ['[data-hs-win="hunt-summary"] [data-hs-act="next-ground"][data-hs-goto="' + gotoKey(targetOf({ kind: 'recruits' })) + '"]'] };
  if (c && ctx.wm && c.id === 'recruit_town' && ctx.wm.isOpen('characters')) return { ...c, door: true };   // ...and none beside Recruit 3 Heroes: pressed there, it left the hero to hunt alone
  if (!c || !ctx.wm || !FIRST_STEPS.has(c.id) || !sewerAhead(ctx.character)) return c;
  if (c.id === 'cook_first' && ctx.wm.isOpen('skills-trade')) return { ...c, textIn: t('coach.cook_first_phone') };   // its press reads Start
  if (c.id === 'roast_wait') c = { ...c, text: t('coach.roast_wait_phone') };   // no Work Time bar here
  if (c.id === 'talent_point' && ctx.wm.isOpen('talents')) return { ...c, rings: FOLLOW };
  const over = LEFT_OPEN.find((id) => ctx.wm.isOpen(id));
  /* the Gnawler's own button comes along: his fight is started from the tip, never from Hunts */
  if (over && c.id === 'last_room') return { ...c, win: over, startIn: true, said: true, whole: true, holdOpen: true, textIn: null, rings: [] };
  return over && coachWindow(c) !== over && !ctx.wm.isOpen(coachWindow(c)) ? { ...c, win: over, beside: true, textIn: c.text, startIn: !!c.stays } : c;
}
/* a new party, its first ground for four still ahead */
const sewerAhead = (cs) => { const seen = groundsSeenOf(cs), p = partyMembershipOf(cs); return seen instanceof Set && !seen.has('millrace_sewer') && !!p && p.seats.length > 1; };
