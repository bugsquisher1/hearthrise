// src/data/world/weapon-glow-art.js — HOW A WEAPON GLOW IS DRAWN (GL-1, 12-targets 9.5a; the tiers and prices are src/data/hall-works.js WEAPON_GLOW).
//
// A glow is a 1 px ring around the weapon's own silhouette, on the sprite's own grid, scaled with it (integer scales only, no blur, no
// alpha). It pulses in 2 frames: the ring alone, then the ring and a second, dimmer ring one pixel further out. Both colours are palette
// entries (PALETTE_RGB.weaponGlow, src/data/world/palette.js). Rings are drawn only on empty pixels, so the glow never paints over the hero.
//
// WHICH PIXELS ARE THE WEAPON. The hero sheets carry no weapon key yet, so a weapon is found in each frame as the THIN part of the
// silhouette (what an opening of GLOW_FIND.open px removes: a blade, a bow limb, a staff) in the outfit's weapon materials, grown
// GLOW_FIND.grow px back along those materials (the hilt, the orb), and the weapon's own black outline with it. A row per outfit: its
// weapon's palette colours and, where the outfit's boots share them, the lowest frame row a weapon can sit on. SAMPLE: the three weapon
// families (sword, bow, staff). An outfit with no row draws no glow.
export const GLOW_FIND = Object.freeze({ open: 2, grow: 3, outline: '#0b0a0c' });

/** GL-1 sample: the dev flag's tiers (the gold tiers' `color`), `?glow=ember|steel` on a local host only. */
export const GLOW_DEV_TIERS = Object.freeze(['ember', 'steel']);
/** One pulse phase, ms (2.5 pulses a second: the idle clip's own pace, 5 fps over 2 frames). */
export const GLOW_PULSE_MS = 400;

const STEEL = ['#3a4652', '#5c6c7a', '#8a9aa8', '#c4ccd2'];
const IRON = ['#2c2e33', '#4a4d54', '#6e727a', '#969aa1'];
const EARTH = ['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440', '#a88457', '#c49a5c'];
const BRONZE = ['#4a2e18', '#7a4f26', '#a8743a', '#cfa25c'];
const STONE = ['#3a3a3e', '#4f4e52', '#6a6865', '#8a867d', '#aaa49a'];
const MITHRIL = ['#2e4a52', '#4f7a80', '#86b4b4', '#c8e6e0'];
const FROST = ['#4fa8e8', '#a8e4ff'];

export const WEAPON_SILHOUETTE = Object.freeze({
  outfit_knight: Object.freeze({ family: 'sword', colors: Object.freeze([...STEEL, ...IRON]), floor: 52 }),
  outfit_ranger: Object.freeze({ family: 'bow', colors: Object.freeze([...EARTH, ...BRONZE, ...STEEL, ...STONE]), floor: 49 }),
  outfit_druid: Object.freeze({ family: 'staff', colors: Object.freeze([...EARTH, ...BRONZE]), floor: 52 }),
  outfit_sorcerer: Object.freeze({ family: 'wand', colors: Object.freeze([...EARTH, ...MITHRIL, ...FROST]), floor: 64 }),
});

/** The dev flag: a GL-1 tier from `?glow=` on a local host, else null. Nothing a player sees reads it. PURE. */
export function devGlowTier(search, host) {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(host || ''))) return null;
  let v = null;
  try { v = new URLSearchParams(String(search || '')).get('glow'); } catch (e) { return null; }
  return GLOW_DEV_TIERS.includes(v) ? v : null;
}

const hexInt = (h) => parseInt(String(h).slice(1), 16);
const W4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * The weapon's pixels in one frame: a Uint8Array of w*h, 1 = weapon (its outline included). PURE over RGBA.
 * @param {Uint8ClampedArray|number[]} px  the frame's RGBA
 */
export function weaponPixels(px, w, h, row, find = GLOW_FIND) {
  const N = w * h, solid = new Uint8Array(N), metal = new Uint8Array(N), line = new Uint8Array(N);
  const want = new Set(row.colors.map(hexInt)), black = hexInt(find.outline);
  for (let p = 0; p < N; p++) {
    if (px[4 * p + 3] < 128) continue;
    solid[p] = 1;
    const c = (px[4 * p] << 16) | (px[4 * p + 1] << 8) | px[4 * p + 2];
    if (want.has(c) && ((p / w) | 0) <= row.floor) metal[p] = 1;
    if (c === black) line[p] = 1;
  }
  const R = find.open, R2 = R * R + 1;
  const morph = (src, erode) => {
    const o = new Uint8Array(N);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = erode ? 1 : 0;
      for (let dy = -R; dy <= R && v === (erode ? 1 : 0); dy++) for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dy * dy > R2) continue;
        const X = x + dx, Y = y + dy, s = X < 0 || Y < 0 || X >= w || Y >= h ? 0 : src[Y * w + X];
        if (erode && !s) { v = 0; break; }
        if (!erode && s) { v = 1; break; }
      }
      o[y * w + x] = v;
    }
    return o;
  };
  const body = morph(morph(solid, true), false);
  let wp = new Uint8Array(N);
  for (let p = 0; p < N; p++) wp[p] = metal[p] && !body[p] ? 1 : 0;
  const grow = (from, into, steps) => {
    let cur = from;
    for (let i = 0; i < steps; i++) {
      const nx = cur.slice();
      for (let p = 0; p < N; p++) {
        if (cur[p] || !into[p]) continue;
        const x = p % w, y = (p / w) | 0;
        for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && cur[Y * w + X]) { nx[p] = 1; break; } }
      }
      cur = nx;
    }
    return cur;
  };
  wp = grow(wp, metal, find.grow);
  return grow(wp, line, 1);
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
