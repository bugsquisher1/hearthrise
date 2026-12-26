// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/binding.js — THE OPEN BOOK ITSELF (?ui=iron): leather boards, bronze corners, the leaves under the open two, the
// sewn gutter, the index's ruled margin and the ribbon; a mastered creature's page has gilt edges and an illuminated border.
//
//   drawBook(doc, cv, W, H, o)   draws it W x H screen px (one art px is two); o: { index: the margin's width, mid: where
//                                the spine stands (the middle unless given), gilt }.
//                                Answers where the paper lies: { x0, x1, y0, y1, mid, ix } in screen px
//   turnLeaf(doc, host, at, dir) a leaf swings across the gutter in four drawn steps; nothing where the player asked for less motion
// ════════════════════════════════════════════════════════════════════════
import { still } from '../town-iron/strip.js';
import { sheet, penOn, rng } from './inks.js';

/* the leaves under the open one, nearest first, and the gilt ones */
const LEAVES = ['shade', 'pale', 'rule', 'tan', 'paper', 'rule', 'fold', 'edge'];
const GILT = ['gold0', 'gold3', 'gold1', 'gold2', 'gold4', 'gold1', 'gold2', 'goldInk'];
/* the gutter's shadow: how far out each step lies, how wide it is */
const GUTTER = [['edge', 0, 1], ['rule', 1, 2], ['shade', 3, 2], ['fold', 5, 3], ['tan', 8, 4], ['pale', 12, 5]];
/* the illuminated border's leafwork, by the room there is for it */
const VINE = ['.###...#.#..', '#####.#...##', '.###...#.#..'];
const VINE_TALL = ['..#.....#...', '.###...#.#..', '#####.#...##', '.###...#.#..', '..#.....#...'];

export function drawBook(doc, cv, W, H, o) {
  const w = W >> 1, h = H >> 1, m = o.one ? 12 : (o.mid || w) >> 1;
  cv.width = w; cv.height = h;
  Object.assign(cv.style, { width: w * 2 + 'px', height: h * 2 + 'px' });
  const g = cv.getContext('2d'), P = penOn(doc, g), rnd = rng(4177);
  const at = { x0: 12, x1: w - 12, y0: 5, y1: h - 12 };
  boards(P, w, h, o.one ? 0 : m, rnd);
  leaves(P, m, at, o.gilt, rnd);
  paper(P, at, rnd);
  const ends = () => { for (const [x, y, sx, sy] of [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]]) corner(P, x, y, sx, sy); };
  if (o.one) {   // a phone held upright: one page, with no spine, index column or ribbon beside it
    if (o.gilt) border(P, { l0: at.x0 + 1, l1: m + 1, r0: m + 1, r1: at.x1 - 1, y0: at.y0, y1: at.y1, tall: false }, rnd);
    ends();
    return { x0: at.x0 * 2, x1: at.x1 * 2, y0: at.y0 * 2, y1: at.y1 * 2, mid: m * 2, ix: m * 2 };
  }
  gutter(P, m, at);
  const ix = at.x0 + 4, wide = o.index >> 1;
  g.globalAlpha = 0.34; P('fold', ix - 4, at.y0 + 1, wide + 4, at.y1 - at.y0 - 2); g.globalAlpha = 1;
  P('wax', ix + wide, at.y0 + 3, 1, at.y1 - at.y0 - 6); P('waxPale', ix + wide + 2, at.y0 + 3, 1, at.y1 - at.y0 - 6);
  if (o.gilt) border(P, { l0: ix + wide + 4, l1: m - 9, r0: m + 10, r1: at.x1 - 1, y0: at.y0, y1: at.y1, tall: H > 640 }, rnd);
  ends();
  ribbon(P, m + 5, h, at);
  return { x0: at.x0 * 2, x1: at.x1 * 2, y0: at.y0 * 2, y1: at.y1 * 2, mid: m * 2, ix: ix * 2 };
}

function boards(P, w, h, m, rnd) {
  P('void', 0, 1, w, h - 1); P('void', 1, 0, w - 2, h); P('hide3', 1, 1, w - 2, h - 2);
  P('hide6', 1, 1, w - 2, 1); P('hide5', 1, 1, 1, h - 2); P('hide0', 1, h - 2, w - 2, 1); P('hide0', w - 2, 1, 1, h - 2);
  for (let i = 0; i < w; i++) {
    const x = 1 + Math.floor(rnd() * (w - 2)), y = rnd() < 0.5 ? 2 + Math.floor(rnd() * 3) : h - 5 + Math.floor(rnd() * 3);
    P(rnd() < 0.5 ? 'hide4' : 'hide1', x, y, 1 + Math.floor(rnd() * 2), 1);
  }
  if (!m) return;
  P('hide1', m - 7, 1, 14, h - 2); P('hide5', m - 7, 1, 1, h - 2); P('hide0', m + 6, 1, 1, h - 2);
}

