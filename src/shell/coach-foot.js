// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-foot.js — A TIP CARD'S OWN BUTTONS: the first hunt's start, Skip Tutorial or Hide Tips, and Replay Tutorial's Next.
//
//   startCard(ctx, card)   `card` as it stands on the screen: the one that starts the first hunt names nothing else, and none stands over a boss's last moment
//   offBtn(card)           the way out of the cards
//   stepFoot(card)         the foot of a page of Replay Tutorial (Next), or of the card that starts the tutorial (its own button)
//   AGAIN, againCard(ctx) Replay Tutorial while it runs: hero -> its card now (replay-cards.js)
//   inMiddle(card, inWin)  does it stand in the middle of the screen
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { bossEnding } from '../session/boss-hold.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';

/* the tutorial's own button names nothing else on the screen */
/* (one that stays, the first real hunt, keeps its ring on Hunts: every hunt after it starts there) */
const begun = (card) => (card && card.start && !card.stays && !card.rings ? { ...card, said: true, whole: true, holdOpen: true, rings: [] } : card);
export const startCard = (ctx, card) => (card && ctx.character && bossEnding(ctx.character, Date.now()) ? null : begun(card));

export const AGAIN = new WeakMap();
export const againCard = (ctx) => { const now = ctx.character ? AGAIN.get(ctx.character) : null; return now ? now(ctx) : null; };

const btn = (act, words) => '<button type="button" class="hs-coach-got" data-hs-act="' + act + '">' + esc(words) + '</button>';
/* the way out of the cards: Hide Tips, or a new account's Skip Tutorial (`skips`, its words: ./quest-card.js) */
export const offBtn = (card) => '<button type="button" class="hs-coach-off" data-hs-act="' + (card.skips ? 'quest-skip' : 'coach-off') + '">' + esc(card.skips || t('coach.no_tips')) + '</button>';
export const stepFoot = (card) => '<span class="hs-coach-foot">' + (card.replay ? '<button type="button" class="hs-coach-off" data-hs-act="coach-close">' + esc(t('coach.replay_end')) + '</button>' + btn('coach-got', card.got)
  : (card.skips ? offBtn(card) : '') + btn('coach-start', card.go || t('coach.start_sewer_go'))) + '</span>';
/** Does `card` stand in the middle of the screen: a page of the tutorial played again, or the tutorial's own button? */
export const inMiddle = (card, inWin) => !inWin && !card.aside && !!card.rings && !card.rings.length && (card.replay || (!!card.start && !card.stays));
