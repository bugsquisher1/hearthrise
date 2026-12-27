#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/work-tools-2026-12-27.mjs — THE TOOLS HEROES WORK WITH IN TOWN, DRAWN BY RULE (no generation, $0).
//
// Tyler 2026-12-27: "we should probably get some things put in like mining actions/fishing etc", "just the animations for idle gathering /
// crafting", "just do all of them". A hero's own sheet holds its weapon, so a tool is a unit of its own, laid over the hero's hands by
// src/world/at-work.js. Every frame's anchor is the HAND that holds it.
//
//   work_<tool>     dirs e and w (its mirror). `up`: worked against a thing north of the hero, five frames: rest, half way, back, hit, bounce.
//                   `side` (the hammer): against a thing beside it, the same five. `stir`: four frames round a pot. `hold`: two
//   work_rod        the rod, its line and its bobber, `river` (water level with the feet) and `shore` (water below them), eight frames:
//                   wait, wait, bite, back, cast, pull, lift, bare
//   work_catch_*    what comes up: a fish (two frames of wriggle) or an old boot
//   work_chips_*    what flies off: rock, wood, dirt, spark, rune, steam
//
// A tool is drawn in its own space, u along the shaft from the hand and v toward the way it swings, and turned to each angle by reading
// every pixel's middle back into that space: hard pixels, palette colours (art/world/palette.json), a one pixel outline.
//
//   node tools/world-art/work-tools-2026-12-27.mjs            write art/world/townside/<id>.{png,json}
//   node tools/world-art/work-tools-2026-12-27.mjs --check    exit 1 when a written source differs from this script
// Then: node tools/world-art/build.mjs --set townside
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, pixelHash } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = join(ROOT, 'art', 'world', 'townside');
const { ramps: R } = JSON.parse(readFileSync(join(ROOT, 'art', 'world', 'palette.json'), 'utf8'));
const INK = R.shadow[0], GLOVE = R.earth[2], GLOVE_LIT = R.earth[4];

/* ── a frame: a grid of colours round the hand ───────────────────────────── */
const frame = (w, h, ax, ay) => ({ w, h, ax, ay, px: Array(w * h).fill(null) });
const put = (f, x, y, c) => { const px = f.ax + Math.round(x), py = f.ay + Math.round(y); if (px >= 0 && py >= 0 && px < f.w && py < f.h) f.px[py * f.w + px] = c; };
function outline(f) {
  const had = f.px.slice();
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    if (had[y * f.w + x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => x + dx >= 0 && x + dx < f.w && y + dy >= 0 && y + dy < f.h && had[(y + dy) * f.w + x + dx])) f.px[y * f.w + x] = INK;
  }
  return f;
}
function mirror(f) {
  const m = frame(f.w, f.h, f.w - 1 - f.ax, f.ay);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) m.px[y * f.w + f.w - 1 - x] = f.px[y * f.w + x];
  return m;
}
/** Every pixel read back into the tool's own space: `deg` up from the right, v clockwise of the shaft. */
function turned(f, deg, colorAt, at = [0, 0]) {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const dx = x - f.ax - at[0], up = f.ay + at[1] - y, col = colorAt(dx * c + up * s, dx * s - up * c);
    if (col) f.px[y * f.w + x] = col;
  }
  return f;
}

/* ── the tools ──────────────────────────────────────────────────────────── */
const shaft = (len, [dark, lit] = [R.earth[2], R.earth[4]]) => (u, v) => {
  if (u >= -1.4 && u < 1.6 && Math.abs(v) < 1.7) return v < 0 ? GLOVE_LIT : GLOVE;      // the hands on it
  if (u >= 4.4 && u < 7.4 && Math.abs(v) < 1.7 && len > 12) return v < 0 ? GLOVE_LIT : GLOVE;
  return u >= -4 && u <= len && Math.abs(v) < 0.95 ? (v < 0 ? lit : dark) : null;
};
const over = (...parts) => (u, v) => { for (const p of parts) { const c = p(u, v); if (c) return c; } return null; };

