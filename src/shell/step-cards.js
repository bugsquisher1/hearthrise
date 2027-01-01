// ════════════════════════════════════════════════════════════════════════
// src/shell/step-cards.js — THE TUTORIAL CARDS A COMPUTER AND A PHONE SHARE (./iron-steps.js, ./phone-steps.js, ./coach-pages.js).
//
// On the town's first load, so it reads no late words (tests/text-home.mjs TH-7).
//   topOf(wm) · inWin(id, selector) · talentsCard(card) · otherSlot(ctx, card)
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { draftOf } from './bar-draft.js';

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

/* AN ABILITY'S STEP WITH ANOTHER SLOT OPEN (a phone, 2026-12-26): "pick Stand Fast, then press Save" over the food's slot took the food off the bar, and
   the ring stood on a slot the window covers. The window shuts first. */
export const CFG = 'configure-action';
const SLOT_STEPS = new Set(['crowd_ability', 'few_abilities', 'king_ahead', 'first_spell']);
export function otherSlot(ctx, card) {
  if (!SLOT_STEPS.has(card.id) || !Number.isInteger(card.barSlot) || !ctx.wm.isOpen(CFG)) return null;
  const open = draftOf(ctx.character).open;
  return open === null || open === card.barSlot ? null
    : { ...card, said: true, part: 'other_slot', win: CFG, whole: true, holdOpen: true, text: t('coach.other_slot'), textIn: null, rings: [inWin(CFG, '.ca-close'), inWin(CFG, '.hs-win-head [data-hs-close]')] };
}
