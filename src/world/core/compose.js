// ════════════════════════════════════════════════════════════════════════
// src/world/core/compose.js — ONE FRAME, AS A DRAW LIST.
//
// Both backends draw exactly this list, in this order, so the node tests read
// the same decisions the canvas paints (the rules are the W2 sign-off stills'):
//   ground   groundTiles(): Wang tiles from the vertex grid, building floors,
//            void under rock — static per map, so the backend bakes it once; a
//            floor with a VARIETY draws one of its variants per cell (ground-variety.js)
//   decals   flat art (rugs, spills, the hatch)
//   shadows  ONE mask: manifest ellipses and cast silhouettes (shadows.js)
//   sprites  everything that stands, y-sorted by its contact row (zsort.js):
//            the map's objects, the state's props (a home's furniture) and units
//   raised   what sits at wall height: rock tops, capstones, roofs, chimneys
//   lights   the map's light kind plus point lights
//   (THE MAP'S LIFE, core/ambient.js lifeDraws: water light first among the standing, smoke and sparks last among the raised)
//   plates   screen-resolution text anchors (names), bubbles (the crier's
//            line over its speaker) and the walk mark (where a tap sent you)
//
// PLACEMENT (art-budget.js MANIFEST): a frame is drawn at
//   (tx*T + floor(fw*T/2) - anchor.x,  ty*T + fh*T - 1 - anchor.y)
// so its contact row lands on the footprint's south pixel row, which is also
// its sort key. A `hanging` sprite is drawn `hover` px higher (it is mounted on
// a wall); a wallcap is raised by the wall height. Wall slices cycle their
// frames by column (frame x mod 4) so a 128 px pattern never seams.
//
// BUILDINGS: the one the hero stands in is drawn from INSIDE (north face, side
// capstones, end pieces, a south stub with the doorway open); every other shows
// its FRONT (south) face with windows and door under its roof. The roof fades
// by `state.roofAlpha` (roofs.js) over whichever variant is showing.
//
// T is the map's art grid (map-compile.js `map.T`). The offsets a walked map
// reaches (the walk mark, a bubble's lift, a float's rise) are base art px times
// k = T / 32, so they sit where they sit on the base grid. The wall, roof, rock
// and cellar-lamp constants are the base grid's: a map on another grid draws
// none of them (map-compile.js L-GRID).
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { ySort } from './zsort.js';
import { heroBuilding } from './roofs.js';
import { ellipseShadow, castMatrix } from './shadows.js';
import { vertexGrid, tileKey } from './wang.js';
import { OUTFITS } from '../../data/hunt-outfits.js';
import { lookDyeKey } from '../../data/outfits.js';
import { markShapes } from './mark-shapes.js';
import { atmosDraws } from './hunt-atmos.js';
import { IMPACT_CHIPS, AIM_MARK } from '../../data/hunt-vfx.js';
/* how high over the ground the name and bar of a body that is not drawn stand (`gone`), art px */
const GONE_TOP = 20;
import { toneAt, varietyIndex } from './ground-variety.js';
import { roughEdgeSteps } from './ground-rough.js';
import { lifeDraws, glanceOf, swayOf, bumpAt } from './ambient.js';
import { seatOf, RIDER_CUT } from './riding.js';
import { breathFrame } from '../../render/motion.js';
import { inFight } from './close-fight.js';
import { ashOf, rageOf, veilOf } from './boss-state.js';

/** Wall height: rock tops and capstones are raised by it. */
export const WALL_FACE_PX = 48;
const CAP_DX = 10, CAP_H_LIFT = 68;
const HERO_LIGHT_TILES = 4.5;
/* A corpse sorts beneath everything standing (VW-03): its row is lowered by this many art px. */
const UNDER = 1 << 20;
/* One slice of a ground made off the frame path (groundOfSliced): well under a phone frame at 4x CPU. */
const GROUND_SLICE_MS = 6;

/* A Wang tile's variant per cell: an integer hash, so a tile listed in several variants (the sandbox's
   grass in its four flips) breaks its repeat instead of striping the map. */
function cellHash(x, y) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/* A FLOOR'S VARIETY (ground-variety.js; the variants are a terrain of kind 'variety', tools/world-art/variety.mjs): the
   varieties naming terrain `of`, and a cell's variant. A corner of a cell is TONED when every cell touching it is the same
   varied floor (`same(cx, cy)`, so a transition or a painted wall keeps its edge) and the noise says so; each corner is
   worked out once (`memo`, one per corner of the grid) and shared by the cells round it, so a patch runs across tiles. */
function varietiesOf(book, of) {
  const out = [];
  for (const [id, t] of Object.entries(book.terrains)) if (t.kind === 'variety' && t.of === of) out.push({ id, t });
  return out;
}
function cornerBit(memo, mw, open, seed, cx, cy) {
  const i = (cy + 1) * mw + cx + 1;
  if (memo[i] < 0) memo[i] = open(cx, cy) ? toneAt(cx, cy, seed) : 0;
  return memo[i];
}
function varietyTile(book, v, memo, mw, open, x, y) {
  const seed = v.t.seed | 0;
  const key = (cornerBit(memo, mw, open, seed, x, y) << 3) | (cornerBit(memo, mw, open, seed, x + 1, y) << 2)
    | (cornerBit(memo, mw, open, seed, x, y + 1) << 1) | cornerBit(memo, mw, open, seed, x + 1, y + 1);
  return book.tile(v.id, '1111', varietyIndex(key, x, y, seed));
}

/**
 * A BLENDED TOWN GROUND (map.blend, a town whose ground art lands as wang16 PAIRS, not one terrain).
 * The pairs are PixelLab tilesets, drawn the way PixelLab paints a map: on the DUAL grid, each tile
 * half a cell off the map's cells with its four corners on four cell centres, so a cell's material
 * fills the cell and every edge between two materials is a transition. Per dual tile: its corner
 * materials (alias applied); a corner with no pair at all (cliff, a placeholder site) or under a
 * patch takes its neighbours' material, so finished art runs up to the placeholder and under the
 * patch's edge; two materials draw their pair's tile; otherwise the pair covering the most corners
 * draws, each other corner as the member it has a pair with (the lower when both or neither: a
 * flagstone corner at a grass/road junction reads as grass). What no pair can draw stays a tone.
 */
export function blendTiles(map, book, T, inPatch, out) { drain(blendSteps(map, book, T, inPatch, out)); }

