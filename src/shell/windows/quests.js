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
import { statLines } from '../bag-model.js';

const sc = { pending: false, msg: '', id: null };
let picked = null;   // the hero whose piece is picked, where a reward is one of several
const topLevel = (ctx) => Math.max(0, ...ctx.peers().map((cs) => (levelOf(cs) || { level: 0 }).level));

function openRow(ctx, q) {
  const def = QUEST_BY_ID[q.id], pays = paysOf(q), ready = claimHere(q), waits = ready && inTownOnly(q, ctx.peers()), claim = ready && !waits, picks = claim ? choicesOf(q, ctx.peers()) : [], unpicked = picks.length > 0 && !picks.some((p) => p.slot === picked);
  return '<li class="hq-row' + (q.done ? ' is-done' : '') + '">' + (pays.length ? itemIconHtml(ctx.glyphs, (picks.find((p) => p.slot === picked) || picks[0] || pays[0]).item) : '<i class="hh-icon"></i>') + '<span class="hq-what"><b>' + esc(t('quests.one_' + q.id + '_t')) + '</b><span>' + esc(t('quests.one_' + q.id + '_g')) + '</span><small>'
    + esc((picks.length ? '' : givesWords(q)) + (waits ? '. ' + t('quests.in_town') : '')) + '</small></span>'
    + (claim || (def.leads && !waits) ? '<button type="button" class="hh-tool" data-hs-act="' + (claim ? 'claim' : 'view') + '" data-quest="' + q.id + '"' + (sc.pending || unpicked ? ' disabled' : '') + '>' + esc(t(unpicked ? 'quests.choose_one' : claim ? 'quests.claim' : 'tasks.view')) + '</button>' : '')
    + (picks.length ? '<span class="hq-picks">' + picks.map((p) => '<button type="button" class="hq-pick" data-hs-act="pick" data-slot="' + p.slot + '" aria-pressed="' + (p.slot === picked) + '" title="' + esc(statLines(p.item).map((l) => l.label + ' ' + l.text).join('\n')) + '">' + itemIconHtml(ctx.glyphs, p.item)
      + '<b>' + esc(itemNameFor(p.item, 1)) + '</b><small>' + esc(nameOf(p.cs) || '') + '</small></button>').join('') + '</span>' : '') + '</li>';
}
const nameRow = (q, end) => '<li class="hq-row is-name"><b>' + esc(t('quests.one_' + q.id + '_t')) + '</b><span>' + esc(end) + '</span></li>';
const part = (word, body, more = '') => (body ? '<section>' + (word || more ? '<h3>' + (word ? esc(word) : '<span></span>') + more + '</h3>' : '') + '<ul>' + body + '</ul></section>' : '');

function bodyHtml(ctx) {
  const quests = questsOf(ctx.character, ctx.peers());
  if (!quests) return '';
  const now = listedQuests(quests, followedQuest());   // the finished and the next three: a night away never leaves a wall of them (reviewed 2026-12-28)
  const all = quests.step ? FIRST_STEPS : quests.led ? QUESTS : QUESTS.filter((q) => !q.first), open = new Set(now.map((q) => q.id)), lv = topLevel(ctx);
  const later = all.filter((q) => !quests.claimed.has(q.id) && !open.has(q.id)).sort((a, b) => a.level - b.level);
  return part(quests.step ? t('quests.step_of', { n: quests.step, of: FIRST_STEPS.length }) : '', now.sort((a, b) => Number(claimHere(b)) - Number(claimHere(a))).map((q) => openRow(ctx, q)).join(''),
    quests.open.filter((q) => atOnce(q, ctx.peers())).length > 1 ? '<button type="button" class="hh-tool" data-hs-act="claim-all"' + (sc.pending ? ' disabled' : '') + '>' + esc(t('quests.claim_all')) + '</button>' : '')
    + part(t('quests.later'), later.map((q) => nameRow(q, quests.step || q.level <= lv ? '' : t('quests.level', { level: q.level }))).join(''))
    + part(t('quests.finished'), all.filter((q) => quests.claimed.has(q.id)).map((q) => nameRow(q, '✓')).join(''));
}

export const renderQuests = () => '<div class="hq-list"></div><p class="hh-intent-msg" role="status" aria-live="polite"></p>';
renderQuests.patch = function patchQuests(body, ctx) {
  const box = body.querySelector('.hq-list');
  if (!box) return;
  markup(box, bodyHtml(ctx));
  text(body.querySelector('.hh-intent-msg'), sc.msg);
};
renderQuests.act = function actQuests(ctx, body, action, ev) {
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
