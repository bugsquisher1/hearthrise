#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/hearth-fire.mjs — THE GREAT HEARTH AND ITS FIRE LOOP, CUT FROM THEIR GENERATIONS (lane/fix138-hearth-chest-big, 2026-11-17).
//
// Tyler 2026-11-17, on the redrawn Hearth: "I would like the flame to be a bit more flamey". The Hearth's art keeps an embers-only
// firebox; the town lays this loop over it (src/data/world/town/sites.js AMBIENT hearth_fire).
//   HEARTH  the 2026-12-25 redraw (Tyler: "I'd absolutely keep the new design"): the flame banner, the wide stair, soot and iron round the
//           mouth. Drawn and finished in art/world-src/gen-2026-12-25-town (hearth.py), 352 x 452, its 11-tile footprint wide.
//           The lower stair is cut off as hearth_stair, a flat sprite on the row in front
//   WIDE    its mouth is half as wide again as the first one's, and Tyler wanted the first fire's reds back in it. So the first loop burns on,
//           joined three abreast (joinFire): one tall tongue between two lower ones, each on another beat, over a bed of coals. The logs in front
//           of it are cut out of every frame (logs-mask.png), so they stand before the flames
//   FLARE   a fuel landing: the same tongues, the outer two leaping to the arch for six frames (FLARE)
// The fire, made as the first fire was (its sidecar):
//   BASE    the 2026-11-17 Hearth's firebox crop, 128 x 128 with its top-left on the FINAL canvas's px (CROP_AT)
//   STILL   inpaint_image_pro_flash of that crop in MASK (tall roaring flames filling the arch, seed 9, aa2c98e5)
//   FRAMES  animate_image of the still (seed 12, job d1764a77): f0 the still, f1-f8 the loop
// A pixel of a loop frame is FIRE where it differs from the base by more than CUT (the sum of its three channel differences) inside
// MASK; the loop is cut to the box every frame's fire fits, its anchor the mask's centre (the firebox's), 8 frames at the town's beat.
// The frames come back off the palette (animate_image draws free), so the sidecar's material is `light`, graded and snapped by the
// build as the first fire was. Its colour variants (tools/world-art/hearth-flames.mjs) need the flame pixels marked: this writes the
// verdigris twin that marks them by rule, the HOT pixels (the flames and the firebox they light: red over CUT_HOT, leading blue by HOT_LEAD) poured by
// value onto the verdigris ramp, where the first fire's twin was painted by hand.
//
//   TIPS    the still was painted inside MASK, so every frame's flames stop flat on its top row ("flame is cut off?", Tyler 2026-12-23). tipsOf
//           draws each tongue that touches that row in to a point: its own pixels, squeezed row by row, no new colour and no generation
//
//   node tools/world-art/hearth-fire.mjs           write art/world/hearth/great_hearth.png, hearth_fire and hearth_flare with their verdigris twins
//   node tools/world-art/hearth-fire.mjs --check   exit 1 when a written file differs from a fresh cut
// Then: node tools/world-art/hearth-flames.mjs, node tools/world-art/build.mjs --set hearth
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createImage, decodePNG, encodePNG, pixelHash, crop } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = 'art/world-src/gen-2026-11-17/great-hearth/';
const TOWN = 'art/world-src/gen-2026-12-25-town/', FINAL = TOWN + 'hearth-final.png', LOGS = TOWN + 'logs-mask.png';
/* the wide fire's frame, its top-left on the hearth's frame, and the firebox's centre there (sites.js AMBIENT hearth_fire) */
const WIDE = Object.freeze([92, 84]), AT = Object.freeze([128, 252]), CENTRE = Object.freeze([178, 317]);
/* the Hearth's contact row; the stair below it is a sprite of its own, laid flat, so heroes at the fire stand on it (its left edge, its width) */
const FOOT = 416, STAIR = Object.freeze([84, 184]);
/* the tongues, back to front: how many frames ahead each burns, its top-left in the wide frame, and whether it is turned round */
const TONGUES = Object.freeze([[3, -7, 22, true], [5, 35, 22, false], [0, 14, 4, false], [2, 14, 22, true]]);
/* the same fire burnt down, waiting (the sign-in screen's before anyone presses) */
const LOW = Object.freeze([[3, -7, 50, true], [5, 35, 50, false], [2, 14, 34, true]]);
/* the flare: how far the two outer tongues have leaped, frame by frame */
const FLARE = Object.freeze([8, 16, 20, 18, 12, 5]);
const BASE = SRC + 'firebox-crop-128x128-at128-248.png';
const FRAMES = Object.freeze(Array.from({ length: 8 }, (_, i) => SRC + 'fire-anim-s12-d1764a77/f' + (i + 1) + '.png'));
const MASK = Object.freeze([34, 34, 64, 62]);
const CUT = 90, CUT_HOT = 110, HOT_LEAD = 60;
/* the verdigris ramp, dark to light: the first fire's hand-painted twin used exactly these three for its flames */
const VERDIGRIS = Object.freeze(['#4f7a80', '#7ccf4a', '#c8e6e0']);

