// ════════════════════════════════════════════════════════════════════════
// src/shell/quest-door.js — THE QUESTS' DOOR ON THE COACH (./launcher-coach.js): their card (./quest-card.js) and its words come only to an account that has
// quests, so no other player carries a byte of them.
//
//   questCoach(ctx, o)     the card on screen now. `o`: { tips, stand(ctx, card), usual(ctx) } the coach's own switch, placing and card. An account with no
//                          quests, a hunt, and the first hunt itself keep the coach's card
//   questFootHtml(card)    a quest card's reward and its press
//   actQuest(ctx, action, ev)  its Claim; true when handled
// ════════════════════════════════════════════════════════════════════════
import { questsOf } from '../session/quest-sections.js';
import { lateImport } from '../utils/late-import.js';

const BODY_URL = new URL('./quest-card.js', import.meta.url).href + new URL(import.meta.url).search;
/** @type {typeof import('./quest-card.js') | null} */
let body = null;
let asked = false;

function ask() {
  if (asked) return;
  asked = true;
  lateImport(BODY_URL).then((m) => { body = m; }).catch(() => {}).then(() => { asked = false; });
}

export function questCoach(ctx, o) {
  const usual = () => o.stand(ctx, o.usual(ctx)), quests = questsOf(ctx.character);
  if (!quests) return usual();
  if (!body) { ask(); return quests.claimed.size ? null : usual(); }   // the first hunt's cards are the coach's own
  return body.questCard(ctx, quests, o, usual);
}

export const questFootHtml = (card) => (body ? body.questFootHtml(card) : '');
export const actQuest = (ctx, action, ev) => !!body && body.actQuest(ctx, action, ev);
