// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/pictures.js — THE BOOK'S CREATURES AND THEIR PLACES (?ui=iron), cut from the art the World draws and toned in ink.
//
//   want(doc, ids, again)       asks for what a page of creatures `ids` draws; true once all of it is here, else `again` runs when it is
//   pose(doc, id, k, mode)      a creature's pose: s front, q three-quarter, e side, n back, a mid-attack, c fallen. mode: color, ink, blot (a silhouette)
//   portrait(doc, id, known)    its illustration: drawn for the four that have one, else its three-quarter pose on a grid twice as fine
//   half(doc, id, known)        that pose on the sprite's own grid, half as tall, for a page with no room; null for the four
//   anatomy(doc, id)            its drawn anatomy sheet, or null
//   headOf(doc, id, mode)       its 32 px head; draws itself when the file is in
//   hero(doc)                   a hero's outline on the same fine grid, to stand beside it for scale
//   habitat(doc, hunt)          the ground's four props in pale ink: [canvas]
//   landAt(doc, hunt)           the pieces of the world map a chart needs, or null
// A picture file is asked for once a page. A file that fails is left out and asked for again on the next opening.
// ════════════════════════════════════════════════════════════════════════
import { creatureArt } from '../../../render/creature-sprite.js';
import { headPathFor } from '../../../data/monster-art.js';
import { BOOK_HABITAT, BOOK_DRAWN } from '../../../data/book-habitat.js';
import { HUNT_CHART, chartPinOf } from '../../../data/hunt-chart.js';
import { mapArt, landOf } from '../hunt-map-art.js';
import { sheet, rgbOf, copyOf } from './inks.js';
import { readsTrue } from '../../../render/true-pixels.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { library } from './model.js';

const QUERY = new URL(import.meta.url).search, VERSION = new URLSearchParams(QUERY).get('v') || '';
const HERO = 'outfit_knight';
/** The size of map sheet a chart is cut from (src/data/hunt-chart.js SHEETS). */
export const LAND = 's';

const FILES = new Map();   // path -> { img } once loaded, a promise until then
function file(doc, path) {
  const had = FILES.get(path);
  if (had) return had;
  const mine = { img: null, done: null };
  FILES.set(path, mine);
  mine.done = new Promise((ok) => {
    const img = doc.createElement('img');
    img.onload = () => { mine.img = img; ok(); };
    img.onerror = () => { FILES.delete(path); ok(); };
    img.src = new URL(path + QUERY, doc.baseURI).href;
  });
  return mine;
}
const plate = (name) => 'assets/ui/iron/book/' + name + '.png';

let ART = null;   // creature-sprite.js's shared map: sprite id -> { image, row }
let LANDS = new Map(), PLACES = null;
const ASKED = new Set();   // what a page has asked for and got (or been refused)

/** Asks for everything a page of `ids` (the chart of `hunt`, the icons of `items`) draws. @param {Document} doc @param {{ ids?: readonly any[], hunt?: any, items?: readonly any[] }} o @param {() => void} again */
export function want(doc, { ids = [], hunt = null, items = [] }, again) {
  const jobs = [], ask = (key, start) => { if (!ASKED.has(key)) jobs.push(start().catch(() => {}).then(() => ASKED.add(key))); };
  const arts = [...new Set(ids.map((id) => library().creatures.get(id).art))];
  if (arts.some((a) => !ASKED.has('art:' + a))) jobs.push(creatureArt(doc, VERSION, [...arts, HERO]).then((art) => { ART = art; }, () => {}).then(() => arts.forEach((a) => ASKED.add('art:' + a))));
  for (const id of ids) if (BOOK_DRAWN.includes(id)) for (const name of [id, id + '-study']) ask('file:' + name, () => file(doc, plate(name)).done);
  if (ids.length === 1 && headPathFor(ids[0])) ask('head:' + ids[0], () => file(doc, headPathFor(ids[0])).done);
  if (ids.length === 1) ask('habitat', () => file(doc, plate('habitat')).done);
  for (const id of items) ask('icon:' + id, () => file(doc, PIXEL_DIR + id + '.png').done);
  const at = hunt && placeOf(hunt);
  if (at) ask('land:' + at.chart.region, () => Promise.all([mapArt(doc), landOf(doc, at.chart.region, LAND)]).then(([places, land]) => { PLACES = places; LANDS = new Map(LANDS).set(at.chart.region, land); }));
  if (!jobs.length) return true;
  Promise.all(jobs).then(again);
  return false;
}

