// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/small-iron/layout.js — HUD LAYOUT (?ui=iron; the owner's leftover screens, 2026-12-22): every panel of the screen as one row, shown or
// not, how solid it is, and Put Back once it has been dragged. The pointer on a row marks its panel in the World, and the pointer on a panel its row.
//
// The layout itself is ../../hud.js's (the player's display preference): this window reads it and presses it, and keeps nothing but its question.
// Reset Layout also sends the windows back to their places (shell.js [data-hs-wreset]), so it asks first and says both.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import { defaultsFor } from '../../hud.js';
import { placeStore } from '../../window-sizes.js';
import { nameOf } from '../../../session/item-sections.js';
import { armAsk, askStands, dropAsk, holdAsks } from '../../armed-ask.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, cls, markup, prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { showHtml, hideTip } from '../item-tip.js';
import { secHtml, markHtml, footHtml } from './parts.js';

const LEAST = 40, MOST = 100, STEP = 5;
const nameFor = (row) => t('annex.hud_' + row.id.replace(/-/g, '_'));
const pct = (v) => Math.round(v * 100);
const SC = new WeakMap();
const scOf = (doc) => { let s = SC.get(doc); if (!s) { s = holdAsks('hud', { msg: '' }); SC.set(doc, s); } return s; };

const rowHtml = (row) => '<div class="sm-hl-row" data-hs-act="hud-row" data-wid="' + esc(row.id) + '">'
  + markHtml('checkbox', 'role="switch" data-hs-act="hud-show"' + (row.removable ? '' : ' disabled'), esc(nameFor(row)))
  + '<input type="range" min="' + LEAST + '" max="' + MOST + '" step="' + STEP + '" data-hs-act="hud-fade" data-hs-wop="' + esc(row.id) + '" aria-label="' + esc(t('hud.hudset_opacity', { name: nameFor(row) })) + '"><b></b>'
  + IK.btn(t('annex.hud_back'), { act: 'put-back', attrs: { 'data-wid': row.id, 'aria-label': t('hud.hudset_put_back_label', { name: nameFor(row) }) } }) + '</div>';
const listOf = (rows, when) => rows.filter((r) => r.when === when).map(rowHtml).join('');
const HTML = (rows) => '<div class="sm sm-hl">' + secHtml(t('annex.hud_always')) + listOf(rows, 'always') + IK.sec(t('annex.hud_hunts')) + listOf(rows, 'hunt') + footHtml('<span class="sm-hl-do"></span>') + '</div>';

/* how far the slider's fire reaches */
const fill = (fade) => fade.style.setProperty('--at', String((Number(fade.value) - LEAST) / (MOST - LEAST)));
/* has any window been put somewhere of its own? Reset Layout sends those home too, so it stays lit for them */
const windowMoved = (ctx) => { const kept = placeStore(ctx.peers, () => true); return ctx.wm.rows().some((r) => !!(ctx.wm.placedAt(r.id) || kept.read(r.id))); };
const panelIn = (doc, id) => doc.querySelector('[data-hs-widget="' + id + '"]');
/* the pointer on a panel in the World marks its row; gone with the window */
function followPanels(doc, root) {
  let on = null;
  const over = (e) => {
    if (!root.isConnected) {
      doc.removeEventListener('mouseover', over);
      for (const p of doc.querySelectorAll('[data-hs-widget].is-marked')) cls(p, 'is-marked', false);
      return;
    }
    const p = e.target.closest ? e.target.closest('[data-hs-widget]') : null, row = p ? root.querySelector('.sm-hl-row[data-wid="' + p.getAttribute('data-hs-widget') + '"]') : null;
    if (row === on) return;
    if (on) cls(on, 'is-marked', false);
    if (row) cls(row, 'is-marked', true);
    on = row;
  };
  doc.addEventListener('mouseover', over);
}

