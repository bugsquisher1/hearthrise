// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/quests-iron.js — THE QUEST LOG (?ui=iron on a computer; a phone keeps the list of ./quests.js, whose rules and claim these are).
//
//   Left    every quest in four groups: Ready to Claim, In Progress, Later (with its Level), Completed. The one picked is open on the right
//   Right   its page: the title, what it is about, the Objective, the Reward in squares (hover: the item's own card), or the pieces to choose from
//   Foot    Claim or View for the page, Claim All beside it, and what holds a Claim off
// It opens on the first quest a press can finish. Nothing here gates or pays.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/quests.js';
import '../../data/text/late/tasks.js';
import { FIRST_STEPS, QUEST_BY_ID } from '../../data/quests.js';
import { choicesOf, paysOf } from '../../session/quest-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { t } from '../../render/player-text.js';
import { attr, cls, markup, prop, text } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { IK } from '../../render/iron-kit.js';
import { marked } from '../../render/coach-marks.js';
import { claimHere, inTownOnly } from '../quest-door.js';
import { statLines } from '../bag-model.js';
import { itemIconHtml, itemNameFor } from '../widgets/bits.js';
import { hideTip, showTip } from './item-tip.js';

let shown = null;   // the quest whose page is open, this page's only
const say = (id, part) => t('quests.one_' + id + part);

export const questLogHtml = () => '<div class="ql"><nav class="ql-list" tabindex="-1"></nav>'
  + '<article class="ql-page"><div class="ql-sheet"></div></article>'
  + '<footer class="ql-foot"><p class="hh-intent-msg" role="status" aria-live="polite"></p><span class="ql-why"></span>'
  + '<button type="button" class="hh-tool ql-all" data-hs-act="claim-all"></button><button type="button" class="hw-primary is-on ql-go"></button></footer></div>';

const rowHtml = (q, o) => '<button type="button" class="ql-row' + (o.kind ? ' is-' + o.kind : '') + '" data-hs-act="read" data-quest="' + q.id + '" aria-pressed="' + (shown === q.id) + '">'
  + '<b>' + esc(say(q.id, '_t')) + '</b>' + (o.end ? '<span>' + esc(o.end) + '</span>' : '') + '</button>';
const group = (word, n, rows) => (rows ? IK.sec(word + (n ? ' ' + n : '')) + rows : '');

/** The four groups, as ./quests.js reads them: { now, later, past, step }. */
function listHtml(o) {
  const ready = o.now.filter((q) => claimHere(q)), going = o.now.filter((q) => !claimHere(q));
  return (o.step ? '<p class="ql-steps"><b>' + esc(t('quests.step_of', { n: o.step, of: FIRST_STEPS.length })) + '</b>' + '<i></i>'.repeat(FIRST_STEPS.length) + '</p>' : '')
    + group(t('quests.ready_head'), ready.length, ready.map((q) => rowHtml(q, { kind: 'ready' })).join(''))
    + group(t('quests.now_head'), 0, going.map((q) => rowHtml(q, {})).join(''))
    + group(t('quests.later'), 0, o.later.map((q) => rowHtml(q, { kind: 'later', end: o.waits(q) })).join(''))
    + group(t('quests.finished'), 0, o.past.map((q) => rowHtml(q, { kind: 'past' })).join(''));
}

const rewardHtml = (ctx, p) => '<li><span class="ik-sock v' + (p.item.length % 3) + '" data-hs-act="ql-item" data-item="' + esc(p.item) + '">' + itemIconHtml(ctx.glyphs, p.item) + (p.qty > 1 ? '<span class="ik-q">' + whole(p.qty) + '</span>' : '') + '</span><b>'
  + esc(itemNameFor(p.item, p.qty)) + '</b></li>';
const pickHtml = (ctx, p, picked) => '<li><button type="button" class="ql-pick" data-hs-act="pick" data-item="' + esc(p.item) + '" data-slot="' + p.slot + '" aria-pressed="' + (p.slot === picked) + '"><span class="ik-sock">'
  + itemIconHtml(ctx.glyphs, p.item) + '</span><b>' + esc(itemNameFor(p.item, 1)) + '</b><small>' + esc(nameOf(p.cs) || '') + '</small>' + statLines(p.item).slice(0, 4).map((l) => '<small class="ql-stat">' + esc(l.label) + ' <i>' + esc(l.text) + '</i></small>').join('') + '</button></li>';

