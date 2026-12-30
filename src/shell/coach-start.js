// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-start.js — THE TUTORIAL'S OWN BUTTON (Tyler 2026-12-25: the Mill Cellar "is designed to not be a chosen hunt, it's strictly for the
// tutorial"). TODAY'S PHONE SCREENS ONLY: its first screen (./windows/recruits-pane.js) recruits the party and starts it there, and the welcome card does so for
// a party already made. On a computer the player picks the Mill Cellar on the Hunts map (Tyler 2026-12-30: ./quest-card.js), and Start Hunt there is Hunts' own.
//
//   startTutorial(ctx, card, el)   the press: the same intents Hunts sends (a lone hero's enter, a party's start); a refusal is said on the card,
//                                  and one for a hero still at a job opens Hunts, where Stop Job is. While the first party is still to come it opens
//                                  that screen instead: the first hunt is fought by four (Tyler 2026-12-26)
//   firstPartyFirst(ctx, hunt)    that rule for Hunts' own Start too: true when the first screen opened in the Mill Cellar's place
//   startFirstHunt(ctx, el)        the first screen's own start, once its heroes are seated
// ════════════════════════════════════════════════════════════════════════
import { bagOf } from '../session/item-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { firstPartyOf } from '../session/recruit-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { settleTownActivity, startPartyHunt } from '../session/party-intents.js';
import { wearForStart } from '../session/carry-on-intents.js';
import { uiIron } from '../render/ui-skin.js';
import { packFor } from './hunt-list.js';
import { refusalText } from './intent-words.js';
import { jobHolders } from './job-words.js';

const GOING = new WeakSet();
export const FIRST_HUNT = 'mill_cellar';

export const startFirstHunt = (ctx, el) => startTutorial(ctx, { start: FIRST_HUNT }, el);

export function firstPartyFirst(ctx, hunt) {
  if (hunt !== FIRST_HUNT || ![ctx.character, ...ctx.peers()].some((c) => firstPartyOf(c))) return false;
  ctx.wm.open(uiIron(ctx.doc) ? 'recruit' : 'characters');
  return true;
}

export async function startTutorial(ctx, card, el) {
  const cs = ctx.character;
  if (!cs || !card || !card.start || GOING.has(cs)) return;
  if (firstPartyFirst(ctx, FIRST_HUNT)) return;
  GOING.add(cs);
  const b = el.querySelector('[data-hs-act="coach-start"]'), party = partyMembershipOf(cs), s = settingsOf(cs);
  if (b) b.disabled = true;
  let r, words = '';
  const says = (x) => (x && !x.ok ? refusalText(x, cs) : '');
  try {
    if (party && party.seats.length > 1) {
      /* the leader starts it, whichever of the player's heroes is on screen, and the party is dressed first, as Hunts does both */
      const own = ctx.peers().filter((o) => (partyMembershipOf(o) || {}).id === party.id), lead = own.find((o) => partyMembershipOf(o).isLeader) || cs;
      await wearForStart(ctx.account, lead, own);
      r = await startPartyHunt(ctx.account, lead, card.start, () => {});
    } else {
      await settleTownActivity(cs); await wearForStart(ctx.account, cs, [cs]);
      r = await cs.enterHunt(card.start, packFor(bagOf(cs)), s ? s.preset : 0);
    }
    words = says(r);
  } catch { r = { ok: false, error: 'network' }; words = says(r); }
  GOING.delete(cs);
  if (b) b.disabled = false;
  /* a hero still at a job (the meal the tutorial asked for): Hunts holds the press that ends it, so the player lands beside it */
  if (r && !r.ok && jobHolders(cs, ctx.peers(), !!party && party.seats.length > 1).length) { ctx.wm.open('hunts'); return; }
  const at = el.querySelector('.hs-coach-text');
  if (words && at) at.textContent = words;
}
