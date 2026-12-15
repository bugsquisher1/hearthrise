// value-fx.mjs (0 gens): value fixes for bodies that sit too close to their floor (the Charwood, 2026-12-15), used by ground-assemble's
// `post` lay on every still and clip frame. All results are palette colours.
// lift:N  low-saturation pixels (sat < 0.35, value >= 0.1) move N steps up the palette's warm-grey ramp; the darkest outline, and every
//         saturated pixel (sparks, glints, cracks), stay as they are.
// smoke   near-white low-saturation pixels (value > 0.6) in the top 30% of the body become mid grey #6a6865 (a smoke curl, not a feather).
// charbark  brown/tan bark (hue 15-45, sat > 0.25): dark values to char greys, light values to the palette's two oranges.
import { hsv } from './friend-valkyrie-wings.mjs';
const hx = (x) => [1, 3, 5].map((k) => parseInt(x.slice(k, k + 2), 16));
export const RAMP = ['#0b0a0c', '#231d1f', '#3a3a3e', '#4f4e52', '#6a6865', '#8a867d', '#aaa49a'].map(hx);
const V = (p) => Math.max(p[0], p[1], p[2]) / 255;
const step = (p) => { let bi = 0, bd = 1e9; RAMP.forEach((r, i) => { const d = (r[0] - p[0]) ** 2 + (r[1] - p[1]) ** 2 + (r[2] - p[2]) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
const each = (im, f) => { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }; const H = im.height; let y0 = H, y1 = 0; for (let p = 0; p < im.width * H; p++) if (o.data[p * 4 + 3] >= 128) { y0 = Math.min(y0, (p / im.width) | 0); y1 = Math.max(y1, (p / im.width) | 0); }
  for (let i = 0; i < o.data.length; i += 4) { if (o.data[i + 3] < 128) continue; const p = o.data.subarray(i, i + 3), r = f([...p], ((i / 4 / im.width) | 0 - y0) / Math.max(1, y1 - y0), (((i / 4 / im.width) | 0) - y0) / Math.max(1, y1 - y0)); if (r) o.data.set(r, i); } return o; };
export const lift = (n) => (im) => each(im, (p) => { const [, s, v] = hsv(...p); if (s >= 0.35 || v < 0.1) return null; return RAMP[Math.min(RAMP.length - 1, step(p) + n)]; });
export const smoke = (im) => each(im, (p, _, t) => { const [, s, v] = hsv(...p); return v > 0.6 && s < 0.25 && t < 0.3 ? hx('#6a6865') : null; });
export const charbark = (im) => each(im, (p) => { const [h, s, v] = hsv(...p); if (h < 15 || h > 45 || s <= 0.25) return null; return v < 0.3 ? hx('#231d1f') : v < 0.42 ? hx('#3a3a3e') : v < 0.62 ? hx('#a8743a') : hx('#f2a03a'); });
export const POST = { lift1: lift(1), lift2: lift(2), smoke, charbark };
// contrast: |mean body luminance - mean floor luminance| (sRGB-weighted 0-1, the same weights as the floor-luminance measure, linearised)
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const lum = (im) => { let L = 0, n = 0; for (let i = 0; i < im.data.length; i += 4) { if (im.data[i + 3] < 128) continue; L += 0.2126 * lin(im.data[i]) + 0.7152 * lin(im.data[i + 1]) + 0.0722 * lin(im.data[i + 2]); n++; } return L / n; };
// rim  a 1 px warm-grey (#8a867d) rim on the lit (upper-left) edge: the first non-outline, low-saturation pixel inside the outline, where
//      the outline pixel just above or just left of it touches the background.
export const rim = (im) => { const W = im.width, H = im.height, d = im.data, o = { width: W, height: H, data: new Uint8Array(d) }, op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] >= 128;
  const isLine = (x, y) => op(x, y) && hsv(d[(y * W + x) * 4], d[(y * W + x) * 4 + 1], d[(y * W + x) * 4 + 2])[2] < 0.1 && (!op(x - 1, y) || !op(x, y - 1) || !op(x + 1, y) || !op(x, y + 1));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!op(x, y)) continue; const i = (y * W + x) * 4, [, s, v] = hsv(d[i], d[i + 1], d[i + 2]); if (s >= 0.35 || v < 0.1) continue;
    if ((isLine(x, y - 1) && !op(x, y - 2)) || (isLine(x - 1, y) && !op(x - 2, y))) o.data.set(hx('#8a867d'), i); } return o; };
