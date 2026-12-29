// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/quests.js — THE QUESTS WINDOW (Menu > Quests, and the Tasks list's All Quests): every quest of a new account (src/data/quests.js), on a
// phone too, where no Tasks list stands.
//
//   To claim and to do   the server's, each with its goal, its reward and its press: Claim, or View, which leads to its window (../quest-door.js followQuest)
//   Later                the next Levels', by name
//   Completed            the ones paid
// While First Steps lasts only its eight steps are listed. Nothing here gates or pays: hr_quest_claim judges the press.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/quests.js';
import '../../data/text/late/tasks.js';
import { FIRST_STEPS, QUESTS, QUEST_BY_ID } from '../../data/quests.js';
import { listedQuests, questsOf, paysOf } from '../../session/quest-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { markup, text } from '../../render/paint.js';
import { claimHere, followedQuest, showQuest } from '../quest-door.js';
import { sendClaim } from '../quest-card.js';
import { itemIconHtml, itemNameFor } from '../widgets/bits.js';
import { huntOf } from '../../session/hunt-sections.js';

const NBSP = '\u00a0';
const SC = { pending: false, msg: '', id: null };
const topLevel = (ctx) => Math.max(0, ...ctx.peers().map((cs) => (levelOf(cs) || { level: 0 }).level));

function openRow(ctx, q) {
  const def = QUEST_BY_ID[q.id], pays = paysOf(q), claim = claimHere(q), h = huntOf(ctx.character), stores = claim && !!h && !h.ended && def.pays.some(([who]) => who === 'each');
  return '<li class="hq-row' + (q.done ? ' is-done' : '') + '">' + (pays.length ? itemIconHtml(ctx.glyphs, pays[0].item) : '') + '<span class="hq-what"><b>' + esc(t('quests.one_' + q.id + '_t')) + '</b><span>' + esc(t('quests.one_' + q.id + '_g')) + '</span><small>'
    + esc(pays.map((p) => (p.qty > 1 ? p.qty + NBSP : '') + itemNameFor(p.item, p.qty)).join(', ') + (stores ? '. ' + t('quests.to_storage') : '')) + '</small></span>'
    + (claim || def.leads ? '<button type="button" class="hh-tool" data-hs-act="' + (claim ? 'claim' : 'view') + '" data-quest="' + q.id + '"' + (SC.pending ? ' disabled' : '') + '>' + esc(t(claim ? 'quests.claim' : 'tasks.view')) + '</button>' : '') + '</li>';
}
const nameRow = (q, end) => '<li class="hq-row is-name"><b>' + esc(t('quests.one_' + q.id + '_t')) + '</b><span>' + esc(end) + '</span></li>';
const part = (word, body) => (body ? '<section><h3>' + esc(word) + '</h3><ul>' + body + '</ul></section>' : '');

function bodyHtml(ctx) {
  const quests = questsOf(ctx.character);
  if (!quests) return '';
  const now = listedQuests(quests, followedQuest());   // the finished and the next three: a night away never leaves a wall of them (reviewed 2026-12-28)
  const all = quests.step ? FIRST_STEPS : QUESTS, open = new Set(now.map((q) => q.id)), lv = topLevel(ctx);
  const later = all.filter((q) => !quests.claimed.has(q.id) && !open.has(q.id)).sort((a, b) => a.level - b.level);
  return part(quests.step ? t('quests.step_of', { n: quests.step, of: FIRST_STEPS.length }) : t('quests.quests'), now.sort((a, b) => Number(claimHere(b)) - Number(claimHere(a))).map((q) => openRow(ctx, q)).join(''))
    + part(t('quests.later'), later.map((q) => nameRow(q, quests.step || q.level <= lv ? '' : t('quests.level', { level: q.level }))).join(''))
    + part(t('quests.finished'), all.filter((q) => quests.claimed.has(q.id)).map((q) => nameRow(q, '✓')).join(''));
}

export const renderQuests = () => '<div class="hq-list"></div><p class="hh-intent-msg" role="status" aria-live="polite"></p>';
renderQuests.patch = function patchQuests(body, ctx) {
  const box = body.querySelector('.hq-list');
  if (!box) return;
  markup(box, bodyHtml(ctx));
  text(body.querySelector('.hh-intent-msg'), SC.msg);
};
renderQuests.act = function actQuests(ctx, body, action, ev) {
  if (ev.type !== 'click' || (action !== 'claim' && action !== 'view')) return false;
  const b = ev.target.closest('[data-quest]'), id = b && b.getAttribute('data-quest');
  if (!id || SC.pending) return true;
  if (action === 'claim') sendClaim(ctx, SC, () => renderQuests.patch(body, ctx), id);
  else { ctx.wm.close('quests'); showQuest(ctx, id); }
  return true;
};
