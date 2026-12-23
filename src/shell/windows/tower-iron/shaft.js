// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/shaft.js — THE SHAFT: the chimney the Climb goes up, the wings the Descent goes down (?ui=iron).
//
// One drawing for both. The picture is assets/ui/iron/tower/shaft-*.webp (where a floor stands on it: src/data/tower-shaft-art.js); over it
// stand a landing's name on its ledge, a Keeper on every landing not cleared yet, the heroes at the floors the server says, and two small
// canvases: the still one is the dark over what nobody here has reached with a notch a floor, the live one is the sparks (or the drips) of
// the part in view, a few times a second and only while it is on screen. A landing the server lists as a start is a press, the live window's
// own (`floor-pick`, `cat-door-pick`). Every floor is the model's (./climb.js, ./catacombs.js), which reads the server's section.
// ════════════════════════════════════════════════════════════════════════
import { SHAFT_ART as A } from '../../../data/tower-shaft-art.js';
import { rows, text, attr, cls, style, element } from '../../../render/paint.js';
import { creatureArt, drawCreature } from '../../../render/creature-sprite.js';
import { paintFace } from '../../hero-face.js';
import { headIndex, HEAD_CROP } from '../../tower-stage.js';

const S = A.SCALE, FRAME_MS = 120, GAP = 42;
/* the 4x4 ordered dither the dark falls through, so no band of it is a flat step */
const BAYER = Object.freeze([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));
const RUNS = new WeakMap();   // the shaft's box -> { m, sig, h, live, timer }

export const shaftHtml = () => '<div class="bt-shaft" tabindex="-1"><div class="bt-in"><canvas class="bt-live" aria-hidden="true"></canvas><canvas class="bt-dark" aria-hidden="true"></canvas>'
  + '<div class="bt-slabs" aria-hidden="true"></div><div class="bt-bands"></div><div class="bt-keeps"></div><div class="bt-marks"></div><div class="bt-folk"></div></div></div>';

/** A hero's head: the plain one at once, its own colors over it when they land. */
export const faceHtml = () => '<span class="bt-face"><canvas width="' + HEAD_CROP[2] + '" height="' + HEAD_CROP[3] + '" aria-hidden="true"></canvas></span>';
export function patchFace(doc, box, hero) {
  style(box, '--bt-hi', String(headIndex(hero.sprite)));
  paintFace(doc, box.firstChild, hero.sprite, hero.dye || null, HEAD_CROP);
}

/** A Keeper, by monster id: its row of keepers.webp, or the creature's own sprite for one drawn later than the sheet. */
export const keeperHtml = (id) => (A.KEEPERS.includes(id) ? '<i class="bt-kp" style="--bt-r:' + A.KEEPERS.indexOf(id) + '"></i>' : '<canvas class="bt-kp is-own" data-keeper="' + id + '"></canvas>');
export function drawKeepers(doc, root) {
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  for (const c of root.querySelectorAll('canvas[data-keeper]:not([data-drawn])')) {
    c.setAttribute('data-drawn', '');
    const id = c.getAttribute('data-keeper');
    creatureArt(doc, v, [id]).then((art) => drawCreature(c, art, id, { scale: S })).catch(() => c.removeAttribute('data-drawn'));   // asked again at the next repaint
  }
}

/** The px of the drawing floor `f` stands at, and the whole shaft's height. Pure. */
export function placesOf(m) {
  const a = m.down ? A[m.art] : A.tower, y = (f) => (m.down ? a.top + f * A.PPF : a.top + (m.n - f) * A.PPF) * S;
  return { y, h: (a.h + Math.max(0, m.n - a.n) * A.PPF) * S };
}
/** The last floor drawn: the picture's own, or past the highest one that matters (a landing's worth), never over the server's last. Pure. */
export function lastDrawn(art, reach, every, top) {
  return Math.min(Math.max(every, Math.floor(top / every) * every), Math.max(A[art].n, (Math.floor(reach / every) + 3) * every));
}

