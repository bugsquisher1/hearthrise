// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talents/index.js — THE TALENTS WINDOW ON A PHONE, AND ON A PAGE WITHOUT THE NEW INTERFACE (owner approved 2026-12-23; a phone keeps
// its own window style). The same talents, words and presses as the new interface's window (iron.js), with no map: three Roads by name and the
// six stops of the picked one, from its first ranks to its Vow, or the Hearth's six attributes, beside the picked talent. One Road at a time: all
// eighteen stops at once were more words than a phone can be read at. Facts a hero can choose without stand under Details.
//
//   Sword 14 | The Hearth 12 | All Weapons                         Talent Trees 2   The Hearth 1
//   ( Duel 4 / 12   Crosswind      Blood Debt )                    ( the picked talent and its press,
//   (  Ranks 1-3    Long Reach     Ranks 4-6 ... Vow )               or the panel a press of the foot opened )
//   Auto-Allocate Points: Duel   Reset Talents   Builds
//
// Loaded with its own sheet (styles/roads.css) by the window's door (../talents.js) the first time it opens. renderBody / patchBody / actBody are the
// door's three calls.   reading.js  one reading of the server's build     panel.js, pops.js  what each panel says     presses.js  what each press sends
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/roads.js';
import { draw } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { spentHearth, spentRoad } from '../../../core/roads.js';
import { EXPERTISE, FAVORED, HEARTH, ROAD_RULES, STEPS } from '../../../data/roads.js';
import { buildOf } from '../../../session/talent-sections.js';
import { nameKey } from '../../inline-name.js';
import { bonusesOf, panelOf, pickOf, rankSel, roadSel, settle, stepSel } from './panel.js';
import { overviewOf } from './overview.js';
import { footOf, popOf } from './pops.js';
import { actTalents, askOnce, openTalents, scratchOf } from './presses.js';
import { bigIn, FULL, fxKey, isPick, keepsBoth, pickName, ranksOn, roadsOf, share, signed, stepsOn, toneOf, totalsOf, viewOf, weaponName } from './reading.js';

const attrsOf = (o) => Object.entries(o || {}).map(([k, v]) => ' ' + k + '="' + esc(String(v)) + '"').join('');
const tab = (label, n, on, act, attrs) => '<button type="button" role="tab" class="hw-tab" data-hs-act="' + act + '" aria-selected="' + on + '"' + attrsOf(attrs) + '>' + esc(label) + (n ? '<b>' + whole(n) + '</b>' : '') + '</button>';
/** @param {string} label @param {string} act @param {{ primary?: boolean, off?: boolean, attrs?: object }} [o] */
const press = (label, act, o = {}) => '<button type="button" class="hh-tool' + (o.primary && !o.off ? ' is-primary' : '') + '" data-hs-act="' + act + '"' + attrsOf(o.attrs) + (o.off ? ' disabled' : '') + '>' + esc(label) + '</button>';
const line = (label, value, tone = '') => '<p class="hw-row"><span>' + esc(label) + '</span><b' + (tone ? ' class="is-' + tone + '"' : '') + '>' + esc(value) + '</b></p>';

export function renderBody(ctx) {
  if (ctx.character) openTalents(ctx.character);
  return '<div class="rw" data-hs-act="it"><div class="rw-top"></div><div class="rw-main"><div class="rw-roads" role="group" aria-label="' + esc(t('roads.map_label')) + '"></div><div class="rw-side"></div></div><div class="rw-foot"></div></div>';
}

// ── THE TOP: the weapon types, the Hearth, and the points to spend ──────
function topHtml(v, sc) {
  const own = v.tl.hand, on = (w) => (v.plan && w === v.weapon ? v.b : buildOf(v.tl, w)), left = v.left;
  return '<div class="hw-tabs" role="tablist">' + [own, v.weapon !== own ? v.weapon : null].filter(Boolean).map((w) => tab(weaponName(w), spentRoad(on(w)), !v.isHearth && w === v.weapon, 'tl-view', { 'data-view': w })).join('')
    + tab(t('roads.hearth'), spentHearth(v.b), v.isHearth, 'tl-view', { 'data-view': 'hearth' }) + tab(t('roads.all_weapons'), 0, sc.pop === 'weapons', 'tl-pop', { 'data-pop': 'weapons' }) + '</div>'
    + '<p class="rw-left"><span>' + esc(t('roads.trees')) + '</span> <b>' + whole(left.road) + '</b><span>' + esc(t('roads.hearth')) + '</span> <b>' + whole(left.hearth) + '</b></p>';
}

