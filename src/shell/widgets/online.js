// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/online.js — "14 PLAYERS ONLINE": EVERY PLAYER THE SERVER COUNTS, AND WHAT THEIR HEROES ARE DOING.
//
// Tracker r16; Tyler 2026-11-18. One short line, the players the server answered (ctx.account.social.online,
// src/social/players-online.js; OP-1, 12-targets 20): the accounts of every hero playing in a browser plus every hero still active
// with the game closed. On hover or keyboard focus, those heroes ("Heroes 13") and the server's lines by activity ("Hunting 3", "Feeding
// the Hearth 1", "In town 9"), which add up to them; a line at 0 is left out. A dash and no lines while there is no fresh answer. Built once; the display tick
// patches it in place.
// ════════════════════════════════════════════════════════════════════════
import { text, rows, element } from '../../render/paint.js';
import { onlineWords, onlineShort, onlineLines } from '../../social/players-online.js';
import { uiIron } from '../../render/ui-skin.js';

/** The skeleton (built once): the dot, the total, and the lines the hover shows. */
export function renderOnline() {
  return '<p class="hs-online" role="status" aria-live="off" tabindex="0"><span class="hs-online-dot" aria-hidden="true"></span>'
    + '<span class="hs-online-n"></span><span class="hs-online-by"></span></p>';
}

renderOnline.patch = function patchOnline(el, ctx) {
  const s = ctx.account && ctx.account.social;
  const o = s && s.online;
  const lines = onlineLines(o ? o.by : null);
  const n = o ? o.shown() : null;
  /* under the switch the line is short (it shares the line over the dock with the zoom); the whole words stay its name */
  text(el.querySelector('.hs-online-n'), uiIron(ctx.doc) ? onlineShort(n) : onlineWords(n));
  const p = el.querySelector('.hs-online');
  if (p && uiIron(ctx.doc) && p.getAttribute('aria-label') !== onlineWords(n)) p.setAttribute('aria-label', onlineWords(n));
  /* under the switch the line (its dot too) stands only once the server has a count */
  if (p && uiIron(ctx.doc) && p.hidden !== !onlineShort(n)) p.hidden = !onlineShort(n);
  rows(el.querySelector('.hs-online-by'), lines, {
    key: (l) => l.id,
    build: () => element(ctx.doc, '<span class="hs-online-line"></span>'),
    patch: (row, l) => text(row, l.text),
  });
};