/* The picture repeats its last ten floors for a climb past it: [css top, css height, art px it starts at]. Pure. */
function slabs(m) {
  const a = m.down ? A[m.art] : A.tower, more = Math.max(0, m.n - a.n) * A.PPF, ten = 10 * A.PPF, out = [];
  if (!more) return out;
  const from = m.down ? a.top + (a.n - 10) * A.PPF : a.top, at = m.down ? a.top + a.n * A.PPF : a.top;
  for (let k = 0; k * ten < more; k++) out.push([(at + k * ten) * S, ten * S, from]);
  if (m.down) out.push([(at + more) * S, (a.h - at) * S, at]); else out.push([0, a.top * S, 0]);
  return out;
}

/* the drawing is zoomed as a whole (iron-tower.css --art-z); its box scrolls and measures in CSS px */
const zoomOf = (box) => Number(box.ownerDocument.defaultView.getComputedStyle(box.firstChild).zoom) || 1;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.trim().slice(i, i + 2), 16) || 0);
/* the canvas's colors, each a token of the new interface */
const INKS = Object.freeze({ 'lit-hi': 'btn-sel', lit: 'ember-3', 'lit-lo': 'count-bg', 'wet-hi': 'bt-wet-hi', wet: 'bt-wet', 'wet-lo': 'bt-wet-lo', out: 'groove', 'out-lo': 'mk-iron-0', dust: 'map-bone', dark: 'void', deep: 'void' });
const inkOf = (doc) => { const cs = doc.defaultView.getComputedStyle(doc.documentElement); return (n) => cs.getPropertyValue('--k-' + INKS[n]).trim(); };

/* What stands still: the dark past the best, the next landing's fire through it, and a notch a floor. */
function paintDark(doc, c, m) {
  const { y, h } = placesOf(m), H = Math.ceil(h / S), ink = inkOf(doc), g = c.getContext('2d');
  c.width = A.W; c.height = H; c.style.height = H * S + 'px';
  if (!g) return;
  const im = g.createImageData(A.W, H), [r, gr, b] = rgb(ink(m.down ? 'deep' : 'dark'));
  for (let Y = 0; Y < H; Y++) {
    const f = m.down ? (Y * S - y(0)) / (A.PPF * S) : (y(0) - Y * S) / (A.PPF * S), past = f - m.best;
    if (past <= 0) continue;
    const near = Math.max(0, 1 - Math.abs(f - m.next - (m.down ? -4 : 4)) / 7), v = Math.min(0.6, 0.3 + past * 0.012) * (1 - near * 0.62);
    for (let X = 0; X < A.W; X++) {
      const i = (Y * A.W + X) * 4;
      im.data[i] = r; im.data[i + 1] = gr; im.data[i + 2] = b; im.data[i + 3] = Math.floor(v * 8 + BAYER[(Y & 3) * 4 + (X & 3)] * 0.9) / 8 * 255;
    }
  }
  g.putImageData(im, 0, 0);
  const wet = m.art === 'flooded' ? 'wet' : 'lit';
  for (let f = 1; f <= m.n; f++) {
    if (!(f % m.every)) continue;
    const Y = y(f) / S, lit = f <= m.best;
    g.fillStyle = ink('dark'); g.fillRect(100, Y - 1, 12, 4);
    g.fillStyle = ink(lit ? wet : 'out'); g.fillRect(101, Y, 10, 1);
    g.fillStyle = ink(lit ? wet + '-lo' : 'out-lo'); g.fillRect(101, Y + 1, 10, 1);
  }
}

