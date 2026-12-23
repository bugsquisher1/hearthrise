// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/house-scene.js — THE HOME, CUT OPEN: the property the account holds (or one it is looking at) with what has been bought
// standing in it (?ui=iron; the owner's approved House, 2026-12-22). Drawn at 1 art px, shown at 2.
//
// ./home-*.js and ./estate*.js paint the walls and the land; this hangs the works, the garden, the chests and the living things on them. `o` is what
// the server says is built: { tier, preview, chests, skills, cellar, garden, works, trophy (the creature whose head hangs
// indoors, or null), open: { garden, works } }.
// ════════════════════════════════════════════════════════════════════════
import { IMG, el, lit, pxCanvas, trim } from './brush.js';
import { homeGeo, homeSky, homeLand, homeGrounds, homeEarth, homeFront, homeShade } from './home-land.js';
import { homeCellar } from './home-cellar.js';
import { homeHouse } from './home-house.js';
import { BEDS } from './estate-grounds.js';
import { workArt } from './work-art.js';
import { chestFront } from './chest-front.js';
import { beast, cottagePic } from './beasts.js';
import { strip, actor, pxCss } from './strip.js';
import { hangTrophy } from './trophy-art.js';

/* the ten works in the order they are built (src/data/hall-works.js), three rows across the yard */
const WORKS = Object.freeze(['lamp', 'pile', 'well', 'coop', 'pole', 'board', 'scare', 'butt', 'brazier', 'oven']);
const ROWS = Object.freeze([[0, 1, 2], [3, 4, 5], [6, 7, 8, 9]]);
const BEDDING = Object.freeze(['turnip', 'carrot', 'wheat', 'pumpkin', 'moonbloom']);

/* where the garden's beds lie: one row of crops on a short screen, down to the fence */
const bedsAt = (g) => (g.h < 240 ? [g.GY + 47, g.h - g.GY - 52] : [g.GY + 52, g.h - g.GY - 68]);

/** Where each room stands, in art px: { room: [x, y, w, h] }; the two floors only where the property has them. */
export function roomBoxes(tier, w, h) {
  const g = homeGeo(tier, w, h), { HX, HW, split, GY, G, U, gt, ut, two, CY, CH, YX } = g, YW = w - YX - 4;
  return Object.assign(two ? { dummy: [HX, ut + 4, split - HX, U - 6] } : {}, {
    deed: [HX, gt + 4, split - HX, G - 6], store: [split + 4, gt + 4, HX + HW - split - 4, G - 6], cellar: [HX, CY, HW, CH],
    works: [YX, GY - 46, YW, 90], garden: [YX, GY + 46, YW, h - GY - (h < 240 ? 48 : 58)],
  });
}

function ghostOf(x, im, X, Y, a) {
  const c = el('canvas');
  c.width = im.width; c.height = im.height;
  const q = c.getContext('2d');
  q.drawImage(im, 0, 0);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = '#c4d2be';
  q.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = a; x.drawImage(c, X | 0, Y | 0); x.globalAlpha = 1;
}

