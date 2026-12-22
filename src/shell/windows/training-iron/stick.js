// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron/stick.js — THE TALLY STICK (?ui=iron; the owner's approved Training window, 2026-12-22): a notched stick from
// this level to the next, burnt as far as the skill has come, alight at its tip while the hero trains, lined with brass as far as the gold goes.
//
// A picture of three numbers its caller read; drawn at 1 art px and shown at 2. The flame steps with the window's own paint, no clock here.
// ════════════════════════════════════════════════════════════════════════
const HIGH = 17, NOTCHES = 12;
const RIM = '#050607', WOOD = '#5d4126', WOOD_HI = '#7a5733', WOOD_LO = '#3c2917', GRAIN = ['#523820', '#694a2b'], NOTCH = '#1a100a', NOTCH_HI = '#8a6440';
const BRASS = '#c79a4a', BRASS_LO = '#8a5f28', PIN = ['#d8b46c', '#ffe9b8'], CHAR = ['#7c3a1c', '#a8552a'], EMBER = ['#c8662e', '#f0a04a'], TIP = '#ffd994', ASH = '#3a1408';

/** Where along a stick `w` art px wide the share `v` (0 to 1) stands. */
export const along = (w, v) => 5 + Math.round((w - 10) * v);

/** Draw it on `c`, `w` art px wide. `reach` and `done` are shares of the level (0 to 1); `pin` marks the reach; `frame` counts the flame's steps, null when out. */
export function paintStick(c, w, { reach, done, pin, frame }) {
  if (c.width !== w || c.height !== HIGH) { c.width = w; c.height = HIGH; }
  const x = c.getContext('2d');
  if (!x) return;
  const r = (X, Y, A, B, k) => { x.fillStyle = k; x.fillRect(X, Y, A, B); };
  let seed = 9;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  x.clearRect(0, 0, w, HIGH);
  r(1, 2, w - 2, 13, RIM); r(0, 4, w, 9, RIM);
  r(2, 3, w - 4, 11, WOOD); r(1, 5, w - 2, 7, WOOD); r(2, 3, w - 4, 2, WOOD_HI); r(2, 12, w - 4, 2, WOOD_LO);
  for (let i = 0; i < w * 1.1; i++) { const X = 3 + Math.floor(R() * (w - 8)), Y = 5 + Math.floor(R() * 7), W = 2 + Math.floor(R() * 7); r(X, Y, Math.min(W, w - 2 - X), 1, GRAIN[R() < 0.5 ? 0 : 1]); }
  const to = along(w, reach), burnt = along(w, done);
  for (let i = 0; i < NOTCHES; i++) {
    const X = along(w, i / NOTCHES), B = Math.min(along(w, (i + 1) / NOTCHES), to);
    if (i) for (let y = 3; y < 9; y++) { const s = Math.max(0, Math.floor((9 - y) / 3)); r(X - s, y, s * 2 + 1, 1, NOTCH); r(X + s, y, 1, 1, NOTCH_HI); }
    if (X < to) { const W = Math.max(1, B - X - 5); r(X + 3, 10, W, 2, BRASS); r(X + 3, 11, W, 1, BRASS_LO); }
  }
  if (done > 0) {
    const lit = frame !== null;
    for (let X = 5; X < burnt; X++) {
      const back = burnt - X;
      r(X, 9, 1, 3, !lit ? CHAR[(X * 7) % 5 < 2 ? 1 : 0] : back < 4 ? TIP : EMBER[(X * 7 + (frame >> 1)) % 5 < 2 ? 1 : 0]);
      if ((X * 13) % 7 < 3) r(X, 8, 1, 1, ASH);
    }
    if (lit) { const f = frame % 3; r(burnt - 1, 5 - (f % 2), 2, 5, EMBER[1]); r(burnt, 3 + (f % 2), 1, 4, TIP); }
  }
  if (pin) { r(to - 2, 1, 5, 15, RIM); r(to - 1, 1, 3, 14, PIN[0]); r(to, 2, 1, 12, PIN[1]); }
}
