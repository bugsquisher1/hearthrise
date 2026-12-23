// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron.js — THE BURNING TOWER UNDER THE NEW INTERFACE (?ui=iron; the owner's approved prototype, 2026-12-22): the frame.
//
// Three tabs and the Story over one page. Climb (./tower-iron/climb.js) and Catacombs (./tower-iron/catacombs.js) are one drawing of two
// sections; the Hearth Chest (./tower-iron/chest.js) is its own body, fetched when its tab is first shown. Every pick, press and intent is
// the live window's (./tower.js), which hands its paints here while the switch is on. What this file adds sends one thing: Leave, asked
// first, which is the hunt bar's own (../return-report.js leaveNow). Watch closes the window over the climb it lies on.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { attr, prop, text } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { catacombOf } from '../../session/catacomb-sections.js';
import { bodyLoader } from '../body-loader.js';
import { runIntent } from '../intent-words.js';
import { leaveNow } from '../return-report.js';
import { showTip, showHtml, hideTip } from './item-tip.js';
import '../../data/text/late/ascent.js';
import '../../data/text/late/tower.js';
import '../../data/text/late/catacomb.js';
import { pageHtml } from './tower-iron/parts.js';
import { patchClimb } from './tower-iron/climb.js';
import { patchDescent } from './tower-iron/catacombs.js';
import { showFloor } from './tower-iron/shaft.js';

const CHEST = bodyLoader(new URL('./tower-iron/chest.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const STORY = Object.freeze(['tower.story_1', 'tower.story_2', 'tower.story_3', 'tower.story_4', 'tower.story_5']);
const TIPS = new WeakMap();   // the window's root -> what its last paint says of a mark hovered

const html = () => '<div class="bt-top">' + IK.tabs([['climb', t('tower.tab_climb')], ['catacomb', t('catacomb.tab')], ['chest', t('ascent.tab_chest')]].map(([id, w]) => IK.tab(w, { act: 'tab', attrs: { 'data-tab': id } })).join(''))
  + IK.btn(t('tower.story_link'), { act: 'story', link: true, cls: 'bt-story-link' }) + '</div>'
  + '<section class="bt-story" hidden>' + STORY.map((k) => '<p>' + esc(t(k)) + '</p>').join('') + '</section>'
  + '<section class="bt-pane" data-pane="climb" hidden>' + pageHtml(false) + '</section>'
  + '<section class="bt-pane" data-pane="catacomb" hidden><div class="bt-wings" role="radiogroup" aria-label="' + esc(t('catacomb.wings_head')) + '"></div>' + pageHtml(true) + '</section>'
  + '<section class="bt-pane is-chest" data-pane="chest" hidden><div class="bt-chest"></div></section>';

export function patchIron(root, ctx, tw, sc) {
  if (!root.querySelector('.bt-top')) root.innerHTML = html();
  const cat = catacombOf(ctx.character), tab = sc.tab;
  for (const b of root.querySelectorAll('.bt-top .ik-tab')) {
    const id = b.getAttribute('data-tab');
    attr(b, 'aria-selected', String(id === tab && !sc.story));
    if (id === 'catacomb') prop(b, 'hidden', !cat);
  }
  prop(root.querySelector('.bt-story'), 'hidden', !sc.story);
  text(root.querySelector('.bt-story-link'), sc.story ? t('ascent.story_close') : t('tower.story_link'));
  for (const p of root.querySelectorAll('.bt-pane')) prop(p, 'hidden', sc.story || p.getAttribute('data-pane') !== tab);
  if (sc.story) return;
  const pane = root.querySelector('.bt-pane[data-pane="' + tab + '"]');
  if (tab === 'chest') {
    const host = pane.firstChild;
    if (!CHEST.body) { text(host, CHEST.words()); CHEST.load(() => ctx.refresh('tower')); return; }
    if (!host.hasAttribute('data-built')) { host.setAttribute('data-built', ''); host.textContent = ''; const { buildChest: build } = CHEST.body; build(host, ctx); }
    CHEST.body.patchChest(host, ctx, sc);
    return;
  }
  const tips = tab === 'catacomb' && cat ? patchDescent(pane, ctx, cat, sc) : patchClimb(pane, ctx, tw, sc);
  TIPS.set(root, tips);
}

function hover(ctx, root, ev, el) {
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return; }
  const k = el.getAttribute('data-k'), tip = k && TIPS.has(root) ? TIPS.get(root)(k) : null;
  if (!tip) return;
  if (tip.item) showTip(ctx.doc, el, tip.item, {});
  else showHtml(ctx.doc, el, k + '|' + tip.name + tip.lines.join(), () => '<p class="hw-tip-name">' + esc(tip.name) + '</p>' + tip.lines.map((l) => '<p class="hw-tip-kind">' + esc(l) + '</p>').join(''));
}

/** A press the new body owns: true or false as `.act` answers, or null when it is the live window's to take. */
export function actIron(ctx, root, sc, action, ev, el, repaint) {
  if (sc.tab === 'chest' && !sc.story && !['tab', 'story'].includes(action)) {
    const host = root.querySelector('.bt-chest');
    return !!CHEST.body && host.hasAttribute('data-built') && CHEST.body.actChest(ctx, host, sc, action, ev, el, repaint);
  }
  if (ev.type === 'mouseover' || ev.type === 'mouseout') { hover(ctx, root, ev, el); return false; }
  if (ev.type !== 'click') return null;
  if (action === 'bt-tip') return true;
  if (action === 'bt-show') { showFloor(root.querySelector('.bt-pane:not([hidden]) .bt-shaft'), Number(el.getAttribute('data-floor')), 0.42, true); return true; }
  if (action === 'bt-watch') { if (ctx.wm.clearWay) ctx.wm.clearWay(); ctx.wm.close('tower'); return true; }
  if (action === 'bt-leave' || action === 'bt-stay') { if (!sc.pending) { sc.leaveAsk = action === 'bt-leave'; sc.msg = ''; repaint(); } return true; }
  if (action === 'bt-leave-yes') {
    if (!sc.leaveAsk || sc.pending) return true;
    runIntent(sc, repaint, () => leaveNow(ctx), t('ascent.leaving'), () => '', ctx.character).then(() => { sc.leaveAsk = false; repaint(); });
    return true;
  }
  /* the live window has one Story for its Climb; here it is read over any tab */
  return null;
}