/* blendTiles, one dual row per step (groundSteps). */
function* blendSteps(map, book, T, inPatch, out) {
  const { pairs, alias } = map.blend;
  const terr = pairs.map((id) => ({ id, t: book.terrains[id] })).filter((p) => p.t && p.t.kind === 'wang16');
  /* THE MATERIALS AS SMALL INTEGERS (index into `known`, -1 none): a 192x116 town is 22k dual tiles, so the
     loop below compares numbers and reads a pair table, never building a string per tile (perf-budget) */
  const known = Array.from(new Set(terr.flatMap((p) => [p.t.lower, p.t.upper])));
  const idOf = new Map(known.map((m, i) => [m, i]));
  const K = known.length;
  const pairM = new Uint8Array(K * K);
  for (const p of terr) { const a = idOf.get(p.t.lower), b = idOf.get(p.t.upper); pairM[a * K + b] = pairM[b * K + a] = 1; }
  const LO = terr.map((p) => idOf.get(p.t.lower)), UP = terr.map((p) => idOf.get(p.t.upper));
  const KEYS = Array.from({ length: 16 }, (_, b) => b.toString(2).padStart(4, '0'));   // corner bits NW NE SW SE → the tile key
  /* a material's VARIETY (a variety of one of these pairs' own interior tiles): its all-one-material dual tiles draw a variant */
  const VAR = known.map((m) => pairs.map((id) => varietiesOf(book, id).find((v) => v.t.lower === m && v.t.upper === m)).find(Boolean) || null);
  /* each cell's material once (alias applied, -1 under a patch or with no pair), then four reads per dual tile */
  const W = map.w, Hm = map.h, authored = new Int16Array(W * Hm);
  for (let cy = 0; cy < Hm; cy++) {
    for (let cx = 0; cx < W; cx++) {
      if (inPatch(cx, cy)) { authored[cy * W + cx] = -1; continue; }
      const m = map.ground[cy * W + cx], a = alias[m] || m, i = idOf.get(a);
      authored[cy * W + cx] = i === undefined ? -1 : i;
    }
    yield;
  }
  /* a natural edge drawn ragged (ground-rough.js): the materials as DRAWN; the map's ground and its walk mask are untouched */
  const mat = map.blend.rough ? yield* roughEdgeSteps(authored, W, Hm, idOf, map.blend.rough) : authored;
  const matOf = (x, y) => mat[Math.min(Hm - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  /* a cell is a dual-tile corner: it is OPEN for its variety when the cells round it (3 x 3, inside the map) are all its material */
  const same = (cx, cy) => {
    const m = cx >= 0 && cy >= 0 && cx < W && cy < Hm ? mat[cy * W + cx] : -1;
    if (m < 0) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const qx = cx + dx, qy = cy + dy;
      if (qx < 0 || qy < 0 || qx >= W || qy >= Hm || mat[qy * W + qx] !== m) return false;
    }
    return true;
  };
  const memo = new Int8Array((W + 2) * (Hm + 2)).fill(-1);
  const H = T >> 1;
  const c = new Int16Array(4);
  const count = (m) => (c[0] === m) + (c[1] === m) + (c[2] === m) + (c[3] === m);
  for (let y = -1; y < Hm; y++) {
    for (let x = -1; x < W; x++) {
      c[0] = matOf(x, y); c[1] = matOf(x + 1, y); c[2] = matOf(x, y + 1); c[3] = matOf(x + 1, y + 1);
      /* a hole corner takes the commonest real corner (the first on a tie) */
      let most = -1, mostN = 0;
      for (let i = 0; i < 4; i++) {
        const m = c[i];
        if (m < 0) continue;
        const n = count(m);
        if (n > mostN) { most = m; mostN = n; }
      }
      if (most < 0) continue;
      for (let i = 0; i < 4; i++) if (c[i] < 0) c[i] = most;
      let pick = -1, best = -1;
      for (let p = 0; p < terr.length; p++) {
        const lo = LO[p], up = UP[p];
        const n = (c[0] === lo || c[0] === up) + (c[1] === lo || c[1] === up) + (c[2] === lo || c[2] === up) + (c[3] === lo || c[3] === up);
        if (n > best) { best = n; pick = p; }
      }
      if (pick < 0) continue;
      const v = c[0] === c[1] && c[0] === c[2] && c[0] === c[3] ? VAR[c[0]] : null;
      let t = v ? varietyTile(book, v, memo, W + 2, same, x, y) : null;
      if (!t) {
        const lo = LO[pick], up = UP[pick];
        let bits = 0;
        for (let i = 0; i < 4; i++) { const m = c[i]; bits = (bits << 1) | (m === up || (m !== lo && !pairM[m * K + lo] && pairM[m * K + up]) ? 1 : 0); }
        t = book.tile(terr[pick].id, KEYS[bits], cellHash(x, y));
      }
      if (t) out.push({ set: t.set, sx: t.sx, sy: t.sy, x: x * T + H, y: y * T + H });
    }
    yield;
  }
}

/* A step list run to its end: its return value. */
function drain(it) {
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

/**
 * The static ground: [{ set, sx, sy, x, y }] tiles and [{ x, y }] void cells, art px.
 * @param {object} map compileMap() output
 * @param {object} book createBook()
 * @param {{materials: object}} tables
 */
export function groundTiles(map, book, tables, T) { return drain(groundSteps(map, book, tables, T)); }

/* groundTiles as STEPS, one map row (or dual row) each: the town's ground is 22k dual tiles, 28-48 ms on CI and
   ~90 ms on a phone's CPU in one go, so a scene being prepared makes it in slices (groundOfSliced). EVERY whole-map
   pass steps by row (the blend's materials and each rough pass too: the rough rule's twelve passes were one 70 ms
   step on CI, nightly 44730692384), a building floor by building. Same list, same order, whichever way it is run. */
function* groundSteps(map, book, tables, T) {
  const tiles = [], voids = [], tones = [];
  /* NO GROUND ART YET (ground: null, a town ahead of its art; map-compile.js L-KIND): every cell is a flat
     PLACEHOLDER in its material's tone, two tones checkered (--world-ground-<material>-a/-b), so the layout
     reads and nothing pretends to be finished art. Building floors and placed sprites still draw over it. */
  if (map.groundTerrain === null) {
    /* ...except its PATCHES: a district whose painted ground has landed (Hearth Square's paving), a fill laid
       in its cycle order from the patch's own corner. The art grows district by district; the tones shrink. */
    /* each cell's patch (the first listed covering it), stamped once rather than searched per cell */
    const patchGrid = new Array(map.w * map.h).fill(undefined);
    for (const p of [...(map.patches || [])].reverse()) {
      for (let y = Math.max(0, p.rect.y); y < Math.min(map.h, p.rect.y + p.rect.h); y++) {
        for (let x = Math.max(0, p.rect.x); x < Math.min(map.w, p.rect.x + p.rect.w); x++) patchGrid[y * map.w + x] = p;
      }
    }
    const patchAt = (x, y) => patchGrid[y * map.w + x];
    const laid = [];
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const p = patchAt(x, y), pt = p && book.terrains[p.terrain];
        if (pt) {
          const [cols, rows] = pt.cycle || [1, 1];
          const t = book.tile(p.terrain, '1111', ((y - p.rect.y) % rows) * cols + ((x - p.rect.x) % cols));
          if (t) { laid.push({ set: t.set, sx: t.sx, sy: t.sy, x: x * T, y: y * T }); continue; }
        }
        tones.push({ m: map.ground[y * map.w + x], alt: (x + y) & 1, x: x * T, y: y * T });
      }
      yield;
    }
    if (map.blend) yield* blendSteps(map, book, T, (x, y) => !!patchAt(x, y), tiles);
    tiles.push(...laid);
  }
  const terr = map.groundTerrain === null ? null : book.terrains[map.groundTerrain];
  const upper = terr ? terr.upper : null;
  const fill = terr && terr.kind === 'fill' ? terr.cycle || [1, 1] : null;
  /* A PAINTED ground (a whole map stitched from PixelLab, port-pixellab.mjs) covers every cell,
     rock and water included: its walls are in the paint, so nothing is void. */
  const painted = !!(terr && terr.painted);
  const solid = (x, y) => { const m = tables.materials[map.ground[y * map.w + x]]; return !painted && !!(m && m.solid); };
  const g = map.groundTerrain === null ? null : vertexGrid((x, y) => map.ground[y * map.w + x] === upper, map.w, map.h);
  /* a painted ground's VARIETIES: each names one of its cells (`at`); every cell that draws that cell's tile draws a variant.
     A tile is that tile when it is the same atlas rect (the build packs a repeated tile once). */
  const vars = painted && fill ? varietiesOf(book, map.groundTerrain) : [];
  const vkind = vars.length ? new Int8Array(map.w * map.h).fill(-1) : null;
  if (vkind) {
    const list = terr.tiles['1111'];
    const bases = vars.map((v) => list[v.t.at[1] * fill[0] + v.t.at[0]] || null);
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const p = list[(y % fill[1]) * fill[0] + (x % fill[0])];
        for (let k = 0; k < bases.length; k++) if (p && bases[k] && p[0] === bases[k][0] && p[1] === bases[k][1]) { vkind[y * map.w + x] = k; break; }
      }
      yield;
    }
  }
  const vmemo = vkind ? vars.map(() => new Int8Array((map.w + 3) * (map.h + 3)).fill(-1)) : null;
  /* a painted cell's corner (cx, cy) is open when the four cells round it are all variety k */
  const kindAt = (x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? vkind[y * map.w + x] : -1);
  const openFor = (k) => (cx, cy) => kindAt(cx - 1, cy - 1) === k && kindAt(cx, cy - 1) === k && kindAt(cx - 1, cy) === k && kindAt(cx, cy) === k;
  const opens = vkind ? vars.map((_, k) => openFor(k)) : null;
  const over = painted ? (map.patches || []).filter((p) => book.terrains[p.terrain]) : [];   // a hunting ground's look: part of its sheet, painted again
  for (let y = 0; y < (map.groundTerrain === null ? 0 : map.h); y++) {
    for (let x = 0; x < map.w; x++) {
      if (solid(x, y)) { voids.push({ x: x * T, y: y * T }); continue; }
      const k = vkind ? vkind[y * map.w + x] : -1;
      if (k >= 0) {
        const t = varietyTile(book, vars[k], vmemo[k], map.w + 3, opens[k], x, y);
        if (t) { tiles.push({ set: t.set, sx: t.sx, sy: t.sy, x: x * T, y: y * T }); continue; }
      }
      const p = over.length ? over.find(({ rect: r }) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) : null;
      if (p) { const t = book.tile(p.terrain, '1111', (y - p.rect.y) * p.rect.w + x - p.rect.x); if (t) tiles.push({ set: t.set, sx: t.sx, sy: t.sy, x: x * T, y: y * T }); continue; }
      /* A fill is one periodic field cut into a cols x rows cycle: lay it in order so it tiles seamlessly. */
      const n = fill ? (y % fill[1]) * fill[0] + (x % fill[0]) : cellHash(x, y);
      const t = book.tile(map.groundTerrain, fill ? '1111' : tileKey(g, map.w, x, y), n);
      if (t) tiles.push({ set: t.set, sx: t.sx, sy: t.sy, x: x * T, y: y * T });
    }
    yield;
  }
  for (const b of map.buildings) {
    if (b.painted) continue;
    const f = book.terrains[b.floor];
    if (!f) continue;
    const [cols, rows] = f.cycle || [1, 1];
    for (let y = b.rect.y + 1; y < b.rect.y + b.rect.h - 1; y++) {
      for (let x = b.rect.x + 1; x < b.rect.x + b.rect.w - 1; x++) {
        const t = book.tile(b.floor, '1111', (y % rows) * cols + (x % cols));
        if (t) tiles.push({ set: t.set, sx: t.sx, sy: t.sy, x: x * T, y: y * T });
      }
    }
    yield;
  }
  return { tiles, voids, tones };
}