const pick = over((u, v) => {
  const bend = 16.5 - (v * v) / 17, thick = 1.75 - Math.abs(v) * 0.11;
  return Math.abs(v) <= 9.2 && Math.abs(u - bend) < thick ? (u - bend > 0.3 ? R.iron[3] : Math.abs(v) > 7 ? R.steel[3] : R.iron[1]) : null;
}, shaft(16.5));
const axe = over((u, v) => {
  if (v >= -2.4 && v < 1 && u > 11.5 && u < 16.5) return R.iron[1];
  return v >= 1 && v <= 6.6 && Math.abs(u - 14) < 2 + v * 0.5 ? (v > 5.2 ? R.steel[3] : v > 3.4 ? R.steel[2] : R.steel[1]) : null;
}, shaft(16));
const hammer = over((u, v) => (u >= 9 && u <= 13.4 && Math.abs(v) <= 4.6 ? (v > 3.2 ? R.iron[3] : u > 11.8 ? R.iron[2] : R.iron[1]) : null), shaft(11));
const hoe = over((u, v) => (v >= -1 && v <= 7 && u > 16.6 - v * 0.12 && u < 19.2 - v * 0.12 ? (v > 5.4 ? R.steel[3] : R.iron[2]) : null), shaft(18));
const mallet = over((u, v) => (u >= 7.4 && u <= 12.4 && Math.abs(v) <= 3.8 ? (u > 11 ? R.earth[6] : v > 2.4 ? R.earth[4] : R.earth[5]) : null), shaft(9));
const knife = over((u, v) => (u > 2 && u < 10 && v > -1.2 && v < 1.7 - Math.max(0, u - 7) * 0.5 ? (v > 0.4 ? R.steel[3] : R.steel[1]) : null), shaft(2));
const ladle = over((u, v) => (Math.hypot(u - 12.5, v) < 2.5 ? (v < 0 ? R.iron[3] : R.iron[1]) : null), shaft(11, [R.iron[1], R.iron[3]]));
const peel = over((u, v) => (u > 17 && u < 24.5 && Math.abs(v) < 3.4 ? (v < -1 ? R.earth[6] : R.earth[5]) : null), shaft(18, [R.earth[3], R.earth[5]]));

/** One tool's clip: [angle, dx, dy] a frame. */
const clip = (tool, poses, n = 56) => poses.map(([deg, x = 0, y = 0]) => outline(turned(frame(n, n, n / 2, n / 2), deg, tool, [x, y])));
const blow = (hit) => [[78], [118], [150], [hit], [hit + 16]];

/* ── the rod: its line hangs from the tip to the bobber ─────────────────── */
const WATER = Object.freeze({ river: [44, 14], shore: [27, 48] });
const ROD_W = 88, ROD_H = 96, ROD_AT = [30, 40];
const LINE = R.bone[0];
function rodFrame(water, { deg, bend = 0, to = null, sag = 0, bob = null }) {
  const f = frame(ROD_W, ROD_H, ...ROD_AT), a = (deg * Math.PI) / 180, L = 24, pts = [];
  for (let i = -4; i <= L; i += 0.5) { const t = Math.max(0, i / L), b = a - bend * t * t; pts.push([Math.cos(b) * i, -Math.sin(b) * i, i]); }
  for (const [x, y, i] of pts) { put(f, x, y, i > 16 ? R.earth[5] : R.earth[4]); if (i < 11) put(f, x, y + 1, R.earth[2]); }
  for (const [x, y] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) put(f, x, y, y < 0 ? GLOVE_LIT : GLOVE);
  for (const [x, y] of [[1, 2], [2, 2], [1, 3], [2, 3]]) put(f, x, y, y < 3 ? R.iron[3] : R.iron[1]);   // its reel
  outline(f);
  const [tx, ty] = pts[pts.length - 1];
  if (to) {
    const n = Math.ceil(Math.max(Math.abs(to[0] - tx), Math.abs(to[1] - ty))) * 2;
    for (let i = 1; i <= n; i++) { const k = i / n; put(f, tx + (to[0] - tx) * k, ty + (to[1] - ty) * k + sag * 4 * k * (1 - k), LINE); }
  }
  if (bob) {
    const [bx, by] = water, ring = (w, c) => { for (let x = -w; x <= w; x++) if (Math.abs(x) > w - 3) put(f, bx + x, by + 1, c); };
    if (bob !== 'under') { for (const x of [-1, 0]) { put(f, bx + x, by - 2 + (bob === 'low' ? 1 : 0), R.blood[1]); put(f, bx + x, by - 1 + (bob === 'low' ? 1 : 0), bob === 'low' ? R.blood[0] : R.bone[1]); } ring(bob === 'low' ? 5 : 3, R.frost[1]); }
    else { ring(7, R.frost[1]); ring(4, R.bone[1]); put(f, bx, by - 1, R.blood[1]); }
  }
  return f;
}
const rod = (water) => {
  const top = [water[0], water[1] - 2], low = [water[0], water[1] - 1];
  return [
    { deg: 38, to: top, sag: 5, bob: 'up' }, { deg: 38, to: low, sag: 5, bob: 'low' }, { deg: 32, bend: 0.25, to: water, sag: 1, bob: 'under' },
    { deg: 122, to: [-24, -2], sag: -3 }, { deg: 46, to: [water[0] - 2, -16], sag: -4 }, { deg: 74, bend: 0.75, to: water, bob: 'under' },
    { deg: 84, bend: 0.35, to: [15, -10], sag: 0 }, { deg: 66 },
  ].map((p) => rodFrame(water, p));
};

