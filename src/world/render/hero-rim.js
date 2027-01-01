// ════════════════════════════════════════════════════════════════════════
// src/world/render/hero-rim.js — A HERO STANDS OUT FROM WHAT IS BEHIND IT (owner, 2026-12-25: "subtle character highlights and contact shadows").
//
// One art px of light round the frame's own outline, on its top and its sides, never under its feet: drawn just under the hero, so the art is
// untouched. Its color is the outfit's own beside it, lighter: strongest on the hero you play, fainter on strangers in town. A hovered or chosen
// hero wears --world-rim-self or --world-rim-peer instead. A monster wears none, but a dark seam in a close fight. A frame's rim is made once from the pixels it is drawn from
// (a dyed sheet included) and kept, the oldest let go. Who wears which: core/compose.js `rim`.
// ════════════════════════════════════════════════════════════════════════
import { ellipseRows } from '../core/pixel-ellipse.js';
import { PALETTE_RGB } from '../../data/world/palette.js';
import { readsTrue } from '../../render/true-pixels.js';

const WHITE = [255, 255, 255], RIVALS = PALETTE_RGB.rivals.map((c) => Object.freeze([c >> 16, (c >> 8) & 255, c & 255]));   // an arena's other parties
/* whose edge -> how far its colors go toward white (or the color named), and how much of it shows; `+` is the player's Stronger Hero Outlines */
export const EDGES = Object.freeze({
  ...Object.fromEntries(RIVALS.flatMap((c, i) => [['rival' + (i + 1), Object.freeze([0.8, 0.95, c])], ['rival' + (i + 1) + '+', Object.freeze([1, 1, c])]])),
  self: Object.freeze([0.5, 0.92]), party: Object.freeze([0.36, 0.72]), peer: Object.freeze([0.3, 0.42]),
  foe: Object.freeze([1, 0.9]),   // the dark seam of a monster in a close fight, drawn flat: it shows only over another body
  'self+': Object.freeze([0.8, 1]), 'party+': Object.freeze([0.7, 1]), 'peer+': Object.freeze([0.6, 0.85]),
});
const CONTACT = 0.42;   // how dark the spot right under a hero's feet is
const LOOK = 4;   // art px looked past the drawing's dark outline
const KEEP = 320;   // frames: four heroes' walks and a full town's standing, 17 KB each

/** The rim of the W x H art in `from` (RGBA), written to `to`: each px is the cloth, steel or hair beside it, made lighter. PURE. */
export function edgePixels(from, to, W, H, [lift, share, tint = WHITE]) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && from[(y * W + x) * 4 + 3] > 127;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (solid(x, y)) continue;
    const side = solid(x + 1, y) ? [1, 0] : solid(x - 1, y) ? [-1, 0] : solid(x, y + 1) ? [0, 1] : null;
    if (!side) continue;
    let sum = 0, at = 0;
    for (let k = 1; k <= LOOK; k++) {
      const u = x + side[0] * k, v = y + side[1] * k;
      if (!solid(u, v)) break;
      const i = (v * W + u) * 4, n = from[i] + from[i + 1] + from[i + 2];
      if (n > sum) { sum = n; at = i; }
    }
    if (!sum) at = ((y + side[1]) * W + x + side[0]) * 4;   // black all the way in
    const j = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) to[j + k] = from[at + k] + (tint[k] - from[at + k]) * lift;
    to[j + 3] = 255 * share;
  }
}

/** Whose edge is laid again over the town's dark: your own hero's, after sundown, for a player with Stronger Hero Outlines on (owner, 2026-12-26: off, the
 *  night takes it with everything else). Null by day and on a hunt (dusk 0). PURE. */
export const overDark = (sprites, dusk) => (dusk > 0 && sprites.find((d) => d.rim && /self\+/.test(d.rim))) || null;