// ── THE ROADS: six stops each ───────────────────────────────────────────
/* the picked talent says so to a screen reader too, and pressing it again changes nothing */
const chosen = (on) => (on ? ' is-sel" aria-pressed="true"' : '"');
/* the steps of a Road by stop: three ranks, a choice, three ranks, a choice, three ranks, the Vow. A stop nothing is learned on says its name alone */
const STOPS = Object.freeze([[0, 1, 2], [3], [4, 5, 6], [7], [8, 9, 10], [11]]);
function stopHtml(v, sel, r, ks, i) {
  const n = stepsOn(v.b, r.id), k = ks.find((x) => x >= n), at = k === undefined ? ks[ks.length - 1] : k, got = ks.filter((x) => x < n).length, c = STEPS[at], tone = toneOf(v, r.id, at);
  const big = c === 'c2' && !got ? bigIn(r) : '';
  const name = c === 'rank' ? t('roads.ranks_n', { from: i * 1.5 + 1, to: i * 1.5 + 3 }) : c === 'vow' ? r.vow.n
    : got ? (keepsBoth(v.b, r.id, c) ? t('roads.both') : r[c].find((o) => o.id === v.b.picks[r.id + '.' + c]).n) : big || pickName(r.id, c);
  return '<button type="button" class="rw-stop is-' + tone + (isPick(at) ? ' is-pick' : c === 'vow' ? ' is-vow' : '') + chosen(sel.kind === 's' && sel.id === r.id && ks.includes(sel.n)) + ' data-hs-act="tl-pick" data-sel="' + stepSel(r.id, at) + '"><span>' + esc(name) + '</span>'
    + (c === 'vow' ? '<small>' + esc(t('roads.vow')) + '</small>' : big ? '<small>' + esc(t('roads.big_move')) + '</small>' : got && c === 'rank' ? '<b>' + esc(t('roads.rank_max', { n: got, max: ks.length })) + '</b>' : '') + '</button>';
}
const roadHtml = (v, sel, r, open) => { const n = stepsOn(v.b, r.id), more = v.b.bonus[r.id] || 0;
  return '<div class="rw-road' + (open === r.id ? ' is-open' : '') + '"><button type="button" class="rw-name' + chosen(sel.kind === 'r' && sel.id === r.id) + ' data-hs-act="tl-pick" data-sel="' + roadSel(r.id) + '"><b>' + esc(r.n) + '</b><span>' + esc(r.focus) + '</span>' + (n ? '<small>' + esc(t('roads.rank_max', { n: n + more, max: FULL })) + '</small>' : '') + '</button></div>'; };
/* the three Roads, then the picked one's stops */
function roadsHtml(v, sel) {
  const all = roadsOf(v.weapon), r = all.find((x) => x.id === sel.id) || all[0];
  return all.map((x) => roadHtml(v, sel, x, r.id)).join('') + '<div class="rw-stops">' + STOPS.map((ks, i) => stopHtml(v, sel, r, ks, i)).join('') + '</div>';
}
/* the Hearth: its six attributes, then the Armor Expertise and the Favored Enemy */
function hearthHtml(v, sel) {
  const all = totalsOf({ ...v.b, steps: {}, picks: {}, both: [], bonus: {} });
  return '<div class="rw-hearth">' + HEARTH.map((h) => { const n = ranksOn(v.b, h.id), x = all.get(fxKey(h.fx)), tone = !n ? 'available' : ranksOn(v.own, h.id) < n ? 'planned' : 'learned';
    return '<button type="button" class="rw-stop is-' + tone + chosen(sel.kind === 'h' && sel.id === h.id) + ' data-hs-act="tl-pick" data-sel="' + rankSel(h.id, Math.min(ROAD_RULES.hearthMax, n + 1)) + '"><span>' + esc(h.n)
      + '</span>' + (x ? '<b>' + esc(signed(x.bp)) + '</b>' : '') + '<small>' + esc(t('roads.rank_max', { n, max: ROAD_RULES.hearthMax })) + '</small></button>'; }).join('') + '</div><div class="rw-favored"><h4>' + esc(t('roads.expertise')) + '</h4><div class="rw-hearth">'
    + EXPERTISE.map((x) => '<button type="button" class="rw-stop is-' + (v.b.expertise === x.id ? 'learned' : 'available') + chosen(sel.kind === 'e' && sel.id === x.id) + ' data-hs-act="tl-pick" data-sel="e|' + x.id + '"><span>' + esc(x.n) + '</span><b>+' + esc(share(x.fx.bp)) + '</b></button>').join('')
    + '</div></div><details class="hs-more rw-more rw-favored"' + (sel.kind === 'f' ? ' open' : '') + '><summary class="hh-tool is-link">' + esc(t('roads.favored')) + '</summary><div class="rw-hearth">'
    + FAVORED.map((f) => '<button type="button" class="rw-stop is-' + (v.tl.favored === f.id ? 'learned' : v.now < ROAD_RULES.favoredLevel ? 'locked' : 'available') + chosen(sel.kind === 'f' && sel.id === f.id) + ' data-hs-act="tl-pick" data-sel="f|' + f.id + '"><span>' + esc(f.n) + '</span><small>' + esc(t('roads.fx_dealt') + ' +' + share(f.bp)) + '</small></button>').join('') + '</div></details>';
}

