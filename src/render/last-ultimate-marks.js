// src/render/last-ultimate-marks.js - THE LAST TREES' ULTIMATE ABILITIES AS HARD PIXELS (Tyler, 2026-12-27), beside ultimate-marks.js: same tones, same sheet.
//
// PURE, a function of the effect's age alone; what they are for is src/hunt-view/last-ultimates-fx.js's.
//   toad    the toad that sits where an enemy stood: it breathes, blinks, and hops on its spot now and then
//   glass   the pane of water a reflection steps out of
//   stand   the spare crossbow on its three legs, turned to the side it shoots
import { BIG_MOVE_LOOK, sheet } from './big-move-marks.js';

const { flat } = BIG_MOVE_LOOK;
const clamp = (v) => Math.max(0, Math.min(1, v));
/* a small picture, `rows` of letters, its feet's middle at (x, y); `flip` turns it to the other side */
const picture = (put, rows, tones, x, y, flip, n = 16) => {
  const w = rows[0].length, mid = w >> 1;
  rows.forEach((line, v) => [...line].forEach((c, u) => { if (tones[c]) put(x + (flip ? mid - u : u - mid), y - rows.length + 1 + v, tones[c], n); }));
};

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
const STAND = Object.freeze(['..............kk....', '.............klsk...', '............kcksk...', '...........kc.ksk...', '..kkkkkkkkkcwkklkkk.', '.kwwwwwwwwwwwbbbbblk', '.kWWWWWWWWWWWkklkkk.', '..kkkkkWkkkck.ksk...', '......kwkk.kckksk...', '.....kwkWwk.kclsk...', '....kwk.kwk..kkk....', '...kwk.kWkwk........', '..kwk..kWk.kwk......', '.kwk...kWk..kwk.....', 'kwk....kWk...kwk....', 'kk.....kkk....kk....']);
/** The spare crossbow at (x, y), `age` of `ms`, `since` ms after its last shot: it is set down, kicks as it shoots, and folds. */
export const standPixels = (x, y, age, ms, since, flip, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const drop = age < 160 ? Math.round((1 - age / 160) * 14) : 0, kick = since >= 0 && since < 140 ? Math.round((1 - since / 140) * 3) : 0, n = Math.round(16 * clamp((ms - age) / 250));
  for (let u = -9; u <= 9; u++) put(x + u, y + 1, 'steel-edge', 6);
  picture(put, STAND, BOW_TONE, x + (flip ? kick : -kick), y - drop, flip, n);
});
/** Its bolt on the way, `trail` its spots, the newest first. */
export const boltPixels = (trail, alpha) => sheet(alpha, (put) => {
  for (let i = trail.length - 1; i >= 0; i--) { const n = Math.round(16 * (1 - i / trail.length)); put(trail[i][0], trail[i][1], i < 2 ? 'steel-lit' : i < 5 ? 'spark' : 'dust', n); put(trail[i][0], trail[i][1] + 1, i < 2 ? 'steel-dark' : 'dust-dark', n); }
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