/* ── what comes up, and what flies off ──────────────────────────────────── */
const KEY = { B: R.frost[0], L: R.frost[1], D: R.water[1], W: R.bone[1], G: R.iron[3], K: INK, E: R.earth[2], F: R.earth[4], S: R.earth[1] };
const drawn = (rows, ax, ay) => { const f = frame(rows[0].length + 2, rows.length + 2, ax + 1, ay + 1); rows.forEach((r, y) => [...r].forEach((k, x) => k !== '.' && put(f, x - ax, y - ay, KEY[k]))); return outline(f); };
const FISH = [
  ['.WG.', 'WKGB', 'WGBB', 'WGBB', 'WGBD', 'WLBD', '.LB.', '.BD.', '..D.', '.DBD', 'DD.D'],
  ['.GW.', 'BGKW', 'BBGW', 'BBGW', 'DBGW', 'DBLW', '.BL.', '.DB.', '.D..', 'DBD.', 'D.DD'],
].map((r) => drawn(r, 2, 0));
const BOOT = [drawn(['.FFFF..', '.EFFF..', '.EEFF..', '.EEFF..', '.EEFFF.', '.EEEFFF', 'SSSSSSS', 'S.SSSSS'], 3, 0)];

const CHIPS = Object.freeze({
  rock: { ink: [R.bone[1], R.bone[0], R.stone[3]], n: 9, up: 6, edge: true, star: true },
  wood: { ink: [R.earth[6], R.earth[5], R.earth[4]], n: 9, up: 4.8, edge: true },
  dirt: { ink: [R.earth[3], R.earth[2], R.earth[4]], n: 9, up: 4.2, edge: true },
  spark: { ink: [R.torch[1], R.bone[1], R.torch[0]], n: 11, up: 4.8, edge: false, star: true },
  rune: { ink: [R.frost[1], R.frost[0], R.bone[1]], n: 10, up: 4, edge: false },
});
const CHIP_FRAMES = 6;
/** Thrown up from the anchor and falling back: the same pieces every time, each on its own way (no dice). */
function chips({ ink, n, up, edge, star }) {
  return Array.from({ length: CHIP_FRAMES }, (_, k) => {
    const f = frame(44, 44, 22, 26), t = k + 0.6;
    for (let i = 0; i < n; i++) {
      const spread = ((i * 7) % n) / (n - 1) * 2 - 1, vy = up * (0.5 + ((i * 4) % 7) / 8);
      if (k >= CHIP_FRAMES - 2 && i % (CHIP_FRAMES + 1 - k)) continue;   // the last few thin out
      const x = spread * 2.7 * t, y = -vy * t + 0.95 * t * t, big = i % 3 === 0 && k < 4;
      put(f, x, y, ink[i % 3]);
      if (big) { put(f, x + 1, y, ink[i % 3]); put(f, x, y + 1, ink[2]); }
    }
    if (edge) outline(f);
    if (star && k < 2) for (let r = -4 + k; r <= 4 - k; r++) { const c = Math.abs(r) < 2 ? R.bone[1] : R.torch[1]; put(f, r, 0, c); put(f, 0, r, c); }   // the blow itself
    return f;
  });
}
function steam() {
  return Array.from({ length: 6 }, (_, k) => {
    const f = frame(20, 28, 10, 26);
    for (let i = 0; i < 3; i++) {
      const life = k + 0.6 - i * 1.2; if (life < 0 || life > 4) continue;
      const r = 1.3 + life * 0.45, cx = (i - 1) * 3 + Math.sin(k + i) * 1.4, cy = -life * 4.4 - 2;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) < r && (life < 2.5 || (x + y + k) % 2 === 0)) put(f, cx + x, cy + y, life < 1.5 ? R.bone[1] : R.bone[0]);
    }
    return f;
  });
}

