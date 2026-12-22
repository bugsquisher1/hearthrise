// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-parchment.js — THE HUNT REPORT'S SHEET: a rolled parchment under a wax seal, the seal breaking, and the sheet
// unrolled with burnt edges (?ui=iron; owner's Hunt Report design, art/ui-concepts/2026-12-21/report).
//
// Drawn in code, 330 x 98 art px, always at a whole scale (the page's --m-ap). The wax takes the colour of the find's rarity, which is all a
// sealed Rare tells. Every colour is a token, read once a page. Nothing here knows a server number.
//   drawSheet(canvas, { rarity, at })    one frame: `at` seconds since the seal broke, null while it is whole, SHEET_DONE or more for the open sheet
//   drawSeal(canvas, rarity)             the seal alone at 24 px, for the one square
//   drawLedge(canvas, n, sel, tick)      the hearthstone `n` heroes stand on, coals lit under hero `sel`
// ════════════════════════════════════════════════════════════════════════
export const SHEET = Object.freeze([330, 98]);
export const LEDGE_H = 14;
/** Seconds: when the ink may show, and when nothing moves but the embers. */
export const SHEET_INK = 0.86, SHEET_DONE = 1.6;

const NAMES = Object.freeze(['void', 'ink', 'ink-2', 'bronze-2', 'bronze-3', 'iron-0', 'iron-1', 'iron-2', 'raised', 'torch-0', 'torch-1', 'paper-0', 'paper-1', 'paper-2', 'paper-3', 'paper-4',
  'burn-0', 'burn-1', 'burn-2', 'coal-0', 'coal-1', 'coal-2', 'coal-3']);
/* the rarity's colour, as the sockets and names have it (tokens.css --rar-*; a Signature is unique) */
const WAX_TOKEN = Object.freeze({ rare: '--rar-rare', very_rare: '--rar-legendary', signature: '--rar-unique' });
let P = null;
const WAX = new Map();

function palette(doc) {
  if (P) return P;
  const css = doc.defaultView.getComputedStyle(doc.documentElement);
  const got = Object.fromEntries(NAMES.map((n) => [n, css.getPropertyValue('--m-' + n).trim()]));
  if (!got['paper-1']) return got;   // the sheet has not landed yet: draw again on the next frame
  for (const [r, token] of Object.entries(WAX_TOKEN)) WAX.set(r, ramp(css.getPropertyValue(token).trim()));
  P = got;
  return P;
}
/* four steps of one colour, dark to lit: wax is deeper than the ring it matches */
function ramp(hex) {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0;
  const at = (k) => 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c * k)).join(',') + ')';
  return [at(0.2), at(0.36), at(0.56), at(0.82)];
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

/* the wax, stamped with the hearth arch and its flame; `half` -1 or 1 draws one side of the break */
function wax(g, tone, cx, cy, R, half = 0) {
  const dot = (x, y, c) => { g.fillStyle = c; g.fillRect(cx + x, cy + y, 1, 1); };
  for (let y = -R - 1; y <= R + 1; y++) for (let x = -R - 1; x <= R + 1; x++) {
    const crack = (Math.abs(y) * 3) % 4 > 1 ? 1 : 0;
    if (half && (half < 0 ? x >= crack : x < crack)) continue;
    const d = Math.hypot(x, y), rim = R + Math.sin(Math.atan2(y, x) * 5 + 1) * 0.8;
    if (d > rim) continue;
    const arch = Math.hypot(x, y + R * 0.05), side = Math.abs(x) >= R * 0.42 && Math.abs(x) < R * 0.6;
    const stamp = (y <= R * 0.1 && arch > R * 0.42 && arch < R * 0.6) || (y > R * 0.1 && y < R * 0.5 && side) || (y === Math.round(R * 0.5) && Math.abs(x) < R * 0.62);
    const flame = Math.abs(x) <= (y > 1 ? 2 : y > -1 ? 1 : 0) && y >= -R * 0.24 && y < R * 0.42;
    dot(x, y, d > rim - 1 || flame ? tone[0] : d > R * 0.72 ? (x + y < -2 ? tone[3] : x + y > R * 0.7 ? tone[1] : tone[2]) : stamp || (d > R * 0.72 - 1 && x + y < 0) ? tone[1] : tone[2]);
  }
}

