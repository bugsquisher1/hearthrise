// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/farm.js — THE FARM'S DOOR (lane/set-reds-1202c, the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `farm`) and this small door ship to everyone; the Farm itself (./farm-body.js, with
// ./farm-tend.js and the farm's intents) loads the first time the window opens (../body-loader.js), so a player who never opens it
// never fetches it and the town's boot path does not carry it. The Book's pattern (./wiki.js); its styles are windows.css's, already
// on the page. Until it has come the door says so: nothing is drawn that would have to be taken back.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { text } from '../../render/paint.js';
import { bodyLoader } from '../body-loader.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one, and every page would fetch the
   Farm. At this module's own stamp (the site build writes one on every import), so the body's imports are the page's own instances. */
const door = bodyLoader(new URL('./farm-body.js', import.meta.url).href + new URL(import.meta.url).search, 'farm.loading');

const hostOf = (el) => el.querySelector('[data-farm-door]');

/** The door: one host the Farm is built into once it has loaded, saying so until then. */
export function renderFarm() {
  return '<div data-farm-door><p class="hh-empty is-on">' + esc(door.words()) + '</p></div>';
}

renderFarm.patch = function patchFarm(el, ctx) {
  const host = hostOf(el);
  if (!host) return;
  if (!door.body) {
    text(host.querySelector('p'), door.words());
    door.load(() => { if (el.isConnected) renderFarm.patch(el, ctx); });
    return;
  }
  /* built once per opening, as the Farm always was */
  if (!host.hasAttribute('data-farm-built')) { host.innerHTML = door.body.renderFarm(ctx); host.setAttribute('data-farm-built', ''); }
  door.body.renderFarm.patch(el, ctx);
};

renderFarm.act = function actFarm(ctx, el, action, ev, target) {
  const host = hostOf(el);
  return door.body && host && host.hasAttribute('data-farm-built') ? door.body.renderFarm.act(ctx, el, action, ev, target) : false;
};
/* fetched behind the town under the new interface (../renderers.js warmWindows) */
renderFarm.warm = () => door.load();
renderFarm.owed = door.owed;
/* the pointer over a bed or a seed (./farm-iron.js, under the new interface; today's Farm answers a click and a change) */
renderFarm.events = Object.freeze(['mouseover', 'mouseout']);
