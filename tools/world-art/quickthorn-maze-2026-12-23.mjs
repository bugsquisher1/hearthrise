#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/quickthorn-maze-2026-12-23.mjs — QUICKTHORN MAZE'S BODIES, ICONS AND HEDGES, RE-POURED FROM SHIPPED ART (no generation).
//
//   node tools/world-art/quickthorn-maze-2026-12-23.mjs [--check]
//
// The maze's monsters are clipped hedges that walk, so a shipped sheet in the leaf ramp IS the monster. Nothing is moved, scaled or
// redrawn: every sheet keeps its frames, clips, anchor and class, and only colours change.
//   quickthorn     ash_briar (ashfolk)        gray thorn to leaf, its wood and red hips kept
//   rosehip        seed_spitter (ashfolk)     the pod to hip red, the leaves under it to leaf
//   topiary_bull   yard_bull (tanfolk)        leaf, clipped with the hedge prop's own texture; horns to bare wood
//   sir_yew        captain_hask (muster)      leaf and texture, with yew berries and a cloak their red
//   lost_visitor   dead_teamster (oxroadfolk) coat and cap gone to moss
// The heads (assets/icons-bundle/pixel/heads) and the part and named-piece icons (assets/icons-bundle/pixel/items) are poured the same way from the icons named in
// ICONS. `hedgeFill` and `hedgeFace` are the clipped hedge as a floor tile and a wall face, cut from art/world/common/hedge.png:
// zone-grounds-2026-12-14.mjs paints the maze's walls with them.
// Every colour written is a palette colour. Repeatable: --check exits 1 when a written file differs.
// Then: build.mjs --set mazefolk, anim-audit --check, tests/world-assets.mjs, tests/pixel-icons.mjs.
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { createImage } from './png.mjs';
import { ALPHA_CUT } from '../../src/data/world/palette.js';
import { R, INK, lum, hueSat, at, same, readArt, repours, runRepour, facingOf } from './repour.mjs';
import { isMain } from '../../tests/_is-main.mjs';

/* ── the pours: a source colour (and its place in the frame) to a palette colour ── */
const HIP_FOOT = 25;   // the pod stands above this row of its 48 px frame, its leaves below
const POURS = Object.freeze({
  quickthorn: (c) => {
    const [h, s] = hueSat(c), l = lum(c);
    if (l < 0.06) return INK;
    if (l < 0.1) return R.leaf[0];
    if (h < 0.05 && s > 0.5) return l > 0.2 ? R.blood[1] : R.blood[0];
    if (s < 0.2) return at(R.leaf.slice(1), (l - 0.2) / 0.42);
    return at(R.earth.slice(1, 5), (l - 0.1) / 0.35);
  },
  rosehip: (c, x, y) => {
    const l = lum(c), pod = y < HIP_FOOT;
    if (l < 0.09) return INK;
    if (same(c, R.moss[1])) return pod ? R.blood[1] : R.leaf[4];
    if (same(c, R.moss[0])) return pod ? R.blood[0] : R.leaf[4];
    if (same(c, R.leaf[1])) return pod ? R.cloth[1] : R.leaf[1];
    if (hueSat(c)[1] < 0.12) return pod ? R.blood[0] : R.leaf[3];
    return pod ? R.cloth[1] : R.leaf[2];
  },
  topiary_bull: (c) => {
    const s = hueSat(c)[1], l = lum(c);
    if (l < 0.05) return INK;
    if (s < 0.32 && l > 0.5) return l < 0.7 ? R.earth[4] : R.earth[5];
    return at(R.leaf, (l - 0.05) / 0.44);
  },
  sir_yew: (c) => {
    const [h, s] = hueSat(c), l = lum(c);
    if (l < 0.045) return INK;
    if ((h < 0.045 || h > 0.95) && s > 0.45) return l < 0.14 ? R.cloth[0] : l < 0.19 ? R.cloth[1] : R.blood[0];
    return l > 0.6 ? R.moss[1] : at(R.leaf, (l - 0.04) / 0.38);
  },
  lost_visitor: (c) => {
    const [h, s] = hueSat(c), l = lum(c);
    if (l < 0.08) return INK;
    if (s > 0.3 && h > 0.02 && h < 0.16) return l > 0.5 ? R.moss[1] : l >= 0.22 && l < 0.33 ? R.leaf[3] : R.moss[0];
    return s < 0.15 && l > 0.3 && l < 0.38 ? R.moss[0] : c;
  },
});

