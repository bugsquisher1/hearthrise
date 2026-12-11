// ════════════════════════════════════════════════════════════════════════
// src/render/world-type.js — THE WORLD'S LETTERS, DRAWN AS ITS ART IS (visual program #5, type; lane/visual-type 2026-12-10).
//
// The faces are src/data/world/world-type.js. A line is laid out once at ART resolution (one glyph pixel = one art px), ringed
// with a one-art-px dark outline (8 neighbours: the ring closes round every corner, as the sprites' outline does), painted in
// two token colours the caller names, kept, and copied to the screen in ONE nearest-neighbour drawImage at a WHOLE zoom: the
// World's own z, so a name is exactly as crisp and as large as the art under it at every zoom and display scale (ART_DIRECTION
// §2, §7). No smoothing, no fractional scale, no colour of its own (tokens.css --world-plate-*, --world-float-*).
//
//   typeCovers(text, face)   every character is in the face (a space always is): false means draw that text the old way
//   typeWidth(text, face)    the drawn width in art px, the ring included; typeHeight(face) the drawn height
//   typeScale(z, dpr, face)  the whole scale to draw at: the World's zoom, raised until a line stands TYPE_FLOOR_PX CSS px
//                            tall (the §10 text floor; at the x1 town zoom a 9-row line would stand 9 px)
//   typeRaster(text, face)   { w, h, px }: px[y * w + x] is 0 clear, 1 ink, 2 ring. Pure: the specimen and the tests read it
//   createWorldType({ doc })   { covers, width, height, draw(ctx, text, x, y, { face, fill, line, z, align, base }) }: draw
//                            returns the box it painted in the context's px ({ l, t, r, b }) or null when not covered; no
//                            `line`, no ring (a word on a filled badge)
//
// Drawn by the World's canvas (src/world/render/canvas-backend.js overlay: names and titles, floats, the bleed badge, bubbles,
// any text a face does not cover keeping its old fillText) and by the hero preview (src/app/hero-create.js: the name typed).
// ════════════════════════════════════════════════════════════════════════
import { WORLD_TYPE } from '../data/world/world-type.js';

const RING = WORLD_TYPE.outline;
const compiled = new Map();   // face name -> { rows, track, space, map: char -> { w, bits } }

/** A face, its glyphs turned to bits once. Unknown face: null. */
function faceOf(name) {
  if (compiled.has(name)) return compiled.get(name);
  const f = WORLD_TYPE.faces[name];
  if (!f) return null;
  const map = new Map();
  for (const [ch, spec] of Object.entries(f.glyphs)) {
    const rows = spec.split(' ');
    const w = rows[0].length;
    const bits = new Uint8Array(w * f.rows);
    rows.forEach((row, y) => { for (let x = 0; x < w; x++) if (row[x] === '#') bits[y * w + x] = 1; });
    map.set(ch, { w, bits });
  }
  const c = { rows: f.rows, track: f.track, space: f.space, map };
  compiled.set(name, c);
  return c;
}

/** Every character of `text` is in `face` (a space always is); an empty text and an unknown face are not covered. */
export function typeCovers(text, face = 'plate') {
  const f = faceOf(face);
  if (!f || !text) return false;
  for (const ch of String(text)) if (ch !== ' ' && !f.map.has(ch)) return false;
  return true;
}

/* the line's glyphs and where each starts, art px from the ink's left edge; `ink` the inked width */
function layout(text, f) {
  const at = [];
  let x = 0;
  for (const ch of String(text)) {
    if (ch === ' ') { x += f.space + f.track; continue; }
    const g = f.map.get(ch);
    at.push([g, x]);
    x += g.w + f.track;
  }
  return { at, ink: Math.max(0, x - f.track) };
}

/** The drawn width of `text` in art px, the ring included (0 when not covered). */
export function typeWidth(text, face = 'plate') {
  if (!typeCovers(text, face)) return 0;
  return layout(text, faceOf(face)).ink + 2 * RING;
}

/** The drawn height of a line of `face` in art px, the ring included: every line of a face is one height, so lines share a baseline. */
export function typeHeight(face = 'plate') {
  const f = faceOf(face);
  return f ? f.rows + 2 * RING : 0;
}

/** The least a line of the World's type stands, CSS px, its ring left out (ART_DIRECTION §10: text at least 12 px). */
export const TYPE_FLOOR_PX = 12;

/** The whole scale a line of `face` is drawn at over art drawn at `z` device px per art px: `z` itself, or the least whole
    scale at which the face's rows stand TYPE_FLOOR_PX CSS px on a display of `dpr` device px per CSS px. Pure. */
