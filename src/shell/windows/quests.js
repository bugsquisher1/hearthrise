// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/quests.js — THE QUESTS WINDOW (Menu > Quests, and the Tasks list's All Quests): every quest an account has (src/data/quests.js), on a
// phone too, where no Tasks list stands.
//
//   To claim and to do   the server's, each with its goal, its reward and its press: Claim, or View, which leads to its window (../quest-door.js followQuest)
//                        A reward that is one of several lists them by hero, and Claim waits for the pick
//   Later                the next Levels', by name
//   Claim All            over two or more that need no choice
//   Completed            the ones paid
// While First Steps lasts only its eight steps are listed, and an account older than the quests never sees them. Nothing here gates or pays: hr_quest_claim judges the press.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/quests.js';
import '../../data/text/late/tasks.js';
import { FIRST_STEPS, QUESTS, QUEST_BY_ID } from '../../data/quests.js';
import { choicesOf, listedQuests, questsOf, paysOf } from '../../session/quest-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { markup, text } from '../../render/paint.js';
import { atOnce, claimHere, followedQuest, inTownOnly, showQuest } from '../quest-door.js';
import { givesWords } from '../quest-words.js';
import { sendClaim } from '../quest-card.js';
import { claimQuests } from '../../session/quest-intents.js';
import { runIntent } from '../intent-words.js';
import { nameOf } from '../../session/item-sections.js';
import { itemIconHtml, itemNameFor } from '../widgets/bits.js';
import { asks, COMPUTER_QUERY, uiIron } from '../../render/ui-skin.js';
import { phoneLook } from '../../render/phone-look.js';
import { actQuestLog, patchQuestLog, questLogHtml } from './quests-iron.js';
import { statLines } from '../bag-model.js';

const sc = { pending: false, msg: '', id: null };
let picked = null;   // the hero whose piece is picked, where a reward is one of several
const topLevel = (ctx) => Math.max(0, ...ctx.peers().map((cs) => (levelOf(cs) || { level: 0 }).level));

function openRow(ctx, q) {
  const def = QUEST_BY_ID[q.id], pays = paysOf(q), ready = claimHere(q), waits = ready && inTownOnly(q, ctx.peers()), claim = ready && !waits, picks = claim ? choicesOf(q, ctx.peers()) : [];
  return '<li class="hq-row' + (q.done ? ' is-done' : '') + '">' + (pays.length && !picks.length ? itemIconHtml(ctx.glyphs, pays[0].item) : '') + '<span class="hq-what"><b>' + esc(t('quests.one_' + q.id + '_t')) + '</b><span>' + esc(t('quests.one_' + q.id + '_g')) + '</span><small>'
    + esc((picks.length ? t('quests.choose_one') : givesWords(q)) + (waits ? '. ' + t('quests.in_town') : '')) + '</small></span>'
    + (claim || (def.leads && !waits) ? '<button type="button" class="hh-tool" data-hs-act="' + (claim ? 'claim' : 'view') + '" data-quest="' + q.id + '"' + (sc.pending || (picks.length && !picks.some((p) => p.slot === picked)) ? ' disabled' : '') + '>' + esc(t(claim ? 'quests.claim' : 'tasks.view')) + '</button>' : '')
    + (picks.length ? '<span class="hq-picks">' + picks.map((p) => '<button type="button" class="hq-pick" data-hs-act="pick" data-slot="' + p.slot + '" aria-pressed="' + (p.slot === picked) + '" title="' + esc(statLines(p.item).map((l) => l.label + ' ' + l.text).join('\n')) + '">' + itemIconHtml(ctx.glyphs, p.item)
      + '<b>' + esc(itemNameFor(p.item, 1)) + '</b><small>' + esc(nameOf(p.cs) || '') + '</small></button>').join('') + '</span>' : '') + '</li>';
}
const nameRow = (q, end) => '<li class="hq-row is-name"><b>' + esc(t('quests.one_' + q.id + '_t')) + '</b><span>' + esc(end) + '</span></li>';
/* no word: the window's own title already says it, and the heading stays only to hold a button */
const part = (word, body, more = '') => (body ? '<section>' + (word || more ? '<h3>' + (word ? esc(word) : '<span></span>') + more + '</h3>' : '') + '<ul>' + body + '</ul></section>' : '');

