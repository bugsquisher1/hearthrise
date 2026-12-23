// src/world/render/drop-paint.js — AN ITEM FALLING FROM A BODY, ON THE WORLD'S CANVAS (split from canvas-backend.js). Its own icon (32 px; the
// gold a wider heap, so four heroes' fight never hides it) at a whole-number scale in a one px outline, gold or the Rare's blue, so it reads on any ground; on a small shadow, a Rare's six sparks round it; the pose is compose.js `drops` (src/hunt-view/loot-fall.js).
import { heldImage } from '../../render/images.js';
import { PIXEL_DIR } from '../../data/item-art.js';
import { LOOT_FALL } from '../../data/hunt-vfx.js';

const SPARKS = 6;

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
  const iconOf = (id, rare) => {
    if (!icons.has(id)) {
      icons.set(id, null);
      heldImage(o.doc, id === LOOT_FALL.coins ? LOOT_FALL.coinsArt : PIXEL_DIR + id + '.png').then((img) => { icons.set(id, outlined(img, rare ? 'drop-rare' : 'float-loot')); o.landed(); }, () => {});
    }
    return icons.get(id);
  };
  return function drawDrops(ctx, drops, at) {
    for (const d of drops) {
      const img = iconOf(d.item, d.rare);
      if (!img) continue;
      const k = Math.max(1, Math.round(o.dpr())), w = img.width * k, h = img.height * k, [x, y] = at(d.x, d.y), foot = y - d.up * k;
      ctx.globalAlpha = d.alpha * 0.5;
      ctx.fillStyle = o.tone('shadow');
      ctx.fillRect(x - w * 0.27 | 0, y - 2 * k, w * 0.54 | 0, 4 * k);
      ctx.globalAlpha = d.alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, Math.round(x - w / 2), foot - h, w, h);
      if (!d.rare) continue;
      ctx.fillStyle = o.tone('drop-rare');
      for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS + d.turn) * Math.PI * 2, r = LOOT_FALL.sparkPx * k;
        ctx.fillRect(Math.round(x + Math.cos(a) * r) - k, Math.round(foot - h / 2 + Math.sin(a) * r) - k, 3 * k, 3 * k);
      }
    }
    ctx.globalAlpha = 1;
  };
}
