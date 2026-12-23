// src/world/render/drop-paint.js — AN ITEM FALLING FROM A BODY, ON THE WORLD'S CANVAS (split from canvas-backend.js). Its own icon (32 px;
// the gold a wider heap, so four heroes' fight never hides it) at a whole-number scale in a one px outline, gold or its rarity's color, so it reads on any ground; on a small shadow, a Rare's six sparks round it; the pose is compose.js `drops` (src/hunt-view/loot-fall.js).
// A Trait piece falls as its wax seal at that picture's own size (40 x 48, painted last), and a Very Rare's or a Signature's stands in a column of light: flat bands of its color, never a gradient.
import { heldImage } from '../../render/images.js';
import { PIXEL_DIR } from '../../data/item-art.js';
import { LOOT_FALL, SEAL_FALL } from '../../data/hunt-vfx.js';

const SPARKS = 6;
/* the column's bands: [half its width, opacity, share of its height], the widest first; and the motes that climb it, each its place and its pace */
const BANDS = Object.freeze([[9, 0.16, 0.72], [5, 0.26, 0.88], [1, 0.9, 1]]);
const MOTES = Object.freeze([[-7, 0.1, 1], [6, 0.45, 2], [-3, 0.7, 1], [8, 0.85, 1], [2, 0.3, 2]]);

/** @param {{ doc: Document, tone: (name: string) => string, dpr: () => number, landed: () => void }} o  landed: an icon arrived, so draw again */
export function createDropPaint(o) {
  const icons = new Map();   // item -> its outlined picture, or null while it loads (and for good when it has none)
  const outlined = (img, tone) => {
    const c = o.doc.createElement('canvas'), g = c.getContext('2d');
    c.width = img.width + 2; c.height = img.height + 2;
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(img, x, y);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = o.tone(tone);
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(img, 1, 1);
    return c;
  };
  /* the light a big find stands in, `age` ms after it fell, `k` px a dot: it rises once, then stands while its motes climb */
  function column(ctx, tone, x, foot, k, age, turn) {
    const tall = Math.round(SEAL_FALL.beamPx * Math.min(1, age / SEAL_FALL.beamMs)), base = ctx.globalAlpha;
    ctx.fillStyle = tone;
    for (const [half, alpha, share] of BANDS) {
      const h = Math.round(tall * share), top = Math.round(h / 4);
      ctx.globalAlpha = base * alpha;
      ctx.fillRect(x - half * k, foot - (h - top) * k, 2 * half * k, (h - top) * k);
      ctx.globalAlpha = base * alpha * 0.45;   // its last quarter thins out in one step
      ctx.fillRect(x - half * k, foot - h * k, 2 * half * k, top * k);
    }
    ctx.globalAlpha = base;
    for (const [dx, from, pace] of MOTES) { const up = (from + turn * pace * 2) % 1; ctx.fillRect(x + dx * k, foot - Math.round(up * tall) * k, 2 * k, 2 * k); }
  }
  const iconOf = (id, rare) => {
    if (!icons.has(id)) {
      const src = id.startsWith('seal:') ? SEAL_FALL.art + rare + '.png' : id === LOOT_FALL.coins ? LOOT_FALL.coinsArt : PIXEL_DIR + id + '.png';
      icons.set(id, null);
      heldImage(o.doc, src).then((img) => { icons.set(id, outlined(img, rare ? 'drop-' + rare : 'float-loot')); o.landed(); }, () => {});
    }
    return icons.get(id);
  };
  /* a seal is painted over the gold and the rest that fell with it: it is the find */
  const sealed = (d) => d.item.startsWith('seal:');
  return function drawDrops(ctx, drops, at) {
    for (const d of drops.some(sealed) ? [...drops.filter((x) => !sealed(x)), ...drops.filter(sealed)] : drops) {
      const img = iconOf(d.item, d.rare);
      if (!img) continue;
      const k = Math.max(1, Math.round(o.dpr())), w = img.width * k, h = img.height * k, [x, y] = at(d.x, d.y), foot = y - d.up * k;
      ctx.globalAlpha = d.alpha * 0.5;
      ctx.fillStyle = o.tone('shadow');
      ctx.fillRect(x - w * 0.27 | 0, y - 2 * k, w * 0.54 | 0, 4 * k);
      ctx.globalAlpha = d.alpha;
      if (d.beam) column(ctx, o.tone('drop-' + d.rare), Math.round(x), Math.round(y), k, d.beam, d.turn);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(x - w / 2), foot - h, w, h);
      if (!d.rare) continue;
      ctx.fillStyle = o.tone('drop-' + d.rare);
      for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS + d.turn) * Math.PI * 2, r = (sealed(d) ? SEAL_FALL : LOOT_FALL).sparkPx * k;
        ctx.fillRect(Math.round(x + Math.cos(a) * r) - k, Math.round(foot - h / 2 + Math.sin(a) * r) - k, 3 * k, 3 * k);
      }
    }
    ctx.globalAlpha = 1;
  };
}