// ── THE PANEL BESIDE THEM ───────────────────────────────────────────────
/* one part: panel.js and pops.js name them (iron-side.js draws the same) */
const DRAW = {
  head: (p) => '<div class="rw-head"><h3>' + esc(p.name) + '</h3><p><span>' + esc(p.kind) + '</span><b class="is-' + p.tone + '">' + esc(p.state) + '</b></p></div>',
  fx: (p) => '<p class="rw-fx' + (p.cost ? ' is-loss' : '') + '">' + esc(p.text) + '</p>',
  sec: (p) => '<h4 class="hs-sub">' + esc(p.text) + '</h4>',
  gap: () => '',
  none: (p) => '<p class="hs-note">' + esc(p.text) + '</p>',
  row: (p) => line(p.label, p.value, p.tone),
  next: (p) => p.gains.map((g, i) => line(i ? '' : p.level, g.name) + g.lines.map((l) => '<p class="rw-fx">' + esc(l) + '</p>').join('') + g.cost.map((l) => '<p class="rw-fx is-loss">' + esc(l) + '</p>').join('')).join(''),
  change: (p) => '<p class="hw-row"><span>' + esc(p.label) + '</span><b>' + esc(p.from) + ' › <em class="is-' + (p.good ? 'gain' : 'loss') + '">' + esc(p.to) + '</em></b></p>',
  option: (p) => '<button type="button" class="rw-option' + (p.learn ? ' is-open' : '') + (p.on ? ' is-sel' : '') + '" data-hs-act="tl-option" data-pick="' + esc(p.id) + '" aria-pressed="' + p.on + '"' + (p.off ? ' disabled' : '') + '><b>' + esc(p.name) + (p.badge ? '<small>' + esc(p.badge) + '</small>' : '') + '</b>' + p.lines.map((l) => '<span>' + esc(l) + '</span>').join('') + '</button>',
  skill: (p) => '<p class="rw-fx"><b>' + esc(p.name) + '</b>' + (p.badge ? ' <small>' + esc(p.badge) + '</small>' : '') + '<br>' + esc(p.text) + '</p>',
  act: (p) => '<div class="rw-act"><p>' + esc(p.why) + (p.bold ? ' <b>' + esc(p.bold) + '</b>' : '') + (p.left ? '<span>' + esc(p.left) + '</span>' : '') + '</p>' + (p.choice === 'open' ? '' : [p.also, p].filter(Boolean).map((b) => press(b.label, b.act, b)).join('')) + '</div>',
  choice: (p) => '<button type="button" class="rw-option' + (p.on ? ' is-sel' : '') + '" data-hs-act="' + p.act + '"' + attrsOf(p.attrs) + ' aria-pressed="' + !!p.on + '"' + (p.off ? ' disabled' : '') + '><b>' + esc(p.name) + (p.value ? '<small>' + esc(p.value) + '</small>' : '') + '</b><span class="rw-two">' + esc(p.small) + (p.under ? '<small>' + esc(p.under) + '</small>' : '') + '</span>'
    + (p.facts || []).map(([k, x, tone]) => '<span>' + (k ? esc(k) + ' ' : '') + '<em class="is-' + tone + '">' + esc(x) + '</em></span>').join('') + (p.nums || []).map(([k, x, tone]) => '<span class="rw-two">' + esc(k) + '<em class="is-' + tone + '">' + esc(x) + '</em></span>').join('') + (p.ult ? '<span><b>' + esc(p.ult.name) + '</b> ' + esc(p.ult.text) + '</span>' : '') + '</button>',
  more: (p) => '<details class="hs-more rw-more"><summary class="hh-tool is-link">' + esc(t('controls.details')) + '</summary><div class="rw-more-in">' + partsHtml(p.rows) + '</div></details>',
  list: (p) => partsHtml(p.rows),
  name: (p) => '<label class="rw-build"><span>' + esc(p.label) + '</span><input type="text" maxlength="24" value="' + esc(p.value) + '" data-hs-act="tl-name" data-build="' + p.id + '" autocomplete="off" spellcheck="false"></label>',
};
/* what folds is one Details, last; what the Roads' own list says already (`wide`) is left to the wide panel */
const partsHtml = (all) => { const parts = all.filter((p) => !p.wide), rest = parts.filter((p) => p.p === 'more').flatMap((p) => p.rows); return parts.filter((p) => p.p !== 'more').map((p) => DRAW[p.p](p)).join('') + (rest.length ? DRAW.more({ rows: rest }) : ''); };
/* the panel a press of the foot opened stands where the picked talent does: a phone has room for one. A talent's own press stands under what it
   says, never scrolled away */
