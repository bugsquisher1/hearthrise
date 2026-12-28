// ════════════════════════════════════════════════════════════════════════
// src/world/core/map-compile.js — A MAP ROW BECOMES SOMETHING YOU CAN DRAW.
//
// A map row (src/data/world/maps/*.js) is authored as an ASCII legend plus
// objects, buildings, a patrol path, spawns, stations and exits — all on whole
// tiles, all naming sprites by their atlas-manifest id. compileMap() resolves it
// against the manifests' sprite records (class, footprint) and the material
// table into: the material grid, the collision mask (and its hash, which the
// server will freeze), the placed objects, the buildings and the point lights.
// What the rock and the buildings LOOK like is compose.js's job, because it
// depends on where the hero stands. lintMap() is the authoring contract;
// tests/world-core.mjs runs it over every shipped map.
//
// ROW SHAPE
//   id, name, kind ('hunt' | 'town' | 'home'), hunts: [hunt ids it renders]
//   outdoor (bool), light (one of LIGHT_KINDS), ground (a wang16 or fill terrain id:
//     its lower/upper materials are what the legend's characters name; null on a town
//     whose ground art is not made yet: each cell draws in its material's placeholder tone)
//   legend { char: MATERIALS id }, rows [string, …] (equal widths)
//   faces     [{ x, y, id }] a rock face drawn with a variant (an arch)
//   objects   [{ id, x, y }] whole tiles, nothing else
//   buildings [{ id, rect:[x,y,w,h], wall, floor, doors:[[x,y]], windows:[x],
//               chimney: x|null, closed?: true, roof:{ rect:[x,y,w,h], kind } }]
//             rect includes the walls; doors and windows sit on the south
//             (front) row; a `closed` building is a facade — its doors block
//             a step, so nobody walks in and it needs no inside wall kit;
//             a `painted: true` building is drawn by a painted ground (its
//             walls and floor are in the art, it has no roof): it keeps the
//             rect, doors and blocking, and needs no kit, floor or roof
//   path      [[x,y], …] corner waypoints of a CLOSED loop of straight 8-way legs
//   spawns [[x,y]], stations { name: [x,y] }, exits [{ x, y, to }], start [x,y]
//   patches   [{ terrain, rect:[x,y,w,h] }] (ground: null, or a hunting ground's look, src/data/world/ground-looks.js) a district's painted fill laid into the
//             placeholder tones (Hearth Square's paving), in its cycle from the rect's corner
//   streets   (a town) its painted ground: the streets, yards and walls core/ground-paint.js lays over the tiles (src/data/world/town/streets.js)
//   blend     { pairs: [terrain…], alias?: { material: material } } (ground: null only) the town's ground as
//             wang16 PAIRS drawn on the dual grid (compose.js groundTiles): a material with no pair stays a
//             placeholder tone; alias draws one material with another's art (cobble with flagstone);
//             rough?: { seed, pairs: [[lower, upper]], spill, bite, scale, deep } draws a natural edge ragged
//             (ground-rough.js: how an edge is drawn, never what is walkable)
//   ambient   [{ id, x, y, lift, dx? }] a looping effect the map places (the Great Hearth's fire), its
//             anchor `lift` art px above tile (x, y)'s foot row and `dx` whole art px across from its middle
//             (at most half a tile: the tile still names where it stands); it blocks nothing
//   life      [material] (optional) the surfaces that catch the light here ('water'): the compiled map's `life`
//             is those glints plus every placed sprite's smoke and sparks (core/ambient.js lifeOf); it blocks nothing
//   focus     [x,y] (optional) the tile a walked map's camera leans toward, so
//             the heart of the place stays in view wherever the hero stands
//   shows     [{ id, x, y, near: [x,y,w,h], fade }] (optional, a walked map) a SHOWPIECE: the placed
//             object `id` at (x, y) whose art the camera frames while the hero stands on the `near`
//             tiles, easing off over `fade` tiles past them (core/camera.js showAt). The compiled
//             map's shows carry `cuts` (art px under its top where the view may start instead) and the art's drawn box in art px (its visible top: the sprite's height)
//   maskHash  hash of the collision mask (maskHash below)
//   blocks    (a hunt map) what its placed sprites and buildings block, as the engine walks it: blockRuns
//             below, taken from the map's grid (the edge ships the grid alone). Written by
//             `node tools/grid-blocks.mjs --write`, held to the compiled mask by L-BLOCKS
//   grid      (optional) the art grid it is drawn on (src/data/world/art-budget.js GRIDS; the
//             base grid when absent). The compiled map carries its `T` and `grid`, and every
//             renderer reads the tile size from the map, never from a constant.
// PURE: no DOM, no window, no G.
// ════════════════════════════════════════════════════════════════════════
import { rectOf, onEdge, isCorner, sideOf, inRect } from './grid.js';
import { reachFrom } from './path.js';
import { GRIDS, gridOf } from '../../data/world/art-budget.js';
import { lifeOf } from './ambient.js';

