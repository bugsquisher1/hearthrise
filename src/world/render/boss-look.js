// ════════════════════════════════════════════════════════════════════════
// src/world/render/boss-look.js — A BOSS ENRAGED, AND A BOSS BROKEN UP, ON THE WORLD'S CANVAS (rows: src/data/boss-look.js; owner 2026-12-27).
//
//   ENRAGED   under: its outline burns, a dark red ring with tongues of fire off every edge that faces up, behind the boss, so its own art is untouched
//             over: its eyes alight where they are in this frame (src/data/world/boss-eyes.js), and Captain Hask's blade in ghost fire
//   BROKEN UP   the boss on its knees comes apart from the edges in, the skull last, the blade after it: each 2 x 2 of the frame lights up, lets go and
//             rises, thinning from the palest tone to the darkest
// Whole art px, flat palette tones, no gradient. A picture is made once a step (RAGE_LOOK.stepMs) and kept, the oldest let go, so a boss costs the frame two
// or three drawImage calls. Reduced Motion (`still`) holds the fire on one step; Particles (`bits`) thins the tongues and the specks, or leaves them out.
// A browser that hands back made-up pixels (true-pixels.js) cannot be read, so there the boss has its eyes and its blade, and fades away whole.
// ════════════════════════════════════════════════════════════════════════
import { BOSS_EYES } from '../../data/world/boss-eyes.js';
import { bytesOf, readsTrue } from '../../render/true-pixels.js';

/** How far past the frame a picture reaches: [left and right, up, down], art px. */
export const PAD = Object.freeze([6, 30, 3]);
const KEEP = 72, RINGS = 3;
const SHARE = Object.freeze({ full: 1, less: 0.5, off: 0 });
const ASH = Object.freeze({ cell: 2, life: 0.34, rise: 46, sway: 9, lit: 0.1 });

/** 0..1, the same for the same whole numbers. */
export const dice = (a, b, c = 0) => { let h = Math.imul(a + 374761, 668265263) ^ Math.imul(b + 1274126, 2147483647) ^ Math.imul(c + 91, 1597334677); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** The height, art px, of the tongue of fire at column `x` on `step`: a few wide ones that lean and die, never a comb. Pure. */
export function tongueAt(x, step, tall, share = 1) {
  const lobe = Math.floor(x / 5), at = (x % 5 + 5) % 5, near = dice(lobe, step >> 1), on = dice(lobe, step >> 2, 7);
  if (on > 0.35 + 0.65 * share) return 0;
  return Math.max(0, Math.round((0.25 + 0.75 * near) * tall * (1 - Math.abs(at - 2) / 3.2) + dice(x, step) * 2 - 1));
}

/** The ring round a W x H frame whose solid px are `solid(x, y)`: [x, y, h, tone index], its tone darker as it goes out, and `tops`: every px with nothing
    over it, where a tongue of fire can stand. One frame's, whatever the fire does. Pure. */
export function ringOf(solid, W, H) {
  const ring = [], tops = [];
  for (let y = -RINGS; y < H + 1; y++) for (let x = -RINGS; x < W + RINGS; x++) {
    if (solid(x, y)) continue;
    let far = RINGS + 1;
    for (let r = 1; r <= RINGS && far > RINGS; r++) for (let k = -r; k <= r; k++) {
      const o = r - Math.abs(k);
      if (solid(x + k, y + o) || solid(x + k, y - o)) { far = r; break; }
    }
    if (far <= RINGS) ring.push([x, y, 1, RINGS - far]);
  }
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (solid(x, y) && !solid(x, y - 1) && !solid(x, y - 2)) tops.push([x, y]);
  return { ring, tops };
}

/** The tongues of fire on `tops` at `step`, as ringOf's columns; `big` 0..1: how much of its first flare is left. Pure. */
export function fireOf(tops, step, big, share, RAGE_LOOK) {
  const out = [], tall = RAGE_LOOK.flames * (1 + (RAGE_LOOK.burst - 1) * big);
  if (share > 0) for (const [x, y] of tops) {
    const h = tongueAt(x, step, tall, share);
    if (h > 2) { out.push([x, y - h, h, 0]); out.push([x, y - Math.round(h * 0.62), Math.round(h * 0.62), 1]); out.push([x, y - Math.round(h * 0.28), Math.round(h * 0.28), 2]); }
  }
  return out;
}

/** The fire along a blade [hilt x, y, tip x, y]: [x, y, w, h, tone index]. Pure. */
export function bladeFire([ax, ay, bx, by], step, tall, share = 1) {
  const out = [], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(ax + ((bx - ax) * i) / n), y = Math.round(ay + ((by - ay) * i) / n), h = share > 0 ? tongueAt(i + 40, step, tall * (0.55 + (0.45 * i) / n), 1) : 0;
    if (h > 1) { out.push([x, y - h, 1, h, 0]); out.push([x, y - Math.round(h * 0.6), 1, Math.round(h * 0.6), 1]); }
    out.push([x, y - 1, 1, 2, i % 4 === step % 4 ? 2 : 1]);
  }
  return out;
}

