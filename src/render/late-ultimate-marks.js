// src/render/late-ultimate-marks.js - THE LAST SEVEN TREES' ULTIMATE ABILITIES AS HARD PIXELS (Tyler, 2026-12-27), beside last-ultimate-marks.js: same tones, same sheet.
//
// PURE, a function of the effect's age alone; what they are for is src/hunt-view/late-ultimates-fx.js's.
//   spear   the javelin a hero rides, or one turned round in the air
//   straw   the scarecrow: it drops in, sways, and shakes when it is about to burst; straw blown out of it
//   keg     the powder keg on an enemy's back, its fuse burning down
//   cross   the line drawn twice through an enemy's name
//   leaf    pages torn loose, and the ink that runs together under them
//   wheel   the javelin spun before the party
//   gust    the wind under a pack that was bowled over
//   supper  a loaf, a cheese and a mug over the table's heads
import { BIG_MOVE_LOOK, sheet } from './big-move-marks.js';

const { flat } = BIG_MOVE_LOOK, TAU = Math.PI * 2;
const clamp = (v) => Math.max(0, Math.min(1, v));
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
const dot = (put, x, y, r, tone, n) => { for (let u = -Math.ceil(r); u <= r; u++) for (let v = -Math.ceil(r); v <= r; v++) if (Math.hypot(u, v) <= r) put(x + u, y + v, tone, n); };
const picture = (put, rows, tones, x, y, n = 16, S = 1) => rows.forEach((line, v) => [...line].forEach((c, u) => { if (tones[c]) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) put(x + (u - (rows[0].length >> 1)) * S + i, y + (v - rows.length + 1) * S + j, tones[c], n); }));
/* a javelin of `len` art px with its point at (x, y), flying along (ux, uy) */
const javelin = (put, x, y, ux, uy, len, n = 16) => {
  for (let i = 0; i < len; i++) for (let q = -1; q <= 1; q++) put(x - ux * i - uy * q, y - uy * i + ux * q, i < 9 ? (q ? 'steel' : 'steel-lit') : q > 0 ? 'dust-dark' : 'dust', n);
  for (let i = 0; i < 9; i++) { const w = Math.round(i / 2.4); for (let q = -w; q <= w; q++) put(x - ux * i - uy * q, y - uy * i + ux * q, Math.abs(q) === w ? 'steel-dark' : 'steel-lit', n); }
  for (let i = 9; i < 12; i++) for (let q = -2; q <= 2; q++) put(x - ux * i - uy * q, y - uy * i + ux * q, 'blood', n);
};

/** The javelin under the hero that rides it, its point at (x1, y1), and the air behind it back towards (x0, y0). */
export const spearPixels = (x0, y0, x1, y1, len, alpha) => sheet(alpha, (put) => {
  const d = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), ux = d ? Math.cos(a) : 1, uy = d ? Math.sin(a) : 0, back = Math.min(d, 90);
  for (let i = back; i > len * 0.6; i -= 1) for (const q of [-5, 0, 5]) { const k = i / 90; put(x1 - ux * i - uy * q, y1 - uy * i + ux * q, q ? 'steel-lit' : 'snow', Math.round(11 * (1 - k))); }
  javelin(put, x1, y1, ux, uy, len);
});