/* the leaves under this one, cut a little unevenly */
function leaves(P, m, { x0, x1, y0, y1 }, gilt, rnd) {
  const tall = y1 - y0;
  for (let i = 7; i >= 0; i--) {
    const c = (gilt ? GILT : LEAVES)[i], o = i + 1, l = (i * 5) % 3, r = (i * 7) % 3, a = (i * 3) % 4, b = (i * 5) % 4;
    P(c, x0 - o, y0 + o - (i > 5 ? 1 : 0) + l, 1, tall - l); P(c, x1 - 1 + o, y0 + o + r, 1, tall - r);
    if (m > x0) P(c, x0 - o + a, y1 - 1 + o, m - x0 - a + o - 6 - i, 1);
    const from = m > x0 ? m + 6 + i : x0 - o + a;
    P(c, from, y1 - 1 + o, x1 - from + o - b, 1);
  }
  for (let i = 0; i < 26; i++) {
    const left = rnd() < 0.5, y = y0 + 10 + Math.floor(rnd() * (tall - 30)), k = 1 + Math.floor(rnd() * 7), long = 3 + Math.floor(rnd() * 14), lit = rnd();
    P(gilt ? (lit < 0.35 ? 'gold0' : 'gold5') : lit < 0.5 ? 'edge' : 'bright', left ? x0 - k : x1 - 1 + k, y, 1, long);
  }
  P('void', x0 - 9, y0 + 8, 1, tall); P('void', x1 + 8, y0 + 8, 1, tall); P('void', x0 - 9, y1 + 8, x1 - x0 + 18, 1);
}

function paper(P, { x0, x1, y0, y1 }, rnd) {
  const w = x1 - x0, h = y1 - y0;
  P('paper', x0, y0, w, h); P('bright', x0, y0, w, 1); P('shade', x0, y1 - 1, w, 1);
  for (let i = 0; i < w * h / 26; i++) {
    const k = rnd();
    P(k < 0.55 ? 'fleck' : k < 0.85 ? 'light' : 'tan', x0 + Math.floor(rnd() * (w - 2)), y0 + 1 + Math.floor(rnd() * (h - 3)), k > 0.96 ? 2 : 1, 1);
  }
  ['shade', 'tan', 'fold2', 'pale'].forEach((c, i) => { P(c, x0 + i, y0 + i, 1, h - 2 * i); P(c, x1 - 1 - i, y0 + i, 1, h - 2 * i); P(c, x0 + i, y1 - 1 - i, w - 2 * i, 1); });
  /* age, gathered where hands turn the page */
  for (const [cx, cy] of /** @type {number[][]} */ ([[x0 + 5, y1 - 6], [x1 - 6, y0 + 5], [x1 - 9, y1 - 8]])) for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.3, d = rnd() * rnd() * 18, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
    if (x > x0 && x < x1 && y > y0 && y < y1) P('fold', x, y);
  }
}

/* a soft binding shadow and the sewn thread */
function gutter(P, m, { y0, y1 }) {
  for (const [c, out, wide] of /** @type {[string, number, number][]} */ (/** @type {any} */ (GUTTER))) { P(c, m - out - wide, y0, wide, y1 - y0); P(c, m + out, y0, wide, y1 - y0); }
  P('deep', m - 1, y0, 2, y1 - y0);
  for (let i = 13; i < 34; i++) for (let y = y0 + (i % 2); y < y1; y += 2) {
    if (i <= 16 && (i + y) % 4 === 0) continue;
    P(i < 22 ? 'tan' : 'fleck', m - 1 - i, y); P(i < 22 ? 'tan' : 'fleck', m + i, y);
  }
  for (let y = y0 + 14; y < y1 - 10; y += 26) { P('bone', m - 1, y, 2, 9); P('rule', m - 1, y + 4, 2, 1); }
}

