// ════════════════════════════════════════════════════════════════════════
// src/shell/watch-doors.js — THE DOORS OF THE WATCHES THAT CAN COME LATE (the town's boot path, SITE-10).
//
// The shell's watchers call these once an account is made (src/app/boot.js through the game half). Each asks for its body behind one
// import(), so none of it is on the sign-in or the town stage. A sign-out before it lands mounts nothing.
//   mountSoundWatch(win, account)   ./sound-watch.js: the sound effects (Settings > Sound), the page's player src/render/sound.js and the
//                                   hunt's sound rules. Nothing can sound before the player's first gesture, and the watch is in place before
//                                   the next one; a lost file is silence
//   mountPicturesBack(doc)          ./pictures-back.js: a picture asked for while the line was down is asked for again. It is in place seconds
//                                   after the town stands, long before a line drops
//   mountTownCriers(win, account)   ./town-criers.js: the townspeople's tips in Global chat. The first is CRIER_CLOCK.firstMs after the hero
//                                   stands in town; a lost file is a quiet town
//   mountNoticeWatch(win, account)  ./notice-watch.js: what the Game Master announced, a planned shutdown's countdown above all
//   mountCalmLoops(doc)             ./calm-loops.js: the small fires' loops drawn by steps, the shell's own call. Until it lands they only cost more
//   itemMenus(ctx, root)            ./item-menu.js, on the first right-click no window took, or a finger held: the menu of an item its own window has none for (the
//                                   Shop, the Market, the Hunt Report, a link in Chat). The shell's own call, after its windows' listeners
// ════════════════════════════════════════════════════════════════════════
import { lateImport } from '../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./sound-watch.js', import.meta.url).href + new URL(import.meta.url).search;
const PICTURES_URL = new URL('./pictures-back.js', import.meta.url).href + new URL(import.meta.url).search;
const CRIERS_URL = new URL('./town-criers.js', import.meta.url).href + new URL(import.meta.url).search;
const ITEM_URL = new URL('./item-menu.js', import.meta.url).href + new URL(import.meta.url).search;
const LOOPS_URL = new URL('./calm-loops.js', import.meta.url).href + new URL(import.meta.url).search;
const NOTICES_URL = new URL('./notice-watch.js', import.meta.url).href + new URL(import.meta.url).search;

/** @returns {{ destroy(): void }} */
function behind(url, mount) {
  let watch = null, gone = false;
  lateImport(url).then((m) => { if (!gone) watch = mount(m); }, () => {});
  return { destroy() { gone = true; if (watch) watch.destroy(); } };
}

export const mountSoundWatch = (win, account) => behind(BODY_URL, (m) => m.mountSoundWatch(win, account));
export const mountPicturesBack = (doc) => behind(PICTURES_URL, (m) => m.mountPicturesBack(doc));
export const mountTownCriers = (win, account) => behind(CRIERS_URL, (m) => m.mountTownCriers(win, account));
export const mountNoticeWatch = (win, account) => behind(NOTICES_URL, (m) => m.mountNoticeWatch(win, account));
export const mountCalmLoops = (doc) => behind(LOOPS_URL, (m) => ({ destroy: m.calmLoops(doc) }));
/* these answer a held finger themselves */
const OWN_HOLD = '[data-hs-win="inventory"],[data-hs-win="storage"],[data-hs-win="all-heroes"]';
export const itemMenus = (ctx, root) => ctx.menu.attach(root, (e) => {
  const el = e.defaultPrevented ? null : e.target.closest('[data-item],[data-piece],[data-it],[data-monster],[data-hunt]');
  return el && (e.type === 'contextmenu' || !el.closest(OWN_HOLD)) ? el : null;
}, (el, at) => { lateImport(ITEM_URL).then((m) => m.openItemMenu(ctx, el, at), () => {}); return true; });
