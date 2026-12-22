// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/early-art.js — THE CACHE WINDOW'S DRAWN PIECES (?ui=iron): the stone the rewards stand on and a pile of coins, drawn at
// one art px with the skin's own tokens (src/styles/tokens.css), so no picture is asked for. Display only.
//   drawStone(doc, canvas, places)   the stone, `places` equal parts · drawCoins(doc, canvas)   the pile
// ════════════════════════════════════════════════════════════════════════
export const STONE = Object.freeze({ place: 110, h: 14 });
export const COINS = Object.freeze([26, 18]);

/* a token's color, or null before the sheet has landed */
const inks = (doc, names) => {
  const css = doc.defaultView.getComputedStyle(doc.documentElement), out = names.map((n) => css.getPropertyValue(n).trim());
  return out.every(Boolean) ? out : null;
};
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

/* `canvas` at w x h, colored from the live page `doc` (a piece fresh from a template has no page yet), drawn once by `draw(box)`; false while its colors are not there yet */
function once(doc, canvas, w, h, names, draw) {
  const c = inks(doc, names);
  if (!c) return false;
  if (canvas.getAttribute('data-drawn') === w + 'x' + h) return true;
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  draw((x, y, bw, bh, i) => { g.fillStyle = c[i]; g.fillRect(x, y, bw, bh); });
  canvas.setAttribute('data-drawn', w + 'x' + h);
  return true;
}

export const drawStone = (doc, canvas, places) => once(doc, canvas, places * STONE.place, STONE.h, ['--m-void', '--m-iron-0', '--m-iron-1', '--m-iron-2', '--m-raised'], (box) => {
  const w = places * STONE.place;
  box(0, 1, w, 1, 0); box(0, 2, w, 5, 2); box(0, 7, w, 1, 0); box(0, 8, w, 4, 4); box(0, 8, w, 1, 1); box(0, 12, w, 1, 0);
  for (let x = 0; x < w; x++) {
    if (hash(x, 1) > 0.3) box(x, 2, 1, 1, 3);
    for (let y = 3; y < 7; y++) if (hash(x, y) < 0.12) box(x, y, 1, 1, 1);
  }
  for (let i = 1; i < places; i++) { box(i * STONE.place, 2, 1, 5, 0); box(i * STONE.place, 8, 1, 4, 0); }
});

export const drawCoins = (doc, canvas) => once(doc, canvas, COINS[0], COINS[1], ['--k-mk-coin-0', '--k-mk-coin-1', '--k-mk-coin-2', '--k-mk-coin-3', '--k-mk-coin-4'], (box) => {
  const pile = (x, y, n) => {
    for (let i = 0; i <= n; i++) {
      const at = y - i * 2;
      box(x, at, 9, 3, 0); box(x + 1, at, 7, 2, i === n ? 4 : i % 2 ? 3 : 2); if (i < n) box(x + 1, at, 7, 1, 4);
    }
    box(x + 3, y - n * 2 + 1, 3, 1, 3);
  };
  pile(1, 14, 3); pile(16, 14, 4); pile(8, 15, 5);
});