/** What stands in each group: { now, later, past, step, all (how many Claim All takes), waits(q) }, or null. */
function groupsOf(ctx) {
  const quests = questsOf(ctx.character, ctx.peers());
  if (!quests) return null;
  const now = listedQuests(quests, followedQuest());   // the finished and the next three: a night away never leaves a wall of them (reviewed 2026-12-28)
  const all = quests.step ? FIRST_STEPS : quests.led ? QUESTS : QUESTS.filter((q) => !q.first), open = new Set(now.map((q) => q.id)), lv = topLevel(ctx);
  const later = all.filter((q) => !quests.claimed.has(q.id) && !open.has(q.id)).sort((a, b) => a.level - b.level);
  return { now: now.sort((a, b) => Number(claimHere(b)) - Number(claimHere(a))), later, past: all.filter((q) => quests.claimed.has(q.id)), step: quests.step,
    all: quests.open.filter((q) => atOnce(q, ctx.peers())).length, waits: (q) => (quests.step || q.level <= lv ? '' : t('quests.level', { level: q.level })) };
}

function bodyHtml(ctx) {
  const o = groupsOf(ctx);
  if (!o) return '';
  return part(o.step ? t('quests.step_of', { n: o.step, of: FIRST_STEPS.length }) : '', o.now.map((q) => openRow(ctx, q)).join(''),
    o.all > 1 ? '<button type="button" class="hh-tool" data-hs-act="claim-all"' + (sc.pending ? ' disabled' : '') + '>' + esc(t('quests.claim_all')) + '</button>' : '')
    + part(t('quests.later'), o.later.map((q) => nameRow(q, o.waits(q))).join(''))
    + part(t('quests.finished'), o.past.map((q) => nameRow(q, '✓')).join(''));
}

/* the new interface on a computer has the log (./quests-iron.js); a phone and the older look keep the list */
const logged = (ctx) => !!ctx && !!ctx.doc && !!ctx.doc.defaultView && uiIron(ctx.doc) && !phoneLook(ctx.doc) && asks(ctx.doc.defaultView, COMPUTER_QUERY);

export const renderQuests = (ctx) => logged(ctx) ? questLogHtml() : '<div class="hq-list"></div><p class="hh-intent-msg" role="status" aria-live="polite"></p>';
renderQuests.patch = function patchQuests(body, ctx) {
  if (body.querySelector('.ql')) { const o = groupsOf(ctx); if (o) patchQuestLog(body, ctx, { ...o, sc, picked }); return; }
  const box = body.querySelector('.hq-list');
  if (!box) return;
  markup(box, bodyHtml(ctx));
  text(body.querySelector('.hh-intent-msg'), sc.msg);
};
renderQuests.act = function actQuests(ctx, body, action, ev, el) {
  if (el && body.querySelector('.ql') && actQuestLog(ctx, action, ev, el, () => renderQuests.patch(body, ctx))) return true;
  if (ev.type !== 'click' || !['claim', 'claim-all', 'view', 'pick'].includes(action)) return false;
  if (action === 'pick') { picked = Number(ev.target.closest('[data-slot]').getAttribute('data-slot')); renderQuests.patch(body, ctx); return true; }
  if (action === 'claim-all') {
    const cs = ctx.character, ids = questsOf(cs, ctx.peers()).open.filter((q) => atOnce(q, ctx.peers())).map((q) => q.id);
    runIntent(sc, () => renderQuests.patch(body, ctx), () => claimQuests(ctx.account, cs, ids), t('quests.claiming'), () => '', cs);
    return true;
  }
  const b = ev.target.closest('[data-quest]'), id = b && b.getAttribute('data-quest');
  if (!id || sc.pending) return true;
  if (action === 'claim') {
    const q = questsOf(ctx.character, ctx.peers()).open.find((x) => x.id === id);
    sendClaim(ctx, sc, () => renderQuests.patch(body, ctx), id, b, q && choicesOf(q, ctx.peers()).length ? picked : undefined);
  }
  else { ctx.wm.close('quests'); showQuest(ctx, id); }
  return true;
};
renderQuests.events = Object.freeze(['mouseover', 'mouseout']);
