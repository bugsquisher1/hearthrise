// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-pages.js — THE TUTORIAL'S PAGES IN FRONT OF A CARD (src/data/tutorial-pages.js).
//
//   pagedCard(ctx, card)   the page to read before `card`'s own press, dressed as a card with a Next press (`next`), else `card`
//   turnPage(ctx, card)    Next: the page is read, for the account
//   stepFoot(card)         the foot of a page (Next) or of the card that starts the tutorial (its own button)
// The pages read are the account's (src/session/account-coach.js); with none to write to, the page's own memory keeps them. Display only.
// ════════════════════════════════════════════════════════════════════════
import { PAGES } from '../data/tutorial-pages.js';
import { ABILITIES } from '../data/abilities.js';
import { coachOf } from '../session/account-coach.js';
import { bossEnding } from '../session/boss-hold.js';
import { huntOf } from '../session/hunt-sections.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { topOf } from './step-cards.js';
import { t } from '../render/player-text.js';

const TURNED = new WeakMap();
const keyOf = (id) => 'pg_' + id;
const isRead = (cs, id) => { const c = coachOf(cs), mine = TURNED.get(cs); return (!!c && c.read.has(keyOf(id))) || (!!mine && mine.has(id)); };
const onScreen = (doc, q) => !q || (!!doc && [...doc.querySelectorAll(q)].some((e) => e.getClientRects().length > 0));

/* the tutorial's own button names nothing else on the screen */
/* (one that stays, the first real hunt, keeps its ring on Hunts: every hunt after it starts there) */
const begun = (card) => (card && card.start && !card.stays && !card.rings ? { ...card, said: true, whole: true, holdOpen: true, rings: [] } : card);

export function pagedCard(ctx, card) {
  if (card && ctx.character && bossEnding(ctx.character, Date.now())) return null;
  const rows = card && !card.plain && ctx.character && PAGES[card.id];   // (`plain`: a step of First Steps says its one thing and brings no pages)
  if (!rows) return begun(card);
  /* a page about a window waits while another stands over it */
  const top = topOf(ctx.wm);
  /* a page that points at nothing stands in the middle of the screen, on the heroes: in a hunt it waits for town, and the card itself stands beside its control
     (third party audit 70: "Talents" lay on a fight for 20 minutes) */
  const h = huntOf(ctx.character), out = !!h && !h.ended;
  const at = rows.find((p) => !(card.quest && !p.win) && !(out && !p.win && !p.hooks) && !isRead(ctx.character, p.id) && (!p.win || !top || p.win === top) && onScreen(ctx.doc, p.on === true ? p.hooks : p.on));
  /* (a quest's card says what its place is: only the pages inside the window are read, ./quest-card.js) */
  /* a page about the World waits for the window over it to close: the report's own card, or the last step's, sends the player there */
  const win = at && (at.win || (card.beside ? top : null));   // (a phone always has a sheet open: its page stands beside it, phone-steps.js)
  if (!at || (!win && top)) return begun(card);
  return { ...card, page: at.id, part: 'pg_' + at.id, said: true, whole: true, holdOpen: true, win, near: !!at.win && !!at.hooks, textIn: null, start: null, also: null,
    title: t('coach.pg_' + at.id + '_t'), text: t('coach.pg_' + at.id, { skill: (ABILITIES[card.spell] || {}).n || '' }), rings: at.hooks ? [at.hooks] : [], got: t('coach.next_page') };
}

const GO = Object.freeze({ go_below: 'coach.start_sewer_go' });
const btn = (act, words) => '<button type="button" class="hs-coach-got" data-hs-act="' + act + '">' + esc(words) + '</button>';
/* the way out of the cards: Hide Tips, or a new account's Skip Tutorial (`skips`, its words: ./quest-card.js) */
export const offBtn = (card) => '<button type="button" class="hs-coach-off" data-hs-act="' + (card.skips ? 'quest-skip' : 'coach-off') + '">' + esc(card.skips || t('coach.no_tips')) + '</button>';
export const stepFoot = (card) => '<span class="hs-coach-foot">' + (card.page ? (card.replay ? '<button type="button" class="hs-coach-off" data-hs-act="coach-close">' + esc(t('coach.replay_end')) + '</button>' : card.door ? '' : offBtn(card)) + btn('coach-got', card.got)
  : (card.skips ? offBtn(card) : '') + btn('coach-start', card.go || t(GO[card.id] || 'coach.start_sewer_go'))) + '</span>';
/** Does `card` stand in the middle of the screen: a page about nothing on it, or the tutorial's own button? */
export const inMiddle = (card, inWin) => !inWin && !card.aside && !!card.rings && !card.rings.length && (card.page || (!!card.start && !card.stays));

export function turnPage(ctx, card) {
  const cs = ctx.character, c = coachOf(cs);
  if (!TURNED.has(cs)) TURNED.set(cs, new Set());
  TURNED.get(cs).add(card.page);
  if (c) c.mark('read', [keyOf(card.page)]);
}
