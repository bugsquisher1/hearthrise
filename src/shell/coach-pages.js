// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-pages.js — THE TUTORIAL'S PAGES IN FRONT OF A CARD (src/data/tutorial-pages.js).
//
//   pagedCard(ctx, card)   the page to read before `card`'s own press, dressed as a card with a Next press (`next`), else `card`
//   turnPage(ctx, card)    Next: the page is read, for the account
//   backToFight(ctx, card) in the Mill Cellar, a window left open over the fight says to close it, else `card`
//   stepFoot(card)         the foot of a page (Next) or of the card that starts the tutorial (its own button)
// The pages read are the account's (src/session/account-coach.js); with none to write to, the page's own memory keeps them. Display only.
// ════════════════════════════════════════════════════════════════════════
import { PAGES } from '../data/tutorial-pages.js';
import { ABILITIES } from '../data/abilities.js';
import { coachOf } from '../session/account-coach.js';
import { bossEnding } from '../session/boss-hold.js';
import { inCellar } from '../session/hunt-sections.js';
import { coachWindow } from '../data/hunt-tutorial.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { topOf } from './step-cards.js';
import { t } from '../render/player-text.js';

const TURNED = new WeakMap();
const keyOf = (id) => 'pg_' + id;
const isRead = (cs, id) => { const c = coachOf(cs), mine = TURNED.get(cs); return (!!c && c.read.has(keyOf(id))) || (!!mine && mine.has(id)); };
/* a lesson's own window, left open once it is done: these two only; any other the player opened by hand to look */
const LEFT = new Set(['talents', 'character']);
const onScreen = (doc, q) => !q || (!!doc && [...doc.querySelectorAll(q)].some((e) => e.getClientRects().length > 0));

/* the tutorial's own button names nothing else on the screen */
/* (one that stays, the first real hunt, keeps its ring on Hunts: every hunt after it starts there) */
const begun = (card) => (card && card.start && !card.stays && !card.rings ? { ...card, said: true, whole: true, holdOpen: true, rings: [] } : card);

export function pagedCard(ctx, card) {
  if (card && ctx.character && bossEnding(ctx.character, Date.now())) return null;
  const rows = card && ctx.character && PAGES[card.id];
  if (!rows) return begun(card);
  /* a page about a window waits while another stands over it */
  const top = topOf(ctx.wm);
  const at = rows.find((p) => !isRead(ctx.character, p.id) && (!p.win || !top || p.win === top) && onScreen(ctx.doc, p.on === true ? p.hooks : p.on));
  /* a page about the World waits for the window over it to close: the report's own card, or the last step's, sends the player there */
  const win = at && (at.win || (card.beside ? top : null));   // (a phone always has a sheet open: its page stands beside it, phone-steps.js)
  if (!at || (!win && top)) return begun(card);
  return { ...card, page: at.id, part: 'pg_' + at.id, said: true, whole: true, holdOpen: true, win, near: !!at.win && !!at.hooks, textIn: null, start: null, also: null,
    title: t('coach.pg_' + at.id + '_t'), text: t('coach.pg_' + at.id, { skill: (ABILITIES[card.spell] || {}).n || '' }), rings: at.hooks ? [at.hooks] : [], got: t('coach.next_page') };
}

/* (Configure Action is where every bar lesson is done; a phone's food too: it has no Supplies) */
export function backToFight(ctx, card) {
  if (!ctx.wm || !ctx.character || !inCellar(ctx.character)) return card;
  const top = topOf(ctx.wm);
  if (!top || (card ? !card.door || coachWindow(card) === top || (card.anchor === 'talents' && top === 'character') || top === 'configure-action' : !LEFT.has(top))) return card;
  return { id: 'cellar_close', anchor: 'world', done: { kind: 'none' }, door: true, said: true, whole: true, holdOpen: true, near: true, win: top, title: t('coach.back_to_fight_t'), text: t('coach.back_to_fight'),
    rings: ['[data-hs-win="' + top + '"] .hs-win-head [data-hs-close]'] };
}

const GO = Object.freeze({ last_room: 'coach.start_gnawler_go', go_below: 'coach.start_sewer_go' });
const btn = (act, words) => '<button type="button" class="hs-coach-got" data-hs-act="' + act + '">' + esc(words) + '</button>';
export const stepFoot = (card) => '<span class="hs-coach-foot">' + (card.page ? (card.replay ? '<button type="button" class="hs-coach-off" data-hs-act="coach-close">' + esc(t('coach.replay_end')) + '</button>' : card.door ? '' : '<button type="button" class="hs-coach-off" data-hs-act="coach-off">' + esc(t('coach.no_tips')) + '</button>') + btn('coach-got', card.got)
  : btn('coach-start', t(GO[card.id] || 'coach.start_cellar_go'))) + '</span>';
/** Does `card` stand in the middle of the screen: a page about nothing on it, or the tutorial's own button? */
export const inMiddle = (card, inWin) => !inWin && !!card.rings && !card.rings.length && (card.page || (!!card.start && !card.stays));

export function turnPage(ctx, card) {
  const cs = ctx.character, c = coachOf(cs);
  if (!TURNED.has(cs)) TURNED.set(cs, new Set());
  TURNED.get(cs).add(card.page);
  if (c) c.mark('read', [keyOf(card.page)]);
}
