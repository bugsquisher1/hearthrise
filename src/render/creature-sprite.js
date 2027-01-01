// ════════════════════════════════════════════════════════════════════════
// src/render/creature-sprite.js — A CREATURE AS THE WORLD DRAWS IT, STANDING STILL.
//
// The Hunts window's "Who lives here" draws each creature from the SAME style-1
// art the hunting ground does (the world atlases, src/data/world/atlas-sets.js):
// its idle frame, at a whole-number scale with smoothing off (ART_DIRECTION §2;
// never a painted portrait beside style-1 art, Tyler 10-18). The frame is cropped
// to the creature's own pixels, top to its feet (the anchor row), so a line of
// them stands on one ground line at their true relative size: a rat is small, the
// Rat King is not.
//
//   creatureArt(doc, version, ids)  the art of those creatures: every first-open manifest is read (small
//                              JSON), but only the sets that carry them load their image, each
//                              once per page (the World pane holds the same decoded images):
//                              Promise<Map<id, { image, row }>>, one map that grows per call
//   drawCreature(canvas, art, id, o)  draw it; false when no set carries the sprite
// A PORTRAIT FACES THE PLAYER (Tyler 2026-10-24: "facing front though maybe?"): the idle
// frame facing south, which every unit sprite carries (35 of 43 have all eight directions,
// 7 only south, 1 the four sides), so a line of them is one consistent pose. Units in the
// World turn as they move; that is the World renderer's, not this.
// ════════════════════════════════════════════════════════════════════════
/* the sets a first open reads: no creature is in a worn set (the faction looks, fetched only with a hero who wears one) */
import { FIRST_OPEN_SETS } from '../data/world/atlas-sets.js';
import { loadAtlasManifest, loadAtlasImage } from '../world/atlas.js';
import { sheetOf } from '../data/world/art-budget.js';
import { HUNT_ART_ALIAS } from '../data/monster-art.js';

/** The direction a creature's portrait faces: front, toward the player. */
export const PORTRAIT_DIR = 's';

const ART = new Map();
/** `by` (sprite id -> row) with every aliased body added under its own id, wearing the row its alias names (monster-art.js
    HUNT_ART_ALIAS): the lineup asks by monster id, and the Ford's Ledger Wight is drawn as the kit's wight. */
export function withWorn(by, alias = HUNT_ART_ALIAS) {
  for (const [body, sprite] of Object.entries(alias)) if (!by.has(body) && by.has(sprite)) by.set(body, by.get(sprite));
  return by;
}

let rows = null;   // Promise<Map<id, { sheet, row }>>: every unit sprite with an idle clip (the first set that carries it), on its page's sheet

function unitRows(doc, version) {
  if (!rows) {
    rows = Promise.all(FIRST_OPEN_SETS.map((set) => loadAtlasManifest({ doc, version }, set).then((m) => [set, m], () => [set, null]))).then((all) => {
      const by = new Map();
      for (const [set, m] of all) {
        for (const [id, row] of Object.entries((m && m.sprites) || {})) {
          if (!by.has(id) && row.layer === 'unit' && row.anims && row.anims.idle) by.set(id, { sheet: sheetOf(set, row.page), row });
        }
      }
      return withWorn(by);
    });
  }
  return rows;
}

/* WHAT A PAGE DRAWS OF A CREATURE STANDING STILL: its idle clip, the middle of its swing and its corpse (book-iron/pictures.js POSES). Cut out of the sheet and
   kept, so the sheet itself can go (./images.js): a sheet is about 14 MB in memory, and Hunts and the Book read one or more for every ground (2026-12-31). */
const STILLS = Object.freeze({ idle: (fs) => fs, attack: (fs) => [fs[Math.floor(fs.length / 2)]], corpse: (fs) => fs.slice(0, 1) });
/** `row`'s stills on one canvas of their own: { image, row }, the row naming them where they now lie. */
export function stillsOf(doc, image, row) {
  const [w, h] = row.frame, from = [], anims = {};
  for (const [clip, pick] of Object.entries(STILLS)) {
    if (!row.anims[clip]) continue;
    const dirs = {};
    for (const [d, frames] of Object.entries(row.anims[clip].dirs)) if (frames.length) dirs[d] = pick(frames).map((at) => [(from.push(at) - 1) * w, 0]);
    anims[clip] = { ...row.anims[clip], dirs };
  }
  const c = doc.createElement('canvas'), across = Math.max(1, Math.floor(4096 / w));
  c.width = Math.min(from.length, across) * w; c.height = Math.ceil(from.length / across) * h;
  const g = c.getContext('2d'), place = (i) => [(i % across) * w, Math.floor(i / across) * h];
  from.forEach(([x, y], i) => g.drawImage(image, x, y, w, h, ...place(i), w, h));
  for (const a of Object.values(anims)) for (const [d, frames] of Object.entries(a.dirs)) a.dirs[d] = frames.map(([x]) => place(x / w));
  return { image: c, row: { ...row, anims } };
}

