// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-start.js — THE TUTORIAL'S OWN BUTTON (Tyler 2026-12-25: the Mill Cellar "is designed to not be a chosen hunt, it's strictly for the
// tutorial"). The welcome card starts the first hunt, and the recruits' card starts the Gnawler's fight; neither goes through the Hunts window.
//
//   startTutorial(ctx, card, el)   the press: the same intents Hunts sends (a lone hero's enter, a party's start); a refusal is said on the card
// ════════════════════════════════════════════════════════════════════════
import { bagOf } from '../session/item-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { settleTownActivity, startPartyHunt } from '../session/party-intents.js';
import { wearForStart } from '../session/carry-on-intents.js';
import { packFor } from './hunt-list.js';
import { refusalText } from './intent-words.js';

const GOING = new WeakSet();

export async function startTutorial(ctx, card, el) {
  const cs = ctx.character;
  if (!cs || !card || !card.start || GOING.has(cs)) return;
  GOING.add(cs);
  const b = el.querySelector('[data-hs-act="coach-start"]'), party = partyMembershipOf(cs), s = settingsOf(cs);
  if (b) b.disabled = true;
  let r;
  const says = (x) => (x && !x.ok ? refusalText(x, cs) : '');
  try {
    if (party && party.seats.length > 1) r = await startPartyHunt(ctx.account, cs, card.start, () => {});
    else {
      await settleTownActivity(cs);
      await wearForStart(ctx.account, cs, [cs]);
      r = await cs.enterHunt(card.start, packFor(bagOf(cs)), s ? s.preset : 0);
    }
  } catch { r = { ok: false, error: 'network' }; }
  GOING.delete(cs);
  if (b) b.disabled = false;
  const words = says(r), at = el.querySelector('.hs-coach-text');
  if (words && at) at.textContent = words;
}
