// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-art.js — THE WEIGHHOUSE'S LEDGER, DRAWN (?ui=iron; the owner-approved Market, 2026-12-22,
// art/ui-concepts/2026-12-21/market): the bound book, the book clasped shut, and the price chart as a page of it.
//
// Every canvas here is drawn at one art pixel to two screen pixels, in the page's own tokens (--k-mk-*, --k-*, --m-*: src/styles/tokens.css).
// Fixed noise, so a page is the same page on every draw. Nothing here knows a server number but the chart, which draws the days it is given.
//   inks(doc)                         the tokens as { name: colour }, read once they are here
//   drawBook(canvas, wide)            the open ledger; `wide` a double page with its gutter
//   drawClosed(canvas)                the ledger clasped shut
//   drawChart(canvas, days, typical, words, hot)   30 days of prices; the day under a pointer comes from chartDayAt(canvas, x)
// ════════════════════════════════════════════════════════════════════════
import { whole } from '../../../render/format.js';

const NAMES = Object.freeze(['k-void', 'k-label', 'k-value', 'k-head', 'k-paper', 'k-paper-e1', 'k-paper-e2', 'k-paper-e3', 'k-map-ink', 'k-map-wax', 'k-map-mark', 'k-bronze', 'k-bronze-d', 'k-bronze-dd', 'k-xp-0', 'k-ember-2',
  'm-paper-0', 'm-paper-2', 'm-paper-4', 'm-coal-3', 'k-mk-hide-0', 'k-mk-hide-1', 'k-mk-hide-2', 'k-mk-hide-3', 'k-mk-hide-4', 'k-mk-hide-5', 'k-mk-hide-6', 'k-mk-gutter', 'k-mk-page-lo', 'k-mk-stitch', 'k-mk-tool',
  'k-mk-ribbon', 'k-mk-fleck', 'k-mk-fold-0', 'k-mk-fold-1', 'k-mk-brass', 'k-mk-brass-lo', 'k-mk-glint', 'k-mk-slab-0', 'k-mk-slab-1', 'k-mk-slab-2', 'k-mk-slab-3', 'k-mk-front', 'k-mk-front-lo', 'k-mk-front-hi',
  'k-mk-shade-0', 'k-mk-shade-1', 'k-mk-shade-2', 'k-mk-shade-3', 'k-mk-shade-pan', 'k-mk-iron-0', 'k-mk-iron-1', 'k-mk-iron-2', 'k-mk-iron-3', 'k-mk-iron-4', 'k-mk-iron-5', 'k-mk-sack-0', 'k-mk-sack-1', 'k-mk-sack-2',
  'k-mk-coin-0', 'k-mk-coin-1', 'k-mk-coin-2', 'k-mk-coin-3', 'k-mk-coin-4', 'k-mk-seal-hi', 'k-mk-ink-gold']);
let INKS = null;
/** The page's tokens this window draws with, by their name without its lane prefix ('hide-3', 'paper', 'brass'). */
export function inks(doc) {
  if (INKS) return INKS;
  const css = doc.defaultView.getComputedStyle(doc.documentElement);
  const got = Object.fromEntries(NAMES.map((n) => [n.replace(/^k-mk-|^k-|^m-/, ''), css.getPropertyValue('--' + n).trim()]));
  if (got['hide-0'] && got.paper) INKS = got;
  return got;
}

/** A repeatable run of numbers 0..1 from `seed` (Park and Miller). */
export function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/* one art pixel is two screen pixels; a canvas not laid out yet draws nothing */
function fit(cv) {
  const w = Math.floor(cv.parentNode.clientWidth / 2), h = Math.floor(cv.parentNode.clientHeight / 2);
  if (w < 40 || h < 40) return null;
  if (cv.width !== w) cv.width = w;
  if (cv.height !== h) cv.height = h;
  const g = cv.getContext('2d');
  return { g, w, h, r: (x, y, W, H, c) => { g.fillStyle = c; g.fillRect(x, y, W, H); } };
}