/* THE GROUND IS MADE ONCE PER (map, book), by whichever reader asks first: scene-sets.js reads the sheets it
   draws from, then the canvas backend bins it and TAKES it (its last reader), so the town's 44k tile records
   never outlive the bins. Made twice, once inside a frame, it was the page's longest frame on the way back
   from a hunt (tests/perf-budget.mjs PB-HELD). Readers never change it. */
const GROUNDS = new WeakMap();
/** groundTiles(map, book, tables, T), made once and kept until taken. */
export function groundOf(map, book, tables, T) {
  let byBook = GROUNDS.get(map);
  if (!byBook) GROUNDS.set(map, byBook = new WeakMap());
  let g = byBook.get(book);
  if (!g) byBook.set(book, g = groundTiles(map, book, tables, T));
  return g;
}
/* A ground made in slices, kept like groundOf's (a reader that made it meanwhile wins: one ground per map). */
function keep(map, book, made) {
  let byBook = GROUNDS.get(map);
  if (!byBook) GROUNDS.set(map, byBook = new WeakMap());
  const had = byBook.get(book);
  if (had) return had;
  byBook.set(book, made);
  return made;
}

/* One slice: steps until `budgetMs` is spent. The finished step's result, or undefined while steps remain. */
function runFor(it, now, budgetMs) {
  const t0 = now();
  let r = it.next();
  while (!r.done) {
    if (now() - t0 >= budgetMs) return undefined;
    r = it.next();
  }
  return r;
}

/**
 * groundOf, made in SLICES of at most ~budgetMs, each slice a task of its own (`later`), so preparing a scene never
 * holds the page for the whole ground (perf lane P2: the town's ground task was 28-48 ms on CI, 88 ms on a phone's
 * CPU). Resolves with the ground, kept for groundOf/takeGround exactly as groundOf keeps it.
 * @param {{later: (fn: () => void) => void, now: () => number, budgetMs?: number}} o
 */
export function groundOfSliced(map, book, tables, T, o) {
  const byBook = GROUNDS.get(map);
  const had = byBook && byBook.get(book);
  if (had) return Promise.resolve(had);
  return sliced(groundSteps(map, book, tables, T), o, (made) => keep(map, book, made));
}

/**
 * Any STEPS generator run in slices of at most ~budgetMs, each a task of its own (`later`): the ground here, a
 * scene's sheets (scene-sets.js) and its chunk bins (ground-chunks.js). Resolves with finish(the generator's
 * result), finish run in the last slice itself (a ground is kept the moment it is made).
 * @param {Iterator} it
 * @param {{later: (fn: () => void) => void, now: () => number, budgetMs?: number}} o
 * @param {(v: any) => any} [finish]
 */
export function sliced(it, o, finish = (v) => v) {
  const budget = o.budgetMs || GROUND_SLICE_MS;
  return new Promise((done, fail) => {
    const slice = () => {
      try {
        const r = runFor(it, o.now, budget);
        if (r) done(finish(r.value)); else o.later(slice);
      } catch (e) { fail(e); }
    };
    slice();
  });
}

/** The ground for its last reader (the renderer's bins): handed over and no longer kept. */
export function takeGround(map, book, tables, T) {
  const g = groundOf(map, book, tables, T);
  GROUNDS.get(map).delete(book);
  return g;
}

/* Where sprite `id`'s frame lands for tile (tx, ty) (PLACEMENT above): its record, source rect, drawn box and footprint
   row. One rule for a placed drawable and for the map's standing index below. */
function frameBox(book, id, tx, ty, o, T) {
  const s = book.sprite(id);
  const f = book.frame(id, o.anim, o.dir, o.i);
  let { sx, sy, w, h, ax, ay } = f;
  if (o.crop) { const [c0, c1, c2, c3] = o.crop; sx += c0; sy += c1; w = c2 - c0; h = c3 - c1; ax -= c0; ay -= c1; }
  const [fw, fh] = o.fp || s.footprint;
  const x = Math.round(tx * T + Math.floor((fw * T) / 2) - ax + (o.dx || 0));
  /* Hung art and fliers are drawn `hover` px up; a flier's shadow stays on the floor. */
  const air = s.class === 'hanging' || s.class === 'flier' ? s.hover || 0 : 0;
  const y = Math.round(ty * T + fh * T - 1 - ay - (o.lift || 0)) - air;
  return { s, set: f.set, sx, sy, w, h, ax, ay, x, y, fh, air };
}

/* THE MAP'S STANDING ART, FOUND ONCE (perf lane 2026-10-29): every frame walked all the map's cells (the town's 22,272)
   and placed all its objects (966) to keep the ~150 near its view. Kept per map for its book, materials and grid: the
   cells that raise a wall or a rock top (row order) and each object's drawn box. A frame places only what lies near its
   view, in the whole walk's order, so its list is the whole walk's (tests/world-core.mjs W6). */
/* The tiles a STANDING map object covers ("x,y"; a decal or a sprite under half a tile tall covers none), once per map and
   book; a hunt's only (the town's walk keeps its own place: compose's besideProp). */
export const PROP_ASIDE = 0.4;
const TALL = new WeakMap();
function tallTilesOf(map, book, T) {
  const had = TALL.get(map);
  if (had && had.book === book && had.T === T) return had.tiles;
  const tiles = new Set();
  if (map.kind === 'hunt') {
    for (const o of map.objects) {
      const s = book.sprite(o.id);
      if (!s || s.layer === 'decal' || (s.height || 0) < T / 2) continue;
      for (let y = o.y; y < o.y + (o.fh || 1); y++) for (let x = o.x; x < o.x + (o.fw || 1); x++) tiles.add(x + ',' + y);
    }
  }
  TALL.set(map, { book, T, tiles });
  return tiles;
}

