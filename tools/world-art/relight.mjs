// ════════════════════════════════════════════════════════════════════════
// tools/world-art/relight.mjs — A PAINTED GROUND AT ANOTHER HOUR: the whole sheet falls into the dark, and what burns or shines on it takes it back.
//
// Every px moves to the nearest color of the palette under one of a few flat lights, from the dark up to full: no blend, no alpha. The edge between two lights wanders with the noise.
//   relight(sheet, { stages, lights, at })   stages: dark to bright, [red, green, blue] each; lights: [x, y, reach across, reach down] in tiles; at(px, py, level): the last word on a px's level, null for one that keeps its paint; without: colors no light may turn a px into
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what its painters write
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, ART_DIR } from './build.mjs';
import { noise } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';

const PALETTE = Object.values(JSON.parse(readFileSync(join(ROOT, ART_DIR, 'palette.json'), 'utf8')).ramps).flat().map((c) => rgb(c));

/** The nearest color of the palette to [r, g, b]; the eye minds green most. */
function nearest(r, g, b, palette) {
  let best = null, least = Infinity;
  for (const p of palette) { const m = (r + p[0]) / 2, q = (2 + m / 256) * (r - p[0]) ** 2 + 4 * (g - p[1]) ** 2 + (2 + (255 - m) / 256) * (b - p[2]) ** 2; if (q < least) { least = q; best = p; } }
  return best;
}

export function relight({ data, w, h }, { stages, lights = [], at, without = [], T = 32, rag = 0.16 }) {
  const palette = PALETTE.filter((p) => !without.some((q) => rgb(q).every((v, i) => v === p[i])));
  const seen = stages.map(() => new Map()), top = stages.length - 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let k = 0;
    for (const [lx, ly, rx, ry] of lights) k = Math.max(k, 1 - Math.hypot((x / T - lx) / rx, (y / T - ly) / ry));
    if (at) k = at(x, y, k);
    if (k === null) continue;
    const n = Math.max(0, Math.min(top, Math.floor((k + (noise(x, y, 30, 911) - 0.5) * rag + (noise(x, y, 7, 912) - 0.5) * rag * 0.6) * (top + 1)))), i = (y * w + x) * 4;
    const was = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    let c = seen[n].get(was);
    if (!c) { const [r, g, b] = stages[n]; seen[n].set(was, c = nearest(data[i] * r, data[i + 1] * g, data[i + 2] * b, palette)); }
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
  }
}

/** Swap colors of `sheet` where `on(px, py)`: { from: to }. What a hero stands on must share no color with the water beside it (./crossings.mjs [wet]). */
export function swapOn({ data, w }, on, hues) {
  const to = new Map(Object.entries(hues).map(([a, b]) => [rgb(a).join(), rgb(b)]));
  for (let i = 0; i < data.length; i += 4) { const c = to.get(data[i] + ',' + data[i + 1] + ',' + data[i + 2]); if (c && on((i >> 2) % w, Math.floor((i >> 2) / w))) data.set(c, i); }
}