/* a leaf of parchment: the maps' own recipe */
function paper(doc, w, h) {
  const p = inks(doc), c = doc.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), R = rng(7);
  g.fillStyle = p.paper; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 26; i++) {
    const x = Math.floor(R() * w), y = Math.floor(R() * h), k = R();
    g.fillStyle = k < 0.55 ? p.fleck : k < 0.85 ? p['paper-0'] : p['paper-2'];
    g.fillRect(x, y, k > 0.97 ? 2 : 1, 1);
  }
  [p['paper-4'], p['paper-e1'], p['paper-e2'], p['paper-e3']].forEach((ink, i) => {
    g.fillStyle = ink;
    g.fillRect(i, i, w - 2 * i, 1); g.fillRect(i, h - 1 - i, w - 2 * i, 1); g.fillRect(i, i, 1, h - 2 * i); g.fillRect(w - 1 - i, i, 1, h - 2 * i);
  });
  g.globalAlpha = 0.18; g.fillStyle = p['paper-4'];
  for (let i = 0; i < w * h / 900; i++) g.fillRect(Math.floor(R() * w), Math.floor(R() * h), 2, 1);
  g.globalAlpha = 1;
  return c;
}

/** The open ledger: leather boards, the page block under the leaf, brass corners, a ribbon; `wide` adds the gutter and its stitches. */
export function drawBook(cv, wide) {
  const f = fit(cv);
  if (!f) return;
  const { g, w, h, r } = f, p = inks(cv.ownerDocument);
  g.clearRect(0, 0, w, h);
  r(1, 0, w - 2, h, p.void); r(0, 1, w, h - 2, p.void); r(1, 1, w - 2, h - 2, p['hide-3']);
  r(1, 1, w - 2, 1, p['hide-6']); r(1, 1, 1, h - 2, p['hide-5']); r(1, h - 2, w - 2, 1, p['hide-0']); r(w - 2, 1, 1, h - 2, p['hide-0']);
  const R = rng(41);
  for (let i = 0; i < (w + h) * 1.2; i++) {
    const e = R() < 0.5;
    r(e ? 1 + Math.floor(R() * (w - 3)) : (R() < 0.5 ? 2 : w - 4), e ? (R() < 0.5 ? 2 : h - 4) : 1 + Math.floor(R() * (h - 3)), 1, 1, p['hide-1']);
  }
  r(4, 4, w - 8, h - 8, p.void);
  for (let i = 0; i < 3; i++) { const c = i % 2 ? p['paper-e1'] : p['paper-0']; r(5, h - 6 - i, w - 10, 1, c); r(w - 6 - i, 5, 1, h - 10, c); }
  const px = 5, py = 5, pw = w - 13, ph = h - 13;
  g.drawImage(paper(cv.ownerDocument, pw, ph), px, py);
  r(px + pw, py, 1, ph, p['page-lo']); r(px, py + ph, pw, 1, p['page-lo']);
  if (wide) {
    const m = Math.floor(w / 2);
    [p['paper-4'], p['paper-e1'], p['fold-0'], p['paper-e2'], p['fold-1'], p['paper-e3']].forEach((c, i) => { r(m - 1 - i, py + 1, 1, ph - 2, c); r(m + 1 + i, py + 1, 1, ph - 2, c); });
    r(m, py, 1, ph, p.gutter);
    for (let y = py + 8; y < h - 16; y += 14) r(m - 1, y, 3, 1, p.stitch);
  }
  for (const [X, Y, fx, fy] of [[0, 0, 0, 0], [w - 1, 0, 1, 0], [0, h - 1, 0, 1], [w - 1, h - 1, 1, 1]]) {
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9 - i; j++) r(fx ? X - i : X + i, fy ? Y - j : Y + j, 1, 1, i === 0 || j === 0 ? p.brass : i + j === 8 ? p['bronze-dd'] : p['bronze-d']);
    r(fx ? X - 3 : X + 3, fy ? Y - 3 : Y + 3, 1, 1, p['xp-0']); r(fx ? X - 4 : X + 4, fy ? Y - 4 : Y + 4, 1, 1, p['brass-lo']);
  }
  const bx = wide ? Math.floor(w / 2) + 10 : w - 32;
  r(bx, 0, 6, 3, p.ribbon); r(bx, h - 3, 6, 3, p['map-wax']);
}

