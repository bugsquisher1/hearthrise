// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/social-iron/door.js — THE DOOR TO A SOCIAL WINDOW'S NEW BODY (?ui=iron; the owner's approved social screens, 2026-12-22).
//
// Party, Friends, Clan, Leaderboards and Inspect each keep one small file every page loads. Under the new interface that file draws an empty host
// (HOST), and the body, its words and the one sheet they share come the first time the window is drawn. The switch off asks for none of them.
//   socialDoor('friends-iron.js')   .on(doc)  is the window drawn new?    .patch(host, redraw, run)  run(body), or its loading line until it is in
//                                   .body     the module once it is in
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../../../render/ui-skin.js';
import { text } from '../../../render/paint.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';

const HERE = new URL(import.meta.url);
const at = (file) => new URL(file, HERE).href + HERE.search;
const SHEET = lazySheet(at('../../../styles/iron-social.css'), 'iron-social');

export const HOST = '<div class="so-host"></div>';
/** The host in a window's body, or null while the switch-off window is drawn. */
export const hostIn = (body) => body.querySelector('.so-host');

export function socialDoor(file) {
  const load = bodyLoader(at('../' + file), 'controls.loading', SHEET);
  return {
    get body() { return load.body; },
    on: (doc) => uiIron(doc),
    patch(host, redraw, run) {
      if (load.body) run(load.body);
      else { text(host, load.words()); load.load(() => { text(host, ''); redraw(); }); }
    },
  };
}
