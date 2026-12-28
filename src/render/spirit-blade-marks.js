// src/render/spirit-blade-marks.js - A SPIRIT BLADE AS HARD PIXELS, as big-move-marks.js draws a thrown axe (Tyler, 2026-12-27).
//
//   LOOKS        one look a metal, plain wood to rune-carved: its three tones, its length, its shape, its guard. The icons
//                (tools/world-art/spirit-blade-icons.py) are drawn from the same rows
//   lookOf(id)   the look of a worn weapon's item id (iron_spirit_blades_fine is iron's); one of no known metal is steel's
//   bladePixels  one blade round (x, y), its point the way `a` (radians) looks. The turn is by 64ths and each is kept, so a blade costs one sum
//   trailPixels  the streak behind it, `spots` the newest first
//   burstPixels  where it strikes
//   slitPixels   the light where all three meet
// PURE. A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (fades and the ghost).

const TAU = Math.PI * 2, TURNS = 64;
/* tones: the blade's edge side, its lit face, the light down its middle. `shape`: half its width along the blade, from the guard (0) to the point (1) */
const SHAPES = Object.freeze({
  stub: (k) => (k > 0.86 ? 1.1 : 1.6),
  straight: (k) => (k > 0.8 ? 2.2 * (1 - k) / 0.2 : 1.9),
  leaf: (k) => (k > 0.72 ? 2.7 * (1 - k) / 0.28 : 1.6 + 1.1 * k / 0.72),
  broad: (k) => (k > 0.84 ? 2.8 * (1 - k) / 0.16 : 2.6),
  wave: (k) => (k > 0.86 ? 2.2 * (1 - k) / 0.14 : 2.1 + 0.6 * Math.sin(k * 17)),
  spear: (k) => (k > 0.6 ? 3 * (1 - k) / 0.4 : 1.7 + 1.3 * (k > 0.45 ? 1 : 0)),
});
const look = (tones, len, shape, guard, more) => Object.freeze({ tones: Object.freeze(tones), len, shape, guard, hilt: 'steel-dark', cross: 'steel', ...more });
export const LOOKS = Object.freeze({
  practice: look(['dust-dark', 'dust', 'dust'], 15, 'stub', 2, { hilt: 'dust-dark', cross: 'dust-dark' }),
  iron: look(['steel', 'steel-lit', 'spark'], 16, 'straight', 2),
  steel: look(['steel-dark', 'steel-lit', 'frost'], 18, 'straight', 3),
  cobalt: look(['blade-cobalt', 'blade-sky', 'frost'], 18, 'leaf', 3),
  mithril: look(['blade-mithril-deep', 'blade-mithril', 'blade-mithril-lit'], 19, 'leaf', 3, { cross: 'blade-gold' }),
  wolfram: look(['blade-wolfram', 'steel-dark', 'frost'], 19, 'broad', 3, { hilt: 'dust-dark' }),
  rune: look(['blade-sky', 'frost', 'spark'], 20, 'straight', 3, { runes: 'blade-gold', cross: 'blade-gold' }),
  ember: look(['flame-deep', 'flame', 'ember'], 20, 'wave', 3, { cross: 'steel-dark' }),
  dawn: look(['blade-gold', 'ember', 'flame-hot'], 22, 'spear', 4, { cross: 'blade-gold', hilt: 'dust' }),
});
/* a rune's color over a blade's own: fire, ice */
export const TINTS = Object.freeze({ fire: Object.freeze(['flame', 'ember', 'flame-hot']), ice: Object.freeze(['blade-mithril', 'blade-mithril-lit', 'flame-hot']) });

/* the named ones: the Tower's, the banded and the two Signatures wear the metal nearest their icon */
const NAMED = Object.freeze({ banded: 'iron', knife: 'steel', ford: 'mithril', candle: 'dawn', first: 'ember', the: 'steel', lantern: 'dawn' });

/** The look of worn weapon `id`. */
export const lookOf = (id) => { const k = String(id || '').split('_')[0]; return Object.hasOwn(LOOKS, k) ? k : NAMED[k] || 'steel'; };