/** The ashes of a frame at `k` (0..1): `body` the px still whole, `specks` [x, y, side, tone index 0..3]. `cells`: ashCells'. Pure. */
export function ashAt(cells, k, share = 1) {
  const body = [], specks = [];
  for (const c of cells) {
    const age = (k - c.at) / ASH.life;
    if (age < 0) { body.push([c, k > c.at - ASH.lit]); continue; }
    if (age >= 1 || c.pick > share) continue;
    specks.push([c.x + Math.round(Math.sin(c.pick * 40 + age * 5) * ASH.sway * age), c.y - Math.round(ASH.rise * age * (0.5 + 0.5 * age) * (0.45 + c.pick * 0.75)), age < 0.5 ? 2 : 1, Math.min(3, Math.floor(age * 4))]);
  }
  return { body, specks };
}

/** The frame's 2 x 2 cells and when each lets go: the edges first, the heart of it (its eyes' height) last, the blade after everything. Pure. */
export function ashCells(solid, W, H, blade) {
  const all = /** @type {{ x: number, y: number, pick: number, at?: number }[]} */ ([]);
  let l = W, r = 0, t = H, b = 0;
  for (let y = 0; y < H; y += ASH.cell) for (let x = 0; x < W; x += ASH.cell) {
    if (!(solid(x, y) || solid(x + 1, y) || solid(x, y + 1) || solid(x + 1, y + 1))) continue;
    all.push({ x, y, pick: dice(x, y, 3) });
    if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
  }
  const cx = (l + r) / 2 + 6, cy = t + (b - t) * 0.42, far = Math.hypot((r - l) / 2, (b - t) * 0.6) || 1, free = 1 - ASH.life;
  for (const c of all) {
    const inBlade = blade && c.x >= blade[0] && c.y >= blade[1] && c.x < blade[2] && c.y <= blade[3];
    const near = 1 - Math.min(1, Math.hypot(c.x - cx, c.y - cy) / far);
    c.at = free * (inBlade ? 0.72 + 0.28 * (c.x - blade[0]) / (blade[2] - blade[0]) : 0.02 + 0.6 * near + 0.16 * c.pick);
  }
  return all;
}

