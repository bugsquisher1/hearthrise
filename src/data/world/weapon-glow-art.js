// src/data/world/weapon-glow-art.js — HOW A WEAPON GLOW IS DRAWN (GL-1, 12-targets 9.5a; the tiers and prices are src/data/hall-works.js WEAPON_GLOW).
//
// A glow is a 1 px ring around the weapon's own silhouette, on the sprite's own grid, scaled with it (integer scales only, no blur, no
// alpha). It pulses in 2 frames: the ring alone, then the ring and a second, dimmer ring one pixel further out. Both colours are palette
// entries (PALETTE_RGB.weaponGlow, src/data/world/palette.js). Rings are drawn only on empty pixels, so the glow never paints over the hero.
//
// WHICH PIXELS ARE THE WEAPON. The weapon key: `<sprite>_weapon` in the `hunt-weapons` set (src/data/world/atlas-sets.js WEAPON_SETS), the hero
// sheet frame for frame with the weapon the hero holds painted WEAPON_KEY (src/data/outfits.js), authored per outfit and facing in
// tools/world-art/weapon-masks.mjs. The glow reads that and nothing else: no colour or thinness is guessed at runtime. A weapon drawn behind
// the body has no key pixels in that frame and so no ring; an outfit with no `_weapon` sprite (the faction looks) draws no glow.
import { WEAPON_KEY } from '../outfits.js';

/** GL-1 sample: the dev flag's tiers (the gold tiers' `color`), `?glow=ember|steel` on a local host only. */
export const GLOW_DEV_TIERS = Object.freeze(['ember', 'steel']);
/** One pulse phase, ms (2.5 pulses a second: the idle clip's own pace, 5 fps over 2 frames). */
export const GLOW_PULSE_MS = 400;

/** The dev flag: a GL-1 tier from `?glow=` on a local host, else null. Nothing a player sees reads it. PURE. */
export function devGlowTier(search, host) {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(host || ''))) return null;
  let v = null;
  try { v = new URLSearchParams(String(search || '')).get('glow'); } catch (e) { return null; }
  return GLOW_DEV_TIERS.includes(v) ? v : null;
}

const W4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * The weapon's pixels in one frame, from its key frame: a Uint8Array of w*h, 1 = weapon. PURE over RGBA.
 * @param {Uint8ClampedArray|number[]} kpx  the key frame's RGBA (the `_weapon` sheet's cell)
 */
export function weaponPixels(kpx, w, h) {
  const out = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    if (kpx[4 * p + 3] < 128) continue;
    if (kpx[4 * p] === WEAPON_KEY[0] && kpx[4 * p + 1] === WEAPON_KEY[1] && kpx[4 * p + 2] === WEAPON_KEY[2]) out[p] = 1;
  }
  return out;
}

/**
 * The glow's two rings around a weapon mask: Uint8Array of w*h, 1 = inner ring, 2 = outer (dim) ring. Only on empty pixels. PURE.
 */
export function glowRings(px, w, h, weapon) {
  const N = w * h, out = new Uint8Array(N);
  const empty = (p) => px[4 * p + 3] < 128;
  const near = (p, pick) => {
    const x = p % w, y = (p / w) | 0;
    for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && pick(Y * w + X)) return true; }
    return false;
  };
  for (let p = 0; p < N; p++) if (empty(p) && near(p, (q) => weapon[q] === 1)) out[p] = 1;
  for (let p = 0; p < N; p++) if (empty(p) && !out[p] && near(p, (q) => out[q] === 1)) out[p] = 2;
  return out;
}
