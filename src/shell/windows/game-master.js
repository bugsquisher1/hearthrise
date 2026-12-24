// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master.js — THE GAME MASTER WINDOW'S DOOR.
//
// Tyler 2026-11-05: admin tools "kind of like a game master character like tibia has specifically for me". The window's row and this
// small door ship to everyone; the window itself (game-master-body.js) and its asks load only once the server's `gm` section says this
// account is the Game Master (2027-03-13-gm-tools.sql), and its icon shows only then (launcher.js). The RPCs are the authority: a page
// that opened this by hand would be told `refused` by every one of them.
// ════════════════════════════════════════════════════════════════════════
import { gmOf } from '../../session/character-sections.js';
import { streamerOn } from '../../render/streamer.js';
import { lateImport } from '../../utils/late-import.js';
import { lazySheet } from '../lazy-sheet.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one, and everyone's page would fetch this.
   At this module's own stamp (the site build writes one on every import), so the body's own imports are the page's instances. */
const BODY_URL = new URL('./game-master-body.js', import.meta.url).href + new URL(import.meta.url).search;
const sheet = lazySheet(new URL('../../styles/game-master.css', import.meta.url).href + new URL(import.meta.url).search, 'game-master');
let body = null;
let loading = null;

function load(repaint) {
  if (!loading) loading = Promise.all([lateImport(BODY_URL), sheet()]).then(([m]) => { body = m; repaint(); }, () => { loading = null; });
  return loading;
}

export function renderGameMaster() {
  /* never in a session recording: names, reports, and the key an authenticator is set up with */
  return '<div class="gm ph-no-capture" data-gm-root></div>';
}

renderGameMaster.patch = function patchGameMaster(el, ctx) {
  if (!gmOf(ctx.character)) return;
  if (streamerOn()) { el.innerHTML = renderGameMaster(); return; }   // play-prefs.js closes the window too
  if (!body) { load(() => { if (el.isConnected) renderGameMaster.patch(el, ctx); }); return; }
  body.patchBody(el, ctx);
};

renderGameMaster.act = function actGameMaster(ctx, el, action, ev, t) {
  return body && gmOf(ctx.character) && !streamerOn() ? body.actBody(ctx, el, action, ev, t) : false;
};

/* A code's sixth digit is its press (game-master-lock.js). */
renderGameMaster.events = ['input'];
