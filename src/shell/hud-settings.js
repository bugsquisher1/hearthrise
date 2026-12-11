// The HUD settings window body (src/shell/hud.js keeps the layout model; this file only renders and acts on its list).
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';

/** The `hud` window's body: one line per widget (show, opacity, Put back once it is moved) and Reset layout. */
export function renderHudSettings(ctx) {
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
  /* A row behind a server switch (its `section`, e.g. the live events) is listed only while the server sends that section:
     switched off, its widget is nowhere, its settings line included. */
  const cs = ctx.character;
  const listed = (row) => !row.section || (!!cs && typeof cs.read === 'function' && cs.read(row.section) != null);
  return '<p class="hs-note">' + esc(t('hud.hudset_note') + move) + '</p>'
    + '<ul class="hs-hudset">' + hud.rows().filter(listed).map(line).join('') + '</ul>'
    + '<div class="hs-foot"><button type="button" class="hh-tool" data-hs-wreset>' + esc(t('hud.hudset_reset')) + '</button></div>';
}

/* Put back: one moved widget at its own place again, and this list redrawn without its button. */
renderHudSettings.act = function actHudSettings(ctx, body, action, ev, el) {
  if (action !== 'put-back' || ev.type !== 'click') return;
  if (ctx.hud.putBack(el.getAttribute('data-wid'))) ctx.refresh('hud');
};
