// ════════════════════════════════════════════════════════════════════════
// src/world/render/light-paint.js — PAINTS THE LIGHT (display only; what falls where: core/pool-light.js; rows: data/world/hunt-light.js, pool-light.js).
//
// THE LIGHT IS: the picture times the sky's color, plus the picture itself times the pools. So a fire shows by day too, a pool never turns green
// where red clips, and black rock stays black. Pools meet by the brighter one, never by a sum. Whole px, flat steps, no blur.
// The canvas backend calls it in order, and keeps the pools' mask by its own signature:
//   lightFor(list, map, state, view, T)   the frame's light, for the draw list: what changes in it repaints the frame
//   warm(map, state, view, T, more)       a new view's pools, baked before it is first drawn
//   haze(g, light, view)                  on the ground, under every actor
//   panes(g, d, view, dusk)               a building's lit windows
//   mask(light, view, map, T)             the pools, made again
//   light(g, light, view)                 the sky and the pools over the picture
// ════════════════════════════════════════════════════════════════════════
import { POOL, GLOW, PANES, PANE_GLASS } from '../../data/world/pool-light.js';
import { boxesOf, poolLevels, poolsOf, rockAt } from '../core/pool-light.js';
import { lightOf } from '../core/hunt-light.js';

/* The rings each pool was worked out as, by its key, for the page: a hero switch opens a new World over the same lamps, and working them all out
   again was a third of its long frame (2026-12-26). Numbers only, never a canvas; let go past SHAPES, the oldest first. `rock`: the materials it was cut at. */
const SHAPES = 48;
/** @type {Map<string, { rock: any, L: ReturnType<typeof poolLevels> }>} */
const shapes = new Map();
const KEEP = 64;   // baked pools kept: a wide town view's 22 lamps at both their sizes, and its windows
/* the town's sky by its hour (core/town-hour.js): day, evening, night */
const SKIES = Object.freeze(['light-day', 'light-evening', 'light-night']);