const read = (rel) => decodePNG(readFileSync(join(ROOT, rel)));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/* A pixel of a flame, not of the wall it lights: the walls' oranges stop at #da5f0c. */
const FLAME_RED = 230, TIP = Object.freeze({ rows: 15, lean: [2, -1, -3, 1, 3, -2, 1, -2], low: [0, 2, 1, 3, 0, 2, 1, 3] });
/** Frame `n` with no tongue cut flat: each run of flame on the top row narrows to a point over its last rows (more for a wide one), leaning a little, a different way each frame. */
export function tipsOf(img, n) {
  const { width: w, height: h } = img, src = Uint8Array.from(img.data), out = { width: w, height: h, data: Uint8Array.from(img.data) };
  const flame = (x, y) => x >= 0 && x < w && src[(y * w + x) * 4 + 3] > 0 && src[(y * w + x) * 4] >= FLAME_RED;
  for (let x = 0; x < w; x++) {
    if (!flame(x, 0)) continue;
    let a = x, b = x;
    while (flame(b + 1, 0)) b++;
    x = b;
    const rows = Math.min(TIP.rows, 2 + Math.ceil((b - a + 1) * 1.3)), low = rows > 6 ? TIP.low[n % TIP.low.length] : 0, lean = rows > 6 ? TIP.lean[n % TIP.lean.length] : 0, runs = [];
    for (let y = 0; y < rows; y++) {   // the tongue on each row: its edges move at most 1 px a row, so a second lick beside it is never taken for it
      const l = a, r = b;
      while (a < b && !flame(a, y)) a++;
      while (b > a && !flame(b, y)) b--;
      if (a === l && flame(a - 1, y)) a--;
      if (b === r && flame(b + 1, y)) b++;
      runs.push([a, b]);
    }
    const foot = runs[rows - 1], full = foot[1] - foot[0] + 1;
    runs.forEach(([l, r], y) => {
      let from = l, to = r;   // high up, a shoulder that grew out of the tongue goes with it, or it would stand alone beside the point
      if (y < rows - 4) { while (flame(from - 1, y)) from--; while (flame(to + 1, y)) to++; }
      for (let q = from - 2; q <= to + 2; q++) if (q >= 0 && q < w && (!flame(q, y) || (q >= from && q <= to))) out.data.fill(0, (y * w + q) * 4, (y * w + q) * 4 + 4);
      if (y < low) return;
      const t = (y - low) / (rows - 1 - low), wide = Math.min(r - l + 1, 1 + Math.round((full - 1) * t ** 0.85)), mid = (l + r) / 2 + lean * (1 - t) ** 1.5, at = Math.round(mid - (wide - 1) / 2);
      let rim = -1;   // the row's reddest pixel edges the tongue
      for (let q = l; q <= r; q++) if (flame(q, y) && (rim < 0 || src[(y * w + q) * 4 + 1] < src[rim + 1])) rim = (y * w + q) * 4;
      if (rim < 0) return;
      for (let q = 0; q < wide; q++) {
        const i = q === 0 || q === wide - 1 ? rim : (y * w + l + Math.round(((q + 0.5) * (r - l + 1)) / wide - 0.5)) * 4;
        if (at + q >= 0 && at + q < w && src[i + 3]) out.data.set(src.subarray(i, i + 4), (y * w + at + q) * 4);
      }
    });
  }
  /* what the drawing-in cut loose from the fire goes with it; the sparks that flew free before stay */
  const joined = (d) => {
    const seen = new Uint8Array(w * h), todo = [];
    const lit = (x, y) => x >= 0 && x < w && y >= 0 && y < h && !seen[y * w + x] && d[(y * w + x) * 4 + 3] > 0 && d[(y * w + x) * 4] >= FLAME_RED;
    for (let x = 0; x < w; x++) for (let y = h >> 1; y < h; y++) if (lit(x, y)) { seen[y * w + x] = 1; todo.push([x, y]); }
    while (todo.length) { const [x, y] = todo.pop(); for (let q = 0; q < 9; q++) { const X = x + (q % 3) - 1, Y = y + ((q / 3) | 0) - 1; if (lit(X, Y)) { seen[Y * w + X] = 1; todo.push([X, Y]); } } }
    return seen;
  };
  const was = joined(src), is = joined(out.data);
  for (let i = 0; i < w * h; i++) if (was[i] && !is[i] && out.data[i * 4] >= FLAME_RED) out.data.fill(0, i * 4, i * 4 + 4);
  return out;
}

