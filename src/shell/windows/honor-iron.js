// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/honor-iron.js — THE LEADERBOARDS ON THE WINNERS' STEPS (?ui=iron; the owner's approved Leaderboards, 2026-12-22): the first three
// heroes of a board stand on their steps in what they wear, the rest of the board runs under them, and your own best place closes the window.
//
// ./honor.js fetches this body the first time the window is drawn under the new interface; the board picked, the read and its clock are its own.
// Every number is the server's (src/session/honor-roll.js): places, Levels, scores, the count, the stamp. A hero whose look the server does not send
// stands as a shape in the dark; an empty step stands empty.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/crew.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls } from '../../render/paint.js';
import { gold, shortTime, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { honorGroups } from '../../data/honor-roll.js';
import { markPlayer, playerTargetOf } from '../context-menu.js';
import { freshWords, ordinal } from './honor.js';
import { figureHtml, lookOf } from './social-iron/figures.js';
import { attrsHtml, cardsOf, draw, hoverAct, settle } from './social-iron/parts.js';

const SKELETON = '<div class="is-iron so so-honor"><div class="so-lb"><nav class="so-lb-list"></nav><div class="so-lb-main"><div class="so-lb-scroll"><div class="so-steps"></div><div class="so-top3"></div><div class="so-roll"></div></div><div class="so-mine"></div></div></div>'
  + '<div class="so-foot is-quiet"></div></div>';
const LABELS = Object.freeze({ total_level: 'crew.lb_total', trade_total: 'crew.lb_trades' });
const BY = Object.freeze({ level: 'hud.an_level_xp', total_level: 'crew.lb_by_total', trade_total: 'crew.lb_by_trades', gold_given: 'crew.lb_by_gold' });
const NUMERALS = Object.freeze(['I', 'II', 'III']);
const DAY = 86400000;

const labelOf = (b) => (LABELS[b.id] ? t(LABELS[b.id]) : b.label);
const valueOf = (b, r) => (b.reads === 'gold' ? gold(r.score) : b.reads === 'total' ? whole(r.level) : t('crew.level_n', { n: whole(r.level) }));
const xpOf = (b, r) => (b.reads === 'level' ? t('shell.n_xp', { n: whole(r.score) }) : '');
const gapOf = (b, gap) => (b.reads === 'gold' ? gold(gap) : b.reads === 'total' ? t('crew.lb_levels', { count: gap }) : t('shell.n_xp', { n: whole(gap) }));

/** The row a hero of this account stands highest on (a board of accounts has one), or null. Pure. */
export const bestOf = (roll) => roll.mine.reduce((a, m) => (!a || m.rank < a.rank ? m : a), null);
/** Until a monthly board starts over (the 1st, UTC): "9d", under a day "4h 12m". Pure. */
export function resetWords(now) {
  const d = new Date(now), ms = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - now;
  return ms >= DAY ? t('crew.days_n', { n: Math.floor(ms / DAY) }) : shortTime(ms);
}

const rowHtml = (b, r, you) => '<div class="so-rk' + (r.mine ? ' is-mine' : '') + (xpOf(b, r) ? '' : ' is-one') + '" data-hs-act="who" data-rank="' + r.rank + '" tabindex="0"><span>' + esc(ordinal(r.place)) + '</span><b>' + esc(r.name) + (r.mine ? '<small>' + esc(you) + '</small>' : '') + '</b><span class="so-rk-v">' + esc(valueOf(b, r)) + '</span><span class="so-rk-x">' + esc(xpOf(b, r)) + '</span></div>';

/* three steps: the first in the middle; `top` in the server's order (a tie keeps it) */
const stepsHtml = (top) => [0, 1, 2].map((i) => {
  const r = top[i];
  return '<span class="so-step" data-i="' + i + '"><b>' + NUMERALS[i] + '</b>' + (r ? '<span class="so-step-f' + (r.look ? '' : ' is-ghost') + '">' + figureHtml(r.look || lookOf(null), { still: !r.look }) + '</span>' : '') + '</span>';
}).join('') + '<i class="so-torch" aria-hidden="true"></i><i class="so-torch is-far" aria-hidden="true"></i>';
const top3Html = (b, top) => [1, 0, 2].map((i) => {
  const r = top[i];
  return r ? '<div data-hs-act="who" data-rank="' + r.rank + '" tabindex="0"><b>' + esc(r.name) + '</b><span><strong>' + esc(valueOf(b, r)) + '</strong> ' + esc(xpOf(b, r)) + '</span></div>' : '<div></div>';
}).join('');

/* your best place, what the next one takes, what the board ranks by; its card names your other heroes, the row's its neighbors */
function mineHtml(b, roll, card) {
  const me = roll ? bestOf(roll) : null, head = t(b.accounts ? 'crew.lb_account' : 'crew.your_heroes');
  if (!roll) return '';
  const others = !b.accounts && roll.mine.length > 1 ? attrsHtml(card('mine', { name: t('crew.your_heroes'), sub: labelOf(b), rows: roll.mine.slice().sort((x, y) => x.rank - y.rank).map((m) => [m.name, ordinal(m.place)]) })) : '';
  if (!me) return IK.sec(head) + '<div' + attrsHtml(card('unranked', { name: labelOf(b), lines: [b.join] })) + '>' + IK.row(t('crew.lb_rank'), t('crew.lb_unranked')) + '</div>' + byHtml(b);
  const up = me.near.filter((r) => r.place < me.place).sort((x, y) => y.rank - x.rank)[0];
  const near = me.near.length ? attrsHtml(card('near', { name: t('crew.lb_near'), sub: labelOf(b), rows: me.near.map((r) => [ordinal(r.place) + ' ' + r.name, valueOf(b, r)]) })) : '';
  return '<div' + others + '>' + IK.sec(head) + rowHtml(b, me, t('crew.you')) + '</div>' + (up ? '<div' + near + '>' + IK.row(t('crew.lb_reach', { place: ordinal(up.place) }), gapOf(b, Math.max(1, b.reads === 'total' ? up.level - me.level : up.score - me.score))) + '</div>' : '') + byHtml(b);
}
const byWords = (b) => (BY[b.id] ? t(BY[b.id]) : t('crew.lb_by_skill', { skill: b.label }));
const byHtml = (b) => IK.row(t('crew.lb_by'), byWords(b), { cls: 'so-by' });

/** Draw the window into its host. `v`: { b the board picked, roll the server's answer for it or null, wait its loading or refusal line, note a later refusal, trials the server offers Boss Trials }. */
export function patchIron(root, ctx, v) {
  if (!root.querySelector('.so-lb')) root.innerHTML = SKELETON;
  const $ = (q) => root.querySelector(q), { b, roll } = v, card = cardsOf(root), top = roll ? roll.top : [];
  draw($('.so-lb-list'), (v.trials ? '<button type="button" class="so-lb-b is-door" data-hs-act="lb-trials">' + esc(t('crew.lb_trials')) + '</button>' : '') + honorGroups().map((g) => IK.sec(g.boards[0].id === 'skill:melee' ? t('crew.combat') : g.group) + g.boards.map((x) => '<button type="button" class="so-lb-b" data-hs-act="lb-board" data-board="' + esc(x.id) + '">' + esc(labelOf(x)) + '</button>').join('')).join(''));
  /* the picked board is marked where it stands: a list drawn afresh would jump back to its top (it scrolls in a hunt on a short screen) */
  root.querySelectorAll('.so-lb-b').forEach((el) => { const on = el.getAttribute('data-board') === b.id; cls(el, 'is-on', on); attr(el, 'aria-current', on ? 'true' : null); });
  draw($('.so-steps'), stepsHtml(top));
  if ($('.so-lb').getAttribute('data-board') !== b.id) { attr($('.so-lb'), 'data-board', b.id); $('.so-lb-scroll').scrollTop = 0; }
  draw($('.so-top3'), top3Html(b, top));
  draw($('.so-roll'), !roll ? '<p class="so-none">' + esc(v.wait) + '</p>' : top.length ? top.slice(3).map((r) => rowHtml(b, r, t('crew.you'))).join('') : '<p class="so-none">' + esc(t('crew.lb_empty')) + '</p>');
  draw($('.so-mine'), mineHtml(b, roll, card));
  const byRank = new Map(top.concat(roll ? roll.mine : []).map((r) => [String(r.rank), r]));
  root.querySelectorAll('[data-rank]').forEach((el) => { const r = byRank.get(el.getAttribute('data-rank')); markPlayer(el, r ? { name: r.name } : null); });
  draw($('.so-foot'), '<span>' + esc(v.note || (roll && roll.total ? t(b.accounts ? 'crew.lb_accounts' : 'crew.lb_heroes', { count: roll.total, n: whole(roll.total) }) : '')) + '</span><span class="so-by">' + esc(t('crew.lb_by')) + ' <b>' + esc(byWords(b)) + '</b></span><span class="so-gap"></span>'
    + (b.reads === 'gold' ? '<span>' + esc(t('crew.lb_resets', { time: resetWords(Date.now()) })) + '</span>' : '') + '<span>' + esc(roll ? freshWords(roll.refreshedAt, Date.now()) : '') + '</span>');
  settle(root, ctx, null);
}

/** The window's presses. `pick(id)`: ./honor.js's own board pick. */
export function actIron(ctx, root, action, ev, el, pick) {
  if (hoverAct(ctx, root, ev, el)) return true;
  if (ev.type !== 'click') return false;
  if (action === 'lb-board') { pick(el.getAttribute('data-board')); return true; }
  if (action === 'lb-trials') { ctx.wm.open('trials'); return true; }
  if (action === 'who') { const p = playerTargetOf(el); return !!p && ctx.menu.run('inspect', p); }
  return action === 'so-tip';
}
