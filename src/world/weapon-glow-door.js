// ════════════════════════════════════════════════════════════════════════
// src/world/weapon-glow-door.js — THE WEAPON GLOW'S DOOR: THE RENDERER ASKS, THE GLOW LOADS ON NEED (GL-3; the glow itself is
//   ./weapon-glow.js, its rule src/data/world/weapon-glow-art.js).
//
// The canvas backend draws a unit's glow through this door. Nothing of the glow is on the town's boot path: the first frame that holds
// a hero with a shown glow (the tier the server says: the hero's `weapon_glow` section, a walker's look, a party seat) asks for
// ./weapon-glow.js and its art data behind one import(); until it lands, and for a frame with no glowing hero, it draws nothing. A
// failed fetch is asked again after RETRY_MS, never every frame.
//
// devGlowOf(search, host): the GL-1 sample's flag, `?glow=<tier>` on a local host only, for the hero you play. Nothing a player sees
// reads it; on any other host it is null.
// ════════════════════════════════════════════════════════════════════════
import { lateImport } from '../utils/late-import.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const BODY_URL = new URL('./weapon-glow.js', import.meta.url).href + new URL(import.meta.url).search;
const RETRY_MS = 30000;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;
const TIER = /^[a-z0-9_]{1,32}$/;

/** The dev flag: a tier from `?glow=` on a local host, else null. PURE. */
export function devGlowOf(search, host) {
  if (!LOCAL.test(String(host || ''))) return null;
  let v = null;
  try { v = new URLSearchParams(String(search || '')).get('glow'); } catch (e) { return null; }
  return typeof v === 'string' && TIER.test(v) ? v : null;
}

/**
 * @param {{doc: Document, version?: string, now?: () => number, load?: () => Promise<object>}} o
 *   load: the body's module (a test's stand-in); default src/utils/late-import.js
 */
export function createGlowDoor(o) {
  const load = o.load || (() => lateImport(BODY_URL));
  const now = o.now || (() => Date.now());
  let glow = null, pulse = 0, loading = false, failedAt = -Infinity;
  function want() {
    if (glow || loading || now() - failedAt < RETRY_MS) return;
    loading = true;
    load().then((m) => { glow = m.createWeaponGlow({ doc: o.doc, version: o.version }); pulse = m.GLOW_PULSE_MS; loading = false; },
      () => { loading = false; failedAt = now(); });
  }
  return {
    /** Has the glow (and this sprite's weapon key) settled? False while either is on its way: a paint's signature reads it. */
    ready(id) { if (!glow) { want(); return false; } return glow.ready(id); },
    /** The glow's pixels over one frame, or null (nothing yet, or none for this frame). */
    ring(id, row, image, sx, sy, w, h, g) { if (!glow) { want(); return null; } return glow.ring(id, row, image, sx, sy, w, h, g); },
    /** The pulse's phase at ms `t` (0 until the glow has loaded). */
    phase(t) { return glow && pulse > 0 ? Math.floor(t / pulse) % 2 : 0; },
    /** The browser blanked the kept glows: each is made again. */
    forget() { if (glow) glow.forget(); },
    /** Has the body loaded (a test probe). */
    loaded: () => !!glow,
  };
}