/* a sack for a head with stitched eyes and mouth, a wide hat, a shirt on a cross of poles, straw at every end */
const STRAW = Object.freeze(['.........kkkkkk.........', '........kDddddDk........', '........kDddddDk........', '......kkkbbbbbbkkk......', '....kkDddddddddddDkk....', '.....kkkwwwwwwwwkkk.....', '........kwewwewk........', '........kwwwwwwk........', '........kwsssswk........', '.s.......kwwwwk.......s.', 'ssskkkkkkkrrrrkkkkkkksss', 'sSskrrRrrrrRrrrrrRrrksSs', 'ssskrrrrrRrrrrRrrrrrksss', '.s.kkkkkkrrrRrrkkkkkk.s.', 's......s.krrrrk.s......s', '.........kRrrRk.........', '.........krrrrk.........', '.........kkkkkk.........', '........sSsssSss........', '.......s.ssSsss.s.......', '...........pP...........', '...........pP...........', '...........pP...........', '...........pP...........', '..........kpPk..........']);
const STRAW_TONE = Object.freeze({ k: 'steel-edge', D: 'dust-dark', d: 'dust', b: 'blood', w: 'spark', e: 'steel-edge', s: 'ember', S: 'spark', r: 'flame-deep', R: 'flame-dark', p: 'dust', P: 'dust-dark' });
/** The scarecrow with its foot at (x, y), at `age` of `ms`. */
export const strawPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const drop = age < 180 ? Math.round((1 - age / 180) * 22) : 0, left = ms - age, shake = left < 900 ? Math.round(Math.sin(age / 22) * (left < 450 ? 2 : 1)) : Math.round(Math.sin(age / 240));
  for (let u = -13; u <= 13; u++) for (let v = -2; v <= 2; v++) if ((u / 13) ** 2 + (v / 2.6) ** 2 <= 1) put(x + u, y + v, 'steel-edge', 8);
  STRAW.forEach((line, v) => picture(put, [line], STRAW_TONE, x + Math.round((shake * (STRAW.length - v)) / STRAW.length) * 2, y - drop - (STRAW.length - 1 - v) * 2 - 1, 16, 2));
  if (left < 900) for (let i = 0; i < 5; i++) { const h = (age / 9 + i * 13) % 46; dot(put, x + Math.sin(i * 9 + age / 90) * 9, y - 6 - h, 2.4 * (1 - h / 60), h < 14 ? 'flame-hot' : h < 30 ? 'ember' : 'flame', 15); }
});
/** Straw and cloth thrown out of it from (x, y), `k` 0 to 1. */
export const chaffPixels = (x, y, k, alpha) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  for (let i = 0; i < 46; i++) {
    const a = spot(i) * TAU, far = (26 + 54 * spot(i + 50)) * (1 - (1 - k) ** 2), up = Math.sin(k * Math.PI) * (14 + 26 * spot(i + 90)), cx = x + Math.cos(a) * far, cy = y + Math.sin(a) * far * flat - up - 14 * (1 - k), turn = a + k * 9 * (i % 2 ? 1 : -1), L = 3 + 3 * spot(i + 7);
    for (let j = -L; j <= L; j++) put(cx + Math.cos(turn) * j, cy + Math.sin(turn) * j * 0.8, i % 6 === 0 ? 'flame-deep' : i % 3 ? 'ember' : 'spark', Math.round(16 * clamp((1 - k) * 2)));
  }
});

const KEG = Object.freeze(['...kkkkkkkkkk...', '..kWwWwwWwwWwk..', '.kssssssssssssk.', '.kWwwWwwwWwwwWk.', 'kwWwwWwrrWwwwWwk', 'kwWwwWrrrrwwwWwk', 'kwWwwWrrrrwwwWwk', 'kwWwwWwrrWwwwWwk', '.kWwwWwwwWwwwWk.', '.kssssssssssssk.', '..kWwWwwWwwWwk..', '...kkkkkkkkkk...']);
const KEG_TONE = Object.freeze({ k: 'steel-edge', w: 'dust', W: 'dust-dark', s: 'steel', r: 'blood' });
/** The keg over the enemy at (x, y), its feet there, at `age` of `ms`: the fuse is as long as the time left, and the keg swells as it ends. */
export const kegPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const left = clamp(1 - age / ms), drop = age < 160 ? Math.round((1 - age / 160) * 20) : 0, big = left < 0.2 && Math.floor(age / 70) % 2 === 0, cy = y - 46 - drop;
  picture(put, KEG, big ? { ...KEG_TONE, w: 'flame', W: 'flame-deep', r: 'flame-hot' } : KEG_TONE, x, cy, 16, 2);
  const L = Math.round(26 * left) + 2; let fx = x, fy = cy - 23;
  for (let i = 0; i < L; i++) { fx = x + Math.sin(i * 0.35) * 4 + i * 0.35; fy = cy - 23 - i * 0.8; for (const q of [0, 1]) put(fx + q, fy, i % 4 < 2 ? 'spark' : 'dust'); }
  dot(put, fx, fy, 2.6, 'flame-hot'); for (let i = 0; i < 9; i++) { const a = spot(i + Math.floor(age / 60)) * TAU, r = 3 + 7 * spot(i * 3 + Math.floor(age / 60)); dot(put, fx + Math.cos(a) * r, fy + Math.sin(a) * r, 0.8, i % 2 ? 'ember' : 'flame-hot'); }
});

