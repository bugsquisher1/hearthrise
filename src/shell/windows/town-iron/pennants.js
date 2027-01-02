// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/pennants.js — THE GREAT HEARTH'S FOUR PENNANTS (?ui=iron; owner 2027-01-01: one Great Hearth in place of three windows).
//
// The fire, the Hearth Chest, the Tavern and Town Projects hang over one counter. The fire is ../hearth.js, the other three ../havora/index.js; each
// opens as a page of the other (src/data/shell-windows.js `pageOf`), so the window never moves and its X closes it whole.
//   hangPennants(root)               over the counter, once a root
//   patchPennants(root, ctx, at)     which hang, which is open, what waits behind one
//   pressPennant(ctx, id)            opens that page
// ════════════════════════════════════════════════════════════════════════
import { attr, prop, cls } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { towerOf } from '../../../session/tower-sections.js';
import { flameOf } from '../../../session/flame-sections.js';
import { phoneLook } from '../../../render/phone-look.js';
import { pathShows } from '../../../session/path-sections.js';
import { readyOf } from '../../ready-marks.js';
import { pennant, pennantPole } from './havora-scene.js';
import { drawFor } from './brush.js';
import '../../../data/text/late/estate.js';

const TABS = Object.freeze(['hearth', 'chest', 'round', 'works']);

export function hangPennants(root) {
  drawFor(root.ownerDocument);
  root.querySelector('.ti-counter').insertAdjacentHTML('afterbegin', '<div class="ti-flags" role="tablist"><i></i>' + TABS.map((id) => '<button type="button" role="tab" class="ti-flag" data-hs-act="tab" data-tab="' + id + '"><i></i><i></i><b>' + esc(t('estate.tab_' + id)) + '</b><em aria-hidden="true">!</em></button>').join('') + '</div>');
  root.querySelector('.ti-flags > i').appendChild(pennantPole());
  for (const f of root.querySelectorAll('.ti-flag')) f.querySelectorAll('i').forEach((i, n) => i.appendChild(pennant(n === 1)));
}

export function patchPennants(root, ctx, at) {
  const shown = pathShows(ctx.peers(), ctx.account), chest = !phoneLook(ctx.doc) && !!towerOf(ctx.character) && shown('tower'), keys = chest && at !== 'chest' && readyOf(ctx).some((r) => r.id === 'keys');
  for (const f of root.querySelectorAll('.ti-flag')) {
    const id = f.getAttribute('data-tab');
    attr(f, 'aria-selected', String(id === at));
    if (id === 'chest') { prop(f, 'hidden', !chest); cls(f, 'is-ready', keys); }
  }
}

/** The page behind pennant `id`: the fire's own window while the server sends its fire, else Havora's view of it. */
export const pressPennant = (ctx, id) => (id === 'hearth' && flameOf(ctx.character) ? ctx.wm.openTab('hearth', 'fire') : ctx.wm.openTab('havora', id));
