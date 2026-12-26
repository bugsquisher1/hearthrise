// tools/world-art/woodwork.mjs — what an open ground painted by rule is grown with (ford-ground.mjs and the grounds after it): turf, running water, burial mounds, and
// a wood sown tree by tree from the drawings the game already has. Everything on hr-world-56-v2, nothing scaled. Only ever drawn where a step is already blocked.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG } from './png.mjs';
import { ROOT } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';

const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

/** A drawing cut to its opaque box: { w, h, at(x, y) -> '#rrggbb' or null }, its colors moved by `hues` (a map, or a function of the color). `file` under art/; `box` one frame of it. */
export function drawing(file, hues, box) {
  const { width: W, height: H, data: d } = decodePNG(readFileSync(join(ROOT, 'art', file))), [bx, by, bw, bh] = box || [0, 0, W, H];
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) if (d[(y * W + x) * 4 + 3] >= 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = ((y0 + y) * W + x0 + x) * 4;
    if (d[p + 3] < 128) continue;
    const c = '#' + [0, 1, 2].map((k) => d[p + k].toString(16).padStart(2, '0')).join('');
    px[y * w + x] = (typeof hues === 'function' ? hues(c) : hues && hues[c]) || c;
  }
  return { w, h, at: (x, y) => px[y * w + x] };
}

/** Turf at a px: tufts in a jittered lattice over a base. `tones` dark to light, five. `long` 0-1: how much of it stands up. */
export function turf(px, py, tones, seed, long = 0.5) {
  const broad = noise(px, py, 58, seed) * 0.62 + noise(px, py, 17, seed + 1) * 0.38, [t0, t1, t2, t3, t4] = tones;
  const i = Math.floor(px / 9), down = Math.floor(hash2(i, 7, seed + 4) * 9), j = Math.floor((py + down) / 9), a = px - i * 9 - Math.floor(hash2(i, j, seed + 2) * 6), b = py + down - j * 9 - Math.floor(hash2(i, j, seed + 5) * 4);
  let c = broad > 0.64 ? t3 : broad > 0.4 ? t2 : t1;
  const live = hash2(i, j, seed + 3);
  if (live < long) {   // three blades from one root
    const blade = b < 6 && ((a === 0 && b > 1) || (a === 2 && b >= 0) || (a === 3 && b > 2 && live < long * 0.6));
    if (blade) c = b < 3 ? (c === t3 ? t4 : c === t2 ? t3 : t2) : c === t3 ? t2 : c === t2 ? t1 : t0;
    else if (a === 1 && b > 3 && b < 6) c = c === t3 ? t2 : c === t2 ? t1 : t0;
  }
  return c;
}

/** Running water at a px: `bank` px to the nearest land, `slope` how much it falls to the right for each px across, `fast` 0-1; `hues` moves its colors. */
export function water(px, py, bank, slope, seed, fast = 0.4, hues) {
  const c = clear(px, py, bank, slope, seed, fast);
  return (hues && hues[c]) || c;
}
function clear(px, py, bank, slope, seed, fast) {
  const v = py - px * slope, s = noise(px * 0.22, v * 1.5, 11, seed), t = noise(px * 0.4, v * 2.1, 6, seed + 1), deep = bank + (noise(px, py, 70, seed + 2) - 0.5) * 34;
  if (bank < 2.5) return '#17141a';
  if (bank < 5 + noise(px, py, 14, seed + 3) * 5) return t > 0.62 ? '#86b4b4' : '#4f7a80';
  if (s > 0.8 - fast * 0.12 && t > 0.5) return deep < 40 ? '#86b4b4' : '#4f7a80';
  if (s > 0.62 - fast * 0.06) return deep < 26 ? '#4f7a80' : deep < 70 ? '#2e4a52' : '#2b4a6a';
  return deep < 22 ? '#2e4a52' : deep < 60 ? (s < 0.3 ? '#1a2c44' : '#2b4a6a') : s < 0.42 ? '#1a2c44' : '#2b4a6a';
}

/** Trees sown through a wood: every drawing whole on it, the far ones first, none standing on another's foot. `kinds`: [[drawing, share, crown px between two of them]…]
    tallest first; `solid(x, y)` is the wood; `step` how thick; `wild` px round a foot it is moved. `kindAt(x, y)` may narrow the kinds a place grows (their indexes). */
export function sow({ data, w: W, h: H }, solid, kinds, { step = 26, seed = 1, wild = 12, kindAt, shade = '#0b0a0c' } = {}) {
  const feet = [], fits = new Map();
  const fit = (n, x, y) => {
    const k = n + ':' + x + ',' + y; if (fits.has(k)) return fits.get(k);
    const p = kinds[n][0]; let ok = true;
    for (let b = 0; b < p.h && ok; b += 4) for (let a = 0; a < p.w && ok; a += 4) { const X = x - (p.w >> 1) + a, Y = y - p.h + b; if (p.at(a, b) && Y >= 0 && X >= 0 && X < W && !solid(X, Math.min(H - 1, Y))) ok = false; }
    fits.set(k, ok); return ok;
  };
  for (let j = 0, gy = 6; gy < H + 90; gy += Math.round(step * 0.8), j++) for (let i = 0, gx = 0; gx < W + step; gx += step, i++) {
    const x = Math.round(gx + (j & 1) * step * 0.5 + (hash2(i, j, seed) - 0.5) * wild * 2), y = Math.round(gy + (hash2(i, j, seed + 1) - 0.5) * wild);
    const some = kindAt ? kindAt(x, y) : kinds.map((_, n) => n), sum = some.reduce((s, n) => s + kinds[n][1], 0);
    let roll = hash2(i, j, seed + 2) * sum, first = some[0];
    for (const n of some) { first = n; if ((roll -= kinds[n][1]) <= 0) break; }
    /* the one the place drew, or the next smaller that fits it */
    for (const n of [first, ...some.filter((k) => kinds[k][0].h < kinds[first][0].h)]) {
      const gap = kinds[n][2];
      if (feet.some((f) => Math.abs(f.y - y) < gap * 0.5 && Math.abs(f.x - x) < (gap + f.gap) / 2)) continue;
      if (!fit(n, x, y)) continue;
      feet.push({ n, x, y, gap, turned: hash2(i, j, seed + 3) > 0.5 }); break;
    }
  }
  for (const f of feet.sort((a, b) => a.y - b.y)) plant({ data, w: W, h: H }, kinds[f.n][0], f.x, f.y, { turned: f.turned, solid, shade });
  return feet.length;
}

