// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/havora-scene.js — HEARTH SQUARE AT NIGHT AND THE HALL'S LOT (?ui=iron; the owner's approved Havora, 2026-12-22):
// the Great Hearth in whatever colour burns, and the Weighhouse Hall at the stage the server says. The Tavern is ./tavern-scene.js.
//
// Drawn at 1 art px, shown at 2, from the town's own pictures. What burns, who kindled it and how far the Hall has come are ../havora-iron.js's to say.
// ════════════════════════════════════════════════════════════════════════
import { IMG, el, rn, lit, std, pxCanvas } from './brush.js';
import { flameMark } from './estate-brush.js';
import { strip, folk, beat, pxCss, still } from './strip.js';

/** The night over the square down to `hor`; the shop fronts stand in it unless `open`. */
export function night(x, r, w, hor, open) {
  const n = rn(63), g = x.createLinearGradient(0, 0, 0, hor);
  g.addColorStop(0, '#0d131c'); g.addColorStop(0.7, '#1f2b38'); g.addColorStop(1, '#3a3a3d');
  x.fillStyle = g; x.fillRect(0, 0, w, hor);
  for (let i = 0; i < 60; i++) r((n() * w) | 0, (n() * hor * 0.8) | 0, 1, 1, n() < 0.25 ? '#dfe4dc' : '#66757f');
  if (open) return;
  for (const [k, X] of [['store', -40], ['depot', w - 150]]) if (IMG[k]) { x.globalAlpha = 0.32; x.drawImage(IMG[k], X, hor - IMG[k].height + 34); x.globalAlpha = 1; }
}
/** The square's setts from `y` down. */
export function plaza(x, w, y, h) {
  if (IMG.setts) for (let Y = y; Y < h; Y += 96) for (let X = 0; X < w; X += 192) x.drawImage(IMG.setts, 0, 0, 192, Math.min(96, h - Y), X, Y, 192, Math.min(96, h - Y));
}
/** One of the town's people with their feet at X, Y: 'carter', 'walk', 'e'. */
export function person(host, who, clip, dir, X, Y, at) {
  const f = folk(who, clip, dir);
  if (!f) return;
  const fw = f.image.width / f.n, s = strip(f.image, fw, f.n, X - fw / 2, Y - 58, f.fps, { at, breath: f.breath });
  if (s) host.appendChild(s);
}

/* the light each flame throws, "r,g,b" */
const GLOW = Object.freeze({ cinnabar: '255,92,60', quicklime: '255,250,226', borax: '120,230,130', honey: '255,206,96', amber: '255,160,70', marsh: '120,196,255', mosslight: '130,236,190', verdigris: '110,214,200' });
/* where the picture's top edge cuts the Hearth when it is near: 12 px over the fire */
const NEAR = -240;
/* THE SPARKS a flare throws, in the flame's light: from the logs up past the picture's edge, each on its own drift, gone in under two seconds */
function sparks(w, h, X, Y, c) {
  const n = rn(41), all = Array.from({ length: 46 }, () => ({ x: X + (n() - 0.5) * 76, y: Y - n() * 30, up: 2.4 + n() * 3.6, side: (n() - 0.5) * 2.2, at: (n() * 9) | 0, life: 14 + n() * 14, big: n() < 0.4 }));
  const box = el('canvas'), g = box.getContext('2d');
  box.className = 'ti-live'; box.width = w; box.height = h; box.style.cssText = pxCss({ left: 0, top: 0, width: w * 2, height: h * 2 });
  let i = 0;
  if (g) beat(box, 50, () => {
    g.clearRect(0, 0, w, h);
    let left = false;
    for (const p of all) {
      const age = i - p.at;
      if (age < p.life) left = true;
      if (age < 0 || age >= p.life) continue;
      g.fillStyle = age < p.life * 0.35 ? '#fffbe8' : 'rgb(' + c + ')';
      const s = p.big && age < p.life * 0.7 ? 2 : 1;
      g.fillRect((p.x + p.side * age + Math.sin((age + p.x) / 3) * 2) | 0, (p.y - p.up * age) | 0, s, s);
    }
    i++;
    if (!left) { box.remove(); return false; }
    return true;
  });
  return box;
}
/** The Great Hearth with `flame` in it (null: its own fire); `flare`: the flame has just been thrown. `near`: the fire itself fills the picture (the daily reward,
    ../daily.js), its sparks flying with the flare; else the whole Hearth stands on the square. */
