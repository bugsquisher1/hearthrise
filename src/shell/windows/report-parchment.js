// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-parchment.js — THE HUNT REPORT'S SHEET: the rolled parchments under wax seals, the seal breaking, and the sheet
// unrolled with burnt edges (?ui=iron; the owner-approved Hunt Report, 2026-12-22, art/ui-concepts/2026-12-21/report).
//
// 330 x 98 art px, always at a whole scale (the page's --m-ap). The scroll, its straps and the seals are drawn pieces (assets/ui/iron/report);
// the paper, the fire and the hearthstone are drawn in code from the page's tokens. A sealed Rare tells its rarity, by its wax and one
// material (silver, gilt), and nothing else. Nothing here knows a server number.
//   layOf(stacks)                       where each rarity's stack lies on the shelf: [{ r, n, cx, w }]
//   drawSheet(canvas, { lay, rarity, at, from, now })   one frame: `at` seconds since the seal broke, null while it is whole, SHEET_DONE or
//                                       more for the open sheet; `from` the stack that was pressed. A `rarity` with no wax is an ordinary find's plain sheet
//   drawSeal(canvas, rarity)            the seal alone at 22 px, for a bag square; false until its picture is here
//   drawLedge(canvas, n, sel, tick)     the hearthstone `n` heroes stand on, coals lit under hero `sel`
// ════════════════════════════════════════════════════════════════════════
import { bytesOf, readsTrue } from '../../render/true-pixels.js';

export const SHEET = Object.freeze([330, 98]);
export const LEDGE_H = 14;
/** Seconds: when the ink may show, and when nothing moves but the embers. */
export const SHEET_INK = 1.42, SHEET_DONE = 2.1, SHEET_BREAK = 0.64;
const CRACK = 0.62, BURST = SHEET_BREAK, ROLL = 0.92, UNROLL = 0.62;

const NAMES = Object.freeze(['void', 'ink', 'ink-2', 'bronze-2', 'bronze-3', 'iron-0', 'iron-1', 'iron-2', 'raised', 'torch-0', 'torch-1', 'paper-0', 'paper-1', 'paper-2', 'paper-3', 'paper-4',
  'burn-0', 'burn-1', 'burn-2', 'coal-0', 'coal-1', 'coal-2', 'coal-3']);
const WAX = Object.freeze({ rare: 'rare', very_rare: 'epic', signature: 'unique' });
const waxOf = (r) => WAX[r] || 'rare';
/* a Very Rare or a Signature: light behind the wax while it waits, through the cracks, out in rays as it gives, and in the burnt edges after */
export const isGrand = (r) => r === 'very_rare' || r === 'signature';
let P = null;
function palette(doc) {
  if (P) return P;
  const css = doc.defaultView.getComputedStyle(doc.documentElement);
  const got = Object.fromEntries(NAMES.map((n) => [n, css.getPropertyValue('--m-' + n).trim()]));
  if (!got['paper-1']) return got;   // the sheet has not landed yet: draw again on the next frame
  P = got;
  return P;
}

/* THE DRAWN PIECES, asked for once a page: null until every one is here */
const PIECES = ['roll', 'strap-l', 'strap-r', 'seal-rare', 'seal-epic', 'seal-unique', 'bag-rare', 'bag-epic', 'bag-unique', 'wax'];
let ART = null, asked = false;
function art(doc) {
  if (ART || asked || !doc.baseURI) return ART;
  asked = true;
  const v = new URL(import.meta.url).search;
  Promise.all(PIECES.map((n) => new Promise((ok, no) => {
    const img = doc.createElement('img');
    img.onload = () => ok([n, img]); img.onerror = no;
    img.src = new URL('assets/ui/iron/report/' + n + '.png' + v, doc.baseURI).href;
  }))).then((all) => { ART = Object.fromEntries(all); ART.tones = tonesOf(doc, ART.wax); }).catch(() => { asked = false; });
  return null;
}
const canvasOf = (doc, w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
/* wax.png: six steps, dark to lit, of each wax (rare, epic, unique), of gilt and of silver */
function tonesOf(doc, img) {
  if (!readsTrue(doc)) {   // the same waxes from the page's own colors
    const css = doc.defaultView.getComputedStyle(doc.documentElement);
    const steps = (name) => { const c = bytesOf(css.getPropertyValue('--' + name)); return [0.3, 0.5, 0.75, 1, 1.3, 1.8].map((k) => 'rgb(' + c.map((v) => Math.min(255, Math.round(v * k))).join(',') + ')'); };
    return { rare: steps('k-mk-rare'), epic: steps('k-mk-very'), unique: steps('k-mk-forged'), gilt: steps('k-mk-coin-3'), silver: steps('rar-common') };
  }
  const g = canvasOf(doc, 6, 5).getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, 6, 5).data, row = (y) => Array.from({ length: 6 }, (_, x) => 'rgb(' + d.slice((y * 6 + x) * 4, (y * 6 + x) * 4 + 3).join(',') + ')');
  return { rare: row(0), epic: row(1), unique: row(2), gilt: row(3), silver: row(4) };
}