function sideHtml(v, sc, now) {
  const p = popOf(v, sc, now);
  if (p) return '<div class="rw-head"><h3>' + esc(p.title) + '</h3>' + (p.sub ? '<small>' + esc(p.sub) + '</small>' : '') + '</div><div class="rw-body">' + partsHtml(p.parts) + '</div>' + (p.acts.length ? '<div class="rw-acts">' + p.acts.map((b) => press(b.label, b.act, b)).join('') + '</div>' : '');
  const parts = sc.side === 'over' ? overviewOf(v) : sc.side === 'bonuses' ? bonusesOf(v) : panelOf(v, sc), acts = sc.side === 'over' ? [] : parts.filter((x) => x.p === 'act');   // Overview's presses scroll with what they answer
  return '<div class="hw-tabs" role="tablist">' + [['over', 'roads.tab_over'], ['bonuses', 'roads.tab_bonuses']].map(([id, key]) => tab(t(key), 0, sc.side === id, 'tl-side', { 'data-side': id })).join('') + '</div><div class="rw-body' + (parts.some((x) => x.p === 'option') ? ' is-choice' : '') + '">' + partsHtml(parts.filter((x) => !acts.includes(x))) + '</div>' + (acts.length ? '<div class="rw-deeds">' + partsHtml(acts) + '</div>' : '');
}

// ── THE FOOT ────────────────────────────────────────────────────────────
function footHtml(v, sc) {
  const f = footOf(v, sc), says = '<p class="hh-intent-msg" role="status" aria-live="polite">' + esc(sc.msg) + '</p>', pop = (id, label, off = false) => press(label, 'tl-pop', { off, attrs: { 'data-pop': id, 'aria-expanded': String(sc.pop === id) } });
  if (f.plan) {
    return '<p class="rw-plan"><b>' + esc(t('roads.planner')) + '</b> <span>' + esc(t('roads.required_level')) + '</span> <b>' + whole(f.needs) + '</b></p>' + says + press(t('roads.clear'), 'tl-clear', { off: f.empty || f.busy }) + press(t('roads.cancel'), 'tl-unplan') + press(t('roads.save_build'), 'tl-plan-save', { primary: true, off: f.empty || f.busy });
  }
  return pop('auto', t('roads.auto') + ': ' + f.road, f.busy) + pop('reset', t('roads.reset'), !f.reset || f.busy) + says + pop('saved', t('roads.builds'));
}

/** Paint everything from the server's section. */
export function patchBody(host, ctx) {
  const cs = ctx.character, sc = scratchOf(cs), root = host.querySelector('.rw'), v = viewOf(cs, sc);
  if (!v) return;
  settle(v, sc);
  askOnce(v, sc);
  const sel = pickOf(sc.sel), side = root.querySelector('.rw-side'), at = sc.pop || sc.side + '|' + sc.sel;
  draw(root.querySelector('.rw-top'), topHtml(v, sc));
  draw(root.querySelector('.rw-roads'), v.isHearth ? hearthHtml(v, sel) : roadsHtml(v, sel));
  /* the list of weapon types stands alone: it is what the map would be of */
  root.querySelector('.rw-main').classList.toggle('is-list', sc.pop === 'weapons');
  /* and so do the three trees while one is chosen: beside the map each showed two lines of itself (reviewed 2026-12-31) */
  root.classList.toggle('is-trees', sc.pop === 'auto');
  draw(side, sideHtml(v, sc, Date.now()));
  draw(root.querySelector('.rw-foot'), footHtml(v, sc));
  if (sc.shown !== at) {
    side.querySelector('.rw-body').scrollTop = 0;
    const on = root.querySelector('.rw-roads .is-sel');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }
  sc.shown = at;
}

/** One gesture; true when it was the window's. */
export function actBody(ctx, host, action, ev, el) {
  const root = host.querySelector('.rw'), cs = ctx.character;
  if (!root || ['mouseover', 'mouseout', 'focusin', 'focusout'].includes(ev.type)) return false;
  const sc = scratchOf(cs), v = viewOf(cs, sc), repaint = () => { if (host.isConnected) patchBody(host, ctx); };
  if (!v) return false;
  const field = () => { const at = /** @type {HTMLInputElement | null} */ (root.querySelector('.rw-build input')); return at ? at.value : ''; };
  const act = (name, on) => actTalents(ctx, sc, v, name, on, repaint, { field });
  if (ev.type === 'keydown') return ev.target && ev.target.tagName === 'INPUT' && nameKey(ev) === 'commit' ? act('tl-name', ev.target) : false;
  return ev.type === 'click' && action !== 'tl-name' ? act(action, el) : false;
}