/** One drawing stood on its foot (px), a dark under it where the wood is. */
export function plant({ data, w: W, h: H }, p, x, y, { turned, solid, shade } = {}) {
  const put = (X, Y, c) => { if (X >= 0 && Y >= 0 && X < W && Y < H) data.set(rgb(c), (Y * W + X) * 4); };
  if (shade) { const r = Math.min(30, p.w * 0.36); for (let b = -8; b <= 6; b++) for (let a = -r | 0; a <= r; a++) if ((a / r) ** 2 + (b / 7) ** 2 < 1 && solid(Math.max(0, Math.min(W - 1, x + a)), Math.max(0, Math.min(H - 1, y + b)))) put(x + a, y + b, shade); }
  for (let b = 0; b < p.h; b++) for (let a = 0; a < p.w; a++) { const c = p.at(turned ? p.w - 1 - a : a, b), X = x - (p.w >> 1) + a, Y = y - p.h + b; if (c && (!solid || solid(Math.max(0, Math.min(W - 1, X)), Math.max(0, Math.min(H - 1, Y))))) put(X, Y, c); }
}

/** A burial mound: turf over it, lit from the upper left, a kerb of stones round its foot and, with `door`, the stone doorway into it. Middle and half sizes in px. */
export function mound({ data, w: W, h: H }, solid, { x, y, a, b, door, tones, seed = 1 }) {
  for (let py = Math.max(0, Math.floor(y - b * 1.15)); py < Math.min(H, y + b + 14); py++) for (let px = Math.max(0, Math.floor(x - a - 12)); px < Math.min(W, x + a + 12); px++) {
    if (!solid(px, py)) continue;
    const rag = (noise(px, py, 40, seed) - 0.5) * 0.14, u = (px - x) / a, v = (py - y) / b, r = Math.hypot(u, v) + rag;
    const s = stone(px, py, 17, 13, seed + 4, 3);
    let c = null;
    if (r < 0.93) {
      /* its height falls away faster near the foot: the light is on the slope that faces up and left */
      const light = (-u * 0.55 - v * 0.8) * (0.35 + r) + (noise(px, py, 26, seed + 2) - 0.5) * 0.5, at = light > 0.5 ? 2 : light > 0.12 ? 1 : light > -0.34 ? 0 : -1;
      c = turf(px, py, at === 2 ? [tones[1], tones[2], tones[3], tones[4], tones[5]] : at === 1 ? tones.slice(0, 5) : at === 0 ? [tones[0], tones[0], tones[1], tones[2], tones[3]] : [VOID, tones[0], tones[0], tones[1], tones[2]], seed + 6, 0.55);
      if (r > 0.86) c = tones[0];
    } else if (r < 1.06 && v > -0.62) c = s.edge < 1.2 ? VOID : s.lit && s.edge < 3 ? '#8a867d' : hash2(s.id, 1, seed + 5) > 0.5 ? '#6a6865' : '#4f4e52';
    else if (r < 1.16) c = '#16241a';
    if (c) data.set(rgb(c), (py * W + px) * 4);
  }
  if (!door) return;
  /* two uprights and a lintel over the dark, a sill of trodden earth before it */
  const x0 = Math.round(x + (door.at || 0) * a), y1 = Math.round(y + b * 1.02), hw = 15, hh = 30;
  for (let q = -hh - 12; q <= 3; q++) for (let p = -hw - 11; p <= hw + 11; p++) {
    const px = x0 + p, py = y1 + q;
    if (px < 0 || py < 0 || px >= W || py >= H || !solid(px, py)) continue;
    const up = -q, side = Math.abs(p), tex = noise(px, py, 5, seed + 9);
    let c = null;
    if (up > hh && up <= hh + 10 && side <= hw + 10) c = up === hh + 1 || up === hh + 10 || side === hw + 10 ? VOID : up > hh + 7 ? '#8a867d' : tex > 0.7 ? '#4f4e52' : tex > 0.24 ? '#6a6865' : '#3a3a3e';
    else if (up >= 0 && up <= hh && side >= hw && side <= hw + 8) c = side === hw || side === hw + 8 ? VOID : p < 0 && side > hw + 5 ? '#8a867d' : tex > 0.66 ? '#4f4e52' : tex > 0.3 ? '#6a6865' : '#3a3a3e';
    else if (up >= 0 && side < hw) c = up > hh - 5 || side > hw - 3 ? VOID : up < 5 && tex > 0.4 ? '#231d1f' : VOID;
    if (c) data.set(rgb(c), (py * W + px) * 4);
  }
}

export { pick };