/** The bodies: source sheet, pour, and whether the hedge's texture and a berry every n pixels go over it. */
export const BODIES = Object.freeze({
  quickthorn: { from: 'ashfolk/ash_briar' },
  rosehip: { from: 'ashfolk/seed_spitter', headAt: [8, 11], plain: true },   // the shipped head is the whole plant's thorns, so this one is the body's own standing frame
  topiary_bull: { from: 'tanfolk/yard_bull', clip: true },
  sir_yew: { from: 'muster/captain_hask', clip: true, berries: 41, plume: true, lift: 1 },
  lost_visitor: { from: 'oxroadfolk/dead_teamster' },
});
const SET = 'mazefolk';

/* ── the hedge's own texture ── */
const HEDGE = () => readArt('art/world/common/hedge.png');
const px = (img, x, y) => { const i = (y * img.width + x) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; };
/** -1, 0 or 1 a pixel: a leaf darker, as it is, or lighter, read off the hedge's clipped top. */
function clipPattern() {
  const h = HEDGE(), L = [];
  for (let y = 3; y < 15; y++) { L.push([]); for (let x = 4; x < h.width - 4; x++) L[L.length - 1].push(lum(px(h, x, y))); }
  const v = L.flat().sort((a, b) => a - b), lo = v[Math.floor(v.length / 3)], hi = v[Math.floor(2 * v.length / 3)];
  return L.map((r) => r.map((l) => (l < lo ? -1 : l > hi ? 1 : 0)));
}
/* the texture is laid from each frame's own foot, so it moves with the body and never swims across it */
function clip(img, cell, berries) {
  const P = clipPattern(), d = img.data, src = Uint8Array.from(d);
  for (let cy = 0; cy < img.height; cy += cell) for (let cx = 0; cx < img.width; cx += cell) {
    let x0 = cell, x1 = -1, y1 = -1;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) if (src[((cy + y) * img.width + cx + x) * 4 + 3] >= ALPHA_CUT) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    if (x1 < 0) continue;
    const ax = (x0 + x1 + 1) >> 1, ay = y1 + 1, wrap = (n, m) => ((n % m) + m) % m;
    for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) {
      const i = ((cy + y) * img.width + cx + x) * 4;
      if (src[i + 3] < ALPHA_CUT) continue;
      const k = R.leaf.findIndex((c) => same(c, [src[i], src[i + 1], src[i + 2]]));
      if (k < 1) continue;
      const to = berries && k >= 2 && wrap((x - ax) * 7 + (y - ay) * 13, berries) === 0 ? R.blood[1] : R.leaf[Math.max(1, Math.min(5, k + P[wrap(y - ay, P.length)][wrap(x - ax, P[0].length)]))];
      [d[i], d[i + 1], d[i + 2]] = to;
    }
  }
  return img;
}
/* Sir Yew's cloak is the red of his berries, so he stands out from the hedge he is cut from (played blind
   2026-12-23: "one more green monster"). His plume stays leaf, as the Yew Plume he drops is: a red patch
   this near the top of the frame's own body, and smaller than the cloak, is the plume. Where a swing lays the
   plume against the cloak they are one patch, and only its first rows are the plume. */
