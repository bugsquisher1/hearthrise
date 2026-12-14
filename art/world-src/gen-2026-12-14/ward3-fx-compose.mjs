// ward3-fx-compose.mjs (0 gens): the warden's brazier flame on the body clips. Flame loop = ward3-fx/warden-flame/0..7 (cleaned from
// ward3-fx/anim16/flame-5); anchors from ward3-fx/warden-anchors.json, gaps of up to 3 frames filled by linear interpolation; the flame's
// bottom-centre sits 2 px into the basket top. The warm light cue is a per-frame recolour mask: the 3 body pixels nearest the flame on
// the outline-facing side are lifted to the palette's light gold (#ffd36a) when within 7 px of the flame base.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { clip, lift, px, op, blit, blank, ground, bbox, frames, FAC } from './ward3-fx-lib.mjs'; import { encodePNG } from './plx.mjs'; import { encodeGIF } from './gif.mjs';
const A = JSON.parse(readFileSync('ward3-fx/warden-anchors.json', 'utf8'));
// clean the flame loop once: drop isolated very dark pixels (specks), keep embers (bright isolated pixels)
mkdirSync('ward3-fx/warden-flame', { recursive: true });
export const FL = frames('ward3-fx/anim16/flame-5').slice(0, 8).map((im, i) => { const o = { width: im.width, height: im.height, data: new Uint8Array(im.data) };
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) { const p = px(im, x, y); if (!op(p) || p[0] + p[1] + p[2] > 300) continue; let n = 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) if (op(px(im, x + dx, y + dy))) n++; if (n === 0) o.data[(y * im.width + x) * 4 + 3] = 0; }
  writeFileSync('ward3-fx/warden-flame/' + i + '.png', encodePNG(o)); return o; });
const fb = FL.map(bbox);
export function anchors(c, f) { const a = (A[c] || {})[f]; if (!a) return []; const o = a.slice(); for (let i = 0; i < o.length; i++) if (!o[i]) { let p = i - 1, n = i + 1; while (n < o.length && !o[n]) n++; if (p >= 0 && o[p] && n < o.length && n - p <= 4) { const t = (i - p) / (n - p); o[i] = [Math.round(o[p][0] + (o[n][0] - o[p][0]) * t), Math.round(o[p][1] + (o[n][1] - o[p][1]) * t)]; } } return o; }
export function wardenFrame(body64, anchor, t, opts = {}) { const out = { width: 64, height: 64, data: new Uint8Array(body64.data) }; if (!anchor) return out;
  const fi = t % 8, F = FL[fi], b = fb[fi]; let flame = F;
  if (opts.gutter != null) { const keep = Math.max(0, Math.round((b.y1 - b.y0 + 1) * opts.gutter)); flame = { width: F.width, height: F.height, data: new Uint8Array(F.data) }; for (let y = 0; y <= b.y1 - keep; y++) for (let x = 0; x < F.width; x++) flame.data[(y * F.width + x) * 4 + 3] = 0; if (!keep) return out; }
  const ox = anchor[0] - Math.round((b.x0 + b.x1) / 2), oy = anchor[1] + 2 - b.y1;
  if (!opts.nolight) { const warmBody = []; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const p = px(out, x, y); if (!op(p) || !(p[0] > 120 && p[0] - p[2] > 60)) continue; const d = Math.hypot(x - anchor[0], y - (anchor[1] + 2)); if (d <= 7) warmBody.push([d, x, y]); }
    warmBody.sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, x, y]) => out.data.set([255, 211, 106], (y * 64 + x) * 4)); }
  blit(out, flame, ox, oy); return out; }
if ((process.argv[1] || '').endsWith('ward3-fx-compose.mjs')) {
  const cols = [['idle', 's'], ['idle', 'e'], ['walk', 'e'], ['attack', 'e']];
  const cl = cols.map(([c, f]) => ({ fr: clip('hearth_flamewarden', c, f).map(lift), an: anchors(c, f) }));
  const N = 24, CW = 48, gifF = [], still = [];
  for (let t = 0; t < N; t++) { const W = CW * 4, H = 64 * 3, cv = blank(W, H); const gG = ground(W, 128, 'grass'), gD = ground(W, 64, 'dark'); cv.data.set(gG.data, 0); cv.data.set(gD.data, W * 128 * 4);
    cl.forEach(({ fr, an }, i) => { const k = t % fr.length; const plain = fr[k], fx = wardenFrame(plain, an[k], t); blit(cv, plain, i * CW - 8, 0); blit(cv, fx, i * CW - 8, 64); blit(cv, fx, i * CW - 8, 128); });
    gifF.push(cv); if (t === 3) still.push(cv); }
  writeFileSync('../../review/gen-2026-12-14/ward3-fx-warden-x3.gif', encodeGIF(gifF, 10, 3));
  for (const s of [1, 2]) { const c = still[0], o = { width: c.width * s, height: c.height * s, data: new Uint8Array(c.width * s * c.height * s * 4) }; for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) o.data.set(c.data.subarray((((y / s) | 0) * c.width + ((x / s) | 0)) * 4, (((y / s) | 0) * c.width + ((x / s) | 0)) * 4 + 4), (y * o.width + x) * 4); writeFileSync(`_t/wfx-x${s}.png`, encodePNG(o)); }
  console.log('ok'); }