/** The line through its name, twice, over the enemy at (x, y), its feet there: drawn at `age`, wet, then dry until `ms`. */
export const crossPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const n = Math.round(16 * clamp((ms - age) / 300)), cy = y - 24;
  for (const [i, s] of [[0, 1], [1, -1]]) {
    const k = clamp((age - i * 150) / 130);
    for (let u = -21; u <= -21 + 42 * k; u += 0.5) { const w = 2.6 - 1.7 * Math.abs(u / 21) + 0.8 * Math.sin(u * 0.9 + i * 2), v = u * 0.72 * s + Math.sin(u * 0.2) * 1.5; for (let q = -w - 1; q <= w + 1; q++) put(x + u, cy + v + q, Math.abs(q) > w ? 'steel-edge' : q < -w * 0.3 ? 'flame' : 'blood', n); }
    if (k === 1) for (const u of [-13, 4, 15]) { const run = Math.min(9, (age - 280) / 90) * (0.5 + spot(u + i * 7)); for (let v = 0; v < run; v++) put(x + u, cy + u * 0.72 * s + 3 + v, 'blood', n); }
  }
});

/** Pages torn out round (x, y), `k` 0 to 1, `size` times as many and as far: they fly up, turn, and fall as the ink under them runs together. */
export const leafPixels = (x, y, k, alpha, size = 1) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  const pool = 20 * size * Math.sin(Math.min(1, k * 1.3) * Math.PI * 0.5) * clamp((1 - k) * 3);
  for (let a = 0; a < TAU; a += 0.04) for (let r = 0; r < pool; r++) if (r < pool * (0.75 + 0.25 * Math.sin(a * 5 + 1))) put(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.45, r > pool * 0.7 ? 'blood' : 'flame-dark', 15);
  for (let i = 0; i < 11 * size; i++) {
    const a = i * 0.9 + k * 7, far = (9 + 19 * spot(i + 4)) * size, up = 10 + 44 * k * (0.5 + spot(i)), w = 5 * Math.cos(k * 14 + i), n = Math.round(16 * clamp((1 - k) * 2.4));
    for (let u = -Math.abs(w); u <= Math.abs(w); u++) for (let v = -6; v <= 6; v++) put(x + Math.cos(a) * far + u, y - up + Math.sin(a) * far * 0.4 + v + u * 0.3, Math.abs(v) === 6 ? 'steel-edge' : v % 3 === 0 && Math.abs(u) < Math.abs(w) - 1 ? 'blood' : 'spark', n);
  }
});

/** The javelin spun over the hero at (x, y), its feet there, at `age` of `ms`; `since` ms after it last threw something back. */
export const wheelPixels = (x, y, age, ms, since, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const open = Math.min(1, age / 220) * Math.min(1, (ms - age) / 220), cy = y - 22, a = age / 85, R = 27 * open, hit = since >= 0 && since < 200 ? 1 - since / 200 : 0;
  for (let j = 1; j < 9; j++) for (const s of [0, Math.PI]) { const b = a + s - j * 0.13; for (let r = R * 0.55; r <= R; r += 0.7) put(x + Math.cos(b) * r, cy + Math.sin(b) * r, r > R - 2 ? 'snow' : 'steel-lit', Math.round((9 - j) * (r > R - 2 ? 1.6 : 0.8))); }
  javelin(put, x + Math.cos(a) * R, cy + Math.sin(a) * R, Math.cos(a), Math.sin(a), Math.round(R * 2));
  if (hit > 0) for (let b = 0; b < TAU; b += 0.03) for (let q = 0; q < 3; q++) put(x + Math.cos(b) * (R + 3 + 9 * (1 - hit) + q), cy + Math.sin(b) * (R + 3 + 9 * (1 - hit) + q), q ? 'ember' : 'flame-hot', Math.round(15 * hit));
});
/** A thing turned round in the air on its way to its sender, from (x0, y0) to (x1, y1), `k` 0 to 1. */
export const returnPixels = (x0, y0, x1, y1, k, alpha) => sheet(alpha, (put) => {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / d, uy = (y1 - y0) / d, hx = x0 + (x1 - x0) * k, hy = y0 + (y1 - y0) * k, back = Math.min(d * k, 46);
  for (let i = back; i > 0; i -= 0.8) { const q = i / 46; dot(put, hx - ux * i, hy - uy * i, 2.6 * (1 - q), i < 12 ? 'flame-hot' : i < 28 ? 'ember' : 'flame', Math.round(16 * (1 - q * 0.7))); }
  dot(put, hx, hy, 3.4, 'ember'); dot(put, hx, hy, 2, 'flame-hot');
});