const STANDING = new WeakMap();
function standingOf(map, book, tables, T) {
  const had = STANDING.get(map);
  if (had && had.book === book && had.materials === tables.materials && had.T === T && had.n === map.objects.length) return had;
  const painted = !!(book.terrains[map.groundTerrain] && book.terrains[map.groundTerrain].painted);
  const cells = [];
  for (let y = 0; !painted && y < map.h; y++) {
    for (let x = 0; x < map.w; x++) { const m = tables.materials[map.ground[y * map.w + x]]; if (m && m.solid && !m.flat) cells.push(x, y); }
  }
  const boxes = new Float64Array(map.objects.length * 4);
  /* a placed sprite with a looping idle (a townsperson: the crier, the smith, the gate sergeant; a fire: the forge, the cauldron, the oven, a candle)
     plays it on the state's clock; every frame of a sprite shares its size and anchor, so the box below holds for all of them */
  const folk = new Uint8Array(map.objects.length);
  map.objects.forEach((o, i) => {
    const b = frameBox(book, o.id, o.x, o.y, { fp: [o.fw, o.fh] }, T); boxes.set([b.x, b.y, b.w, b.h], i * 4);
    const s = book.sprite(o.id);
    folk[i] = s.anims && s.anims.idle && s.anims.idle.fps ? 1 : 0;
  });
  const made = { book, materials: tables.materials, T, n: map.objects.length, cells: Int32Array.from(cells), boxes, folk };
  STANDING.set(map, made);
  return made;
}

/**
 * @param {object} map       compileMap() output
 * @param {object} book      createBook()
 * @param {{hero: {x:number,y:number,plate?:object}|null, name?: string, title?: string|null, roofAlpha?: object, struck?: Record<string, number>|null, seeThrough?: Record<string, number>|null, t?: number,
 *          units?: ({x: number, y: number, anim?: string, dir?: string, diag?: string} & Record<string, any>)[], props?: object[], bubbles?: object[], glowPhase?: 0|1, mark?: {x:number,y:number}|null, objectSwap?: Object<string, string>|null,
 *          stillIdle?: boolean, edges?: {over: string|null, chosen: string|null, strong: boolean}, ambientHide?: Object<string, boolean>|null, bumpSeed?: number, marks?: {kind: string, tiles?: number[][], x?: number, y?: number, fill: number, alpha: number}[],
 *          lifeTint?: object|null, ambientPlay?: Object<string, {anim: string, age: number}>|null, bits?: 'full'|'less'|'off', floats?: any[], fx?: any[], ambientSwap?: Object<string, string>|null}} state
 *                           hero in tile coords (fractional while moving); t = ms clock for idle clips; stillIdle: idle clips hold frame 0;
 *                           marks: a hunt's danger marks (src/hunt-view/spell-marks.js), drawn on the ground under every actor (mark-shapes.js);
 *                           lifeTint: the Great Hearth's smoke under the server's flame (hearth-burn.js, core/ambient.js lifeDraws);
 *                           ambientPlay: a one-shot on an ambient row, `age` ms in (hearth-burn.js: the Hearth Chest's locks flashing)
 * @param {{ox:number, oy:number, w:number, h:number}} view  compose region, art px
 * @param {{materials: object}} tables
 */
