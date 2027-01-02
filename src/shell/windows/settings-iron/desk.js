// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/desk.js — DESKTOP NOTIFICATIONS' SWITCH (?ui=iron): this device's pick, and the browser's leave to show them.
//
// The press that turns it on asks the browser. It stands on only while both say yes: a browser that blocks them says so under the row.
// Showing them is ../../desk-news.js.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { ROWS } from '../../../data/settings-iron.js';
import { write } from '../../settings-model.js';
import { visible } from '../../settings-shown.js';
import { attr, text } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { rowHtml } from './control.js';

const leaveOf = (ctx) => (ctx.doc.defaultView.Notification || { permission: 'denied' }).permission;

export const deskHtml = (ctx) => (visible(ctx, ROWS['alert.desk']) ? rowHtml(ROWS['alert.desk'], { told: true }) + '<p class="si-said" data-desk role="status"></p>' : '');

/** The switch as the browser lets it stand (patchRows has drawn the device's pick). */
export function patchDesk(page, ctx) {
  const b = page.querySelector('[data-sid="alert.desk"]'), said = page.querySelector('[data-desk]');
  if (!b || leaveOf(ctx) === 'granted') { if (said) text(said, ''); return; }
  attr(b, 'aria-checked', 'false');
  if (said) text(said, leaveOf(ctx) === 'denied' ? t('setwin.desk_no') : '');
}

/** The press, when `r` is that switch: turned on, the browser is asked first. */
export function actDesk(ctx, r, on, repaint) {
  if (r.id !== 'alert.desk' || !on || leaveOf(ctx) === 'granted') return false;
  const ask = ctx.doc.defaultView.Notification.requestPermission();
  if (ask && ask.then) ask.then((said) => { if (said === 'granted') write(ctx, r, true); repaint(); }, repaint);
  return true;
}
