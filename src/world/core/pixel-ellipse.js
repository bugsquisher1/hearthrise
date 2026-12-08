// ════════════════════════════════════════════════════════════════════════
// src/world/core/pixel-ellipse.js — AN ELLIPSE AS HARD PIXELS (ART_DIRECTION §2, §3; lane/fx-style-audit 2026-12-07).
//
// PURE. The canvas's own ellipse() anti-aliases its edge: a soft half-alpha rim of off-palette pixels beside pixel
// heroes. Every ground ellipse the world draws (a unit's or a prop's shadow, a light pool's band, the walk mark) comes
// from here instead, as whole-pixel rows the canvas fills with fillRect, so its edge is hard and its tone is the token's.
// ════════════════════════════════════════════════════════════════════════

/**
 * A filled ellipse centred (cx, cy) with radii (rx, ry), as rows [x, y, w] of whole pixels: a pixel is in when its
 * centre is inside. An empty list for a radius under half a pixel.
 * @returns {number[][]}
 */
export function ellipseRows(cx, cy, rx, ry) {
  const out = [];
  if (!(rx >= 0.5) || !(ry >= 0.5)) return out;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry, q = 1 - dy * dy;
    if (q <= 0) continue;
    const half = rx * Math.sqrt(q), x0 = Math.round(cx - half), x1 = Math.round(cx + half);
    if (x1 > x0) out.push([x0, y, x1 - x0]);
  }
  return out;
}

/**
 * The 1 px outline of an ellipse of radii (rx, ry) round the origin, as [i, j] offsets: each pixel of the filled
 * ellipse with a 4-neighbour outside it. Drawn at any whole scale it stays a pixel ring, never a smooth stroke.
 * @returns {number[][]}
 */
export function ellipseRing(rx, ry) {
  const on = new Set();
  for (const [x, y, w] of ellipseRows(0, 0, rx, ry)) for (let i = x; i < x + w; i++) on.add(i + ',' + y);
  const out = [];
  for (const k of on) {
    const [i, j] = k.split(',').map(Number);
    if (!on.has(i + 1 + ',' + j) || !on.has(i - 1 + ',' + j) || !on.has(i + ',' + (j + 1)) || !on.has(i + ',' + (j - 1))) out.push([i, j]);
  }
  return out.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
