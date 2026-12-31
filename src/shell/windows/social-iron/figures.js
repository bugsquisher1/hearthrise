// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/social-iron/figures.js — HEROES STANDING IN THE SOCIAL WINDOWS (?ui=iron; the owner's approved prototype, 2026-12-22).
//
// A window writes a canvas (figureHtml, faceHtml) and calls paintFigures after a draw; the hero's own outfit in its own colors is drawn when its
// art lands. A figure breathes: every canvas on the page steps through its idle frames on ONE timer, which ends with the last canvas shown and
// never starts for a player who asked for less motion. `light` is a fire's warm edge on the side that faces it.
// The look is the server's: an outfit it named, else the hero's role's own (hunt-outfits.js outfitSprite). Nothing here is a number.
// ════════════════════════════════════════════════════════════════════════
import { motionReduced, breathAt } from '../../../render/motion.js';
import { outfitArt, outfitMasks, outfitHead, drawOutfit, dyesOf, FIGURE_WIDE } from '../../../render/outfit-sprite.js';
import { outfitSprite } from '../../../data/hunt-outfits.js';
import { lookColors } from '../../../data/outfits.js';
import { heroSprite, heroDye } from '../../../session/hero-look.js';
import { attr } from '../../../render/paint.js';
import { readsTrue } from '../../../render/true-pixels.js';

const STEP_MS = 285;
const FACE = 16;
/* the fire's flicker, a step a frame */
const FLICKER = Object.freeze([1, 0.8, 1.15, 0.9, 1.1, 0.75]);
/* art px from the edge -> how much of the fire shows there */
const RIM = Object.freeze([0, 0.5, 0.62, 0.36, 0.18, 0.07]);
const MOST = 240;   // lit frames kept: four heroes' twelve steps and room for the next party

/** What a hero is drawn as: { sprite, dye }. `who`: an open hero of this account, or { outfit, role, weapon, dye } as the server named them. */
export const lookOf = (who) => (who && typeof who.read === 'function' ? { sprite: heroSprite(who), dye: heroDye(who) } : { sprite: outfitSprite(who && who.outfit, who && who.role, who && who.weapon), dye: (who && who.dye) || null });

/* `data-wide`: a look past the body's box, which a low stand sets lower (outfit-sprite.js) */
const marks = (look) => ' data-so-sprite="' + look.sprite + '"' + (FIGURE_WIDE.includes(look.sprite) ? ' data-wide' : '') + (look.dye ? ' data-so-dye="' + look.dye + '"' : '');
/** A hero standing: `dir` the way it faces, `light` a fire's side and strength (-1..1, 0 none), `still` held on one frame. */
export const figureHtml = (look, o = /** @type {{ dir?: string, light?: number, still?: boolean, cls?: string }} */ ({})) => '<canvas class="so-hero' + (o.cls ? ' ' + o.cls : '') + '" width="64" height="64" aria-hidden="true"' + marks(look)
  + ' data-so-dir="' + (o.dir || 's') + '"' + (o.light ? ' data-so-light="' + o.light + '"' : '') + (o.still ? ' data-so-still' : '') + '></canvas>';
/** A hero's face, for a socket. */
export const faceHtml = (look) => '<canvas class="so-face" width="' + FACE + '" height="' + FACE + '" aria-hidden="true"' + marks(look) + ' data-so-face></canvas>';

/* one canvas's pixels warmed along the side that faces the fire (`side` 1 right, -1 left), fading into the body */
function warm(canvas, side, k) {
  if (!readsTrue(canvas.ownerDocument)) return;
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height, data = g.getImageData(0, 0, w, h), d = data.data, s = new Uint8ClampedArray(d);
  const solid = (x, y) => x >= 0 && x < w && s[(y * w + x) * 4 + 3] >= 40;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (s[i + 3] < 40) continue;
    let n = 5;
    for (let j = 1; j < 5; j++) if (!solid(x + side * j, y)) { n = j; break; }
    const low = Math.min(1, Math.max(0, (y - 14) / 30)), dark = s[i] + s[i + 1] + s[i + 2] < 60;
    const q = RIM[n] * k * (0.55 + 0.45 * low) * (dark ? (n === 1 ? 0.34 : 0.08) : 1);
    d[i] = s[i] + (255 - s[i]) * q; d[i + 1] = s[i + 1] + (150 - s[i + 1]) * q; d[i + 2] = s[i + 2] + (58 - s[i + 2]) * q;
  }
  g.putImageData(data, 0, 0);
}

