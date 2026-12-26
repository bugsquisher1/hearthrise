// ════════════════════════════════════════════════════════════════════════
// src/world/render/street-paint.js — THE TOWN'S PAINTED GROUND FROM ITS SHEET (core/ground-paint.js lays it).
//
// Reads the drawn textures (streets.js `textures`) off their sheet once, and tells the painter what stands on map `m`: its houses and
// their shadows, its plowed beds, its water, and the tiles it leaves alone. Late code (../extras.js): render/ground-chunks.js asks for it.
// ════════════════════════════════════════════════════════════════════════
import { SHADE, apart, createGroundPainter, groundNameAt, surface } from '../core/ground-paint.js';
import { PALETTE_ALL } from '../../data/world/palette.js';

/* the painted ground's textures (streets.js STREET_TEXTURES, the same order) and how each is read */
const HOW = Object.freeze({ cobble: { stones: true, joint: 48 }, gravel: { stones: true, joint: 52 } });
const HOUSES = Object.freeze(['hall', 'building', 'landmark', 'lot']);
/* THE PAINTED SQUARES THE PAGE KEEPS, one byte a px (a quarter of its canvas): a town painted while the hero is picked (../prewarm.js), come home to or shown
   for the next hero is copied, never painted again. The least lately shown goes first. */
const KEPT_SQUARES = 40, CLEAR = 255;
const LOOK_EVERY = 16;   // textures' tiles between two looks at the clock

