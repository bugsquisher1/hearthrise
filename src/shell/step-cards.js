// ════════════════════════════════════════════════════════════════════════
// src/shell/step-cards.js — THE TUTORIAL CARDS A COMPUTER AND A PHONE SHARE (./iron-steps.js, ./phone-steps.js, ./replay-cards.js).
//
// On the town's first load, so it reads no late words (tests/text-home.mjs TH-7).
//   topOf(wm) · inWin(id, selector) · talentsCard(card)
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';

export const inWin = (id, q) => '[data-hs-win="' + id + '"] ' + q;

/* The window on top, Chat and its like left out. */
export function topOf(wm) {
  const beside = new Set(wm.rows().filter((r) => r.besideCoach === true).map((r) => r.id));
  return wm.openIds().filter((id) => !beside.has(id)).pop() || null;
}
/* the panel of three Trees: the press that follows one once it is picked, before that the three themselves, none of them pointed at over another */
export const FOLLOW_TREE = Object.freeze(['[data-hs-act="tl-auto-on"]:not([disabled])', '.itl-three:not(:has([aria-pressed="true"]))', '.rw:not(:has([data-hs-act="tl-follow"][aria-pressed="true"])) [data-hs-act="tl-follow"]:not([disabled])'].map((q) => inWin('talents', q)));
/* The talents, on the choice itself: the Auto-Allocate panel says what each Road is for, so the card only says what the press does. */
export const talentsCard = (card) => ({ ...card, said: true, part: 'auto', win: 'talents', whole: true, near: true, title: t('coach.talents_title'), text: t('coach.talents_auto'),
  rings: [...FOLLOW_TREE, inWin('talents', '.itl-auto[data-on="false"]:not([disabled])')] });
/* An action's setup, by its window. */
export const CFG = 'configure-action';
