// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/scroll-door.js — THE BAG'S SQUARE FOR A HERO'S SCROLLS OF WRONGFUL DEATH, AND ITS PANEL'S PLACE (2380-death-scrolls.sql).
//
// A scroll is a row on the server, never a stack: it takes no bag slot, and nothing sells, stores, lists or drops it. The hero's scrolls stack in one square
// at the front of the bag, there only while the server says it holds one; a press opens the panel (./scroll.js, loaded with its sheet the first time).
//   scrollSquareHtml() / scrollPressHtml() / patchScrolls(root, st, ctx)   the square and the panel; answers whether the square stands
//   actScroll(st, action, el, repaint, send)           `scroll-open` and the panel's own presses
// ════════════════════════════════════════════════════════════════════════
import { attr, cls, prop, text } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { heroScrollsOf } from '../../../session/scroll-sections.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';

const panel = bodyLoader(new URL('./scroll.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../../styles/scroll.css', import.meta.url).href + new URL(import.meta.url).search, 'scroll'));
export const SCROLL_ART = PIXEL_DIR + 'scroll_of_wrongful_death.png';

const SQUARE = ' data-hs-act="scroll-open" hidden><img src="' + SCROLL_ART + '" alt="" width="32" height="32" draggable="false"><b></b><span class="n"></span></button>';
/** The square in the new interface's grid; in the other look, a press with its name over the bag. */
export const scrollSquareHtml = () => '<button type="button" class="m-socket ds-square"' + SQUARE;
export const scrollPressHtml = () => '<button type="button" class="hh-tool ds-square"' + SQUARE;
export const scrollPanelHtml = () => '<div class="ds-host" hidden><p class="hh-empty is-on" role="status"></p></div>';

export function patchScrolls(root, st, ctx) {
  const list = heroScrollsOf(st.cs), n = list.length, sc = st.sc, el = root.querySelector('.ds-square'), host = root.querySelector('.ds-host');
  prop(el, 'hidden', !n);
  if (!n) sc.scroll = false;
  const name = t('bag.scroll'), on = !!sc.scroll;
  if (n) {
    text(el.querySelector('b'), name); text(el.querySelector('.n'), n > 1 ? whole(n) : '');
    attr(el, 'title', name); attr(el, 'aria-label', name + (n > 1 ? ' ×' + whole(n) : '')); attr(el, 'aria-expanded', String(on)); cls(el, 'is-sel', on);
  }
  prop(host, 'hidden', !on);
  if (!on) return n > 0;
  if (!panel.body) { panel.load(() => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); }); text(host.firstElementChild, panel.words()); return true; }
  if (!host.hasAttribute('data-panel')) { host.innerHTML = panel.body.scrollPanelBody(); host.setAttribute('data-panel', ''); }
  panel.body.patchScrollPanel(host, st, list);
  return true;
}

export function actScroll(st, action, el, repaint, send) {
  const sc = st.sc;
  if (action === 'scroll-open' || action === 'scroll-close') {
    if (!sc.pending) { Object.assign(sc, { scroll: action === 'scroll-open' && !sc.scroll, menu: null, slot: null, cache: null, msg: '', msgAt: null }); repaint(); }
    return true;
  }
  if (!panel.body) return true;
  return panel.body.actScrollPanel(st, action, el, send);
}
