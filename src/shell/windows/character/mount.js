// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/mount.js — THE MOUNT ROW'S DOOR (a section of the Character window's Outfit tab; ./glow.js's pattern).
//
// Hidden until the account owns a mount: the server sends no `mounts` section while the switch is off (1569-mounts.sql). The row itself
// (./mount-body.js) loads the first time there is one to pick, so the town's boot path does not carry it.
// ════════════════════════════════════════════════════════════════════════
import { prop } from '../../../render/paint.js';
import { lateImport } from '../../../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./mount-body.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null, loading = null;

/** Load the row once; `then` runs once it is here. A failed fetch is asked again next time. */
export function loadMountBody(then) {
  if (body) { if (then) then(); return Promise.resolve(body); }
  if (!loading) loading = lateImport(BODY_URL).then((m) => { body = m; return m; }, () => { loading = null; return null; });
  return loading.then((m) => { if (m && then) then(); return m; });
}

export const MOUNT_HTML = '<section class="gw-mount" hidden></section>';

const owns = (cs) => { const m = cs && typeof cs.read === 'function' ? cs.read('mounts') : null; return !!m && Array.isArray(m.owned) && m.owned.length > 0; };

/** Paint the row; hidden while the account owns no mount, and until the row has loaded. */
export function patchMount(root, ctx, repaint) {
  const box = root.querySelector('.gw-mount');
  if (!box) return;
  if (body) { body.patchMount(box, ctx); return; }
  prop(box, 'hidden', true);
  if (owns(ctx.character)) loadMountBody(repaint);
}

/** A press in the row (only reachable once the body drew it). True when the action was the row's. */
export function actMount(ctx, action, el, repaint) {
  return !!body && body.actMount(ctx, action, el, repaint);
}