/* gold leaf between two dark rules, red lozenges and leaves, a boss at each outer corner */
function border(P, b, rnd) {
  const vine = b.tall ? VINE_TALL : VINE, n = vine.length, t = n + 2;
  const band = (X, Y, L, down) => {
    const q = (c, a, s, la, ls) => (down ? P(c, X + s, Y + a, ls, la) : P(c, X + a, Y + s, la, ls));
    q('goldInk', 0, 0, L, t); q('gold2', 0, 1, L, n);
    for (let a = 0; a < L; a++) for (let s = 0; s < n; s++) {
      if (vine[s][a % 12] === '#') q(a % 12 < 5 ? 'wax' : 'gold3', a, s + 1, 1, 1);
      else if (rnd() < 0.09) q(rnd() < 0.4 ? 'gold5' : 'gold3', a, s + 1, 1, 1);
    }
  };
  const boss = (X, Y) => {
    P('deep', X - 1, Y - 1, 11, 11); P('gold2', X, Y, 9, 9); P('gold5', X, Y, 9, 1); P('gold3', X, Y, 1, 9); P('goldInk', X, Y + 8, 9, 1); P('goldInk', X + 8, Y, 1, 9);
    P('wax', X + 2, Y + 2, 5, 5); P('wax', X + 3, Y + 1, 3, 7); P('wax', X + 1, Y + 3, 7, 3); P('gold3', X + 3, Y + 3, 3, 3); P('gold5', X + 4, Y + 4);
  };
  band(b.l0, b.y0, b.l1 - b.l0, false); band(b.l0, b.y1 - t, b.l1 - b.l0, false);
  band(b.r0, b.y0, b.r1 - b.r0, false); band(b.r0, b.y1 - t, b.r1 - b.r0, false); band(b.r1 - t, b.y0, b.y1 - b.y0, true);
  boss(b.r1 - 9, b.y0); boss(b.r1 - 9, b.y1 - 9);
}

/* a bronze corner, cut on the diagonal */
function corner(P, X, Y, sx, sy) {
  for (let i = 0; i < 9; i++) { const L = 9 - i; P('brass', sx > 0 ? X : X - L + 1, Y + sy * i, L, 1); P('void', sx > 0 ? X + L : X - L, Y + sy * i); }
  P(sy > 0 ? 'brassTop' : 'brassLo', sx > 0 ? X : X - 8, Y, 9, 1); P(sx > 0 ? 'brassHi' : 'brassLo', X, sy > 0 ? Y : Y - 8, 1, 9);
  P('glint', sx > 0 ? X + 2 : X - 3, sy > 0 ? Y + 2 : Y - 3, 2, 2); P('brassLo', sx > 0 ? X + 3 : X - 2, sy > 0 ? Y + 3 : Y - 2);
}

function ribbon(P, x, h, { y0, y1 }) {
  P('ribbon', x, 0, 5, h - 1); P('waxHi', x, 0, 1, h - 1); P('waxLo', x + 4, 0, 1, h - 1); P('shade', x + 5, y0, 1, y1 - y0);
  for (let y = 2; y < h; y += 3) P('wax', x + 2, y);
  P('void', x, h - 1); P('hide1', x + 2, h - 2, 1, 2);
}

/* each step's side of the gutter and how much of the page the leaf covers */
const SWING = [[1, 0.78], [1, 0.36], [-1, 0.4], [-1, 0.82]];
const STEP_MS = 55;
export function turnLeaf(doc, host, at, dir) {
  const win = doc.defaultView;
  for (const old of host.querySelectorAll('.bk-turn')) old.remove();
  if (!at || still(doc)) return;
  const h = (at.y1 - at.y0) >> 1, full = (at.x1 - at.mid) >> 1, { cv } = sheet(doc, full, h, 'bk-turn');
  Object.assign(cv.style, { top: at.y0 + 'px', height: h * 2 + 'px' });
  host.append(cv);
  let i = 0;
  const step = () => {
    if (i >= SWING.length || !cv.isConnected) { cv.remove(); return; }
    const [side, share] = SWING[i++], s = side * dir, w = Math.max(4, Math.round(full * share));
    cv.width = w;
    Object.assign(cv.style, { width: w * 2 + 'px', left: (s > 0 ? at.mid : at.mid - w * 2) + 'px' });
    const P = penOn(doc, cv.getContext('2d')), tones = ['bone', 'paper', 'tan', 'shade'];
    for (let j = 0; j < 4; j++) P(tones[s > 0 ? 3 - j : j], Math.floor(w * j / 4), 0, Math.ceil(w / 4) + 1, h);
    P('rule', s > 0 ? w - 1 : 0, 0, 1, h); P('faint', s > 0 ? 0 : w - 1, 0, 1, h);
    win.setTimeout(step, STEP_MS);
  };
  step();
}