/* What moves: the lit notches' flicker, sparks up the chimney, drips and ripples or dust down a wing. Only the part in view. */
function paintLive(run, box, now) {
  const { m, live, ink } = run, k = S * zoomOf(box), h = Math.ceil(box.clientHeight / k), g = live.getContext('2d');
  if (!g || !h) return;
  if (live.width !== A.W || live.height !== h) { live.width = A.W; live.height = h; live.style.height = h * S + 'px'; live.style.marginBottom = -h * S + 'px'; }
  const { y, h: full } = placesOf(m), L = Math.ceil(full / S), s0 = Math.round(box.scrollTop / k), wet = m.art === 'flooded';
  g.clearRect(0, 0, A.W, h);
  const dot = (X, Y, w, t) => { const at = Math.round(Y) - s0; if (at > -4 && at < h) g.fillRect(Math.round(X), at, w, t); };
  g.fillStyle = ink[wet ? 'wet-hi' : 'lit-hi'];
  for (let f = 1; f <= m.best; f++) if (f % m.every && (f * 7 + Math.floor(now / 260)) % 5 < 2) dot(101, y(f) / S, 10, 1);
  if (!m.down) {
    for (let i = 0; i < 46; i++) {
      const Y = L - ((now * (0.012 + (i * 7 % 5) * 0.005) + i * 97) % L);
      if ((Math.floor(now / 180) + i) % 6) { g.fillStyle = ink[i % 3 ? 'lit' : 'lit-hi']; dot(12 + (i * 53) % 154 + Math.sin(now / 500 + i) * 2, Y, 1, 1); }
    }
  } else if (wet) {
    for (let i = 0; i < 26; i++) {
      g.fillStyle = ink.wet; dot(12 + (i * 37) % 154, (now * 0.05 + i * 61) % L, 1, 3);
      const door = 1 + i % Math.max(1, Math.floor(m.n / 10)), d = A.WATER[Math.min(door, A.WATER.length - 1)];
      if ((Math.floor(now / 400) + i) % 3) { g.fillStyle = ink['wet-hi']; dot(10 + (12 + (i * 37) % 154 + Math.floor(now / 200)) % 156, y(door * 10) / S - d + (i % 2 ? 0 : Math.min(d - 1, 2)), 4, 1); }
    }
  } else { g.fillStyle = ink.dust; for (let i = 0; i < 26; i++) dot(12 + (i * 37) % 154, L - (now * 0.006 + i * 61) % L, 1, 1); }
}

function start(doc, box, run) {
  const win = doc.defaultView;
  const tick = () => {
    if (!box.isConnected) { win.clearInterval(run.timer); run.timer = 0; return; }
    if (doc.hidden || !box.clientHeight) return;
    if (run.still && run.painted === box.scrollTop) return;
    paintLive(run, box, run.still ? 0 : win.performance.now());
    run.painted = box.scrollTop;
  };
  run.still = run.m.calm;
  if (!run.timer) run.timer = win.setInterval(tick, FRAME_MS);
  tick();
}

/* Heroes on neighboring floors stand apart, pushed down from the top, then up from the foot. `list` top to bottom. Pure. */
export function apart(list, floor) {
  const at = list.map((h) => h.y);
  for (let i = 1; i < at.length; i++) at[i] = Math.max(at[i], at[i - 1] + GAP);
  for (let i = at.length - 1, b = floor + GAP; i >= 0; i--) { at[i] = Math.min(at[i], b - GAP); b = at[i]; }
  return at;
}

/**
 * Paint the shaft. `m`: { down, art, every, n (last floor drawn), best, next, marks: [{ floor, name, tag, metal, first, start, picked, act, tip }],
 * bands: [{ floor, name }], keeps: [{ floor, id }], heroes: [{ id, who, name, floor, said, sprite, dye }], off (no landing can be pressed now),
 * calm (reduced motion) }.
 */
