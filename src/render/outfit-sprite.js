// ════════════════════════════════════════════════════════════════════════
// src/render/outfit-sprite.js — AN OUTFIT DRAWN AT A WHOLE-NUMBER SCALE.
//
// The Character window's portrait and outfit preview draw the hero's style-1
// outfit sprite (a hero set: src/data/world/atlas-sets.js HERO_SETS, `heroes`
// and, since it is full, `factionwear`, a worn set fetched only for a sprite
// drawn from it; the same art the World draws) into a
// canvas at an integer scale with smoothing off (ART_DIRECTION §2). A facing
// is one of the art budget's FACINGS; the frame is the idle clip's.
//
// DYES: an outfit recolours only when its sprite has a mask in its set's mask set
// (`<sprite>_mask` in `hunt-masks` or `factionwear-masks`, region BASE_REGIONS[i] keyed MASK_COLOURS[i],
// src/data/outfits.js). The recolour is the World's own
// (src/world/hero-dye.js recolourPixels): a try-on shows exactly what a save will draw.
// ════════════════════════════════════════════════════════════════════════
import { loadAtlasSet } from '../world/atlas.js';
import { recolourPixels, loadMasks } from '../world/hero-dye.js';
import { heroSetsFor } from '../data/world/atlas-sets.js';
import { BASE_REGIONS, DYE_COUNT } from '../data/outfits.js';

/* every hero set asked for on this page: hero set -> Promise<{ manifest, image }> */
const ART = new Map();

/* THE FIGURE: the part of a 64 px hero frame a portrait shows, [x, y, w, h]: the whole width and every row down to the feet (row 58). A hat, a blade
   or a pair of wings reaches any of them (Tyler, 2026-12-27, a Santa with no head), so nothing is left out: a window's own stylesheet gives the
   figure its room. A portrait is the still, never a breath. tests/art-in-frames.mjs holds the windows to it. */
export const FIGURE = Object.freeze([0, 0, 64, 60]);

/* THE BODY'S BOX: nearly every look's idle, in every facing, stands inside it, and a window's niche is measured for it. tests/character-window.mjs CW-10. */
export const FIGURE_BODY = Object.freeze([13, 15, 42, 45]);

/* THE WIDE LOOKS, which reach past that box: wings, a blade over the head, a bow or an axe held out, a Christmas hat. A portrait of one says so
   (data-wide) and a tight niche draws it a size smaller, whole. CW-10 refuses a look missing here and a listed one that no longer overflows. */
export const FIGURE_WIDE = Object.freeze(['outfit_roost_drakehide', 'outfit_frost_reaver_twohand', 'outfit_frost_reaver_bow', 'outfit_mosslight_stalker_bow', 'outfit_pyre_sworn_twohand',
  'outfit_reaper', 'outfit_javelin', 'outfit_barrow_king_scythe', 'outfit_pyre_sworn_scythe', 'outfit_mosslight_stalker_scythe',
  ...['santa', 'krampus', 'snowman'].flatMap((k) => ['', '_twohand', '_bow', '_staff', '_javelin', '_scythe', '_grimoire'].map((v) => 'outfit_' + k + v))]);

/** The hero sets drawing `sprites` takes (src/data/world/atlas-sets.js heroSetsFor: every set a first open has, and a worn set, the
    faction looks', only for a sprite drawn from it), each loaded once a page: Promise<{ sets: [{manifest, image}] }>, the sets that loaded
    (a sprite in a set that failed draws nothing); rejects when none loads. */
export function outfitArt(doc, version, sprites) {
  return Promise.allSettled(heroSetsFor(sprites).map((set) => {
    if (!ART.has(set)) {
      const p = loadAtlasSet({ doc, version }, set);
      ART.set(set, p);
      /* a set that failed is asked for again next time; the sets that came draw now */
      p.catch(() => { if (ART.get(set) === p) ART.delete(set); });
    }
    return ART.get(set);
  })).then((all) => {
    /* each result narrowed by its status: the sets that came, and why the others did not */
    const sets = [], why = [];
    for (const r of all) { if (r.status === 'fulfilled') sets.push(r.value); else why.push(r.reason); }
    if (!sets.length) throw why[0] || new Error('no hero set loaded');
    return { sets };
  });
}

/** The masks dyeing `sprites`, each set loaded once on first need: Promise<{ sets: [{manifest, image}] }> (rejects when none loads: the
    outfit draws as it is). (doc, version, sprites) */