/* 'sandbox': the look-and-walk scene of another art grid (src/data/world/sandbox.js), walked like a town with nobody else in it. */
export const MAP_KINDS = Object.freeze(['hunt', 'town', 'home', 'sandbox']);
export const LIGHT_KINDS = Object.freeze(['cellar', 'indoor', 'day']);
/** The kinds a player taps to walk in; a hunt's hero only walks its patrol loop. */
export const WALKED_KINDS = Object.freeze(['town', 'home', 'sandbox']);
/** Outdoor maps need a tree in every window this many tiles square. */
export const TREE_WINDOW = 12;

/** FNV-1a over (w, h, mask bytes) → 8 hex chars. The server freezes this. */
export function maskHash(mask, w, h) {
  let x = 0x811c9dc5;
  const eat = (b) => { x ^= b & 0xff; x = Math.imul(x, 0x01000193) >>> 0; };
  eat(w); eat(w >> 8); eat(h); eat(h >> 8);
  for (let i = 0; i < mask.length; i++) eat(mask[i]);
  return x.toString(16).padStart(8, '0');
}

/** A closed loop of corner waypoints → every cell on it, or null if a leg is not a straight 8-way run. */
export function expandPath(points) {
  if (!points || points.length < 2) return null;
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    const dx = bx - ax, dy = by - ay;
    if ((dx === 0 && dy === 0) || (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy))) return null;
    const n = Math.max(Math.abs(dx), Math.abs(dy));
    for (let k = 0; k < n; k++) out.push([ax + Math.sign(dx) * k, ay + Math.sign(dy) * k]);
  }
  return out;
}

function stepOutside(r, x, y) {
  const s = sideOf(r, x, y);
  return [x + (s.includes('e') ? 1 : s.includes('w') ? -1 : 0), y + (s.includes('s') ? 1 : s.includes('n') ? -1 : 0)];
}

/**
 * Compile a map row. Tables are injected so a guard can compile a planted row.
 * @param {object} row
 * @param {{materials: object, sprites: object, openClasses: string[], lights: object}} tables
 *   sprites: every manifest's sprite records merged by id
 */