/* one blade at one turn, its point along the turn: [dx, dy, tone] */
const kept = new Map();
export function cutOf(key, turn, tint) {
  const id = key + turn + (tint || ''), had = kept.get(id);
  if (had) return had;
  const L = LOOKS[key], [low, face, light] = tint ? TINTS[tint] : L.tones, half = SHAPES[L.shape], a = (turn / TURNS) * TAU, c = Math.cos(a), s = Math.sin(a), h = L.len / 2, body = new Map();
  const reach = Math.ceil(h) + 4;
  for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
    const f = x * c + y * s, w = -x * s + y * c, k = (f + h - 3) / (L.len - 3);
    let tone = null;
    if (k >= 0 && k <= 1) { const at = half(k); if (Math.abs(w) <= Math.max(0.5, at)) tone = L.runes && !tint && Math.abs(w) <= 0.8 && Math.round(k * 10) % 3 === 1 ? L.runes : Math.abs(w) <= 0.55 && k > 0.08 && k < 0.9 ? light : w < 0 ? face : low; }
    if (Math.abs(f + h - 2.5) <= 0.75 && Math.abs(w) <= L.guard) tone = L.cross;
    else if (f + h < 1.8 && f + h > -2.4 && Math.abs(w) <= 0.8) tone = L.hilt;
    if (tone) body.set(x + ',' + y, [x, y, tone]);
  }
  const out = [];
  for (const [x, y] of body.values()) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!body.has((x + u) + ',' + (y + v))) out.push([x + u, y + v, 'steel-edge']);
  out.push(...body.values());
  if (kept.size > 1200) kept.clear();
  kept.set(id, out);
  return out;
}

/** @param {number} n  how much of it shows, of 16 */
export function bladePixels(x, y, a, key, tint, n = 16) {
  const turn = ((Math.round((a / TAU) * TURNS) % TURNS) + TURNS) % TURNS, X = Math.round(x), Y = Math.round(y);
  return n < 1 ? [] : cutOf(key, turn, tint).map(([u, v, tone]) => ({ x: X + u, y: Y + v, tone, n }));
}

const clamp = (v) => Math.max(0, Math.min(1, v));
/* widest and whole at the blade, a thread at its end */
export function trailPixels(spots, key, tint, alpha) {
  const [low, face, light] = tint ? TINTS[tint] : LOOKS[key].tones, set = new Map();
  for (let i = spots.length - 1; i > 0; i--) {
    const [x0, y0] = spots[i], [x1, y1] = spots[i - 1], q = 1 - i / spots.length, d = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    for (let j = 0; j <= d; j++) {
      const k = q + j / d / spots.length, n = Math.round((3 + 13 * k) * clamp(alpha)), wide = k > 0.75 ? 2 : k > 0.35 ? 1 : 0;
      if (n < 1) continue;
      const x = Math.round(x0 + ((x1 - x0) * j) / d), y = Math.round(y0 + ((y1 - y0) * j) / d);
      for (let v = -wide; v <= wide; v++) {
        const px = steep ? x + v : x, py = steep ? y : y + v, id = px + ',' + py, m = v ? Math.round(n * (Math.abs(v) > 1 ? 0.35 : 0.6)) : n, had = set.get(id);
        if (m > 0 && !(had && had.n > m)) set.set(id, { x: px, y: py, tone: v ? (Math.abs(v) > 1 ? low : face) : k > 0.5 ? light : face, n: m });
      }
    }
  }
  return [...set.values()];
}

/* the i-th of a fixed scatter, 0 to 1 */
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
export function burstPixels(x, y, k, key, tint, alpha, size = 1) {
  if (!(k >= 0 && k < 1)) return [];
  const tones = tint ? TINTS[tint] : LOOKS[key].tones, out = [], n = Math.round(16 * clamp(alpha) * clamp((1 - k) * 1.8)), many = Math.round(10 * size);
  for (let i = 0; i < many && n > 0; i++) {
    const a = (i / many) * TAU + spot(i) * 0.5, r = (3 + 13 * size * (0.6 + 0.5 * spot(i + 9))) * k ** 0.6, big = k < 0.5 ? 2 : 1, px = Math.round(x + Math.cos(a) * r), py = Math.round(y + Math.sin(a) * r * 0.8);
    for (let u = 0; u < big; u++) for (let v = 0; v < big; v++) out.push({ x: px + u, y: py + v, tone: tones[(i % 2) + 1], n });
  }
  return out;
}

export function slitPixels(x, y, k, key, tint, alpha) {
  if (!(k >= 0 && k < 1)) return [];
  const tones = tint ? TINTS[tint] : LOOKS[key].tones, out = [], n = Math.round(16 * clamp(alpha) * (1 - k)), h = Math.round(30 * Math.sin(Math.min(1, k * 2.2 + 0.25) * Math.PI / 2));
  if (n < 1) return out;
  for (let v = -h; v <= 4; v++) { const w = Math.max(0, Math.round(2.6 * (1 + v / h) * (1 - k))); for (let u = -w; u <= w; u++) out.push({ x: Math.round(x) + u, y: Math.round(y) + v, tone: tones[Math.abs(u) > 1 ? 0 : Math.abs(u) ? 1 : 2], n }); }
  return out;
}
