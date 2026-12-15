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
export function redWingsSoft(im, hairHue = 355, satMul = 1) { const W = im.width, o = { width: W, height: im.height, data: new Uint8Array(im.data) }, Wg = [], B = [];
  for (let i = 0; i < im.data.length; i += 4) { if (!im.data[i + 3]) continue; (isWing(im.data.subarray(i, i + 4)) ? Wg : B).push(i / 4); } if (!Wg.length || !B.length) return o;
  const bx = B.map((p) => p % W).sort((a, b) => a - b), cx = bx[bx.length >> 1], ext = { l: 1, r: 1 }, low = {};
  for (const p of Wg) { const x = p % W, y = (p / W) | 0, sd = x < cx ? 'l' : 'r'; ext[sd] = Math.max(ext[sd], Math.abs(x - cx)); low[x] = Math.max(low[x] ?? -1, y); }
  for (const p of Wg) { const x = p % W, y = (p / W) | 0, sd = x < cx ? 'l' : 'r', f = Math.abs(x - cx) / ext[sd], i = p * 4, v = hsv(im.data[i], im.data[i + 1], im.data[i + 2])[2];
    const lvl = f < 0.34 || y === low[x] ? 2 : f < 0.6 || y === low[x] - 1 ? 1 : 0; if (lvl === 2) o.data.set(rgb(hairHue, 0.62 * satMul, Math.min(1, v * 0.7)), i); else if (lvl === 1) o.data.set(rgb(hairHue, 0.3 * satMul, Math.min(1, v * 0.9)), i); }
  return o; }

// v3 (12-14, owner: "why did the wings get split into white and pink instead of having the white and red lines?"): the lines are back.
// Like v1, a wing pixel darker than the wing's median value is a feather-row shadow; v3 tidies it into LINES: in each column only the
// lowest pixel of each run of shadow pixels turns red (the feather's lower edge), so every line is 1 px tall with white between; a lone line pixel (no neighbour left, right or diagonal) stays white; all
// other wing pixels stay white. One red (hair hue, so a hair pick retints the lines). Shipped as redWings.
export function redWings(im, hairHue = 355, satMul = 1) { const W = im.width, H = im.height, o = { width: W, height: H, data: new Uint8Array(im.data) }, wing = new Uint8Array(W * H), V = new Float32Array(W * H), vs = [];
  for (let p = 0; p < W * H; p++) { const i = p * 4; if (isWing(im.data.subarray(i, i + 4))) { wing[p] = 1; V[p] = hsv(im.data[i], im.data[i + 1], im.data[i + 2])[2]; vs.push(V[p]); } } if (!vs.length) return o;
  vs.sort((a, b) => a - b); const med = vs[vs.length >> 1], dark = (p) => wing[p] && V[p] < med;
  const L = new Uint8Array(W * H); for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) { const p = y * W + x; if (!dark(p)) continue; if (y + 1 < H && dark(p + W)) continue; L[p] = 1; }
  // a line pixel needs a line neighbour left/right or diagonal (so lines follow the feather rows); lone dots go back to white
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x; if (!L[p]) continue; let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && L[yy * W + xx]) n++; } if (n) o.data.set(rgb(hairHue, 0.72 * satMul, Math.min(1, Math.max(0.42, V[p] * 0.75))), p * 4); }
  return o; }
// sheets: friend-valkyrie-wings3.mjs
