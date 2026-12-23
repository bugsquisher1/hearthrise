// src/shell/window-box.js — HOW BIG A RESIZABLE WINDOW IS: its smallest, its starting and its kept size, inside the World. Pure (no DOM);
// window-manager.js keeps which window is open and where, window-sizes.js the grip that drags it.

export const DOCK_EDGE = 12;
/* The smallest a resizable window gets (Chat: its tabs, three lines and its field). */
export const RESIZE_MIN = Object.freeze({ w: 280, h: 240 });   // Chat's head, tabs and input take 165: three lines of messages above them (2026-12-18)
/* A home-bl window's bottom edge above the World's: clear of the bottom-left widgets (Players online). */
export const HOME_BOTTOM = 44;
/* ...and under ?ui=iron, where nothing stands under it (the closed chat's plate goes while it is open). */
export const IRON_HOME_BOTTOM = 12;

/** The smallest `row` may be: under the switch (`iron`, desktop) its own `ironBox` ([w, h, min w, min h]: Chat is a plain box there), else RESIZE_MIN. */
export const minBox = (row, iron) => (iron && row.ironBox ? { w: row.ironBox[2], h: row.ironBox[3] } : RESIZE_MIN);

/** A resizable `row`'s size in the World `wd` {width, height}: `kept` {w, h} (the live or the saved one), else its starting size; clamped.
    `foot` is the room under a window at its home. */
export function boxOf(row, kept, wd, iron, foot) {
  const s = kept || {}, box = iron ? row.ironBox : null, min = minBox(row, iron);
  const w = Number.isFinite(s.w) ? s.w : box ? box[0] : Math.min(row.width, wd.width * (row.share || 1)), h = Number.isFinite(s.h) ? s.h : box ? box[1] : row.height;
  return {
    w: Math.round(Math.max(min.w, Math.min(Math.max(min.w, wd.width - 2 * DOCK_EDGE), w))),
    h: Math.round(Math.max(min.h, Math.min(Math.max(min.h, wd.height - foot - DOCK_EDGE), h))),
  };
}

/** Where a window of size `now` {w, h} stands when it was put at `at` {x, y}: whole inside the World. */
export const insideWorld = (at, now, wd) => ({ x: Math.round(Math.max(0, Math.min(wd.width - now.w, at.x))), y: Math.round(Math.max(0, Math.min(wd.height - now.h, at.y))) });