export function patchLayout(host, ctx, rows) {
  const { hud, doc } = ctx, sc = scOf(doc), key = rows.map((r) => r.id).join();
  /* the rows are built again only when a panel behind a server switch comes or goes */
  if (!host.firstChild || host.firstChild.getAttribute('data-rows') !== key) {
    host.innerHTML = HTML(rows);
    attr(host.firstChild, 'data-rows', key);
    followPanels(doc, host.firstChild);
    sc.msg = '';
    /* the press itself is the shell's (it moves the windows too): here it only answers the question */
    host.firstChild.addEventListener('click', (e) => { if (e.target.closest('[data-hs-wreset]')) { dropAsk(sc); sc.msg = t('annex.hud_was_reset'); } });
  }
  const root = host.firstChild;
  text(root.querySelector('.sm-note'), ctx.character && nameOf(ctx.character) ? t('annex.only', { name: nameOf(ctx.character) }) : '');
  let changed = 0;
  for (const row of rows) {
    const L = hud.layoutOf(row.id), d = defaultsFor(row, hud.sizeClass(), true), at = (s) => root.querySelector('.sm-hl-row[data-wid="' + row.id + '"] ' + s), moved = hud.isMoved(row.id);
    if (L.visible !== d.visible || pct(L.opacity) !== pct(d.opacity) || moved) changed++;
    prop(at('[type="checkbox"]'), 'checked', L.visible);
    const fade = at('[type="range"]');
    prop(fade, 'value', String(pct(L.opacity)));
    prop(fade, 'disabled', !L.visible);
    fill(fade);
    text(at('b'), pct(L.opacity) + '%');
    attr(at('[data-hs-act="put-back"]'), 'hidden', moved ? null : '');
  }
  const asks = askStands(sc, 'reset');
  text(root.querySelector('.sm-said'), asks ? sc.msg : changed ? t('annex.hud_changed', { n: changed }) : sc.msg || t('share.nothing'));
  cls(root.querySelector('.sm-said'), 'is-ask', asks);
  markup(root.querySelector('.sm-hl-do'), asks ? IK.btn(t('controls.cancel'), { act: 'hud-keep' }) + IK.btn(t('annex.hud_reset'), { primary: true, attrs: { 'data-hs-wreset': '' } }) : IK.btn(t('annex.hud_reset'), { act: 'hud-ask', off: !changed && !windowMoved(ctx) }));
}

function tipFor(row) {
  return IK.tip({ name: nameFor(row), sub: t('annex.hud_panel') }, row.removable ? '<p class="hw-tip-line">' + esc(t('annex.hud_' + row.id.replace(/-/g, '_') + '_tip')) + '</p>'
    : IK.row(t('annex.hud_hide'), t('annex.not_available')) + IK.row(t('annex.hud_move'), t('annex.not_available')));
}

/** A press or a pointer on the window. `repaint` redraws it. */
export function actLayout(ctx, action, ev, el, repaint) {
  const { hud, doc } = ctx, sc = scOf(doc), row = el.closest('.sm-hl-row'), id = row ? row.getAttribute('data-wid') : null;
  if (ev.type === 'mouseover' || ev.type === 'mouseout') {
    if (!row) return;
    const inside = ev.type === 'mouseout' && row.contains(ev.relatedTarget), panel = panelIn(doc, id), label = ev.target.closest ? ev.target.closest('.sm-mark') : null;
    if (panel && !inside) cls(panel, 'is-marked', ev.type === 'mouseover');
    if (ev.type === 'mouseover' && label) showHtml(doc, label, 'hud|' + id, () => tipFor(hud.rows().find((r) => r.id === id)));
    else if (ev.type === 'mouseout' && label && !label.contains(ev.relatedTarget)) hideTip(doc);
    return;
  }
  if (ev.type === 'input') { if (action === 'hud-fade') fill(el); return; }   // the shell sets the panel and the number beside it (shell.js onInput)
  if (ev.type === 'change') {
    if (action === 'hud-show') hud.setVisible(id, el.checked);
    dropAsk(sc);
    sc.msg = '';
  } else if (ev.type === 'click') {
    if (action === 'put-back') hud.putBack(id);
    else if (action === 'hud-ask') { armAsk(sc, 'reset', t('annex.hud_ask')); repaint(); return; }
    else if (action !== 'hud-keep') return;
    dropAsk(sc);
  } else return;
  repaint();
}