/* "head.body.legs.feet" -> the dyes a sprite is drawn in */
function dyesFor(doc, sprite, key) {
  if (!key) return [];
  const [head, body, legs, feet] = key.split('.').map(Number);
  return dyesOf(lookColors(sprite, { head, body, legs, feet }), doc);
}

const LIT = new Map();   // a lit frame's key -> its canvas
function litFrame(doc, art, masks, sprite, dyes, key, o) {
  let c = LIT.get(key);
  if (c) return c;
  c = doc.createElement('canvas');
  if (!drawOutfit(c, art, sprite, { dir: o.dir, scale: 1, dyes, masks, frame: o.frame })) return null;
  if (o.light) warm(c, o.light > 0 ? 1 : -1, Math.abs(o.light));
  if (LIT.size >= MOST) LIT.delete(LIT.keys().next().value);
  LIT.set(key, c);
  return c;
}

const live = new Set();   // the canvases that breathe: { canvas, doc, art, masks, sprite, dyes, dir, light, off }
let timer = 0, beat = 0;

function drawBeat(f) {
  const frame = breathAt(beat * STEP_MS, f.off), light = f.light ? Math.round(f.light * FLICKER[(beat + f.off) % 6] * 100) / 100 : 0;
  const img = litFrame(f.doc, f.art, f.masks, f.sprite, f.dyes, [f.sprite, f.dyes.join(','), !!f.masks, f.dir, frame, light].join('|'), { dir: f.dir, frame, light });
  if (!img) return;
  const c = f.canvas, g = c.getContext('2d');
  if (c.width !== img.width) { c.width = img.width; c.height = img.height; }
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0);
}
function tick() {
  beat++;
  for (const f of live) { if (!f.canvas.isConnected) live.delete(f); else if (!f.doc.hidden) drawBeat(f); }
  if (!live.size) { clearInterval(timer); timer = 0; }
}

const calm = (doc) => { const v = doc.defaultView; return motionReduced(v); };

/** Draw every hero and face under `root` that is not drawn yet. */
export function paintFigures(root, doc) {
  if (!doc || !doc.baseURI) return;
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  for (const canvas of root.querySelectorAll('canvas[data-so-sprite]:not([data-so-drawn])')) {
    attr(canvas, 'data-so-drawn', '');
    const sprite = canvas.getAttribute('data-so-sprite'), dyes = dyesFor(doc, sprite, canvas.getAttribute('data-so-dye')), face = canvas.hasAttribute('data-so-face');
    const f = { canvas, doc, art: null, masks: null, sprite, dyes, dir: canvas.getAttribute('data-so-dir') || 's', light: Number(canvas.getAttribute('data-so-light')) || 0, off: Math.floor(Math.random() * 18) };
    const put = () => {
      if (!canvas.isConnected) return;
      if (!face) { drawBeat(f); return; }
      const at = outfitHead(f.art, sprite, doc);
      if (at) drawOutfit(canvas, f.art, sprite, { dir: 's', scale: 1, dyes, masks: f.masks, crop: [Math.round(at.cx - FACE / 2), Math.max(0, at.top - 2), FACE, FACE] });
    };
    outfitArt(doc, v, [sprite]).then((art) => {
      f.art = art;
      put();
      if (!face && !canvas.hasAttribute('data-so-still') && !calm(doc)) { live.add(f); if (!timer) timer = setInterval(tick, STEP_MS); }
      if (dyes.some(Boolean)) outfitMasks(doc, v, [sprite]).then((masks) => { f.masks = masks; put(); }).catch(() => {});   // no masks: the outfit as it is drawn
    }).catch(() => { canvas.removeAttribute('data-so-drawn'); });   // the next paint asks again
  }
}