export function drawHearth(host, flame, flare, near = false) {
  const w = host.clientWidth >> 1, h = host.clientHeight >> 1, X0 = ((w - 352) / 2) | 0, Y0 = near ? NEAR : h - 30 - 416, floor = Y0 + 354, c = GLOW[flame] || '255,170,80';
  const kids = [pxCanvas(w, h, (r, x) => {
    night(x, r, w, floor); plaza(x, w, floor, h);
    const v = x.createLinearGradient(0, floor, 0, floor + 92);
    v.addColorStop(0, 'rgba(8,8,12,.7)'); v.addColorStop(1, 'rgba(8,8,12,.28)');
    x.fillStyle = v; x.fillRect(0, floor, w, 92);
    if (IMG.greath) x.drawImage(IMG.greath, X0, Y0);
    if (IMG.ghstair) x.drawImage(IMG.ghstair, X0 + 84, Y0 + 417);
    lit(x, X0 + 178, Y0 + 322, 120, 0.3, c); lit(x, X0 + 178, Y0 + 322, 54, 0.24, c);
    for (const bowl of [112, 239]) lit(x, X0 + bowl, Y0 + 273, 18, 0.3, '255,190,100');
  }), strip(IMG['hf_' + flame] || IMG.hf_base, 92, 8, X0 + 128, Y0 + 252, 8), flare ? strip(IMG['hl_' + flame], 92, 6, X0 + 128, Y0 + 252, 10, { once: true }) : null];
  if (near && flare) kids.push(sparks(w, h, X0 + 174, Y0 + 320, c));
  host.replaceChildren(...kids.filter(Boolean));
}

/** The wolf pup (src/data/pup.js sprite `id`) by the near fire, drawn over it; `arrives`: it walks in from the edge, for the reward that brought it or grew it. */
export function drawPup(host, id, arrives) {
  const w = host.clientWidth >> 1, h = host.clientHeight >> 1, X = Math.min((w >> 1) + 104, w - 40), Y = h - 12;
  const stand = (clip, dir, x) => { const f = folk(id, clip, dir), fw = f && f.image.width / f.n; return f && strip(f.image, fw, f.n, x - f.anchor[0], Y - f.anchor[1], f.fps, { breath: f.breath, at: 1 }); };
  const rest = stand('idle', 'sw', X), from = w - X + 30, walk = arrives && !still(host.ownerDocument) ? stand('walk', 'w', X) : null;
  if (!rest) return;
  if (!walk) { host.appendChild(rest); return; }
  let left = from;
  const lay = () => { walk.style.transform = 'translateX(' + left * 2 + 'px)'; };
  lay(); host.appendChild(walk);
  beat(walk, 40, () => { left -= 2; if (left > 0) { lay(); return true; } walk.replaceWith(rest); return false; });
}

/* ── THE HALL'S LOT ── */
const HALL = Object.freeze(['wh_staked', 'wh_footings', 'wh_framed', 'wh_walled', 'wh_finished']);
/* who works there at each stage: [who, clip, way, from the Hall's left edge or its right ("R") or the picture's ("W"), over the street] */
const CREW = Object.freeze([
  [['folk_carter', 'idle', 'e', 70, -40], ['folk_dock_porter', 'walk', 'w', 168, -30]],
  [['outfit_brute', 'attack', 'e', 60, -30], ['folk_dock_porter', 'walk', 'e', 190, -50], ['folk_water_carrier', 'idle', 's', 126, -66]],
  [['outfit_brute', 'attack', 'w', 128, -22], ['folk_carter', 'idle', 's', 92, -104], ['folk_dock_porter', 'walk', 'w', 238, -34]],
  [['outfit_brute', 'attack', 'e', 24, -48], ['folk_carter', 'idle', 's', 232, -104], ['folk_dock_porter', 'idle', 'w', 232, -48], ['folk_water_carrier', 'walk', 'w', 136, 2]],
  [['folk_market_woman', 'idle', 's', 92, 10], ['folk_fishmonger', 'idle', 'w', 170, 12], ['folk_sweeper', 'idle', 'w', 'W', 6]],
]);

