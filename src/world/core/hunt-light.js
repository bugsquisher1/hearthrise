// ════════════════════════════════════════════════════════════════════════
// src/world/core/hunt-light.js — A HUNTING GROUND'S LIGHT AS HARD PIXELS (display only; rows: src/data/world/hunt-light.js).
//
// PURE. The canvas backend asks three things:
//   lightOf(map)            the ground's row, or null (no row: the map's light kind, the outdoor vignette)
//   rimSpans(w, h, cx, cy, rim)  the palette-banded vignette as row spans [x, y, w, n] in mask px, densest band last
//   veilDensity(X, Y, W, H, veil)  how many of 16 px of --world-void cover world art px (X, Y) past a W x H px map
//   rockRuns(map, materials)  the deep rock (wall cells with no floor beside them) the light's pools stop at
// Nothing here reads a server value; every client draws the same ground.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_LIGHT, EDGE_VEIL } from '../../data/world/hunt-light.js';

/** The light row of compiled `map` (a hunt), or null. */
export function lightOf(map, rows = HUNT_LIGHT) {
  return (map && map.kind === 'hunt' && rows[map.id]) || null;
}

/**
 * The rim as horizontal spans over a `w` x `h` mask whose World middle is (cx, cy) and half-size (hw, hh): for each band
 * k, every px whose elliptic distance from the middle is at least rim.at[k] gets density rim.n[k]. Bands come in order
 * (outermost last), so painting them in turn leaves each px its outermost band's density.
 * @returns {number[][]} [x, y, w, n]
 */
export function rimSpans(w, h, cx, cy, hw, hh, rim) {
  const out = [];
  if (!rim || !(hw > 0) || !(hh > 0)) return out;
  for (let k = 0; k < rim.at.length; k++) {
    const a = rim.at[k], n = rim.n[k];
    for (let y = 0; y < h; y++) {
      const dy = (y + 0.5 - cy) / hh, q = a * a - dy * dy;
      if (q <= 0) { out.push([0, y, w, n]); continue; }
      const half = Math.sqrt(q) * hw, x0 = Math.max(0, Math.ceil(cx - half)), x1 = Math.min(w, Math.floor(cx + half));
      if (x1 <= x0) { out.push([0, y, w, n]); continue; }
      if (x0 > 0) out.push([0, y, x0, n]);
      if (x1 < w) out.push([x1, y, w - x1, n]);
    }
  }
  return out;
}

/* a small integer hash: the same ragged edge on every client */
function hash2(a, b) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** One side's distance (art px) past the edge, pulled in by a ragged run: `along` names where on the edge, `side` which edge. */
function past(d, along, side, v) {
  return d <= 0 ? 0 : d + (hash2(Math.floor(along / v.run), side) % (v.rag + 1));
}

/**
 * The --world-void density (0..veil.cap of 16) over world art px (X, Y) for a map `W` x `H` art px. Inside the map: 0.
 * Past it the density climbs (squared) with the distance past the nearer edge plus that edge's ragged run, to veil.cap
 * (solid) at veil.tiles tiles (T art px each); the canvas draws no ground past that, so no band of the edge repeats.
 */
export function veilDensity(X, Y, W, H, T, veil = EDGE_VEIL) {
  const dx = X < 0 ? -X : X >= W ? X - W + 1 : 0, dy = Y < 0 ? -Y : Y >= H ? Y - H + 1 : 0;
  if (!dx && !dy) return 0;
  const d = Math.max(past(dx, Y, X < 0 ? 1 : 2, veil), past(dy, X, Y < 0 ? 3 : 4, veil));
  const q = Math.min(1, d / (veil.tiles * T));
  return Math.min(veil.cap, Math.round(veil.cap * q * q));   // slow at the edge (the first tile carries the ground on), solid at the end
}

/**
 * The deep rock of compiled `map`: runs [x, y, w] (tiles) of wall cells (materials[ground].wall) with no open cell within
 * one tile. The light's pools are cut there, so a torch never rings the black above a wall.
 */
export function rockRuns(map, materials) {
  const out = [], w = map.w, h = map.h;
  const open = (x, y) => x >= 0 && y >= 0 && x < w && y < h && map.mask[y * w + x] === 0;
  const deep = (x, y) => {
    const m = materials[map.ground[y * w + x]];
    if (!m || !m.wall) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (open(x + dx, y + dy)) return false;
    return true;
  };
  for (let y = 0; y < h; y++) {
    let x0 = -1;
    for (let x = 0; x <= w; x++) {
      const on = x < w && deep(x, y);
      if (on && x0 < 0) x0 = x;
      if (!on && x0 >= 0) { out.push([x0, y, x - x0]); x0 = -1; }
    }
  }
  return out;
}


