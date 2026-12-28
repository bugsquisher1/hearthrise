// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/glow.js — THE WEAPON GLOW ROW'S DOOR (a section of the Character window's Outfit tab; lane/gl3-glow-client,
//   12-targets 9.5a, 11-build-audit GL-3).
//
// This small door ships with the window; the row and the tiers' names (./glow-body.js, with src/data/hall-works.js) load the first
// time the server sends the hero's `weapon_glow` section, so the town's boot path does not carry them (tools/build-site.mjs SITE-10;
// src/shell/windows/house-works.js's pattern). Until the body has come the row stays hidden: nothing is drawn that would be taken back.
// ════════════════════════════════════════════════════════════════════════
import { prop } from '../../../render/paint.js';
import { lateImport } from '../../../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./glow-body.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null;
let loading = null;

/** Load the row once; `then` runs once it is here. A failed fetch is asked again next time. */
export function loadGlowBody(then) {
  if (body) { if (then) then(); return Promise.resolve(body); }
  if (!loading) loading = lateImport(BODY_URL).then((m) => { body = m; return m; }, () => { loading = null; return null; });
  return loading.then((m) => { if (m && then) then(); return m; });
}

/** The row's place in the Outfit tab: the body builds into it. */
export const GLOW_HTML = '<section class="gw-glow" hidden></section>';

const sent = (cs) => { const w = cs && typeof cs.read === 'function' ? cs.read('weapon_glow') : null; return !!w && typeof w === 'object'; };

/** Paint the row; hidden while the server sends no section, and until the row has loaded. */
export function patchGlow(root, ctx, repaint) {
  const box = root.querySelector('.gw-glow');
  if (!box) return;
  if (body) { body.patchGlow(box, ctx, repaint); return; }
  prop(box, 'hidden', true);
  if (sent(ctx.character)) loadGlowBody(repaint);
}

/** The glow the hero in the niche wears: the one being looked at or bought, else the one equipped; null while there is none to draw. */
export function glowTried(ctx) { return body && sent(ctx.character) ? body.glowTried(ctx) : null; }

/** A press in the row (only reachable once the body drew it). True when the action was the row's. */
export function actGlow(ctx, action, el, repaint) {
  return !!body && body.actGlow(ctx, action, el, repaint);
}
