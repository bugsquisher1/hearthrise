// ════════════════════════════════════════════════════════════════════════
// src/world/render/look-paint.js — PAINTS THE LOOK EXAMPLES (display only; what falls where: core/look-light.js).
//
// Handed to the canvas backend (setLook) by src/world/look-door.js, only with ?look= in the address. The backend calls it in order:
//   extend(list, map, state, view, T)   adds `list.look`, so the frame's signature sees every change and a still picture stays held
//   under(g, list, view)                on the ground, under every actor: the haze, cloud shadows, mist
//   sprite(g, d, view)                  after a building: its lit panes
//   air(g, list, view)                  after the sprites, under names, bars and numbers: rain, snow, embers
//   light(g, list, view)                the ground's light and its pools; false leaves the backend's own
//   flash(g, list, view)                the ground lit by effects
//   edge(map, row)                      the edge shade: undefined the backend's own, null none, or a row
// THE LIGHT: the picture times the sky's color, plus the picture itself times the pools. So a fire shows by day too, a pool never turns
// green where red clips, and black rock stays black. Pools meet by the brighter one, never by a sum. Whole px, flat steps, no blur.
// ════════════════════════════════════════════════════════════════════════
import { CORNERS, GROUND_LIGHT, TOWN_HOUR, GLOW, POOL, PANES, PANE_LIGHT } from '../../data/world/look.js';
import { poolLevels, litProps, weatherOf, flashesOf, hash3 } from '../core/look-light.js';

const KEEP = 96;   // baked pools kept
const css = (c, k = 255) => 'rgb(' + c.map((v) => Math.round(Math.min(1, v) * k)).join(',') + ')';

/**
 * @param {{doc: Document, on: Set<string>, images: object, tables: object, tone: (name: string) => string, lightOf: (map: object) => any, ellipseRows: (...n: number[]) => number[][]}} o
 *   on: the switches (data/world/look.js SWITCHES); lightOf, ellipseRows: the canvas's own (core/hunt-light.js, core/pixel-ellipse.js), handed over and never
 *   imported here, so the town's files stay as many as they were (build-site SITE-10)
 */
