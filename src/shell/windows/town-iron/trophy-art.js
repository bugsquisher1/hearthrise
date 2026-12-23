// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/trophy-art.js — THE HOUSE'S TROPHIES, DRAWN (?ui=iron): a creature's head in its oak and gilt frame, one art pixel
// to two screen pixels, hung in the scene, on the counter's oak wall and on the room's door. ./trophies.js says which heads there are.
//
//   headsIn(doc, ids, again)   true once every head of `ids` is in; else `again` runs when they are
//   hangTrophy(r, x, g, id)    the first of them on the wall of the property drawn, where nothing the player has built stands
//   trophyPicture(id, w, h)    a framed head on its own, w by h art px; trophyMark(id, n) its small square for the room's door
// ════════════════════════════════════════════════════════════════════════
import { headPathFor } from '../../../data/monster-art.js';
import { heldImage } from '../../../render/images.js';
import { pxCanvas, rn } from './brush.js';

/* ── THE HEADS, each asked for once a page: the head once it is in, null while it is on its way, false when it never came (its frame hangs empty) ── */
const HEADS = new Map();
export function headsIn(doc, ids, again) {
  const want = ids.filter((id) => !HEADS.has(id) && headPathFor(id));
  if (!/^http/.test(doc.baseURI || '')) return true;
  const v = new URL(import.meta.url).search;
  for (const id of want) HEADS.set(id, null);
  if (want.length) Promise.all(want.map((id) => heldImage(doc, headPathFor(id) + v).then((image) => HEADS.set(id, image), () => HEADS.set(id, false)))).then(again);
  return ids.every((id) => HEADS.get(id) !== null);
}

/* ── THE FRAME: oak in a gilt lip, the head on dark cloth, a brass plate under it when there is room ── */
const HEAD = 32;
function frame(r, x, X, Y, W, H, id) {
  const plate = H - W >= 4, w = W - 8, h = H - 8 - (plate ? 5 : 0), head = HEADS.get(id);
  r(X + 1, Y + 2, W, H, 'rgba(0,0,0,.45)');
  r(X, Y, W, H, '#120c07'); r(X + 1, Y + 1, W - 2, H - 2, '#5a3a22'); r(X + 1, Y + 1, W - 2, 1, '#a8784a'); r(X + 1, Y + 1, 1, H - 2, '#8a5c36'); r(X + 1, Y + H - 2, W - 2, 1, '#33200f');
  r(X + 3, Y + 3, w + 2, h + 2, '#a8792c'); r(X + 3, Y + 3, w + 2, 1, '#f0cf7e'); r(X + 3, Y + h + 4, w + 2, 1, '#6e4d1c');
  r(X + 4, Y + 4, w, h, '#1d1714'); r(X + 4, Y + 4, w, 1, '#0c0806');
  if (head) { const cw = Math.min(w, HEAD), ch = Math.min(h, HEAD); x.drawImage(head, (HEAD - cw) >> 1, Math.min(2, HEAD - ch), cw, ch, X + 4 + ((w - cw) >> 1), Y + 4 + h - ch, cw, ch); }
  if (plate) { const p = Math.min(16, w - 4), a = X + ((W - p) >> 1); r(a, Y + H - 6, p, 4, '#6e4d1c'); r(a, Y + H - 6, p, 3, '#c99a45'); r(a, Y + H - 6, p, 1, '#f0cf7e'); r(a + 3, Y + H - 5, p - 6, 1, '#6e4d1c'); }
}

/* where the walls are bare at every property (or hold only a window or a picture): over the chests, on the landing, over the Keep's bunk, in the Castle's great frame */
const SPOTS = Object.freeze([(g) => [g.split + (g.sw0 >> 1) - 13, g.gt + 5, 30, 30], (g) => [g.split + (g.sw0 >> 1) - 13, g.gt + 5, 30, 30], (g) => [g.split - 33, g.ut + 9, 30, 30], (g) => [g.split - 33, g.ut + 7, 30, 30],
  (g) => [g.split + 16, g.ut + 6, 30, 30], (g) => { const h = Math.min(38, g.gt - 4 - g.ut - 24) + 4; return [g.split - (g.sw >> 1) - 15, g.ut + 9, 30, h]; }]);
/** Hang `id` on the wall of the property `g` is (./home-land.js homeGeo). */
export const hangTrophy = (r, x, g, id) => { const [X, Y, W, H] = SPOTS[g.t]({ ...g, sw0: g.HX + g.HW - g.split }); frame(r, x, X, Y, W, H, id); };
export const trophyPicture = (id, w, h) => pxCanvas(w, h, (r, x) => frame(r, x, 0, 0, w - 1, h - 2, id));
/** The room's own mark on its door: the same head in a gilt line, `n` art px square. */
export const trophyMark = (id, n) => pxCanvas(n, n, (r, x) => {
  const head = HEADS.get(id), at = (HEAD - n + 2) >> 1;
  r(0, 0, n, n, '#a8792c'); r(0, 0, n, 1, '#f0cf7e'); r(1, 1, n - 2, n - 2, '#1d1714');
  if (head) x.drawImage(head, at, at - 2, n - 2, n - 2, 1, 1, n - 2, n - 2);
});

/* oak boards, darker under the rail each row hangs from */
export function oak(r, w, h, rails) {
  const n = rn(59);
  for (let X = 0; X < w; X += 15) {
    r(X, 0, 15, h, n() < 0.4 ? '#3f2a1b' : '#38251a'); r(X, 0, 1, h, '#1f140c'); r(X + 1, 0, 1, h, '#4d3524');
    for (let k = 0; k < h / 24; k++) r(X + 4 + ((n() * 8) | 0), (n() * h) | 0, 1, 5 + ((n() * 9) | 0), '#2b1c12');
  }
  for (const Y of rails) { r(0, Y, w, 5, '#120c07'); r(0, Y, w, 4, '#5a3a22'); r(0, Y, w, 1, '#8a5c36'); r(0, Y + 5, w, 3, 'rgba(0,0,0,.3)'); }
}