/* fixed noise, so the paper is the same sheet on every draw */
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, size, q) {
  const X = Math.floor(x / size), Y = Math.floor(y / size), ease = (f) => f * f * (3 - 2 * f), u = ease(x / size - X), v = ease(y / size - Y);
  return (hash(X, Y, q) * (1 - u) + hash(X + 1, Y, q) * u) * (1 - v) + (hash(X, Y + 1, q) * (1 - u) + hash(X + 1, Y + 1, q) * u) * v;
}

/* where the fire has been at the sheet: [x, y, radius] */
const BURNS = Object.freeze([[12, 86, 15], [322, 84, 13], [325, 24, 6], [205, 95, 5]]);
const [W, H] = SHEET;
function edgeAt(x, y) {
  const left = x < W / 2;
  let d = Math.min(x - 9, W - 10 - x) + (noise(y, 3, 5, left ? 1 : 2) - 0.5) * 5 + (hash(y, left ? 0 : 1, 9) - 0.5) * 1.2;
  for (const [bx, by, r] of BURNS) d = Math.min(d, Math.hypot(x - bx, (y - by) * 1.15) - r + (noise(x, y, 4, 4) - 0.5) * 5);
  return d;
}

/* THE OPEN SHEET, drawn once: aged paper, burnt edges and the hearth arch in ink the find rests in. `embers`: the burnt px that glow. */
let OPEN = null;
function openSheet(doc, p) {
  if (OPEN) return OPEN;
  const canvas = doc.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d'), embers = [];
  const dot = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = edgeAt(x, y), k = hash(x, y, 13);
    if (d < 0) continue;
    if (d < 1) { dot(x, y, p['burn-2']); if ((x < 44 || x > 286 || y > 86) && hash(x, y, 5) < 0.42) embers.push([x, y, Math.floor(hash(x, y, 6) * 6)]); continue; }
    dot(x, y, d < 2.2 ? p['burn-1'] : d < 3.6 ? p['burn-0'] : d < 5 || (d < 6.5 && k < 0.5) ? p['paper-4']
      : y % 31 === 0 && hash(x >> 1, y, 14) < 0.8 ? p['paper-2'] : k < 0.022 ? p['paper-2'] : k > 0.988 ? p['paper-0'] : p['paper-1']);
  }
  const ink = (x, y, c) => { if (edgeAt(x, y) >= 4) dot(x, y, c || p['ink-2']); };
  const cx = 53, cy = 47;
  for (let a = 0; a <= 180; a += 1.2) {
    const r = a * Math.PI / 180;
    for (const [R, keep] of [[31, 0.96], [25, 0.9]]) if (hash(Math.floor(a * 10), R, 3) < keep) ink(Math.round(cx - Math.cos(r) * R), Math.round(cy - Math.sin(r) * R * 0.98));
  }
  for (let i = 0; i <= 9; i++) for (let R = 26; R < 31; R++) ink(Math.round(cx - Math.cos(i / 9 * Math.PI) * R), Math.round(cy - Math.sin(i / 9 * Math.PI) * R * 0.98));
  for (const s of [-1, 1]) for (let y = cy; y < cy + 30; y++) {
    ink(cx + s * 31, y); ink(cx + s * 25, y);
    if ((y - cy) % 8 === 7) for (let R = 26; R < 31; R++) ink(cx + s * R, y);
  }
  for (let x = -35; x <= 35; x++) { ink(cx + x, cy + 30); if (x % 2) ink(cx + x, cy + 32, p['paper-4']); }
  for (let y = cy - 22; y < cy + 30; y++) for (let x = -24; x <= 24; x++) {
    if (y < cy && Math.hypot(x, (y - cy) / 0.98) > 24) continue;
    if ((x + y) % 4 === 0 && hash(x + 99, y, 8) < 0.16 + (y > cy + 18 ? 0.4 : 0)) ink(cx + x, y, p['paper-3']);
  }
  OPEN = { canvas, embers };
  return OPEN;
}

