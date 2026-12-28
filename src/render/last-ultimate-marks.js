// src/render/last-ultimate-marks.js - THE LAST TREES' ULTIMATE ABILITIES AS HARD PIXELS (Tyler, 2026-12-27), beside ultimate-marks.js: same tones, same sheet.
//
// PURE, a function of the effect's age alone; what they are for is src/hunt-view/last-ultimates-fx.js's.
//   toad    the toad that sits where an enemy stood: it breathes, blinks, and hops on its spot now and then
//   glass   the pane of water a reflection steps out of
//   ward    the ring a hero that cannot fall stands in: the fire on it burns down with the time, and light rises off the ground
//   reap    the scythe that comes for that hero, and breaks on it
//   stand   the sentry turret on its three legs, turned to the side it shoots
import { BIG_MOVE_LOOK, sheet } from './big-move-marks.js';

const { flat } = BIG_MOVE_LOOK;
const clamp = (v) => Math.max(0, Math.min(1, v));
/* a small picture, `rows` of letters, its feet's middle at (x, y); `flip` turns it to the other side */
const picture = (put, rows, tones, x, y, flip, n = 16) => {
  const w = rows[0].length, mid = w >> 1;
  rows.forEach((line, v) => [...line].forEach((c, u) => { if (tones[c]) put(x + (flip ? mid - u : u - mid), y - rows.length + 1 + v, tones[c], n); }));
};
/* `rows` twice as wide and high on the same fine grid: a corner between two like neighbors is filled, so no line turns to blocks */
const doubled = (rows) => rows.flatMap((line, v) => {
  const at = (u, w) => (rows[w] || '')[u] || '.', two = ['', ''];
  [...line].forEach((c, u) => {
    const up = at(u, v - 1), lo = at(u, v + 1), l = at(u - 1, v), r = at(u + 1, v), open = up !== lo && l !== r;
    two[0] += (open && l === up ? l : c) + (open && up === r ? r : c); two[1] += (open && l === lo ? l : c) + (open && lo === r ? r : c);
  });
  return two;
});

const TOAD_TONE = Object.freeze({ k: 'steel-edge', g: 'toad', d: 'toad-dark', l: 'venom', b: 'spark', e: 'ember', p: 'steel-edge', t: 'flame-hot' });
/* facing right: sitting, its throat out, and stretched in a hop */
const SIT = Object.freeze(['..............kkkk....', '.............kleekk...', '......kkkkkkkklepllkk.', '....kkglllllllllgggglk', '...kgglldlllldllgggggk', '..kgglllllllllllgkkkkk', '.kggdllldlllllgggbbbk.', '.kggggllllldlggbbbbk..', 'kggddggllllggggbbbk...', 'kgddddgggggddgbbbbk...', 'kgdddddggggkddgbbk....', '.kggddddgggkkgggkkk...', '..kkkkkkkkkkkkkkkkkk..']);
const PUFF = Object.freeze(['..............kkkk....', '.............kleekk...', '......kkkkkkkklepllkk.', '....kkglllllllllgggglk', '...kgglldlllldllgggggk', '..kgglllllllllllgkkkkk', '.kggdllldlllllggbtttbk', '.kggggllllldlggbttttbk', 'kggddggllllgggbbttttbk', 'kgddddgggggddgbbbttbk.', 'kgdddddggggkddgbbbbk..', '.kggddddgggkkgggkkk...', '..kkkkkkkkkkkkkkkkkk..']);
const LEAPS = Object.freeze(['................kkkk..', '...............kleekk.', '..........kkkkklepllkk', '.......kkgllllllgggglk', '.....kkglldllldlgggggk', '....kgglllllllllgkkkk.', '...kggdlllldlllggbbbk.', '..kggddggllllgggbbbk..', '.kgddkkkgggggggbbbk...', 'kgddk...kkkdgkkkkgk...', 'kgdk......kggk..kgk...', '.kk........kk....kk...']);
/** The toad at (x, y), its feet there, `age` of `ms`: `flip` when it looks left. */
export const toadPixels = (x, y, age, ms, flip, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const beat = age % 1700, hop = beat < 420 ? beat / 420 : 0, up = Math.round(Math.sin(hop * Math.PI) * 9), breath = !hop && Math.floor(age / 260) % 4 === 1;
  for (let u = -9 + (up >> 1); u <= 9 - (up >> 1); u++) for (let v = -1; v <= 1; v++) if (Math.abs(u) + Math.abs(v) * 4 < 10) put(x + u, y + v, 'steel-edge', 7);
  picture(put, hop ? LEAPS : breath ? PUFF : SIT, TOAD_TONE, x, y - up, flip);
});

