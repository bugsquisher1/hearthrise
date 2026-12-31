// src/render/stance-marks.js - WHAT A HERO BRACES WITH, AS HARD PIXELS (2026-12-31).
//
// PURE, a function of the effect's age alone. A stance, a ward or a shield strikes nobody, so it had no picture: Grudge and Red Wager showed only their names, and
// every tank's and mage's ward the same puff. Each is one of five shapes (src/hunt-view/stance-fx.js says which):
//   pieces  things that stand up out of the ground in a ring round a hero, hold, and sink: steel spikes, iron plates, planks, briars, standing stones, clods
//   coals   a low red fire round the feet that climbs the body
//   drops   blood thrown out and falling
//   ripple  one ring on the ground, rolling out or closing in
//   puffs   dust kicked up behind a quick step
// `half`: 'back' is what stands behind the hero (drawn under it), 'front' what stands before it, so the hero is always in view.
// A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (the owner's Effects slider and the fade).
import { clamp, sheet, spot } from './big-move-marks.js';

const TAU = Math.PI * 2;
export const STANCE_LOOK = Object.freeze({ riseMs: 130, sinkMs: 200, gapMs: 14, flat: 0.5 });

/* THE PIECES, upright, light from the upper left. Letters are tones; '.' is empty. `n` stand in a ring `r` art px out. */
const art = (n, r, tones, rows, lean = 0) => Object.freeze({ n, r, tones, rows, lean, w: rows[0].length });
export const PIECES = Object.freeze({
  spike: art(9, 19, { E: 'steel-white', S: 'steel-lit', D: 'steel', F: 'steel-dark', K: 'steel-edge' },
    ['...K...', '..KEK..', '..KEK..', '..KEDK.', '.KESDK.', '.KESDK.', '.KESDK.', '.KESDFK', 'KESSDFK', 'KESSDFK', 'KESSDFK', 'KESSDFK', 'KESSDFK'], 0.5),
  plate: art(9, 21, { E: 'steel-white', S: 'steel-lit', D: 'steel', F: 'steel-dark', G: 'blade-gold', K: 'steel-edge' },
    ['KKKKKKKKK', 'KEEEEEESK', 'KESSSSSDK', 'KESSGSSDK', 'KESGGGSDK', 'KESSGSSDK', 'KESSSSSDK', 'KESSSSDFK', 'KESSSSDFK', 'KESSSSDFK', 'KSDDDDFFK', '.KDDDFFK.', '..KKKKK..']),
  plank: art(9, 18, { L: 'wood-lit', W: 'wood', D: 'wood-dark', N: 'steel', K: 'steel-edge' },
    ['...K..', '..KLK.', '.KLWK.', 'KLLWDK', 'KLWWDK', 'KLNWDK', 'KLWWDK', 'KLWLDK', 'KLWWDK', 'KLNWDK', 'KWWWDK', 'KWWDDK']),
  briar: art(7, 19, { L: 'venom', G: 'toad', D: 'toad-dark', T: 'spark', K: 'steel-edge' },
    ['....KKK...', '...KLLGK..', '.KKLGKKGK.', 'KTKLGK.KTK', '.KKLGDK.K.', '..KKLGDKK.', '...KKLGDTK', '..K.KLGDK.', '.KTKKLGDK.', '..KTLGGDK.', '...KLGDDK.', '...KLGDDK.']),
  stone: art(7, 20, { L: 'steel-lit', S: 'steel', D: 'steel-dark', V: 'venom', K: 'steel-edge' },
    ['...KKK..', '..KLLSK.', '.KLLSSDK', '.KLSVSDK', '.KLVSVDK', '.KLSVSDK', 'KLLSVSDK', 'KLSSVSDK', 'KLSSSDDK', 'KLSSSDDK', 'KSSDDDDK']),
  clod: art(9, 20, { L: 'dust', W: 'wood', D: 'wood-dark', K: 'steel-edge', S: 'steel', F: 'steel-dark' },
    ['...KKKK...', '..KLLLWKK.', '.KLLWWSSWK', 'KLLWWSSFDK', 'KLWWWWFDDK', 'KLWDWWWDDK', 'KWWDDWDDDK', '.KDDDDDDK.']),
});

const inHalf = (dy, half) => (half === 'back' ? dy < 0 : dy >= 0);

/** Pieces of `kind` standing round the feet (x, y) at `age` of `life` ms. */
export const piecePixels = (x, y, age, life, kind, half, alpha) => sheet(alpha, (put) => {
  const P = PIECES[kind], L = STANCE_LOOK, h = P.rows.length, order = [];
  for (let i = 0; i < P.n; i++) { const a = (i / P.n) * TAU + Math.PI / 2, dy = Math.sin(a) * P.r * L.flat; if (inHalf(dy, half)) order.push({ i, dy, dx: Math.cos(a) * P.r }); }
  for (const { i, dx, dy } of order.sort((a, b) => a.dy - b.dy)) {
    const t = age - i * L.gapMs, up = Math.min(t / L.riseMs, (life - age) / L.sinkMs);
    if (up <= 0) continue;
    const seen = Math.round(h * Math.min(1, up)), bump = t > L.riseMs && t < L.riseMs + 70 ? 2 : 0, left = Math.round(x + dx - P.w / 2), foot = Math.round(y + dy) - bump;
    for (let r = 0; r < seen; r++) for (let c = 0; c < P.w; c++) {
      const m = P.rows[r][c];
      if (m !== '.') put(left + c + Math.round((dx / P.r) * P.lean * (h - r)), foot - seen + r, P.tones[m]);
    }
    if (t < L.riseMs + 160) for (const s of [-1, 1]) put(left + P.w / 2 + s * (P.w / 2 + 1 + t / 60), foot - 1 - Math.max(0, 3 - Math.abs(t - 90) / 30), 'dust');   // the ground it breaks
  }
});