const both = (frames) => ({ e: frames, w: frames.map(mirror) });
/** id -> { anims: { name: { fps, loop, dirs } }, tight? } */
export function sprites() {
  const tool = (anims) => ({ anims: Object.fromEntries(Object.entries(anims).map(([k, fr]) => [k, { fps: 0, loop: false, dirs: both(fr) }])) });
  const fly = (frames, fps = 14) => ({ anims: { play: { fps, loop: false, dirs: { s: frames } } } });
  return {
    work_pick: tool({ up: clip(pick, blow(42)) }),
    work_axe: tool({ up: clip(axe, blow(38)) }),
    work_hoe: tool({ up: clip(hoe, blow(30)) }),
    work_hammer: tool({ up: clip(hammer, blow(44), 40), side: clip(hammer, [[70], [105], [135], [12], [30]], 40) }),
    work_mallet: tool({ up: clip(mallet, blow(44), 40) }),
    work_knife: tool({ up: clip(knife, [[40, 0, -3], [40, 0, -2], [44, 0, -5], [20, 1, 1], [28, 0, -1]], 32), hold: clip(knife, [[30], [30, 1, 1]], 32) }),
    work_ladle: tool({ stir: clip(ladle, [[52, 0, 0], [40, 2, 1], [46, 5, 0], [60, 3, -1]], 48) }),
    work_peel: tool({ stir: clip(peel, [[52, 0, 0], [52, 2, -3], [52, 4, -5], [52, 2, -3]], 72) }),
    work_rod: tool({ river: rod(WATER.river), shore: rod(WATER.shore) }),
    work_catch_fish: fly(FISH, 7), work_catch_boot: fly(BOOT, 0),
    ...Object.fromEntries(Object.entries(CHIPS).map(([k, c]) => ['work_chips_' + k, fly(chips(c))])),
    work_chips_steam: fly(steam(), 8),
  };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** A sprite's sheet: a row a direction, clip after clip, every frame cut to the box its frames share. */
export function sheetOf(id, sprite) {
  const rows = Object.entries(sprite.anims).flatMap(([name, c]) => Object.entries(c.dirs).map(([dir, frames]) => ({ name, dir, frames })));
  const all = rows.flatMap((r) => r.frames), box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const f of all) f.px.forEach((c, i) => { if (!c) return; const x = (i % f.w) - f.ax, y = Math.floor(i / f.w) - f.ay; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); });
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1, img = createImage(w * Math.max(...rows.map((r) => r.frames.length)), h * rows.length);
  rows.forEach((r, ry) => r.frames.forEach((f, fx) => f.px.forEach((c, i) => {
    if (!c) return;
    const at = ((ry * h + Math.floor(i / f.w) - f.ay - box[1]) * img.width + fx * w + (i % f.w) - f.ax - box[0]) * 4;
    img.data.set([...rgb(c), 255], at);
  })));
  const side = { id, class: /^work_chips/.test(id) ? 'vfx' : 'part', style: 's1', drawn: 'tools/world-art/work-tools-2026-12-27.mjs', material: /^work_chips/.test(id) ? 'light' : 'native', source: id + '.png', frame: [w, h], anchor_px: [-box[0], -box[1]], footprint: [1, 1],
    anims: Object.entries(sprite.anims).map(([name, c]) => ({ name, fps: c.fps, loop: c.loop, dirs: Object.fromEntries(Object.entries(c.dirs).map(([d, fr]) => [d, fr.length])) })),
    notes: 'A tool, or what it throws up, for a hero at a job in town. Drawn by tools/world-art/work-tools-2026-12-27.mjs: hard pixels, palette colours, no generation. The anchor is the hand (a tool) or the blow (chips).' };
  return { img, side };
}

function main() {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [id, sprite] of Object.entries(sprites())) {
    const { img, side } = sheetOf(id, sprite), png = join(DIR, id + '.png'), json = JSON.stringify(side, null, 2) + '\n';
    if (check) {
      let same = false;
      try { same = pixelHash(decodePNG(readFileSync(png))) === pixelHash(img) && readFileSync(join(DIR, id + '.json'), 'utf8').replace(/\r\n/g, '\n') === json; } catch { /* absent */ }
      if (!same) { console.error('stale: ' + id); stale++; }
      continue;
    }
    writeFileSync(png, encodePNG(img));
    writeFileSync(join(DIR, id + '.json'), json);
    console.log('wrote ' + id + ' (' + img.width + 'x' + img.height + ', anchor ' + side.anchor_px + ')');
  }
  if (stale) process.exit(1);
  if (check) console.log('work-tools --check: the sources match this script');
}

if (isMain(import.meta.url)) main();
