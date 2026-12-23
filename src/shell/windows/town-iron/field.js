// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/field.js — THE FARM'S FIELD, SEEN FROM ABOVE (?ui=iron; ../farm-iron.js).
//
// Pixel drawing only, at one art pixel to two screen pixels, ported from the owner-approved prototype (2026-12-22,
// art/ui-concepts/2026-12-22/town/farm.js): soil beds with the World's own crops in them, worn paths, the shed, and the ground later deeds
// dig, pegged and strung for the next one. What stands in each bed is the caller's, read from the server.
// ════════════════════════════════════════════════════════════════════════
import { IMG, rn, lit, std, pxCanvas } from './brush.js';

/* a bed's size, the most beds to a row, the ground above the first row and each row's height with its board */
export const BED = Object.freeze({ w: 74, h: 48, cols: 4, head: 54, row: 67, board: 11 });

/** Where everything lies in a field `w` by `h` screen px holding `n` beds and up to `more` lots after them: { w, h, cols, gap, lots, rows, at(i) } in art px.
    A narrow window gives fewer beds a row and scrolls: at 955 px wide the third and fourth of every row stood past the frame, out of reach (review T134). */
export function fieldPlan(w, h, n, more) {
  const wide = w / 2 - 7, cols = Math.max(1, Math.min(BED.cols, Math.floor((wide - 4) / (BED.w + 4)))), gap = Math.max(4, Math.floor((wide - cols * BED.w) / (cols + 1)));
  const fit = Math.max(1, Math.floor((h / 2 - BED.head - 4) / BED.row)) * cols;
  const lots = Math.min(more, Math.max(more ? 1 : 0, fit - n)), rows = Math.ceil((n + lots) / cols);
  const tall = Math.floor(Math.max(h / 2, BED.head + rows * BED.row + 8));
  return { w: Math.floor(w / 2 - (tall * 2 > h ? 6 : 0)), h: tall, cols, gap, lots, rows, at: (i) => [gap + (i % cols) * (BED.w + gap) + 4, BED.head + Math.floor(i / cols) * BED.row] };
}

const GRASS = Object.freeze(['#d8c36a', '#d5d0c2', '#b86a5a', '#8f86b0']);
/* a crop's six plants in a bed, or as many as `cols` by two of them */
export function crop(x, id, stage, X, Y, cols, step, first, drop) {
  const im = IMG['c_' + id + '_' + stage];
  if (!im) return;
  for (let k = 0; k < cols * 2; k++) {
    const cx = X + first + (k % cols) * step, cy = Y + drop + Math.floor(k / cols) * 21;
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.fillRect(cx - 6, cy, 12, 2);
    x.drawImage(im, Math.round(cx - im.width / 2), Math.round(cy + 3 - im.height));
  }
}
function soil(x, X, Y, W, H) {
  if (!IMG.till) return;
  x.save();
  x.beginPath();
  x.rect(X, Y, W, H);
  x.clip();
  for (let yy = 0; yy < H; yy += 32) for (let xx = 0; xx < W; xx += 32) x.drawImage(IMG.till, 0, 96, 32, 32, X + xx, Y + yy, 32, 32);
  x.restore();
}