export const outfitMasks = loadMasks;

/* the sets of an art or masks answer: { sets } (outfitArt, loadMasks), or one atlas { manifest, image } */
const setsOf = (a) => (!a ? [] : Array.isArray(a.sets) ? a.sets : [a]);

/**
 * Draw one idle frame of `sprite` facing `dir` into `canvas` at `scale` (a whole number).
 * @param {HTMLCanvasElement} canvas
 * @param {{sets: {manifest: object, image: HTMLImageElement}[]}|{manifest: object, image: HTMLImageElement}} art  outfitArt's answer (or one atlas)
 * @param {string} sprite
 * @param {{dir?: string, scale?: number, dyes?: (string|null)[], masks?: object|null, crop?: readonly number[], frame?: number, glow?: {tier: string, art: object}|null}} [o]
 *   dyes: per BASE_REGIONS index, a colour or null; masks: outfitMasks' answer, when it has landed;
 *   glow: { tier, art } (src/world/weapon-glow.js), the weapon glow at its brightest, drawn once its art has landed;
 *   crop: [x, y, w, h] of the frame to draw (FIGURE for a portrait), else the whole frame; frame: which idle frame of a whole frame, the first when not said (a crop is the still)
 * @returns {boolean} false when the sprite or facing is not in the art set
 */
export function drawOutfit(canvas, art, sprite, o) {
  const opt = o || {};
  const set = setsOf(art).find((a) => a && a.manifest && a.manifest.sprites && a.manifest.sprites[sprite]);
  const row = set ? set.manifest.sprites[sprite] : null;
  const idle = row && row.anims && row.anims.idle;
  const dir = opt.dir || 's';
  const at = idle && idle.dirs && (idle.dirs[dir] || idle.dirs.s);
  if (!at || !at.length) return false;
  if (opt.crop === FIGURE) canvas.toggleAttribute('data-wide', FIGURE_WIDE.includes(sprite));
  const scale = Math.max(1, Math.floor(opt.scale || 1));
  const [fw, fh] = row.frame;
  const f = Number.isInteger(opt.frame) && opt.frame > 0 && !opt.crop ? opt.frame : 0;
  const [sx, sy] = at[f % at.length];
  const [cx, cy, cw, ch] = Array.isArray(opt.crop) && opt.crop.length === 4 ? opt.crop : [0, 0, fw, fh];
  if (canvas.width !== cw * scale) canvas.width = cw * scale;
  if (canvas.height !== ch * scale) canvas.height = ch * scale;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const dyes = Array.isArray(opt.dyes) ? opt.dyes : [];
  /* the mask set that masks this sprite (each hero set has its own) */
  const masks = dyes.some(Boolean) ? setsOf(opt.masks).find((a) => a && a.manifest && a.manifest.sprites && a.manifest.sprites[sprite + '_mask']) || null : null;
  const maskRow = masks ? masks.manifest.sprites[sprite + '_mask'] : null;
  const mAt = maskRow && maskRow.anims && maskRow.anims.idle && (maskRow.anims.idle.dirs[dir] || maskRow.anims.idle.dirs.s);
  const lit = () => {
    const ring = opt.glow ? opt.glow.art.ring(sprite, row, set.image, sx, sy, fw, fh, { tier: opt.glow.tier, phase: 1 }) : null;
    if (ring) g.drawImage(ring, cx, cy, cw, ch, 0, 0, cw * scale, ch * scale);
    return true;
  };
  if (!mAt) { g.drawImage(set.image, sx + cx, sy + cy, cw, ch, 0, 0, cw * scale, ch * scale); return lit(); }
  /* Recolour at art size, then scale the result up by whole pixels. */
  const doc = canvas.ownerDocument;
  const tmp = doc.createElement('canvas');
  tmp.width = fw; tmp.height = fh;
  const t = tmp.getContext('2d', { willReadFrequently: true });
  t.drawImage(set.image, sx, sy, fw, fh, 0, 0, fw, fh);
  const pix = t.getImageData(0, 0, fw, fh);
  t.clearRect(0, 0, fw, fh);
  const [mx, my] = mAt[f % mAt.length];
  t.drawImage(masks.image, mx, my, fw, fh, 0, 0, fw, fh);
  const mask = t.getImageData(0, 0, fw, fh).data;
  recolourPixels(pix.data, mask, dyes);
  t.putImageData(pix, 0, 0);
  g.drawImage(tmp, cx, cy, cw, ch, 0, 0, cw * scale, ch * scale);
  return lit();
}

