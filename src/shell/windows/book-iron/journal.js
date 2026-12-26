// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/journal.js — THE BOOK'S FULL-SIZE DRAWINGS (?ui=iron).
//
//   illustration(doc, id, W, H, o)   a creature on a pale wash: its ground's props in thin ink behind it, a hero for scale. o: { known, gilt, half }
//   poses(doc, id, W), bones(doc, id, W)   the Field Studies and the Anatomical Studies, W screen px wide
//   chart(doc, hunt, W, H, seen)     a hunting ground on the world map, ringed; a ground is in the pen alone until seen(hunt)
//   shelf(doc, W, H, pictures)       a skill's weapons, or creatures of rising Level, on one rule
// Fixed noise, so a page is the same drawing each time it is opened.
// ════════════════════════════════════════════════════════════════════════
import { SHEETS, EDGE, BLEED, CHART, INK_ROW } from '../../../data/hunt-chart.js';
import { sheet, show, rng, copyOf } from './inks.js';
import { LAND, portrait, half, bodyOf, anatomy, hero, habitat, landAt, sketches, headStudy } from './pictures.js';
import { library } from './model.js';

/* a 4 x 4 ordered dither: where a sketch thins out toward the edge of its wash */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/* the middle of what is drawn: some sprites carry empty room on one side */
function middleOf(doc, pic) {
  const d = copyOf(doc, pic).getContext('2d').getImageData(0, 0, pic.width, pic.height).data;
  let n = 0, sum = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 99) { n++; sum += (i >> 2) % pic.width; }
  return n ? Math.round(sum / n) : pic.width >> 1;
}

export function illustration(doc, id, W, H, o) {
  const w = W >> 1, h = H >> 1, { cv, g, P } = sheet(doc, w, h, 'bk-drawing'), pic = pictureOf(doc, id, o), ground = h - 9, rnd = rng(911 + id.length * 37);
  wash(P, w, ground, rnd);
  g.drawImage(backdrop(doc, library().creatures.get(id).homes[0].hunt, w, h, ground), 0, 0);
  if (!pic) return show(cv);
  const cx = Math.min(Math.round(w * 0.62), w - (pic.width >> 1) - 1);
  if (o.gilt) disc(P, cx - (pic.width >> 1) + middleOf(doc, pic), Math.min(66, (h >> 1) - (h < 140 ? 10 : 6)), ground, rnd);
  for (let i = 0; i < 22; i++) { const x = 6 + Math.floor(rnd() * (w - 30)), long = 4 + Math.floor(rnd() * 13); P(i % 3 ? 'shade' : 'line', x, ground - 2 + Math.floor(rnd() * 8), long, 1); }
  for (let y = 0; y < 5; y++) { const half = Math.round(pic.width * 0.4) - y * 5 + 4; for (let x = -half; x < half; x++) if ((x + y) % 2 === 0) P('line', cx + x, ground + y - 1); }
  /* the hero stands at the creature's own scale in the World */
  const man = hero(doc), body = bodyOf(doc, id);
  if (man && body) {
    const k = Math.sqrt(pic.width * pic.height / (body.width * body.height)), mw = Math.round(man.width * k), mh = Math.round(man.height * k);
    g.drawImage(man, Math.max(1, Math.round(w * 0.14 - mw / 2)), ground + 1 - mh, mw, mh);
  }
  g.drawImage(pic, cx - (pic.width >> 1), ground + 3 - pic.height);
  return show(cv);
}

const pictureOf = (doc, id, o) => (o.half && half(doc, id, o.known)) || portrait(doc, id, o.known);
/** The least height, in screen px, that holds the creature's picture. o: { known, half } */
export const leastHeight = (doc, id, o) => { const p = pictureOf(doc, id, o); return ((p ? p.height : 60) + 7) * 2; };

function wash(P, w, ground, rnd) {
  for (let y = 6; y < ground + 7; y++) {
    const k = (y - 6) / (ground + 1), half = Math.round(w * 0.47 * Math.sin(Math.min(1, 0.16 + k * 0.95) * Math.PI * 0.62) ** 0.5 + rnd() * 5);
    for (let x = -half; x < half; x++) { const e = half - Math.abs(x); if (!(e < 9 && ((x + y) & 1 || (e < 4 && rnd() < 0.5)))) P('bone', (w >> 1) + x, y); }
  }
}

/* the ground's props, back row then front, thinning out toward the wash's edge */
function backdrop(doc, hunt, w, h, ground) {
  const { cv, g } = sheet(doc, w, h), [bl, br, fl, fr] = habitat(doc, hunt), put = (s, x, y) => { if (s) g.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height)); };
  if (br) put(br, w - Math.min(w * 0.26, br.width * 0.5 + 4), ground - 6);
  if (bl) put(bl, Math.max(w * 0.2, bl.width * 0.5 + 2), ground - 8);
  put(fr, w * 0.86, ground + 3); put(fl, w * 0.55, ground - 4);
  for (let y = 0; y < ground; y++) for (let x = 0; x < w; x++) { const e = Math.min(y / 26, x / 10, (w - 1 - x) / 14); if (e < 1 && DITHER[(y & 3) * 4 + (x & 3)] >= e * 16) g.clearRect(x, y, 1, 1); }
  return cv;
}