export function composeFrame(map, book, state, view, tables, T) {
  const hero = state.hero;
  const k = T / 32;
  const heroId = heroBuilding(map.buildings, hero);
  const near = (x, y, w, h) => x < view.ox + view.w + 2 * T && y < view.oy + view.h + 2 * T && x + w > view.ox - 2 * T && y + h > view.oy - 2 * T;
  const decals = [], shadows = [], contacts = [], stand = [], raised = [];
  let seq = 0;
  /* THE MAP'S LIFE (core/ambient.js): water light under everything standing, smoke and sparks over the roofs; state.lifeTint is the Great
     Hearth's smoke under the flame the server names (src/world/hearth-burn.js: its pour and the chest's puff) */
  const life = lifeDraws(map, book, state.t || 0, view, T, state.lifeTint || null);
  for (const d of life.ground) { d.seq = seq++; stand.push(d); }
  for (const d of life.air) { d.seq = seq++; raised.push(d); }

  /** @param {string} id @param {number} tx @param {number} ty
      @param {{anim?: string, dir?: string, i?: number, kind?: string, alpha?: number, ref?: any, bias?: number, raised?: boolean, shadow?: boolean,
        fp?: number[], crop?: number[], dx?: number, lift?: number}} [o] */
  function place(id, tx, ty, o = {}) {
    /* IDLE ANIMATIONS OFF (state.stillIdle, src/world/idle-motion.js): every idle clip, any unit's in any scene, holds its first frame */
    if (state.stillIdle === true && o.anim === 'idle' && o.i) o = Object.assign({}, o, { i: 0 });
    const { s, set, sx, sy, w, h, ax, ay, x, y, fh, air } = frameBox(book, id, tx, ty, o, T);
    const ground = s.class === 'flier' ? air : 0;
    const d = { id, set, sx, sy, w, h, x, y, row: ty * T + fh * T - 1 + (o.bias || 0), seq: seq++, alpha: o.alpha == null ? 1 : o.alpha,
      kind: o.kind || s.layer, cls: s.class, tx, ty, ref: o.ref || null };
    if (!near(x, y, w, h)) return d;
    if (s.layer === 'decal') decals.push(d);
    else if (o.raised) raised.push(d);
    else stand.push(d);
    if (o.shadow !== false && s.shadow) {
      if (s.shadow.kind === 'ellipse') shadows.push(Object.assign({ type: 'ellipse' }, ellipseShadow(s.shadow, x + ax, y + ay + ground)));
      else shadows.push({ type: 'cast', sprite: d, m: castMatrix(y + ay) });
    }
    return d;
  }

  // Rock: a face where you can stand south of it; otherwise a raised void top
  // with a capstone on every edge that meets the floor. A painted ground draws its own.
  const paintedGround = !!(book.terrains[map.groundTerrain] && book.terrains[map.groundTerrain].painted);
  const solid = (x, y) => { const m = tables.materials[map.ground[y * map.w + x]]; return !paintedGround && !!(m && m.solid); };
  const floorAt = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && !solid(x, y);
  const standing = standingOf(map, book, tables, T);
  for (let i = 0; i < standing.cells.length; i += 2) {
    const x = standing.cells[i], y = standing.cells[i + 1];
    if (!near(x * T, y * T - 2 * T, T, 3 * T)) continue;
    const kit = tables.materials[map.ground[y * map.w + x]].wall;
    if (floorAt(x, y + 1)) { place(map.faces[x + ',' + y] || kit + '_wall', x, y, { i: x % 4, bias: -0.5, kind: 'wall' }); continue; }
    raised.push({ id: 'void', set: null, x: x * T, y: y * T - WALL_FACE_PX, w: T, h: T, row: y * T + T - 1, seq: seq++, alpha: 1, kind: 'void' });
    if (floorAt(x, y - 1)) place(kit + '_cap_h', x, y, { lift: CAP_H_LIFT, raised: true, shadow: false, bias: 1 });
    if (floorAt(x + 1, y)) place(kit + '_cap', x, y, { dx: CAP_DX, lift: WALL_FACE_PX, raised: true, shadow: false, bias: 1 });
    if (floorAt(x - 1, y)) place(kit + '_cap_w', x, y, { dx: -CAP_DX, lift: WALL_FACE_PX, raised: true, shadow: false, bias: 1 });
  }

  for (const b of map.buildings) {
    /* A painted building's walls are in the ground art and it has no roof: nothing to draw. */
    if (b.painted) continue;
    const { x: x0, y: y0 } = b.rect, x1 = b.rect.x + b.rect.w - 1, y1 = b.rect.y + b.rect.h - 1;
    const doorX = (b.doors.find((d) => d.y === y1) || {}).x;
    const alpha = state.roofAlpha && b.id in state.roofAlpha ? state.roofAlpha[b.id] : (b.id === heroId ? 0 : 1);
    if (b.id === heroId) {
      for (let x = x0 + 1; x < x1; x++) place(b.wall + '_wall', x, y0, { i: x % 4, bias: -0.5, kind: 'wall' });
      for (const [x, dx] of [[x0, CAP_DX], [x1, -CAP_DX]]) {
        place(b.wall + '_cap', x, y0, { dx, lift: WALL_FACE_PX, crop: [0, 20, 12, 32], shadow: false, bias: -0.4, kind: 'wall' });
        for (let y = y0 + 1; y <= y1; y++) place(b.wall + '_cap', x, y, { dx, lift: WALL_FACE_PX, shadow: false, bias: -0.4, kind: 'wall' });
        place(b.wall + '_end', x, y1, { dx, bias: 0.2, kind: 'wall' });
      }
      for (let x = x0 + 1; x < x1; x++) if (x !== doorX) place(b.wall + '_stub', x, y1, { i: x % 4, shadow: false, kind: 'stub' });
    } else {
      for (let x = x0; x <= x1; x++) {
        const sid = x === doorX ? b.wall + '_wall_door' : b.windows.includes(x) ? b.wall + '_wall_window' : b.wall + '_wall';
        place(sid, x, y1, { i: x % 4, kind: 'wall' });
        if (x === doorX) place('door', x, y1, { bias: 0.1, shadow: false, kind: 'door' });
      }
      shadows.push({ type: 'poly', pts: [[x0 * T + 8, y1 * T + 32], [(x1 + 1) * T + 6, y1 * T + 32], [(x1 + 1) * T + 18, y1 * T + 40], [x0 * T + 20, y1 * T + 40]] });
    }
    if (alpha <= 0) continue;
    const top = y0 * T - 28 + 12, nrows = y1 - y0;
    for (let r = 0; r < nrows; r++) {
      const band = r === nrows - 1 ? 3 : nrows === 2 ? 1 : r === 0 ? 0 : r === 1 ? 1 : 2;
      for (let x = x0; x <= x1; x++) {
        const col = x === x0 ? 0 : x === x1 ? 2 : 1;
        const f = book.frame(b.roof.kind, 'slice', 's', band * 3 + col);
        raised.push({ id: b.roof.kind, set: f.set, sx: f.sx, sy: f.sy, w: f.w, h: f.h, x: x * T, y: top + r * T, row: y1 * T + 31.5, seq: seq++, alpha, kind: 'roof', building: b.id });
      }
    }
    if (b.chimney != null && nrows >= 3) {
      const f = book.frame('chimney');
      raised.push({ id: 'chimney', set: f.set, sx: f.sx, sy: f.sy, w: f.w, h: f.h, x: b.chimney * T + 16 - f.ax, y: top + T + 24 - f.ay, row: y1 * T + 31.6, seq: seq++, alpha, kind: 'roof', building: b.id });
    }
  }

  for (let i = 0, b = standing.boxes; i < map.objects.length; i++) {
    if (!near(b[4 * i], b[4 * i + 1], b[4 * i + 2], b[4 * i + 3])) continue;
    const o = map.objects[i];
    /* state.objectSwap draws another sprite in a placed object's place ({ havora_weighhouse_staked: 'havora_weighhouse_framed' }: a Town Works stage, src/world/town-works.js).
       The tiles it blocks are the object's own, and a sprite swapped in shares its frame and anchor (tests/town-works.mjs), so the box above still holds. */
    const swap = state.objectSwap && state.objectSwap[o.id];
    /* state.seeThrough: what stands in front of the viewed hero, by its place in map.objects (core/see-through.js) */
    const alpha = state.seeThrough ? state.seeThrough[i] : undefined;
    /* townsfolk breathe and fires flicker through place() as an idle unit does, on the state's clock, so the Idle animations switch holds them too */
    /* ...and a keeper looks about her (core/ambient.js glanceOf: Tamsin to her board and back, the smith to his forge) */
    if (!swap && standing.folk[i]) place(o.id, o.x, o.y, { alpha, fp: [o.fw, o.fh], anim: 'idle', dir: glanceOf(o.id, o.x, o.y, state.t || 0), i: clipFrame(book, o.id, 'idle', 's', state.t || 0) });
    else {
      /* ...and cloth moves on the breeze: a banner or an awning drawn as its twin (core/ambient.js swayOf), an idle the switch holds */
      /* ...and a training dummy shakes when it is struck (state.struck, src/world/at-work.js) */
      const shake = !swap && state.struck ? state.struck[o.x + ',' + o.y] : undefined;
      if (shake !== undefined && book.sprite(o.id).anims.hit) { place(o.id, o.x, o.y, { alpha, fp: [o.fw, o.fh], anim: 'hit', dir: 's', i: clipFrame(book, o.id, 'hit', 's', shake) }); continue; }
      if (shake !== undefined) { place(o.id, o.x, o.y, { alpha, fp: [o.fw, o.fh], dx: shake < 240 ? (Math.floor(shake / 60) % 2 ? -1 : 1) : 0 }); continue; }   // a rock or a tree shivers
      const sway = !swap && swayOf(book, o.id, o.x, o.y, state.t || 0);
      if (sway) place(sway.id, o.x, o.y, { alpha, fp: [o.fw, o.fh], anim: 'idle', dir: 's', i: sway.i });
      else place(swap || o.id, o.x, o.y, { alpha, fp: [o.fw, o.fh] });
    }
  }

  const plates = [], bars = [], floats = [], bubbles = [], badges = [], effects = [], points = map.lights.map((l) => ({ x: l.x * T, y: l.y * T, r: l.radius * T, tint: l.tint, flame: l.flame }));
  let target = null;
  const aims = [];
  /* Where a placed thing's head is: the anchor column and the row its art's height reaches. */
  const head = (d) => {
    const s = book.sprite(d.id), k = d.k || 1;
    const cx = d.x + s.anchor[0] * k, foot = d.y + s.anchor[1] * k;
    return { cx, foot, top: d.low ? foot - d.low : foot - (s.height || 20) * k - (s.class === 'flier' ? s.hover || 0 : 0) };
  };
  /* PROPS come from state, not the map row (a home's furniture follows the rooms
     you own): { id, x, y, ref, plate:{text,kind}, anim?, alpha? }, placed exactly like objects
     (one with an `anim` plays it on the state's clock, as a unit's: the season's tree, src/world/town-season.js). A plate's `text` is its name line and
     its `title` (a hero's worn title, or none) the line under it (core/plates.js). */
  for (const o of state.props || []) {
    const d = place(o.id, o.x, o.y, o.anim ? { ref: o.ref, alpha: o.alpha, anim: o.anim, dir: 's', i: clipFrame(book, o.id, o.anim, 's', state.t || 0) } : { ref: o.ref });
    if (o.plate) { const hd = head(d); plates.push({ text: o.plate.text, kind: o.plate.kind, x: hd.cx, y: hd.top, alpha: 1, id: o.id, ref: o.ref || null }); }
  }
  /* A unit: { id, x, y, anim, dir, diag, age (ms into the clip) | frame (the clip frame itself, a
     walk chosen by distance), alpha, grey (0..1 toward its corpse tone), shade (0..1 darker, still opaque), gone (its body not drawn: what stands in its place is an effect), big (drawn two for one from its feet: Twice the Size), recoil ([dx, dy] art px), hop (art px off the ground in a leap, name and bar with it), wade (art px of it under water: town-moments.js), under (drawn
     beneath the standing: a corpse), plate:{text,title?,kind,alpha?,yields? (gives way in a crowd: core/plates.js)}, bar, barKind, mana, badge, target, dye, pour, glow (a weapon glow tier), ride (riding.js rideOf: a mount under it, drawn on a town map only) }.
     dir is the cardinal; diag the diagonal of a diagonal step, drawn when the clip has it (core/facing.js). */
  /* the part of a wader's frame over the water: `wade` art px of it, up from its feet, are under (src/world/town-moments.js) */
  const aboveWater = (u, anim, dir, i) => { const f = book.frame(u.id, anim, dir, i); return [0, 0, f.w, Math.max(1, Math.min(f.h, f.ay + 1 - u.wade))]; };
  /** @param {any} u @param {boolean} isHero */
  function unit(u, isHero) {
    if (!u.under && Number.isFinite(u.x) && Number.isFinite(u.y)) { const s = besideProp(u.x, u.y); if (s) u = Object.assign({}, u, { x: u.x + s }); }
    /* ON A MOUNT (riding.js): the animal, the hero seated in its standing frame, then the animal's neck and head. A town's only: a hunt's
       and a home's units are drawn on foot whatever their list says, and so is a rider whose mount's art is not in. */
    const ride = map.kind === 'town' && u.ride && !u.under && book.has(u.ride.id) ? u.ride : null;
    const anim = ride ? 'idle' : u.anim || 'idle';
    const dir = book.facing(u.id, anim, u.dir || 's', u.diag);
    const i = ride ? 0 : Number.isInteger(u.frame) ? u.frame : clipFrame(book, u.id, anim, dir, u.age == null ? state.t || 0 : u.age);
    const on = ride ? { anim: 'walk', dir: book.facing(ride.id, 'walk', u.dir || 's', u.diag), kind: 'unit', alpha: u.alpha, ref: u.ref } : null;
    const seat = ride ? seatOf(ride, book.sprite(ride.id).seats[on.dir]) : null;
    if (ride) place(ride.id, u.x, u.y, Object.assign({ i: seat.i }, on));
    const d = /** @type {any} */ (place(u.id, u.x, u.y, { anim, dir, i, kind: 'unit', alpha: u.alpha, ref: u.ref, bias: u.under && u.ash === undefined ? -UNDER : 0, shadow: u.under || ride || u.hop || u.wade ? false : undefined,
      dx: seat ? seat.x : 0, lift: seat ? -seat.y : u.wade ? -u.wade : u.hop || 0, crop: u.wade ? aboveWater(u, anim, dir, i) : undefined }));
    if (ride) {
      const feet = book.sprite(u.id).anchor[1];
      Object.assign(d, { cut: [feet - RIDER_CUT.up, RIDER_CUT.rows] });
      const over = ride.id + '_front', art = book.has(over) && book.sprite(over).anims.walk.dirs[on.dir];
      if (art) place(over, u.x, u.y, Object.assign({ i: seat.i }, on));
    }
    /* A HERO STANDS OUT (render/hero-rim.js): its rim, and the dark spot right under its feet. Whoever wears a hero's name plate is one */
    /* IN A CLOSE FIGHT (core/close-fight.js) every hero wears its stronger edge, whatever the setting, and each monster a dark seam where it stands over another body */
    const close = map.kind === 'hunt' && !u.under && inFight(u, isHero, state);
    const who = u.under || u.grey ? null : isHero || (u.plate && u.plate.kind === 'self') ? 'self' : u.plate && (u.plate.kind === 'peer' || u.plate.kind === 'gm') ? 'peer' : u.plate && /^rival/.test(u.plate.kind) ? u.plate.kind : null;
    if (who) {
      const edges = state.edges || /** @type {{over?: string, chosen?: string, strong?: boolean}} */ ({}), key = who === 'self' ? 'self' : edgeKey(u.ref), picked = !!key && (key === edges.over || key === edges.chosen);
      d.rim = (picked ? 'picked-' + who : who === 'peer' && (map.kind === 'hunt' || u.party) ? 'party' : who) + (edges.strong || close ? '+' : '');
      if (close) d.close = true;
      const { shadow: own, anchor: at } = book.sprite(u.id);
      if (own && own.kind === 'ellipse' && !ride && !u.hop && !u.wade) { const e = ellipseShadow(own, d.x + at[0], d.y + at[1]); contacts.push({ cx: e.cx, cy: e.cy - 1, w: Math.round(own.w * 0.62), h: Math.max(3, Math.round(own.h * 0.55)) }); }
    }
    if (u.bare) Object.assign(d, { bare: u.bare });   // at a job: its weapon put away, its tool in its hand (render/bare-hands.js)
    /* a boss enraged, or breaking up (src/hunt-view/boss-moments.js; render/boss-look.js draws it) */
    if (u.rage !== undefined) d.rage = rageOf(u.rage, { anim, dir, i }, state);
    if (u.ash) d.ash = ashOf(u.ash, state);
    if (u.veil) d.veil = veilOf(u.veil);
    if (u.veil) { if (u.under) d.fallen = u.unit; else d.stands = true; }   // he only roars: the numbers stay bright; the blow that felled him stays bright too (canvas-backend.js)
    if (close && !who) d.rim = 'foe';
    if (u.grey) d.grey = Math.max(0, Math.min(1, u.grey));
    if (u.shade) d.shade = Math.max(1, Math.round(Math.min(1, u.shade) * 16)) / 16;   // a body, darker by this much (render/corpse-shade.js)
    /* its colors, dye indices the server sent ("head.body.legs.feet"; the backend draws them, hero-dye.js). The hero you play is first in line for a sheet.
       A look still on the creation defaults may wear its own colors (data/outfits.js lookDyeKey). */
    const dye = u.dye ? lookDyeKey(u.id, u.dye) : null;
    if (dye) Object.assign(d, { dye, dyeOwn: isHero });
    /* its pour (src/world/pour.js: the Burning Tower's fire), baked once a kind by the backend (monster-pour.js) */
    if (u.pour) Object.assign(d, { pour: u.pour });
    if (typeof u.glow === 'string' && u.glow) Object.assign(d, { glow: { tier: u.glow, phase: state.glowPhase === 1 ? 1 : 0 } }); // its weapon glow, the tier the server says it shows (GL-3: the hero's section, a walker's look, a seat), on the pulse's phase
    /* TWO FOR ONE, whole pixels, its feet where they were; a body that is not drawn keeps its name and bar, low over what took its place */
    if (u.big) { const at = book.sprite(u.id).anchor; d.k = 2; d.x -= at[0]; d.y -= at[1]; }
    if (u.gone) { d.alpha = 0; d.low = GONE_TOP; }
    const { cx, foot, top } = head(d);
    /* After head(): a recoil moves the art alone, so a full box's blows never shake a name, a bar or the lamp. Reduced Motion holds it to 1 art px. */
    if (u.recoil && !u.gone) { const [rx, ry] = state.stillIdle === true ? u.recoil.map(Math.sign) : u.recoil; d.x += rx; d.y += ry; }
    if (u.plate) plates.push({ text: u.plate.text, title: u.plate.title || null, kind: u.plate.kind, yields: u.plate.yields === true, x: cx, y: top - (u.bar == null ? 0 : 4), alpha: u.plate.alpha != null ? u.plate.alpha : u.alpha == null ? 1 : u.alpha,
      /* the plate names its owner, so a right-click on the NAME picks the unit too */ id: u.id, ref: u.ref || null, unit: u.unit != null ? u.unit : null });
    if (u.bar != null) {
      const pct = Math.max(0, Math.min(1, u.bar));
      bars.push({ unit: u.unit != null ? u.unit : null, x: cx, y: top - 2, w: 18, pct, kind: u.barKind === 'pct' ? barTone(pct) : isHero ? 'hero' : 'foe', mana: u.mana == null ? null : Math.max(0, Math.min(1, u.mana)) });
    }
    if (u.sign) badges.push({ unit: u.unit != null ? u.unit : null, x: cx + 11, y: top - 1, n: u.sign.pct || 0, kind: u.sign.kind });   // src/hunt-view/ground-marks.js
    if (u.badge) badges.push({ unit: u.unit != null ? u.unit : null, x: cx + 11, y: top - 1, n: u.badge });   // its Bleed: beside its name, else right of its bar (render/canvas-backend.js)
    if (u.target) target = { cx, cy: foot - 1, rx: 11, ry: 4 };   // ART_DIRECTION §11: a ground ring under the foe's feet, never a box
    /* ITS AIM (hunt-vfx.js AIM_MARK): over its bar or head, pointing the eight-way step toward the hero the engine says it attacks */
    if (u.aim && Number.isFinite(u.aim.x)) {
      const ax = (u.aim.x + 0.5) * T - cx, ay = (u.aim.y + 1) * T - 1 - foot, n = Math.hypot(ax, ay) || 1;
      aims.push({ unit: u.unit != null ? u.unit : null, x: cx, y: top - (u.bar == null ? 0 : 4) - AIM_MARK.lift, dx: Math.round(ax / n), dy: Math.round(ay / n), self: !!u.aim.self });
    }
    /* where a float over this unit starts: over its bar (the name plate is laid in screen px; the backend lifts it clear) */
    if (u.unit != null) heads.set(u.unit, { cx, y: top - (u.bar == null ? 0 : 4) });
    return { cx, foot, top };
  }
  const heads = new Map();   // unit -> its drawn head anchor this frame (floats)
  /* PROPS STAND BEHIND, NEVER ON A HEAD (lane/hunt-polish 12-06, scene.js S12's rule for props): a unit standing on the tile straight south of
     a standing map object (a rock pile, a crate) is drawn up to PROP_ASIDE tiles to its side, toward the open side, eased by how near it
     is to that spot, so its head and name never sit in the object. Display only: its tile is the server's. */
  const tall = tallTilesOf(map, book, T);
  const besideProp = (x, y) => {
    const ty = Math.round(y) - 1;
    for (const tx of [Math.floor(x), Math.ceil(x)]) {
      if (!tall.has(tx + ',' + ty)) continue;
      const w = Math.max(0, 1 - Math.abs(x - tx) / 0.5) * Math.max(0, 1 - Math.abs(y - ty - 1) / 0.5);
      if (w <= 0) continue;
      const side = tall.has((tx + 1) + ',' + ty) && !tall.has((tx - 1) + ',' + ty) ? -1 : 1;
      return side * PROP_ASIDE * w;
    }
    return 0;
  };
  /* A speech bubble over a map object ({ text, x, y } in tiles: the speaker's tile), or over a townsperson ({ who, text, x, y, body }). */
  for (const b of state.bubbles || []) {
    if (b.body) {
      bubbles.push({ who: b.who, text: b.text, x: (b.x + 0.5) * T, y: (b.y + 1) * T - 1 - (book.sprite(b.body).height || 20 * k) - 2 * k });
      continue;
    }
    const o = map.objects.find((m) => m.x === b.x && m.y === b.y);
    if (!o) continue;
    const s = book.sprite(o.id);
    bubbles.push({ text: b.text, x: (o.x + o.fw / 2) * T, y: (o.y + o.fh) * T - 1 - (s.height || 20 * k) - 14 * k });
  }
  /* The tile a tap sent the hero to, while it walks there. */
  const mark = state.mark ? { x: (state.mark.x + 0.5) * T, y: (state.mark.y + 1) * T - 7 * k } : null;
  if (hero) {
    /* The hero is drawn in its style-1 outfit (src/session/hero-look.js); the knight's when none is named. */
    const h = unit(Object.assign({ id: OUTFITS.knight, anim: 'idle', dir: 's' }, hero, {
      plate: hero.plate || (state.name ? { text: state.name, title: state.title || null, kind: 'self' } : null) }), true);
    if (map.light === 'cellar') points.push({ x: h.cx, y: h.foot - 18, r: HERO_LIGHT_TILES * T, tint: 'hero' });
  }
  for (const u of state.units || []) unit(u, false);
  /* Floats rise 14 art px over their life and fade in the last third; the
     caller passes their age so the same list draws the same frame anywhere. */
  for (const f of state.floats || []) {
    const age = Math.max(0, Math.min(1, f.age / (f.life || 1000)));
    const alpha = age < 0.66 ? 1 : (1 - age) / 0.34;
    /* A FLOAT OVER A DRAWN UNIT starts at its drawn head (its S12 shift, its height), never at its server tile; `unit` and `base` let the
       backend lift it over that unit's laid name plate, so a number never prints on a name (lane/hunt-polish 12-06) */
    const h = f.unit != null ? heads.get(f.unit) : null;
    if (h) floats.push({ id: f.id, text: f.text, kind: f.kind, big: !!f.big, heavy: !!f.heavy, faint: !!f.faint, age: f.age, unit: f.unit, base: h.y, x: h.cx + (f.dx || 0), y: h.y - 2 * k + (f.dy || 0) - 14 * k * age, rest: 14 * k * (1 - age), alpha });
    else floats.push({ id: f.id, text: f.text, kind: f.kind, big: !!f.big, heavy: !!f.heavy, faint: !!f.faint, age: f.age, x: (f.x + 0.5) * T + (f.dx || 0), y: f.y * T - 6 * k + (f.dy || 0) - 14 * k * age, rest: 14 * k * (1 - age), alpha });
  }
  /* AMBIENT LOOPS (map-compile.js `ambient`: the Great Hearth's fire): a looping effect the MAP places, on the
     state's clock, its anchor `lift` art px above the tile's foot row and `dx` across; drawn with the effects, after the light.
     `state.ambientSwap` draws another clip in its place ({ hearth_fire: 'hearth_fire_honey' }: a named fuel's colour,
     src/world/hearth-burn.js), at the same anchor. */
  for (const a of map.ambient || []) {
    /* `state.ambientHide` leaves one out ({ hearth_chest: true }: the Tower's chest while the server hides the Tower) */
    if (state.ambientHide && state.ambientHide[a.id]) continue;
    const id = (state.ambientSwap && state.ambientSwap[a.id]) || a.id;
    const s = book.sprite(id);
    const name = s.anims && (s.anims.idle ? 'idle' : s.anims.play ? 'play' : null);
    if (!name) continue;
    const n = book.frames(id, name, 's');
    const i = Math.floor((Math.max(0, state.t || 0) * (s.anims[name].fps || 0)) / 1000) % n;
    /* ...or a ONE-SHOT the server set off (state.ambientPlay, src/world/hearth-burn.js: the Hearth Chest's locks flash gold when its window
       opens), `age` ms in, in place of the loop and of any bump; a row whose sprite has no such clip keeps its loop, unbumped, meanwhile */
    const play = (state.ambientPlay && state.ambientPlay[a.id]) || null;
    const shot = play && s.anims[play.anim] ? Math.floor((Math.max(0, play.age) * (s.anims[play.anim].fps || 0)) / 1000) : -1;
    const once = shot >= 0 && shot < book.frames(id, play.anim, 's') ? shot : -1;
    /* ...or now and then its BUMP (core/ambient.js bumpAt: the Hearth Chest jolts, it puffs), on the page's own luck, never with the Idle
       animations off */
    const b = !play && s.anims.bump && state.stillIdle !== true ? bumpAt(state.t || 0, s.anims[name].fps || 0, n, book.frames(id, 'bump', 's'), state.bumpSeed) : -1;
    const f = once >= 0 ? book.frame(id, play.anim, 's', once) : b < 0 ? book.frame(id, name, 's', i) : book.frame(id, 'bump', 's', b);
    const px = Math.round((a.x + 0.5) * T + (a.dx || 0)), py = Math.round((a.y + 1) * T - 1 - (a.lift || 0));
    /* a loop off the view is no change at all (the World paints only what changes): the view itself, no margin, as an effect casts nothing */
    const lx = px - f.ax, ly = py - f.ay;
    if (!(lx < view.ox + view.w && ly < view.oy + view.h && lx + f.w > view.ox && ly + f.h > view.oy)) continue;
    /** @type {{[k: string]: any}} */
    const e = { id, set: f.set, sx: f.sx, sy: f.sy, w: f.w, h: f.h, x: px - f.ax, y: py - f.ay, cx: px, cy: py, ax: f.ax, ay: f.ay,
      blend: s.blend === 'add' ? 'add' : 'over', angle: 0, tx: a.x, ty: a.y };
    /* AN OBJECT STANDING ON ART (the Hearth Chest on the Hearth's ledge, lane/fix137-hearth-chest-art): its manifest ellipse at its foot,
       drawn just under it here (the floor's shadow mask lies under every sprite, so under the ledge it stands on); one rule, one alpha */
    if (e.blend === 'over' && s.shadow && s.shadow.kind === 'ellipse') e.shade = ellipseShadow(s.shadow, px, py);
    effects.push(e);
  }
  /* EFFECTS ({ id, x, y in tiles, age ms, lift, on, angle? }): a vfx clip centred at its anchor
     `lift` x the art height of sprite `on` (a flier's hover added) above the tile's foot row;
     a one-shot past its last frame is not drawn. A still (a sprite with only an `idle` frame: a fuel
     chunk thrown into the Great Hearth) is drawn as itself, wherever its x and y put it. */
  const chips = [], low = [], drops = [], stands = [];   // stands: lights that stand among the bodies, each hidden by what is in front of it (Spirit Blades: blade-dance.js)
  for (const e of state.fx || []) {
    /* A BLOW'S CHIPS (hunt-vfx.js IMPACT_CHIPS): single palette pixels thrown out from the chest, falling, each on its own hashed line */
    if (e.chip) {
      const host = e.on ? book.sprite(e.on) : null, k0 = Math.max(0, Math.min(1, e.age / (e.life || IMPACT_CHIPS.lifeMs)));
      const cx = Math.round((e.x + 0.5) * T), cy = Math.round((e.y + 1) * T - 1 - (host ? host.height || 20 : 20) * (e.lift || 0));
      for (let j = 0; j < e.chip.n; j++) {
        const a = ((((e.chip.seed * 7 + j * 5) % 16) + 0.5) / 16) * Math.PI * 2;
        chips.push({ x: cx + Math.round(Math.cos(a) * IMPACT_CHIPS.reach * k0), y: cy + Math.round(Math.sin(a) * IMPACT_CHIPS.reach * 0.6 * k0 + IMPACT_CHIPS.drop * k0 * k0), tone: e.chip.tone });
      }
      continue;
    }
    if (e.stands) { stands.push(...e.stands((x, y) => [Math.round((x + 0.5) * T), Math.round((y + 1) * T - 1)])); continue; }
    if (e.pixels) {   // an effect drawn by its own rule, from the chest (the Chain Scythe's pull and circle: reap-marks.js, loaded with the hunt and never with the town)
      (e.low ? low : chips).push(...e.pixels((x, y) => [Math.round((x + 0.5) * T), Math.round((y + 1) * T - 1 - 20 * (e.lift || 0))]));
      continue;
    }
    if (e.drop) { drops.push({ item: e.drop, rare: e.rare, x: (e.x + 0.5) * T, y: (e.y + 1) * T - 2, up: e.up, alpha: e.alpha, turn: e.rare ? e.turn : 0, beam: e.beam || 0, calm: !!e.calm, bits: state.bits || 'full' }); continue; }   // an item on the ground (hunt-view/loot-fall.js)
    const s = book.sprite(e.id);
    const anim = s.anims && s.anims.play ? 'play' : s.anims && s.anims.idle && !s.anims.idle.fps ? 'idle' : null;
    const clip = anim && s.anims[anim];
    if (!clip) continue;
    const n = book.frames(e.id, anim, 's');
    const i = Math.floor((Math.max(0, e.age) * (clip.fps || 1)) / 1000);
    if (!clip.loop && i >= n) continue;
    const f = book.frame(e.id, anim, 's', i);
    const host = e.on ? book.sprite(e.on) : null;
    const up = host ? (host.height || 20) * (e.lift || 0) + (host.class === 'flier' ? host.hover || 0 : 0) : 20 * (e.lift || 0);
    const px = Math.round((e.x + 0.5) * T), py = Math.round((e.y + 1) * T - 1 - up);
    /* off the view it's no change at all, as an ambient loop above; a turned clip (a projectile) can swing back in, so it's always drawn */
    const fx0 = px - f.ax, fy0 = py - f.ay;
    if (!Number.isFinite(e.angle) && !(fx0 < view.ox + view.w && fy0 < view.oy + view.h && fx0 + f.w > view.ox && fy0 + f.h > view.oy)) continue;
    /* its opacity: the owner's Effects slider (src/hunt-view/fx-prefs.js); a slider at 0 draws nothing */
    const alpha = Number.isFinite(e.alpha) ? Math.max(0, Math.min(1, e.alpha)) : 1;
    if (alpha <= 0) continue;
    effects.push({ id: e.id, set: f.set, sx: f.sx, sy: f.sy, w: f.w, h: f.h, x: px - f.ax, y: py - f.ay, cx: px, cy: py, ax: f.ax, ay: f.ay,
      blend: s.blend === 'add' ? 'add' : 'over', angle: Number.isFinite(e.angle) ? e.angle : 0, alpha });
  }
  const roofs = map.buildings.map((b) => ({ id: b.id, alpha: state.roofAlpha && b.id in state.roofAlpha ? state.roofAlpha[b.id] : (b.id === heroId ? 0 : 1) }));
  return { heroBuilding: heroId, decals, shadows, contacts, sprites: ySort(stand), raised: ySort(raised), roofs, lights: { kind: map.light, points },
    plates, bars, floats, target, aims, chips, low, stands, bubbles, mark, badges, fx: effects, marks: markShapes(state.marks, T),
    drops: drops.sort((a, b) => Number(a.item.startsWith('seal:')) - Number(b.item.startsWith('seal:'))),   // a seal is painted last: it is the find
    atmos: map.kind === 'hunt' ? atmosDraws(map, state.t || 0, view, T, { still: state.stillIdle === true, bits: state.bits, units: state.units }) : null };
}

