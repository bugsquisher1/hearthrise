// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/control.js — ONE SETTING'S LINE (?ui=iron): its label, what it does, and its switch, slider, list or press.
//
// Built as a string once a page, then patched in place, so a slider under the player's hand is never redrawn. What a row reads and writes is
// ../../settings-model.js; its words are src/data/text/setwin.js by the row's key `k`. `say`: what the help says beyond the words (a number of
// the rules). A page of plain switches keeps its help on the hover; the rest say it under the label (`told`).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { read } from '../../settings-model.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, prop, style, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';

export const labelOf = (r) => (r.bind && r.bind.store === 'float' ? t('setwin.over', { name: t('setwin.flt_' + r.bind.type), target: t(r.bind.target === 'boss' ? 'setwin.bosses' : 'setwin.monsters') }) : t('setwin.row_' + r.k));
export const helpOf = (r, say) => (r.k ? t('setwin.row_' + r.k + '_h', say) : labelOf(r));

/** The switch alone (the combat text table puts two on a line). */
export const switchHtml = (r) => '<button type="button" role="switch" aria-checked="false" class="si-tog" data-hs-act="tog" data-sid="' + esc(r.id) + '" aria-label="' + esc(labelOf(r)) + '"><i></i></button>';

/** An action's own press: it opens another window (../settings-iron.js `open`). */
export const pressOf = (r) => (r.type === 'action' ? IK.btn(t('setwin.row_' + r.k + '_go'), { act: 'open', attrs: { 'data-sid': r.id } }) : '');

function controlHtml(r) {
  const at = 'data-hs-act="set" data-sid="' + esc(r.id) + '" aria-label="' + esc(labelOf(r)) + '"';
  if (r.type === 'toggle') return switchHtml(r);
  if (r.type === 'choice') return '<select class="si-pick" ' + at + '>' + r.options.map((o) => '<option value="' + esc(o.value) + '"' + (o.off ? ' disabled' : '') + '>' + esc(o.k ? t('setwin.row_' + o.k) : o.label) + '</option>').join('') + '</select>';
  if (r.type === 'slider') return '<span class="si-slide"><input type="range" min="' + r.options.min + '" max="' + r.options.max + '" step="' + r.options.step + '" ' + at + '><output></output></span>';
  return '';
}

/** A line: `press` stands in place of the control (an action's own); `tag` is a word after the label (a search names the page). */
export const lineHtml = (label, help, right, o = /** @type {{told?: boolean, tag?: string, id?: string, cls?: string}} */ ({})) => '<div class="si-row' + (o.told ? ' is-told' : '') + (o.cls ? ' ' + o.cls : '') + '"' + (o.id ? ' data-row="' + esc(o.id) + '"' : '')
  + (o.told || !help ? '' : ' title="' + esc(help) + '"') + '><span class="si-label">' + esc(label) + (o.tag ? ' <em>' + esc(o.tag) + '</em>' : '') + (o.told && help ? '<small>' + esc(help) + '</small>' : '') + '</span>' + right + '</div>';
export const rowHtml = (r, o = /** @type {{told?: boolean, tag?: string, press?: string, say?: object}} */ ({})) => lineHtml(labelOf(r), helpOf(r, o.say), o.press || controlHtml(r), Object.assign({ id: r.id }, o));

/** Every control under `box` as the setting stands now. `off(r)`: a control that does nothing just now (the volume with sound off). */
export function patchRows(box, ctx, rows, off) {
  for (const c of box.querySelectorAll('[data-sid]')) {
    const r = rows[c.getAttribute('data-sid')];
    if (!r || !r.bind || r.type === 'action') continue;
    const v = r.shown ? r.shown(ctx) : read(ctx, r);
    if (r.type === 'toggle') attr(c, 'aria-checked', String(v === true));
    else if (r.type === 'choice') { if (c.ownerDocument.activeElement !== c || c.value !== String(v)) prop(c, 'value', String(v)); }
    else {
      if (c.ownerDocument.activeElement !== c || Number(c.value) !== v) prop(c, 'value', String(v));
      style(c, '--si-v', String(((v - r.options.min) / (r.options.max - r.options.min)) * 100));
      text(c.nextElementSibling, v + (r.options.unit || '%'));
    }
    if (r.type !== 'toggle') prop(c, 'disabled', !!(off && off(r)));
  }
}