export function patchShaft(doc, box, m) {
  let run = RUNS.get(box);
  if (!run) { run = { sig: '', timer: 0, painted: -1 }; RUNS.set(box, run); }
  const inner = box.firstChild, { y, h } = placesOf(m), ink = inkOf(doc), sig = [m.art, m.n, m.best, m.next].join();
  run.m = m; run.live = inner.querySelector('.bt-live');
  if (run.sig !== sig) {
    run.sig = sig; run.painted = -1;
    run.ink = Object.fromEntries(['lit-hi', 'lit', 'wet-hi', 'wet', 'dust'].map((k) => [k, ink(k)]));
    attr(inner, 'data-art', m.art);
    style(inner, 'height', h + 'px');
    style(inner, '--bt-at', (m.down ? 0 : Math.max(0, m.n - A.tower.n) * A.PPF * S) + 'px');
    style(inner, '--bt-foot', m.down ? null : y(0) + A.LEDGE * S + 2 + 'px');
    rows(inner.querySelector('.bt-slabs'), slabs(m), { key: (s) => s.join(), build: (s) => element(doc, `<i style="top:${s[0]}px;height:${s[1]}px;background-position:0 ${-s[2] * S}px"></i>`), patch: () => {} });
    paintDark(doc, inner.querySelector('.bt-dark'), m);
  }
  rows(inner.querySelector('.bt-bands'), m.bands, {
    key: (b) => String(b.floor), build: () => element(doc, '<span class="bt-band"></span>'),
    patch: (e, b) => { text(e, b.name); cls(e, 'is-far', b.floor + m.every / 2 > m.best); style(e, 'top', y(b.floor + m.every) + A.LEDGE * S + 3 + 'px'); },
  });
  rows(inner.querySelector('.bt-keeps'), m.keeps, {
    key: (k) => k.floor + k.id,
    build: (k) => element(doc, '<div class="bt-keep" data-hs-act="bt-tip" data-k="keep:' + k.floor + '">' + keeperHtml(k.id) + '</div>'),
    patch: (e, k) => { style(e, 'top', y(k.floor) - 128 + 'px'); cls(e, 'is-far', k.floor - m.best > m.every); },
  });
  rows(inner.querySelector('.bt-marks'), m.marks, {
    key: (l) => l.floor + (l.start ? 's' : ''),
    build: (l) => element(doc, l.start ? '<button type="button" class="bt-lb" data-landing="' + l.floor + '"><b></b><em></em></button>' : '<div class="bt-lb"><b></b><em></em></div>'),
    patch: (e, l) => {
      text(e.firstChild, l.name); text(e.lastChild, l.tag);
      attr(e, 'data-hs-act', l.start ? l.act : l.tip ? 'bt-tip' : null);
      attr(e, 'data-k', l.tip || null);
      attr(e, 'data-metal', l.first ? l.metal : null);
      if (l.start) { attr(e, 'aria-pressed', String(!!l.picked)); e.disabled = !!m.off; }
      cls(e, 'is-on', !!l.picked); cls(e, 'is-far', l.floor > m.best);
      style(e, 'top', y(l.floor) + 'px');
    },
  });
  const folk = m.heroes.map((x) => ({ ...x, y: y(x.floor) - (x.floor % m.every ? 0 : 22) })).sort((a, b) => a.y - b.y), at = apart(folk, m.down ? h - 20 : y(0) + 70);
  rows(inner.querySelector('.bt-folk'), folk.map((x, i) => ({ ...x, y: at[i] })), {
    key: (x) => x.id, build: () => element(doc, '<div class="bt-who">' + faceHtml() + '<span><b></b><em></em></span></div>'),
    patch: (e, x) => { attr(e, 'data-who', x.who); patchFace(doc, e.firstChild, x); text(e.querySelector('b'), x.name); text(e.querySelector('em'), x.said); style(e, 'top', x.y + 'px'); },
  });
  drawKeepers(doc, inner);
  start(doc, box, run);
}

/** Bring floor `f` to `share` of the way down the box; false while it is not laid out. `smooth`: a press asked for it. */
export function showFloor(box, f, share, smooth) {
  const run = RUNS.get(box);
  if (!run || !box.clientHeight) return false;
  box.scrollTo({ top: Math.max(0, placesOf(run.m).y(f) * zoomOf(box) - box.clientHeight * share), behavior: smooth && !run.still ? 'smooth' : 'auto' });
  return true;
}
