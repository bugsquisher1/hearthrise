// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/farm.js — THE FARM'S DOOR (lane/set-reds-1202c, the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `farm`) and this small door ship to everyone; the Farm itself (./farm-body.js, with
// ./farm-tend.js and the farm's intents) loads the first time the window opens, so a player who never opens it never fetches it and
// the town's boot path does not carry it. The Book's pattern (./wiki.js); its styles are windows.css's, already on the page.
// Until it has come the door says it is loading: nothing is drawn that would have to be taken back.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one, and every page would fetch the
   Farm. At this module's own stamp (the site build writes one on every import), so the body's imports are the page's own instances. */
const BODY_URL = new URL('./farm-body.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null;
let loading = null;

/* Once per page; a failed fetch is asked again at the window's next paint. */
function load(then) {
  if (!loading) loading = import(BODY_URL).then((m) => { body = m; then(); }, () => { loading = null; });
}

const hostOf = (el) => el.querySelector('[data-farm-door]');

/** The door: one host the Farm is built into once it has loaded, saying so until then. */
export function renderFarm() {
  return '<div data-farm-door><p class="hh-empty is-on">' + esc(t('farm.loading')) + '</p></div>';
}

renderFarm.patch = function patchFarm(el, ctx) {
  const host = hostOf(el);
  if (!host) return;
  if (!body) { load(() => { if (el.isConnected) renderFarm.patch(el, ctx); }); return; }
  /* built once per opening, as the Farm always was */
  if (!host.hasAttribute('data-farm-built')) { host.innerHTML = body.renderFarm(ctx); host.setAttribute('data-farm-built', ''); }
  body.renderFarm.patch(el, ctx);
};

renderFarm.act = function actFarm(ctx, el, action, ev, target) {
  const host = hostOf(el);
  return body && host && host.hasAttribute('data-farm-built') ? body.renderFarm.act(ctx, el, action, ev, target) : false;
};