/** The things drawn under art pixel (X, Y) in `list` (composeFrame's answer), top-most first: what stands on the art (an ambient object with its own shade, as
 *  the Hearth Chest), then the standing sprites, then the decals. A showing roof hides them. Pure. */
export function hitsUnder(list, X, Y) {
  const under = (d) => X >= d.x && X < d.x + d.w && Y >= d.y && Y < d.y + d.h;
  if (list.raised.some((d) => d.kind === 'roof' && d.alpha > 0.5 && under(d))) return [];
  return list.fx.filter((d) => d.shade && under(d)).concat(list.sprites.filter(under).reverse(), list.decals.filter(under).reverse())
    .filter((d) => d.kind !== 'wall' && d.kind !== 'stub' && d.kind !== 'door' && d.kind !== 'life')
    .map((d) => Object.assign({ id: d.id, tx: d.tx, ty: d.ty, ref: d.ref }, d.rim && /self/.test(d.rim) ? { self: true } : null));
}

/** Which hero a thing on the ground is, for its edge (src/world/hero-edges.js): its account and slot, or null when it is no hero. */
export function edgeKey(ref) {
  const p = ref && ref.player;
  return p ? (p.id || p.name) + ':' + p.slot : null;
}

/* VW-07: an HP bar's tone by how full it is. */
function barTone(pct) { return pct > 0.6 ? 'high' : pct > 0.3 ? 'mid' : 'low'; }

/**
 * The frame of a clip `age` ms in: a standing body breathes at its own pace (breath.js); looping clips cycle at their fps; a one-shot
 * (attack, hit, death, down) plays once and HOLDS its last frame.
 */
function clipFrame(book, id, anim, dir, age) {
  const s = book.sprite(id);
  const clip = s.anims && (s.anims[anim] || s.anims.idle);
  if (!clip || !clip.fps) return 0;
  const breath = clip === s.anims.idle ? breathFrame(s, age) : null;   // a body at rest
  if (breath !== null) return breath;
  const n = book.frames(id, s.anims[anim] ? anim : 'idle', dir);
  const i = Math.floor((Math.max(0, age) * clip.fps) / 1000);
  return clip.loop === false ? Math.min(n - 1, i) : i % n;
}