/* one roll of the sheet, `w` wide and `h` high, its middle on the sheet's */
function roll(g, p, y, h, w) {
  const x = Math.round((W - w) / 2), shade = ['ink', 'paper-4', 'paper-0', 'paper-0', 'paper-1', 'paper-2', 'paper-4', 'ink'];
  for (let i = 0; i < h; i++) { const end = i === 0 || i === h - 1 ? 1 : 0; g.fillStyle = p[shade[Math.min(7, Math.floor(i / h * 8))]]; g.fillRect(x + end, y + i, w - 2 * end, 1); }
  for (const ex of [x, x + w - 2]) { g.fillStyle = p.ink; g.fillRect(ex, y + 1, 2, h - 2); g.fillStyle = p['paper-2']; g.fillRect(ex === x ? ex + 1 : ex, y + 3, 1, Math.max(1, h - 6)); }
}

/* ── The seal ── */
const MID = 51, SX = 18, SY = 17;   // the scrolls' middle on the sheet; the wax's middle in its picture
const seal = (g, r, cx, cy) => g.drawImage(ART['seal-' + waxOf(r)], cx - SX, cy - SY);

/* THE SEAL IN PIECES, cut from its picture once a rarity: nine shards, each with where it flies, and the borders between them (the cracks) */
const SHARDS = new Map();
function shardsOf(doc, r) {
  const k = waxOf(r), had = SHARDS.get(k);
  if (had) return had;
  const img = ART['seal-' + k], w = img.width, h = img.height, src = canvasOf(doc, w, h), s = src.getContext('2d', { willReadFrequently: true });
  s.drawImage(img, 0, 0);
  const px = readsTrue(doc) ? s.getImageData(0, 0, w, h).data : null;
  const at = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 + hash(i, 1, 77), d = 17 * (i % 3 ? 0.62 : 0.25); return [Math.cos(a) * d, Math.sin(a) * d]; });
  const parts = at.map((p) => ({ c: canvasOf(doc, w, h), vx: p[0] * 4.2 + (hash(Math.floor(p[0] * 9), 2, 3) - 0.5) * 16, vy: p[1] * 2.4 - 26 - hash(Math.floor(p[1] * 9), 4, 3) * 18 }));
  const cracks = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px ? px[(y * w + x) * 4 + 3] < 128 : Math.hypot(x - SX, y - SY) > 17) continue;
    const X = x - SX, Y = y - SY, jig = (hash(X, Y, 8) - 0.5) * 1.2;
    let best = 1e9, next = 1e9, who = 0;
    at.forEach((p, i) => { const d = Math.hypot(X - p[0], Y - p[1]) + jig; if (d < best) { next = best; best = d; who = i; } else if (d < next) next = d; });
    parts[who].c.getContext('2d').drawImage(src, x, y, 1, 1, x, y, 1, 1);
    if (Y <= 17 && next - best < 1.05) cracks.push([X, Y, Math.hypot(X, Y)]);
  }
  const out = { parts, cracks };
  SHARDS.set(k, out);
  return out;
}