export function createLook({ doc, on, images, tables, tone, lightOf, ellipseRows }) {
  const layer = () => { const c = doc.createElement('canvas'); return { c, g: c.getContext('2d', { alpha: false }) }; };
  const mask = layer(), copy = layer();   // the pools; the picture before the sky
  const pools = new Map(), shapes = new Map(), panes = new Map();
  const hour = on.has('night') ? 'night' : on.has('evening') ? 'evening' : null;
  let maskSig = '';

  const rgbOf = (tok) => { const m = /^#([0-9a-f]{6})$/i.exec(tone(tok) || ''); const v = m ? parseInt(m[1], 16) : 0xffffff; return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

  /** The sky over `map`: its color, or null (this ground's light is left as it is). */
  function skyOf(map, list) {
    if (map.kind === 'town') return hour ? TOWN_HOUR[hour] : null;
    if (!on.has('light') || map.kind !== 'hunt') return null;
    const row = GROUND_LIGHT[map.id], own = lightOf(map);
    return row ? row.sky : rgbOf('light-' + ((own && own.ambient) || list.lights.kind));
  }

  /** A pool baked once: its steps as px of light on nothing. `where` keys the walls round it (null: none). */
  function pool(tint, r, seed, map, T, x, y, walls) {
    const key = tint + '|' + r + '|' + seed + (walls ? '|' + map.id + '|' + x + ',' + y : '');
    let p = pools.get(key);
    if (p) { pools.delete(key); pools.set(key, p); return p; }
    const solid = (tx, ty) => {
      if (tx < 0 || ty < 0 || tx >= map.w || ty >= map.h) return true;
      const i = ty * map.w + tx, m = tables.materials[map.ground[i]];
      return map.mask[i] === 1 && !!(m && m.wall);
    };
    const rock = (px, py) => {
      const tx = Math.floor((x + px) / T), ty = Math.floor((y + py) / T);
      if (!solid(tx, ty)) return 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!solid(tx + a, ty + b)) return 1;
      return 2;
    };
    let from = 0;
    if (walls) while (from < 2.5 * T && rock(0, from)) from += 4;
    const L = poolLevels({ r, seed, wall: walls ? rock : null, deep: POOL.wall * T, from: from < 2.5 * T ? from : 0 });
    const c = doc.createElement('canvas'), g = c.getContext('2d');
    c.width = L.w; c.height = L.h;
    const img = g.createImageData(L.w, L.h), tone3 = GLOW[tint] || GLOW.torch;
    /* a step's light falls off a little faster than its radius, and redder toward the edge */
    const step = Array.from({ length: POOL.steps + 1 }, (_, k) => { const q = k / POOL.steps; return tone3.map((v, i) => Math.round(255 * v * Math.pow(q, 1 + i * 0.12))); });
    for (let i = 0; i < L.at.length; i++) { const s = step[L.at[i]], j = i * 4; if (!L.at[i]) continue; img.data[j] = s[0]; img.data[j + 1] = s[1]; img.data[j + 2] = s[2]; img.data[j + 3] = 255; }
    g.putImageData(img, 0, 0);
    p = { c, r: L.r, ry: L.ry };
    pools.set(key, p);
    if (pools.size > KEEP) { const [k, old] = pools.entries().next().value; old.c.width = 0; pools.delete(k); }
    return p;
  }

  /** The part of `view` its pools touch, [x, y, w, h] in view px, or null: every pass below keeps to it, so a small light costs a small light.
   * @returns {[number, number, number, number] | null} */
  function boxOf(ps, view) {
    let l = view.w, t = view.h, r = 0, b = 0;
    for (const p of ps) { l = Math.min(l, p.x - p.r - view.ox); r = Math.max(r, p.x + p.r + 1 - view.ox); t = Math.min(t, p.y - p.r - view.oy); b = Math.max(b, p.y + p.r + 1 - view.oy); }
    l = Math.max(0, l); t = Math.max(0, t); r = Math.min(view.w, r); b = Math.min(view.h, b);
    return r > l && b > t ? [l, t, r - l, b - t] : null;
  }
  /** The picture kept in `copy`, times the pools' mask, added to the picture on `g`. */
  function addPools(g, [x, y, w, h]) {
    copy.g.globalCompositeOperation = 'multiply';
    copy.g.drawImage(mask.c, x, y, w, h, x, y, w, h);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(copy.c, x, y, w, h, x, y, w, h);
    g.globalCompositeOperation = 'source-over';
  }
  function drawMask(ps, view, map, T, box) {
    if (mask.c.width !== view.w || mask.c.height !== view.h) { mask.c.width = view.w; mask.c.height = view.h; maskSig = ''; }
    let sig = map.id + '|' + view.ox + ',' + view.oy;
    for (const p of ps) sig += '|' + p.x + ',' + p.y + ',' + p.r + ',' + p.tint + ',' + (p.k || 1);
    if (sig === maskSig) return;
    maskSig = sig;
    const m = mask.g;
    m.globalCompositeOperation = 'source-over';
    m.globalAlpha = 1;
    m.fillStyle = css([0, 0, 0]);
    m.fillRect(box[0], box[1], box[2], box[3]);
    m.globalCompositeOperation = 'lighten';
    for (const p of ps) {
      const b = pool(p.tint, p.r, p.seed, map, T, p.x, p.y, p.walls);
      m.globalAlpha = p.k || 1;
      m.drawImage(b.c, p.x - b.r - view.ox, p.y - b.ry - view.oy);
    }
    m.globalAlpha = 1;
  }
  function take(g, view, [x, y, w, h]) {
    if (copy.c.width !== view.w || copy.c.height !== view.h) { copy.c.width = view.w; copy.c.height = view.h; }
    copy.g.globalCompositeOperation = 'source-over';   // the frame is opaque: laid over what was here, nothing of it is left
    copy.g.drawImage(g.canvas, x, y, w, h, x, y, w, h);
  }

  /** One of three flat shadow shapes in `rgb`, a lighter rim round a darker middle: cloud or mist. */
  function shape(s) {
    const key = s.i + (s.mist ? 'm' : 'c') + s.rgb;
    let c = shapes.get(key);
    if (c) return c;
    c = doc.createElement('canvas');
    c.width = 330; c.height = s.mist ? 90 : 190;
    const g = c.getContext('2d'), k = s.mist ? 0.42 : 1, rgb = 'rgb(' + s.rgb.join(',') + ')';
    for (const [grow, a] of [[14, 0.5], [0, 1]]) {
      const b = doc.createElement('canvas'), h = b.getContext('2d');
      b.width = c.width; b.height = c.height;
      h.fillStyle = rgb;
      for (let j = 0; j < 5; j++) {
        const q = hash3(s.i, j, 31), rx = 46 + (q % 34) + grow - 14, ry = (30 + ((q >> 6) % 22) + grow - 14) * k;
        for (const [x, y, w] of ellipseRows(74 + j * 45, c.height / 2 + (((q >> 12) % 40) - 20) * k, rx, ry)) h.fillRect(x, y, w, 1);
      }
      g.globalAlpha = a === 1 ? 0.55 : 0.45;
      g.drawImage(b, 0, 0);
    }
    shapes.set(key, c);
    return c;
  }

  /** Building `d`'s dark panes as lit glass, baked from its own art so its bars and frames stay. */
  function paneArt(d) {
    const row = PANES[d.id], img = images[d.set];
    if (!row || !row.dark || !img) return null;
    const key = d.id + d.sx + ',' + d.sy;
    let c = panes.get(key);
    if (c !== undefined) return c;
    c = doc.createElement('canvas');
    c.width = d.w; c.height = d.h;
    const g = c.getContext('2d', { willReadFrequently: true });
    for (const [x, y, w, h] of row.dark) {
      const t = doc.createElement('canvas'), q = t.getContext('2d', { willReadFrequently: true });
      t.width = w; t.height = h;
      q.drawImage(img, d.sx + x, d.sy + y, w, h, 0, 0, w, h);
      const px = q.getImageData(0, 0, w, h), a = px.data;
      for (let i = 0; i < a.length; i += 4) {
        const sum = a[i] + a[i + 1] + a[i + 2], glass = a[i + 3] > 0 && sum < PANE_LIGHT.glass && a[i] - a[i + 2] < 26;
        const to = Math.floor(i / 4 / w) < h / 2 ? PANE_LIGHT.top : PANE_LIGHT.foot;
        if (glass) { a[i] = to[0]; a[i + 1] = to[1]; a[i + 2] = to[2]; } else a[i + 3] = 0;
      }
      q.putImageData(px, 0, 0);
      g.drawImage(t, x, y);
    }
    panes.set(key, c);
    return c;
  }

  return {
    /** The switches on, for a test. */
    on,
    extend(list, map, state, view, T) {
      const look = { sky: null, haze: null, pools: [], flashes: [], shades: [], specks: [], dusk: false }, still = state.stillIdle === true, t = state.t || 0;
      const seen = (p) => p.x + p.r > view.ox && p.x - p.r < view.ox + view.w && p.y + p.r > view.oy && p.y - p.r < view.oy + view.h;
      const sky = skyOf(map, list);
      if (sky) {
        look.sky = sky;
        look.dusk = map.kind === 'town';
        const row = map.kind === 'hunt' ? GROUND_LIGHT[map.id] : null, beat = Math.floor(t / POOL.flickerMs);
        if (row && row.haze) look.haze = row.haze;
        for (const l of (map.lights || []).concat(litProps(map))) {
          const x = Math.round(l.x * T), y = Math.round(l.y * T), seed = hash3(x, y, 3) % 997, cold = l.tint === 'bluecap' || l.tint === 'candle';
          /* the whole pool breathes by two px, on its own hashed beat */
          const r = Math.round(l.radius * T) - (still || cold || hash3(beat, seed, 9) % 3 ? 0 : 2);
          const p = { x, y, r, tint: l.tint, seed, walls: map.kind === 'hunt' };
          if (seen(p)) look.pools.push(p);
        }
        const dim = 0.3 * sky[0] + 0.59 * sky[1] + 0.11 * sky[2] < POOL.dim;
        if (dim && !look.dusk) for (const u of [state.hero].concat(state.units || [])) {
          if (!u || !/^outfit_/.test(u.id || '') || u.under) continue;
          const own = u === state.hero && map.light === 'cellar', p = { x: 2 * Math.round(((u.x + 0.5) * T) / 2), y: 2 * Math.round(((u.y + 1) * T - 18) / 2), r: Math.round((own ? POOL.heroOwn : POOL.hero) * T), tint: 'hero', seed: 1, walls: false };
          if (seen(p) && look.pools.length < 40) look.pools.push(p);
        }
        if (look.dusk) for (const d of list.sprites) {
          const w = PANES[d.id];
          if (w) for (const [x, y, pw, ph] of (w.dark || []).concat(w.lit || [])) look.pools.push({ x: Math.round(d.x + x + pw / 2), y: Math.round(d.y + y + ph / 2 + 4), r: 20 + Math.round(ph / 2), tint: 'window', seed: 5, walls: false });
        }
        /* the breathing pool is the flame's own light now: the dotted-era halo goes */
        if (list.atmos) list.atmos.glow = list.atmos.glow.filter((e) => e.tone !== 'atmos-flame');
        list.lights.points = [];
      }
      if (on.has('spells')) look.flashes = flashesOf(state.fx).map((f) => ({ x: Math.round(f.x * T), y: Math.round(f.y * T), r: Math.round(f.r * T), tint: f.tint, k: f.k, seed: 2, walls: false }));
      if (on.has('weather') && !still) Object.assign(look, weatherOf(map.kind === 'town' && state.snow ? 'town_snow' : hour && map.kind === 'town' ? '' : map.id, t, view));
      list.look = look;
    },
    under(g, list, view) {
      const { haze, shades } = list.look;
      if (haze) { g.globalAlpha = haze[3]; g.fillStyle = 'rgb(' + haze.slice(0, 3).join(',') + ')'; g.fillRect(0, 0, view.w, view.h); }
      for (const s of shades) { g.globalAlpha = s.a; g.drawImage(shape(s), s.x - view.ox, s.y - view.oy); }
      g.globalAlpha = 1;
    },
    sprite(g, d, view) {
      if (!hour || !PANES[d.id]) return;
      const c = paneArt(d);
      if (c) { g.globalAlpha = d.alpha == null ? 1 : d.alpha; g.drawImage(c, d.x - view.ox, d.y - view.oy); g.globalAlpha = 1; }
    },
    air(g, list, view) {
      for (const s of list.look.specks) { g.globalAlpha = s.a; g.fillStyle = 'rgb(' + s.rgb.join(',') + ')'; g.fillRect(s.x - view.ox, s.y - view.oy, s.w, s.h); }
      g.globalAlpha = 1;
    },
    light(g, list, view, map, T) {
      const { sky, pools: ps } = list.look;
      if (!sky) return false;
      const box = boxOf(ps, view);
      if (box) take(g, view, box);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = css(sky);
      g.fillRect(0, 0, view.w, view.h);
      g.globalCompositeOperation = 'source-over';
      if (box) { drawMask(ps, view, map, T, box); addPools(g, box); }
      return true;
    },
    flash(g, list, view, map, T) {
      const ps = list.look.flashes, box = boxOf(ps, view);
      if (!box) return;
      take(g, view, box);
      drawMask(ps, view, map, T, box);
      addPools(g, box);
    },
    edge(map, row) {
      if (!on.has('edges')) return undefined;
      if (map.kind !== 'hunt') return null;
      return row && row.rim && map.light !== 'day' && map.id !== 'burning_tower' ? undefined : CORNERS;
    },
    destroy() {
      for (const c of [mask.c, copy.c, ...Array.from(pools.values(), (p) => p.c), ...shapes.values(), ...panes.values()]) if (c) { c.width = 0; c.height = 0; }
      pools.clear(); shapes.clear(); panes.clear();
    },
  };
}