export function compileMap(row, tables) {
  const { materials, sprites, openClasses, lights } = tables;
  const h = row.rows.length, w = row.rows[0].length;
  const ground = new Array(w * h);
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const id = row.legend[row.rows[y][x]];
      ground[y * w + x] = id;
      if (materials[id] && materials[id].solid) mask[y * w + x] = 1;
    }
  }
  const buildings = (row.buildings || []).map((b) => {
    const r = rectOf(b.rect);
    const doors = b.doors.map(([x, y]) => ({ x, y }));
    const closed = b.closed === true;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (onEdge(r, x, y) && (closed || !doors.some((d) => d.x === x && d.y === y))) mask[y * w + x] = 1;
      }
    }
    const painted = b.painted === true;
    return { id: b.id, rect: r, wall: b.wall, floor: b.floor, doors, windows: b.windows || [], chimney: b.chimney == null ? null : b.chimney,
      closed, painted, roof: painted ? null : { rect: rectOf(b.roof.rect), kind: b.roof.kind } };
  });
  /* a bridge's railings and the ends they stand on: its art is walked on, these cells of it are not */
  for (const [rx, ry, rw, rh] of row.rails || []) for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) mask[y * w + x] = 1;
  const objects = [], lit = [];
  for (const o of row.objects || []) {
    const s = sprites[o.id];
    const [fw, fh] = s.footprint;
    if (!o.open && !openClasses.includes(s.class)) for (let y = o.y; y < o.y + fh; y++) for (let x = o.x; x < o.x + fw; x++) mask[y * w + x] = 1;
    objects.push(Object.assign({ id: o.id, x: o.x, y: o.y, fw, fh, cls: s.class }, o.open ? { open: true } : null));
    if (lights[o.id]) lit.push({ x: o.x + fw / 2, y: o.y + fh / 2, radius: lights[o.id].radius, tint: lights[o.id].tint, flame: lights[o.id].flame });
  }
  const faces = {};
  for (const f of row.faces || []) faces[f.x + ',' + f.y] = f.id;
  const grid = gridOf(row.grid);
  return {
    id: row.id, name: row.name, kind: row.kind, outdoor: !!row.outdoor, light: row.light, w, h, grid, T: grid.T,
    groundTerrain: row.ground, ground, mask, maskHash: maskHash(mask, w, h), faces, objects, lights: lit, buildings,
    path: expandPath(row.path) || [], spawns: row.spawns || [], stations: row.stations || {},
    exits: row.exits || [], start: row.start, frame: row.frame ? rectOf(row.frame) : null, focus: row.focus || null,
    streets: row.streets || null, look: row.look || null,
    patches: (row.patches || []).map((p) => ({ terrain: p.terrain, rect: rectOf(p.rect) })),
    blend: row.blend ? Object.assign({ pairs: row.blend.pairs.slice(), alias: Object.assign({}, row.blend.alias || {}) },
      row.blend.rough ? { rough: row.blend.rough } : {}) : null,
    ambient: (row.ambient || []).map((a) => ({ id: a.id, x: a.x, y: a.y, lift: a.lift || 0, dx: a.dx || 0 })),
    shows: (row.shows || []).map((s) => ({ id: s.id, box: artBox(objects.find((o) => o.id === s.id && o.x === s.x && o.y === s.y), sprites, grid.T),
      near: rectOf(s.near), fade: s.fade, cuts: s.cuts || [] })),
    covers: coversOf(objects, sprites, grid.T),
    life: lifeOf(row, objects, ground, sprites, w, h, grid.T),
    overlap: bodyOverlap(w, h, objects, buildings, sprites, grid),
  };
}

/**
 * WHAT A MAP'S PROPS AND BUILDINGS BLOCK, AS THE ENGINE WALKS IT: every tile the compiled collision mask blocks on ground
 * that does not block by itself (an open material), as runs along a row, [x, y, length], by row then column. A hunt map's
 * grid carries exactly these (src/core/hunt-ground.js marks them unwalkable), so the server walks the mask the client
 * draws: a monster or a hero never stands in a shed or a fence (Tyler 2026-12-09). Canonical: one mask, one list.
 */
export function blockRuns(map, materials) {
  const out = [];
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const i = y * map.w + x;
      const m = materials[map.ground[i]];
      if (!map.mask[i] || !m || m.solid) continue;
      const last = out[out.length - 1];
      if (last && last[1] === y && last[0] + last[2] === x) last[2] += 1;
      else out.push([x, y, 1]);
    }
  }
  return out;
}

/**
 * A placed object's drawn art in art px, by the placement rule compose.js draws by (frameBox): its frame's
 * columns, from its visible top (the manifest's measured `height` over its contact row) down to that row.
 */
function artBox(o, sprites, T) {
  const s = sprites[o.id];
  const air = s.class === 'hanging' || s.class === 'flier' ? s.hover || 0 : 0;
  const foot = o.y * T + o.fh * T - 1 - air;
  return { x: o.x * T + Math.floor((o.fw * T) / 2) - s.anchor[0], y: foot - s.height, w: s.frame[0], h: s.height };
}

/** The placed things tall enough to hide a body, for the see-through (core/see-through.js): [{ i: its object's index, box: its visible art, row: its front row }]. */
function coversOf(objects, sprites, T) {
  const out = [];
  objects.forEach((o, i) => {
    const s = sprites[o.id];
    if (s && s.frame && s.anchor && s.layer !== 'decal' && s.height >= COVER_TILES * T) out.push({ i, box: artBox(o, sprites, T), row: o.y + o.fh - 1 });
  });
  return out;
}
const COVER_TILES = 2;

/** A standing unit's body, art px: this wide around its tile's centre, this tall above its contact row. */
export const BASE_BODY = Object.freeze({ w: 24, h: 38 });
/** bodyOverlap bits: something is drawn OVER a unit there / something is drawn UNDER it. */
export const OVER = 1;
const UNDER = 2;

