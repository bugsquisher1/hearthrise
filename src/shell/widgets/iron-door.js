// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-door.js — THE NEW HUD'S DOOR (?ui=iron): its code (./iron-hud.js) comes only to a page that draws it, so no player
// with the switch off carries a byte of it (tools/build-site.mjs SITE-10).
//
// boot.js waits for loadIronHud before it mounts the game, at the start and when the skin changes under the page, so a widget is drawn once and
// whole. Every widget with a new form asks ironHud(doc): the pieces, or null, and null is today's HUD.
// ════════════════════════════════════════════════════════════════════════
import { uiIron } from '../../render/ui-skin.js';
import { phoneLook } from '../../render/phone-look.js';
import { lateImport } from '../../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./iron-hud.js', import.meta.url).href + new URL(import.meta.url).search;
const PHONE_URL = new URL('./phone-hud.js', import.meta.url).href + new URL(import.meta.url).search;   // the new phone look's own row and sheets
const LOOK_MS = 3000;
/** @type {typeof import('./iron-hud.js') | null} */
let body = null;
/** @type {typeof import('./phone-hud.js') | null} */
let phone = null;

/** Resolves once `doc` has what its skin draws; rejects when the file was lost (utils/late-import.js: ask again). */
export const loadIronHud = (doc) => Promise.all([body || !uiIron(doc) ? null : lateImport(BODY_URL).then((m) => { body = m; }),
  phone || !phoneLook(doc) ? null : lateImport(PHONE_URL).then((m) => { phone = m; })]).then(() => {});

/** What the shell holds where that look is not drawn. */
export const NO_PHONE = { patch() {}, foot: () => /** @type {DOMRect[]} */ ([]), destroy() {} };

/** The phone's HUD mounted in the shell (./phone-hud.js) while `doc` draws the new phone look, else NO_PHONE. */
export const mountPhone = (ctx, worldHud) => (phone && phoneLook(ctx.doc) ? phone.mountPhoneHud(ctx, worldHud) : NO_PHONE);

/** What the new phone look shows in place of `el`, a control it keeps out of sight until its sheet is up (./phone-hud.js standFor), else null. */
export const phoneStand = (doc, el) => (phone && phoneLook(doc) ? phone.standFor(doc, el) : null);

/** The new HUD's pieces while `doc` draws the new interface, else null. */
export const ironHud = (doc) => (uiIron(doc) ? body : null);

/** A look every few seconds, while the new interface draws and the page is seen, at a Slayer title ready to claim (./iron-slayer.js) and at a hero back in town with materials (./iron-tidy.js). */
export function mountIronWatch(win, account, alerts) {
  const every = win.setInterval(() => { const hud = win.document.hidden ? null : ironHud(win.document); if (hud) { hud.watchTitles(account, alerts); hud.tidy(account, alerts); } }, LOOK_MS);
  return { destroy() { win.clearInterval(every); } };
}

/** The pieces for a widget already drawn in the new form, whatever the page's skin has become since: it is patched as it stands until it is mounted again. */
export const drawnHud = () => body;