/** @type {WeakMap<Document, ReturnType<typeof streetPaint>>} */
const OF = new WeakMap();
/** The page's one: the textures prewarm.js reads while the player signs in are the World's own. @param {Document} doc */
export function createStreetPaint(doc) {
  if (!OF.has(doc)) OF.set(doc, streetPaint(doc));
  return OF.get(doc);
}
function streetPaint(doc) {
  let readied = null;
  const squares = new Map();   // ground, corner and size -> its px
  const made = new WeakMap();   // map -> its painter: a town come home to is not made again
  /* the painter of map `m`, its textures read off their sheet once; in short slices (a generator) */
  function* painterOf(m, art, T) {
    if (!m.streets) return null;
    const maps = m.streets.textures.map((id) => [id.split('_')[1], art.book.terrains[id]]);
    if (!maps.every(([, t]) => t && art.images && art.images[t.set])) return null;
    const sheet = art.images[maps[0][1].set];
    if (!readied || readied.sheet !== sheet) {
      const at = new Map(PALETTE_ALL.map((v, i) => [v, i])), pal = Uint32Array.from(PALETTE_ALL), of = {};
      for (const [name, t] of maps) {
        const cols = t.cycle[0], n = cols * T, c = doc.createElement('canvas');
        c.width = c.height = n;
        const g = c.getContext('2d', { willReadFrequently: true });
        if (!g || !g.getImageData) return plainOf(m, art, T, maps);
        for (const [i, [sx, sy]] of t.tiles['1111'].entries()) { g.drawImage(art.images[t.set], sx, sy, T, T, (i % cols) * T, Math.floor(i / cols) * T, T, T); if (i % LOOK_EVERY === LOOK_EVERY - 1) yield; }
        const px = new Uint32Array(g.getImageData(0, 0, n, n).data.buffer);
        c.width = c.height = 0;
        /* a browser that guards against fingerprints shifts what is read by a shade (Brave, Safari's private windows), which the palette puts right; one that
           hands back made-up pixels (Tor, LibreWolf) gets the map's own tiles, a hunting ground its plain ones */
        const idx = new Uint8Array(px.length);
        for (let i = 0, odd = 0; i < px.length; i++) {
          let k = at.get(px[i]);
          if (k === undefined) { const d = PALETTE_ALL.map((c) => apart(c, px[i])), least = Math.min(...d); at.set(px[i], k = least < SHADE ? d.indexOf(least) : -1); }
          if (k < 0 && ++odd > n) return plainOf(m, art, T, maps);
          idx[i] = Math.max(0, k);
        }
        yield;
        of[name] = surface(idx, n, n, pal, HOW[name]);
        yield;
      }
      readied = { sheet, pal, of };
    }
    const had = made.get(m);
    if (had && had.of === readied && had.T === T) return had.painter;
    const own = (x, y) => m.ground[y * m.w + x], stays = m.streets.keep || [], wet = m.streets.water || ['water', 'deck'];
    const laid = new Uint8Array(m.w * m.h);
    for (let i = 0; i < laid.length; i++) laid[i] = stays.includes(m.ground[i]) ? 1 : 0;
    /* a patch's outer row is drawn as the old pale setts round it: the street's stones take it */
    for (const p of m.patches || []) for (let y = p.rect.y + 1; y < p.rect.y + p.rect.h - 1; y++) laid.fill(1, y * m.w + p.rect.x + 1, y * m.w + p.rect.x + p.rect.w - 1);
    /* the ground each building stands in: its drawn width at its footprint's front, and how far its walls throw their shadow */
    const walls = (m.objects || []).flatMap((ob) => {
      const s = art.book.sprites[ob.id];
      if (!s || !HOUSES.includes(s.class)) return [];
      const wide = Math.min(s.footprint[0], (s.frame[0] - 20) / T), deep = Math.min(s.footprint[1], 4);
      return [{ rect: [ob.x + (s.footprint[0] - wide) / 2, ob.y + s.footprint[1] - deep, wide, deep], cast: Math.min(72, s.frame[1] * 0.24) }];
    });
    /* each plowed bed: a rectangle of the map's `plot` cells, from its first corner */
    const plots = [], plot = (x, y) => x < m.w && y < m.h && own(x, y) === m.streets.plot, inPlot = (x, y) => plots.some(([a, b, c, d]) => x >= a && y >= b && x < a + c && y < b + d);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (plot(x, y) && !inPlot(x, y)) {
      let w = 1, h = 1;
      while (plot(x + w, y) && !inPlot(x + w, y)) w++;
      while (plot(x, y + h) && plot(x + w - 1, y + h)) h++;
      plots.push([x, y, w, h]);
    }
    const [hx, hy, hw, hh] = m.streets.hand || [0, 0, m.w, m.h], lots = m.streets.lots || {}, tiles = m.streets.tiles || {};
    const by = (x, y) => lots[own(x, y)] || (x >= hx && y >= hy && x < hx + hw && y < hy + hh ? null : tiles[own(x, y)] || null);
    const painter = keeping(m.id + '|' + JSON.stringify([T, walls, plots]), readied.pal, createGroundPainter({ plan: { ...m.streets, walls, by, plots, wood: m.streets.wood ? (x, y) => m.streets.wood.includes(own(x, y)) : null }, surfaces: readied.of, pal: readied.pal, w: m.w, h: m.h, T,
      water: (x, y) => wet.includes(own(x, y)), keep: (x, y) => x >= m.w || y >= m.h || laid[y * m.w + x] === 1 }));
    made.set(m, { of: readied, T, painter });
    return painter;
  }
  /* `painter`, each square it lays kept under `ground` */
  function keeping(ground, pal, painter) {
    const at = new Map(Array.from(pal, (c, i) => [c, i]));
    at.set(0, CLEAR);
    return { *steps(x0, y0, size, out) {
      const key = ground + '|' + [x0, y0, size], had = squares.get(key);
      if (had) {
        squares.delete(key); squares.set(key, had);
        for (let i = 0; i < had.length; i++) out[i] = had[i] === CLEAR ? 0 : pal[had[i]];
        return out;
      }
      yield* painter.steps(x0, y0, size, out);
      yield;
      const px = new Uint8Array(out.length);
      for (let i = 0, was = 0, is = CLEAR; i < px.length; i++) { if (out[i] !== was) is = /** @type {number} */ (at.get(was = out[i])); px[i] = is; }
      if (squares.size >= KEPT_SQUARES) squares.delete(squares.keys().next().value);
      squares.set(key, px);
      return out;
    }, paint(x0, y0, size, out) { const it = this.steps(x0, y0, size, out); while (!it.next().done); return out; } };
  }
  return { painterOf };

  /* A HUNTING GROUND WITH NO PAINTER: its sheet holds one flat color where the painter would lay the ground, so each open tile is laid whole from the drawn
     textures, no pixel read; the wood's own tiles stay. Null for a town, whose own tiles are all there. */
  function plainOf(m, art, T, maps) {
    if (!m.streets.open) return null;
    const of = Object.fromEntries(maps), wood = art.tables.materials, wet = m.streets.water || [];
    const name = (x, y) => { const own = m.ground[y * m.w + x]; return (wood[own] || {}).trees ? null : wet.includes(own) ? 'water' : groundNameAt(m.streets, x + 0.5, y + 0.5).replace('ash', 'gravel'); };
    return { plain(g, x0, y0, size) {
      for (let y = Math.max(0, y0 / T); y < Math.min(m.h, (y0 + size) / T); y++) for (let x = Math.max(0, x0 / T); x < Math.min(m.w, (x0 + size) / T); x++) {
        const t = of[name(x, y)];
        if (!t) continue;
        const cols = t.cycle[0], [sx, sy] = t.tiles['1111'][(y % cols) * cols + (x % cols)];
        g.drawImage(art.images[t.set], sx, sy, T, T, x * T - x0, y * T - y0, T, T);
      }
    } };
  }
}
