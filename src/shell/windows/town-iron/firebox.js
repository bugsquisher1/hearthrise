// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/firebox.js — A CLOSE LOOK INTO THE GREAT HEARTH (?ui=iron; the owner's leftover screens, 2026-12-22): the firebox the World
// draws, at 4 screen px to one art px, the flames as tall as the fire is full, and an iron gauge on the jamb with the Auto-burn mark on it.
//
// `fire` is the window's own scratch, written by ../hearth-iron.js from the server's section: { full (0 to 1), keep }. The flames ease to it between
// two answers; nothing here decides or counts anything. Under reduced motion the fire stands still and jumps to its height.
// ════════════════════════════════════════════════════════════════════════
import { FLAME } from '../../../data/inner-flame.js';
import { IMG, el, rn, lit } from './brush.js';
import { beat, still } from './strip.js';

const AP = 4;
/** Where the gauge stands in a picture `w` by `h` art px: its left edge, its top (shorter in a low picture, so its Full mark is always in it), its foot.
    The hearth's sprite is cut so its firebox is centred at the foot. */
export const gaugeAt = (w, h) => { const x = 178 - (w >> 1), y = 372 - h; return { x: 217 - x, top: Math.max(6, 268 - y), foot: 342 - y }; };

function backdrop(w, h, X0, Y0) {
  const c = el('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (!x) return c;
  const sky = x.createLinearGradient(0, 0, 0, h * 0.4), n = rn(63);
  sky.addColorStop(0, '#141b28'); sky.addColorStop(1, '#2b3644');
  x.fillStyle = sky; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { x.fillStyle = n() < 0.3 ? '#dfe4dc' : '#77858e'; x.fillRect((n() * w) | 0, (n() * h * 0.34) | 0, 1, 1); }
  if (IMG.greath) x.drawImage(IMG.greath, -X0, -Y0);
  const dusk = x.createLinearGradient(0, 0, 0, h);
  dusk.addColorStop(0, 'rgba(7,7,11,.62)'); dusk.addColorStop(0.45, 'rgba(7,7,11,.24)'); dusk.addColorStop(1, 'rgba(7,7,11,.30)');
  x.fillStyle = dusk; x.fillRect(0, 0, w, h);
  return c;
}

/* THE FIRE is two pictures: the glow on the side walls, and the flames, which grow over the wood and the coals as the fire fills. The sheet holds both in
   one frame, the glow running into the flames' own red edge (town review T58: cut straight down between them, a low fire stood square). So each row is
   walked in from its wall to the first pixel hotter than red: up to RIM px short of that is wall. A full fire is the sheet as it was drawn. */
const FW = 64, FH = 62, RIM = 2, REACH = [12, 46];
const hot = (d, q) => d[q + 3] > 0 && d[q + 1] > 90;
let parts = null;
function partsOf(sheet) {
  if (parts && parts.sheet === sheet) return parts;
  const W = sheet.width, sheetData = () => sheet.getContext('2d').getImageData(0, 0, W, FH), walls = sheetData(), fire = sheetData();
  for (let row = 0; row < FH; row++) for (let f = 0; f < W; f += FW) {
    const at = (x) => (row * W + f + x) * 4;
    let l = 0, r = FW - 1;
    while (l < REACH[0] && !hot(fire.data, at(l))) l++;
    while (r > REACH[1] && !hot(fire.data, at(r))) r--;
    for (let x = 0; x < FW; x++) (x < l - RIM || x > r + RIM ? fire : walls).data[at(x) + 3] = 0;
  }
  const [a, b] = [walls, fire].map((d) => { const c = el('canvas'); c.width = W; c.height = FH; c.getContext('2d').putImageData(d, 0, 0); return c; });
  parts = { sheet, walls: a, fire: b };
  return parts;
}
/** The fire on its own: frame `i` of `sheet` (IMG.hf_base), `k` full (0 to 1), its 64 x 62 box at X, Y. The Store lights its packs with it. */
export function flames(x, sheet, k, i, X, Y) {
  const { walls, fire } = partsOf(sheet), sx = (i % 8) * FW, wide = 2 * Math.round((FW / 2) * (0.56 + 0.44 * k)), tall = Math.round(FH * (0.36 + 0.64 * k));
  x.globalAlpha = k;
  x.drawImage(walls, sx, 0, FW, FH, X, Y, FW, FH);
  x.globalAlpha = 1;
  x.imageSmoothingEnabled = false;
  x.drawImage(fire, sx, 0, FW, FH, X + (FW - wide) / 2, Y + FH - tall, wide, tall);
}
function coals(r, i, X, Y) {
  const n = rn(9);
  for (let q = 0; q < 46; q++) { const a = X + 12 + ((n() * 40) | 0), b = Y + 48 + ((n() * 11) | 0); r(a, b, 3, 2, '#17110f'); r(a, b, 2, 1, '#2b211d'); }
  for (let q = 0; q < 9; q++) { const a = X + 16 + ((n() * 32) | 0), b = Y + 51 + ((n() * 7) | 0); r(a, b, 1, 1, (i + q) % 8 < 5 ? '#a8441c' : '#5a2412'); }
}
/* THE GAUGE: an iron strap with a tooth at every sixth, riveted to the jamb, and a brass pointer where Auto-burn stops */
function gauge(r, at, k, keep) {
  const { x: X, top, foot } = at, tall = foot - top, f = Math.round(tall * k);
  r(X - 1, top - 3, 9, tall + 6, '#07080a'); r(X, top - 2, 7, tall + 4, '#2c3036'); r(X, top - 2, 1, tall + 4, '#4a505a'); r(X + 6, top - 2, 1, tall + 4, '#1b1e22'); r(X + 2, top, 3, tall, '#050607');
  if (f) { r(X + 2, foot - f, 3, f, '#a8441c'); r(X + 2, foot - f, 1, f, '#f0a04a'); r(X + 2, foot - f, 3, 1, '#ffe0a0'); }
  for (let q = 0; q <= 6; q++) r(X + 5, foot - Math.round((tall * q) / 6) - (q === 6 ? 0 : 1), q % 2 ? 1 : 3, 1, q % 2 ? '#8f7445' : '#d8b46c');
  r(X + 3, top - 2, 1, 1, '#b59658'); r(X + 3, foot + 1, 1, 1, '#b59658');
  if (!keep) return;
  const Y = foot - Math.round(tall * keep);
  r(X - 6, Y - 2, 6, 5, '#07080a'); r(X - 5, Y - 1, 4, 3, '#b59658'); r(X - 5, Y - 1, 4, 1, '#e6c986'); r(X - 1, Y, 2, 1, '#e6c986');
}

/** The picture into `host`, `w` by `h` art px. It repaints itself from `fire`; `fire.draw` asks for one now. */
export function drawFirebox(host, w, h, fire) {
  const X0 = 178 - (w >> 1), Y0 = 372 - h, c = el('canvas'), bg = backdrop(w, h, X0, Y0), at = gaugeAt(w, h), quiet = still(host.ownerDocument);
  c.width = w; c.height = h;
  c.style.width = w * AP + 'px'; c.style.height = h * AP + 'px';
  const x = c.getContext('2d');
  if (!x) return;
  const r = (X, Y, W, H, col) => { x.fillStyle = col; x.fillRect(X, Y, W, H); };
  let i = 0, shown = fire.full;
  const draw = () => {
    shown = quiet || Math.abs(fire.full - shown) < 0.004 ? fire.full : shown + (fire.full - shown) * 0.16;
    x.clearRect(0, 0, w, h);
    x.drawImage(bg, 0, 0);
    if (shown > 0.01 && IMG.hf_base) flames(x, IMG.hf_base, shown, i, 146 - X0, 282 - Y0); else coals(r, i, 146 - X0, 282 - Y0);
    const g = 0.1 + 0.24 * shown, f = 1 + 0.05 * Math.sin(i * 1.7);
    lit(x, 178 - X0, 322 - Y0, 92 * f, g, '255,170,80'); lit(x, 178 - X0, 322 - Y0, 46 * f, g * 0.8, '255,190,100');
    gauge(r, at, shown, (FLAME.stokeKeeps[fire.keep] || 0) / 1000);
    i++;
  };
  draw();
  beat(c, 125, () => { draw(); return true; });
  fire.draw = quiet ? draw : null;
  host.replaceChildren(c);
}

/** One of the Remains goes from `from` (its socket on the hearthstone) into the fire. */
export function throwIn(scene, from, picture) {
  if (still(scene.ownerDocument) || !picture) return;
  const a = from.getBoundingClientRect(), b = scene.getBoundingClientRect(), im = picture.cloneNode();
  im.className = 'ti-thrown';
  im.style.left = a.left - b.left + 6 + 'px'; im.style.top = a.top - b.top + 6 + 'px';
  scene.appendChild(im);
  const dx = b.width / 2 - (a.left - b.left) - 30, dy = (gaugeAt(b.width >> 2, b.height >> 2).foot - 26) * AP - (a.top - b.top);
  const flight = im.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx * 0.6 + 'px,' + (dy - 60) + 'px)', opacity: 0.9, offset: 0.6 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.6)', opacity: 0.15 }], { duration: 520, easing: 'ease-in' });
  flight.onfinish = () => im.remove();
}
/** The sparks a fed fire throws, once. */
export function sparks(scene) {
  if (still(scene.ownerDocument) || !IMG.ghspark) return;
  const c = el('canvas'), foot = gaugeAt(scene.clientWidth >> 2, scene.clientHeight >> 2).foot;
  c.width = 75; c.height = 65;
  c.className = 'ti-live';
  c.style.cssText = `left:${scene.clientWidth / 2 - 160}px;top:${(foot - 34) * AP - 120}px;width:300px;height:260px`;
  const x = c.getContext('2d');
  if (!x) return;
  let i = 0;
  const frame = () => { x.clearRect(0, 0, 75, 65); x.drawImage(IMG.ghspark, i * 75, 0, 75, 65, 0, 0, 75, 65); };
  frame();
  beat(c, 84, () => { i++; if (i >= 8) { c.remove(); return false; } frame(); return true; });
  scene.appendChild(c);
}