export function typeScale(z, dpr = 1, face = 'plate') {
  const f = faceOf(face);
  const least = f ? Math.ceil((TYPE_FLOOR_PX * (dpr > 0 ? dpr : 1)) / f.rows) : 1;
  return Math.max(1, Math.round(Number(z) || 1), least);
}

/** The line as pixels: { w, h, px } with px[y * w + x] 0 clear, 1 ink, 2 ring (8 neighbours of ink). Null when not covered. */
export function typeRaster(text, face = 'plate') {
  if (!typeCovers(text, face)) return null;
  const f = faceOf(face);
  const { at, ink } = layout(text, f);
  const w = ink + 2 * RING, h = f.rows + 2 * RING;
  const px = new Uint8Array(w * h);
  for (const [g, x0] of at) {
    for (let y = 0; y < f.rows; y++) for (let x = 0; x < g.w; x++) if (g.bits[y * g.w + x]) px[(y + RING) * w + x0 + x + RING] = 1;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[y * w + x]) continue;
      let near = false;
      for (let dy = -RING; dy <= RING && !near; dy++) {
        for (let dx = -RING; dx <= RING; dx++) {
          const yy = y + dy, xx = x + dx;
          if (yy >= 0 && yy < h && xx >= 0 && xx < w && px[yy * w + xx] === 1) { near = true; break; }
        }
      }
      if (near) px[y * w + x] = 2;
    }
  }
  return { w, h, px };
}

/* paint a raster's ring and ink as runs of whole pixels, in the two colours given (no `line`: the ring stays clear) */
function paint(g, r, fill, line) {
  for (const [v, colour] of [[2, line], [1, fill]]) {
    if (!colour) continue;
    g.fillStyle = colour;
    for (let y = 0; y < r.h; y++) {
      let x = 0;
      while (x < r.w) {
        if (r.px[y * r.w + x] !== v) { x++; continue; }
        const x0 = x;
        while (x < r.w && r.px[y * r.w + x] === v) x++;
        g.fillRect(x0, y, x - x0, 1);
      }
    }
  }
}

/**
 * The drawer a view keeps: lines painted once (kept, newest last, the oldest let go past `keep`) and copied at a whole zoom, never
 * under the floor: every scale it lays out or draws at is typeScale(z, dpr, face), so no caller can print a word under 12 px.
 * @param {{doc: Document, keep?: number, dpr?: number | (() => number)}} o  dpr: the context's px per CSS px, now (a canvas
 *   can move to another display); 1 when not given
 */
export function createWorldType({ doc, keep = 256, dpr = 1 }) {
  const dprNow = () => (typeof dpr === 'function' ? dpr() : dpr);
  const kept = new Map();   // face|fill|line|text -> canvas at art size
  function lineOf(text, face, fill, line) {
    const k = face + '|' + fill + '|' + (line || '') + '|' + text;
    let c = kept.get(k);
    if (c) { kept.delete(k); kept.set(k, c); return c; }
    const r = typeRaster(text, face);
    if (!r) return null;
    c = doc.createElement('canvas');
    c.width = r.w;
    c.height = r.h;
    paint(c.getContext('2d'), r, fill, line);
    kept.set(k, c);
    if (kept.size > keep) kept.delete(kept.keys().next().value);
    return c;
  }
  return {
    covers: typeCovers,
    width: typeWidth,
    height: typeHeight,
    /** The whole scale `face` is drawn at over art at `z` px per art px: what draw uses, for laying lines out. */
    scale: (face, z) => typeScale(z, dprNow(), face),
    /** `text` at (x, y) in the context's px: `align` left | center | right of x, `base` top | middle | bottom at y, each art px
        scale(face, z) whole px of the context (`z` the World's zoom). Returns the box painted, or null (not covered: draw it
        another way). `fill` and `line` are token colours.
        @param {CanvasRenderingContext2D} ctx  @param {string} text  @param {number} x  @param {number} y
        @param {{face?: string, fill?: string, line?: string, z?: number, align?: string, base?: string}} [o] */
    draw(ctx, text, x, y, { face = 'plate', fill, line, z = 1, align = 'center', base = 'bottom' } = {}) {
      const c = lineOf(String(text), face, fill, line);
      if (!c) return null;
      const k = typeScale(z, dprNow(), face);
      const w = c.width * k, h = c.height * k;
      const l = Math.round(align === 'left' ? x : align === 'right' ? x - w : x - w / 2);
      const t = Math.round(base === 'top' ? y : base === 'middle' ? y - h / 2 : y - h);
      const smooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(c, l, t, w, h);
      ctx.imageSmoothingEnabled = smooth;
      return { l, t, r: l + w, b: t + h };
    },
  };
}