/* ── TONES ── */
const FAINT_ALPHA = 90;
const light = (p, i) => 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
/* every pixel of `src` in the ink `pick(luma, x, y, edge)` names, or left clear */
function toned(doc, src, pick) {
  const { cv, g } = sheet(doc, src.width, src.height), w = src.width;
  g.drawImage(src, 0, 0);
  if (!readsTrue(doc)) {   // its shape in one ink
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = 'rgb(' + rgbOf(doc, pick(100, 0, 0, false)).join(',') + ')';
    g.fillRect(0, 0, w, src.height);
    return cv;
  }
  const d = g.getImageData(0, 0, w, src.height), p = d.data, a = p.slice(), solid = (i) => (a[i + 3] || 0) >= FAINT_ALPHA;
  for (let i = 0; i < p.length; i += 4) {
    if (!solid(i)) { p[i + 3] = 0; continue; }
    const n = i / 4, x = n % w, edge = x === 0 || x === w - 1 || !solid(i - 4) || !solid(i + 4) || !solid(i - w * 4) || !solid(i + w * 4);
    [p[i], p[i + 1], p[i + 2]] = rgbOf(doc, pick(light(a, i), x, Math.floor(n / w), edge));
    p[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return cv;
}
const TONE = {
  ink: (l, x, y, edge) => (edge || l < 55 ? 'deep' : l < 95 ? 'soft' : l < 150 ? 'line' : 'shade'),
  blot: (l, x, y, edge) => (edge ? 'deep' : (x + y) % 2 === 0 && l > 95 ? 'line' : 'soft'),
  pale: (l) => (l < 45 ? 'shade' : l < 80 ? 'fold' : l < 130 ? 'fold2' : 'pale'),
};
const tone = (doc, src, mode) => (TONE[mode] ? toned(doc, src, TONE[mode]) : src);

/* Scale2x: a sprite on a grid twice as fine, its diagonals kept clean */
function finer(doc, src) {
  if (!readsTrue(doc)) { const o = sheet(doc, src.width * 2, src.height * 2); o.g.drawImage(src, 0, 0, src.width * 2, src.height * 2); return o.cv; }
  const w = src.width, h = src.height, from = new Uint32Array(src.getContext('2d').getImageData(0, 0, w, h).data.buffer), { cv, g } = sheet(doc, w * 2, h * 2);
  const d = g.createImageData(w * 2, h * 2), to = new Uint32Array(d.data.buffer), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : from[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const me = at(x, y), up = at(x, y - 1), left = at(x - 1, y), right = at(x + 1, y), down = at(x, y + 1), bend = up !== down && left !== right, i = y * 2 * w * 2 + x * 2;
    to[i] = bend && left === up ? left : me; to[i + 1] = bend && up === right ? right : me;
    to[i + w * 2] = bend && left === down ? left : me; to[i + w * 2 + 1] = bend && down === right ? right : me;
  }
  g.putImageData(d, 0, 0);
  return cv;
}

/* ── POSES ── */
const POSES = { s: ['idle', ['s', 'se', 'e'], 0], q: ['idle', ['se', 'e', 's'], 0], e: ['idle', ['e', 'se'], 0], n: ['idle', ['n', 'ne'], 0], a: ['attack', ['e', 'se', 's'], 0.5], c: ['corpse', ['e', 's', 'se'], 0] };
const KEPT = new Map();
const once = (key, make) => { if (KEPT.has(key)) return KEPT.get(key); const v = make(); if (v) KEPT.set(key, v); return v; };

/* one frame cut to the body: { cv, sink: how far it hangs below its feet } */
const cut = (doc, art, k) => once('cut:' + art + k, () => {
  const hit = ART && ART.get(art), [clip, dirs, when] = POSES[k], anim = hit && hit.row.anims[clip], dir = anim && dirs.find((d) => anim.dirs[d] && anim.dirs[d].length);
  if (!dir) return null;
  const frames = anim.dirs[dir], [sx, sy] = frames[Math.floor(frames.length * when)], [w, h] = hit.row.frame, { cv, g } = sheet(doc, w, h);
  g.drawImage(hit.image, sx, sy, w, h, 0, 0, w, h);
  const p = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 3; i < p.length; i += 4) if (p[i]) { const x = (i >> 2) % w, y = Math.floor((i >> 2) / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  const o = sheet(doc, x1 - x0 + 1, y1 - y0 + 1);
  o.g.drawImage(cv, -x0, -y0);
  return o.cv;
});

const artOf = (id) => library().creatures.get(id).art;
export const pose = (doc, id, k, mode = 'color') => once('pose:' + id + k + mode, () => { const src = cut(doc, artOf(id), k); return src && tone(doc, src, mode); });
/** The poses of `ks` this creature has, in ink. */
export const sketches = (doc, id, ks) => ks.map((k) => pose(doc, id, k, 'ink')).filter(Boolean);
/** The creature on the fine grid, as the illustration of one with no drawing of its own. */
const stand = (doc, id) => once('stand:' + id, () => { const p = cut(doc, artOf(id), 'q') || cut(doc, artOf(id), 's'); return p && finer(doc, p); });

const drawn = (id) => { const f = FILES.get(plate(id)); return f && f.img; };
export const portrait = (doc, id, known) => once('portrait:' + id + known, () => {
  const img = drawn(id), src = img ? copyOf(doc, img) : stand(doc, id);
  return src && (known ? src : tone(doc, src, 'blot'));
});
export const half = (doc, id, known) => once('half:' + id + known, () => {
  const src = drawn(id) ? null : cut(doc, artOf(id), 'q') || cut(doc, artOf(id), 's');
  return src && (known ? src : tone(doc, src, 'blot'));
});
/** The World's own sprite at the portrait's grid: what a hero's size is read against. */
export const bodyOf = (doc, id) => stand(doc, id);
export const anatomy = (doc, id) => drawn(id + '-study') || null;

export const hero = (doc) => once('hero', () => { const p = cut(doc, HERO, 's'); return p && toned(doc, finer(doc, p), () => 'rule'); });

export function headOf(doc, id, mode = 'color', cls = '') {
  const { cv, g } = sheet(doc, 32, 32, cls), path = headPathFor(id);
  if (!path) return cv;
  const f = file(doc, path), draw = () => { if (f.img) g.drawImage(once('head:' + path + mode, () => tone(doc, copyOf(doc, f.img), mode)), 0, 0); };
  if (f.img) draw(); else f.done.then(draw);
  return cv;
}
/** An item's own icon, once it is in. */
export function itemPicture(doc, id) {
  const { cv, g } = sheet(doc, 32, 32), f = file(doc, PIXEL_DIR + id + '.png'), draw = () => { if (f.img) g.drawImage(f.img, 0, 0); };
  if (f.img) draw(); else f.done.then(draw);
  return cv;
}
/** The head on the fine grid, in ink: the anatomy page of a creature with no sheet of its own. */
export const headStudy = (doc, id) => { const f = FILES.get(headPathFor(id)); return f && f.img ? once('study:' + id, () => tone(doc, finer(doc, copyOf(doc, f.img)), 'ink')) : null; };

export const habitat = (doc, hunt) => {
  const f = FILES.get(plate('habitat'));
  if (!f || !f.img) return [];
  return (BOOK_HABITAT[hunt] || []).map(([x, w, h], i) => once('habitat:' + hunt + i, () => { const { cv, g } = sheet(doc, w, h); g.drawImage(f.img, -x, 0); return tone(doc, cv, 'pale'); }));
};

/* Havora has no pin of its own on the chart: a town, not a ground */
const TOWN = Object.freeze({ key: 'havora', region: 'greenhaven', pin: Object.freeze({ x: 172, y: 250 }) });
const placeOf = (key) => chartPinOf(key) || (key === TOWN.key ? { chart: HUNT_CHART.find((c) => c.region === TOWN.region), pin: TOWN.pin } : null);

export function landAt(hunt) {
  const at = placeOf(hunt), land = at && LANDS.get(at.chart.region);
  return land && PLACES ? { ...at, land, paper: PLACES.paper, places: PLACES.places } : null;
}