/* ── The scroll: its two drawn ends meet under the seal, so any width from 80 to 198 keeps both ── */
const strapsAt = (w) => { const a = Math.round(w * 0.17); return [a, w - 11 - a]; };
function scroll(g, cx, w, { straps = true, sealed = '', dim = 0, dy = 0 } = {}) {
  const x = Math.round(cx - w / 2), y = MID - 17 - dy, l = w >> 1;
  const paint = (c, X, Y) => {
    c.drawImage(ART.roll, 0, 0, l, 36, X, Y, l, 36); c.drawImage(ART.roll, 198 - (w - l), 0, w - l, 36, X + l, Y, w - l, 36);
    if (straps) { const s = strapsAt(w); c.drawImage(ART['strap-l'], X + s[0], Y); c.drawImage(ART['strap-r'], X + s[1], Y); }
    if (sealed) seal(c, sealed, X + l, Y + 17);
  };
  if (!dim) { paint(g, x, y); return; }
  const c = canvasOf(g.canvas.ownerDocument, w, 60), k = c.getContext('2d');
  paint(k, 0, 6);
  k.globalCompositeOperation = 'source-atop'; k.globalAlpha = Math.min(0.78, dim); k.fillStyle = P.void; k.fillRect(0, 0, w, 60);
  g.drawImage(c, x, y - 6);
}
/* one rarity's scrolls on each other, at most three, slightly out of line; the count says the rest */
function stack(g, s, less = 0, dim = 0) {
  const n = Math.min(3, s.n - less);
  for (let i = n - 1; i >= 0; i--) {
    const o = Math.min(2, less ? i + 1 : i);
    scroll(g, s.cx + [0, -6, 7][o], s.w, { sealed: o === 0 ? s.r : '', dim: dim + [0, 0.16, 0.32][o], dy: [0, 9, 17][o] });
  }
}
const SPOTS = Object.freeze({ 1: [[165, 198]], 2: [[86, 138], [244, 138]], 3: [[57, 94], [165, 94], [273, 94]] });
export const layOf = (stacks) => stacks.slice(0, 3).map((s, i, all) => ({ r: s.r, n: s.n, cx: SPOTS[all.length][i][0], w: SPOTS[all.length][i][1] }));

/* ── The rarity on the open sheet: a ribbon round each roller, and the hearth's arch inked for it (Rare a blue keystone; Very Rare every
   other stone violet, silver between; a Signature gilt stones and a lit hearth) ── */
function band(g, r, y, h, w) {
  const T = ART.tones, tone = T[waxOf(r)], edge = r === 'signature' ? T.gilt : r === 'very_rare' ? T.silver : tone, x = Math.round((W - w) / 2);
  for (const at of [x + 12, x + w - 17]) for (let i = 0; i < h; i++) {
    const q = i / (h - 1), c = q < 0.12 || q > 0.88 ? 0 : q < 0.4 ? 3 : q < 0.65 ? 2 : 1;
    g.fillStyle = tone[c]; g.fillRect(at, y + i, 5, 1);
    if (r !== 'rare' && c) { g.fillStyle = edge[c + 1]; g.fillRect(at, y + i, 1, 1); g.fillRect(at + 4, y + i, 1, 1); }
  }
}
const INKED = new Map();
function inkedSheet(doc, p, r) {
  const had = INKED.get(r);
  if (had) return had;
  const base = openSheet(doc, p);
  if (!Object.hasOwn(WAX, r)) return base;   // an ordinary find's: plain paper, no ribbon and no colored stone
  const canvas = canvasOf(doc, W, H), g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(base.canvas, 0, 0);
  const d = g.getImageData(0, 0, W, H).data, T = ART.tones, tone = T[waxOf(r)], cx = 53, cy = 47;
  const on = (x, y, c, a) => { const i = (y * W + x) * 4; if (d[i + 3] < 255 || d[i] < 120) return; g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, 1, 1); g.globalAlpha = 1; };
  for (let y = cy - 31; y <= cy; y++) for (let x = cx - 31; x <= cx + 31; x++) {
    const dx = x - cx, dy = (cy - y) / 0.98, R = Math.hypot(dx, dy);
    if (R < 26 || R > 30.4) continue;
    const s = Math.min(8, Math.floor(Math.atan2(dy, dx) / Math.PI * 9)), h = hash(x, y, 61);
    if (s === 4) on(x, y, tone[h < 0.3 ? 3 : 2], 0.8);
    else if (r === 'very_rare') on(x, y, s % 2 ? T.silver[3] : tone[3], s % 2 ? 0.4 : 0.5);
    else if (r === 'signature') on(x, y, T.gilt[h < 0.25 ? 4 : h > 0.8 ? 2 : 3], s % 2 ? 0.75 : 0.5);
  }
  if (r !== 'rare') for (const s of [-1, 1]) for (let y = cy; y < cy + 30; y++) for (let R = 26; R < 31; R++) {
    const odd = ((y - cy) >> 3) % 2;
    if (r === 'signature') on(cx + s * R, y, T.gilt[hash(R, y, 62) < 0.25 ? 4 : 3], odd ? 0.75 : 0.5); else on(cx + s * R, y, odd ? T.silver[3] : tone[3], odd ? 0.4 : 0.5);
  }
  if (r === 'signature') for (let y = cy - 20; y < cy + 29; y++) for (let x = cx - 23; x <= cx + 23; x++) {
    const k = Math.hypot((x - cx) / 24, (y - cy - 26) / 44);
    if (k < 1 && (x + y) % 2 === 0 && hash(x, y, 63) < (1 - k) * 0.8) on(x, y, p['coal-2'], 0.5);
  }
  const out = { canvas, embers: base.embers };
  INKED.set(r, out);
  return out;
}