/**
 * A BLANK FIGURE: one idle frame of `sprite` as a flat silhouette in `fill`, its weapon's pixels cut away (`cut`: the weapon key set, an
 * atlas { manifest, image } holding `<sprite>_weapon`, or null to cut nothing). The create step's body before a pick (designer re-read
 * 2026-12-11: a sword and shield stood there before the player picked anything). (canvas, art, sprite, { dir, scale, fill, alpha, cut })
 * @returns {boolean} false when the sprite or facing is not in the art set
 */
export function drawFigure(canvas, art, sprite, o) {
  const opt = o || {};
  if (!drawOutfit(canvas, art, sprite, { dir: opt.dir, scale: opt.scale })) return false;
  const g = canvas.getContext('2d');
  const dir = opt.dir || 's';
  const cut = setsOf(opt.cut).find((a) => a && a.manifest && a.manifest.sprites && a.manifest.sprites[sprite + '_weapon']) || null;
  const key = cut && cut.manifest.sprites[sprite + '_weapon'];
  const kAt = key && key.anims && key.anims.idle && (key.anims.idle.dirs[dir] || key.anims.idle.dirs.s);
  g.save();
  if (kAt && kAt.length) {
    const [kw, kh] = key.frame;
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(cut.image, kAt[0][0], kAt[0][1], kw, kh, 0, 0, canvas.width, canvas.height);
  }
  g.globalCompositeOperation = 'source-in';
  g.globalAlpha = Number.isFinite(opt.alpha) ? opt.alpha : 1;
  if (opt.fill) g.fillStyle = opt.fill;   // a token's value, read by the caller
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.restore();
  return true;
}

/** Where the sprite's head stands in its frame, art px { cx, top }, as the World reads it for a name plate (world/core/compose.js head);
    null before its set has landed. With `doc`, `top` is THE HEAD'S OWN TOP: the art's stated height is its tallest pixel, and an ax raised over the
    shoulder is taller than the helmet (five looks showed the tip of a hat in an empty square, 2026-12-23), so it is the first row with ink over the
    neck itself, never above what the art states. A scythe's blade hangs over the head: ink that breaks off within a head's height is the blade, and
    the head starts under it (2026-12-24). */
const tops = {};
/** That row in frame canvas `c`, over the neck at `cx`. */
export function headRow(c, cx) {
  const px = c.getContext('2d').getImageData(Math.round(cx) - 3, 0, 7, c.height).data;
  const ink = (y) => { let n = 0; for (let x = 0; x < 7; x++) if (px[(y * 7 + x) * 4 + 3] > 40) n++; return n; };
  let y = 0, end, under;
  while (ink(y) < 3 && y < c.height) y++;
  for (end = y; ink(end) > 1;) end++;
  for (under = end; ink(under) < 2 && under < c.height;) under++;
  return end < y + 14 && under < c.height ? under : y;
}
export function outfitHead(art, sprite, doc) {
  const set = setsOf(art).find((a) => a && a.manifest && a.manifest.sprites && a.manifest.sprites[sprite]);
  const row = set ? set.manifest.sprites[sprite] : null;
  if (!row || !Array.isArray(row.anchor)) return null;
  const cx = row.anchor[0], top = row.anchor[1] - (row.height || 20);
  if (doc && !tops[sprite]) {
    const c = doc.createElement('canvas');
    if (!drawOutfit(c, art, sprite)) return { cx, top };
    tops[sprite] = Math.max(top, headRow(c, cx));
  }
  return { cx, top: doc ? tops[sprite] : top };
}

/* a dye is one constant of tokens.css: read once a page, never once a hero a tick. Not kept while the stylesheet is still on its way (no value yet). */
const dyeHex = new WeakMap();
export function dyeOf(doc, i) {
  const had = dyeHex.get(doc) || new Map();
  if (!had.has(i)) {
    const v = doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--dye-' + i).trim();
    if (!v) return null;
    had.set(i, v);
    dyeHex.set(doc, had);
  }
  return had.get(i);
}

/** Four colors as the renderer wants them: per BASE_REGIONS index, the dye token's colour or null. */
export function dyesOf(colors, doc) {
  const hex = (i) => (doc && doc.defaultView && Number.isInteger(i) && i >= 0 && i < DYE_COUNT ? dyeOf(doc, i) : null);
  return colors ? BASE_REGIONS.map((g) => hex(colors[g])) : [];
}
