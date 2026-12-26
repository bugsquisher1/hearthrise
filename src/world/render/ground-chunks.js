// ════════════════════════════════════════════════════════════════════════
// src/world/render/ground-chunks.js — THE GROUND, BAKED BY CHUNK, NEVER IN ONE LONG TASK.
//
// A map's ground (compose.js groundOf) is binned once into packed numbers per 16x16-tile chunk
// (voids x,y; tones name,x,y; tiles set,sx,sy,x,y), and a chunk is baked from its own cells onto a
// canvas of its own. Both are made in SLICES (perf lane 10-28: the town's bins were one 7-28 ms
// task, a chunk ~520 paint calls and a first view several chunks in one 30-110 ms frame):
//   prepare   bins a map in slices (compose.js sliced), kept per map until the backend drops it;
//   bake      bakes the listed chunks until a deadline, a chunk half-baked kept and resumed later;
//   get       the chunk a frame draws, finishing whatever is left of it in place.
// A chunk baked while one of its sheets is on its way (art.arrived; the town opens on its view) has a hole where those tiles go. A frame
// shows it only when the hole is off screen (setsIn, per tile), and it is baked again once the sheet lands (stale).
// THE SEASON'S SNOW (src/world/town-snow.js) lies in the chunk itself, over its tiles and so under everything a frame draws: laid as a decal
// a tile a frame it was a third of the town's work (2026-12-24: some 700 tiles composed, compared and drawn 60 times a second).
// A chunk is drawn only once whole, and its calls run in the same order however it is sliced, so
// the pixels are the one-go bake's (tests/world-core.mjs W5).
// ════════════════════════════════════════════════════════════════════════
import { createGroundPainter, surface } from '../core/ground-paint.js';
import { PALETTE_ALL } from '../../data/world/palette.js';
import { STREET_TEXTURES } from '../../data/world/town/streets.js';
import { takeGround, groundOfSliced, sliced } from '../core/compose.js';

/* the painted ground's textures (streets.js STREET_TEXTURES, the same order) and how each is read */
const HOW = Object.freeze({ cobble: { stones: true, joint: 48 }, gravel: { stones: true, joint: 52 } });
const HOUSES = Object.freeze(['hall', 'building', 'landmark', 'lot']);

const NONE = Object.freeze({ voids: [], tones: [], tiles: [], sets: [] });
/** @type {(set: string) => boolean} */
const EVERY_SHEET = () => true;
const EMPTY = () => ({ cells: new Map(), names: [] });
/* paint calls between two looks at the clock */
const CHECK_EVERY = 16;
/* bin entries per step of a sliced prepare */
const BIN_STEP = 2048;

/* a chunk's key: one number per (cx, cy), the dual grid's -1 column included (never a string per tile) */
const chunkKey = (cx, cy) => cy * 65536 + cx;

/* the bins as STEPS (BIN_STEP entries each), the same bins however they are run */
function* binSteps(gr, T, CHUNK) {
  const cells = new Map(), names = [], nameAt = new Map();
  const name = (s) => { let i = nameAt.get(s); if (i === undefined) { i = names.length; names.push(s); nameAt.set(s, i); } return i; };
  /* a tone's name per material and parity, made once per map rather than once per cell */
  const toneAt = new Map();
  const toneName = (m, alt) => { const k = alt ? 'b' + m : 'a' + m; let i = toneAt.get(k); if (i === undefined) toneAt.set(k, i = name('ground-' + m + (alt ? '-b' : '-a'))); return i; };
  const into = (kind, t, a, b, c, d, e) => {
    for (let cy = Math.floor(t.y / CHUNK); cy * CHUNK < t.y + T; cy++) {
      for (let cx = Math.floor(t.x / CHUNK); cx * CHUNK < t.x + T; cx++) {
        const k = chunkKey(cx, cy);
        let bk = cells.get(k);
        if (!bk) cells.set(k, bk = { voids: [], tones: [], tiles: [] });
        const out = bk[kind];
        if (kind === 'voids') out.push(a, b);
        else if (kind === 'tones') out.push(a, b, c);
        else out.push(a, b, c, d, e);
      }
    }
  };
  let n = 0;
  for (const t of gr.voids) { into('voids', t, t.x, t.y); if (++n % BIN_STEP === 0) yield; }
  for (const t of gr.tones) { into('tones', t, toneName(t.m, t.alt), t.x, t.y); if (++n % BIN_STEP === 0) yield; }
  for (const t of gr.tiles) { into('tiles', t, name(t.set), t.sx, t.sy, t.x, t.y); if (++n % BIN_STEP === 0) yield; }
  for (const b of cells.values()) {
    const sets = new Set();
    for (let i = 0; i < b.tiles.length; i += 5) sets.add(b.tiles[i]);
    b.sets = Array.from(sets);
    for (const kind of ['voids', 'tones', 'tiles']) b[kind] = Int32Array.from(b[kind]);
  }
  return { cells, names };
}