/* a mastered creature stands before a disc of gold leaf */
function disc(P, x0, R, ground, rnd) {
  const y0 = ground - R + 4, rim = (d) => (d > R - 1 ? 'gold0' : d > R - 3 ? 'gold3' : 'gold1');
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const d = Math.hypot(x, y);
    if (d > R || y0 + y > ground) continue;
    const ray = Math.abs((((Math.atan2(y, x) / Math.PI * 18) % 1 + 1) % 1) - 0.5) < 0.13 && d > R * 0.72, k = rnd();
    P(d > R - 4 ? rim(d) : ray ? 'gold1' : k < 0.02 ? 'gold5' : k < 0.12 ? 'gold3' : 'gold2', x0 + x, y0 + y);
  }
}

/* ── STUDIES ── */
const STUDY_H = 66;   // the tallest a study's sheet may be; it is cut down to what is drawn on it
/* `list` spread over the width on one ground line (or centred), as many as fit */
function spread(doc, W, list, standing) {
  const w = W >> 1, fit = [];
  let sum = 0;
  for (const p of list) { if (sum + p.width > w) break; fit.push(p); sum += p.width; }
  const h = Math.min(STUDY_H, Math.max(0, ...fit.map((p) => p.height)) + 10), { cv, g, P } = sheet(doc, w, h, 'bk-study'), foot = h - 6, gap = (w - sum) / (fit.length + 1);
  let x = gap;
  for (const p of fit) {
    if (standing) for (let k = 0; k < 5; k++) P('shade', Math.round(x) + k * 7, foot + ((k * 3) % 4), 9, 1);
    g.drawImage(p, Math.round(x), standing ? foot - Math.min(p.height, foot) : Math.max(0, (h - p.height) >> 1));
    x += p.width + gap;
  }
  return show(cv);
}
export const poses = (doc, id, W) => spread(doc, W, sketches(doc, id, ['e', 'n', 'a', 'c']), true);
export const bones = (doc, id, W) => { const drawn = anatomy(doc, id) || headStudy(doc, id); return spread(doc, W, drawn ? [drawn] : [], false); };

/* ── THE WORLD MAP, ROUND ONE GROUND ── */
export function chart(doc, hunt, W, H, seen) {
  const at = landAt(hunt);
  if (!at) return null;
  const w = W >> 1, h = H >> 1, { cv, g, P } = sheet(doc, w, h, 'bk-drawing'), [sw, sh] = SHEETS[LAND], pad = EDGE + BLEED;
  const spot = (p) => [pad + Math.round(p.x * (sw - 2 * EDGE) / CHART.w), pad + Math.round(p.y * (sh - 2 * EDGE) / CHART.h)];
  const [px, py] = spot(at.pin), hold = (v, room, full) => Math.max(20, Math.min(full - room - 20, v)), ox = hold(px - (w >> 1), w, at.land.width), oy = hold(py - (h >> 1), h, at.land.height);
  for (let x = 0; x < w; x += at.paper.width) g.drawImage(at.paper, x, -60);
  g.drawImage(at.land, -ox, -oy);
  for (const p of [...at.chart.pins].sort((a, b) => a.y - b.y)) {
    const [x, y] = spot(p), [ax, ay, aw, ah] = p.art;
    g.drawImage(at.places, ax, ay + (seen(p.hunt) ? 0 : INK_ROW), aw, ah, x - ox - (aw >> 1), y - oy + 19 - ah, aw, ah);
  }
  /* the ring, drawn in one stroke by hand */
  for (let a = -2.2; a < 4.35; a += 0.008) {
    const k = 1 + ((a + 2.2) / 6.55 - 0.5) * 0.07 + Math.sin(a * 3) * 0.012, s = 1 + Math.round(0.5 + 0.55 * Math.sin(a * 1.5 + 0.6));
    P(s > 1 ? 'wax' : 'waxHi', Math.round(px - ox + Math.cos(a) * 32.5 * k), Math.round(py - oy - 3 + Math.sin(a) * 24.5 * k), s, s);
  }
  frame(P, w, h, ['ink', 'light', 'rule']);
  return show(cv);
}
function frame(P, w, h, inks) {
  inks.forEach((c, i) => { P(c, i, i, w - 2 * i, 1); P(c, i, h - 1 - i, w - 2 * i, 1); P(c, i, i, 1, h - 2 * i); P(c, w - 1 - i, i, 1, h - 2 * i); });
}

export function shelf(doc, W, H, pictures) {
  const w = W >> 1, h = H >> 1, { cv, g, P } = sheet(doc, w, h, 'bk-drawing'), rnd = rng(77), foot = h - 15, wide = (w - 12) / Math.max(1, pictures.length);
  P('light', 0, 0, w, h); frame(P, w, h, ['ink', 'paper', 'rule']);
  for (let i = 0; i < w * h / 60; i++) P('paper', 4 + Math.floor(rnd() * (w - 9)), 4 + Math.floor(rnd() * (h - 9)));
  P('rule', 8, foot + 3, w - 16, 1);
  pictures.forEach((p, i) => g.drawImage(p, Math.round(6 + wide * (i + 0.5) - p.width / 2), foot + 2 - p.height));
  return show(cv);
}