POST.rim = rim;
// frost  rime on upper surfaces (the Icehouse's dead ice cutter): low-saturation pixels go two steps up the palette's cool frost greys (by value), and the two pixels
//        under any top edge (an outline pixel with background above it) take pale frost #c4ccd2 then #969aa1. The outline stays dark.
const COOL = ['#0b0a0c', '#2c2e33', '#4a4d54', '#6e727a', '#969aa1', '#c4ccd2'].map(hx);
const coolLift = (n) => (im) => each(im, (p) => { const [, s, v] = hsv(...p); if (s >= 0.35 || v < 0.1) return null; let bi = 0, bd = 1e9; COOL.forEach((r, i) => { const d = Math.abs(V(r) - v); if (d < bd) { bd = d; bi = i; } }); return COOL[Math.min(COOL.length - 1, bi + n)]; });
const frostN = (n) => (im) => { const a = coolLift(n)(im), W = a.width, H = a.height, d = a.data, src = im.data, o = { width: W, height: H, data: new Uint8Array(d) }, op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && src[(y * W + x) * 4 + 3] >= 128;
  const V = (x, y) => hsv(src[(y * W + x) * 4], src[(y * W + x) * 4 + 1], src[(y * W + x) * 4 + 2]);
  const topLine = (x, y) => op(x, y) && V(x, y)[2] < 0.12 && !op(x, y - 1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!op(x, y)) continue; const [, s, v] = V(x, y); if (v < 0.12 || s >= 0.4) continue; const i = (y * W + x) * 4;
    if (topLine(x, y - 1)) o.data.set(hx('#c4ccd2'), i); else if (topLine(x, y - 2) && op(x, y - 1) && V(x, y - 1)[2] >= 0.12) o.data.set(hx('#969aa1'), i); } return o; };
export const frost = frostN(2); POST.frost = frost; POST.frost1 = frostN(1);
// sleet  cooler grey-white remap (the Icehouse's sleet sprite): low-saturation pixels go by value onto blue-shadowed cool greys
//        (#2b4a6a shadow, #5c6c7a, #8a9aa8, #c4ccd2 top); the dark outline (V < 0.12) and any coloured pixels are kept.
const SLEET = ['#2b4a6a', '#5c6c7a', '#8a9aa8', '#c4ccd2'].map(hx);
export const sleet = (im) => each(im, (p) => { const [, s, v] = hsv(...p); if (s >= 0.35 || v < 0.12) return null; return SLEET[v < 0.2 ? 0 : v < 0.32 ? 1 : v < 0.46 ? 2 : 3]; });
POST.sleet = sleet;
// greygreen  dull grey-green tint (the Ash Gardens' seed spitter, drawn plain grey): low-saturation pixels go by value onto the palette's
//        dark green / teal-grey / olive / warm grey ramp; the dark outline (V < 0.12) and coloured pixels are kept.
const GG = ['#1f3322', '#2e4a52', '#4a5a2a', '#6a6865', '#8a867d'].map(hx);
export const greygreen = (im) => each(im, (p) => { const [, s, v] = hsv(...p); if (s >= 0.35 || v < 0.12) return null; return GG[v < 0.25 ? 0 : v < 0.38 ? 1 : v < 0.52 ? 2 : v < 0.68 ? 3 : 4]; });
POST.greygreen = greygreen;
// novivid  drops vivid yellow-green effect pixels (hue 50-140, S > 0.6, V > 0.45) to clear: a cast swoosh the brief rejects (never vivid green)
export const novivid = (im) => { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) }; for (let i = 0; i < o.data.length; i += 4) { if (o.data[i + 3] < 128) continue; const [h, s, v] = hsv(o.data[i], o.data[i + 1], o.data[i + 2]); if (h >= 50 && h <= 140 && s > 0.6 && v > 0.45) o.data[i + 3] = 0; } return o; };
POST.novivid = novivid;
// mainpart  keeps only the largest 8-connected opaque part (drops a detached effect outline left after a swoosh is stripped)
export const mainpart = (im) => { const W = im.width, H = im.height, o = { width: W, height: H, data: new Uint8Array(im.data) }, lab = new Int32Array(W * H).fill(-1), sizes = [];
  for (let s = 0; s < W * H; s++) { if (lab[s] >= 0 || o.data[s * 4 + 3] < 128) continue; const id = sizes.length, st = [s]; lab[s] = id; let n = 0;
    while (st.length) { const p = st.pop(); n++; const x = p % W, y = (p / W) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy, q = yy * W + xx; if (xx >= 0 && yy >= 0 && xx < W && yy < H && lab[q] < 0 && o.data[q * 4 + 3] >= 128) { lab[q] = id; st.push(q); } } } sizes.push(n); }
  const keep = sizes.indexOf(Math.max(...sizes)); for (let p = 0; p < W * H; p++) if (lab[p] >= 0 && lab[p] !== keep) o.data[p * 4 + 3] = 0; return o; };
POST.mainpart = mainpart;
