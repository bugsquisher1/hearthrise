// src/world/render/moment-light.js — THE LIGHT A FIND OR A LEVEL STANDS IN, ON THE WORLD'S CANVAS (hunt-vfx.js MOMENT_LIGHT): a column that rises,
// stands and thins away, motes climbing it, and one ring that runs out along the ground as it lands. Flat bands of one tone in art pixels, never a
// gradient, and behind whoever stands there (drop-paint.js layUnder), so the fight in front of it is never hidden.
//   Flashing Effects off (`calm`)   the column fades in where it stands and no ring runs
//   Particles (`bits`)              Less Effects keeps two motes, Off none
import { MOMENT_FADE_MS, MOMENT_LIGHT, MOMENT_RING_MS } from '../../data/hunt-vfx.js';

/* the bands: [share of its half width, opacity, share of its height], the widest first */
const BANDS = Object.freeze([[1, 0.2, 0.7], [0.55, 0.32, 0.87], [0.14, 0.85, 1]]);
/* each mote: its place across the column (-1..1), where it starts and its pace */
const MOTES = Object.freeze([[-0.8, 0.1, 1], [0.7, 0.45, 2], [-0.3, 0.7, 1], [0.95, 0.85, 1], [0.25, 0.3, 2], [-1.1, 0.55, 1], [1.2, 0.2, 1], [-0.55, 0.9, 2]]);
const MOTES_AT = Object.freeze({ full: Infinity, less: 2, off: 0 });
const GOLD_THICK = 1.6;   // a find's pillar of gold stands out more than a Level's light
const RING_DOTS = 44, FLAT = 0.42;

/** The light at `age` ms: { tall, wide } in art px, its opacity, the motes it keeps, and its ring's reach and opacity (null: none). Pure. */
export function lightAt(tone, age, { calm = false, bits = 'full' } = {}) {
  const l = MOMENT_LIGHT[tone];
  if (!l) return null;
  const up = Math.min(1, age / l.riseMs), left = Math.max(0, Math.min(1, (age - l.riseMs - l.holdMs) / MOMENT_FADE_MS)), r = age / MOMENT_RING_MS;
  if (left >= 1) return null;
  return { tall: Math.round(l.tall * (calm ? 1 : up)), wide: Math.max(1, Math.round(l.wide * (1 - left))), alpha: (calm ? up : 1) * (1 - left), motes: Math.min(l.motes, MOTES_AT[bits] ?? Infinity),
    ring: !calm && r < 1 ? { reach: Math.round(l.ring * (0.3 + 0.7 * (1 - (1 - r) * (1 - r)))), alpha: r < 0.5 ? 0.9 : 0.45 } : null };
}

/** The box a tone's light can fill, in dots of `k` px about its foot: [x, y, w, h]. @returns {[number, number, number, number]} */
export function lightBox(tone, x, foot, k) {
  const l = MOMENT_LIGHT[tone], half = Math.max(l.ring, Math.ceil(l.wide * 1.3)) + 2, down = Math.ceil(l.ring * FLAT) + 2;
  return [x - half * k, foot - (l.tall + 2) * k, 2 * half * k, (l.tall + 2 + down) * k];
}

/** Draws `lit` (lightAt's) on `g` with its foot at x, foot; `k` px a dot, `turn` 0..1 where the motes are; `gold`: the three bands' own colors, a find's pillar. */
export function paintLight(g, lit, color, x, foot, k, turn, gold = null) {
  const base = g.globalAlpha;
  g.fillStyle = color;
  if (lit.ring) {
    g.globalAlpha = base * lit.ring.alpha;
    for (let i = 0; i < RING_DOTS; i++) {
      const a = (i / RING_DOTS) * Math.PI * 2;
      g.fillRect(x + Math.round(Math.cos(a) * lit.ring.reach) * k - k, foot + Math.round(Math.sin(a) * lit.ring.reach * FLAT) * k - k, 2 * k, k);
    }
  }
  for (const [n, [share, alpha, high]] of BANDS.entries()) {
    if (gold) g.fillStyle = gold[n];
    const thick = gold ? Math.min(1, alpha * GOLD_THICK) : alpha;
    const half = Math.max(1, Math.round(lit.wide * share)), h = Math.round(lit.tall * high), top = Math.round(h / 4);
    g.globalAlpha = base * lit.alpha * thick;
    g.fillRect(x - half * k, foot - (h - top) * k, 2 * half * k, (h - top) * k);
    g.globalAlpha = base * lit.alpha * thick * 0.45;   // its last quarter thins out in one step
    g.fillRect(x - half * k, foot - h * k, 2 * half * k, top * k);
  }
  if (gold) g.fillStyle = gold[2];
  g.globalAlpha = base * lit.alpha;
  for (const [at, from, pace] of MOTES.slice(0, lit.motes)) g.fillRect(x + Math.round(at * lit.wide) * k, foot - Math.round(((from + turn * pace * 2) % 1) * lit.tall) * k, k, k);
  g.globalAlpha = base;
}