/** The pane at (x, y), its foot there, at `age` of `ms`: it opens from a line, ripples, and closes. */
export const glassPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const open = Math.min(1, age / 160) * Math.min(1, (ms - age) / 200), W = 13 * open, H = 23;
  for (let v = -H; v <= H; v++) {
    const half = W * Math.sqrt(1 - (v / (H + 0.5)) ** 2);
    for (let u = -Math.round(half); u <= half; u++) {
      const rim = Math.abs(u) > half - 1.6 || Math.abs(v) > H - 2, wave = Math.sin(v * 0.55 - age / 60 + u * 0.3);
      if (rim) put(x + u, y - H - 1 + v, 'snow'); else if (wave > 0.55) put(x + u, y - H - 1 + v, 'frost', 13); else put(x + u, y - H - 1 + v, 'steel', 6);
    }
  }
});

const BOW_TONE = Object.freeze({ k: 'steel-edge', w: 'dust', W: 'dust-dark', s: 'steel', l: 'steel-lit', c: 'spark', b: 'ember' });
/* facing right: the bow across the end of its stock, a bolt on it, three legs */
const STAND = Object.freeze(doubled(['..............kk....', '.............klsk...', '............kcksk...', '...........kc.ksk...', '..kkkkkkkkkcwkklkkk.', '.kwwwwwwwwwwwbbbbblk', '.kWWWWWWWWWWWkklkkk.', '..kkkkkWkkkck.ksk...', '......kwkk.kckksk...', '.....kwkWwk.kclsk...', '....kwk.kwk..kkk....', '...kwk.kWkwk........', '..kwk..kWk.kwk......', '.kwk...kWk..kwk.....', 'kwk....kWk...kwk....', 'kk.....kkk....kk....']));
/** The sentry turret at (x, y), `age` of `ms`, `since` ms after its last shot: it is set down, kicks as it shoots, and folds. */
export const standPixels = (x, y, age, ms, since, flip, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const drop = age < 160 ? Math.round((1 - age / 160) * 14) : 0, kick = since >= 0 && since < 140 ? Math.round((1 - since / 140) * 3) : 0, n = Math.round(16 * clamp((ms - age) / 250));
  for (let u = -19; u <= 19; u++) for (let v = 0; v < 3; v++) if (Math.abs(u) + v * 4 < 20) put(x + u, y + v, 'steel-edge', 6);
  picture(put, STAND, BOW_TONE, x + (flip ? kick : -kick) * 2, y - drop, flip, n);
});
/** Its bolt on the way, `trail` its spots, the newest first. */
export const boltPixels = (trail, alpha) => sheet(alpha, (put) => {
  for (let i = trail.length - 1; i >= 0; i--) { const n = Math.round(16 * (1 - i / trail.length)); put(trail[i][0], trail[i][1], i < 2 ? 'steel-lit' : i < 5 ? 'spark' : 'dust', n); put(trail[i][0], trail[i][1] + 1, i < 2 ? 'steel-dark' : 'dust-dark', n); }
});

/* the i-th of a fixed scatter, 0 to 1 */
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
/** The ring round the feet at (x, y) of a hero that cannot fall, `age` of `ms`, `hit` ms after it last kept that hero alive: gold where time is left, dark where it is spent. */
export const wardPixels = (x, y, age, ms, hit, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const left = 1 - age / ms, grow = clamp(age / 180), R = 21 * grow, hot = hit >= 0 && hit < 420;
  for (let i = 0; i < 132; i++) {
    const k = i / 132, a = k * Math.PI * 2 - Math.PI / 2, on = k < left, bx = x + Math.cos(a) * R, by = y + Math.sin(a) * R * flat;
    for (let v = 0; v < 2; v++) put(bx, by + v, on ? (hot ? 'snow' : v ? 'ember' : 'spark') : 'steel-edge', on ? 16 : 9);
    if (!on || i % 4) continue;   /* the fire on it, tall while there is time */
    const high = (9 + 9 * spot(i) + 3 * Math.sin(age / 70 + i)) * grow * (hot ? 1.6 : 1);
    for (let h = 1; h < high; h++) { const q = h / high, w = 1.7 * (1 - q), sway = Math.sin(age / 90 + i + h * 0.3) * 2 * q; for (let u = -w; u <= w; u++) put(bx + sway + u, by - h, q < 0.3 ? 'flame-hot' : q < 0.6 ? 'spark' : q < 0.85 ? 'ember' : 'flame', by > y ? 14 : 16); }
  }
  for (let i = 0; i < 9; i++) { const k = (age / 900 + spot(i)) % 1, a = spot(i + 9) * Math.PI * 2; for (let v = 0; v < 4; v++) put(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8 * flat - k * 44 + v, v < 2 ? 'flame-hot' : 'spark', Math.round(15 * (1 - k))); }
});

