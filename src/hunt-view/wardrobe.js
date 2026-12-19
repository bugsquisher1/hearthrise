// src/hunt-view/wardrobe.js — S15 A HERO IS ALWAYS DRAWN (split out of scene.js by job: the scene draws, this says in what).
//
// Tyler 2026-12-19: an outfit put on mid-hunt stood him at the entrance, and his party never saw him. A shop or faction look's art is a worn
// set, fetched on need, and nothing in a hunt asked for it. Now a look whose art is not in yet is asked for, and its hero keeps the look it was
// last drawn in (else its role's) until it lands, or for good if its manifest never does. Display only.
import { outfitSprite } from '../data/hunt-outfits.js';

/**
 * One scene's wardrobe, over the art of the World pane showing it. The scene outlives the pane it was made in, and each pane has its own
 * sprite book, so `show` hands it the newest pane's, each frame. `rest` lets go of the pane once the frame is drawn: its `wear` reaches the
 * pane's whole DOM, and a hero nobody is viewing must not keep a closed pane alive (tests/perf-budget.mjs PB-LEAK).
 * @param {{book: object, wear?: (id: string) => boolean}} pane
 *   wear  (sprite id) => can it be drawn now? A worn set's look is asked for here (src/world/worn-sets.js ready); none: every look is in
 */
export function createWardrobe(pane) {
  let art = pane;
  const worn = new Map();   // hero unit -> the look it was last drawn in
  /* a sprite the book has no art for answers its stub record (world/core/book.js STUB_SPRITE) */
  const drawable = (id) => { if (art.wear && !art.wear(id)) return false; const s = art.book.sprite(id); return !!s && !s.stub; };
  return {
    worn,
    show(p) { art = { book: p.book, wear: p.wear }; },
    rest() { if (art.wear) art = { book: art.book }; },
    book: { sprite: (id) => art.book.sprite(id), frames: (id, anim, dir) => art.book.frames(id, anim, dir) },
    /** The sprite hero `u` is drawn in now: its look `id`, else its last one, else its role's. */
    wearing(u, id, role) {
      if (drawable(id)) { worn.set(u, id); return id; }
      const was = worn.get(u);
      return was && drawable(was) ? was : outfitSprite(null, role);
    },
  };
}