/**
 * WHO WOULD SHARE PIXELS WITH A UNIT STANDING ON EACH TILE, from the same
 * placement rule compose.js draws by (the manifests' frame and anchor). Per
 * tile: OVER when a placed thing further south, or a roof, covers the body
 * (the unit is partly hidden behind it); UNDER when a thing on or north of its
 * row, or a building's front wall, sits behind the body (a translucent unit
 * shows it through). A building's own roof and walls do not count for a tile
 * inside it — they are lifted or seen from inside when you stand there.
 */
function bodyOverlap(w, h, objects, buildings, sprites, grid) {
  const out = new Uint8Array(w * h), boxes = [];
  const T = grid.T, BODY = { w: BASE_BODY.w * grid.scale, h: BASE_BODY.h * grid.scale };
  const rec = (id) => { const s = sprites[id]; return s && s.frame && s.anchor ? s : null; };
  for (const o of objects) {
    const s = rec(o.id);
    if (!s || s.layer === 'decal') continue;
    const air = s.class === 'hanging' || s.class === 'flier' ? s.hover || 0 : 0;
    const x = o.x * T + Math.floor((o.fw * T) / 2) - s.anchor[0], y = o.y * T + o.fh * T - 1 - s.anchor[1] - air;
    boxes.push({ x, y, w: s.frame[0], h: s.frame[1], row: o.y + o.fh - 1, over: false, home: null });
  }
  for (const b of buildings) {
    if (b.painted) continue;   // its walls are ground art, its roof is open sky: nothing stands over a unit
    const { x: x0, y: y0 } = b.rect, x1 = x0 + b.rect.w - 1, y1 = y0 + b.rect.h - 1;
    const wall = rec(b.wall + '_wall'), roof = rec(b.roof.kind);
    const wallUp = wall ? wall.anchor[1] : 59, roofH = roof ? roof.frame[1] : T;
    boxes.push({ x: x0 * T, y: y1 * T + T - 1 - wallUp, w: (x1 - x0 + 1) * T, h: wallUp + 1, row: y1, over: false, home: b.rect });
    boxes.push({ x: x0 * T, y: y0 * T - 16, w: (x1 - x0 + 1) * T, h: (y1 - y0 - 1) * T + roofH, row: Infinity, over: true, home: b.rect });
  }
  /* Box by box over the tiles its pixels can reach (a tile's body spans a few tiles), the exact test kept:
     the same bits as every tile against every box, in O(boxes x reach) (v0.2.50's 192x116 town took 30 ms
     on the frame it was entered). */
  for (const q of boxes) {
    const tx0 = Math.max(0, Math.floor((q.x - T / 2 - BODY.w / 2) / T) - 1), tx1 = Math.min(w - 1, Math.ceil((q.x + q.w - T / 2 + BODY.w / 2) / T) + 1);
    const ty0 = Math.max(0, Math.floor((q.y - T) / T) - 1), ty1 = Math.min(h - 1, Math.ceil((q.y + q.h + BODY.h) / T) + 1);
    for (let ty = ty0; ty <= ty1; ty++) {
      const foot = ty * T + T - 1, by = foot - BODY.h;
      if (q.y >= foot || q.y + q.h <= by) continue;
      for (let tx = tx0; tx <= tx1; tx++) {
        const bx = tx * T + T / 2 - BODY.w / 2;
        if (q.x >= bx + BODY.w || q.x + q.w <= bx) continue;
        if (q.home && inRect(q.home, tx, ty)) continue;
        out[ty * w + tx] |= q.over || q.row > ty ? OVER : UNDER;
      }
    }
  }
  return out;
}

const WHOLE = (v) => Number.isInteger(v);