/**
 * @param {{doc: Document, tone: (name: string) => string, now: () => number}} o
 */
export function createGroundChunks(o) {
  const { doc, tone, now } = o;
  /* the bins are KEPT per map, so the town shown again after a hunt never re-makes its ground inside a frame */
  const BINS = new WeakMap();   // map → { book, bins }
  let painter = null, readied = null, paints = null;   // a town whose map has `streets` is painted over its tiles (core/ground-paint.js); its textures, read once
  let binned = EMPTY(), images = {}, arrived = EVERY_SHEET, T = 32, CHUNK = 512, keep = 24;
  let chunks = new Map();   // key → a whole chunk (LRU: oldest first)
  let jobs = new Map();     // key → a chunk half-baked
  const holed = new Set();  // keys of the chunks baked with a sheet still on its way
  let snow = null, drifts = new Map();   // the snow lying now (x, y, frame a tile), and its tiles by chunk key: frame, x, y (flat: a town has 17,000)

  function binsFor(m, a) {
    const kept = BINS.get(m);
    if (kept && kept.book === a.book) return kept.bins;
    const t = m.T || 32;
    const it = binSteps(takeGround(m, a.book, a.tables, t), t, 16 * t);
    let r = it.next();
    while (!r.done) r = it.next();
    BINS.set(m, { book: a.book, bins: r.value });
    return r.value;
  }
  function binsSliced(m, a, sl) {
    /* a frame that binned it meanwhile (setMap) wins: one set of bins per map, its ground made once */
    const kept = () => { const k = BINS.get(m); return k && k.book === a.book ? k.bins : null; };
    if (kept()) return Promise.resolve(kept());
    const t = m.T || 32;
    return groundOfSliced(m, a.book, a.tables, t, sl)
      .then(() => kept() || sliced(binSteps(takeGround(m, a.book, a.tables, t), t, 16 * t), sl, (bins) => {
        if (kept()) return kept();
        BINS.set(m, { book: a.book, bins });
        return bins;
      }));
  }

  const binOf = (key) => binned.cells.get(key) || NONE;
  /* `paints`: { set, area px, make() }, the painted ground's sheet and where it lies: the painter is made once the sheet is here */
  const painted = (key) => { if (!paints) return false; const cy = Math.round(key / 65536), cx = key - cy * 65536, [x, y, w, h] = paints.area; return cx * CHUNK < x + w && (cx + 1) * CHUNK > x && cy * CHUNK < y + h && (cy + 1) * CHUNK > y; };
  const complete = (key) => binOf(key).sets.every((i) => arrived(binned.names[i])) && (!painted(key) || arrived(paints.set));
  const stale = (key) => holed.has(key) && complete(key);

  function start(key, cx, cy) {
    const c = doc.createElement('canvas');
    c.width = CHUNK; c.height = CHUNK;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    /* placeholder tones (a town ahead of its ground art): one token per material and parity, read once per chunk */
    return { key, c, g, own: binOf(key), holed: !complete(key), x0: cx * CHUNK, y0: cy * CHUNK, phase: 0, i: 0, tones: new Map(), drift: drifts.get(key) || [] };
  }
  /* a job's paint calls, in order, until `until` (now()); true once the chunk is whole */
  function run(j, until) {
    const { g, own, x0, y0 } = j;
    const timed = until !== Infinity;
    let n = 0;
    const spent = () => timed && ++n % CHECK_EVERY === 0 && now() >= until;
    if (j.phase === 0) {
      g.fillStyle = tone('void');
      for (const v = own.voids; j.i < v.length; j.i += 2) { if (spent()) return false; g.fillRect(v[j.i] - x0, v[j.i + 1] - y0, T, T); }
      j.phase = 1; j.i = 0;
    }
    if (j.phase === 1) {
      for (const t = own.tones; j.i < t.length; j.i += 3) {
        if (spent()) return false;
        const k = binned.names[t[j.i]];
        if (!j.tones.has(k)) j.tones.set(k, tone(k));
        g.fillStyle = j.tones.get(k);
        g.fillRect(t[j.i + 1] - x0, t[j.i + 2] - y0, T, T);
      }
      j.phase = 2; j.i = 0;
    }
    if (j.phase === 2) {
      for (const t = own.tiles; j.i < t.length; j.i += 5) {
        if (spent()) return false;
        const img = images[binned.names[t[j.i]]];
        if (img) g.drawImage(img, t[j.i + 1], t[j.i + 2], T, T, t[j.i + 3] - x0, t[j.i + 4] - y0, T, T);
      }
      j.phase = 3; j.i = 0;
    }
    if (j.phase === 3) {
      if (painted(j.key) && !paints.done && arrived(paints.set)) {   // one making, shared by every chunk that asks: each goes on where the last left it
        if (!paints.making) paints.making = paints.make();
        for (let it = paints.making.next(); ; it = paints.making.next()) {
          if (it.done) { paints.done = true; paints.making = null; painter = it.value; break; }
          if (timed && now() >= until) return false;
        }
      }
      if (painter && painted(j.key)) {
        if (!j.pic) { j.pic = j.g.createImageData(CHUNK, CHUNK); j.steps = painter.steps(x0, y0, CHUNK, new Uint32Array(j.pic.data.buffer)); }
        while (!j.steps.next().done) if (timed && now() >= until) return false;
        const top = doc.createElement('canvas');
        top.width = CHUNK; top.height = CHUNK;
        top.getContext('2d').putImageData(j.pic, 0, 0);
        g.drawImage(top, 0, 0);
        release(top); j.pic = j.steps = null;
      }
      j.phase = 4;
    }
    for (const d = j.drift; j.i < d.length; j.i += 3) {
      if (spent()) return false;
      const q = d[j.i], img = images[q.set];   // { set, sx, sy }, one a frame
      if (img) g.drawImage(img, q.sx, q.sy, T, T, d[j.i + 1] - x0, d[j.i + 2] - y0, T, T);
    }
    return true;
  }
  /* the painter of map `m`, its textures read off their sheet once; in short slices (a generator) */
  function* painterOf(m, art) {
    if (!m.streets) return null;
    const maps = STREET_TEXTURES.map((id) => [id.split('_')[1], art.book.terrains[id]]);
    if (!maps.every(([, t]) => t && art.images && art.images[t.set])) return null;
    const sheet = art.images[maps[0][1].set];
    if (!readied || readied.sheet !== sheet) {
      const at = new Map(PALETTE_ALL.map((v, i) => [v, i])), pal = Uint32Array.from(PALETTE_ALL), of = {};
      for (const [name, t] of maps) {
        const cols = t.cycle[0], n = cols * T, c = doc.createElement('canvas');
        c.width = c.height = n;
        const g = c.getContext('2d', { willReadFrequently: true });
        if (!g || !g.getImageData) return null;
        for (const [i, [sx, sy]] of t.tiles['1111'].entries()) { g.drawImage(art.images[t.set], sx, sy, T, T, (i % cols) * T, Math.floor(i / cols) * T, T, T); if (i % CHECK_EVERY === CHECK_EVERY - 1) yield; }
        const px = new Uint32Array(g.getImageData(0, 0, n, n).data.buffer);
        release(c);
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
    const own = (x, y) => m.ground[y * m.w + x], stays = m.streets.keep;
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
    const [hx, hy, hw, hh] = m.streets.hand;
    const by = (x, y) => m.streets.lots[own(x, y)] || (x >= hx && y >= hy && x < hx + hw && y < hy + hh ? null : m.streets.tiles[own(x, y)] || null);
    return createGroundPainter({ plan: { ...m.streets, walls, by, plots }, surfaces: readied.of, pal: readied.pal, w: m.w, h: m.h, T,
      water: (x, y) => { const k = own(x, y); return k === 'water' || k === 'deck'; }, keep: (x, y) => x >= m.w || y >= m.h || laid[y * m.w + x] === 1 });
  }
  function store(key, c) {
    if (chunks.size >= keep) forget(chunks.keys().next().value);
    chunks.set(key, c);
  }
  function forget(key) { release(chunks.get(key)); chunks.delete(key); holed.delete(key); }
  function finish(key, j) { jobs.delete(key); store(key, j.c); if (j.holed) holed.add(key); return j.c; }
  /* A chunk let go gives its pixels back at once (~1 MB each): left to the collector, a pane's worth of them came due as one
     long pause inside a later frame (tests/perf-budget.mjs, 166-318 ms after a hero switch once the old panes were let go). */
  function release(c) { c.width = 0; c.height = 0; }
  function drop() {
    for (const c of chunks.values()) release(c);
    for (const j of jobs.values()) release(j.c);
    chunks = new Map(); jobs = new Map(); holed.clear();
  }

  return {
    /** Draw map `m`'s ground from now on, with `art` ({book, tables, images, arrived?}); every chunk is baked again. */
    use(m, art) {
      T = m.T || 32; CHUNK = 16 * T;
      binned = binsFor(m, art);
      images = art.images || {};
      arrived = art.arrived || EVERY_SHEET;
      painter = null;
      const first = m.streets && art.book.terrains[STREET_TEXTURES[0]];
      paints = first ? { set: first.set, area: (m.streets.area || [0, 0, m.w, m.h]).map((v) => v * T), done: false, making: null, make: () => painterOf(m, art) } : null;
      snow = null; drifts = new Map();
      drop();
    },
    /** The snow lying from now on (`flat`: x, y and frame of each tile, or null; `frameOf(i)`: that frame's { set, sx, sy }, its sheet in). True when
        it changed: each chunk it lay or lies in is baked again. */
    snowOn(flat, frameOf) {
      const next = flat && flat.length ? flat : null;
      if (next === snow) return false;
      snow = next;
      const was = drifts, frames = new Map();
      drifts = new Map();
      for (let i = 0; next && i < next.length; i += 3) {
        const x = next[i], y = next[i + 1], n = next[i + 2], key = chunkKey(Math.floor((x * T) / CHUNK), Math.floor((y * T) / CHUNK));
        if (!frames.has(n)) frames.set(n, frameOf(n));
        if (!drifts.has(key)) drifts.set(key, []);
        drifts.get(key).push(frames.get(n), x * T, y * T);
      }
      for (const key of new Set([...was.keys(), ...drifts.keys()])) {
        if (chunks.has(key)) forget(key);
        const j = jobs.get(key);
        if (j) { release(j.c); jobs.delete(key); }
      }
      return true;
    },
    /** Bin map `m` ahead of its first frame: at once, or in slices (`sl`, compose.js sliced) → a promise. */
    prepare(m, art, sl) { return sl ? binsSliced(m, art, sl) : binsFor(m, art); },
    /** Chunks kept (LRU), at least `n`. */
    fit(n) { keep = n; },
    /** The sheets the ground under `view` is drawn from, tile by tile (`list`: the chunks under it): a chunk's hole may be off screen. */
    setsIn(list, view) {
      const out = new Set();
      for (const [cx, cy] of list) {
        const { tiles } = binOf(chunkKey(cx, cy));
        if (painted(chunkKey(cx, cy))) out.add(paints.set);
        for (let i = 0; i < tiles.length; i += 5) {
          const x = tiles[i + 3], y = tiles[i + 4];
          if (x < view.ox + view.w && x + T > view.ox && y < view.oy + view.h && y + T > view.oy) out.add(binned.names[tiles[i]]);
        }
      }
      return out;
    },
    /** A sheet that had failed has landed since (src/world/atlas.js `landed`): every kept chunk drawn from it is baked again on its next frame. */
    refill(set) {
      const i = binned.names.indexOf(set);
      if (paints && paints.set === set) { paints.done = false; paints.making = null; for (const key of chunks.keys()) if (painted(key)) holed.add(key); }
      if (i >= 0) for (const key of chunks.keys()) if (binOf(key).sets.includes(i)) holed.add(key);
    },
    /** A chunk was baked with a hole and its sheet has landed since. */
    stale() { for (const k of holed) if (complete(k)) return true; return false; },
    /** Whether every [cx, cy] of `list` is baked whole. */
    whole(list) { return list.every(([cx, cy]) => { const k = chunkKey(cx, cy); return chunks.has(k) && !stale(k); }); },
    /** The whole chunk (cx, cy) for a frame: kept, or baked (the rest of it) here. */
    get(cx, cy) {
      const key = chunkKey(cx, cy);
      if (stale(key)) forget(key);
      const c = chunks.get(key);
      if (c) { chunks.delete(key); chunks.set(key, c); return c; }
      const j = jobs.get(key) || start(key, cx, cy);
      run(j, Infinity);
      return finish(key, j);
    },
    /** Bake every [cx, cy] of `list` not yet whole until now() reaches `until`: true once all of them are. `ahead`: off screen, so leave a chunk with a sheet still on its way. */
    bake(list, until, ahead) {
      for (const [cx, cy] of list) {
        const key = chunkKey(cx, cy);
        if (stale(key)) forget(key);
        if (chunks.has(key) || (ahead && !complete(key))) continue;
        let j = jobs.get(key);
        if (!j) jobs.set(key, j = start(key, cx, cy));
        if (!run(j, until)) return false;
        finish(key, j);
      }
      return true;
    },
    clear() { paints = painter = null; snow = null; drifts = new Map(); drop(); binned = EMPTY(); images = {}; arrived = EVERY_SHEET; },
  };
}