/* the sparks of a break: [vx, vy, life, size], the same burst each time */
const SPARKS = Object.freeze(Array.from({ length: 26 }, (_, i) => {
  const a = hash(i, 1, 50) * Math.PI * 2, v = 0.4 + hash(i, 2, 50);
  return Object.freeze([Math.cos(a) * v, Math.sin(a) * v - 0.5, 0.3 + hash(i, 3, 50) * 0.6, hash(i, 4, 50) < 0.3 ? 2 : 1]);
}));
const MID = 48;

/** One frame of the sheet. `now` (ms) moves the embers. */
export function drawSheet(canvas, { rarity, at, now }) {
  const doc = canvas.ownerDocument, p = palette(doc), g = canvas.getContext('2d'), tone = WAX.get(rarity) || WAX.get('rare');
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  g.clearRect(0, 0, W, H);
  if (!P || !tone) return false;
  const t = at === null ? 0 : at, frame = Math.floor(now / 140);
  const far = Math.max(0, Math.min(1, (t - 0.38) / 0.5)), open = Math.round((1 - (1 - far) ** 3) * 12) / 12;
  if (open > 0) {
    const top = Math.round((MID - 9) * (1 - open)) + 1, foot = Math.round(MID + 9 + (H - 18 - MID) * open), w = Math.round(214 + (W - 236) * Math.min(1, open * 2));
    const sx = open < 1 ? Math.max(0, Math.round((W - w) / 2) + 2) : 0, sw = W - sx * 2, sheet = openSheet(doc, p);
    g.drawImage(sheet.canvas, sx, top + 4, sw, foot - top - 2, sx, top + 4, sw, foot - top - 2);
    const fire = ['coal-0', 'coal-1', 'coal-2', 'coal-3', 'coal-2', 'coal-1'];
    for (const [x, y, phase] of sheet.embers) {
      const k = (frame + phase * 2 + x) % (t < 2.2 ? 6 : 9);
      if (k < 6 && y > top + 4 && y < foot && x >= sx && x < sx + sw) { g.fillStyle = p[fire[(k + phase) % 6]]; g.fillRect(x, y, 1, 1); }
    }
    roll(g, p, top, 8, w); roll(g, p, foot - 2, 8, w);
  } else {
    roll(g, p, MID - 10, 20, 214);
    for (const x of [96, 234]) { g.fillStyle = p['burn-1']; g.fillRect(x - 1, MID - 11, 6, 22); g.fillStyle = p['bronze-2']; g.fillRect(x, MID - 11, 4, 22); g.fillStyle = p['bronze-3']; g.fillRect(x + 1, MID - 10, 1, 20); }
    if (t < 0.08) wax(g, tone, W / 2, MID, 14);
  }
  if (t >= 0.08 && t < 1.1) {
    const drop = Math.round(t * t * 150), apart = Math.round(t * 34);
    for (const side of [-1, 1]) wax(g, tone, W / 2 + side * (1 + apart), MID + drop, 14, side);
    for (const [vx, vy, life, size] of SPARKS) if (t < life) {
      g.fillStyle = p[t < life * 0.4 ? 'coal-3' : t < life * 0.7 ? 'torch-0' : 'coal-1'];
      g.fillRect(Math.round(W / 2 + vx * t * 70), Math.round(MID + vy * t * 60 + t * t * 50), size, size);
    }
  }
  return true;
}

/** The seal alone, 24 art px square. */
export function drawSeal(canvas, rarity) {
  palette(canvas.ownerDocument);
  const tone = WAX.get(rarity) || WAX.get('rare');
  if (!tone) return false;
  if (canvas.width !== 24) { canvas.width = 24; canvas.height = 24; }
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, 24, 24);
  wax(g, tone, 12, 12, 10);
  return true;
}

/** The hearthstone, one place a hero, the coals lit under the chosen one. */
export function drawLedge(canvas, n, sel, tick) {
  const p = palette(canvas.ownerDocument), w = W;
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
    const from = Math.round(w * i / n), cx = Math.round(w * (i + 0.5) / n);
    if (i) { box(from, 2, 1, 5, 'void'); box(from, 8, 1, 4, 'void'); }
    box(cx - 9, 4, 19, 2, 'raised'); box(cx - 17, 9, 35, 2, 'void');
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
