// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/play-cap.js — THE PLAY CAP'S POPUP, DRAWN: the refusal, who it held back, OK, and at the free demo's end the
// full game's Steam page. When it opens and what it says:
// ./play-cap-door.js.
// ════════════════════════════════════════════════════════════════════════
import { text, cls } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { STEAM_APP_ID, isUnsetAppId } from '../../data/steam-sign-in.js';
import { capSaid } from './play-cap-door.js';

/* The free Steam demo's two ends, by the server's code: the popup's title. */
const DEMO_TITLE = Object.freeze({ demo_over: t('panes.demo_complete'), demo_closed: t('panes.demo_ended') });
/* The full game's page. The desktop app hands it to Steam or the browser (desktop/main.cjs openOutside). */
const STORE_PAGE = 'https://store.steampowered.com/app/' + STEAM_APP_ID + '/';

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
  const store = body.querySelector('.hplaycap-store'), wants = !!DEMO_TITLE[said.code] && !isUnsetAppId(STEAM_APP_ID);
  if (store && !wants) store.remove();
  else if (wants && !store) body.querySelector('.hdeath-actions').insertAdjacentHTML('afterbegin', '<button type="button" class="hh-tool hplaycap-store" data-hs-act="play-cap-store">' + t('panes.view_on_steam') + '</button>');
};

renderPlayCap.title = (ctx) => DEMO_TITLE[capSaid(ctx.wm).code] || null;

renderPlayCap.act = function actPlayCap(ctx, body, action, ev) {
  if (ev.type !== 'click') return false;
  if (action === 'play-cap-store') { window.open(STORE_PAGE, '_blank', 'noopener'); return true; }
  if (action !== 'play-cap-ok') return false;
  ctx.wm.close('play-cap');
  return true;
};
