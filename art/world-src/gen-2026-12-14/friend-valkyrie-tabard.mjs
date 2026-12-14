// friend-valkyrie-tabard.mjs: slims the valkyrie's tabard by script (0 gens). Tabard = sky-blue cloth pixels. Per row: keep a 3 px
// strip at the row's tabard centre in a deeper, quieter blue (its own dye area), a 1 px gold edge either side, and the panel ends at
// 65% of its original height (above the knees). Tabard pixels outside the strip take the colour of the nearest non-tabard pixel on
// that row (the armour/legs beside it). Exports slimTabard(im); writes jamal-valkyrie-tabard-x3.png (before/after S, E, N).
import { readFileSync, writeFileSync } from 'node:fs'; import { blit, ground } from './ward3-fx-lib.mjs'; import { encodePNG, decodePNG } from './plx.mjs'; import { hsv, rgb } from './friend-valkyrie-wings.mjs';
export const isTabard = (p) => { if (!p[3]) return false; const [h, s, v] = hsv(p[0], p[1], p[2]); return h >= 190 && h <= 235 && s > 0.25 && v > 0.3; };
export function slimTabard(im) { const W = im.width, H = im.height, o = { width: W, height: H, data: new Uint8Array(im.data) }, at = (x, y) => (y * W + x) * 4;
  const rows = {}; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isTabard(im.data.subarray(at(x, y), at(x, y) + 4))) (rows[y] = rows[y] || []).push(x);
  const ys = Object.keys(rows).map(Number); if (!ys.length) return o; const y0 = Math.min(...ys), y1 = Math.max(...ys), cut = y0 + Math.round((y1 - y0) * 0.65);
  let lastC = null; for (const y of ys.sort((a, b) => a - b)) { const xs = rows[y], c = Math.round(xs.reduce((a, b) => a + b, 0) / xs.length); lastC = c;
    for (const x of xs) { const i = at(x, y), p = im.data.subarray(i, i + 4), [, , v] = hsv(p[0], p[1], p[2]), d = Math.abs(x - c);
      if (y <= cut && d <= 1) o.data.set(rgb(218, 0.42, Math.min(1, v * 0.62)), i);
      else if (y <= cut && d === 2) o.data.set([201, 160, 60], i);
      else { let src = null; for (let k = 1; k < 12 && !src; k++) for (const xx of [x - k, x + k]) { if (xx < 0 || xx >= W) continue; const q = im.data.subarray(at(xx, y), at(xx, y) + 4); if (q[3] && !isTabard(q)) { src = q; break; } }
        if (!src) for (let k = 1; k < 6 && !src; k++) { const q = im.data.subarray(at(x, Math.min(H - 1, y + k)), at(x, Math.min(H - 1, y + k)) + 4); if (q[3] && !isTabard(q)) src = q; }
        if (src) o.data.set(src, i); } } }
  return o; }
if ((process.argv[1] || '').endsWith('friend-valkyrie-tabard.mjs')) { const D = 'friend-valkyrie/final', cv = ground(48 * 6, 50, 'grass'); let x = 0;
  for (const c of ['c03', 'c00', 'c02']) { const im = decodePNG(readFileSync(`${D}/sword/rot/${c}.png`)); blit(cv, im, x, 0); blit(cv, slimTabard(im), x + 46, 0); x += 96; }
  const s = 3, o = { width: cv.width * s, height: cv.height * s, data: new Uint8Array(cv.width * s * cv.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let xx = 0; xx < o.width; xx++) { const i = (((y / s) | 0) * cv.width + ((xx / s) | 0)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * o.width + xx) * 4); } writeFileSync('../../review/gen-2026-12-14/jamal-valkyrie-tabard-x3.png', encodePNG(o)); }
