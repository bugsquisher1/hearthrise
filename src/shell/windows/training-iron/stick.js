// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron/stick.js — THE TALLY STICK (?ui=iron; the owner's approved Training window, 2026-12-22): a notched stick from
// this level to the next, burnt as far as the skill has come, alight at its tip while the hero trains, lined with brass as far as the gold goes.
//
// A picture of three numbers its caller read; drawn at 1 art px and shown at 2. The flame steps with the window's own paint, no clock here.
// ════════════════════════════════════════════════════════════════════════
export const HIGH = 17;
const NOTCHES = 12;
/* its colors, each a token (src/styles/tokens.css), read once a page: the wood and its grain, a notch, the brass, the char, the ember */
const TOKENS = ['--k-void', '--k-mk-sack-0', '--k-mk-sack-1', '--k-map-ink', '--k-mk-gutter', '--k-mk-page-lo', '--k-mk-plate-ink', '--k-mk-sack-2', '--k-mk-coin-3', '--k-mk-coin-1', '--k-mk-brass', '--k-btn-sel', '--k-job-2', '--k-count-bg', '--k-ember-1', '--k-ember-3', '--k-new', '--k-mk-hide-0'];
let INKS = null;
function inks(c) {
  if (INKS) return INKS;
  const css = c.ownerDocument.defaultView.getComputedStyle(c.ownerDocument.documentElement), read = TOKENS.map((n) => css.getPropertyValue(n).trim());
  if (read.every(Boolean)) INKS = read;
  return read;
}

/** Where along a stick `w` art px wide the share `v` (0 to 1) stands. */
export const along = (w, v) => 5 + Math.round((w - 10) * v);

/** Draw it on `c`, `w` art px wide. `reach` and `done` are shares of the level (0 to 1); `pin` marks the reach; `frame` counts the flame's steps, null when out. */
export function paintStick(c, w, { reach, done, pin, frame }) {
  if (c.width !== w || c.height !== HIGH) { c.width = w; c.height = HIGH; }
  const x = c.getContext('2d');
  if (!x) return;
  const [RIM, WOOD, WOOD_HI, WOOD_LO, GRAIN_LO, GRAIN_HI, NOTCH, NOTCH_HI, BRASS, BRASS_LO, PIN_LO, PIN_HI, CHAR_LO, CHAR_HI, EMBER_LO, EMBER_HI, TIP, ASH] = inks(c);
  const r = (X, Y, A, B, k) => { x.fillStyle = k; x.fillRect(X, Y, A, B); };
  let seed = 9;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  x.clearRect(0, 0, w, HIGH);
  r(1, 2, w - 2, 13, RIM); r(0, 4, w, 9, RIM);
  r(2, 3, w - 4, 11, WOOD); r(1, 5, w - 2, 7, WOOD); r(2, 3, w - 4, 2, WOOD_HI); r(2, 12, w - 4, 2, WOOD_LO);
  for (let i = 0; i < w * 1.1; i++) { const X = 3 + Math.floor(R() * (w - 8)), Y = 5 + Math.floor(R() * 7), W = 2 + Math.floor(R() * 7); r(X, Y, Math.min(W, w - 2 - X), 1, R() < 0.5 ? GRAIN_LO : GRAIN_HI); }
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
      r(X, 9, 1, 3, !lit ? ((X * 7) % 5 < 2 ? CHAR_HI : CHAR_LO) : back < 4 ? TIP : ((X * 7 + (frame >> 1)) % 5 < 2 ? EMBER_HI : EMBER_LO));
      if ((X * 13) % 7 < 3) r(X, 8, 1, 1, ASH);
    }
    if (lit) { const f = frame % 3; r(burnt - 1, 5 - (f % 2), 2, 5, EMBER_HI); r(burnt, 3 + (f % 2), 1, 4, TIP); }
  }
  if (pin) { r(to - 2, 1, 5, 15, RIM); r(to - 1, 1, 3, 14, PIN_LO); r(to, 2, 1, 12, PIN_HI); }
}
