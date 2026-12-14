// ward3-fx-preview.mjs <key>... (0 gens): per look, ward3-fx-<look>-x3.gif (plain on the left, effect on the right; idle south then
// walk east; grass above, dark ground below) and _t/fxs-<key>.png, a read sheet: 16 frames of idle S and walk E with the effect, x3.
import { writeFileSync } from 'node:fs'; import { clip, lift, blit, ground, blank } from './ward3-fx-lib.mjs'; import { FX } from './ward3-fx-seven.mjs'; import { encodePNG } from './plx.mjs'; import { encodeGIF } from './gif.mjs';
const H = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export function withFx(key, im64, t, f) { const o = { width: 64, height: 64, data: new Uint8Array(im64.data) }; for (const [x, y, c] of FX[key].fx(im64, t, f)) if (x >= 0 && y >= 0 && x < 64 && y < 64) { o.data.set(H(c), (y * 64 + x) * 4); o.data[(y * 64 + x) * 4 + 3] = 255; } return o; }
const up = (c, s) => { const o = { width: c.width * s, height: c.height * s, data: new Uint8Array(c.width * s * c.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) o.data.set(c.data.subarray((((y / s) | 0) * c.width + ((x / s) | 0)) * 4, (((y / s) | 0) * c.width + ((x / s) | 0)) * 4 + 4), (y * o.width + x) * 4); return o; };
if ((process.argv[1] || '').endsWith('ward3-fx-preview.mjs')) for (const key of process.argv.slice(2)) {
  const cols = [['idle', 's'], ['walk', 'e']].map(([c, f]) => ({ f, fr: clip(key, c, f).map(lift) })); const N = Math.max(16, FX[key].loop * 2), CW = 48, gif = [];
  for (let t = 0; t < N; t++) { const W = CW * 4, cv = blank(W, 128); const g = ground(W, 64, 'grass'), d = ground(W, 64, 'dark'); cv.data.set(g.data, 0); cv.data.set(d.data, W * 64 * 4);
    cols.forEach(({ f, fr }, i) => { const b = fr[t % fr.length]; for (const row of [0, 64]) { blit(cv, b, i * 2 * CW - 8, row); blit(cv, withFx(key, b, t, f), (i * 2 + 1) * CW - 8, row); } }); gif.push(cv); }
  writeFileSync(`../../review/gen-2026-12-14/ward3-fx-${key.split('_')[1]}-x3.gif`, encodeGIF(gif, 10, 3));
  const sh = ground(48 * 16, 128, 'dark'); cols.forEach(({ f, fr }, r) => { for (let t = 0; t < 16; t++) blit(sh, withFx(key, fr[t % fr.length], t, f), t * 48 - 8, r * 64); }); writeFileSync(`_t/fxs-${key}.png`, encodePNG(up(sh, 3))); console.log(key); }
