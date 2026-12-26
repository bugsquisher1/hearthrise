// ════════════════════════════════════════════════════════════════════════
// src/world/render/hero-rim.js — A HERO STANDS OUT FROM WHAT IS BEHIND IT (owner, 2026-12-25: "subtle character highlights and contact shadows").
//
// One art px of light round the frame's own outline, on its top and its sides, never under its feet: drawn just under the hero, so the art is
// untouched. The hero you play wears --world-rim-self, every other hero --world-rim-peer; a monster wears none. A frame's rim is made once from
// the pixels it is drawn from (a dyed sheet included) and kept, the oldest let go.
// ════════════════════════════════════════════════════════════════════════
import { ellipseRows } from '../core/pixel-ellipse.js';

const KEEP = 320;   // frames: four heroes' walks and a full town's standing, 17 KB each

/**
 * @param {{doc: Document, tone: (name: string) => string}} o
 */
export function createHeroRim({ doc, tone }) {
  let sheets = new WeakMap(), next = 0;
  const kept = new Map();   // key -> canvas, oldest first
  const free = (c) => { c.width = c.height = 0; };

  function make(img, sx, sy, w, h, color) {
    const c = doc.createElement('canvas'), g = c.getContext('2d');
    c.width = w + 2; c.height = h + 1;
    g.imageSmoothingEnabled = false;
    for (const [x, y] of [[0, 1], [2, 1], [1, 0]]) g.drawImage(img, sx, sy, w, h, x, y, w, h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, w + 2, h + 1);
    g.globalCompositeOperation = 'destination-out';   // only the rim: a see-through hero shows no light through it
    g.drawImage(img, sx, sy, w, h, 1, 1, w, h);
    return c;
  }

  return {
    /** The rim of one frame (`who`: 'self' or 'peer'), drawn at (x - 1, y - 1) of the frame's place. */
    of(img, sx, sy, w, h, who) {
      let sheet = sheets.get(img);
      if (sheet === undefined) sheets.set(img, sheet = next++);
      const color = tone('rim-' + who), key = sheet + '|' + sx + '|' + sy + '|' + color;
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = make(img, sx, sy, w, h, color);
        if (kept.size >= KEEP) { const old = kept.keys().next().value; free(kept.get(old)); kept.delete(old); }
      }
      kept.set(key, c);
      return c;
    },
    /** The dark spot right under each hero's feet, over the soft shadow it already casts (compose.js `contacts`). */
    contacts(g, list, view) {
      if (!list || !list.length) return;
      g.globalAlpha = parseFloat(tone('contact-alpha')) || 0;
      g.fillStyle = tone('shadow');
      for (const s of list) for (const [x, y, w] of ellipseRows(s.cx - view.ox, s.cy - view.oy, s.w / 2, s.h / 2)) g.fillRect(x, y, w, 1);
      g.globalAlpha = 1;
    },
    forget() { for (const c of kept.values()) free(c); kept.clear(); sheets = new WeakMap(); },
  };
}
