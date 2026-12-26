// tools/world-art/cavework.mjs — what a cave ground painted by rule stands on (warrens-ground.mjs, the Smelter after it): the walk grid turned into rock with a
// worn, rounded outline, how far every art px lies from it, and the drawings set against it (stand). The grid stays the law: the drawn edge strays a few px either side
// of a tile's, never a step's worth.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { noise } from './ground-finish.mjs';

const T = 32;

/** The solid cells of `rows` as one byte an art px: the corners worn round (`soft` px), the edges wandering (`stray`, a share of the edge). */
export function rockMask(rows, isRock, { soft = 11, stray = 0.36, scale = 34, seed = 1 } = {}) {
  const gw = rows[0].length, gh = rows.length, w = gw * T, h = gh * T, pad = soft * 3;
  const at = (x, y) => (isRock(rows[Math.max(0, Math.min(gh - 1, y))][Math.max(0, Math.min(gw - 1, x))]) ? 1 : 0);
  const W = w + pad * 2, H = h + pad * 2;
  let a = new Float32Array(W * H), b = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = at(Math.floor((x - pad) / T), Math.floor((y - pad) / T));
  /* two box blurs each way: near enough a round brush */
  const n = soft * 2 + 1;
  for (let pass = 0; pass < 2; pass++) for (const [len, lines, step, jump] of [[W, H, 1, W], [H, W, W, 1]]) {
    for (let l = 0; l < lines; l++) {
      let sum = 0;
      for (let i = -soft; i < len; i++) {
        if (i + soft < len) sum += a[l * jump + (i + soft) * step];
        if (i - soft - 1 >= 0) sum -= a[l * jump + (i - soft - 1) * step];
        if (i >= 0) b[l * jump + i * step] = sum / n;
      }
    }
    [a, b] = [b, a];
  }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[y * w + x] = a[(y + pad) * W + x + pad] + (noise(x, y, scale, seed) - 0.5) * stray > 0.5 ? 1 : 0;
  return { w, h, mask: out };
}

/** How far each px lies from the nearest px where `mask` is `want`, in px (a 3-4 chamfer: within a tenth of the true distance). */
export function farFrom(mask, w, h, want) {
  const d = new Uint16Array(w * h).fill(60000);
  for (let i = 0; i < d.length; i++) if (mask[i] === want) d[i] = 0;
  const pull = (i, j, c) => { if (d[j] + c < d[i]) d[i] = d[j] + c; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) pull(i, i - 1, 3); if (y) { pull(i, i - w, 3); if (x) pull(i, i - w - 1, 4); if (x < w - 1) pull(i, i - w + 1, 4); } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) pull(i, i + 1, 3); if (y < h - 1) { pull(i, i + w, 3); if (x < w - 1) pull(i, i + w + 1, 4); if (x) pull(i, i + w - 1, 4); } }
  const out = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) out[i] = d[i] / 3;
  return out;
}

/** For each rock px over a floor: how high it stands off that floor (`rise`, 0 where there is none below), how deep the rock is there (`deep`), and how far
    along the foot of the face runs on before it turns a corner (`run`, px, to 24): a face is lower where it ends. */
export function faces(mask, w, h) {
  const rise = new Uint16Array(w * h), deep = new Uint16Array(w * h), run = new Uint8Array(w * h);
  const foot = (x, y) => y >= 0 && y < h - 1 && mask[y * w + x] && !mask[(y + 1) * w + x];
  const along = (x, y, dir) => {
    for (let n = 1; n <= 24; n++) {
      x += dir; if (x < 0 || x >= w) return 24;
      let k = 0; while (k < 5 && !foot(x, y + k) && !foot(x, y - k)) k++;
      if (k === 5) return n; y += foot(x, y + k) ? k : -k;
    }
    return 24;
  };
  for (let x = 0; x < w; x++) for (let y = h - 2; y >= 0; y--) {
    if (!foot(x, y)) continue;
    let top = y; while (top >= 0 && mask[top * w + x]) top--;
    const r = Math.min(along(x, y, 1), along(x, y, -1));
    for (let k = y; k > top; k--) { const i = k * w + x; rise[i] = y + 1 - k; deep[i] = y - top; run[i] = r; }
    y = top + 1;
  }
  return { rise, deep, run };
}

/** Drawings laid into a sheet where they stand against its rock: [[name, [the tile of its foot] x, y, turned round, { its color: another }]…] out of `dir`. Drawn on rock only,
    and on the px of floor the wall already shades, so nobody walks through one. */
export function stand({ data, wall, w, h, isRock }, dir, list) {
  const hex = (d, k) => '#' + [0, 1, 2].map((c) => d[k + c].toString(16).padStart(2, '0')).join('');
  for (const [id, x, y, turned, to] of list) {
    const p = decodePNG(readFileSync(join(ROOT, dir, id + '.png'))), x0 = Math.round(x * T - p.width / 2), y0 = Math.round(y * T - p.height);
    for (let b = 0; b < p.height; b++) for (let a = 0; a < p.width; a++) {
      const q = (b * p.width + (turned ? p.width - 1 - a : a)) * 4, px = x0 + a, py = y0 + b;
      if (p.data[q + 3] < 128 || px < 0 || py < 0 || px >= w || py >= h || !(isRock(px, py) || wall[py * w + px] < 9)) continue;
      const v = to && to[hex(p.data, q)];
      data.set(v ? [1, 3, 5].map((c) => parseInt(v.slice(c, c + 2), 16)) : [p.data[q], p.data[q + 1], p.data[q + 2]], (py * w + px) * 4);
    }
  }
}
