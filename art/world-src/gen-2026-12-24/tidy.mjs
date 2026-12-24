// Shared pixel cleaning: snap to the look's colours, hard alpha, no loose specks, no pole-brown rust on steel or cloth.
import { snapper } from './pal.mjs';
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function comps(im, test) {
  const W = im.width, H = im.height, seen = new Uint8Array(W * H), out = [];
  for (let i = 0; i < W * H; i++) { if (seen[i] || !test(i)) continue; const c = [i]; seen[i] = 1; for (let k = 0; k < c.length; k++) { const x = c[k] % W, y = c[k] / W | 0; for (const [a, b] of N8) { const X = x + a, Y = y + b, j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && !seen[j] && test(j)) { seen[j] = 1; c.push(j); } } } out.push(c); }
  return out;
}
export function tidy(im, look, { speck = 6, rust = 0, rustTo = 64 } = {}) {
  const snap = snapper(look), D = im.data, W = im.width;
  for (let k = 0; k < D.length; k += 4) { if (D[k + 3] < 128) D.fill(0, k, k + 4); else { D.set(snap(D[k], D[k + 1], D[k + 2]), k); D[k + 3] = 255; } }
  for (const c of comps(im, (i) => D[i * 4 + 3] > 0)) if (c.length < speck) for (const i of c) D.fill(0, i * 4, i * 4 + 4);
  if (rust) for (const c of comps(im, (i) => i < rustTo * W && D[i * 4 + 3] && D[i * 4] - D[i * 4 + 2] > 28 && D[i * 4] < 130)) if (c.length < rust) for (const i of c) {
    const n = {}; for (const [a, b] of N8) { const j = (i + b * W + a) * 4; if (D[j + 3] && D[j] - D[j + 2] <= 28) { const h = D.subarray(j, j + 3).join(); n[h] = (n[h] || 0) + 1; } }
    const b = Object.entries(n).sort((p, q) => q[1] - p[1])[0]; if (b) D.set(b[0].split(',').map(Number), i * 4);
  }
  return im;
}