function cropped(im, w, h) {
  const c = el('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(im, 0, 0, w, h, 0, 0, w, h);
  return c;
}

function worksIn(x, g, o, YW, ghost) {
  ROWS.forEach((row, q) => row.forEach((id, k) => {
    const Y = g.GY - 10 + q * 25, cw = YW / row.length, X = g.YX + cw * k + cw / 2, key = WORKS[id], full = workArt(key, g.t);
    if (!full || (id < o.works) === ghost) return;
    let im = key === 'butt' && IMG.butt ? cropped(IMG.butt, 43, 46) : full;
    if (im.height > 50) im = cropped(im, im.width, 46);
    if (ghost) { ghostOf(x, im, X - im.width / 2, Y - im.height, o.open.works && id === o.works ? 0.42 : 0.16); return; }
    x.fillStyle = 'rgba(0,0,0,.35)';
    x.fillRect((X - im.width / 2 + 3) | 0, Y - 2, im.width - 6, 4);
    x.drawImage(im, (X - im.width / 2) | 0, (Y - im.height) | 0);
    if (key === 'lamp') lit(x, X, Y - 28, 34, 0.34);
    if (key === 'brazier' || key === 'oven') lit(x, X, Y - 14, 28, 0.34);
  }));
}

function gardenIn(r, x, g, o, YW, ghost) {
  const [gy, gh] = bedsAt(g), cw = Math.floor((YW - 2) / 5);
  if (gh <= 14) return;
  for (let i = 0; i < 5; i++) {
    const X = g.YX + 1 + i * cw, W = cw - 4, im = IMG['c_' + BEDDING[i] + '_3'];
    if ((o.open.garden && i < o.garden) === ghost) continue;
    if (ghost) {
      const next = o.open.garden && i === o.garden;
      x.globalAlpha = next ? 0.8 : 0.4;
      for (let y = 0; y < gh; y++) r(X + ((y * 5) % 3 ? 0 : 1), gy + y, W - ((y * 7) % 3 ? 0 : 1), 1, y % 6 < 3 ? '#33251a' : '#2a1e15');
      x.globalAlpha = 1;
      if (im) for (let y = gy + 17; y < gy + gh; y += 20) ghostOf(x, im, X + W / 2 - im.width / 2, y - im.height, next ? 0.34 : 0.14);
      continue;
    }
    const [soil, rim] = BEDS[g.t], till = IMG.till;
    r(X - 1, gy - 1, W + 2, gh + 2, '#120c07'); r(X, gy, W, gh, soil); r(X, gy, W, 1, rim); r(X, gy, 1, gh, rim);
    if (till) {
      x.save(); x.beginPath(); x.rect(X + 2, gy + 2, W - 4, gh - 4); x.clip();
      for (let y = 0; y < gh; y += 32) x.drawImage(till, 0, 96, 32, 32, X + 2, gy + 2 + y, 32, 32);
      x.restore();
    }
    if (im) for (let y = gy + 18; y < gy + gh; y += 16) x.drawImage(im, Math.round(X + W / 2 - im.width / 2), y - im.height);
  }
}

/* smoke, firelight and the animals: one hen keeps every yard, more come with the Hen Coop, a Farmstead keeps goats */
function life(host, g, o) {
  const { HX, GY, YX, w, t } = g, add = (n) => { if (n) host.appendChild(n); return n; };
  if (g.chim) { const s = add(strip(IMG.smoke, 34, 16, g.chim[0] - 10, g.chim[1] - 46, 8, { at: 5 })); if (s) s.classList.add('is-smoke'); }
  const glow = el('div');
  glow.className = 'ti-live ti-glow';
  glow.style.cssText = pxCss({ left: (HX - 14) * 2, top: (GY - 60) * 2 });
  add(glow);
  const coop = o.works > 3 && !o.preview, herd = t < 4 ? [['henw', 15, YX + 12, GY + 12, 1]] : [];
  if (coop || t === 2) herd.push(['henb', 15, w - 46, GY + 28, 0]);
  if (coop) herd.push(['henb', 15, YX + 30, GY + 38, 1], ['henw', 15, YX + 52, GY + 20, 0]);
  if (t === 2) herd.push(['goat', 26, YX + 34, GY - 22, 0]);
  herd.forEach(([k, fw, X, Y, walks], i) => {
    const im = beast(k), s = add(strip(im, fw, 8, X, Y - im.height, 3, { at: i * 3 }));
    if (s && walks) { s.classList.add('is-wander'); s.style.animationDelay = -i * 3 + 's'; }
  });
}

/* the least height that shows a home from its ridge to its cellar floor */
const WHOLE = 300;

/** Draw the home into `host`; `who`: { training, resting }, the open character at the dummy and the one at rest in the hall, or null. */
export function drawHome(host, doc, o, who) {
  const w = host.clientWidth >> 1, h = o.preview ? Math.max(host.clientHeight >> 1, WHOLE) : host.clientHeight >> 1, g = homeGeo(o.tier, w, h), YW = w - g.YX - 4;
  const home = pxCanvas(w, h, (r, x) => {
    homeSky(r, x, g);
    if (!o.preview && o.tier < 5) { x.save(); x.beginPath(); x.rect(0, 0, w, g.GY - 50); x.clip(); x.drawImage(homeShade(o.tier + 1, w, h), 0, 0); x.restore(); }
    homeLand(r, x, g); homeGrounds(r, x, g); homeEarth(r, x, g);
    if (o.tier >= 2) homeCellar(r, x, g, o.cellar);
    homeHouse(r, x, g, { chests: Math.min(o.chests, 4), dummy: o.skills });
    if (o.trophy) hangTrophy(r, x, g, o.trophy);
    homeFront(r, x, g);
    worksIn(x, g, o, YW, false); gardenIn(r, x, g, o, YW, false);
    const v = x.createRadialGradient(w * 0.45, h * 0.55, h * 0.4, w * 0.5, h * 0.5, w * 0.72);
    v.addColorStop(0, 'rgba(5,6,10,0)'); v.addColorStop(1, 'rgba(5,6,10,.42)');
    x.fillStyle = v; x.fillRect(0, 0, w, h);
  });
  host.replaceChildren(home);
  life(host, g, o);
  if (o.preview) return;
  /* what the yard can still hold, as shapes in the grass while the pointer is over it (iron-town.css) */
  const later = pxCanvas(w, h, (r, x) => { worksIn(x, g, o, YW, true); gardenIn(r, x, g, o, YW, true); });
  later.classList.add('ti-later');
  host.appendChild(later);
  if (who.training && g.two) host.appendChild(actor(doc, who.training, 'attack', 'w', g.HX + 56, g.gt - 4, { pause: 9 }));
  if (who.resting) host.appendChild(actor(doc, who.resting, 'idle', 'w', g.HX + 52, g.GY - 3));
}

const PICTURE = Object.freeze({ store: () => chestFront(1), dummy: () => trim('dummy'), cellar: () => trim('barrel'), garden: () => trim('c_carrot_3'), works: () => trim('lamp') });
/** A room's own thing in a w × h box, its feet on the floor; the property's is the home's picture (src/styles/iron-town.css). */
export function roomPicture(room, w, h) {
  return pxCanvas(w, h, (r, x) => {
    const c = PICTURE[room] ? PICTURE[room]() : cottagePic();
    if (!c) return;
    const q = Math.min(1, h / c.height, (w - 1) / c.width);
    x.imageSmoothingEnabled = q < 1;
    x.drawImage(c, ((w - c.width * q) / 2) | 0, (h - c.height * q) | 0, (c.width * q) | 0, (c.height * q) | 0);
  });
}
/** The Cottage as it stands in the scene (the shipped strip of pictures shows a tent for it). */
export const cottageCanvas = () => cottagePic();