const PLUME = { rows: 11, most: 70, stands: 40 };
const CLOAK = [R.cloth[0], R.cloth[1], R.blood[0]];
function leafPlume(img, cell) {
  const d = img.data, W = img.width, tone = (i) => (d[i + 3] < ALPHA_CUT ? -1 : CLOAK.findIndex((c) => same(c, [d[i], d[i + 1], d[i + 2]])));
  for (let cy = 0; cy < img.height; cy += cell) for (let cx = 0; cx < W; cx += cell) {
    const at4 = (x, y) => ((cy + y) * W + cx + x) * 4, seen = new Set();
    const drawn = (y) => { for (let x = 0; x < cell; x++) if (d[at4(x, y) + 3] >= ALPHA_CUT) return true; return false; };
    let top = 0, foot = cell - 1;
    while (top < cell && !drawn(top)) top++;
    while (foot > top && !drawn(foot)) foot--;
    const upright = foot - top >= PLUME.stands;
    for (let y = top; y < Math.min(cell, top + PLUME.rows); y++) for (let x = 0; x < cell; x++) {
      if (seen.has(y * cell + x) || tone(at4(x, y)) < 0) continue;
      const patch = [[x, y]]; seen.add(y * cell + x);
      for (let k = 0; k < patch.length; k++) for (let ny = patch[k][1] - 1; ny <= patch[k][1] + 1; ny++) for (let nx = patch[k][0] - 1; nx <= patch[k][0] + 1; nx++) {
        if (nx < 0 || ny < 0 || nx >= cell || ny >= cell || seen.has(ny * cell + nx) || tone(at4(nx, ny)) < 0) continue;
        seen.add(ny * cell + nx); patch.push([nx, ny]);
      }
      const small = patch.length <= PLUME.most;
      for (const [qx, qy] of patch) if (small || (upright && qy < top + PLUME.rows)) { const i = at4(qx, qy); [d[i], d[i + 1], d[i + 2]] = R.leaf[tone(i) + 1]; }
    }
  }
  return img;
}
/* walking north-west, the source's sword jumps out from behind the cloak for four steps of six, and standing that way it isn't there at all: his body
   and cloak hide it on every step (tools/world-art/anim-audit.mjs, read frame by frame 2026-12-23). A row that reaches further out than a hand is
   blade; a row with none beside it is what was left of its outline */
const REACH = 5;
function sheathe(img, cell, side) {
  const f = facingOf(img, cell, side, 'walk', 'nw'), solid = (i, x, y) => f.rgba(i, x, y)[3] >= ALPHA_CUT, cloak = (i, x, y) => solid(i, x, y) && CLOAK.some((c) => same(c, f.rgba(i, x, y)));
  /* how far row y stands out left of the cloak: [first solid pixel, first cloak pixel] */
  const out = (i, y) => { let x = 0; while (x < cell && !solid(i, x, y)) x++; let c = x; while (c < cell && !cloak(i, c, y)) c++; return c < cell ? [x, c] : [0, 0]; };
  for (let i = 0; i < f.n; i++) for (const blade of [(y, n) => n(y) > REACH, (y, n) => n(y) > 1 && n(y - 1) < 2 && n(y + 1) < 2]) {
    const rows = Array.from({ length: cell }, (_, y) => out(i, y)), n = (y) => (rows[y] ? rows[y][1] - rows[y][0] : 0);
    for (let y = 28; y < 48; y++) if (blade(y, n)) { for (let x = rows[y][0]; x < rows[y][1] - 1; x++) f.put(i, x, y, [0, 0, 0, 0]); f.put(i, rows[y][1] - 1, y, [...INK, 255]); }
  }
}
/* ── the icons: [the icon it is poured from, the pour] ── */
const ICONS = Object.freeze({
  hawthorn_sprig: ['mosslight_tendril', (c) => { const [h, s] = hueSat(c); return s > 0.5 && h < 0.24 && lum(c) > 0.35 ? (lum(c) > 0.6 ? R.blood[1] : R.blood[0]) : c; }],
  split_rosehip: ['spitter_seed', (c) => { const l = lum(c); return l < 0.09 ? INK : l < 0.2 ? R.cloth[0] : l < 0.27 ? R.cloth[1] : l < 0.36 ? R.blood[0] : R.blood[1]; }],
  boxwood_horn: ['orchard_boar_tusk', (c) => { const l = lum(c); return l < 0.09 ? INK : l > 0.75 ? R.moss[1] : l > 0.55 ? R.leaf[5] : l > 0.42 ? R.leaf[4] : c; }],
  maze_ticket: ['farmhands_tag', (c) => { const [h, s] = hueSat(c), l = lum(c); return l < 0.09 ? INK : s > 0.35 && h < 0.16 ? R.blood[0] : l > 0.55 ? R.bone[1] : l > 0.42 ? R.bone[0] : l > 0.28 ? R.earth[6] : R.earth[3]; }],
  yew_plume: ['crow_quill', (c) => { const l = lum(c); return l < 0.06 ? INK : l > 0.6 ? R.earth[5] : at(R.leaf.slice(1), (l - 0.06) / 0.4); }],
  sir_yews_sword: ['barrow_knights_blade', (c) => { const [h, s] = hueSat(c), l = lum(c); return l < 0.06 ? INK : s > 0.3 && h < 0.17 ? at(R.leaf.slice(1), (l - 0.06) / 0.45) : h > 0.42 && h < 0.7 && l > 0.3 ? at(R.steel, (l - 0.2) / 0.62) : c; }],
  rose_wreath: ['sallows_wreath', (c) => { const l = lum(c); return hueSat(c)[1] < 0.25 && l > 0.4 ? (l > 0.72 ? R.blood[1] : R.blood[0]) : c; }],
});

