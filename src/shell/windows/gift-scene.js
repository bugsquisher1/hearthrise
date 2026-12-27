// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/gift-scene.js — THE CHRISTMAS POPUP'S PICTURE: the skins side by side in the snow, Hearthrise's lit roofs behind them.
//
// One canvas at art size, shown at a whole-number scale with no smoothing (docs/ART_DIRECTION.md §2). The heroes are the World's own sprites on their
// idle; the night, the roofs, the pines, the presents and the falling snow are poured from the page's color tokens. It moves at FRAME_MS and
// stands still for a player who asked for less motion. It stops by itself once its canvas is gone.
//   giftScene(canvas, { art, sprites, lit, rest })   lit: the picked skin's place (-1: none); rest 'hidden': only that one is still drawn
// ════════════════════════════════════════════════════════════════════════
import { motionReduced, breathAt } from '../../render/motion.js';
import { drawOutfit } from '../../render/outfit-sprite.js';

const H = 84, GROUND = 58, FEET = 74, FRAME = 64, ANCHOR = [32, 58], FRAME_MS = 130, FLAKES = 70;
const SCENES = new WeakMap();

const rgb = (hex) => { const m = /^#([0-9a-f]{6})$/i.exec(hex.trim()); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join() + ')';
/* a fixed scatter: the same roofs, stars and flakes every time */
const scatter = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function inksOf(canvas) {
  const st = canvas.ownerDocument.defaultView.getComputedStyle(canvas), c = (name) => rgb(st.getPropertyValue(name));
  const white = c('--world-float-hit'), slate = c('--dye-15');
  return { night: c('--world-void'), blue: c('--dye-13'), snow: slate.map((v, i) => Math.round(v + (white[i] - v) * 0.78)), white, pine: c('--dye-10'), red: c('--dye-6'), wine: c('--dye-5'), gold: c('--dye-8'), lamp: c('--scene-lit') };
}

/* the night behind the heroes, drawn once a size */
function backdrop(doc, w, ink) {
  const cv = doc.createElement('canvas'); cv.width = w; cv.height = H;
  const g = cv.getContext('2d'), put = (c, x, y, a, b) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), a, b); };
  for (let y = 0; y < GROUND; y += 1) {
    const at = y / GROUND * 5, band = Math.floor(at), dither = at - band > 0.6;
    put(mix(ink.night, ink.blue, 0.22 + band * 0.13), 0, y, w, 1);
    if (dither) for (let x = y % 2; x < w; x += 2) put(mix(ink.night, ink.blue, 0.35 + band * 0.13), x, y, 1, 1);
  }
  for (let i = 0; i < w / 6; i++) put(mix(ink.blue, ink.white, 0.35 + scatter(i) * 0.5), scatter(i + 50) * w, scatter(i + 90) * 30, 1, 1);
  /* the town: roofs under snow, lamps in the windows */
  for (let x = -4, i = 0; x < w; i++) {
    const wide = 16 + Math.floor(scatter(i + 7) * 12), tall = 9 + Math.floor(scatter(i + 23) * 8), top = GROUND - tall, wall = mix(ink.night, ink.blue, 0.3), half = wide >> 1;
    put(wall, x, top, wide, tall);
    for (let r = 0; r * 2 < wide; r++) { put(wall, x - 1 + r, top - 1 - (r >> 1), wide + 2 - r * 2, 1); put(mix(ink.blue, ink.snow, 0.55), x - 1 + r, top - 1 - (r >> 1), 1, 1); put(mix(ink.blue, ink.snow, 0.4), x + wide - r, top - 1 - (r >> 1), 1, 1); }
    for (const k of [3, half + 2]) if (scatter(i * 3 + k) > 0.3) { put(mix(ink.night, ink.lamp, 0.85), x + k, top + 3, 2, 3); put(mix(ink.night, ink.lamp, 0.35), x + k - 1, top + 6, 4, 1); }
    x += wide + 2 + Math.floor(scatter(i + 31) * 7);
  }
  /* pines, their boughs white on top */
  for (const [k, tall] of [[0.02, 40], [0.33, 30], [0.665, 34], [0.985, 44]]) {
    const cx = Math.round(w * k), foot = GROUND + 4;
    for (let y = 0; y < tall; y++) {
      const reach = 1 + Math.floor(y * 0.28) + (y % 8 >> 1);
      put(mix(ink.night, ink.pine, y % 8 > 5 ? 0.45 : 0.75), cx - reach, foot - tall + y, reach * 2 + 1, 1);
      if (y % 8 < 2) put(mix(ink.blue, ink.snow, 0.8), cx - reach, foot - tall + y, Math.max(1, reach), 1);
    }
  }
  /* the snow they stand on */
  put(mix(ink.night, ink.blue, 0.75), 0, GROUND, w, 4);
  for (let y = GROUND; y < H; y++) for (let x = 0; x < w; x++) {
    if (y < GROUND + 2 + Math.round(Math.sin(x / 17) * 1.6 + Math.sin(x / 7) * 0.7)) continue;
    const deep = (y - GROUND) / (H - GROUND);
    put(mix(ink.blue, ink.snow, scatter(x * 7 + y * 131) > 0.94 ? 1 : 0.72 + deep * 0.2), x, y, 1, 1);
  }
  for (const [k, y, a, b, paper, bow] of [[0.3, 70, 11, 8, ink.red, ink.gold], [0.355, 73, 8, 6, ink.pine, ink.snow], [0.655, 71, 9, 7, ink.pine, ink.gold], [0.7, 74, 11, 7, ink.wine, ink.snow]]) {
    const x = Math.round(w * k) - (a >> 1), mid = x + (a >> 1);
    put(mix(ink.blue, ink.snow, 0.5), x - 1, y + b, a + 3, 1);
    put(mix(ink.night, paper, 0.95), x, y, a, b); put(mix(ink.night, paper, 0.65), x, y + b - 2, a, 2); put(mix(paper, ink.white, 0.3), x, y, a, 1);
    put(mix(ink.night, bow, 1), mid, y, 1, b); put(mix(ink.night, bow, 1), mid - 2, y - 2, 2, 2); put(mix(ink.night, bow, 1), mid + 1, y - 2, 2, 2);
  }
  return cv;
}

