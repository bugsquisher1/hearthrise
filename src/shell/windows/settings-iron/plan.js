// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/plan.js — THE HUD PANELS ON A LITTLE SCREEN (?ui=iron): each panel where it stands, pressed to show or hide it,
// beside the same switches as a list.
//
// A press writes the HUD's own layout (hud.setVisible, the live switch's store), so the panel goes from the game's screen at once. Where each
// panel stands is src/data/settings-iron.js PLAN. A panel the server does not offer now (the live events) is in neither.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { PLAN, ROWS } from '../../../data/settings-iron.js';
import { read, write } from '../../settings-model.js';
import { visible } from '../../settings-shown.js';
import { IK } from '../../../render/iron-kit.js';
import { attr } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { keyLabel } from '../../launcher.js';
import { keyFor } from './keys.js';
import { groundHtml, paintGround } from './preview.js';

/* the panels whose name does not fit their box on the plan */
const SHORT = Object.freeze({ hud_alerts: 1, hud_online: 1, hud_chat: 1, hud_events: 1, hud_bar: 1, hud_an: 1, hud_boss: 1, hud_act: 1 });

export function planHtml(ctx, v, s) {
  const mine = s.rows.filter((id) => visible(ctx, ROWS[id]));
  const press = (id, cls, inner, more) => '<button type="button" role="switch" class="si-panel ' + cls + '" data-hs-act="panel" data-panel="' + esc(id) + '" title="' + esc(t('setwin.row_' + ROWS[id].k + '_h')) + '"' + more + '>' + inner + '</button>';
  return '<div class="si-plan"><div class="si-screen">' + groundHtml(165, 93) + mine.map((id) => {
    const [x, y, w, h] = PLAN[id], k = ROWS[id].k;
    return press(id, 'si-spot', esc(t('setwin.row_' + k + (SHORT[k] ? '_s' : ''))), ' aria-label="' + esc(t('setwin.row_' + k)) + '" style="left:' + x + 'px;' + 'top:' + y + 'px;' + 'width:' + w + 'px;' + 'height:' + h + 'px"');
  }).join('') + '</div><div class="si-panels">' + mine.map((id) => press(id, 'si-check', '<i></i>' + esc(t('setwin.row_' + ROWS[id].k)), '')).join('')
    + IK.btn(t('setwin.row_hud_open'), { act: 'open', attrs: { 'data-sid': 'ui.hudWindow', title: t('setwin.row_hud_open_h', { key: keyLabel(keyFor(ctx, 'hud')) }) } }) + '</div></div>';
}

export function patchPlan(page, ctx) {
  paintGround(page.querySelector('.si-ground'));
  for (const b of page.querySelectorAll('[data-panel]')) attr(b, 'aria-checked', String(read(ctx, ROWS[b.getAttribute('data-panel')]) === true));
}

export function actPlan(ctx, v, action, el) {
  const r = action === 'panel' ? ROWS[el.getAttribute('data-panel')] : null;
  if (!r) return false;
  v.undo = null;
  write(ctx, r, el.getAttribute('aria-checked') !== 'true');
  return true;
}