/* the sparks of a break: [vx, vy, life, size, hot], the same burst each time */
const SPARKS = Object.freeze(Array.from({ length: 34 }, (_, i) => {
  const a = hash(i, 1, 50) * Math.PI * 2, v = 0.35 + hash(i, 2, 50);
  return Object.freeze([Math.cos(a) * v, Math.sin(a) * v - 0.6, 0.25 + hash(i, 3, 50) * 0.55, hash(i, 4, 50) < 0.3 ? 2 : 1, hash(i, 5, 50) < 0.22 ? 1 : 0]);
}));
const FIRE = Object.freeze(['coal-0', 'coal-1', 'coal-2', 'coal-3', 'coal-2', 'coal-1']);

/* ── A GRAND SEAL'S LIGHT, in its wax's own steps (wax.png), whole px and no blur ── */
/* the rays of the break: [angle, how far, how wide]; and its second burst, wider and slower than SPARKS */
const RAYS = Object.freeze(Array.from({ length: 16 }, (_, i) => Object.freeze([(i + hash(i, 1, 90) * 0.7) / 16 * Math.PI * 2, 70 + hash(i, 2, 90) * 90, i % 4 ? 1 : 2])));
const STARS = Object.freeze(Array.from({ length: 46 }, (_, i) => {
  const a = hash(i, 1, 91) * Math.PI * 2, v = 0.7 + hash(i, 2, 91) * 1.5;
  return Object.freeze([Math.cos(a) * v, Math.sin(a) * v * 0.7 - 0.35, 0.5 + hash(i, 3, 91) * 0.8, i % 5 ? 1 : 2]);
}));
/* round a waiting seal: [dx, dy, phase], a few px that catch the light in turn */
const GLINTS = Object.freeze([[-21, -9, 0], [19, -15, 2], [24, 4, 4], [-25, 5, 5], [-13, -20, 3], [9, -21, 1]]);
function glints(g, r, cx, cy, now) {
  const tone = ART.tones[waxOf(r)], beat = Math.floor(now / 210);
  for (const [dx, dy, at] of GLINTS) {
    const k = (beat + at * 2) % 12;
    if (k > 2) continue;
    g.fillStyle = tone[k === 1 ? 5 : 4];
    g.fillRect(cx + dx, cy + dy, 1, 1);
    if (k === 1) { g.fillRect(cx + dx - 1, cy + dy, 3, 1); g.fillRect(cx + dx, cy + dy - 1, 1, 3); }
  }
}
function rays(g, r, d) {
  const tone = ART.tones[waxOf(r)], far = Math.min(1, d / 0.2), near = Math.max(0, (d - 0.1) / 0.36);
  for (const [a, len, wide] of RAYS) for (let q = 16 + near * len; q < len * far; q++) {
    if (hash(Math.floor(q), Math.floor(a * 40), 92) < q / len * 0.55) continue;   // it frays as it goes out
    g.fillStyle = tone[q < len * 0.45 ? 5 : 4];
    g.fillRect(Math.round(165 + Math.cos(a) * q), Math.round(MID + Math.sin(a) * q * 0.72), wide, wide);
  }
}

