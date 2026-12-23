// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/play-cap.js — THE PLAY CAP'S POPUP, DRAWN: the refusal, who it held back, OK. When it opens and what it says:
// ./play-cap-door.js.
// ════════════════════════════════════════════════════════════════════════
import { text, cls } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { capSaid } from './play-cap-door.js';

/** The skeleton (built once): the refusal, who it held back, OK. */
export function renderPlayCap() {
  return '<div class="hplaycap"><section class="hdeath-card">'
    + '<p class="hplaycap-words" role="alert"></p><p class="hdeath-line hplaycap-seats"></p>'
    + '<div class="hsum-actions hdeath-actions"><button type="button" class="hh-tool is-primary" data-hs-act="play-cap-ok">' + t('panes.ok') + '</button></div>'
    + '</section></div>';
}

renderPlayCap.patch = function patchPlayCap(body, ctx) {
  const said = capSaid(ctx.wm);
  text(body.querySelector('.hplaycap-words'), said.words);
  const seats = body.querySelector('.hplaycap-seats');
  text(seats, said.seats);
  cls(seats, 'is-on', !!said.seats);
};

renderPlayCap.act = function actPlayCap(ctx, body, action, ev) {
  if (ev.type !== 'click' || action !== 'play-cap-ok') return false;
  ctx.wm.close('play-cap');
  return true;
};
