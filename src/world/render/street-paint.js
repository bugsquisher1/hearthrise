// ════════════════════════════════════════════════════════════════════════
// src/world/render/street-paint.js — THE TOWN'S PAINTED GROUND FROM ITS SHEET (core/ground-paint.js lays it).
//
// Reads the drawn textures (streets.js `textures`) off their sheet once, and tells the painter what stands on map `m`: its houses and
// their shadows, its plowed beds, its water, and the tiles it leaves alone. Late code (../extras.js): render/ground-chunks.js asks for it.
// ════════════════════════════════════════════════════════════════════════
import { createGroundPainter, surface } from '../core/ground-paint.js';
import { PALETTE_ALL } from '../../data/world/palette.js';

/* the painted ground's textures (streets.js STREET_TEXTURES, the same order) and how each is read */
const HOW = Object.freeze({ cobble: { stones: true, joint: 48 }, gravel: { stones: true, joint: 52 } });
const HOUSES = Object.freeze(['hall', 'building', 'landmark', 'lot']);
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
        if (!g || !g.getImageData) return null;
        for (const [i, [sx, sy]] of t.tiles['1111'].entries()) { g.drawImage(art.images[t.set], sx, sy, T, T, (i % cols) * T, Math.floor(i / cols) * T, T, T); if (i % LOOK_EVERY === LOOK_EVERY - 1) yield; }
        const px = new Uint32Array(g.getImageData(0, 0, n, n).data.buffer);
        c.width = c.height = 0;
        /* a browser that guards against fingerprints hands back made-up pixels: the map's own tiles show then */
        let odd = 0;
        const idx = Uint8Array.from(px, (v) => at.get(v) ?? (odd++, 0));
        if (odd > n) return null;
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
    const painter = createGroundPainter({ plan: { ...m.streets, walls, by, plots, wood: m.streets.wood ? (x, y) => m.streets.wood.includes(own(x, y)) : null }, surfaces: readied.of, pal: readied.pal, w: m.w, h: m.h, T,
      water: (x, y) => wet.includes(own(x, y)), keep: (x, y) => x >= m.w || y >= m.h || laid[y * m.w + x] === 1 });
    made.set(m, { of: readied, T, painter });
    return painter;
  }
  return { painterOf };
}