/** One frame of the sheet. `now` (ms) moves the embers. False until the page's art is here. */
export function drawSheet(canvas, { lay = [], rarity, at = null, from = null, now = 0 }) {
  const doc = canvas.ownerDocument, p = palette(doc), g = canvas.getContext('2d');
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  g.clearRect(0, 0, W, H);
  if (!P || !art(doc)) return false;
  if (at === null) { for (const s of lay) { stack(g, s, 0, s.r === rarity ? 0 : 0.42); if (isGrand(s.r)) glints(g, s.r, s.cx, MID, now); } return true; }
  const t = at, frame = Math.floor(now / 140), far = Math.max(0, Math.min(1, (t - ROLL) / UNROLL)), open = far >= 1 ? 1 : Math.min(1, Math.round((1 - (1 - far) ** 3) * 28) / 28);
  /* the chosen scroll comes to the middle, the rest fade behind it */
  const g0 = Math.min(1, t / 0.24), go = g0 * g0 * (3 - 2 * g0), f = from || { cx: 165, w: 198 };
  const X = Math.round(f.cx + (165 - f.cx) * go), wide = Math.round((f.w + (198 - f.w) * go) / 2) * 2;
  if (t < ROLL + 0.1) {
    g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.1) * 2.2);
    if (g.globalAlpha > 0) for (const s of lay) stack(g, s, s.r === rarity ? 1 : 0, 0.42);
    g.globalAlpha = 1;
  }
  if (open > 0) {
    const top = Math.round((MID - 15) * (1 - open)) + 1, foot = Math.round(MID + 15 + (H - 24 - MID) * open), w = Math.round(198 + (W - 22 - 198) * Math.min(1, open * 1.7));
    const sx = open < 1 ? Math.max(0, Math.round((W - w) / 2) + 2) : 0, sw = W - sx * 2, sheet = inkedSheet(doc, p, rarity);
    g.drawImage(sheet.canvas, sx, top + 4, sw, foot - top - 2, sx, top + 4, sw, foot - top - 2);
    for (const [x, y, phase] of sheet.embers) {
      const k = (frame + phase * 2 + x) % (t < 2.6 ? 6 : 9);
      if (k < 6 && y > top + 4 && y < foot && x >= sx && x < sx + sw) { const f = (k + phase) % 6; g.fillStyle = isGrand(rarity) ? ART.tones[waxOf(rarity)][Math.min(5, f + 1)] : p[FIRE[f]]; g.fillRect(x, y, 1, 1); }
    }
    const fat = Math.round(8 + (1 - open) * 9), up = Math.round((fat - 8) / 2);
    for (const y of [top - up, foot - 2 - up]) { roll(g, p, y, fat, w); if (Object.hasOwn(WAX, rarity)) band(g, rarity, y, fat, w); }
  } else {
    const shake = t > 0.24 && t < CRACK ? Math.round(Math.sin(t * 70) * Math.min(1, t * 4)) : 0;
    scroll(g, X + shake, wide, { straps: t < BURST, sealed: t < BURST ? rarity : '' });
    if (t > 0.2 && t < BURST) {
      const k = Math.min(1, (t - 0.2) / (CRACK - 0.2)) * 20.4;
      const lit = isGrand(rarity) ? ART.tones[waxOf(rarity)][5] : p.void;
      for (const [x, y, d] of shardsOf(doc, rarity).cracks) if (d <= k) { g.fillStyle = d <= k - 5 ? lit : p.void; g.fillRect(X + shake + x, MID + y, 1, 1); }
    }
  }
  if (t >= BURST && t < 1.9) {
    const d = t - BURST, fall = Math.round(d * d * 150 + d * 14), q = d + 0.03, s = strapsAt(198), tone = ART.tones[waxOf(rarity)];
    if (MID - 17 + fall < H + 10) { g.drawImage(ART['strap-l'], Math.round(66 + s[0] - d * 16), MID - 17 + fall); g.drawImage(ART['strap-r'], Math.round(66 + s[1] + d * 16), MID - 17 + fall); }
    if (isGrand(rarity)) {
      rays(g, rarity, d);
      for (const [vx, vy, life, size] of STARS) if (d <= life) { g.fillStyle = tone[d < life * 0.6 ? 5 : 3]; g.fillRect(Math.round(165 + vx * d * 96), Math.round(MID + vy * d * 80 + d * d * 46), size, size); }
    }
    for (const c of shardsOf(doc, rarity).parts) g.drawImage(c.c, Math.round(165 - SX + c.vx * q), Math.round(MID - SY + c.vy * q + q * q * 165));
    for (const [vx, vy, life, size, hot] of SPARKS) if (d <= life) { g.fillStyle = hot ? p['coal-2'] : tone[size > 1 ? 3 : 4]; g.fillRect(Math.round(165 + vx * d * 90), Math.round(MID + vy * d * 70 + d * d * 80), size, size); }
  }
  return true;
}