const LOAF = Object.freeze(['...kkkkkkkkk...', '..kSsbSsbSsbk..', '.kSsbSsbSsbsbk.', 'kSssbsssbsssbbk', 'kssssssssssssbk', 'kbbbbbbbbbbbbbk', '.kkkkkkkkkkkkk.']), MUG = Object.freeze(['.wwwwwww...', 'wwwwwwwwwkk', 'kwwbbwwbk.k', 'kbSbbbbbk.k', 'kbSbbbbbk.k', 'kbSbbbbbkkk', 'kbSbbbbbk..', 'kbbbbbbbk..', '.kkkkkkk...']), CHEESE = Object.freeze(['.......kkk...', '.....kkSSsk..', '...kkSSSSsk..', '.kkSSSSSSssk.', 'kSSSSSSSSssk.', 'kkkkkkkkkkkkk', 'ksskksssskssk', 'kssksssskkssk', 'kkkkkkkkkkkkk']);
const FOOD_TONE = Object.freeze({ k: 'steel-edge', S: 'flame-hot', s: 'ember', b: 'dust', w: 'snow' });
/** What hero `i` of the party is handed, over the feet at (x, y): it comes up, is held high, and is gone in crumbs. */
export const supperPixels = (x, y, age, ms, i, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const k = age / ms, up = 48 + 14 * (1 - (1 - Math.min(1, k * 2.5)) ** 3), n = Math.round(16 * clamp((1 - k) * 4)), cy = y - up;
  for (let r = 0; r < 12; r++) { const a = (r / 12) * TAU + age / 700; for (let d = 19; d < 19 + 7 * Math.min(1, k * 4); d++) put(x + Math.cos(a) * d, cy - 8 + Math.sin(a) * d, d % 3 ? 'ember' : 'flame-hot', Math.round(n * 0.8)); }
  picture(put, [LOAF, MUG, CHEESE][i % 3], FOOD_TONE, x, cy, n, 2);
});
/** Its warmth round the feet at (x, y) for as long as the meal lasts. */
export const warmPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const n = Math.min(1, age / 250) * Math.min(1, (ms - age) / 400);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + age / 420, h = (age / 26 + i * 7) % 22; dot(put, x + Math.cos(a) * 14, y + Math.sin(a) * 14 * flat - h, 1.4 * (1 - h / 30), h < 8 ? 'flame-hot' : 'ember', Math.round(14 * n * (1 - h / 26))); }
});

/** The wind that holds a pack up over (x, y) at `age` of `ms`: rings of it at three heights, turning, and grass and grit carried round. */
export const gustPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const near = clamp(age / 260) * clamp((ms - age) / 260);
  for (let ring = 0; ring < 4; ring++) {
    const h = 6 + ring * 30, r = 34 + ring * 13, turn = age / (190 + ring * 30) + ring * 1.7;
    for (const half of [0, Math.PI]) for (let i = 0; i < 110; i++) { const k = i / 110, a = turn + half + k * 1.9; for (let q = 0; q < 1 + 3 * k; q++) put(x + Math.cos(a) * r, y - h + q + Math.sin(a) * r * 0.36, k > 0.6 && q < 2 ? 'snow' : 'steel-lit', Math.round(15 * k * near)); }
  }
  for (let i = 0; i < 34; i++) { const k = (age / 1100 + spot(i)) % 1, a = age / 210 + i * 2.1, r = 26 + 40 * spot(i + 30); for (const q of [0, 1]) put(x + Math.cos(a) * r + q, y - 110 * k + Math.sin(a) * r * 0.36, i % 3 ? 'dust' : 'spark', Math.round(15 * near * Math.sin(k * Math.PI))); }
});