/** A low fire round the feet (x, y) that climbs the body, at `age` of `life` ms. */
export const emberPixels = (x, y, age, life, half, alpha) => sheet(alpha, (put) => {
  const k = age / life, on = clamp(Math.min(age / 120, (1 - k) * 3));
  if (on <= 0) return;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2, dy = Math.sin(a) * 8;
    if (!inHalf(dy, half)) continue;
    const cx = Math.round(x + Math.cos(a) * 15), cy = Math.round(y + dy), beat = Math.floor(age / 70), tall = Math.round((6 + 9 * spot(i + beat * 3)) * on);
    for (let r = 0; r < tall; r++) {
      const q = r / tall, wide = q < 0.35 ? 2 : q < 0.7 ? 1 : 0, sway = Math.round(Math.sin(age / 90 + i + r * 0.5) * q * 1.6);
      for (let u = -wide; u <= wide; u++) put(cx + u + sway, cy - r, q < 0.3 && !u ? 'ember' : q < 0.55 ? 'flame' : Math.abs(u) === wide && q < 0.7 ? 'flame-deep' : 'blood');
    }
  }
  if (half === 'front') for (let i = 0; i < 12; i++) {   // sparks drawn up the body and in to the weapon hand
    const q = (age / 620 + spot(i)) % 1, px = x + Math.cos(i * 2.4) * 15 * (1 - q * 0.7), py = y - 4 - q * 34;
    put(px, py, q < 0.5 ? 'ember' : 'flame', 16 * on); put(px, py + 1, 'flame-deep', 16 * on);
  }
});

/** Blood thrown out of a body whose middle is (x, y - 16), falling to the ground round its feet, at `age` of `life` ms. */
export const dropPixels = (x, y, age, life, half, alpha) => sheet(alpha, (put) => {
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TAU + spot(i) * 0.3, dy = Math.sin(a);
    if (!inHalf(dy, half)) continue;
    const q = age / (330 + spot(i + 9) * 150), far = 16 + spot(i + 40) * 14, land = Math.min(1, q), n = 16 * clamp((life - age) / 260), big = i % 3 ? 1 : 2;
    const at = (k) => [x + Math.cos(a) * far * k, y + dy * far * 0.5 * k - 20 * (1 - k) - 52 * (0.6 + 0.4 * spot(i + 61)) * k * (1 - k)];
    if (land < 1) for (let r = 5; r >= 0; r--) {   // a drop and the thread behind it
      const [px, py] = at(Math.max(0, land - r * 0.035)), wide = r > 3 ? 0 : big;
      for (let u = 0; u <= wide; u++) for (let v = 0; v <= wide; v++) put(px + u, py + v, r > 2 ? 'blood' : !r && !u && !v ? 'flame' : 'flame-deep', n);
    } else { const [px, py] = at(1), w = 2 + big; for (let u = -w; u <= w; u++) for (let v = 0; v < 3; v++) if (Math.abs(u) + Math.abs(v - 1) <= w) put(px + u, py + v, v || Math.abs(u) === w ? 'blood' : 'flame-deep', n); }
  }
});

/** One ring on the ground round (x, y), from `from` to `to` art px out, at `age` of `life` ms, its crest `tones[0]`. */
export const ripplePixels = (x, y, age, life, from, to, tones, half, alpha) => sheet(alpha, (put) => {
  const k = age / life;
  if (k < 0 || k >= 1) return;
  const r = from + (to - from) * (1 - (1 - k) ** 2.2), n = 16 * clamp((1 - k) * 2), way = to > from ? 1 : -1;
  for (let a = 0; a < TAU; a += 0.7 / Math.max(8, r)) {
    const s = Math.sin(a);
    if (!inHalf(s, half)) continue;
    for (let j = 0; j < 5; j++) { const q = r - way * j; if (q > 0 && (j < 3 || (Math.floor(a * 9) + j) % 2)) put(x + Math.cos(a) * q, y + s * q * STANCE_LOOK.flat - (j < 2 ? 1 : 0), tones[Math.min(tones.length - 1, j >> 1)], n); }
  }
});

/** Dust kicked up round the feet (x, y), rolling out low, at `age` of `life` ms. */
export const puffPixels = (x, y, age, life, half, alpha) => sheet(alpha, (put) => {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + spot(i) * 0.4, dy = Math.sin(a), q = clamp((age - spot(i + 3) * 90) / (life - 90));
    if (!inHalf(dy, half) || q <= 0 || q >= 1) continue;
    const far = 6 + 20 * (1 - (1 - q) ** 2), rad = (3 + 3 * spot(i + 20)) * Math.sin(Math.PI * Math.min(1, q + 0.25)), cx = x + Math.cos(a) * far, cy = y + dy * far * 0.5 - 2 - q * 6, n = 16 * clamp((1 - q) * 1.8);
    for (let u = -rad; u <= rad; u++) for (let v = -rad; v <= rad; v++) { const d = Math.hypot(u, v); if (d <= rad) put(cx + u, cy + v, u + v < -rad * 0.5 ? 'spark' : u + v < rad * 0.5 ? 'dust' : 'dust-dark', n); }
  }
});