/** The first loop's eight frames, cut from the firebox they were drawn on. */
export function cutFire() {
  const base = read(BASE), raw = FRAMES.map(read);
  const [mx, my, mw, mh] = MASK;
  const fire = (img, x, y) => { const i = (y * img.width + x) * 4; return [0, 1, 2].reduce((s, k) => s + Math.abs(img.data[i + k] - base.data[i + k]), 0) > CUT; };
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (const img of raw) for (let y = my; y < my + mh; y++) for (let x = mx; x < mx + mw; x++) if (fire(img, x, y)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const frames = raw.map((img, n) => {
    const out = createImage(w, h);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!fire(img, x, y)) continue;
      const i = (y * img.width + x) * 4;
      out.data.set([img.data[i], img.data[i + 1], img.data[i + 2], 255], ((y - y0) * w + x - x0) * 4);
    }
    return tipsOf(out, n);
  });
  return frames;
}

/** A frame's fire body: what hangs together with its core, so the first firebox's side bricks and stray marks go. */
function bodyOf(f) {
  const { width: w, height: h } = f, keep = new Uint8Array(w * h), todo = [], out = createImage(w, h);
  const lit = (x, y) => x >= 9 && x < 55 && y >= 0 && y < h && f.data[(y * w + x) * 4 + 3] > 0 && !keep[y * w + x];
  const take = (x, y) => { if (lit(x, y)) { keep[y * w + x] = 1; todo.push([x, y]); } };
  for (let y = 40; y < h; y++) for (let x = 26; x < 38; x++) take(x, y);
  while (todo.length) { const [x, y] = todo.pop(); for (let q = 0; q < 9; q++) take(x + (q % 3) - 1, y + ((q / 3) | 0) - 1); }
  for (let i = 0; i < w * h; i++) if (keep[i]) out.data.set(f.data.subarray(i * 4, i * 4 + 4), i * 4);
  return out;
}