/**
 * THE AUTHORING CONTRACT. Returns [{code, msg}]; empty means the map ships.
 *   L-ROWS  equal widths, every char in the legend, every legend id a material
 *   L-WHOLE objects are { id, x, y } on whole tiles, in bounds, a real sprite
 *   L-SPACE no two solid objects share a tile; nothing stands on rock or in a
 *           wall, except a hung sprite on a wall face (and flat art on a flat
 *           solid: a lantern sunk in the sewage)
 *   L-BUILD building rect in bounds, >= 3x3, on open ground, not overlapping
 *   L-DOOR  doors on the rect's edge (not a corner) with open ground both sides
 *   L-ROOF  the roof is exactly the building's footprint
 *   L-NORTH no solid piece on the row directly north of a south wall
 *   L-PATH  a hunt has a closed patrol loop of straight 8-way legs on open ground
 *   L-WALK  start, spawns, stations and exits stand on open ground
 *   L-REACH on a map the player walks (WALKED_KINDS), every open tile outside
 *           a closed building is reachable from start
 *   L-COVER on a walked map, the start and every station are tiles nothing is
 *           drawn over (bodyOverlap OVER): the hero stands there in plain view
 *   L-KIT   every wall piece a building can be drawn with is in an atlas: the
 *           front (wall, door, window) always; the inside view (cap, stub,
 *           end) unless the building is closed — so nothing draws as a stub
 *   L-TREES an outdoor map has a tree in every TREE_WINDOW-square window that is
 *           at least half green ground (terrain.js MATERIALS `green`)
 *   L-KIND  kind and light are known values; ground names a terrain (or is null
 *           on a town: placeholder tones until its ground art lands)
 *   L-HASH  maskHash matches the compiled mask
 *   L-BLOCKS a hunt map's blocks are its blockRuns, so the engine walks the mask drawn here; a map of
 *           another kind carries none (the training yard's dummy is the prop it stands on)
 *   L-GRID  the grid is a GRIDS row; a map on another grid than the base one draws
 *           nothing the engine still measures in base art px: no rock faces, no
 *           wall-kit buildings (painted ones only), no cellar light, no hunts
 *   L-SHOW  a showpiece is on a walked map, names a placed object whose art has a
 *           measured height, frames from whole near tiles inside the map, and
 *           eases off over a whole number of tiles
 */