/* The picture's scale comes from the screen alone, never from the box it stands in: the taller picture brings the window's scrollbar, the bar narrows the
   box, and a scale read from that width flipped the picture between two heights at every frame (a player, 2026-12-27: no skin could be clicked).
   TALL_PX: the window whole at scale 3 (550) and the World's edges. WIDE_PX, SLIM_PX: its 680 and its sides, and a phone held upright. */
const TALL_PX = 640, WIDE_PX = 700, SLIM_PX = 460;
const sceneScale = (win) => (win.innerWidth < SLIM_PX ? 1 : win.innerHeight < TALL_PX || win.innerWidth < WIDE_PX ? 2 : 3);

function draw(s, now) {
  const { canvas, o } = s, doc = canvas.ownerDocument, box = canvas.parentElement, wide = box.clientWidth;
  if (!wide) return;
  const scale = sceneScale(doc.defaultView), w = Math.ceil(wide / scale);
  if (canvas.width !== w || canvas.height !== H) { canvas.width = w; canvas.height = H; canvas.style.width = w * scale + 'px'; canvas.style.height = H * scale + 'px'; s.back = null; }
  const ink = s.ink || (s.ink = inksOf(canvas));
  if (!s.back) s.back = backdrop(doc, w, ink);
  const g = canvas.getContext('2d'), n = o.sprites.length, step = Math.floor(now / FRAME_MS);
  g.imageSmoothingEnabled = false;
  g.drawImage(s.back, 0, 0);
  o.sprites.forEach((sprite, i) => {
    if (o.rest === 'hidden' && i !== o.lit) return;
    const x = Math.round(w * (i + 0.5) / n), on = i === o.lit;
    /* the shadow underfoot, and a ring of light around the picked one's */
    const far = on ? 6 : 3;
    for (let y = -far; y <= far; y++) for (let dx = -19; dx <= 19; dx++) {
      const shade = (dx / 13) ** 2 + (y / 3.4) ** 2 <= 1, r = (dx / 19) ** 2 + (y / 6.4) ** 2;
      if (!shade && !(on && r <= 1 && r > 0.7)) continue;
      g.fillStyle = shade ? mix(ink.blue, ink.snow, 0.35) : mix(ink.lamp, ink.gold, 0.4);
      g.fillRect(x + dx, FEET + y, 1, 1);
    }
    if (o.art && drawOutfit(s.hero, o.art, sprite, { dir: 's', scale: 1, frame: breathAt(now, i) })) g.drawImage(s.hero, x - ANCHOR[0], FEET - ANCHOR[1], FRAME, FRAME);
  });
  for (let i = 0; i < FLAKES; i++) {
    const fall = (scatter(i) * H + step * (0.5 + scatter(i + 9) * 0.7)) % H;
    g.fillStyle = mix(ink.blue, ink.white, scatter(i + 40) > 0.5 ? 1 : 0.7);
    g.fillRect(Math.floor((scatter(i + 20) * w + Math.sin(step / 14 + i) * 3 + w) % w), Math.floor(fall), 1, 1);
  }
}

export function giftScene(canvas, o) {
  let s = SCENES.get(canvas);
  if (s) { s.o = o; if (s.still) draw(s, 0); return; }
  const doc = canvas.ownerDocument, win = doc.defaultView;
  s = { canvas, o, hero: doc.createElement('canvas'), back: null, ink: null, still: motionReduced(win) };
  SCENES.set(canvas, s);
  if (s.still) { draw(s, 0); return; }
  let last = -Infinity;
  const tick = (now) => { if (!canvas.isConnected) { SCENES.delete(canvas); return; } if (now - last >= FRAME_MS) { last = now; draw(s, now); } win.requestAnimationFrame(tick); };
  win.requestAnimationFrame(tick);
}
