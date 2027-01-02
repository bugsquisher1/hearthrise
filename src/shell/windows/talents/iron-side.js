// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/iron-side.js — THE TALENTS WINDOW'S PANELS IN THE NEW INTERFACE (?ui=iron): the side panel, the foot, and the one panel
// that stands over it. What they say is decided in panel.js and pops.js; this file draws those parts with the kit's pieces.
//   sideHtml(ctx, sc, v, book)      footHtml(v, sc, book)      popHtml(ctx, sc, v, now, book)
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import '../../../data/text/late/roads.js';
import { t } from '../../../render/player-text.js';
import { lightWords, litNumbers, statusCard } from '../../status-words.js';
import { iconOf } from './iron-art.js';
import { bonusesOf, panelOf } from './panel.js';
import { overviewOf } from './overview.js';
import { footOf, popOf } from './pops.js';

/* a sentence with its numbers and its status words lit; `book`: the words open their own card (not inside a button) */
const lit = (line, book) => lightWords(litNumbers(line), book && ((id) => ' tabindex="0" data-ic-tip="' + book.add('kw:' + id, statusCard(id))['data-ic-tip'] + '"'));
const attrsOf = (o) => Object.entries(o || {}).map(([k, v]) => ' ' + k + '="' + esc(String(v)) + '"').join('');
const pic = (ctx, icon, c = '') => { const at = iconOf(ctx.doc, icon); return '<img' + (c ? ' class="' + c + '"' : '') + (at ? ' src="' + esc(at) + '"' : '') + ' alt="" draggable="false">'; };   // not landed yet: an empty frame, never a broken picture

/* one of the Talents of a choice, with its own press on its card */
const withLearn = (p, card) => (p.learn ? '<div class="itl-pick' + (p.beside ? ' is-beside' : '') + '">' + card + IK.btn(p.learn.label, { act: 'tl-take', primary: p.on && !p.learn.off, off: p.learn.off, attrs: { 'data-pick': p.id } }) + '</div>' : card);
/* one part: panel.js and pops.js name them */
const DRAW = {
  head: (p, ctx) => '<div class="itl-head"><span class="ik-sock v0' + (p.eq ? ' is-eq' : '') + '">' + pic(ctx, p.icon, 'itl-art') + '</span><div><h3>' + esc(p.name) + '</h3><p class="itl-kind"><span>' + esc(p.kind) + '</span><b class="is-' + p.tone + '">' + esc(p.state) + '</b></p></div></div>',
  fx: (p, ctx, book) => '<p class="itl-fx' + (p.cost ? ' is-cost' : '') + '">' + lit(p.text, book) + '</p>',
  sec: (p) => IK.sec(p.text),
  gap: () => '<div class="itl-gap"></div>',
  none: (p) => '<p class="itl-none">' + esc(p.text) + '</p>',
  row: (p, ctx, book) => IK.row(p.label, p.value, { tone: p.tone, cls: p.tone === 'mut' ? 'is-mut' : '', attrs: p.card ? book.add(p.key || 'row:' + p.label, p.card) : null }),
  next: (p, ctx, book) => '<div class="itl-next"><b>' + esc(p.level) + '</b><div>' + p.gains.map((g) => '<p>' + esc(g.name) + '</p>' + g.lines.map((l) => '<small>' + lit(l, book) + '</small>').join('') + g.cost.map((l) => '<small class="is-cost">' + lit(l, book) + '</small>').join('')).join('') + '</div></div>',
  change: (p) => IK.row(p.label, esc(p.from) + ' <i>\u203a</i> <em class="is-' + (p.good ? 'gain' : 'loss') + '">' + esc(p.to) + '</em>', { html: true, cls: 'itl-change' }),
  option: (p, ctx) => withLearn(p, '<button type="button" class="ik-panel itl-option' + (p.on ? ' is-sel' : '') + (p.off ? ' is-still' : '') + '" data-hs-act="tl-option" data-pick="' + esc(p.id) + '" aria-pressed="' + p.on + '"' + (p.off ? ' disabled' : '') + '><span class="itl-option-head">' + pic(ctx, p.icon) + '<b>' + esc(p.name) + '</b><em>' + esc(p.badge) + '</em></span>'
    + p.lines.map((l) => '<span class="itl-fx">' + lit(l) + '</span>').join('') + '</button>'),
  skill: (p, ctx, book) => '<div class="ik-panel itl-option is-still is-big itl-skill"><span class="itl-option-head"><img src="' + esc(iconOf(ctx.doc, ['ability', p.id])) + '" alt="" draggable="false"><b>' + esc(p.name) + '</b><em>' + esc(p.badge) + '</em></span><span class="itl-fx">' + lit(p.text, book) + '</span></div>',
  act: (p) => '<div class="itl-act' + (p.also ? ' is-two' : '') + '"><p class="itl-why">' + esc(p.why) + (p.bold ? ' <b>' + esc(p.bold) + '</b>' : '') + (p.left ? '<span>' + esc(p.left) + '</span>' : '') + '</p>' + (p.choice ? '' : [p.also, p].filter(Boolean).map((b) => IK.btn(b.label, { act: b.act, primary: b.primary && !b.off, off: b.off, attrs: b.attrs })).join('')) + '</div>',
  choice: (p, ctx) => '<button type="button" class="ik-panel itl-choice' + (p.nums ? ' is-nums' : '') + (p.on ? ' is-sel' : '') + (p.off || p.dim ? ' is-dim' : '') + '" data-hs-act="' + p.act + '"' + attrsOf(p.attrs) + ' aria-pressed="' + !!p.on + '"' + (p.off ? ' disabled' : '') + '>' + pic(ctx, p.icon) + '<span><b>' + esc(p.name) + '</b><small>' + esc(p.small) + '</small></span>'
    + (p.value ? '<em>' + esc(p.value) + (p.under ? '<small>' + esc(p.under) + '</small>' : '') + '</em>' : '') + (p.facts ? '<span class="itl-facts">' + p.facts.map(([k, v, tone]) => (k ? '<small>' + esc(k) + '</small>' : '') + '<span class="is-' + tone + '">' + esc(v) + '</span>').join('') + '</span>' : '')
    + (p.nums ? '<span class="itl-nums">' + p.nums.map(([k, v, tone]) => '<span><small>' + esc(k) + '</small><em class="is-' + tone + '">' + esc(v) + '</em></span>').join('') + '</span>' : '')
    + (p.ult ? '<span class="itl-ult"><img src="' + esc(iconOf(ctx.doc, ['ability', p.ult.id])) + '" alt="" draggable="false"><b>' + esc(p.ult.name) + '</b><small>' + esc(p.ult.text) + '</small></span>' : '') + '</button>',
  more: (p, ctx, book) => partsHtml(ctx, p.rows, book),
  list: (p, ctx, book) => '<div class="' + (p.across ? 'itl-three' : 'itl-list') + '">' + partsHtml(ctx, p.rows, book) + '</div>',
  name: (p) => '<label class="itl-name"><span>' + esc(p.label) + '</span><input type="text" maxlength="24" value="' + esc(p.value) + '" data-hs-act="tl-name" data-build="' + p.id + '" autocomplete="off" spellcheck="false"></label>',
};
const partsHtml = (ctx, parts, book) => parts.map((p) => DRAW[p.p](p, ctx, book)).join('');

