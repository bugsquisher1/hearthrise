// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-door.js — THE NEW HUD'S DOOR (?ui=iron): its code (./iron-hud.js) comes only to a page that draws it, so no player
// with the switch off carries a byte of it (tools/build-site.mjs SITE-10).
//
// boot.js waits for loadIronHud before it mounts the game, at the start and when the skin changes under the page, so a widget is drawn once and
// whole. Every widget with a new form asks ironHud(doc): the pieces, or null, and null is today's HUD.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../../render/ui-skin.js';
import { lateImport } from '../../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./iron-hud.js', import.meta.url).href + new URL(import.meta.url).search;
const LOOK_MS = 3000;
/** @type {typeof import('./iron-hud.js') | null} */
let body = null;

/** Resolves once `doc` has what its skin draws; rejects when the file was lost (utils/late-import.js: ask again). */
export const loadIronHud = (doc) => (body || !uiIron(doc) ? Promise.resolve() : lateImport(BODY_URL).then((m) => { body = m; }));

/** The new HUD's pieces while `doc` draws the new interface, else null. */
export const ironHud = (doc) => (uiIron(doc) ? body : null);

/** A look every few seconds, while the new interface draws and the page is seen, at what no envelope says: a Slayer title ready to claim (./iron-slayer.js). */
export function mountIronWatch(win, account, alerts) {
  const every = win.setInterval(() => { const hud = win.document.hidden ? null : ironHud(win.document); if (hud) hud.watchTitles(account, alerts); }, LOOK_MS);
  return { destroy() { win.clearInterval(every); } };
}

/** The pieces for a widget already drawn in the new form, whatever the page's skin has become since: it is patched as it stands until it is mounted again. */
export const drawnHud = () => body;