const REAP = Object.freeze({ fall: 0.34, stop: 0.44, r: 27, bend: 2.1, pole: 66 });
/** Death's scythe at a hero whose feet are at (x, y), `k` 0 to 1: it swings down round the hero, stops dead, and flies to pieces. */
export const reapPixels = (x, y, k, alpha) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  const cy = y - 24, part = clamp((k - REAP.stop) / (1 - REAP.stop)), turn = k < REAP.fall ? (k / REAP.fall) ** 2 : 1, heel = -0.5 + 1.5 * turn - 1.7, n = Math.round(16 * (1 - part * part));
  const piece = (px, py, tone, i) => { const a = Math.atan2(py - cy, px - x) + (spot(i) - 0.5) * 1.2, far = part * (16 + 34 * spot(i + 3)); put(px + Math.cos(a) * far, py + Math.sin(a) * far * 0.8 + part * part * 16, tone, n); };
  /* the pole, from the blade's heel down past the hero's side */
  const hx = x + Math.cos(heel) * REAP.r, hy = cy + Math.sin(heel) * REAP.r, down = heel + Math.PI + 0.62;
  for (let s = -5; s < REAP.pole; s++) for (let w = -1.5; w <= 1.5; w += 0.5) piece(hx + Math.cos(down) * s - Math.sin(down) * w, hy + Math.sin(down) * s + Math.cos(down) * w, Math.abs(w) > 1 ? 'steel-edge' : w < 0 ? 'dust' : 'dust-dark', (s >> 4) + 90);
  /* the blade: a crescent from the heel to its point, white along the edge toward the hero */
  for (let i = 0; i <= 110; i++) { const q = i / 110, a = heel + q * REAP.bend, thick = 9 * (1 - q ** 1.6) + 1; for (let j = -1; j < thick; j += 0.6) { const r = REAP.r - 4 * Math.sin(q * Math.PI) + j; piece(x + Math.cos(a) * r, cy + Math.sin(a) * r, j < 0 || j > thick - 1.2 ? 'steel-edge' : j < 1.6 ? 'snow' : j < thick * 0.6 ? 'steel-lit' : 'steel', (i >> 4) * 5 + 1); } }
  /* where it struck: a hard gold star */
  if (part > 0 && part < 0.7) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, L = (i % 2 ? 18 : 38) * (0.4 + part); for (let s = L * part; s < L; s++) for (let w = 0; w < (s < L * 0.6 ? 2 : 1); w++) put(x + Math.cos(a) * s + w, cy + Math.sin(a) * s, s < L * 0.45 ? 'snow' : s < L * 0.75 ? 'flame-hot' : 'spark', Math.round(16 * (1 - part))); }
});

/** The ground's rush under a giant's feet, or before a ram: `k` 0 to 1, dust thrown back along (dx, dy). */
export const dustPixels = (x, y, k, dx, dy, alpha) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  for (let i = 0; i < 14; i++) {
    const s = Math.sin(i * 91.7) * 0.5, a = Math.atan2(-dy, -dx) + s * 1.6, far = (6 + 20 * ((i * 0.37) % 1)) * (0.3 + 0.7 * k), r = 2.6 * (1 - k) * (0.6 + 0.4 * ((i * 0.61) % 1));
    for (let u = -Math.ceil(r); u <= r; u++) for (let v = -Math.ceil(r); v <= r; v++) if (Math.hypot(u, v) <= r) put(x + Math.cos(a) * far + u, y + Math.sin(a) * far * flat - 5 * Math.sin(k * Math.PI) + v, i % 3 ? 'dust' : 'spark', Math.round(14 * (1 - k)));
  }
});
/** The arrow that goes on: a bright head and a long straight streak from (x0, y0) to (x1, y1). */
export const streakPixels = (x0, y0, x1, y1, alpha) => sheet(alpha, (put) => {
  const d = Math.hypot(x1 - x0, y1 - y0), L = Math.max(34, Math.min(d, 110)), ux = (x1 - x0) / (d || 1), uy = (y1 - y0) / (d || 1);
  const at = (i, q, tone, a = 16) => put(x1 - ux * i - uy * q, y1 - uy * i + ux * q, tone, a);
  /* the air it leaves: two thin lines that open behind it */
  for (let i = Math.round(L); i >= 30; i--) { const k = (i - 30) / 80, a = Math.round(13 * (1 - k)); for (const q of [-1, 1]) { at(i, q * (2 + Math.round(k * 5)), k < 0.4 ? 'snow' : 'steel-lit', a); if (k < 0.5) at(i, q, 'flame-hot', a); } at(i, 0, k < 0.4 ? 'flame-hot' : 'ember', a); }
  /* the arrow, as long as a hero is tall: shaft, feathers, head */
  for (let i = 0; i < 34; i++) for (let q = -1; q <= 1; q++) at(i, q, q ? 'dust-dark' : 'flame-hot');
  for (let i = 24; i < 34; i++) { const w = 2 + Math.floor((i - 24) / 2); for (let q = 2; q <= w; q++) { at(i, q, q === w ? 'snow' : 'blood'); at(i, -q, q === w ? 'snow' : 'blood'); } }
  for (let i = -11; i <= 2; i++) { const w = Math.round((i + 11) / 2); for (let q = -w; q <= w; q++) at(i, q, Math.abs(q) === w ? 'steel' : q < 0 ? 'snow' : 'steel-lit'); }
});