function pole(r, X, Y, H) { r(X, Y - H, 4, H, '#120c07'); r(X + 1, Y - H, 2, H, '#8a6039'); r(X + 1, Y - H, 1, H, '#b98a57'); }
function deck(r, X, Y, W) { r(X, Y, W, 5, '#120c07'); r(X, Y + 1, W, 3, '#8f683e'); r(X, Y + 1, W, 1, '#c09664'); for (let i = 9; i < W; i += 13) r(X + i, Y + 1, 1, 3, '#5a3f26'); }
function brace(r, X, Y, W, H) { for (let i = 0; i < W; i++) { const q = (Y - (i * H) / W) | 0; r(X + i, q, 1, 3, '#120c07'); r(X + i, q, 1, 2, '#7a5433'); } }
/* a scaffold up one side of the front: four poles, two decks, a ladder */
function scaffold(r, X, W, by) {
  for (const q of [0, W - 4]) pole(r, X + q, by + 2, 132);
  brace(r, X + 3, by - 10, W - 6, 38); brace(r, X + 3, by - 66, W - 6, 38);
  deck(r, X - 4, by - 48, W + 8); deck(r, X - 4, by - 104, W + 8);
  const c = X + (W >> 1);
  for (let q = 0; q < 44; q += 6) { r(c - 5, by - 46 + q, 11, 2, '#120c07'); r(c - 5, by - 46 + q, 11, 1, '#a8784a'); }
  r(c - 6, by - 52, 2, 54, '#74502f'); r(c + 5, by - 52, 2, 54, '#74502f');
}
/* the tools and the timber about the lot, by stage: [picture, x, over the street] */
function yardOf(k, w, A, L, R) {
  return [[['rope', L + 40, -26], ['sledge', R - 52, -8], ['blocks', A - 8, -4], ['qtools', L + 176, -70]],
    [['blocks', A - 14, -6], ['blocks', L + 176, -96], ['sledge', R - 44, -6], ['qtools', A + 24, 2], ['barrow', R - 34, -78]],
    [['pile', A - 20, -2], ['pile', A - 6, 6], ['crane', R - 14, -94], ['workt', R - 30, -8], ['sacks', R - 6, 4]],
    [['sacks', A - 20, 2], ['blocks', L + 78, 8], ['crane', R - 10, -100], ['barrow', R - 22, 4]],
    [['tubs', L + 50, 6], ['tubs', L + 170, 6], ['counterScale', L + 4, 8], ['crates', w - 44, 4], ['stall', 2, 2]]][k];
}

