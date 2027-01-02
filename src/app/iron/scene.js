// ════════════════════════════════════════════════════════════════════════
// src/app/iron/scene.js — THE GREAT HEARTH AT NIGHT, behind the sign-in, hero creation and the heroes (?ui=iron; owner-approved prototype
// 2026-12-22). One canvas at the art's own size, enlarged by whole pixels: the lit square (./scene-light.js), the fire from the town's own
// sheet, smoke, embers, the banner, the notice board's edge and the heroes who stand there (./figures.js).
//
//   createScene(win, version)   { canvas, ready, look(view), stand(figs), at(x, y), set(o), ignite(), zoom, top(id), onLight, onReady, stop() }
//     look   { W, H, z, fx, fy, px, py }: a W x H CSS px screen at zoom z with the square's (fx, fy) at the screen's (px, py)
//     stand  who is there: { id, x, y, anim, dir, ph, dyes, on, dim, bright, hov }
//     set    { lit, cold, banner, board }: the fire burning high, or down to its coals, the banner out, the notice board under the pointer
// It draws only while it is in the page and the page is seen; what it keeps of the lit square goes when it leaves. Reduced motion slows it to
// a few frames a second. Display only: it reads no game state and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import { tokenOf } from './dyes.js';
import { heldImage } from '../../render/images.js';
import { loadAtlasSet } from '../../world/atlas.js';
import { SQUARE, FIRE, LAMPS, NIGHT, WARM, STRENGTHS, lightAt, lampField, litSquare, lampGlows } from './scene-light.js';
import { loadFigures, edged, FRAME } from './figures.js';
import { breathAt } from '../../render/motion.js';

const ART = 'assets/ui/iron/door/';
const FRAME_MS = 33, CALM_MS = 400;
/* the banner's sheet: 24 frames of wind; where its cloth hangs, and where the forged name stands across it (its second row) */
const BANNER = Object.freeze({ w: 60, h: 94, n: 24, x: 770, y: 338 });
export const NAME_Y = 350;
/** The notice board, in the square's art px. */
export const BOARD = Object.freeze({ x: 969, y: 663, w: 46, h: 49 });
const SMOKE = Object.freeze({ w: 80, h: 122, n: 16, x: 759, y: 199 });
const PUFFS = Object.freeze({ size: 50, w: [14, 18, 22, 26, 30, 34, 38, 42, 46, 50] });
/* the scene's own paint: embers as they cool, the picked hero's gold, the pale edge under the pointer, the board's lit rim, a shadow */
const paintOf = (doc) => ({ ember: ['--k-new', '--k-ember-3', '--k-ember-1'].map((n) => tokenOf(doc, n)), picked: tokenOf(doc, '--k-new'), hover: tokenOf(doc, '--k-map-bone'), board: tokenOf(doc, '--k-new'), shade: 'rgba(6,6,14,.45)' });
const POOL = Object.freeze([[27, 10, 0.13], [22, 8, 0.17], [17, 6, 0.22]]);

