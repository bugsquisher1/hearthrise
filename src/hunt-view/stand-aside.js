// src/hunt-view/stand-aside.js — WHERE A LIVING MONSTER IS DRAWN BESIDE ITS TILE (scene.js S12), and never on another monster.
//
// A1 BESIDE A HERO: engaged with him straight above or below (its swing, queued or last blow at him) or standing there, it is
//    drawn STAGGER tiles aside, never on his head. One walking past a hero keeps its line (QA 12-06 #7). The side it took is
//    kept, so a hero walking past beneath it never flips it across (LV-8).
// A2 ONE BODY A MONSTER (owner 2026-12-18, "a duplicate body staying there"): two neighbours aside toward each other stood 0.2
//    tile apart, one body with two heads. It takes the first spot (its side, the other side, its own tile, half a tile aside)
//    with no other living monster drawn within MIN_GAP; where none is free, the one furthest from its neighbours.
// A4 A BOSS NEVER STANDS OVER A HERO: a body wider than its tile, level with him or up to HIDES tiles below him, covers him. It is
//    drawn `clear` tiles to its own side of the nearest such hero (WIDE_MOST at most), his whole body in sight; between two of them it keeps its tile.
// A3 It slides to a new spot (SLIDE tiles a second), never pops.
//
// Pure but for its own state: places in tiles, `now` the scene's clock in ms.

const STAGGER = 0.4;   // A1: tiles a monster straight above or below a hero is drawn aside
const MIN_GAP = 0.5;   // A2: no two living monsters are drawn nearer than this (tiles)
const SLIDE = 4;       // A3: tiles a second
const HIDES = 2.2;     // A4: how far up behind a boss's body a hero is hidden (tiles)
const WIDE_MOST = 1;   // A4: the furthest it is drawn from its tile
const STALE_MS = 250;  // A3: a monster not drawn for this long stands at its spot at once

export function createStandAside() {
  const spots = new Map();   // unit -> { x, y (its tile's place), to (the shift it wants), shift (drawn), side, at }
  const nearest = (u, x, y, now) => {
    let d = Infinity;
    for (const [v, s] of spots) if (v !== u && Math.abs(s.y - y) < MIN_GAP && now - s.at <= STALE_MS) d = Math.min(d, Math.hypot(s.x + s.to - x, s.y - y));
    return d;
  };
  /* A4: the shift that clears every hero it would cover, or 0 */
  const clearOf = (p, heroes, clear) => {
    let side = 0, far = 0;
    for (const h of heroes) {
      const dx = p.x - h.x, up = p.y - h.y;
      if (up < 0 || up > HIDES || Math.abs(dx) >= clear) continue;
      const s = Math.sign(dx) || side || 1;
      if (side && s !== side) return 0;
      side = s;
      far = Math.max(far, clear - Math.abs(dx));
    }
    return side * Math.min(WIDE_MOST, far);
  };
  return {
    /** Monster `u`'s sideways shift at place `p`, `heroes` the heroes drawn this frame, `foe` the unit it fights, `clear` a big body's room (A4; 0 for a one-tile body). */
    shiftOf(u, p, foe, heroes, now, clear = 0) {
      const had = spots.get(u), was = had && now >= had.at && now - had.at <= STALE_MS ? had : null;
      let side = 0, w = 0;
      for (const h of heroes) {
        if (p.moving && foe !== h.unit) continue;   // walking: only toward the hero it fights (a monster passing by keeps its line)
        const dx = p.x - h.x;
        w = Math.max(0, 1 - Math.abs(dx) / 0.5) * Math.max(0, 1 - Math.abs(Math.abs(p.y - h.y) - 1) / 0.5);
        if (w > 0) { side = was && was.side ? was.side : dx > 0 || (dx === 0 && u % 2) ? 1 : -1; break; }
      }
      const s = side * STAGGER * w, edge = (was && was.side) || (u % 2 ? 1 : -1);
      let to = s, best = -1;
      if (w > 0 || !p.moving) for (const c of w > 0 ? [s, -s, 0] : [0, edge * MIN_GAP, -edge * MIN_GAP]) {
        const d = nearest(u, p.x + c, p.y, now);
        if (d > best) { best = d; to = c; }
        if (d >= MIN_GAP - 1e-6) break;
      }
      if (clear && !p.moving) to = clearOf(p, heroes, clear) || to;
      const step = was ? (SLIDE * (now - was.at)) / 1000 : Infinity;
      const shift = was ? was.shift + Math.max(-step, Math.min(step, to - was.shift)) : to;
      spots.set(u, { x: p.x, y: p.y, to, shift, side: Math.sign(to) || side, at: now });
      return shift;
    },
    /** The shift it was last drawn at (a corpse lies where it stood). */
    last: (u) => (spots.has(u) ? spots.get(u).shift : 0),
    /* the per-unit face scene.js prunes (S4), and a dead monster takes no room */
    delete: (u) => spots.delete(u), keys: () => spots.keys(), get size() { return spots.size; },
  };
}