/** The lot with the Hall at stage `k` (0 staked out, 4 standing); `plaque`: it is finished, and the givers' plaque hangs on it. */
export function drawHall(host, k, plaque) {
  const w = host.clientWidth >> 1, h = host.clientHeight >> 1, L = ((w - 256) / 2) | 0, top = h - 52 - 256, by = h - 52, R = L + 258;
  host.replaceChildren(pxCanvas(w, h, (r, x) => {
    const n = rn(19), S = (p, X, Y) => std(x, p, X, Y, { shade: true });
    if (IMG.till) for (let Y = 0; Y < h; Y += 32) for (let X = 0; X < w; X += 32) x.drawImage(IMG.till, 64, 32, 32, 32, X, Y, 32, 32);
    /* the ground round the lot: trodden by carts while the work lasts, swept and planted once it is over */
    if (k < 4) for (let i = 0; i < 620; i++) { const a = n() * 6.28, d = 0.86 + n() * 0.3, X = L + 128 + Math.cos(a) * 150 * d, Y = top + 170 + Math.sin(a) * 104 * d; r(X | 0, Y | 0, (4 + n() * 7) | 0, 2, n() < 0.5 ? '#6b5236' : '#7a6143'); }
    for (let i = 0; i < 90; i++) { const X = (n() * w) | 0, Y = (n() * (h - 66)) | 0; r(X, Y, 1, 3, '#5d7d3f'); r(X + 2, Y + 1, 1, 2, '#44632f'); }
    plaza(x, w, h - 66, h); r(0, h - 67, w, 1, '#1a1c14'); r(0, h - 66, w, 2, '#6b665c');
    x.fillStyle = 'rgba(12,16,16,.36)'; x.fillRect(0, 0, w, h);
    if (IMG[HALL[k]]) x.drawImage(IMG[HALL[k]], L, top);
    if (k < 4) S('stall', 2, (h * 0.4) | 0);   // the traders keep their stalls on the bank until the Hall stands
    if (k === 3) { scaffold(r, L + 2, 44, by); scaffold(r, L + 210, 44, by); }
    for (const [p, X, over] of yardOf(k, w, L - 2, L, R)) S(p, X, by + over);
    if (plaque && IMG.plaque) x.drawImage(IMG.plaque, L + 214, h - 92);
    if (k >= 3) lit(x, L + 128, h - 86, 60, 0.2);
    std(x, 'lamp', w - 28, h * 0.42); lit(x, w - 18, h * 0.42 - 34, 46, 0.28);
    if (k === 4) for (const X of [L + 40, L + 216]) lit(x, X, by - 46, 40, 0.26);
    const v = x.createLinearGradient(0, h - 60, 0, h);
    v.addColorStop(0, 'rgba(6,6,8,0)'); v.addColorStop(0.45, 'rgba(6,6,8,.86)'); v.addColorStop(1, 'rgba(6,6,8,.94)');
    x.fillStyle = v; x.fillRect(0, h - 60, w, 60);
  }));
  /** @type {[string, string, string, any, number][]} */ (/** @type {unknown} */ (CREW[k])).forEach(([who, clip, dir, X, over], i) => person(host, who, clip, dir, X === 'W' ? w - 62 : L + X, by + over, i));
}

/* ── THE COUNTER'S SMALL PICTURES ── */

