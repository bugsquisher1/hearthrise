// tools/world-art/pack.mjs — deterministic shelf packing of frames into one atlas, and of a set's art onto PAGES.
//
// Identical frames (a held pose, a mirrored twin that came out the same) share one
// rect. Order is fixed (height, width, then key), the width is the smallest power of
// two from 256 whose packing is no taller than it is wide, and every rect keeps a
// 1 px transparent gutter, so a rebuild of the same frames is the same atlas.
//
// PAGES (lane/atlas-split 2026-12-06): a set whose art outgrows one ATLAS_MAX sheet (the Glade's flinches took its sheet to 4096 wide)
// spills onto more sheets, never onto a bigger one. The unit is a whole sprite or terrain: every frame of it lands on ONE page, so a
// clip never draws from two sheets and the renderer's draw entry stays one image, one rect. A set that fits one sheet is packed exactly
// as before (one page, the same atlas), so paging moves no shipped pixel of a set that does not need it.
import { createImage, blit, pixelHash } from './png.mjs';
import { ATLAS_MAX } from '../../src/data/world/art-budget.js';

const GUTTER = 1;
/* a frame's hash, once: first-fit packs the same frames many times over */
const HASHES = new WeakMap();
const hashOf = (img) => { let h = HASHES.get(img); if (!h) { h = pixelHash(img); HASHES.set(img, h); } return h; };

function shelves(items, W) {
  let x = 0, y = 0, rowH = 0;
  const at = new Map();
  for (const it of items) {
    const w = it.img.width + GUTTER, h = it.img.height + GUTTER;
    if (x + w > W) { x = 0; y += rowH; rowH = 0; }
    at.set(it.hash, [x, y]);
    x += w; rowH = Math.max(rowH, h);
  }
  return { at, height: y + rowH };
}

/* the frames' distinct drawings in pack order, and each key's drawing */
function itemsOf(frames) {
  const byHash = new Map();
  const keyHash = new Map();
  for (const f of frames) {
    const hash = hashOf(f.img);
    keyHash.set(f.key, hash);
    if (!byHash.has(hash)) byHash.set(hash, { hash, img: f.img, key: f.key });
  }
  const items = [...byHash.values()].sort((a, b) =>
    b.img.height - a.img.height || b.img.width - a.img.width || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return { items, keyHash };
}

/* the sheet's width and the shelves at it: the smallest power of two from 256 the packing is no taller than */
function layout(items) {
  let W = 0, laid = null;
  for (let w = 256; w <= ATLAS_MAX * 2; w *= 2) {
    if (items.some((it) => it.img.width + GUTTER > w)) continue;
    W = w; laid = shelves(items, w);
    if (laid.height <= w) break;
  }
  if (!laid) throw new Error(`a frame is wider than ${ATLAS_MAX * 2}px`);
  return { width: W, height: Math.ceil(laid.height / 4) * 4, laid };
}

/** frames: [{ key, img }] → { width, height, rects: Map(key → [x, y]), image } */
export function pack(frames) {
  const { items, keyHash } = itemsOf(frames);
  const { width, height, laid } = layout(items);
  const image = createImage(width, height);
  for (const it of items) { const [x, y] = laid.at.get(it.hash); blit(image, it.img, 0, 0, it.img.width, it.img.height, x, y); }
  const rects = new Map();
  for (const [key, hash] of keyHash) rects.set(key, laid.at.get(hash));
  return { width, height, rects, image };
}

/** Would `frames` pack onto one sheet no bigger than max x max? (the size alone: no image is drawn) */
export function fits(frames, max = ATLAS_MAX) {
  const { width, height } = layout(itemsOf(frames).items);
  return width <= max && height <= max;
}

/**
 * A SET'S ART ONTO PAGES. units: [{ id, frames: [{ key, img }] }] in the set's order (a sprite's or a terrain's frames, never split).
 * One sheet when everything fits it (the same atlas pack() makes); else first fit: each unit, in order, joins the first page it
 * still fits on, or opens a new one. A unit too big for any sheet alone gets a page of its own, and that page is over the limit
 * (validate.mjs [atlas-size] names it), never a silent cut.
 * @returns {{ pages: { width: number, height: number, rects: Map<string, number[]>, image: object }[], pageOf: Map<string, number> }}
 *   pageOf: unit id → its page, counted from 1 (page 1 is the set's own sheet).
 */
export function packPages(units, max = ATLAS_MAX) {
  const all = units.flatMap((u) => u.frames);
  const pageOf = new Map();
  if (fits(all, max)) {
    for (const u of units) pageOf.set(u.id, 1);
    return { pages: [pack(all)], pageOf };
  }
  const groups = [];   // [{ frames }]
  for (const u of units) {
    let at = groups.findIndex((g) => fits(g.frames.concat(u.frames), max));
    if (at < 0) { groups.push({ frames: [] }); at = groups.length - 1; }
    groups[at].frames = groups[at].frames.concat(u.frames);
    pageOf.set(u.id, at + 1);
  }
  return { pages: groups.map((g) => pack(g.frames)), pageOf };
}
