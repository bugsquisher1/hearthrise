// src/world/core/pixel-ellipse.js — an ellipse as whole pixels (ART_DIRECTION §2, §3): canvas ellipse() blurs its edge. PURE.

/** A filled ellipse at (cx, cy), radii (rx, ry), as rows [x, y, w]: a pixel is in when its centre is. */
export function ellipseRows(cx, cy, rx, ry) {
  const out = [];
  if (!(rx >= 0.5) || !(ry >= 0.5)) return out;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry, q = 1 - dy * dy;
    if (q <= 0) continue;
    const h = rx * Math.sqrt(q), x0 = Math.round(cx - h), x1 = Math.round(cx + h);
    if (x1 > x0) out.push([x0, y, x1 - x0]);
  }
  return out;
}

/** The 1 px outline of an ellipse round the origin, as [i, j]: its pixels with a 4-neighbour outside. */
export function ellipseRing(rx, ry) {
  const on = new Set(), out = [];
  for (const [x, y, w] of ellipseRows(0, 0, rx, ry)) for (let i = x; i < x + w; i++) on.add(i + ',' + y);
  for (const k of on) {
    const [i, j] = k.split(',').map(Number);
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => on.has(i + a + ',' + (j + b)))) out.push([i, j]);
  }
  return out;
}