/** The pole the three pennants hang from. */
export const pennantPole = () => pxCanvas(186, 8, (r) => {
  r(0, 2, 186, 4, '#120c07'); r(1, 3, 184, 2, '#5a3f26'); r(1, 3, 184, 1, '#8a6039');
  for (const X of [0, 181]) { r(X, 0, 5, 8, '#120c07'); r(X + 1, 1, 3, 6, '#b59658'); r(X + 1, 1, 3, 1, '#e6c986'); }
});
/** A pennant's cloth; the open one hangs lower and catches the light. */
export function pennant(on) {
  const h = on ? 31 : 25, c = on ? ['#8a2a1e', '#a93a28', '#641c14'] : ['#561b15', '#6a251c', '#3d120e'], g = on ? '#e6c986' : '#8f7445';
  return pxCanvas(56, h, (r) => {
    for (let y = 0; y < h; y++) for (let X = 0; X < 56; X++) {
      const cut = Math.max(0, y - (h - 8)), f = X % 14;
      if (cut && Math.abs(X - 27.5) < cut * 3.4 - 1) continue;
      r(X, y, 1, 1, X === 0 || X === 55 ? '#1c0a08' : f < 2 ? c[2] : f > 9 && f < 12 ? c[1] : c[0]);
    }
    r(2, 2, 52, 1, g); r(3, 3, 1, h - 12, g); r(52, 3, 1, h - 12, g); r(8, 0, 3, 3, '#b59658'); r(45, 0, 3, 3, '#b59658');
  });
}
/* a powder's two colours, and a named flame's */
const POWDER = Object.freeze({ cinnabar: ['#c8412c', '#f08a5c'], quicklime: ['#d9d4c2', '#fffbe8'], borax: ['#4f9a58', '#9fdc8e'] });
/** A bowl of powder `id`. */
export const bowl = (id) => pxCanvas(34, 20, (r) => {
  const [a, b] = POWDER[id] || POWDER.quicklime;
  for (let y = 0; y < 8; y++) { const q = (6 + y * 1.2) | 0; r(17 - q, 3 + y, 2 * q, 1, y < 3 ? b : a); }
  for (let i = 0; i < 12; i++) r(8 + ((i * 7) % 19), 6 + ((i * 3) % 5), 1, 1, b);
  r(4, 11, 26, 2, '#120c07'); r(5, 11, 24, 1, '#b59658');
  for (let y = 0; y < 6; y++) r(6 + y, 13 + y, 22 - 2 * y, 1, y < 1 ? '#8f7445' : '#5a4426');
  r(11, 19, 12, 1, '#120c07');
});
/** One of the Hearthrise's flames, lit or waiting. */
export const flamePip = (on) => pxCanvas(14, 18, (r) => {
  const c = on ? ['#74211a', '#c8562a', '#f0a04a', '#ffe2a0'] : ['#15171a', '#23262b', '#2c3036', '#2c3036'];
  for (const [X, y, W] of [[6, 0, 2], [5, 2, 3], [4, 4, 5], [3, 6, 7], [2, 8, 9], [1, 10, 11], [1, 12, 12], [2, 14, 10], [3, 16, 8]]) r(X, y, W, 2, c[1]);
  r(4, 9, 6, 8, c[2]); r(5, 12, 4, 5, c[3]); r(1, 17, 12, 1, c[0]);
});
/** The shield over the contributors' names, and one of the plaque's four corners. */
export const crest = () => pxCanvas(22, 24, (r) => {
  for (let y = 0; y < 24; y++) {
    const q = y < 13 ? 11 : Math.max(1, (11 - Math.pow(y - 12, 1.32) * 0.42) | 0);
    r(11 - q, y, 2 * q, 1, '#2a1d0c');
    if (y > 0 && y < 23) r(12 - q, y, Math.max(1, 2 * q - 2), 1, '#d8b46c');
    if (y > 1 && y < 21) r(13 - q, y, Math.max(1, 2 * q - 4), 1, '#6b4a1c');
  }
  flameMark(r, 11, 17, ['#a8792c', '#f0cf7e', '#fff3c8']);
});
export const corner = () => pxCanvas(12, 12, (r) => {
  r(0, 0, 12, 2, '#d8b46c'); r(0, 0, 2, 12, '#d8b46c'); r(0, 0, 12, 1, '#f0cf7e'); r(3, 3, 6, 1, '#a8792c'); r(3, 3, 1, 6, '#a8792c');
  r(4, 4, 3, 3, '#f0cf7e'); r(5, 5, 1, 1, '#6b4a1c'); r(8, 5, 2, 1, '#d8b46c'); r(5, 8, 1, 2, '#d8b46c');
});
/** The Tavern's sign: a tankard. */
export const tankardSign = () => pxCanvas(12, 13, (r) => {
  r(0, 1, 9, 12, '#120c07'); r(1, 2, 7, 10, '#b9713c'); r(1, 2, 2, 10, '#efb27a'); r(1, 5, 7, 1, '#7d4520'); r(1, 9, 7, 1, '#7d4520');
  r(8, 4, 4, 6, '#120c07'); r(8, 5, 3, 4, '#d8945a'); r(8, 6, 2, 2, '#120c07'); r(0, 0, 9, 3, '#f2ead2'); r(1, 0, 4, 1, '#fffbe8');
});
/** A bare layer over the picture. */
export const layer = () => { const d = el('div'); d.className = 'ti-live ti-layer'; return d; };