/** @param {{doc: Document, tone: (name: string) => string, art: () => {images: Record<string, any>, tables: {materials?: object}}, restored: () => void}} o   tone: a --world-* token's value; art: the sheets and materials drawn from now; restored: a browser gave a lost layer back empty */
export function createLightPaint({ doc, tone, art, restored }) {
  const layer = () => { const c = doc.createElement('canvas'); return { c, g: c.getContext('2d', { alpha: false }) }; };
  const pooled = layer(), copy = layer();   // the pools; the picture before the sky
  const pools = new Map(), panes = new Map();

  /** A token as [r, g, b], 0..1; white when it is not set. */
  const rgbOf = (name) => { const m = /^#([0-9a-f]{6})$/i.exec(String(tone(name) || '').trim()), v = m ? parseInt(m[1], 16) : 0xffffff; return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };
  const css = (c) => 'rgb(' + c.map((v) => Math.round(v * 255)).join(',') + ')';
  const fit = (c, view) => { if (c.width !== view.w || c.height !== view.h) { c.width = view.w; c.height = view.h; } };

  /** The sky over `map`: its ground's color, its light kind's, or the town's at `hour`. */
  function skyOf(map, hour) {
    if (map.kind !== 'town') { const own = lightOf(map); return rgbOf('light-' + ((own && own.ambient) || map.light)); }
    const i = Math.min(1, Math.floor(hour)), q = hour - i, a = rgbOf(SKIES[i]), b = rgbOf(SKIES[i + 1]);
    return a.map((v, k) => v + (b[k] - v) * q);
  }

  const keyOf = (p, map) => p.tint + '|' + p.r + '|' + p.seed + (p.walls ? '|' + map.id + '|' + p.x + ',' + p.y : '');

  /** A pool baked once: its steps as px of light on nothing, cut at the walls round it when it has any. */
  function pool(p, map, T) {
    const { tint, r, seed, x, y } = p, key = keyOf(p, map);
    let b = pools.get(key);
    if (b) { pools.delete(key); pools.set(key, b); return b; }
    const { materials } = art().tables, had = shapes.get(key + '|' + T), rock = (px, py) => rockAt(map, materials, Math.floor((x + px) / T), Math.floor((y + py) / T));
    /* a torch hangs on the wall it lights from: its rays start at the first open spot under it */
    let from = 0;
    const kept = !!had && had.rock === materials;
    if (p.walls && !kept) while (from < 2.5 * T && rock(0, from)) from += 4;
    const L = kept ? had.L : poolLevels({ r, seed, wall: p.walls ? rock : null, deep: POOL.wall * T, from: from < 2.5 * T ? from : 0 });
    shapes.delete(key + '|' + T);
    shapes.set(key + '|' + T, { rock: materials, L });
    if (shapes.size > SHAPES) shapes.delete(shapes.keys().next().value);
    const c = doc.createElement('canvas'), g = c.getContext('2d');
    c.width = L.w; c.height = L.h;
    const img = g.createImageData(L.w, L.h), color = rgbOf('light-' + tint);
    /* a step's light falls off a little faster than its radius, and redder toward the edge */
    const step = Array.from({ length: POOL.steps + 1 }, (_, k) => color.map((v, i) => Math.round(255 * v * Math.pow(k / POOL.steps, POOL.fall + i * 0.15))));
    for (let i = 0; i < L.at.length; i++) if (L.at[i]) { const s = step[L.at[i]], j = i * 4; img.data[j] = s[0]; img.data[j + 1] = s[1]; img.data[j + 2] = s[2]; img.data[j + 3] = 255; }
    g.putImageData(img, 0, 0);
    b = { c, r: L.r, ry: L.ry };
    pools.set(key, b);
    if (pools.size > KEEP) { const [k, old] = pools.entries().next().value; old.c.width = 0; pools.delete(k); }
    return b;
  }

  /** The glow round a `tint` flame, baked once: its rings as px of light on nothing. */
  function halo(tint) {
    const key = 'glow|' + tint;
    let b = pools.get(key);
    if (b) { pools.delete(key); pools.set(key, b); return b; }
    const [r, share] = GLOW.tints[tint], L = poolLevels(/** @type {any} */ ({ r, steps: GLOW.steps, rag: 1, squash: 1, seed: 4 })), c = doc.createElement('canvas'), g = c.getContext('2d'), color = rgbOf('light-' + tint);
    c.width = L.w; c.height = L.h;
    const img = g.createImageData(L.w, L.h);
    for (let i = 0; i < L.at.length; i++) if (L.at[i]) { const q = share * Math.pow(L.at[i] / GLOW.steps, 1.6), j = i * 4; for (let k = 0; k < 3; k++) img.data[j + k] = Math.round(255 * color[k] * q); img.data[j + 3] = 255; }
    g.putImageData(img, 0, 0);
    b = { c, r: L.r, ry: L.ry };
    pools.set(key, b);
    return b;
  }

  /** Building `d`'s dark panes as lit glass, baked from its own art so its bars and frames stay. */
  function paneArt(d) {
    const row = PANES[d.id], img = art().images[d.set];
    if (!row || !row.dark || !img) return null;
    const key = d.id + d.sx + ',' + d.sy;
    let c = panes.get(key);
    if (c !== undefined) return c;
    c = doc.createElement('canvas');
    c.width = d.w; c.height = d.h;
    const g = c.getContext('2d'), top = rgbOf('pane-top'), foot = rgbOf('pane-foot');
    for (const [x, y, w, h] of row.dark) {
      const t = doc.createElement('canvas'), q = t.getContext('2d', { willReadFrequently: true });
      t.width = w; t.height = h;
      q.drawImage(img, d.sx + x, d.sy + y, w, h, 0, 0, w, h);
      const px = q.getImageData(0, 0, w, h), a = px.data;
      for (let i = 0; i < a.length; i += 4) {
        const sum = a[i] + a[i + 1] + a[i + 2], glass = a[i + 3] > 0 && sum < PANE_GLASS && a[i] - a[i + 2] < 26;
        const to = Math.floor(i / 4 / w) < h / 2 ? top : foot;
        if (glass) { a[i] = 255 * to[0]; a[i + 1] = 255 * to[1]; a[i + 2] = 255 * to[2]; } else a[i + 3] = 0;
      }
      q.putImageData(px, 0, 0);
      g.drawImage(t, x, y);
    }
    panes.set(key, c);
    return c;
  }

  const empty = () => {
    for (const b of pools.values()) { b.c.width = 0; b.c.height = 0; }
    for (const c of panes.values()) if (c) { c.width = 0; c.height = 0; }
    pools.clear(); panes.clear();
  };

  for (const { c } of [pooled, copy]) c.addEventListener('contextrestored', () => { empty(); restored(); });

  return {
    /** The frame's light: { sky [r, g, b] 0..1, pools, haze [token, share] or null, dusk 0..1: how far the town's windows are lit }. */
    lightFor(list, map, state, view, T) {
      const hour = map.kind === 'town' && state.hour > 0 ? Math.min(2, state.hour) : 0, dusk = Math.min(1, hour), sky = skyOf(map, hour), own = lightOf(map);
      const dim = 0.3 * sky[0] + 0.59 * sky[1] + 0.11 * sky[2] < POOL.dim;
      return { sky, dusk, haze: (own && own.haze) || null, pools: poolsOf({ map, state, sprites: list.sprites, points: list.lights.points, view, T, dusk, dim }) };
    },
    /** A new view's pools, baked a slice a frame before it is first drawn (at least one a call, then while `more`()): true once every one is in. */
    warm(map, state, view, T, more) {
      const points = (map.lights || []).map((l) => ({ x: l.x * T, y: l.y * T, r: l.radius * T, tint: l.tint }));
      let baked = 0;
      for (const p of poolsOf({ map, state, sprites: [], points, view, T, dusk: Math.min(1, state.hour || 0) })) {
        /* a town's lamps breathe on one beat: baked at one size only, their first beat made a dozen pools in one frame */
        for (const r of (map.kind === 'town' && p.breath) || [p.r]) {
          const q = { ...p, r };
          if (pools.has(keyOf(q, map))) continue;
          if (baked && !more()) return false;
          pool(q, map, T);
          baked++;
        }
      }
      return true;
    },
    haze(g, light, view) {
      if (!light.haze) return;
      g.globalAlpha = light.haze[1];
      g.fillStyle = tone('haze-' + light.haze[0]);
      g.fillRect(0, 0, view.w, view.h);
      g.globalAlpha = 1;
    },
    panes(g, d, view, dusk) {
      if (!(dusk > 0) || !PANES[d.id]) return;
      const c = paneArt(d);
      if (c) { g.globalAlpha = dusk * (d.alpha == null ? 1 : d.alpha); g.drawImage(c, d.x - view.ox, d.y - view.oy); g.globalAlpha = 1; }
    },
    mask(light, view, map, T) {
      const boxes = boxesOf(light.pools, view), m = pooled.g;
      if (!boxes.length) return;
      fit(pooled.c, view);
      m.globalCompositeOperation = 'source-over';
      m.globalAlpha = 1;
      m.fillStyle = css([0, 0, 0]);
      for (const [x, y, w, h] of boxes) m.fillRect(x, y, w, h);
      m.globalCompositeOperation = 'lighten';
      for (const p of light.pools) {
        const b = pool(p, map, T);
        m.globalAlpha = p.k;
        m.drawImage(b.c, p.x - b.r - view.ox, p.y - b.ry - view.oy);
      }
      m.globalAlpha = 1;
    },
    light(g, light, view) {
      const boxes = boxesOf(light.pools, view);
      if (boxes.length) {   // the picture before the sky: the frame is opaque, so nothing of what was here is left
        fit(copy.c, view);
        copy.g.globalCompositeOperation = 'source-over';
        for (const [x, y, w, h] of boxes) copy.g.drawImage(g.canvas, x, y, w, h, x, y, w, h);
        copy.g.globalCompositeOperation = 'multiply';
        for (const [x, y, w, h] of boxes) copy.g.drawImage(pooled.c, x, y, w, h, x, y, w, h);
      }
      if (light.sky.some((v) => v < 1)) {
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = css(light.sky);
        g.fillRect(0, 0, view.w, view.h);
      }
      if (boxes.length) {
        g.globalCompositeOperation = 'lighter';
        for (const [x, y, w, h] of boxes) g.drawImage(copy.c, x, y, w, h, x, y, w, h);
        for (const p of light.pools) if (GLOW.tints[p.tint]) { const b = halo(p.tint); g.globalAlpha = p.k; const [fx, fy] = p.flame || [0, 0]; g.drawImage(b.c, p.x + fx - b.r - view.ox, p.y + fy - b.ry - view.oy); }
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'source-over';
    },
    /** A color token changed: everything baked in one is made again. */
    forget: empty,
    destroy() { empty(); for (const c of [pooled.c, copy.c]) { c.width = 0; c.height = 0; } },
  };
}
