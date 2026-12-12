// ════════════════════════════════════════════════════════════════════════
// src/shell/sound-door.js — THE SOUND EFFECTS' DOOR (Settings > Sound; the town's boot path, SITE-10).
//
//   mountSoundWatch(win, account)   the shell's watchers call this once an account is made (src/app/boot.js through the game
//                                   half). It asks for ./sound-watch.js (the watch, the page's player src/render/sound.js and
//                                   the hunt's sound rules) behind one import(), so none of it is on the sign-in or the town
//                                   stage. Nothing can sound before the player's first gesture anyway, and the watch is in place
//                                   before the next one. A sign-out before it lands mounts nothing; a lost file is silence.
// ════════════════════════════════════════════════════════════════════════
import { lateImport } from '../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./sound-watch.js', import.meta.url).href + new URL(import.meta.url).search;

/** @returns {{ destroy(): void }} */
export function mountSoundWatch(win, account) {
  let watch = null, gone = false;
  lateImport(BODY_URL).then((m) => { if (!gone) watch = m.mountSoundWatch(win, account); }, () => {});
  return { destroy() { gone = true; if (watch) watch.destroy(); } };
}
