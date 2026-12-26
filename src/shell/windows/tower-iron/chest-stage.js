// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/chest-stage.js — THE OPENING: the chest drawn large and everything else gone dark.
//
// One canvas in art pixels, shown at a whole x4 (x3 on a short screen), drawn from the clock alone: the key comes up and turns, the Cinders are drawn off the fire (more for a
// dearer boost), the lid lifts, and a find rises on its light. EVERY CHEST WAS ROLLED BY THE SERVER BEFORE THIS PLAYS (./chest.js), so a skip changes
// nothing. A press moves it on; a chest with no find moves on by itself. Colors are read from the sheet (tokens; iron-chest.css .ic-ink).
// The loop stops with its canvas: a closed window, a skip or the next chest leaves nothing running.
// ════════════════════════════════════════════════════════════════════════
import { TOWER_ART } from '../../../data/tower-art.js';
import { wholePx } from '../../../render/device-px.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { icon } from './chest-view.js';

const DIR = 'assets/ui/tower/';
const METALS = Object.freeze(['bronze', 'silver', 'gold', 'platinum']);
/* THE STAGE'S ONE DENSITY, a whole number: 4, or 3 on a short screen, where the chest, its light and the find need TALL art pixels */
const TALL = 130, zoomOf = (px) => (px / 4 >= TALL ? 4 : 3);
/* when the lid starts to lift, when the words stand, how long a chest with no find waits before the next (ms) */
const LID = 1250, READY = 1900, WAIT = 3900;
const INKS = Object.freeze(['low', 'mid', 'high', 'dark', 'gloom', 'spark', 'coal']);
/* the 4 x 4 order a fade is dithered in */
const DITHER = Object.freeze([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);
/* the scene's row the chest stands on */
const FOOT = TOWER_ART.CHEST_AT.y + TOWER_ART.CHEST_AT.h;
const LIVE = new WeakMap(), ART = new Map();

function picture(doc, src) {
  if (!ART.has(src)) ART.set(src, new Promise((ok) => { const i = doc.createElement('img'); i.onload = () => ok(i); i.onerror = () => { ART.delete(src); ok(null); }; i.src = src; }));
  return ART.get(src);
}
/** Its art, asked for as the press goes out so the stage has it when the answer comes. */
export const warmStage = (doc, metal) => { for (const n of ['firebox', 'fire', 'chest-open-' + metal, 'chest-column-' + metal]) picture(doc, DIR + n + '.png'); };

const canvasOf = (doc, w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
/* an icon as one flat color, for its outline */
function flat(doc, img, ink) {
  const c = canvasOf(doc, 32, 32), x = c.getContext('2d');
  x.drawImage(img, 0, 0, 32, 32); x.globalCompositeOperation = 'source-in'; x.fillStyle = ink; x.fillRect(0, 0, 32, 32);
  return c;
}
/* the room's edges into the dark, dithered: once a stage */
function edgeOf(doc, w, h, top, tall, ink) {
  const c = canvasOf(doc, w, h), x = c.getContext('2d');
  x.fillStyle = ink;
  for (let Y = Math.max(0, top); Y < h; Y++) {
    const v = Math.max(1 - (Y - top) / 30, 1 - (top + tall - Y) / 9);
    if (v > 0) for (let X = 0; X < w; X++) if (v * 16 > DITHER[(Y & 3) * 4 + (X & 3)]) x.fillRect(X, Y, 1, 1);
  }
  return c;
}

/* one frame at `t` ms into this chest; `now` turns what never stops (the fire, the rays) */
function draw(s, t, now) {
  const { x, w, h, a, ink, floor, find } = s, cx = Math.round(w / 2), X0 = cx - 262, Y0 = floor - FOOT, OX = cx - 32, OY = floor - 79, lock = cx - 12 + Math.max(0, METALS.indexOf(s.metal)) * 8;
  const px = (X, Y, c, ww = 1, hh = 1) => { x.fillStyle = c; x.fillRect(Math.round(X), Math.round(Y), ww, hh); };
  const cut = (img, f, X, Y, fw, fh) => { if (img) x.drawImage(img, f * fw, 0, fw, fh, X, Y, fw, fh); };
  x.globalAlpha = 1; px(0, 0, ink.dark, w, h);
  if (a.box) { x.drawImage(a.box, X0, Y0); x.drawImage(a.box, X0 + a.box.width, Y0); }
  x.drawImage(s.edge, 0, 0);
  const F = TOWER_ART.FIRE_AT; cut(a.fire, Math.floor(now / (1000 / F.fps)) % F.frames, X0 + F.x, Y0 + F.y, F.w, F.h);
  /* the dark closes round the chest, in steps */
  for (const [r0, al] of [[78, .34], [66, .3], [56, .26]]) {
    x.globalAlpha = al * Math.min(1, t / 350); x.fillStyle = ink.gloom;
    const r = r0 + (Math.floor(now / 160 + r0) % 2);
    for (let y = 0; y < h; y += 2) {
      const dy = (y - (floor - 34)) / .86, half = Math.abs(dy) < r ? Math.sqrt(r * r - dy * dy) : 0, l = Math.round((cx - half) / 2) * 2, e = Math.round((cx + half) / 2) * 2;
      if (half) { x.fillRect(0, y, Math.max(0, l), 2); x.fillRect(e, y, w - e, 2); } else x.fillRect(0, y, w, 2);
    }
  }
  x.globalAlpha = 1;
  /* Cinders off the fire and into the chest, more of them for a dearer boost */
  for (let i = 0, n = s.boost * 14; i < n; i++) {
    const p = (t - 120 - i * (820 / n)) / 420;
    if (p >= 0 && p <= 1) px(X0 + 150 + (cx - X0 - 150) * p, Y0 + TOWER_ART.FIRE_AT.y + 72 - Math.sin(p * Math.PI) * (24 + i * 7 % 22) + (i * 5 % 9) - p * 4, p < .4 ? ink.spark : ink.coal, i % 4 ? 1 : 2);
  }
  /* sixteen blades of light behind a find, turning a step at a time */
  if (find && t > 1750) {
    const g = Math.min(1, (t - 1750) / 300), iy = floor - 68, turn = Math.floor(now / 140) * .045;
    for (let i = 0; i < 16; i++) {
      const th = turn + i * Math.PI / 8, len = (i % 2 ? 46 : 64) * g;
      for (let r = 14; r < len; r += 1.5) { const wd = Math.ceil(1 + r * .085 * (i % 2 ? .7 : 1)); x.globalAlpha = (1 - r / len) * .5; px(cx + Math.cos(th) * r - wd / 2, iy + Math.sin(th) * r * .86 - wd / 2, i % 2 ? ink.low : ink.mid, wd, wd); }
    }
    x.globalAlpha = 1;
  }
  if (t < LID) {
    const shake = t > 820 ? ((Math.floor(t / 45) % 2) * 2 - 1) * (t > 1050 ? 2 : 1) : 0;
    cut(a.open, 0, OX + shake, OY, 64, 80);
    /* the key: up from below, turned in its own lock */
    if (t < 900 && a.key) {
      const p = Math.min(1, t / 480), e = 1 - (1 - p) * (1 - p), wide = t > 560 ? Math.max(4, Math.round(32 * Math.abs(Math.cos((t - 560) / 340 * Math.PI)))) : 32;
      x.drawImage(a.key, Math.round(cx + 30 - (cx + 30 - lock) * e) - Math.round(wide / 2), Math.round(h + 18 - (h + 18 - (floor - 26)) * e) - 16, wide, 32);
    }
    if (t > 880 && t < 1200) { const g = (t - 880) / 320; for (let i = 0; i < 8; i++) px(lock + Math.cos(i * .785) * g * 16, floor - 26 + Math.sin(i * .785) * g * 12, g < .5 ? ink.high : ink.mid, 2, 2); }
  } else {
    cut(a.open, Math.min(7, Math.floor((t - LID) / 75)), OX, OY, 64, 80);
    if (find && t > 1700) cut(a.column, Math.min(3, Math.floor((t - 1700) / 90)), OX, OY, 64, 80);
    for (let i = 0, n = find ? 44 : 16; i < n; i++) {
      const p = (t - 1400 - i * 23) / (700 + i * 13 % 500);
      if (p < 0 || (!find && p > 1)) continue;
      const u = p % 1, sp = i * 37 % 21 - 10;
      px(cx + sp * (1 + u * (find ? 4.2 : 2.2)), floor - 34 - Math.sin(u * 1.9) * (find ? 66 : 30) + u * u * 26, u < .35 ? ink.high : u < .7 ? ink.mid : ink.low, i % 5 ? 1 : 2, i % 5 ? 1 : 2);
    }
  }
  if (find && t > 1700 && t < 1830) { x.globalAlpha = .75 - (t - 1700) / 180; px(0, 0, ink.high, w, h); x.globalAlpha = 1; }
  if (a.find && t > 1780) {
    const p = Math.min(1, (t - 1780) / 520), iy = Math.round(floor - 56 - (1 - (1 - p) ** 3) * 28 - (p === 1 ? Math.round(Math.sin(now / 420)) : 0));
    x.globalAlpha = .55; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) x.drawImage(s.outline, cx - 16 + dx, iy + dy);
    x.globalAlpha = 1; x.drawImage(a.find, cx - 16, iy, 32, 32);
  }
  /* what every chest holds, tossed out to either side */
  if (t > 1650) a.always.forEach((img, i) => { const p = Math.min(1, (t - 1650 - i * 110) / 480); if (p > 0 && img) x.drawImage(img, Math.round(cx - 16 + [-74, -50, 52][i % 3] * p), Math.round(floor - 44 + 20 * p - Math.sin(p * Math.PI) * 34), 32, 32); });
}

/** How far this chest has played, ms; an unplayed one is 0. */
const elapsed = (s) => (s.from === null ? 0 : s.now - s.from);

/**
 * Play one chest in `host` (kept while `key` stays): `o` { key, metal, keyItem, boost, find (an item id or null), always [ids], says, seat, onReady, onNext }.
 * `onReady` once its words stand; `onNext` when a chest with no find has waited its turn.
 */
export function playChest(host, o) {
  const had = LIVE.get(host);
  if (had && had.key === o.key && had.canvas.isConnected) return;
  const doc = host.ownerDocument, view = doc.defaultView;
  host.innerHTML = '<canvas aria-hidden="true"></canvas><div class="ic-say' + (o.says.cold ? ' is-cold' : '') + '" role="status" aria-live="polite"></div>' + (o.seat ? '<div class="ic-seat">' + esc(o.seat) + '</div>' : '')
    + INKS.map((n) => '<i class="ic-ink" data-ink="' + n + '" data-metal="' + esc(o.metal) + '"></i>').join('');
  const canvas = host.querySelector('canvas'), zoom = wholePx(view, zoomOf(host.clientHeight)), w = Math.ceil(host.clientWidth / zoom), h = Math.ceil(host.clientHeight / zoom), floor = h - (h >= TALL ? 26 : 8);
  canvas.width = w; canvas.height = h; canvas.style.width = w * zoom + 'px'; canvas.style.height = h * zoom + 'px';
  const x = canvas.getContext('2d'), /** @type {Record<string, string>} */ ink = {};
  for (const n of INKS) ink[n] = view.getComputedStyle(host.querySelector('.ic-ink[data-ink="' + n + '"]')).color;
  const box = TOWER_ART.FIREBOX, s = { key: o.key, canvas, x, w, h, floor, ink, metal: o.metal, boost: o.boost, find: !!o.find, from: null, now: 0, said: false, onNext: o.onNext, a: /** @type {Record<string, any>} */ ({ always: [] }),
    edge: edgeOf(doc, w, h, floor - FOOT, box.h, ink.dark), outline: null };
  x.imageSmoothingEnabled = false;
  LIVE.set(host, s);
  const pic = (n, src) => picture(doc, src).then((i) => { s.a[n] = i; });
  Promise.all([pic('box', DIR + 'firebox.png'), pic('fire', DIR + 'fire.png'), pic('open', DIR + 'chest-open-' + o.metal + '.png'), pic('column', DIR + 'chest-column-' + o.metal + '.png'), pic('key', icon(o.keyItem)),
    o.find ? pic('find', icon(o.find)) : null, ...o.always.map((id, i) => picture(doc, icon(id)).then((img) => { s.a.always[i] = img; }))]).then(() => {
    if (s.a.find) s.outline = flat(doc, s.a.find, ink.mid);
    const step = (now) => {
      if (LIVE.get(host) !== s || !canvas.isConnected) return;
      s.now = now; if (s.from === null) s.from = now;
      const t = elapsed(s);
      draw(s, t, now);
      if (!s.said && t >= READY) {
        s.said = true;
        const say = host.querySelector('.ic-say');
        say.innerHTML = '<em>' + esc(o.says.small) + '</em><b>' + esc(o.says.big) + '</b><span>' + esc(o.says.under) + '</span>';
        o.onReady();
      }
      if (!o.find && t > WAIT && s.onNext) { const go = s.onNext; s.onNext = null; go(); }
      view.requestAnimationFrame(step);
    };
    view.requestAnimationFrame(step);
  });
}

/** A press on the stage: true when it only hurried this chest to its words, false when they already stood. */
export function hurryChest(host) {
  const s = LIVE.get(host);
  if (!s || s.said) return false;
  if (s.from !== null) s.from -= Math.max(0, READY - elapsed(s));
  return true;
}
/** Stop and clear the stage. */
export function clearStage(host) { if (LIVE.has(host)) { LIVE.delete(host); host.replaceChildren(); } }
