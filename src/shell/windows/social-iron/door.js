// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/social-iron/door.js — THE DOOR TO A SOCIAL WINDOW'S NEW BODY (?ui=iron; the owner's approved social screens, 2026-12-22).
//
// Party, Friends, Clan, Leaderboards and Inspect each keep one small file every page loads. Under the new interface that file draws an empty host
// (HOST), and the body, its words and the one sheet they share come the first time the window is drawn. The switch off asks for none of them.
//   socialDoor(url)   .on(doc)  is the window drawn new?    .patch(host, redraw, run)  run(body), or its loading line until it is in
//                     .body     the module once it is in
//   ironDoor(url, sheet)  the same for windows with a sheet of their own (../small-iron/door.js)
// Each caller writes its own body's address out with import.meta.url: the site's bundler only follows an address it can read (tools/lib/site-delivery.mjs).
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../../../render/ui-skin.js';
import { text } from '../../../render/paint.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';

const SHEET = lazySheet(new URL('../../../styles/iron-social.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-social');

export const HOST = '<div class="so-host"></div>';
/** The host in a window's body, or null while the switch-off window is drawn. */
export const hostIn = (body) => { const h = body.querySelector('.so-host'); return h && h.className === 'so-host' ? h : null; };

export const socialDoor = (url) => ironDoor(url, SHEET);
export function ironDoor(url, sheet) {
  const load = bodyLoader(url, 'controls.loading', sheet);
  return {
    get body() { return load.body; },
    on: (doc) => uiIron(doc),
    patch(host, redraw, run) {
      if (load.body) run(load.body);
      else { text(host, load.words()); load.load(() => { text(host, ''); redraw(); }); }
    },
  };
}