/** The ledger clasped shut: the Market is closed. */
export function drawClosed(cv) {
  const f = fit(cv);
  if (!f) return;
  const { w, h, r } = f, p = inks(cv.ownerDocument), R = rng(5);
  r(0, 0, w, h, p.void); r(1, 1, w - 2, h - 2, p['hide-3']); r(1, 1, w - 2, 1, p['hide-6']); r(1, h - 2, w - 2, 1, p['hide-0']);
  for (let i = 0; i < w * h / 38; i++) r(1 + Math.floor(R() * (w - 3)), 1 + Math.floor(R() * (h - 3)), R() < 0.2 ? 2 : 1, 1, R() < 0.5 ? p['hide-2'] : p['hide-4']);
  r(14, 1, 1, h - 2, p['hide-0']); r(15, 1, 1, h - 2, p['hide-5']);
  for (const i of [10, 12]) { r(16 + i, i, w - 28 - 2 * i, 1, p.tool); r(16 + i, h - 1 - i, w - 28 - 2 * i, 1, p.tool); r(16 + i, i, 1, h - 2 * i, p.tool); r(w - 13 - i, i, 1, h - 2 * i, p.tool); }
  for (const k of [0.24, 0.72]) {
    const y = Math.floor(h * k);
    r(w - 26, y, 26, 9, p.void); r(w - 25, y + 1, 25, 7, p['bronze-d']); r(w - 25, y + 1, 25, 1, p.brass); r(w - 25, y + 7, 25, 1, p['bronze-dd']); r(w - 21, y + 4, 2, 2, p['brass-lo']);
  }
}

/* ── THE CHART ───────────────────────────────────────────────────────────── */

const DAY = 86400000;
/** The server's daily rows on a 30-day line, oldest first: null for a day without a sale. Pure. */
export function chartDays(history, now) {
  const out = Array.from({ length: 30 }, () => null), today = Math.floor(now / DAY);
  for (const d of Array.isArray(history) ? history : []) {
    const at = d && typeof d.day === 'string' ? Date.parse(d.day) : NaN, avg = Number(d && d.avg_each);
    if (!Number.isFinite(at) || !(avg > 0)) continue;
    const i = 29 - (today - Math.floor(at / DAY));
    if (i >= 0 && i < 30) out[i] = { ago: 29 - i, avg: Math.round(avg), lo: Number(d.low) || Math.round(avg), hi: Number(d.high) || Math.round(avg), qty: Number(d.qty) || 0 };
  }
  return out;
}

const LEFT = 7, RIGHT = 32;
/** Which of the 30 days a pointer `x` screen pixels into the chart is on, or -1. */
export function chartDayAt(cv, x) {
  const i = Math.floor((x / 2 - LEFT) / ((cv.width / 2 - RIGHT - LEFT) / 30));
  return i >= 0 && i < 30 ? i : -1;
}

/**
 * A page of the ledger. Wash: the day's lowest to highest price. Ink: the day's average. Red dashes: Typical Price. Bars: how many sold,
 * today's in red. `words`: { sold, past, today }; `hot` the day under the pointer, or -1. The type is the canvas's own (iron-market.css).
 */