/* ── the clipped hedge as ground: a 32 px top fill and a wall face, laid from patches of the prop's own pixels ── */
const hash = (a, b, s) => { let n = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(s + 1, 2246822519); n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) >>> 0; };
function patches(w, h, y0, y1, seed) {
  const src = HEDGE(), out = createImage(w, h), PW = 7, PH = 4;
  for (let gy = 0; gy < h; gy += PH) for (let gx = 0; gx < w; gx += PW) {
    const r = hash(gx, gy, seed), sx = 4 + (r % (src.width - 8 - PW)), sy = y0 + ((r >>> 9) % Math.max(1, y1 - y0 - PH + 1));
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      if (gy + y >= h || gx + x >= w) continue;
      const c = px(src, sx + x, sy + y), i = ((gy + y) * w + gx + x) * 4;
      [out.data[i], out.data[i + 1], out.data[i + 2], out.data[i + 3]] = [...c, 255];
    }
  }
  return out;
}
/** The hedge's clipped top, 32 x 32. */
export const hedgeFill = () => patches(32, 32, 3, 11, 5);
/** The hedge's front, `h` px tall: its lit lip to its shaded foot, every row from the prop's own depth. */
export function hedgeFace(w = 128, h = 20) {
  const src = HEDGE(), out = createImage(w, h);
  for (let y = 0; y < h; y++) {
    const sy = Math.min(src.height - 3, 9 + Math.round((y / (h - 1)) * (src.height - 12)));
    for (let x = 0; x < w; x++) {
      const c = px(src, 4 + ((x + (hash(x >> 3, 0, 3) % 5)) % (src.width - 8)), sy), i = (y * w + x) * 4;
      [out.data[i], out.data[i + 1], out.data[i + 2], out.data[i + 3]] = [...c, 255];
    }
  }
  return out;
}

/** Every file this writes: path -> bytes. */
export const outputs = () => repours({ set: SET, ground: 'Quickthorn Maze', tool: 'tools/world-art/quickthorn-maze-2026-12-23.mjs', icons: ICONS,
  bodies: Object.fromEntries(Object.entries(BODIES).map(([id, b]) => [id, { from: b.from, pour: POURS[id], headAt: b.headAt, plain: b.plain, lift: b.lift, after: b.clip ? (img, cell) => clip(b.plume ? leafPlume(img, cell) : img, cell, b.berries || 0) : undefined,
    ...(id === 'sir_yew' ? { steady: sheathe, steadied: 'the sword his north-west walk showed on four steps of six' } : {}) }])) });

if (isMain(import.meta.url)) process.exit(runRepour('quickthorn-maze', outputs()));
