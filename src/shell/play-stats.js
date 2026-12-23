// ════════════════════════════════════════════════════════════════════════
// src/shell/play-stats.js — THE FRAME RATE AND PING, IN THE SCREEN'S CORNER (Settings, Show FPS and Ping; this device's own pick, ?ui=iron).
//
// FPS counts the frames the World drew in the last second (src/render/device-prefs.js DRAWN), so it shows what the Frame Rate Limit does.
// Ping is the round trip of one empty message on the live line (src/social/realtime.js ping), asked every PING_MS while it shows.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/setwin.js';
import { DRAWN, devicePref } from '../render/device-prefs.js';
import { uiIron } from '../render/ui-skin.js';
import { text } from '../render/paint.js';
import { t } from '../render/player-text.js';

const PING_MS = 10000;
let el = null, timer = 0, ctxNow = null, ping = null, askedAt = -Infinity, was = 0, wasAt = 0;

function step() {
  const win = ctxNow.doc.defaultView, now = win.performance.now(), fps = wasAt && now > wasAt ? Math.round((DRAWN.frames - was) * 1000 / (now - wasAt)) : null;
  was = DRAWN.frames; wasAt = now;
  if (now - askedAt >= PING_MS) {
    askedAt = now;
    const social = ctxNow.account && ctxNow.account.social;
    if (!(social && typeof social.ping === 'function' && social.ping((ms) => { if (Number.isFinite(ms)) ping = ms; }))) ping = null;
  }
  text(el.firstChild, fps === null ? '' : t('setwin.st_fps', { n: fps }));
  text(el.lastChild, ping === null ? t('setwin.st_ping_none') : t('setwin.st_ping', { n: Math.round(ping) }));
}

export function applyStats(ctx) {
  ctxNow = ctx;
  const on = devicePref('stats') === 'on' && uiIron(ctx.doc);
  if (on === !!el) return;
  if (!on) { clearStats(); return; }
  el = ctx.doc.createElement('div');
  el.className = 'si-stats';
  el.innerHTML = '<span></span><span></span>';
  ctx.doc.body.appendChild(el);
  was = DRAWN.frames; wasAt = 0; ping = null; askedAt = -Infinity;
  timer = ctx.doc.defaultView.setInterval(step, 1000);
  step();
}

export function clearStats() {
  if (!el) return;
  el.ownerDocument.defaultView.clearInterval(timer);
  el.remove();
  el = null;
}
