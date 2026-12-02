// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/honor-door.js — THE LEADERBOARDS' DOOR (lane/qa10-confirm, the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `honor`) and this small door ship to everyone; the roll itself (./honor.js, with its
// session reader) loads the first time the window opens (../body-loader.js), as the Farm does (./farm.js): a player who never opens it
// never fetches it. Until it has come the door says so.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { text } from '../../render/paint.js';
import { bodyLoader } from '../body-loader.js';

/* Not a literal import() (tests/module-preload.mjs names every one, and every page would fetch it). At this module's own stamp, so the body's
   imports are the page's own instances. */
const door = bodyLoader(new URL('./honor.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const hostOf = (el) => el.querySelector('[data-honor-door]');

/** The door: one host the roll is built into once it has loaded, saying so until then. */
export function renderHonor() {
  return '<div data-honor-door><p class="hh-empty is-on">' + esc(door.words()) + '</p></div>';
}

renderHonor.patch = function patchHonorDoor(el, ctx) {
  const host = hostOf(el);
  if (!host) return;
  if (!door.body) {
    text(host.querySelector('p'), door.words());
    door.load(() => { if (el.isConnected) renderHonor.patch(el, ctx); });
    return;
  }
  if (!host.hasAttribute('data-honor-built')) { host.innerHTML = door.body.renderHonor(ctx); host.setAttribute('data-honor-built', ''); }
  door.body.renderHonor.patch(el, ctx);
};

renderHonor.act = function actHonorDoor(ctx, el, action, ev, target) {
  const host = hostOf(el);
  return door.body && host && host.hasAttribute('data-honor-built') ? door.body.renderHonor.act(ctx, el, action, ev, target) : false;
};