export function createScene(win, version) {
  const doc = win.document, PAINT = paintOf(doc);
  const canvas = doc.createElement('canvas');
  canvas.className = 'id-world';
  canvas.setAttribute('aria-hidden', 'true');
  const calm = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let art = null, fire = null, figures = null, glows = null;
  let view = null, zoom = 1, field = null, lit = [];
  let figs = [], sparks = [];
  let state = { lit: false, cold: false, banner: false, board: false };
  let catching = 0, burst = 0, level = -1, frameId = 0, last = 0;
  const cast = new Set();
  /** @type {Record<string, any>} */
  const self = { canvas, onLight: null, onReady: null };

  /* the square is the screen's one big picture: a WebP that keeps every pixel, a fifth lighter than its PNG */
  const url = (n) => ART + n + (n === 'square' ? '.webp?v=' : '.png?v=') + version;
  const stamp = new URL(import.meta.url).searchParams.get('v') || '';
  self.ready = Promise.all(['square', 'smoke', 'banner', 'puffs'].map((n) => heldImage(doc, url(n)))).then(([square, smoke, banner, puffs]) => {
    art = { square, smoke, banner, puffs };
    glows = lampGlows(doc);
    wake();
  });
  loadAtlasSet({ doc, version: stamp }, 'hearth').then((a) => { fire = a; }, () => { /* the coals in the picture glow on their own */ });

  /** The sprites this screen's heroes are drawn from; they appear once their art is in. */
  self.cast = (sprites) => {
    const more = sprites.filter((s) => !cast.has(s));
    if (!more.length) return;
    for (const s of more) cast.add(s);
    const n = cast.size;   // the newest cast wins: it holds every one before it
    loadFigures(doc, stamp, [...cast]).then((f) => { if (n === cast.size) { figures = f; if (self.onReady) self.onReady(); } }, () => { /* an empty square */ });
  };
  self.top = (id) => (figures ? figures.top(id) : 44);
  self.hasHeroes = () => !!figures;
  self.figures = () => figures;

  self.look = (o) => {
    zoom = o.z;
    const w = Math.min(SQUARE.w, Math.ceil(o.W / o.z)), h = Math.min(SQUARE.h, Math.ceil(o.H / o.z));
    const x = Math.max(0, Math.min(SQUARE.w - w, Math.round(o.fx - o.px / o.z))), y = Math.max(0, Math.min(SQUARE.h - h, Math.round(o.fy - o.py / o.z)));
    if (!view || view.x !== x || view.y !== y || view.w !== w || view.h !== h) { view = { x, y, w, h }; field = null; lit = []; }
    canvas.width = w; canvas.height = h;
    canvas.style.width = w * o.z + 'px'; canvas.style.height = h * o.z + 'px';
    wake();
  };
  /** A square's art px on the screen, in CSS px. */
  self.at = (x, y) => [(x - view.x) * zoom, (y - view.y) * zoom];
  self.stand = (list) => { figs = list.map((f, i) => Object.assign({ anim: 'idle', dir: 's', ph: i * 1.3, cx: f.x, cy: f.y, act: 0 }, f)); return figs; };
  self.set = (o) => { state = Object.assign({}, state, o); };
  self.ignite = () => { state.lit = true; catching = burst = win.performance.now(); };
  self.strike = (f) => { if (f) f.act = win.performance.now(); };
  self.stop = () => { win.cancelAnimationFrame(frameId); frameId = 0; field = null; lit = []; level = -1; };

  const litAt = (n) => {
    if (!field) field = lampField(view);
    return lit[n] || (lit[n] = litSquare(doc, art.square, view, STRENGTHS[n], field));
  };

  function strengthAt(now) {
    const w = Math.sin(now / 310) + Math.sin(now / 173 + 1) * 0.7 + Math.sin(now / 97) * 0.4, wander = w < -0.55 ? 0 : w < 0.6 ? 1 : 2;
    if (state.lit && catching && now < catching + 900) return 6;
    return state.cold ? 0 : (state.lit ? 3 : 0) + wander;
  }
  function drawLamps(g, now) {
    g.globalCompositeOperation = 'lighter';
    LAMPS.forEach(([a, b, r], i) => {
      const k = Math.sin(now / (210 + i * 37) + i * 2.1) * 0.5 + Math.sin(now / (83 + i * 11) + i) * 0.3 + 0.45;
      if (k <= 0.1) return;
      g.globalAlpha = Math.min(0.3, Math.floor(k * 5) / 5 * 0.3);
      g.drawImage(glows.get(r), a - r - view.x, b - r - view.y);
    });
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  /* the chimney's smoke taken by the wind: it comes down across the square behind the name */
  function drawBreeze(g, now) {
    for (let i = 0; i < 24; i++) {
      const T = 19000, u = ((now + i * T / 24) % T) / T, k = Math.min(9, Math.floor(u * 10)), w = PUFFS.w[k];
      const x = 812 + u * 250 + Math.sin(u * 9 + i) * 5, y = 306 + u * 74 + Math.sin(u * 6 + i * 1.7) * 9;
      g.globalAlpha = Math.min(1, u * 7) * (1 - u) * 0.3;
      g.drawImage(art.puffs, k * PUFFS.size, 0, w, w, Math.round(x - w / 2) - view.x, Math.round(y - w / 2) - view.y, w, w);
    }
    g.globalAlpha = 1;
  }
  function drawFire(g, now) {
    if (!fire) return;
    const put = (id, n, x, y) => {
      const row = fire.manifest.sprites[id], cells = Object.values(row.anims)[0].dirs.s, at = cells[n % cells.length], [w, h] = row.frame;
      g.drawImage(fire.image, at[0], at[1], w, h, x - view.x, y - view.y, w, h);
    };
    if (state.lit) put('hearth_fire', Math.floor(now / 125), FIRE[0], FIRE[1]);
    else if (!state.cold) put('hearth_fire_low', Math.floor(now / 140), FIRE[0], FIRE[1]);
    if (burst) { const n = Math.max(0, Math.floor((now - burst) / 83)); if (n < 8) put('hearth_burn_sparks', n, FIRE[0] + 10, FIRE[1] + 35); else burst = 0; }
  }
  function drawEmbers(g) {
    if (sparks.length < (state.lit ? 16 : 5) && Math.random() < (state.lit ? 0.14 : 0.03)) {
      sparks.push({ x: 776 + Math.random() * 48, y: 588, v: 0.25 + Math.random() * 0.35, s: Math.random() * 6, l: 60 + Math.random() * 110, a: 0 });
    }
    sparks = sparks.filter((p) => {
      p.a++; p.y -= p.v;
      const k = p.a / p.l;
      g.fillStyle = PAINT.ember[k < 0.3 ? 0 : k < 0.65 ? 1 : 2];
      if (p.a % 9) g.fillRect(Math.round(p.x + Math.sin(p.a / 14 + p.s) * 3 + p.a * 0.03) - view.x, Math.round(p.y) - view.y, 1, 1);
      return p.a < p.l;
    });
  }
  function clipOf(f, now) {
    if (f.act) {
      const n = Math.max(0, Math.floor((now - f.act) / 100));
      if (n < 6) return ['attack', 's', n];
      f.act = 0;
    }
    if (f.y - f.cy > 1) return ['walk', 's', Math.floor(now / 125)];
    /* a hero at the fire looks round now and then */
    const glance = f.dir === 'n' && (now / 1000 + f.ph * 6.1) % 17 < 2.2;
    return ['idle', glance ? (f.x < 800 ? 'se' : 'sw') : f.dir, breathAt(now + f.ph * 1000)];
  }
  function drawHero(g, f, now) {
    f.cx += (f.x - f.cx) * 0.16; f.cy += (f.y - f.cy) * 0.16;
    const x = Math.round(f.cx) - view.x, y = Math.round(f.cy) - view.y, [anim, dir, n] = clipOf(f, now);
    const light = Math.min(1, lightAt(x + view.x, y + view.y - 40, STRENGTHS[level]) * 0.75), k = f.dim ? 0.76 : f.hov ? 1.12 : 1;
    const of = (a, w) => Number((Math.min(1.15, Math.max(f.bright || 0, a + light * w) * k)).toFixed(2));
    const lit = [of(NIGHT[0] + 0.06, 0.9), of(NIGHT[1] + 0.06, 0.72), of(NIGHT[2] + 0.02, 0.5)];
    const im = figures.frame(f.id, anim, dir, n, f.dyes || null, lit) || (f.was ? figures.frame(f.was, anim, dir, n, null, lit) : null);   // the look before, until the new one's art is in
    if (!im) return;
    g.fillStyle = PAINT.shade;
    g.fillRect(x - 13, y - 1, 26, 4); g.fillRect(x - 9, y - 2, 18, 7);
    if (f.on) {   // the picked hero stands in a pool of firelight with a gold ring; the one under the pointer gets a pale edge
      for (const [w, h, a] of POOL) {
        g.fillStyle = 'rgba(255,178,84,' + a + ')';
        for (let b = -h; b <= h; b++) { const q = Math.round(w * Math.sqrt(1 - b * b / (h * h))); g.fillRect(x - q, y + 1 + b, q * 2, 1); }
      }
      g.fillStyle = PAINT.picked;
      for (let a = 0; a < 64; a++) g.fillRect(Math.round(x + Math.cos(a / 64 * 6.283) * 24), Math.round(y + 1 + Math.sin(a / 64 * 6.283) * 8), 1, 1);
    }
    if (f.on || f.hov) { const e = edged(doc, im, f.on ? PAINT.picked : PAINT.hover); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.drawImage(e, x - FRAME.x + a, y - FRAME.y + b); }
    g.drawImage(im, x - FRAME.x, y - FRAME.y);
  }
  function draw(now) {
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    const n = strengthAt(now);
    if (n !== level) { level = n; if (self.onLight) self.onLight(n); }
    g.drawImage(litAt(n), 0, 0);
    drawLamps(g, now);
    if (state.banner) {
      drawBreeze(g, now);
      g.drawImage(art.banner, (Math.floor(now / 190) % BANNER.n) * BANNER.w, 0, BANNER.w, BANNER.h, BANNER.x - view.x, BANNER.y - view.y, BANNER.w, BANNER.h);
    }
    if (state.board) {
      g.fillStyle = PAINT.board;
      for (const [a, b, w, h] of [[2, 12, 42, 1], [2, 39, 42, 1], [2, 12, 1, 28], [43, 12, 1, 28]]) g.fillRect(BOARD.x + a - view.x, BOARD.y + b - view.y, w, h);
    }
    g.globalAlpha = state.lit ? 0.5 : state.cold ? 0.15 : 0.3;
    g.drawImage(art.smoke, (Math.floor(now / 160) % SMOKE.n) * SMOKE.w, 0, SMOKE.w, SMOKE.h, SMOKE.x - view.x, SMOKE.y - view.y, SMOKE.w, SMOKE.h);
    g.globalAlpha = 1;
    drawFire(g, now);
    drawEmbers(g);
    if (figures) for (const f of figs.slice().sort((a, b) => a.y - b.y)) drawHero(g, f, now);
  }
  function step(now) {
    frameId = 0;
    if (!canvas.isConnected) { self.stop(); return; }
    if (now - last >= (calm ? CALM_MS : FRAME_MS)) { last = now; draw(now); }
    frameId = win.requestAnimationFrame(step);
  }
  function wake() { if (!frameId && art && view && canvas.isConnected) frameId = win.requestAnimationFrame(step); }
  self.wake = wake;
  return self;
}
