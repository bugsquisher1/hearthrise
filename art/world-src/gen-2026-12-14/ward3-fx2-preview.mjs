// ward3-fx2-preview.mjs <key>... (0 gens): ward3-fx2-<look>-x3.gif = plain on the left, round-2 effect on the right; idle south then
// walk east; grass above, dark ground below. The warden uses his flame (ward3-fx2-warden).
import { writeFileSync } from 'node:fs'; import { clip, lift, blit, ground, blank } from './ward3-fx-lib.mjs'; import { fx2 } from './ward3-fx2.mjs'; import { warden2 } from './ward3-fx2-warden.mjs'; import { encodeGIF } from './gif.mjs';
const H = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export function withFx2(key, im, t, f, ctx) { if (key === 'hearth_flamewarden') return warden2(im, ctx.c, f, ctx.i, t); const o = { width: 64, height: 64, data: new Uint8Array(im.data) }; for (const [x, y, c] of fx2(key, im, t, f, ctx)) { o.data.set(H(c), (y * 64 + x) * 4); o.data[(y * 64 + x) * 4 + 3] = 255; } return o; }
if ((process.argv[1] || '').endsWith('ward3-fx2-preview.mjs')) for (const key of process.argv.slice(2)) {
  const cols = [['idle', 's'], ['walk', 'e']].map(([c, f]) => ({ c, f, fr: clip(key, c, f).map(lift) })); const N = 24, CW = 48, gif = [];
  for (let t = 0; t < N; t++) { const W = CW * 4, cv = blank(W, 128); cv.data.set(ground(W, 64, 'grass').data, 0); cv.data.set(ground(W, 64, 'dark').data, W * 64 * 4);
    cols.forEach(({ c, f, fr }, i) => { const k = t % fr.length, b = fr[k]; for (const row of [0, 64]) { blit(cv, b, i * 2 * CW - 8, row); blit(cv, withFx2(key, b, t, f, { c, i: k, n: fr.length }), (i * 2 + 1) * CW - 8, row); } }); gif.push(cv); }
  writeFileSync(`../../review/gen-2026-12-14/ward3-fx2-${key.split('_')[1]}-x3.gif`, encodeGIF(gif, 10, 3)); console.log(key); }