export function drawChart(cv, days, typical, words, hot) {
  const D = days.filter(Boolean), w = Math.floor(cv.parentNode.clientWidth / 2), h = Math.floor(cv.parentNode.clientHeight / 2);
  if (w < 60 || h < 28 || !D.length) return;
  const low = h < 40;   // a short window: the price line alone
  const doc = cv.ownerDocument, p = inks(doc), g = cv.getContext('2d'), css = doc.defaultView.getComputedStyle(cv);
  if (cv.width !== w * 2) cv.width = w * 2;
  if (cv.height !== h * 2) cv.height = h * 2;
  g.imageSmoothingEnabled = false;
  const hi = Math.max(...D.map((d) => d.hi), typical || 0), lo = Math.min(...D.map((d) => d.lo), typical || Infinity), most = Math.max(1, ...D.map((d) => d.qty));
  const x0 = LEFT, x1 = w - RIGHT, yB = h - 13, vH = low ? 0 : Math.max(8, Math.round(h * 0.14)), pT = low ? 6 : 8, pB = yB - vH - 4;
  const Y = (v) => Math.round(pT + (hi - v) / Math.max(1, hi - lo) * (pB - pT)), X = (i) => Math.round(x0 + i * (x1 - x0) / 30);
  const r = (a, b, c, d, k) => { g.fillStyle = k; g.fillRect(a * 2, b * 2, c * 2, d * 2); };
  g.drawImage(paper(doc, w, h), 0, 0, w * 2, h * 2);
  for (const y of [pT, pB]) for (let i = x0; i < x1; i += 3) r(i, y, 1, 1, p['paper-e1']);
  r(x0, yB, x1 - x0, 1, p['paper-4']);
  if (hot >= 0) r(X(hot), 4, X(hot + 1) - X(hot), yB - 4, p.stitch);
  days.forEach((d, i) => {
    if (!d) return;
    const a = X(i), W = X(i + 1) - a;
    for (let y = Y(d.hi); y <= Y(d.lo); y++) for (let k = 0; k < W; k++) r(a + k, y, 1, 1, (a + k + y) % 2 ? p['paper-e1'] : p['paper-e2']);
    if (low) return;
    const q = Math.max(1, Math.round(d.qty / most * vH));
    r(a, yB - q, Math.max(1, W - 1), q, i === 29 ? p['map-wax'] : p['paper-4']);
  });
  if (typical) for (let i = x0; i < x1; i += 5) r(i, Y(typical), 3, 1, p['map-wax']);
  let was = null;
  days.forEach((d, i) => {
    if (!d) { was = null; return; }
    const a = X(i), y = Y(d.avg);
    if (was !== null) r(a, Math.min(was, y), 1, Math.abs(was - y) + 1, p['map-ink']);
    r(a, y, X(i + 1) - a, 1, p['map-ink']);
    was = y;
  });
  const z = days[29];
  if (z) { const a = x1 - 1, y = Y(z.avg); r(a - 1, y - 2, 3, 5, p['map-ink']); r(a - 2, y - 1, 5, 3, p['map-ink']); r(a - 1, y - 1, 3, 3, p['map-wax']); r(a - 1, y - 1, 1, 1, p['seal-hi']); }
  const R = w * 2 - 11, yy = typical ? Y(typical) * 2 + 1 : -99, say = (s, x, y, c, al, bl, wt) => { g.font = wt + ' ' + css.fontSize + ' ' + css.fontFamily; g.fillStyle = c; g.textAlign = al; g.textBaseline = bl; g.fillText(s, x, y); };
  /* one price all month is one line, and says its number once */
  if (yy - pT * 2 > 14 || !typical) say(whole(hi), R, pT * 2 + 1, p['ink-gold'], 'right', 'middle', 700);
  if (lo !== hi && (pB * 2 - yy > 14 || !typical)) say(whole(lo), R, pB * 2 + 1, p['ink-gold'], 'right', 'middle', 700);
  if (typical) say(whole(typical), R, yy, p['map-wax'], 'right', 'middle', 700);
  if (!low) say(words.sold, R, yB * 2, p['map-mark'], 'right', 'alphabetic', 500);
  say(words.past, x0 * 2, h * 2 - 9, p['map-mark'], 'left', 'alphabetic', 500);
  say(words.today, x1 * 2 + 2, h * 2 - 9, p['map-mark'], 'right', 'alphabetic', 500);
}