function pageHtml(ctx, o, q, picks, picked) {
  const past = o.past.includes(q), later = o.later.includes(q), pays = past || later ? [] : paysOf(q), done = past || q.done, wait = later ? o.waits(q) : '';
  return '<h2>' + esc(say(q.id, '_t')) + '</h2><p class="ql-tale">' + marked(say(q.id, '')) + '</p>'
    + '<h3>' + esc(t('quests.goal_head')) + '</h3><p class="ql-goal' + (done ? ' is-done' : '') + '"><i></i>' + esc(say(q.id, '_g')) + (wait ? '<span>' + esc(wait) + '</span>' : '') + '</p>'
    + (pays.length ? '<h3>' + esc(picks.length ? t('quests.choose_one') : t('quests.reward')) + '</h3><ul class="' + (picks.length ? 'ql-picks' : 'ql-gives') + '">'
      + (picks.length ? picks.map((p) => pickHtml(ctx, p, picked)) : pays.map((p) => rewardHtml(ctx, p))).join('') + '</ul>' : '');
}

/**
 * The log as it stands. `o`: { now, later, past, step, waits(q): the Level it waits for in words, all: how many Claim All takes, sc: the claim under way, picked }.
 */
export function patchQuestLog(body, ctx, o) {
  const every = [...o.now, ...o.later, ...o.past];
  if (!every.some((q) => q.id === shown)) {
    const first = o.now.find((q) => claimHere(q) && !inTownOnly(q, ctx.peers())) || o.now.find((q) => claimHere(q)) || o.now[0] || every[0];
    shown = first ? first.id : null;
  }
  const q = every.find((x) => x.id === shown), root = body.querySelector('.ql'), list = root.querySelector('.ql-list');
  markup(list, listHtml(o));
  attr(root, 'data-step', o.step ? String(o.step) : null);
  list.querySelectorAll('.ql-steps > i').forEach((el, i) => cls(el, 'is-on', i < o.step));
  if (!q) return;
  const open = o.now.includes(q), ready = open && claimHere(q), waits = ready && inTownOnly(q, ctx.peers()), picks = ready && !waits ? choicesOf(q, ctx.peers()) : [];
  markup(root.querySelector('.ql-sheet'), pageHtml(ctx, o, q, picks, o.picked));
  const go = root.querySelector('.ql-go'), all = root.querySelector('.ql-all'), leads = open && QUEST_BY_ID[q.id].leads;
  prop(go, 'hidden', !(ready || leads));
  text(go, t(ready ? 'quests.claim' : 'tasks.view'));
  attr(go, 'data-hs-act', ready ? 'claim' : 'view'); attr(go, 'data-quest', q.id);
  prop(go, 'disabled', o.sc.pending || waits || (picks.length > 0 && !picks.some((p) => p.slot === o.picked)));
  text(root.querySelector('.ql-why'), waits && !o.sc.msg ? t('quests.in_town') : '');
  prop(all, 'hidden', o.all < 2); prop(all, 'disabled', o.sc.pending); text(all, t('quests.claim_all'));
  text(root.querySelector('.hh-intent-msg'), o.sc.msg);
}

/** A row pressed: its page. An item under the pointer: its card. True when handled. */
export function actQuestLog(ctx, action, ev, el, repaint) {
  if (action === 'read' && ev.type === 'click') { shown = el.getAttribute('data-quest'); repaint(); return true; }
  if (ev.type === 'click' || !el.hasAttribute('data-item')) return action === 'ql-item';
  if (ev.type === 'mouseover') showTip(ctx.doc, el.querySelector('.ik-sock') || el, el.getAttribute('data-item'), {});
  else if (ev.type === 'mouseout' && !el.contains(ev.relatedTarget)) hideTip(ctx.doc);
  return true;
}