/** The art of creatures `ids` (sprite ids): loads only the sheets that carry them (a set's page: art-budget.js sheetOf); resolves to the shared map. */
export async function creatureArt(doc, version, ids) {
  const by = await unitRows(doc, version), want = new Map();   // sheet -> the ids to cut out of it
  for (const id of ids || []) if (!ART.has(id) && by.has(id)) { const { sheet } = by.get(id); want.set(sheet, (want.get(sheet) || new Set()).add(id)); }
  await Promise.all(Array.from(want, ([sheet, of]) => loadAtlasImage({ doc, version }, sheet).then((image) => {
    for (const id of of) if (!ART.has(id)) ART.set(id, stillsOf(doc, image, by.get(id).row));
  }, () => null)));
  return ART;
}

/** The [x, y] of the frame a portrait draws from atlas row `row`: the FIRST IDLE frame facing `dir` (PORTRAIT_DIR, south), else
    south, else null. Never a walk, swing, flinch, fall or corpse frame (tests/portrait-frame.mjs). */
export function portraitFrame(row, dir) {
  const dirs = row && row.anims && row.anims.idle && row.anims.idle.dirs;
  const at = dirs && (dirs[dir || PORTRAIT_DIR] || dirs.s);
  return at && at.length ? at[0] : null;
}

/* The opaque box of one frame, its bottom held at the anchor row (the feet): [x0, y0, x1, y1] in frame px. */
function bodyBox(doc, image, sx, sy, fw, fh, footY) {
  const tmp = doc.createElement('canvas');
  tmp.width = fw; tmp.height = fh;
  const g = tmp.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, sx, sy, fw, fh, 0, 0, fw, fh);
  const px = g.getImageData(0, 0, fw, fh).data;
  let x0 = fw, y0 = fh, x1 = -1;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
    if (px[(y * fw + x) * 4 + 3] === 0) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1, Math.max(y0, Math.min(fh - 1, footY))];
}

/**
 * Draw `id`'s idle frame facing `dir` into `canvas`, cropped to its body, at `scale` (a whole number).
 * @param {HTMLCanvasElement} canvas
 * @param {Map<string, {image: HTMLImageElement, row: object}>} art   creatureArt's answer
 * @param {string} id
 * @param {{dir?: string, scale?: number}} [o]
 * @returns {boolean} false when no set carries the sprite (the canvas is left empty)
 */
export function drawCreature(canvas, art, id, o) {
  const opt = o || {};
  const hit = art && art.get(id);
  const at = hit && portraitFrame(hit.row, opt.dir);
  if (!at) return false;
  const [fw, fh] = hit.row.frame;
  const [sx, sy] = at;
  const box = bodyBox(canvas.ownerDocument, hit.image, sx, sy, fw, fh, hit.row.anchor[1]);
  if (!box) return false;
  const scale = Math.max(1, Math.floor(opt.scale || 1));
  const w = box[2] - box[0] + 1, h = box[3] - box[1] + 1;
  /* WHOLE DEVICE PX on a scaled screen (Tyler 2026-11-16, 125 % and 150 %; src/render/device-px.js): the bitmap is k device px an
     art px, the most no bigger than `scale` CSS px, and is shown at exactly its own size, so the browser never stretches it 2.5x. */
  const view = canvas.ownerDocument && canvas.ownerDocument.defaultView;
  const dpr = view && view.devicePixelRatio > 0 ? view.devicePixelRatio : 1;
  const k = Math.max(1, Math.floor(scale * dpr + 1e-9));
  canvas.width = w * k;
  canvas.height = h * k;
  if (canvas.style) { canvas.style.width = (w * k) / dpr + 'px'; canvas.style.height = (h * k) / dpr + 'px'; }
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(hit.image, sx + box[0], sy + box[1], w, h, 0, 0, w * k, h * k);
  return true;
}
