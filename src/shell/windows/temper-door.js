// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/temper-door.js — THE TEMPER SECTION'S DOOR, UNDER THE SHOP'S SERVICES (lane/boot-path-cut, the town's boot path, SITE-10).
//
// Temper (./temper-pane.js and its intents) loads the first time the Services tab is drawn while the server sends the `temper_steps`
// section, so a first town never carries it. While the section is null its place is hidden, as the section itself was; until the section
// has come its place says so (../body-loader.js, asked again after a lost fetch). Same names and arguments as temper-pane.js's; every
// number, gate and press is the section's own.
// ════════════════════════════════════════════════════════════════════════
import { prop, text } from '../../render/paint.js';
import { bodyLoader } from '../body-loader.js';
import { temperStepsOf } from '../../session/item-sections.js';

/* at this module's own stamp (the site build writes one on every import), so the section's imports are the page's own instances */
const temper = bodyLoader(new URL('./temper-pane.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

/** The section's place inside the Services tab (services.js), hidden until the server sends `temper_steps`. */
export const temperPaneHtml = () => '<div class="hw-temper-host" hidden><p class="hh-empty is-on" role="status"></p></div>';

/** The section (temper-pane.js patchTemperPane), once it has come; asked for while the server sends `temper_steps`. */
export function patchTemperPane(root, ctx) {
  const el = root.querySelector('.hw-temper-host');
  const on = temperStepsOf(ctx.character) !== null;
  prop(el, 'hidden', !on);
  if (!on) return;
  if (!temper.body) {
    text(el.firstElementChild, temper.words());
    temper.load(() => { if (typeof ctx.refresh === 'function') ctx.refresh('shop'); });
    return;
  }
  if (!el.hasAttribute('data-panel')) { el.innerHTML = temper.body.temperPaneHtml(); el.setAttribute('data-panel', ''); }
  temper.body.patchTemperPane(root, ctx);
}

/** The section's press (temper-pane.js actTemperPane); its buttons are drawn only once it has come. */
export function actTemperPane(ctx, body, action, ev, el) {
  return temper.body ? temper.body.actTemperPane(ctx, body, action, ev, el) : false;
}