/** The heroes whose edge is laid again, faint, over the monster that stands in front of them in a close fight (Tyler 2026-12-27: "stronger character outlines"),
 *  so a hero is found behind any body. `sprites` in drawing order. PURE. */
export function behindFoes(sprites) {
  const foes = sprites.filter((d) => d.rim === 'foe');
  return sprites.filter((d) => d.close && foes.some((f) => f.row > d.row && Math.abs(f.x + f.w / 2 - d.x - d.w / 2) < REACH && f.row - d.row < 2 * REACH));
}
const REACH = 40;   // art px
const FREED_A_TURN = 8, FREE_EVERY_MS = 50;

/**
 * @param {{doc: Document, tone: (name: string) => string}} o
 */
export function createHeroRim({ doc, tone }) {
  let sheets = new WeakMap(), next = 0;
  const kept = new Map();   // key -> canvas, oldest first
  const free = (c) => { c.width = c.height = 0; };

  function make(img, sx, sy, w, h, who) {
    const lit = EDGES[who], edge = who !== 'foe' && readsTrue(doc) ? lit : null;   // one plain color in a browser that hands back made-up pixels
    const c = doc.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: !!edge });
    c.width = w + 2; c.height = h + 1;
    g.imageSmoothingEnabled = false;
    if (edge) {
      g.drawImage(img, sx, sy, w, h, 1, 1, w, h);
      const to = g.createImageData(w + 2, h + 1);
      edgePixels(g.getImageData(0, 0, w + 2, h + 1).data, to.data, w + 2, h + 1, edge);
      g.putImageData(to, 0, 0);
      return c;
    }
    for (const [x, y] of [[0, 1], [2, 1], [1, 0]]) g.drawImage(img, sx, sy, w, h, x, y, w, h);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = tone(who === 'foe' ? 'rim-foe' : /self/.test(who) ? 'rim-self' : /rival/.test(who) ? 'plate-' + who.match(/rival\d/)[0] : 'rim-peer');
    if (lit) g.globalAlpha = lit[1];
    g.fillRect(0, 0, w + 2, h + 1);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';   // only the rim: a see-through hero shows no light through it
    g.drawImage(img, sx, sy, w, h, 1, 1, w, h);
    return c;
  }

  return {
    overDark, behindFoes,
    /** The rim of one frame (`who`: 'self', 'party', 'peer', each with a `+` or as 'picked-self' and 'picked-peer'), drawn at (x - 1, y - 1) of the frame's place. */
    of(img, sx, sy, w, h, who) {
      let sheet = sheets.get(img);
      if (sheet === undefined) sheets.set(img, sheet = next++);
      const key = sheet + '|' + sx + '|' + sy + '|' + h + '|' + who;   // h: a wader's frame ends at the water
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = make(img, sx, sy, w, h, who);
        if (kept.size >= KEEP) { const old = kept.keys().next().value; free(kept.get(old)); kept.delete(old); }
      }
      kept.set(key, c);
      return c;
    },
    /** The dark spot right under each hero's feet, over the soft shadow it already casts (compose.js `contacts`). */
    contacts(g, list, view) {
      if (!list || !list.length) return;
      g.globalAlpha = CONTACT;
      g.fillStyle = tone('shadow');
      for (const s of list) for (const [x, y, w] of ellipseRows(s.cx - view.ox, s.cy - view.oy, s.w / 2, s.h / 2)) g.fillRect(x, y, w, 1);
      g.globalAlpha = 1;
    },
    /** A few canvases a turn, never all in one: a hero's screen leaves some hundred behind, and the switch away from it stood still 29 ms for them. */
    forget() {
      const old = Array.from(kept.values());
      kept.clear(); sheets = new WeakMap();
      const some = () => { for (const c of old.splice(0, FREED_A_TURN)) free(c); if (old.length) setTimeout(some, FREE_EVERY_MS); };
      if (old.length) setTimeout(some, FREE_EVERY_MS);
    },
  };
}