/** The seal alone, 22 art px square. */
export function drawSeal(canvas, rarity) {
  if (!art(canvas.ownerDocument)) return false;
  if (canvas.width !== 22) { canvas.width = 22; canvas.height = 22; }
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 22, 22);
  g.drawImage(ART['bag-' + waxOf(rarity)], 0, 0);
  return true;
}

/** Art px a hero stands on. */
export const PLACE = 55;
/** The hearthstone, one place a hero, the coals lit under the chosen one. */
export function drawLedge(canvas, n, sel, tick) {
  const p = palette(canvas.ownerDocument), w = n * PLACE;
  if (canvas.width !== w || canvas.height !== LEDGE_H) { canvas.width = w; canvas.height = LEDGE_H; }
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, w, LEDGE_H);
  if (!P) return false;
  const box = (x, y, bw, bh, c) => { g.fillStyle = p[c]; g.fillRect(x, y, bw, bh); };
  for (let x = 2; x < w - 2; x++) {
    const dip = hash(x >> 2, 0, 31) < 0.25 ? 1 : 0;
    box(x, 1 + dip, 1, 1, 'void'); box(x, 2 + dip, 1, 5 - dip, 'iron-1'); box(x, 2 + dip, 1, 1, hash(x, 1, 32) < 0.3 ? 'iron-1' : 'iron-2');
    for (let y = 3; y < 7; y++) if (hash(x, y, 33) < 0.12) box(x, y, 1, 1, 'iron-0');
    box(x, 7, 1, 1, 'void'); box(x, 8, 1, 4, 'raised'); box(x, 8, 1, 1, 'iron-0'); box(x, 12, 1, 1, 'void');
  }
  for (let i = 0; i < n; i++) {
    const from = i * PLACE, cx = from + 27;
    if (i) { box(from, 2, 1, 5, 'void'); box(from, 8, 1, 4, 'void'); }
    box(cx - 9, 4, 19, 2, 'raised'); box(cx - 6, 6, 13, 1, 'iron-0'); box(cx - 17, 9, 35, 2, 'void');
    if (i === sel) for (let x = -16; x < 17; x++) {
      const q = hash(x, 2, 41), out = Math.abs(x) / 17;
      if (q < out * 0.7) continue;
      const k = Math.floor(hash(x, tick >> 1, 42) * 3);
      box(cx + x, 10, 1, 1, 'coal-0'); box(cx + x, 9, 1, 1, ['coal-1', 'coal-2', 'torch-0'][k]);
      if (q > 0.8 && out < 0.7) box(cx + x, 8, 1, 1, k ? 'coal-3' : 'coal-2');
    }
  }
  return true;
}
