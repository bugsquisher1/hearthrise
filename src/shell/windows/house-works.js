// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/house-works.js — THE HALL'S WORKS' DOOR (a section of the House window, src/shell/windows/house.js, and the
//   return card's "Built the Gate Arch", ./away.js; lane/sw3-works-client, 12-targets 9.5, 11-build-audit SW-3).
//
// Once the account holds the House deed its hall grows through works (12-targets 9.5b), each a look the town sees. The section is hidden until
// the server says the hall is whole (`hall_works.open`). This small door ships to everyone; the section and the works' names
// (./house-works-body.js, with src/data/hall-works.js) load the first time a screen needs them, so a player whose hall is not whole
// never fetches them and the town's boot path does not carry them (tools/build-site.mjs SITE-10; the talents door's pattern).
// Until it has come the section stays hidden and a name is null: nothing is drawn that would have to be taken back.
// ════════════════════════════════════════════════════════════════════════
import { prop } from '../../render/paint.js';
import { lateImport } from '../../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one, and every page would fetch the
   section. At this module's own stamp, so the body's imports are the page's own instances. */
const BODY_URL = new URL('./house-works-body.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null;
let loading = null;

/** Load the section once; `then` runs once it is here. A failed fetch is asked again next time. */
export function loadWorksBody(then) {
  if (body) { if (then) then(); return Promise.resolve(body); }
  if (!loading) loading = lateImport(BODY_URL).then((m) => { body = m; return m; }, () => { loading = null; return null; });
  return loading.then((m) => { if (m && then) then(); return m; });
}

/** The name of work `n` (from 0), or null until the section has loaded. */
export const workName = (n) => (body ? body.workName(n) : null);

/* The server's section as the town needs it before the body loads (the full reader is src/session/hall-works-sections.js, the body's):
   whether the hall is whole, the next work's price and the last work built with its time (both the server's), each null when unsaid. */
const raw = (cs) => { const w = cs && typeof cs.read === 'function' ? cs.read('hall_works') : null; return w && typeof w === 'object' ? w : null; };
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
/** The next work's price as the server quotes it, or null. */
export const nextWorkPrice = (cs) => { const w = raw(cs); return w && w.next && nat(w.next.price) ? w.next.price : null; };
/** The last work built { work, atMs } (the server's clock), or null. */
export function lastWork(cs) {
  const l = (raw(cs) || {}).last, at = l && typeof l.at === 'string' ? Date.parse(l.at) : NaN;
  return l && nat(l.work) !== null && Number.isFinite(at) ? { work: l.work, atMs: at } : null;
}

/** The section's place inside the House: the body builds into it. */
export const WORKS_HTML = '<section class="hk-works" hidden></section>';

/* the server's word that the hall is whole */
const hallWhole = (cs) => { const w = raw(cs); return !!w && w.open === true; };
/** The server's word that the works are open (the House deed held, 1228), false while unsaid. */
export const worksOpen = (cs) => hallWhole(cs);

/** Paint the works; hidden while the hall is not whole, and until the section has loaded. */
export function patchWorks(root, ctx, repaint) {
  const box = root.querySelector('.hk-works');
  if (!box) return;
  if (body) { body.patchWorks(box, ctx); return; }
  prop(box, 'hidden', true);
  if (hallWhole(ctx.character)) loadWorksBody(repaint);
}

/** A press in the section (only reachable once the body drew it). True when the action was the section's. */
export function actWorks(ctx, action, repaint) {
  return !!body && body.actWorks(ctx, action, repaint);
}