export function lintMap(row, tables) {
  const out = [];
  const bad = (code, msg) => out.push({ code, msg: row.id + ': ' + msg });
  const { materials, sprites, openClasses, treeClasses, terrains } = tables;
  if (!MAP_KINDS.includes(row.kind)) bad('L-KIND', 'kind "' + row.kind + '" is not one of ' + MAP_KINDS.join('/'));
  if (!LIGHT_KINDS.includes(row.light)) bad('L-KIND', 'light "' + row.light + '" is not one of ' + LIGHT_KINDS.join('/'));
  /* ground: null is a town whose ground art is not made yet: every cell draws in its material's placeholder tone */
  if (row.ground === null) { if (row.kind !== 'town') bad('L-KIND', 'only a town may draw its ground in placeholder tones (ground: null)'); }
  else if (terrains && !terrains[row.ground]) bad('L-KIND', 'ground "' + row.ground + '" is not a terrain in any atlas');
  if (row.grid != null && !GRIDS[row.grid]) bad('L-GRID', 'grid "' + row.grid + '" is not one of ' + Object.keys(GRIDS).join('/'));
  if (gridOf(row.grid) !== GRIDS.base) {
    if ((row.faces || []).length) bad('L-GRID', 'a map on the ' + row.grid + ' grid has rock faces (their wall height is base art px)');
    if ((row.buildings || []).some((b) => b.painted !== true)) bad('L-GRID', 'a map on the ' + row.grid + ' grid has a wall-kit building (painted ones only)');
    if (row.light === 'cellar') bad('L-GRID', 'a map on the ' + row.grid + ' grid has the cellar light (the hero lamp is base art px)');
    if ((row.hunts || []).length) bad('L-GRID', 'a map on the ' + row.grid + ' grid renders a hunt (the hunt scenes are drawn on the base grid)');
  }
  const rows = row.rows || [];
  if (!rows.length || rows.some((r) => r.length !== rows[0].length)) { bad('L-ROWS', 'rows are empty or ragged'); return out; }
  for (const [ch, id] of Object.entries(row.legend || {})) if (!materials[id]) bad('L-ROWS', 'legend "' + ch + '" names unknown material "' + id + '"');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (!(ch in row.legend)) bad('L-ROWS', 'char "' + ch + '" at ' + x + ',' + y + ' is not in the legend'); }));
  if (out.length) return out;
  const h = rows.length, w = rows[0].length;
  const inside = (x, y) => WHOLE(x) && WHOLE(y) && x >= 0 && y >= 0 && x < w && y < h;
  for (const b of row.buildings || []) {
    if (!Array.isArray(b.rect) || b.rect.length !== 4 || !b.rect.every(WHOLE)) { bad('L-WHOLE', 'building ' + b.id + ' rect is not four whole numbers'); return out; }
    if (b.painted !== true && (!b.roof || !Array.isArray(b.roof.rect) || b.roof.rect.join() !== b.rect.join())) bad('L-ROOF', 'building ' + b.id + ' roof ' + JSON.stringify(b.roof && b.roof.rect) + ' is not its footprint ' + JSON.stringify(b.rect));
  }
  for (const o of row.objects || []) {
    const extra = Object.keys(o).filter((k) => k !== 'id' && k !== 'x' && k !== 'y' && !(k === 'open' && o.open === true && sprites[o.id] && treeClasses.includes(sprites[o.id].class)));   // only a tree may stand open
    if (extra.length) bad('L-WHOLE', 'object ' + o.id + ' carries ' + extra.join(',') + ': placement is whole tiles only');
    if (!sprites[o.id]) { bad('L-WHOLE', 'object ' + o.id + ' is not a sprite in any atlas'); continue; }
    const [fw, fh] = sprites[o.id].footprint;
    if (!inside(o.x, o.y) || !inside(o.x + fw - 1, o.y + fh - 1)) bad('L-WHOLE', 'object ' + o.id + ' at ' + o.x + ',' + o.y + ' is not on whole tiles inside the map');
  }
  for (const s of row.shows || []) {
    const at = 'showpiece ' + s.id + ' at ' + s.x + ',' + s.y;
    if (!WALKED_KINDS.includes(row.kind)) bad('L-SHOW', at + ': only a walked map frames a showpiece (a hunt is framed on its hero)');
    if (!(row.objects || []).some((o) => o.id === s.id && o.x === s.x && o.y === s.y)) bad('L-SHOW', at + ' is not a placed object');
    else if (!(sprites[s.id].frame && sprites[s.id].anchor && sprites[s.id].height > 0)) bad('L-SHOW', at + ': its art has no measured height');
    const n = s.near;
    if (!Array.isArray(n) || n.length !== 4 || !n.every(WHOLE) || n[2] < 1 || n[3] < 1 || !inside(n[0], n[1]) || !inside(n[0] + n[2] - 1, n[1] + n[3] - 1)) bad('L-SHOW', at + ': near ' + JSON.stringify(n) + ' is not whole tiles inside the map');
    if (!WHOLE(s.fade) || s.fade < 0) bad('L-SHOW', at + ': fade ' + s.fade + ' is not a whole number of tiles');
  }
  if (out.length) return out;
  const map = compileMap(row, tables);
  const open = (x, y) => inside(x, y) && map.mask[y * w + x] === 0;
  const solidAt = (x, y) => { const m = materials[map.ground[y * w + x]]; return !!(m && m.solid); };
  const B = map.buildings;
  const wallFace = (x, y) => (solidAt(x, y) && inside(x, y + 1) && !solidAt(x, y + 1))
    || B.some((b) => onEdge(b.rect, x, y) && (y === b.rect.y || y === b.rect.y + b.rect.h - 1));
  B.forEach((b, i) => {
    const r = b.rect;
    if (r.w < 3 || r.h < 3 || !inside(r.x, r.y) || !inside(r.x + r.w - 1, r.y + r.h - 1)) bad('L-BUILD', 'building ' + b.id + ' is smaller than 3x3 or leaves the map');
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (inside(x, y) && solidAt(x, y)) bad('L-BUILD', 'building ' + b.id + ' stands on solid ' + map.ground[y * w + x] + ' at ' + x + ',' + y);
    }
    B.slice(i + 1).forEach((o) => {
      const q = o.rect;
      if (r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h) bad('L-BUILD', 'buildings ' + b.id + ' and ' + o.id + ' overlap');
    });
    if (!b.doors.length) bad('L-DOOR', 'building ' + b.id + ' has no door');
    for (const d of b.doors) {
      if (!onEdge(r, d.x, d.y) || isCorner(r, d.x, d.y)) { bad('L-DOOR', 'building ' + b.id + ' door ' + d.x + ',' + d.y + ' is not on an edge'); continue; }
      const [ox, oy] = stepOutside(r, d.x, d.y);
      const [ix, iy] = [2 * d.x - ox, 2 * d.y - oy];
      if (!open(ox, oy) || !open(ix, iy)) bad('L-DOOR', 'building ' + b.id + ' door ' + d.x + ',' + d.y + ' does not open onto walkable ground on both sides');
    }
  });
  const taken = new Map();
  for (const o of map.objects) {
    const hung = o.cls === 'hanging';
    const solid = !openClasses.includes(o.cls) && o.open !== true;
    for (let y = o.y; y < o.y + o.fh; y++) for (let x = o.x; x < o.x + o.fw; x++) {
      const k = x + ',' + y;
      if (solid) { if (taken.has(k)) bad('L-SPACE', o.id + ' and ' + taken.get(k) + ' share tile ' + k); taken.set(k, o.id); }
      if (hung && wallFace(x, y)) continue;
      /* flat art may lie on a flat solid (a lantern sunk in the sewage channel); nothing stands on rock */
      const flatOnFlat = !solid && !!(materials[map.ground[y * w + x]] || {}).flat;
      /* a house or a tree may stand in a painted wood, which is trees already: nothing smaller, and nowhere else */
      const inWood = ['building', 'tree', 'crown'].includes(o.cls) && !!(materials[map.ground[y * w + x]] || {}).trees;
      if (solidAt(x, y) && !flatOnFlat && !inWood) bad('L-SPACE', o.id + ' stands on solid ground at ' + k);
      if (B.some((b) => onEdge(b.rect, x, y))) bad('L-SPACE', o.id + ' stands in a wall at ' + k);
    }
    if (solid && !treeClasses.includes(o.cls)) {
      for (const b of B) {
        const southRow = b.rect.y + b.rect.h - 1;
        if (o.y + o.fh - 1 === southRow - 1 && o.x > b.rect.x && o.x < b.rect.x + b.rect.w - 1) bad('L-NORTH', o.id + ' at ' + o.x + ',' + o.y + ' stands directly north of ' + b.id + '\'s south wall');
      }
    }
  }
  if (row.kind === 'hunt') {
    const cells = expandPath(row.path);
    if (!cells) bad('L-PATH', 'the patrol path is missing, open or has a leg that is not a straight 8-way run');
    else cells.filter(([x, y]) => !open(x, y)).forEach(([x, y]) => bad('L-PATH', 'the patrol path crosses a blocked tile at ' + x + ',' + y));
  }
  if (row.focus && !inside(row.focus[0], row.focus[1])) bad('L-WHOLE', 'focus ' + JSON.stringify(row.focus) + ' is not a whole tile inside the map');
  for (const p of row.patches || []) {
    const r = p.rect || [];
    if (row.ground !== null && !row.look) bad('L-KIND', 'a patch on a map with a ground terrain (patches lay art into a placeholder-tone town)');
    if (terrains && !terrains[p.terrain]) bad('L-KIND', 'patch ground "' + p.terrain + '" is not a terrain in any atlas');
    if (r.length !== 4 || !inside(r[0], r[1]) || !inside(r[0] + r[2] - 1, r[1] + r[3] - 1)) bad('L-WHOLE', 'patch ' + p.terrain + ' ' + JSON.stringify(r) + ' is not whole tiles inside the map');
  }
  if (row.blend) {
    if (row.ground !== null) bad('L-KIND', 'a blend on a map with a ground terrain (a blend draws a placeholder-tone town)');
    for (const id of row.blend.pairs || []) if (terrains && !(terrains[id] && terrains[id].kind === 'wang16')) bad('L-KIND', 'blend pair "' + id + '" is not a wang16 terrain in any atlas');
  }
  for (const a of row.ambient || []) {
    if (!sprites[a.id] || !inside(a.x, a.y) || !(a.lift == null || WHOLE(a.lift)) || !(a.dx == null || (WHOLE(a.dx) && Math.abs(a.dx) <= gridOf(row.grid).T / 2)))
      bad('L-WHOLE', 'ambient ' + a.id + ' at ' + a.x + ',' + a.y + ' is not a sprite on a whole tile with a whole-px lift and at most half a tile across');
  }
  const spots = [['start', row.start]].concat((row.spawns || []).map((s) => ['spawn', s]),
    Object.entries(row.stations || {}), (row.exits || []).map((e) => ['exit to ' + e.to, [e.x, e.y]]));
  for (const [what, at] of spots) if (!at || !open(at[0], at[1])) bad('L-WALK', what + ' ' + JSON.stringify(at) + ' is not on walkable ground');
  if (WALKED_KINDS.includes(row.kind)) {
    for (const [what, at] of [['start', row.start]].concat(Object.entries(row.stations || {}))) {
      if (at && inside(at[0], at[1]) && map.overlap[at[1] * w + at[0]] & OVER) bad('L-COVER', what + ' ' + JSON.stringify(at) + ' is drawn behind a placed thing or a roof; the hero standing there would be hidden');
    }
    const reached = reachFrom(map.mask, w, h, row.start);
    const facade = (x, y) => B.some((b) => b.closed && inRect(b.rect, x, y));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (open(x, y) && !reached[y * w + x] && !facade(x, y)) { bad('L-REACH', 'open tile ' + x + ',' + y + ' cannot be reached from the start'); y = h; break; }
    }
  }
  for (const b of B) {
    if (b.painted) continue;
    const kit = ['_wall', '_wall_door'].concat(b.windows.length ? ['_wall_window'] : [], b.closed ? [] : ['_cap', '_stub', '_end']);
    for (const k of kit) if (!sprites[b.wall + k]) bad('L-KIT', 'building ' + b.id + ' needs ' + b.wall + k + (b.closed ? '' : ' (it can be walked into)') + ', which no atlas carries');
  }
  if (row.outdoor) {
    const trees = map.objects.filter((o) => treeClasses.includes(o.cls));
    /* a painted wood (a material marked `trees`) stands for the trees of any window it reaches */
    const woodIn = (wx, wy, ww, wh) => {
      for (let y = wy; y < wy + wh; y++) for (let x = wx; x < wx + ww; x++) if ((materials[map.ground[y * w + x]] || {}).trees) return true;
      return false;
    };
    const ww = Math.min(TREE_WINDOW, w), wh = Math.min(TREE_WINDOW, h);
    /* green cells per window, from a summed-area table: only a window mostly of green ground (a meadow,
       not the sea, a cliff, a paved square or building footprints) asks for a tree */
    const sum = new Int32Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const g = (materials[map.ground[y * w + x]] || {}).green ? 1 : 0;
      sum[(y + 1) * (w + 1) + x + 1] = g + sum[y * (w + 1) + x + 1] + sum[(y + 1) * (w + 1) + x] - sum[y * (w + 1) + x];
    }
    const greenIn = (x, y) => sum[(y + wh) * (w + 1) + x + ww] - sum[y * (w + 1) + x + ww] - sum[(y + wh) * (w + 1) + x] + sum[y * (w + 1) + x];
    for (let wy = 0; wy + wh <= h; wy++) for (let wx = 0; wx + ww <= w; wx++) {
      if (2 * greenIn(wx, wy) < ww * wh) continue;
      if (!trees.some((t) => t.x >= wx && t.x < wx + ww && t.y >= wy && t.y < wy + wh) && !woodIn(wx, wy, ww, wh)) {
        bad('L-TREES', 'no tree in the ' + ww + 'x' + wh + ' window at ' + wx + ',' + wy); wy = h; break;
      }
    }
  }
  if (row.maskHash !== map.maskHash) bad('L-HASH', 'maskHash "' + row.maskHash + '" but the mask hashes to "' + map.maskHash + '" — what blocks a step changed');
  if (row.kind === 'hunt') {
    const tiles = (runs) => new Set((runs || []).flatMap(([x, y, n]) => Array.from({ length: n }, (_, i) => (x + i) + ',' + y)));
    const want = blockRuns(map, materials), have = tiles(row.blocks), need = tiles(want);
    const by = (k) => { const [x, y] = k.split(',').map(Number); const o = map.objects.find((q) => x >= q.x && x < q.x + q.fw && y >= q.y && y < q.y + q.fh); return o ? ' (' + o.id + ')' : ''; };
    const missing = [...need].filter((k) => !have.has(k)), extra = [...have].filter((k) => !need.has(k));
    if (missing.length || extra.length || JSON.stringify(row.blocks || []) !== JSON.stringify(want)) {
      bad('L-BLOCKS', 'the grid\'s blocks are not what its props block, so the engine walks another map'
        + (missing.length ? ': ' + missing.length + ' tile(s) missing, first ' + missing[0] + by(missing[0]) : '')
        + (extra.length ? ': ' + extra.length + ' tile(s) no prop blocks, first ' + extra[0] : '')
        + '. Run node tools/grid-blocks.mjs --write');
    }
  } else if (row.blocks && row.blocks.length) bad('L-BLOCKS', 'a ' + row.kind + ' map carries blocks: the engine walks its terrain alone');
  return out;
}
