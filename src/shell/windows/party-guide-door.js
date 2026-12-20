// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/party-guide-door.js — THE PARTY GUIDE'S PLACE IN THE PARTY WINDOW, ITS PANEL LOADED FOR A PARTY OF TWO OR MORE
// (lane/trait-reroll, 2026-12-19; tools/build-site.mjs SITE-10: a first town never carries ./party-guide.js). Nothing here reads a price.
//   guideHostHtml()                       the place, hidden
//   patchGuideHost(root, ctx, sc, size)   the panel once it has come, for a party of `size` heroes
//   actGuideHost(ctx, action, repaint, sc, el)   its press (drawn only once it has come)
// ════════════════════════════════════════════════════════════════════════
import { prop } from '../../render/paint.js';
import { bodyLoader } from '../body-loader.js';

const door = bodyLoader(new URL('./party-guide.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

export const guideHostHtml = () => '<div class="hw-guide-host" hidden></div>';

export function patchGuideHost(root, ctx, sc, size) {
  const el = root.querySelector('.hw-guide-host'), on = size > 1;
  if (on && !door.body) door.load(() => { if (typeof ctx.refresh === 'function') ctx.refresh('hunt-party'); });
  prop(el, 'hidden', !on || !door.body);
  if (!on || !door.body) return;
  if (!el.hasAttribute('data-panel')) { el.innerHTML = door.body.guideHtml(); el.setAttribute('data-panel', ''); }
  door.body.patchGuide(root, ctx, sc);
}

export const actGuideHost = (ctx, action, repaint, sc, el) => !!door.body && door.body.actGuide(ctx, action, repaint, sc, el);
