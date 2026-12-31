// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/strip.js — WHAT MOVES IN A TOWN SCENE: fires, smoke, hens, the townsfolk, the heroes at home.
//
// A strip is one canvas whose frames are stepped by a timer that stops by itself when the canvas leaves the page, so a closed window runs
// nothing. Under reduced motion each stands on its first frame. A hero wears their own outfit in their own colors (src/render/outfit-sprite.js).
// ════════════════════════════════════════════════════════════════════════
import { attr } from '../../../render/paint.js';
import { motionReduced, breathAt } from '../../../render/motion.js';
import { outfitArt, outfitMasks, dyesOf } from '../../../render/outfit-sprite.js';
import { recolourPixels } from '../../../world/hero-dye.js';
import { lookColors } from '../../../data/outfits.js';
import { heroSprite } from '../../../session/hero-look.js';
import { outfitOf } from '../../../session/character-sections.js';
import { el, IMG, LOADED } from './brush.js';
import { BREATH } from '../../../data/world/motion.js';

/** Whether the player asked for less motion. */
export const still = (doc) => { const w = doc.defaultView; return !w || !w.matchMedia || motionReduced(w); };

/* a picture that lands after its scene was drawn again belongs to a node nobody shows: its beat ends after this long */
const UNSEEN_MS = 30000;
/** Call `step` every `ms` until `node` leaves the page; never under reduced motion. */
export function beat(node, ms, step) {
  const doc = node.ownerDocument, win = doc.defaultView;
  if (still(doc)) return;
  let seen = false, waited = 0;
  const timer = win.setInterval(() => {
    if (node.isConnected) seen = true;
    else { waited += ms; if (seen || waited > UNSEEN_MS) win.clearInterval(timer); return; }
    if (step() === false) win.clearInterval(timer);
  }, ms);
}

/** A box's inline CSS from its sides in screen pixels: { left: 4, top: 8 } -> "left:4px;top:8px". */
export const pxCss = (o) => Object.entries(o).map(([k, v]) => k + ':' + v + 'px').join(';');

const place = (c, X, Y, w, h) => { c.className = 'ti-live'; c.style.cssText = pxCss({ left: (X * 2) | 0, top: (Y * 2) | 0, width: w * 2, height: h * 2 }); };

/** `im`'s `n` frames of `fw` px played at `fps` with its top left at X, Y; o.at the first frame, o.once: played through, then gone; o.breath: a body at rest, on the calm beats of render/motion.js. Null with no picture. */
export function strip(im, fw, n, X, Y, fps, o = /** @type {{at?: number, once?: boolean, breath?: boolean, done?: () => void}} */ ({})) {
  if (!im || !im.width) return null;
  const c = el('canvas');
  c.width = fw; c.height = im.height;
  place(c, X, Y, fw, im.height);
  const x = c.getContext('2d');
  if (!x) return null;
  let i = o.breath ? 0 : o.at || 0;
  const pic = () => (o.breath ? breathAt(i * BREATH.beatMs, o.at) : i) % n;
  const draw = () => { x.clearRect(0, 0, fw, c.height); x.drawImage(im, pic() * fw, 0, fw, c.height, 0, 0, fw, c.height); };
  draw();
  beat(c, o.breath ? BREATH.beatMs : 1000 / fps, () => {
    i++;
    if (o.once && i >= n) { c.remove(); if (o.done) o.done(); return false; }
    draw();
    return true;
  });
  return c;
}

/** A townsperson's clip as a strip: { image, n, fps, breath: it stands at rest }; 'reeve' is the packed one. Null before its sheet has come. */
export function folk(name, clip = 'idle', dir = 's') {
  if (name === 'reeve') return IMG.reeve ? { image: IMG.reeve, n: 4, fps: 5, breath: true } : null;
  const art = [...LOADED.values()].find((s) => s.manifest.sprites && s.manifest.sprites[name]), row = art && art.manifest.sprites[name], a = row && (row.anims[clip] || row.anims.idle), at = a && (a.dirs[dir] || a.dirs.s);
  if (!at) return null;
  const c = el('canvas'), [w, h] = row.frame;
  c.width = w * at.length; c.height = h;
  const x = c.getContext('2d');
  if (!x) return null;
  at.forEach(([sx, sy], i) => x.drawImage(art.images[(row.page || 1) - 1], sx, sy, w, h, i * w, 0, w, h));
  return { image: c, n: at.length, fps: a.fps || 5, breath: a === row.anims.idle, anchor: row.anchor };
}

/** One of the account's heroes in a scene: a canvas with their feet at X, Y, their own look painted when it lands. o.pause: beats held between two rounds of the clip. */
export function actor(doc, cs, clip, dir, X, Y, o = /** @type {{pause?: number}} */ ({})) {
  const c = el('canvas'), W = 48, H = 50, sprite = heroSprite(cs), seat = Number(cs.slot) || 0, v = new URL(import.meta.url).searchParams.get('v') || '';
  c.width = W; c.height = H;
  place(c, X - W / 2, Y - 46, W, H);
  if (!/^http/.test(doc.baseURI || '')) return c;
  const dyes = dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc);
  Promise.all([outfitArt(doc, v, [sprite]), dyes.some(Boolean) ? outfitMasks(doc, v, [sprite]).catch(() => null) : null]).then(([art, masks]) => {
    const g = c.getContext('2d'), find = (a, id) => (a ? a.sets : []).find((s) => s && s.manifest && s.manifest.sprites && s.manifest.sprites[id]);
    const set = find(art, sprite), row = set && set.manifest.sprites[sprite], a = row && (row.anims[clip] || row.anims.idle), at = a && (a.dirs[dir] || a.dirs.s);
    if (!g || !at) return;
    const dyed = find(masks, sprite + '_mask'), mr = dyed && dyed.manifest.sprites[sprite + '_mask'], ma = mr && (mr.anims[clip] || mr.anims.idle), mAt = ma && (ma.dirs[dir] || ma.dirs.s);
    const [fw, fh] = row.frame, frames = at.map(([sx, sy], i) => {
      const f = el('canvas');
      f.width = fw; f.height = fh;
      const q = f.getContext('2d', { willReadFrequently: true });
      q.drawImage(set.image, sx, sy, fw, fh, 0, 0, fw, fh);
      if (!mAt || !mAt[i]) return f;
      const pix = q.getImageData(0, 0, fw, fh);
      q.clearRect(0, 0, fw, fh);
      q.drawImage(dyed.image, mAt[i][0], mAt[i][1], fw, fh, 0, 0, fw, fh);
      const mask = q.getImageData(0, 0, fw, fh).data;
      recolourPixels(pix.data, mask, dyes);
      q.putImageData(pix, 0, 0);
      return f;
    });
    let i = 0, rest = 0;
    const breath = a === row.anims.idle, pic = () => (breath ? breathAt(i * BREATH.beatMs, seat) : i) % frames.length;
    const draw = () => { g.clearRect(0, 0, W, H); g.drawImage(frames[pic()], (fw - W) / 2, 12, W, H, 0, 0, W, H); };
    draw();
    beat(c, breath ? BREATH.beatMs : 1000 / (a.fps || 5), () => { if (rest > 0) { rest--; return true; } i++; if (o.pause && i % frames.length === 0) rest = o.pause; draw(); return true; });
  }).catch(() => {});   // the room stands without them; the next opening asks again
  attr(c, 'aria-hidden', 'true');
  return c;
}
