// The HUD settings window body (src/shell/hud.js keeps the layout model; this file only renders and acts on its list).
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { smallDoor, HOST, hostIn } from './windows/small-iron/door.js';

/* the new interface's window (?ui=iron): built once and patched, so a slider keeps the hand that drags it */
const IRON = smallDoor(new URL('./windows/small-iron/layout.js', import.meta.url).href + new URL(import.meta.url).search);

/* A row behind a server switch (its `section`, e.g. the live events) is listed only while the server sends that section:
   switched off, its widget is nowhere, its settings line included. */
function rowsOf(ctx) {
  const cs = ctx.character;
  return ctx.hud.rows().filter((row) => !row.section || (!!cs && typeof cs.read === 'function' && cs.read(row.section) != null));
}

/** The `hud` window's body: one line per widget (show, opacity, Put back once it is moved) and Reset layout. */
export function renderHudSettings(ctx) {
  if (IRON.on(ctx.doc)) return HOST;
  const hud = ctx.hud;
  const line = (row) => {
    const L = hud.layoutOf(row.id);
    const pct = Math.round(L.opacity * 100);
    return '<li class="hs-hudset-row">'
      + '<label class="hs-hudset-show"><input type="checkbox" data-hs-wshow="' + esc(row.id) + '"' + (L.visible ? ' checked' : '') + (row.removable ? '' : ' disabled') + '> '
      + esc(row.label) + (row.when === 'hunt' ? ' <small>' + esc(t('hud.hudset_in_hunt')) + '</small>' : '') + '</label>'
      + '<input type="range" min="40" max="100" step="5" value="' + pct + '" data-hs-wop="' + esc(row.id) + '" aria-label="' + esc(t('hud.hudset_opacity', { name: row.label })) + '">'
      + '<span class="hs-hudset-pct">' + pct + '%</span>'
      + (hud.isMoved(row.id) ? '<button type="button" class="hh-tool hs-hudset-put" data-hs-act="put-back" data-wid="' + esc(row.id) + '" aria-label="' + esc(t('hud.hudset_put_back_label', { name: row.label })) + '">' + esc(t('hud.hudset_put_back')) + '</button>' : '')
      + '</li>';
  };
  const move = hud.sizeClass() === 'desktop' ? ' ' + t('hud.hudset_drag') : '';
  return '<p class="hs-note">' + esc(t('hud.hudset_note') + move) + '</p>'
    + '<ul class="hs-hudset">' + rowsOf(ctx).map(line).join('') + '</ul>'
    + '<div class="hs-foot"><button type="button" class="hh-tool" data-hs-wreset>' + esc(t('hud.hudset_reset')) + '</button></div>';
}

/* Put back: one moved widget at its own place again, and this list redrawn without its button. */
renderHudSettings.act = function actHudSettings(ctx, body, action, ev, el) {
  if (hostIn(body)) { if (IRON.body) IRON.body.actLayout(ctx, action, ev, el, () => patchHudSettings(body, ctx)); return; }
  if (action !== 'put-back' || ev.type !== 'click') return;
  if (ctx.hud.putBack(el.getAttribute('data-wid'))) ctx.refresh('hud');
};

function patchHudSettings(body, ctx) {
  const host = hostIn(body);
  if (host) IRON.patch(host, () => patchHudSettings(body, ctx), (m) => m.patchLayout(host, ctx, rowsOf(ctx)));
}
/* the switch-off window has no patch: it is drawn whole on a refresh, as before */
Object.defineProperty(renderHudSettings, 'patch', { get: () => (IRON.on(globalThis.document) ? patchHudSettings : undefined) });
Object.defineProperty(renderHudSettings, 'events', { get: () => (IRON.body ? ['input', 'mouseover', 'mouseout'] : []) });