/** The side panel. */
export function sideHtml(ctx, sc, v, book) {
  const parts = sc.side === 'over' ? overviewOf(v) : sc.side === 'bonuses' ? bonusesOf(v) : panelOf(v, sc), tabs = IK.tabs([['over', t('roads.tab_over')], ['bonuses', t('roads.tab_bonuses')]].map(([id, label]) => IK.tab(label, { act: 'tl-side', on: sc.side === id, attrs: { 'data-side': id } })).join(''));
  return tabs + '<div class="itl-body">' + partsHtml(ctx, parts, book) + '</div>';
}

/** The row under the map: the presses, or the planner's own while a build is planned. */
export function footHtml(v, sc, book) {
  const f = footOf(v, sc), says = '<p class="itl-says" role="status" aria-live="polite">' + esc(sc.msg) + '</p>', pop = (id, label, off = false) => IK.btn(label, { act: 'tl-pop', sel: sc.pop === id, off, attrs: { 'data-pop': id, 'aria-expanded': String(sc.pop === id) } });
  if (f.plan) {
    return '<b class="itl-planning">' + esc(t('roads.planner')) + '</b>' + IK.vdiv() + '<span class="itl-key"><i class="is-learned"></i>' + esc(t('roads.learned')) + '</span><span class="itl-key"><i class="is-planned"></i>' + esc(t('roads.planned')) + '</span>'
      + IK.vdiv() + '<span class="itl-key">' + esc(t('roads.required_level')) + ' <b>' + whole(f.needs) + '</b></span>' + says
      + IK.btn(t('roads.clear'), { act: 'tl-clear', off: f.empty || f.busy }) + IK.btn(t('roads.cancel'), { act: 'tl-unplan' }) + IK.btn(t('roads.save_build'), { act: 'tl-plan-save', primary: !f.empty && !f.busy, off: f.empty || f.busy });
  }
  return '<button type="button" class="itl-auto" data-hs-act="tl-pop" data-pop="auto" aria-haspopup="dialog" aria-expanded="' + (sc.pop === 'auto') + '" data-on="' + f.on + '" data-ic-tip="' + book.add('auto', f.autoCard)['data-ic-tip'] + '"' + (f.busy ? ' disabled' : '') + '><i aria-hidden="true"></i>' + esc(t('roads.auto')) + ' <b>' + esc(f.road) + '</b></button>' + IK.vdiv()
    + pop('reset', t('roads.reset'), !f.reset || f.busy) + (f.price ? '<span class="itl-price' + (f.gold ? ' is-gold' : '') + '" data-ic-tip="' + book.add('price', f.priceCard)['data-ic-tip'] + '">' + esc(f.price) + '</span>' : '') + says
    + pop('saved', t('roads.builds'));
}

/** The panel over the foot, or ''. */
export function popHtml(ctx, sc, v, now, book) {
  const p = /** @type {any} */ (popOf(v, sc, now));
  if (!p) return '';
  return '<div class="ik-panel itl-pop' + (p.top ? ' is-top' : '') + (p.wide || p.across ? ' is-wide' : '') + '" role="dialog" aria-label="' + esc(p.title) + '"><h3 class="itl-pop-t">' + esc(p.title) + (p.sub ? '<small class="is-big">' + esc(p.sub) + '</small>' : '') + '</h3>' + (p.wide ? '<div class="itl-grid">' + partsHtml(ctx, p.parts, book) + '</div>' : partsHtml(ctx, p.parts, book))
    + (p.acts.length ? '<div class="itl-act">' + p.acts.map((b) => IK.btn(b.label, { act: b.act, primary: b.primary, off: b.off, attrs: b.attrs })).join('') + '</div>' : '') + '</div>';
}