const weight = (d, i) => (d[i + 3] ? 3 * d[i] + 6 * d[i + 1] + d[i + 2] : -1);
/** The first fire made as wide as the new mouth: its tongues joined by the brighter pixel, the front logs cut out. `leap` lifts the outer tongues. */
function joinFire(body, n, leap, logs, tongues = TONGUES) {
  const [W, H] = WIDE, out = createImage(W, H);
  for (const [ahead, x0, y0, turned, up] of [...tongues.map((t) => [...t, 0]), ...tongues.slice(0, leap ? 2 : 0).map((t) => [...t, leap])]) {
    const f = body[(n + ahead) % body.length];
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) {
      const X = x + x0, Y = y + y0 - up;
      if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
      const i = (y * f.width + (turned ? f.width - 1 - x : x)) * 4, o = (Y * W + X) * 4;
      if (weight(f.data, i) > weight(out.data, o)) out.data.set(f.data.subarray(i, i + 4), o);
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (logs.data[((y + AT[1]) * logs.width + x + AT[0]) * 4]) out.data.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 4);
  return out;
}

/** The fire's loop, its flare and the low fire, arrays of WIDE frames; `one`: the first fire's own tongue, uncut (the Tavern's grate). */
export function wideFire() {
  const body = cutFire().map(bodyOf), logs = read(LOGS);
  return { fire: body.map((_, n) => joinFire(body, n, 0, logs)), flare: FLARE.map((leap, n) => joinFire(body, n, leap, logs)), low: body.map((_, n) => joinFire(body, n, 0, logs, LOW)), one: body };
}

/** The loop's top-left on the hearth frame (the Tower window's FIRE_AT is held to it, tools/world-art/tower-window-art.mjs). */
export const fireAt = () => [...AT];

/** One row of frames as a sheet. */
function row(frames) {
  const w = frames[0].width, h = frames[0].height, img = createImage(w * frames.length, h);
  frames.forEach((f, n) => { for (let y = 0; y < h; y++) img.data.set(f.data.subarray(y * w * 4, (y + 1) * w * 4), (y * img.width + n * w) * 4); });
  return img;
}
/** The verdigris twin: the loop with its HOT pixels poured by value onto VERDIGRIS (hearth-flames.mjs reads the difference as the flame). */
export function verdigrisOf(sheet) {
  const out = { width: sheet.width, height: sheet.height, data: Uint8Array.from(sheet.data) };
  const hot = [];
  for (let i = 0; i < out.data.length; i += 4) {
    const [r, g, b] = out.data.subarray(i, i + 3);
    if (out.data[i + 3] && r >= CUT_HOT && r - b >= HOT_LEAD) hot.push([i, 0.299 * r + 0.587 * g + 0.114 * b]);
  }
  const ls = hot.map((p) => p[1]).sort((a, b) => a - b);
  for (const [i, l] of hot) {
    const k = Math.min(VERDIGRIS.length - 1, Math.floor((ls.indexOf(l) / ls.length) * VERDIGRIS.length));
    out.data.set(rgb(VERDIGRIS[k]), i);
  }
  return out;
}

const PL = Object.freeze({ tool: 'animate_image of an inpaint_image_pro_flash still (the flames) on the 2026-11-17 Hearth\'s firebox crop', image: 'd1764a77', seed: 12,
  still: 'aa2c98e5 (seed 9; alternate 6a2cde9a, seed 31)', source: 'art/world-src/gen-2026-11-17/great-hearth (firebox-crop-128x128-at128-248, fire-still-s9-aa2c98e5, fire-anim-s12-d1764a77)' });
function sidecar(id, anim, notes) {
  return { id, class: 'blaze', style: 's1', material: 'light', source: id + '.png', frame: [...WIDE], anchor_px: [CENTRE[0] - AT[0], CENTRE[1] - AT[1]], footprint: [1, 1],
    anims: [anim], pixellab: PL, notes: notes + ' Lies over great_hearth with its top-left on the hearth frame px (' + AT.join(', ') + '): the anchor is the firebox\'s centre, hearth px (' + CENTRE.join(', ') + '). Written by tools/world-art/hearth-fire.mjs.' };
}

