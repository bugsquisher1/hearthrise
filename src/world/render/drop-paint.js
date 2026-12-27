// src/world/render/drop-paint.js — AN ITEM FALLING FROM A BODY, ON THE WORLD'S CANVAS (split from canvas-backend.js). Its own icon (32 px;
// the gold a wider heap, so four heroes' fight never hides it) at a whole-number scale in a one px outline, gold or its rarity's color, so it reads on any ground; on a small shadow, a Rare's six sparks round it; the pose is compose.js `drops` (src/hunt-view/loot-fall.js).
// A Trait piece falls as its wax seal at that picture's own size (40 x 48; compose.js puts it last), in the light of its rarity (moment-light.js), which a hero gaining a Level stands in too (`light:level`).
import { heldImage } from '../../render/images.js';
import { PIXEL_DIR } from '../../data/item-art.js';
import { LOOT_FALL, MOMENT_LIGHT, SEAL_FALL } from '../../data/hunt-vfx.js';
import { lightAt, lightBox, paintLight } from './moment-light.js';

const SPARKS = 6, THROUGH = 0.45;
let pad = null;
/** What `paint(g)` draws in the w by h box at x, y, with whoever stands there in front of it: laid on a scratch, cut by `stand`, then on the world. */
export function layUnder(ctx, [x, y, w, h], paint, stand, doc) {
  pad = pad || doc.createElement('canvas');
  pad.width = w; pad.height = h;   // cleared too
  const g = pad.getContext('2d');
  g.translate(-x, -y);
  g.imageSmoothingEnabled = false;
  paint(g);
  g.globalCompositeOperation = 'destination-out';
  stand(g, x, y);
  ctx.drawImage(pad, x, y);
}

/** @param {{ doc: Document, tone: (name: string) => string, dpr: () => number, landed: () => void }} o  landed: an icon arrived, so draw again.
    Everything but a Rare or a Seal lies under whoever stands on it (owner 2026-12-25: the gold hid the fight): `stand(g, x, y)` cuts those standing
    out of `g`, the scratch the picture is laid on first, its corner at x, y. */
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
  /* the light a find or a Level stands in (moment-light.js), behind whoever stands there; a dot of it is one art pixel of the HUD's, two CSS px */
  function shine(ctx, d, x, foot, k, stand) {
    const lit = d.beam ? lightAt(d.rare, d.beam, d) : null, dot = 2 * k;
    if (!lit) return;
    const gold = MOMENT_LIGHT[d.rare].gold ? [o.tone('drop-' + d.rare), o.tone('pillar'), o.tone('pillar-core')] : null, paint = (g) => paintLight(g, lit, o.tone('drop-' + d.rare), x, foot, dot, d.turn, gold);
    ctx.globalAlpha = d.alpha;
    layUnder(ctx, lightBox(d.rare, x, foot, dot), paint, stand, o.doc);
    if (gold) { ctx.globalAlpha = d.alpha * THROUGH; paint(ctx); }   // a find's gold shows faintly through a body in front of it, so a crowd never hides it
  }
  const iconOf = (id, rare) => {
    if (!icons.has(id)) {
      const src = id.startsWith('seal:') ? SEAL_FALL.art + rare + '.png' : id === LOOT_FALL.coins ? LOOT_FALL.coinsArt : PIXEL_DIR + id + '.png';
      icons.set(id, null);
      heldImage(o.doc, src).then((img) => { icons.set(id, outlined(img, rare ? 'drop-' + rare : 'float-loot')); o.landed(); }, () => {});
    }
    return icons.get(id);
  };
  return function drawDrops(ctx, drops, at, stand) {
    /* the lights first, so none lies over what fell */
    for (const d of drops) if (d.beam) { const [x, y] = at(d.x, d.y); shine(ctx, d, Math.round(x), Math.round(y), Math.max(1, Math.round(o.dpr())), stand); }
    for (const d of drops) {
      if (d.item.startsWith('light:')) continue;
      const img = iconOf(d.item, d.rare);
      if (!img) continue;
      const k = Math.max(1, Math.round(o.dpr())), w = img.width * k, h = img.height * k, [x, y] = at(d.x, d.y), foot = y - d.up * k;
      const left = Math.round(x - w / 2), top = Math.round(foot - h);
      const lie = (g, alpha) => {
        g.globalAlpha = alpha * 0.5;
        g.fillStyle = o.tone('shadow');
        g.fillRect(x - w * 0.27 | 0, y - 2 * k, w * 0.54 | 0, 4 * k);
        g.globalAlpha = alpha;
      };
      if (!d.rare) {
        ctx.globalAlpha = d.alpha;
        layUnder(ctx, [left, Math.min(top, y - 2 * k), w, Math.max(foot, y + 2 * k) - Math.min(top, y - 2 * k)], (g) => { lie(g, 1); g.drawImage(img, left, top, w, h); }, stand, o.doc);
        continue;
      }
      lie(ctx, d.alpha);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, left, top, w, h);
      ctx.fillStyle = o.tone('drop-' + d.rare);
      for (let i = 0; i < SPARKS; i++) {
        const a = (i / SPARKS + d.turn) * Math.PI * 2, r = (d.item.startsWith('seal:') ? SEAL_FALL : LOOT_FALL).sparkPx * k;
        ctx.fillRect(Math.round(x + Math.cos(a) * r) - k, Math.round(foot - h / 2 + Math.sin(a) * r) - k, 3 * k, 3 * k);
      }
    }
    ctx.globalAlpha = 1;
  };
}
