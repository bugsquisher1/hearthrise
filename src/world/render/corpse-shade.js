// src/world/render/corpse-shade.js - A FALLEN MONSTER, DARKER (2026-12-31: it was drawn see-through, so the floor's lines ran through every body). The frame's own
// shape in one flat dark tone, made once a frame and laid over the body by its `shade` (core/compose.js), so a body stays solid and its blood is still read.
const KEEP = 48;   // frames: the bodies of two packs, lying four ways

/** @param {{doc: Document, tone: (name: string) => string}} o */
export function createCorpseShade({ doc, tone }) {
  let sheets = new WeakMap(), next = 0;
  const kept = new Map();   // key -> canvas, oldest first
  const free = (c) => { c.width = c.height = 0; };
  return {
    /** The w x h frame of `img` at (sx, sy), its shape alone. */
    of(img, sx, sy, w, h) {
      let sheet = sheets.get(img);
      if (sheet === undefined) sheets.set(img, sheet = next++);
      const key = sheet + '|' + sx + '|' + sy + '|' + w + '|' + h;
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = doc.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(img, sx, sy, w, h, 0, 0, w, h);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = tone('corpse-0');
        g.fillRect(0, 0, w, h);
        if (kept.size >= KEEP) { const old = kept.keys().next().value; free(kept.get(old)); kept.delete(old); }
      }
      kept.set(key, c);
      return c;
    },
    /** A lost canvas or a new palette: every shape is made again. */
    forget() { for (const c of kept.values()) free(c); kept.clear(); sheets = new WeakMap(); },
  };
}