/* grass, its patches, and the paths feet have worn: down from the shed, along each row of beds, out at the gate */
function ground(r, x, p, rnd) {
  if (IMG.till) for (let Y = 0; Y < p.h; Y += 32) for (let X = 0; X < p.w; X += 32) x.drawImage(IMG.till, 64, 32, 32, 32, X, Y, 32, 32);
  x.fillStyle = 'rgba(16,20,12,.4)';
  x.fillRect(0, 0, p.w, p.h);
  for (let i = 0; i < 16; i++) {
    const X = rnd() * p.w, Y = rnd() * p.h, W = 14 + rnd() * 30, H = 6 + rnd() * 12, c = i % 2 ? 'rgba(94,122,58,.16)' : 'rgba(14,24,10,.2)';
    for (let y = -H; y < H; y += 2) { const q = W * Math.sqrt(1 - (y * y) / (H * H)); r((X - q + rnd() * 4) | 0, (Y + y) | 0, (2 * q) | 0, 2, c); }
  }
  const walk = (x0, y0, x1, y1, W) => {
    const N = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0, flat = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    for (let i = 0; i <= N; i++) {
      const k = i / N, sway = Math.sin(k * 7 + x0) * 2, X = x0 + (x1 - x0) * k + (flat ? 0 : sway), Y = y0 + (y1 - y0) * k + (flat ? sway : 0), q = W + ((rnd() * 2.4) | 0);
      if (flat) r(X | 0, (Y - q / 2) | 0, 1, q, '#665036'); else r((X - q / 2) | 0, Y | 0, q, 1, '#665036');
      if (rnd() < 0.35) r((X - (flat ? 0 : q / 2) + rnd() * (flat ? 1 : q)) | 0, (Y - (flat ? q / 2 : 0) + rnd() * (flat ? q : 1)) | 0, 3, 1, rnd() < 0.5 ? '#7a6143' : '#4b3926');
      if (rnd() < 0.06) r((X + (flat ? 0 : rnd() * q - q / 2)) | 0, (Y + (flat ? rnd() * q - q / 2 : 0)) | 0, 3, 2, '#6f6b5f');
    }
  };
  for (let k = 1; k <= p.rows; k++) walk(0, BED.head + k * BED.row - 10, p.w, BED.head + k * BED.row - 10, 7);
  walk(0, BED.head - 9, p.w, BED.head - 9, 8);
  walk(p.mid, BED.head - 9, p.mid, Math.min(p.h, p.foot + 60), 8);
  walk(48, 40, 62, BED.head - 9, 9);
}
/* flowers, tufts and stones wherever no one walks */
function wild(r, p, total, rnd) {
  const taken = (X, Y) => { for (let i = 0; i < total; i++) { const [a, b] = p.at(i); if (X > a - 7 && X < a + BED.w + 5 && Y > b - 7 && Y < b + BED.h + 16) return true; } return false; };
  for (let i = 0; i < 150; i++) {
    const X = (rnd() * p.w) | 0, Y = (rnd() * p.h) | 0, k = rnd();
    if (taken(X, Y)) continue;
    if (k < 0.46) { r(X, Y, 1, 3, '#5d7d3f'); r(X + 2, Y + 1, 1, 2, '#44632f'); r(X - 2, Y + 1, 1, 2, '#44632f'); }
    else if (k < 0.72) { r(X, Y, 2, 2, GRASS[i % 4]); r(X, Y, 1, 1, '#f0e6c6'); r(X, Y + 2, 1, 2, '#3b5729'); }
    else if (k < 0.86) { r(X, Y + 1, 5, 3, '#17150f'); r(X, Y, 4, 3, '#6f6b5f'); r(X, Y, 3, 1, '#938e80'); }
  }
}
/* the shed with its lit window, a can by the door sized to the hand that carries it, a hoe on the wall */
function shed(r, x, X, Y) {
  r(X + 2, Y - 2, 60, 4, 'rgba(0,0,0,.35)');
  r(X + 3, Y - 28, 52, 28, '#120c07');
  for (let i = 0; i < 50; i += 6) { r(X + 4 + i, Y - 27, Math.min(6, 50 - i), 26, i % 12 ? '#5a3f26' : '#644729'); r(X + 4 + i, Y - 27, 1, 26, '#33210f'); }
  r(X + 4, Y - 3, 50, 2, '#4a443c');
  for (let y = 0; y < 15; y++) {
    const q = (6 + y * 1.7) | 0;
    r(X + 28 - q, Y - 41 + y, 2 * q + 2, 1, '#120c07');
    r(X + 29 - q, Y - 41 + y, 2 * q, 1, y % 4 === 0 ? '#97693f' : y % 4 === 3 ? '#4a2f1c' : '#7a5433');
  }
  r(X - 1, Y - 26, 60, 3, '#120c07');
  r(X, Y - 26, 58, 1, '#8a6039');
  r(X + 12, Y - 20, 15, 20, '#120c07');
  r(X + 13, Y - 19, 13, 19, '#1c120b');
  r(X + 13, Y - 19, 3, 19, '#74502f');
  r(X + 13, Y - 19, 1, 19, '#a8784a');
  r(X + 36, Y - 19, 11, 9, '#120c07');
  r(X + 37, Y - 18, 9, 7, '#e0a04c');
  r(X + 41, Y - 18, 1, 7, '#3a2416');
  lit(x, X + 41, Y - 12, 22, 0.3);
  const a = X + 60;
  r(a + 1, Y - 1, 11, 2, 'rgba(0,0,0,.35)');
  r(a + 1, Y - 8, 8, 8, '#0c0d0f');
  r(a + 2, Y - 7, 6, 6, '#7d868d');
  r(a + 2, Y - 7, 2, 6, '#aeb7bd');
  r(a + 2, Y - 4, 6, 1, '#5a636a');
  r(a + 3, Y - 10, 4, 2, '#0c0d0f');
  r(a + 4, Y - 10, 2, 1, '#aeb7bd');
  for (let k = 0; k < 4; k++) r(a + 8 + k, Y - 4 - k, 2, 2, '#7d868d');
  r(a + 11, Y - 9, 3, 2, '#aeb7bd');
  r(a - 1, Y - 6, 2, 4, '#7d868d');
  for (let k = 0; k < 24; k++) r(X + 55 + ((k * 0.12) | 0), Y - 26 + k, 1, 1, '#a8784a');
  r(X + 52, Y - 27, 5, 2, '#8b949b');
}
/* what stands along the back fence and, where the window is tall enough, in the yard under the beds */
function yard(r, x, p) {
  for (let X = 88; X < p.w; X += 37) std(x, 'fence2', X, 26);
  std(x, 'fence2', -16, 26);
  shed(r, x, 20, 48);
  const T = (k, X, Y) => std(x, k, X, Y, { shade: 1 });
  T('bushA', p.w * 0.44, 27);
  T('scare', p.w * 0.56, 41);
  T('bushA', p.w * 0.83, 24);
  T('well', p.w - 38, 46);
  /* the front fence closes the field wherever it fits under the beds; the yard stands before it where there is room for one */
  const room = p.h - p.foot, y = p.h - 2;
  if (room < 20) return;
  if (room > 44) {
    T('pumpk', 10, y - 9);
    T('coldf', 44, y - 24);
    T('wagon', p.w - 52, y - 18);
    T('ducks', p.w - 112, y - 10);
    T('hives', p.mid + 20, y - 22);
    T('bushA', 86, y - 4);
  }
  for (let X = -4; X < p.w; X += 37) if (Math.abs(X + 18 - p.mid) > 30) std(x, 'fence2', X, p.h + 4);
  std(x, 'gate', p.mid - 15, p.h + 3);
}
/* one bed: its boards, its soil (dark while it is wet), its crop, and a glow over what is ready */
function bed(r, x, b, X, Y, rnd) {
  const { w: W, h: H } = BED;
  r(X - 2, Y - 2, W + 4, H + 4, '#120c07');
  r(X - 1, Y - 1, W + 2, H + 2, '#5a3f26');
  r(X - 1, Y - 1, W + 2, 1, '#7d5a37');
  r(X - 1, Y + H, W + 2, 1, '#33210f');
  for (const [a, c] of [[X - 2, Y - 2], [X + W - 1, Y - 2], [X - 2, Y + H - 1], [X + W - 1, Y + H - 1]]) r(a, c, 3, 3, '#8a6039');
  soil(x, X, Y, W, H);
  if (b && b.wet) {
    x.fillStyle = 'rgba(16,24,34,.42)';
    x.fillRect(X, Y, W, H);
    for (let k = 0; k < 9; k++) { const a = X + 3 + ((rnd() * (W - 8)) | 0), c = Y + 3 + ((rnd() * (H - 6)) | 0); r(a, c, 3, 1, '#4f6d86'); r(a + 1, c, 1, 1, '#9fc0d2'); }
  }
  x.fillStyle = 'rgba(0,0,0,.35)';
  x.fillRect(X, Y, W, 2);
  x.fillRect(X, Y, 1, H);
  if (!b) return;
  crop(x, b.crop, b.stage, X, Y, 3, 24, 13, 20);
  if (b.wet) drop(r, X + W - 11, Y + 3);
  if (!b.ready) return;
  const g = x.createRadialGradient(X + W / 2, Y + H / 2, 4, X + W / 2, Y + H / 2, 44);
  g.addColorStop(0, 'rgba(255,196,96,.26)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  x.fillStyle = g;
  x.fillRect(X, Y, W, H);
}
/* a drop of water: this bed is watered */
function drop(r, X, Y) {
  [[3, 1], [3, 1], [2, 3], [1, 5], [0, 7], [0, 7], [1, 5], [2, 3]].forEach(([a, w], y) => r(X + a - 1, Y + y, w + 2, 1, '#0a141c'));
  [[3, 1], [2, 3], [1, 5], [1, 5], [2, 3]].forEach(([a, w], y) => r(X + a, Y + 1 + y, w, 1, '#5fa8d8'));
  r(X + 2, Y + 3, 1, 2, '#c4e8fb');
}
/* ground a later deed will dig: pegged and strung for the next one, only rough grass for the rest */
function lot(r, x, X, Y, near, kind, rnd) {
  const { w: W, h: H } = BED;
  for (let i = 0; i < (near ? 46 : 34); i++) { const a = X + 3 + ((rnd() * (W - 8)) | 0), b = Y + 3 + ((rnd() * (H - 8)) | 0); r(a, b, 1, 4, rnd() < 0.5 ? '#4f7036' : '#3d5a2b'); r(a + 2, b + 1, 1, 3, '#33491f'); }
  for (let i = 0; i < 3; i++) { const a = X + 8 + ((rnd() * (W - 20)) | 0), b = Y + 8 + ((rnd() * (H - 16)) | 0); r(a, b, 5, 3, '#6f6b5f'); r(a, b, 4, 1, '#938e80'); }
  if (!near) {
    if (kind === 0) std(x, 'alder', X + 4, Y + H + 4);
    else if (kind === 1) { std(x, 'bushA', X + 6, Y + 26); std(x, 'bushA', X + 30, Y + 42); }
    else if (kind === 2) { std(x, 'rocks', X + 34, Y + 36); std(x, 'bushA', X + 2, Y + 46); }
    else std(x, 'pine', X + 16, Y + H);
    return;
  }
  for (let k = 0; k < W; k++) { const d = (Math.abs(k / W - 0.5) * -3 + 1.5) | 0; r(X + k, Y + 1 + d, 1, 1, '#9c8a62'); r(X + k, Y + H - 3 + d, 1, 1, '#9c8a62'); }
  for (const [a, b] of [[X - 1, Y - 3], [X + W - 2, Y - 3], [X - 1, Y + H - 7], [X + W - 2, Y + H - 7]]) { r(a, b, 4, 10, '#120c07'); r(a + 1, b + 1, 2, 8, '#8a6039'); r(a + 1, b + 1, 1, 8, '#b98a57'); }
}

/** The field: `beds` [{ crop, stage 0..3, wet, ready } or null], `lots` [true for the next deed's], laid by `plan` (fieldPlan). A canvas. */
export function fieldCanvas(plan, beds, lots) {
  const p = Object.assign({}, plan, { foot: BED.head + plan.rows * BED.row + 2, mid: (plan.gap / 2 + 4 + (BED.w + plan.gap) * Math.ceil(plan.cols / 2) - plan.gap / 2) | 0 }), n = beds.length;
  return pxCanvas(p.w, p.h, (r, x) => {
    const rnd = rn(77);
    ground(r, x, p, rnd);
    wild(r, p, n + lots.length, rnd);
    yard(r, x, p);
    beds.forEach((b, i) => bed(r, x, b, ...p.at(i), rnd));
    lots.forEach((near, j) => {
      let kind = (j * 5 + (lots.indexOf(false) + 3)) % 4;
      if ((kind === 0 || kind === 3) && !(j >= p.cols && !lots[j - p.cols])) kind = kind ? 2 : 1;   // a tree only where it doesn't cover the row above
      lot(r, x, ...p.at(n + j), near, kind, rnd);
    });
    const v = x.createLinearGradient(0, 0, 0, p.h);
    v.addColorStop(0, 'rgba(5,6,8,.35)');
    v.addColorStop(0.16, 'rgba(5,6,8,0)');
    v.addColorStop(1, 'rgba(5,6,8,.12)');
    x.fillStyle = v;
    x.fillRect(0, 0, p.w, p.h);
  });
}

/** One bed close up, over the counter: `h` art px tall, bare with no crop. A canvas. */
export function bedCanvas(id, stage, wet, h) {
  return pxCanvas(186, h, (r, x) => {
    r(0, 0, 186, h, '#120c07');
    soil(x, 1, 1, 184, h - 2);
    if (wet) { x.fillStyle = 'rgba(16,24,34,.45)'; x.fillRect(1, 1, 184, h - 2); }
    if (id) crop(x, id, stage, 0, 0, 6, 29, 20, h > 50 ? 24 : 20);
    x.fillStyle = 'rgba(0,0,0,.4)';
    x.fillRect(1, 1, 184, 2);
    r(0, 0, 186, 1, '#5a3f26');
    r(0, h - 1, 186, 1, '#33210f');
  });
}