/** Every file this tool writes: path -> bytes. */
export function drawAll() {
  const f = wideFire(), out = new Map(), hearth = read(FINAL);
  out.set('art/world/hearth/great_hearth.png', encodePNG(crop(hearth, 0, 0, hearth.width, FOOT + 1)));
  out.set('art/world/hearth/hearth_stair.png', encodePNG(crop(hearth, STAIR[0], FOOT + 1, STAIR[1], 32)));
  const alone = (id, frames, sc) => { out.set('art/world/hearth/' + id + '.png', encodePNG(row(frames))); out.set('art/world/hearth/' + id + '.json', Buffer.from(JSON.stringify(sc, null, 2) + '\n')); };
  const idle = (frames) => ({ name: 'idle', fps: 8, loop: true, dirs: { s: frames.length } });
  const put = (id, frames, anim, notes) => {
    const sheet = row(frames), png = (n) => 'art/world/hearth/' + n + '.png', json = (n, words) => out.set('art/world/hearth/' + n + '.json', Buffer.from(JSON.stringify(sidecar(n, anim, words), null, 2) + '\n'));
    out.set(png(id), encodePNG(sheet)); json(id, notes);
    out.set(png(id + '_verdigris'), encodePNG(verdigrisOf(sheet)));
    json(id + '_verdigris', id + ' with its hot pixels poured by value onto the verdigris ramp (copper green): the twin tools/world-art/hearth-flames.mjs reads as the flame mask for every other color.');
  };
  put('hearth_fire', f.fire, idle(f.fire), 'The Great Hearth\'s fire: the 2026-11-17 loop (Tyler, Dec 25: the original fire had the richer reds), three tongues abreast to fill the wide mouth, 8 frames at 8 fps.');
  put('hearth_flare', f.flare, { name: 'play', fps: 10, loop: false, dirs: { s: f.flare.length } }, 'A fuel lands: the fire\'s outer tongues leap to the arch for 0.6 s. Plays in place of hearth_fire.');
  alone('hearth_fire_low', f.low, sidecar('hearth_fire_low', idle(f.low), 'The Great Hearth\'s fire burnt low, waiting (src/app/iron/scene.js).'));
  alone('hearth_fire_grate', f.one, Object.assign(sidecar('hearth_fire_grate', idle(f.one), ''), { class: 'vfx', frame: [f.one[0].width, f.one[0].height], anchor_px: [32, 61], notes: 'One tongue of the Great Hearth\'s fire, for the Tavern\'s grate (src/shell/windows/town-iron/tavern-scene.js). Written by tools/world-art/hearth-fire.mjs.' }));
  return out;
}

function main(argv) {
  const check = argv.includes('--check');
  let stale = 0;
  for (const [rel, bytes] of drawAll()) {
    const file = join(ROOT, rel);
    if (check) {
      let cur = null; try { cur = readFileSync(file); } catch { /* missing */ }
      const same = cur && (rel.endsWith('.json') ? JSON.stringify(JSON.parse(cur.toString('utf8'))) === JSON.stringify(JSON.parse(bytes.toString('utf8')))
        : pixelHash(decodePNG(cur)) === pixelHash(decodePNG(bytes)));
      if (!same) { console.error('stale: ' + rel); stale++; }
    } else { writeFileSync(file, bytes); console.log('wrote ' + rel); }
  }
  if (check) console.log(stale ? 'hearth-fire --check: ' + stale + ' stale' : 'hearth-fire --check: fresh');
  return stale ? 1 : 0;
}

if (isMain(import.meta.url)) { try { process.exit(main(process.argv.slice(2))); } catch (e) { console.error('hearth-fire: ' + (e && e.stack || e)); process.exit(2); } }
