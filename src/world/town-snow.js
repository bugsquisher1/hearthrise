// ════════════════════════════════════════════════════════════════════════
// src/world/town-snow.js — WHERE THE SEASON'S SNOW LIES IN TOWN (display only; the row: src/data/world/season.js `snow`).
//
// Laid once per map from the ground's own characters, the same on every screen: a smooth noise says where a drift is, the ground says how much
// of it shows (deep on grass, thin on paths and cobbles), and round a fire there is none. It is decided at tile CORNERS: a corner is under snow
// only where all four tiles round it take snow, so none hangs over water, rock or a floor, and a tile draws the frame of its four corners
// (tools/world-art/season-art.mjs snow, whose frames meet pixel for pixel). core/compose.js draws it flat, first of all ground art, one frame
// a tile and never one over another; no tap finds it.
// PURE: no DOM, no clock.
// ════════════════════════════════════════════════════════════════════════
import { GROUND_ROWS } from '../data/world/town/ground.js';
import { WEST } from '../data/world/town/plan.js';

/* a fixed number in 0..1 for a tile */
const hash = (x, y, k) => { let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(k + 1, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const soft = (t) => t * t * (3 - 2 * t);
/* the drifts: smooth noise, `size` tiles to a swell */
function swell(x, y, size, k) {
  const gx = x / size, gy = y / size, x0 = Math.floor(gx), y0 = Math.floor(gy), u = soft(gx - x0), v = soft(gy - y0);
  const top = hash(x0, y0, k) * (1 - u) + hash(x0 + 1, y0, k) * u, low = hash(x0, y0 + 1, k) * (1 - u) + hash(x0 + 1, y0 + 1, k) * u;
  return top * (1 - v) + low * v;
}

/* The noise of one swell runs along its own grid, so read straight its drifts had square corners and edges tiles long. The place is read
   turned and bent, no two swells alike, and a drift's edge goes round. */
function drift(x, y, size, k, turn) {
  const bx = x + 2.2 * Math.sin(y / 2.7 + k) + 0.8 * Math.sin(y / 1.1), by = y + 2.2 * Math.sin(x / 3.1 + 2 * k) + 0.8 * Math.sin(x / 1.3), c = Math.cos(turn), s = Math.sin(turn);
  return swell(bx * c - by * s, bx * s + by * c, size, k);
}

/** The frame of a tile whose corners under snow are `shape` (1 NW, 2 NE, 4 SW, 8 SE), and the first of the two frames of loose flakes. */
export const snowFrame = (shape, x, y) => (shape - 1) * 4 + (x & 1) + 2 * (y & 1);
export const FLAKES = 60;

/** @param {{cover: Record<string, number>, melt: readonly (readonly number[])[]}} snow
 *  @returns {Int16Array} x, y and frame of each tile with snow, one after another (some 8,000 tiles, kept while the town is open) */
export function layTownSnow(snow) {
  const out = [], W = GROUND_ROWS[0].length, H = GROUND_ROWS.length;
  const takes = (x, y) => (y >= 0 && y < H && x >= 0 && x < W ? snow.cover[GROUND_ROWS[y][x]] || 0 : 0);
  /* tiles from the nearest fire's bare ring, below 0 inside it */
  const fromFire = (x, y) => Math.min(...snow.melt.map(([mx, my, clear]) => Math.hypot(x - mx - WEST, (y - my) * 1.25) - clear));
  const under = new Uint8Array((W + 1) * (H + 1));
  /* a drift thins out toward a road, a wall's yard or a bank, so it ends on its own edge and not along theirs */
  const near = (x, y) => { let bare = 0; for (let j = -3; j < 3; j++) for (let i = -3; i < 3; i++) if (!takes(x + i, y + j)) bare++; return 1 - 0.7 * Math.min(1, bare / 14); };
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
    const full = Math.min(takes(x - 1, y - 1), takes(x, y - 1), takes(x - 1, y), takes(x, y));
    const cover = full && full * near(x, y);
    if (cover && cover > 0.7 * drift(x, y, 5, 204, 0.62) + 0.3 * drift(x, y, 2.5, 205, 2.1) + 0.15 * (hash(x, y, 6) - 0.5) && fromFire(x, y) > hash(x, y, 9)) under[y * (W + 1) + x] = 1;
  }
  const lone = (k) => !under[k - 1] && !under[k + 1] && !under[k - W - 1] && !under[k + W + 1];   // one corner by itself draws as a dart
  under.forEach((u, k) => { if (u && lone(k)) under[k] = 0; });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = y * (W + 1) + x, shape = under[a] | (under[a + 1] << 1) | (under[a + W + 1] << 2) | (under[a + W + 2] << 3);
    if (shape) { out.push(x, y, snowFrame(shape, x, y)); continue; }
    const far = fromFire(x + 0.5, y + 0.5);
    if (takes(x, y) && far > -1 && hash(x, y, 3) < (far < 2 ? 0.2 : 0.03)) out.push(x, y, FLAKES + (hash(x, y, 4) < 0.5 ? 1 : 0));
  }
  return Int16Array.from(out);
}
