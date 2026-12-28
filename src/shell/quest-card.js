// ════════════════════════════════════════════════════════════════════════
// src/shell/quest-card.js — THE QUEST ON SCREEN (src/data/quests.js; fetched by ./quest-door.js).
//
// In town a new account's card is its quest: what to do, the reward, and a ring on the press that comes next, all the way into the window it is about. It has no
// Got It: it stands until it is done, folds with its dash, and Hide Tips puts it away (the Tasks list keeps every quest and its Claim). Finished, it is a Claim.
// In a hunt, and until the first hunt is over, the coach's own cards stand (./launcher-coach.js).
//
//   questCard(ctx, quests, o, usual)   the card, or null
//   questFootHtml(card)                its reward and its press
//   actQuest(ctx, action, ev)          Claim
//   sendClaim(ctx, sc, repaint, id)    the claim itself, for the card and the Tasks list (./widgets/iron-tasks.js)
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/quests.js';
import { QUEST_BY_ID } from '../data/quests.js';
import { HUNT_TUTORIAL, coachWindow } from '../data/hunt-tutorial.js';
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { currentQuest, paysOf } from '../session/quest-sections.js';
import { claimQuest } from '../session/quest-intents.js';
import { bossEnding } from '../session/boss-hold.js';
import { huntOf } from '../session/hunt-sections.js';
import { uiIron } from '../render/ui-skin.js';
import { phoneLook } from '../render/phone-look.js';
import { t } from '../render/player-text.js';
import { whole } from '../render/format.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { runIntent } from './intent-words.js';
import { inWin, topOf } from './step-cards.js';
import { isFirst } from './iron-steps.js';
import { itemIconHtml, itemName } from './widgets/bits.js';

const REPORT = 'hunt-summary', CLAIM = '.hs-coach-claim';
const ROWS = Object.freeze(Object.fromEntries(HUNT_TUTORIAL.map((r) => [r.id, r])));
const work = (trade) => [inWin('skills-trade', ':is(.wk, div):has(.wk-tool[data-trade="' + trade + '"][aria-selected="true"]) .wk-start:not([disabled])'),
  inWin('skills-trade', '.wk-tool[data-trade="' + trade + '"][aria-selected="false"]')];
const TREES = [inWin('talents', '[data-hs-act="tl-auto-on"]'), inWin('talents', '.itl-auto[data-on="false"]:not([disabled])'), inWin('talents', '[data-pop="auto"][aria-expanded="false"]')];
/* the presses inside the quest's own window, deepest first; one not here goes its tutorial row's own way (./launcher-coach.js ringPlan) */
const INSIDE = Object.freeze({ meal: work('cooking'), fish: work('fishing'), farm: [inWin('farm', '[data-hs-act="tend"]:not([disabled])')], talents: TREES, house: [inWin('house', '.hw-primary:not([disabled])')], tower: [inWin('tower', '.hw-primary:not([disabled])'), inWin('tower', '.tt-go:not([disabled])')], hearth: [], havora: [], training: [] });

/* the card's claim, for this page: { pending, msg, id, at: the window it was pressed in } */
const SC = { pending: false, msg: '', id: null, at: null };
const say = (q, part) => t('quests.one_' + q.id + part);

/* the way to a closed window: its icon, or the group or the phone page that holds it */
function wayTo(ctx, win) {
  if (phoneLook(ctx.doc)) return ['.ph-menu [data-hs-open="' + win + '"]', '.ph-base [data-win="' + win + '"]', '.ph-base [data-win="menu"]'];
  const row = SHELL_WINDOWS.find((w) => w.id === win), group = row && 'group' in row ? row.group : null;
  return ['.hs-launchers [data-hs-open="' + win + '"]', '.hi-dock [data-hs-open="' + win + '"]'].concat(group ? ['.hs-launchers [data-hs-group="' + group + '"]'] : []);
}

const base = (q, here = false) => ({ id: 'quest_' + q.id, quest: q, title: say(q, '_t'), text: say(q, here ? '_in' : ''), textIn: null, said: true, whole: true, holdOpen: true, done: null, also: null });

function claimCard(q, top) {
  /* a place to see says what it is where it stands; any other quest says which one was finished */
  const seen = QUEST_BY_ID[q.id].visit;
  return { ...base(q), id: 'quest_claim_' + q.id, claim: true, title: seen ? say(q, '_t') : t('quests.complete'), text: SC.id === q.id && SC.msg ? SC.msg : say(q, seen ? '_in' : '_t'), win: top, near: false, rings: [CLAIM] };
}

