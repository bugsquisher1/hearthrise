// src/world/render/drop-paint.js — AN ITEM FALLING FROM A BODY, ON THE WORLD'S CANVAS (split from canvas-backend.js). Its own 32 px icon at a
// whole-number scale in a one px outline, gold or the Rare's blue, so it reads on any ground; on a small shadow, a Rare's six sparks round it; the pose is compose.js `drops` (src/hunt-view/loot-fall.js).
import { heldImage } from '../../render/images.js';
import { PIXEL_DIR } from '../../data/item-art.js';
import { LOOT_FALL } from '../../data/hunt-vfx.js';

const ICON = 32, SPARKS = 6;

/** @param {{ doc: Document, tone: (name: string) => string, dpr: () => number, landed: () => void }} o  landed: an icon arrived, so draw again */
export function createDropPaint(o) {
  const icons = new Map();   // item -> its outlined picture, or null while it loads (and for good when it has none)
  const outlined = (img, tone) => {
    const c = o.doc.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = ICON + 2;
    for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(img, x, y, ICON, ICON);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = o.tone(tone);
    g.fillRect(0, 0, ICON + 2, ICON + 2);
    g.globalCompositeOperation = 'source-over';
    g.drawImage(img, 1, 1, ICON, ICON);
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
      const k = Math.max(1, Math.round(o.dpr())), s = (ICON + 2) * k, [x, y] = at(d.x, d.y), foot = y - d.up * k;
      ctx.globalAlpha = d.alpha * 0.5;
      ctx.fillStyle = o.tone('shadow');
      ctx.fillRect(x - 9 * k, y - 2 * k, 18 * k, 4 * k);
      ctx.globalAlpha = d.alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x - s / 2, foot - s, s, s);
      if (!d.rare) continue;
      ctx.fillStyle = o.tone('drop-rare');
      for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS + d.turn) * Math.PI * 2, r = LOOT_FALL.sparkPx * k;
        ctx.fillRect(Math.round(x + Math.cos(a) * r) - k, Math.round(foot - s / 2 + Math.sin(a) * r) - k, 3 * k, 3 * k);
      }
    }
    ctx.globalAlpha = 1;
  };
}
