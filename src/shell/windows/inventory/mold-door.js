// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/mold-door.js — THE BAG'S SQUARES FOR THE ACCOUNT'S HEARTH MOLDS, AND THEIR PANEL'S PLACE (docs/design/hearthforged.md).
//
// A mold takes no bag slot and never stacks: one square each, how full it is in a small bar. There only while the server's `pieces` section holds one. A
// press opens the panel (./mold.js, loaded with its sheet the first time), as a scroll's square does (./scroll-door.js).
//   moldSquaresHtml() / moldPanelHtml() / patchMolds(root, st, ctx)   the squares and the panel; answers how many squares stand
//   partTypeOf(id)          a part's type, for Item Details, the hover card and the search
//   actMold(st, action, el, repaint, send)          `mold-open`, `mold-close` and the panel's own presses
// ════════════════════════════════════════════════════════════════════════
import { attr, cls, element, prop, rows, style } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { forgeOpen, moldsOf } from '../../../session/piece-sections.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';

export const MOLD_ART = PIXEL_DIR + 'hearth_mold.png';
const panel = bodyLoader(new URL('./mold.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../../styles/forge.css', import.meta.url).href + new URL(import.meta.url).search, 'forge'));

/** The squares' place: in the new interface's grid (the cells of `display: contents`), and over the bag in the other look. */
export const moldSquaresHtml = () => '<div class="hm-squares" hidden></div>';
export const moldPanelHtml = () => '<div class="hm-host" hidden><p class="hh-empty is-on" role="status"></p></div>';

const square = '<button type="button" class="m-socket hh-tool hm-square" data-hs-act="mold-open"><img src="' + MOLD_ART + '" alt="" width="32" height="32" draggable="false"><i class="hm-fill"><i></i></i></button>';
/** A monster part's type in a mold's words ("Raider Parts"), while the Great Hearth forges and the panel's file is here; else ''. */
export const partTypeOf = (id) => (panel.body ? panel.body.typeWords(id) : '');
/** How full a mold is, 0 to 1: its piles counted together. Pure. */
export const fillOf = (m) => (m.unopened ? 0 : m.mold.piles.reduce((n, p) => n + p.have, 0) / m.mold.piles.reduce((n, p) => n + p.need, 0));

export function patchMolds(root, st, ctx) {
  const list = moldsOf(st.cs), sc = st.sc, at = root.querySelector('.hm-squares'), host = root.querySelector('.hm-host');
  const shown = st.group && st.group !== 'all' ? [] : list, open = list.find((m) => m.id === sc.mold) || null;
  prop(at, 'hidden', !shown.length);
  if (sc.mold && !open) sc.mold = null;
  rows(at, shown, {
    key: (m) => m.id, build: () => element(ctx.doc, square),
    patch: (b, m) => {
      const pct = Math.floor(fillOf(m) * 100), name = t(m.unopened ? 'bag.mold_sealed' : 'bag.mold_filled', { pct });
      attr(b, 'data-mold', m.id); attr(b, 'title', name); attr(b, 'aria-label', name); attr(b, 'aria-expanded', String(m === open));
      cls(b, 'is-sel', m === open); cls(b, 'is-shut', !!m.unopened); cls(b, 'is-full', pct >= 100);
      style(b.querySelector('.hm-fill > i'), 'width', pct + '%');
    },
  });
  prop(host, 'hidden', !open);
  /* the parts say their type (partTypeOf) while there are molds to fill */
  if ((list.length || forgeOpen(st.cs)) && !panel.body) panel.load(() => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
  if (!open) return shown.length;
  if (!panel.body) { const p = host.querySelector('.hh-empty'); if (p) p.textContent = panel.words(); return shown.length; }
  panel.body.patchMoldPanel(host, st, ctx, open);
  return shown.length;
}

export function actMold(st, action, el, repaint, send) {
  const sc = st.sc;
  if (action === 'mold-open' || action === 'mold-close') {
    const id = el.getAttribute('data-mold');
    if (!sc.pending) { Object.assign(sc, { mold: action === 'mold-open' && sc.mold !== id ? id : null, moldAll: false, scroll: false, menu: null, slot: null, cache: null, piece: null, worn: null, msg: '', msgAt: null }); repaint(); }
    return true;
  }
  return panel.body ? panel.body.actMoldPanel(st, action, el, repaint, send) : true;
}