function openCard(ctx, q, top, stand) {
  const def = QUEST_BY_ID[q.id], row = def.card && ROWS[def.card], here = top === def.win;
  /* the window the last reward was claimed in is still up: it shuts first */
  if (top && !here && top === SC.at) return { ...base(q), id: 'quest_' + q.id, part: 'close', win: top, near: false, text: t('quests.close', { window: (SHELL_WINDOWS.find((w) => w.id === top) || {}).label }), shuts: top,
    rings: phoneLook(ctx.doc) ? ['.ph-hearth'] : [inWin(top, '.hs-win-head [data-hs-close]')] };
  /* the row brings its pages; its words, its Got It and its one-press start stay behind */
  const led = row ? stand(ctx, { ...row, ...base(q, here), id: row.id, start: undefined, stays: undefined, gotIt: undefined, hooks: row.hooks, ...(q.id === 'sewer' ? { ring: { hunt: def.done.arg } } : {}) }) : null;
  if (led && led.page) return led;
  /* on today's phone sheets a row's own way was made for them (Character's Talents tab, the Jobs list) */
  if (row && led && !uiIron(ctx.doc) && !(here && (q.id === 'talents' || q.id === 'tower'))) return { ...led, ...base(q, here), id: row.id, part: here ? 'in' : top === coachWindow(led) ? 'way' : undefined };
  const way = here ? INSIDE[q.id] || (led && led.rings) || undefined : (led && led.rings && q.id === 'task' && led.rings) || wayTo(ctx, def.win);
  return { ...(led || {}), ...base(q, here), id: row ? row.id : 'quest_' + q.id, part: here ? 'in' : undefined, win: def.win, near: here && !!row, rings: way };
}

export function questCard(ctx, quests, o, usual) {
  const cs = ctx.character, h = huntOf(cs), q = currentQuest(quests);
  if (bossEnding(cs, Date.now())) return null;   // a boss just beaten holds the screen, then its report
  if ((h && !h.ended) || !quests.claimed.size && !(q && q.done)) return usual();
  const top = topOf(ctx.wm);
  if (SC.at !== top && !SC.pending) SC.at = null;
  /* the first report: put the helmets on, then home; the quests start there */
  if (top === REPORT) return isFirst(cs) && o.tips && uiIron(ctx.doc) ? o.stand(ctx, { id: 'talent_point', title: '', text: '', anchor: 'talents', done: null, quest: { id: 'home' } }) : null;
  /* tips put away: the Tasks list holds the Claim, and a screen without that list keeps the finished quest's card */
  if (!q || (!o.tips && !(q.done && !uiIron(ctx.doc)))) return null;
  const def = QUEST_BY_ID[q.id];
  if (q.done && !(def.visit && top !== def.win)) return { ...claimCard(q, top), tips: o.tips };
  return openCard(ctx, q, top, o.stand);
}

/* past two items the pictures say it, each with its name on the pointer */
const payHtml = (p, named) => '<span class="hs-quest-pay" title="' + esc(itemName(p.item)) + '">' + itemIconHtml(null, p.item) + '<b>' + esc(whole(p.qty)) + '</b>' + (named ? '<span>' + esc(itemName(p.item)) + '</span>' : '') + '</span>';

export function questFootHtml(card) {
  const q = card.quest;
  if (!q || !q.gives) return '';
  /* inside its window the quest is the next press, not its reward again */
  return (card.part === 'in' ? '' : '<span class="hs-quest-pays"><i>' + esc(t('quests.reward')) + '</i>' + paysOf(q).map((p, _, all) => payHtml(p, all.length < 3)).join('') + '</span>')
    + '<span class="hs-coach-foot">' + (card.tips === false ? '' : '<button type="button" class="hs-coach-off" data-hs-act="coach-off">' + esc(t('coach.no_tips')) + '</button>')
    + (card.claim ? '<button type="button" class="hs-coach-got hs-coach-claim" data-hs-act="quest-claim" data-quest="' + esc(q.id) + '">' + esc(t('quests.claim')) + '</button>' : '') + '</span>';
}

export function sendClaim(ctx, sc, repaint, id) {
  sc.id = id;
  return runIntent(sc, repaint, () => claimQuest(ctx.account, ctx.character, id), t('quests.claiming'), () => '', ctx.character);
}

export function actQuest(ctx, action, ev) {
  if (action !== 'quest-claim') return false;
  if (ev.type !== 'click') return true;
  const b = ev.target && ev.target.closest ? ev.target.closest('[data-quest]') : null;
  if (b && !SC.pending) { SC.at = topOf(ctx.wm); sendClaim(ctx, SC, () => {}, b.getAttribute('data-quest')); }
  return true;
}
