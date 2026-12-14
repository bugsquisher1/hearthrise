// friend-valkyrie-wings.mjs: red-shadow wings by script (0 gens). Wing pixels = cool near-white feathers (low sat, not warm ivory);
// their darker half (value below the frame's wing median) is re-toned to the HAIR colour (measured from the red braid pixels, or a
// picked hair hue), so the wing shadow follows the hair pick. Exports redWings(im, hairHue?) and writes jamal-valkyrie-wings2-x3.png.
import { readFileSync, writeFileSync } from 'node:fs'; import { blit, ground } from './ward3-fx-lib.mjs'; import { encodePNG, decodePNG } from './plx.mjs';
export const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, M ? d / M : 0, M]; };
export const rgb = (h, s, v) => { const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m].map((u) => Math.round(u * 255)); };
export const isWing = (p) => { if (!p[3]) return false; const [h, s, v] = hsv(p[0], p[1], p[2]); return v > 0.5 && (s < 0.06 || (s < 0.2 && h > 150 && h < 250)); };
export const isHair = (p) => { if (!p[3]) return false; const [h, s, v] = hsv(p[0], p[1], p[2]); return (h < 18 || h > 340) && s > 0.45 && v > 0.25 && v < 0.85; };
export function redWingsV1(im, hairHue = 355) { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }, W = []; for (let i = 0; i < im.data.length; i += 4) if (isWing(im.data.subarray(i, i + 4))) W.push(i);
  const vs = W.map((i) => hsv(im.data[i], im.data[i + 1], im.data[i + 2])[2]).sort((a, b) => a - b), med = vs[Math.floor(vs.length * 0.5)] || 1;
  for (const i of W) { const v = hsv(im.data[i], im.data[i + 1], im.data[i + 2])[2]; if (v < med) o.data.set(rgb(hairHue, 0.6, Math.min(1, v * 0.7)), i); } return o; }

// v2 (12-14, "striped and busy at 1x"): a smooth two-step gradient instead of shade-based stripes. Per wing side (left/right of the
// body column = median x of the non-wing pixels): the inner third nearest the body and the lowest feather row of each column go full
// red (hair hue), the next third and the row above the lowest go half red, the rest stays ivory. Value (shading) is kept.
export function redWings(im, hairHue = 355, satMul = 1) { const W = im.width, o = { width: W, height: im.height, data: new Uint8Array(im.data) }, Wg = [], B = [];
  for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; (isWing(im.data.subarray(i, i + 4)) ? Wg : B).push(i / 4); } if (!Wg.length || !B.length) return o;
  const bx = B.map((p) => p % W).sort((a, b) => a - b), cx = bx[bx.length >> 1], ext = { l: 1, r: 1 }, low = {};
  for (const p of Wg) { const x = p % W, y = (p / W) | 0, sd = x < cx ? 'l' : 'r'; ext[sd] = Math.max(ext[sd], Math.abs(x - cx)); low[x] = Math.max(low[x] ?? -1, y); }
  for (const p of Wg) { const x = p % W, y = (p / W) | 0, sd = x < cx ? 'l' : 'r', f = Math.abs(x - cx) / ext[sd], i = p * 4, v = hsv(im.data[i], im.data[i + 1], im.data[i + 2])[2];
    const lvl = f < 0.34 || y === low[x] ? 2 : f < 0.6 || y === low[x] - 1 ? 1 : 0; if (lvl === 2) o.data.set(rgb(hairHue, 0.62 * satMul, Math.min(1, v * 0.7)), i); else if (lvl === 1) o.data.set(rgb(hairHue, 0.3 * satMul, Math.min(1, v * 0.9)), i); }
  return o; }
if ((process.argv[1] || '').endsWith('friend-valkyrie-wings.mjs')) { const D = 'friend-valkyrie/final', cv = ground(48 * 6, 50, 'grass'); let x = 0;
  for (const c of ['c03', 'c02', 'c00']) { const im = decodePNG(readFileSync(`${D}/sword/rot/${c}.png`)); blit(cv, im, x, 0); blit(cv, redWingsV1(im), x, 0); blit(cv, redWings(im), x + 46, 0); x += 96; }
  const s = 3, o = { width: cv.width * s, height: cv.height * s, data: new Uint8Array(cv.width * s * cv.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let xx = 0; xx < o.width; xx++) { const i = (((y / s) | 0) * cv.width + ((xx / s) | 0)) * 4; o.data.set(cv.data.subarray(i, i + 4), (y * o.width + xx) * 4); } writeFileSync('../../review/gen-2026-12-14/jamal-valkyrie-wings2-x3.png', encodePNG(o)); }