/** @param {{ doc: Document, tone: (name: string) => string, rows: { BOSS_FALL: any, RAGE_BLADE: any, RAGE_LOOK: any } }} o  rows: src/data/boss-look.js's, handed in by canvas-backend.js, so this file brings no second copy of its chunk */
export function createBossLook({ doc, tone, rows: { BOSS_FALL, RAGE_BLADE, RAGE_LOOK } }) {
  const kept = new Map(), masks = new Map();   // key -> canvas, and frame -> its solid px and its cells, the oldest first
  let sheets = new WeakMap(), next = 0;
  const [PX, UP, DOWN] = PAD;
  const keep = (map, key, make, most, free) => {
    let v = map.get(key);
    if (v !== undefined) map.delete(key);
    else { v = make(); if (map.size >= most) { const old = map.keys().next().value; if (free) free(map.get(old)); map.delete(old); } }
    map.set(key, v);
    return v;
  };
  const freeUp = (c) => { if (c) c.width = c.height = 0; };
  const page = (w, h, draw) => { const c = doc.createElement('canvas'); c.width = w + 2 * PX; c.height = h + UP + DOWN; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.translate(PX, UP); draw(g); return c; };
  const sheetOf = (img) => { let n = sheets.get(img); if (n === undefined) sheets.set(img, n = next++); return n; };
  const keyOf = (s, d) => sheetOf(s.img) + '|' + s.sx + '|' + s.sy + '|' + d.w;
  function maskOf(s, d, key) {
    return keep(masks, key, () => {
      const c = doc.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
      c.width = d.w; c.height = d.h;
      g.drawImage(s.img, s.sx, s.sy, d.w, d.h, 0, 0, d.w, d.h);
      const a = g.getImageData(0, 0, d.w, d.h).data;
      freeUp(c);
      return { a, solid: (x, y) => x >= 0 && y >= 0 && x < d.w && y < d.h && a[(y * d.w + x) * 4 + 3] > 127, ring: null, cells: null };
    }, 32);
  }
  const put = (g, c, d, view) => { if (c) g.drawImage(c, d.x - view.ox - PX, d.y - view.oy - UP); };
  const partOf = (d, name) => { const r = d.rage, e = BOSS_EYES[d.id], f = e && e[name] && e[name][r.anim] && e[name][r.anim][r.dir]; return (f && f[r.i]) || null; };

  return {
    /** Behind the boss: its burning outline. */
    under(g, d, s, view) {
      if (!readsTrue(doc)) return;
      const r = d.rage, key = keyOf(s, d);
      put(g, keep(kept, 'u' + key + '|' + r.step + '|' + r.big + r.bits, () => {
        const m = maskOf(s, d, key), { ring, tops } = m.ring || (m.ring = ringOf(m.solid, d.w, d.h)), list = ring.concat(fireOf(tops, r.step, r.big / 4, SHARE[r.bits] ?? 1, RAGE_LOOK));
        return page(d.w, d.h, (p) => RAGE_LOOK.tones.forEach((name, n) => { p.fillStyle = tone(name); p.globalAlpha = n === 0 ? 0.62 : n === 1 ? 0.8 : 0.95; for (const [x, y, h, t] of list) if (t === n) p.fillRect(x, y, 1, h); }));
      }, KEEP, freeUp), d, view);
    },
    /** In front of it: its eyes, and the blade that burns. */
    over(g, d, s, view) {
      const r = d.rage, blade = partOf(d, 'blade'), fire = RAGE_BLADE[d.id];
      if (blade && fire) put(g, keep(kept, 'b' + keyOf(s, d) + '|' + r.step + r.bits, () => page(d.w, d.h, (p) => {
        for (const [x, y, w, h, t] of bladeFire(blade, r.step, fire.flames, SHARE[r.bits] ?? 1)) { p.fillStyle = tone(fire.tones[t]); p.globalAlpha = t ? 0.95 : 0.7; p.fillRect(x, y, w, h); }
      }), KEEP, freeUp), d, view);
      this.eyes(g, d, s, view);
    },
    /** Its eyes, laid again over the ground's light, so they glow in the dark. */
    eyes(g, d, s, view) {
      const r = d.rage, eyes = partOf(d, 'eyes');
      if (!eyes) return;
      const wisps = r.bits === 'off' ? 0 : 3, x0 = d.x - view.ox, y0 = d.y - view.oy;
      for (let k = 0; k < eyes.length; k += 2) {
        const x = x0 + eyes[k], y = y0 + eyes[k + 1], wisp = wisps && 1 + Math.round(dice(k, r.step) * wisps);
        g.fillStyle = tone(RAGE_LOOK.eye[0]);
        g.globalAlpha = 0.6; g.fillRect(x - 1, y - 1, 4, 3); g.fillRect(x, y - 1 - wisp, 1, wisp);
        g.globalAlpha = 1; g.fillRect(x - 1, y, 4, 1);
        g.fillStyle = tone(RAGE_LOOK.eye[1]); g.fillRect(x, y, 2, 1);
      }
    },
    /** The boss coming apart, in place of its frame: what is left of it (`part` 'body'), or the specks that left it. */
    ash(g, d, s, view, part) {
      const row = BOSS_FALL[d.id], { k, bits } = d.ash;
      if (!row) return;
      if (!readsTrue(doc)) { if (part === 'body') { const was = g.globalAlpha; g.globalAlpha = was * (1 - k); g.drawImage(s.img, s.sx, s.sy, d.w, d.h, d.x - view.ox, d.y - view.oy, d.w, d.h); g.globalAlpha = was; } return; }
      const key = keyOf(s, d), m = maskOf(s, d, key);
      m.cells = m.cells || ashCells(m.solid, d.w, d.h, row.blade);
      put(g, keep(kept, 'a' + part + key + '|' + k + bits, () => {
        const { body, specks } = ashAt(m.cells, k, SHARE[bits] ?? 1);
        return page(d.w, d.h, (p) => {
          if (part === 'body') {
            const to = p.createImageData(d.w, d.h), glow = row.tones.slice(0, 3).map((name) => bytesOf(tone(name)));
            for (const [c, lit] of body) for (let y = c.y; y < Math.min(d.h, c.y + ASH.cell); y++) for (let x = c.x; x < Math.min(d.w, c.x + ASH.cell); x++) {
              const i = (y * d.w + x) * 4, L = m.a[i] + m.a[i + 1] + m.a[i + 2], as = lit ? glow[L > 330 ? 0 : L > 120 ? 1 : 2] : [m.a[i], m.a[i + 1], m.a[i + 2]];   // about to let go: the ghost's own light
              to.data[i] = as[0]; to.data[i + 1] = as[1]; to.data[i + 2] = as[2]; to.data[i + 3] = m.a[i + 3];
            }
            p.putImageData(to, PX, UP);
          } else row.tones.forEach((name, n) => { p.fillStyle = tone(name); p.globalAlpha = 1 - n * 0.15; for (const [x, y, side, t] of specks) if (t === n) p.fillRect(x, y, side, side); });
        });
      }, KEEP, freeUp), d, view);
    },
    /** The graphics card started again: every kept picture is made anew. */
    forget() { for (const c of kept.values()) freeUp(c); kept.clear(); masks.clear(); sheets = new WeakMap(); },
  };
}
