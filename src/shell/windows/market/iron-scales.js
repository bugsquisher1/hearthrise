// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-scales.js — ALDOUS PELL'S SCALES (?ui=iron; the owner-approved Market, 2026-12-22,
// art/ui-concepts/2026-12-21/market): the goods in the left pan, the gold in the right, and the beam tilted by how the price in hand stands
// to the item's Typical Price. Level with no Typical Price: a trade nobody can compare says nothing.
//
// One art pixel is two screen pixels, in the page's tokens (iron-art.js inks); the brass weights and the inkwell are drawn pieces
// (assets/ui/iron/market). The scales show the caller's numbers and own none. Under prefers-reduced-motion they stand at rest at once, and
// the loop runs only while something moves.
//   makeScales(host, plate)          the scene in `host`: { lay(short), weigh(load), kick(n) }
//     lay(short)                     fits the canvas to the host; `short` the 1366 x 768 height
//     weigh({ key, icon, qty, total, price, typical, left, few, right, mid, midHead })   puts goods and gold on the pans; null empties them.
//                                    `few` stands under the left pan where `left`, the goods' long name, has no room beside the plate
//     kick(n)                        a push on the beam: a trade the server just answered
// ════════════════════════════════════════════════════════════════════════
import { motionReduced } from '../../../render/motion.js';
import { inks, rng } from './iron-art.js';
import { text, prop, style } from '../../../render/paint.js';

/* how far the beam goes for a price: a cube-root-like ease to 30% off, then the stop. -1..1, right pan down positive when the price is high. Pure. */
export function tiltOf(price, typical) {
  if (!(price > 0) || !(typical > 0)) return 0;
  const d = price / typical - 1;
  return Math.sign(d) * Math.min(1, Math.pow(Math.abs(d) / 0.3, 0.75));
}

/* goods: where each piece lies (x, height off the pan, size), back to front, by how many there are */
const HEAP = [[[0, 0, 30]], [[-8, 1, 22], [8, 0, 22]], [[1, 8, 20], [-11, 1, 20], [11, 0, 20]], [[-7, 9, 18], [8, 9, 18], [-15, 1, 18], [14, 1, 18], [0, 0, 19]], [[0, 17, 16], [-9, 10, 16], [9, 10, 16], [-17, 2, 16], [17, 2, 16], [-7, 0, 17], [7, 0, 17]]];
const heapOf = (q) => HEAP[q >= 1000 ? 4 : q >= 100 ? 3 : q >= 10 ? 2 : q >= 2 ? 1 : 0];
/* gold: coin places, sorted so a pile grows outward and upward together */
const COINS = (() => {
  const R = rng(23), o = [];
  for (let j = 0; j < 9; j++) { const W = 20 - j * 2.3; for (let x = -W; x <= W; x += 7.6) o.push([Math.round(x + (R() - 0.5) * 3), j, j * 1.25 + Math.abs(x) * 0.34 + R() * 1.6, R()]); }
  for (const c of o) for (const b of o) if (b[1] === c[1] - 1 && Math.abs(b[0] - c[0]) < 8) c[2] = Math.max(c[2], b[2] + 0.01);
  return o.sort((a, b) => a[2] - b[2]);
})();
const coinsFor = (n) => (n > 0 ? Math.min(COINS.length, Math.max(1, Math.round(0.85 * Math.pow(Math.log10(n + 1), 2.1)))) : 0);
const sacksFor = (n) => (n >= 100000 ? 2 : n >= 10000 ? 1 : 0);

/* THE PICTURES: each asked for once a page. An icon is cropped to what is drawn in it, so goods stand on the pan. */
const PICS = new Map();
function pic(doc, url, then) {
  if (PICS.has(url)) { const had = PICS.get(url); if (Array.isArray(had)) had.push(then); else if (had) then(had); return; }
  PICS.set(url, [then]);
  const img = doc.createElement('img');
  img.onload = () => {
    const w = img.naturalWidth, h = img.naturalHeight, c = doc.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    const d = g.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const got = x1 < x0 ? { img, x: 0, y: 0, w, h } : { img, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }, waiting = PICS.get(url);
    PICS.set(url, got);
    for (const f of waiting) f(got);
  };
  img.onerror = () => PICS.set(url, null);
  img.src = url;
}

const MAX = 11, FRONT = 24, PLATE = 57;   // PLATE: half the plate's width
/** The scales in `host`, with the weighmaster's plate under them. */
export function makeScales(host, plate) {
  const doc = host.ownerDocument, view = doc.defaultView;
  host.innerHTML = '<canvas aria-hidden="true"></canvas><b class="mk-cap" data-c="left"></b><b class="mk-cap ik-gold" data-c="right"></b><span class="mk-cap is-mid" data-c="mid"><b></b><span></span></span><span class="mk-plate"></span>';
  const cv = host.querySelector('canvas'), cap = (n) => host.querySelector('[data-c="' + n + '"]');
  text(host.querySelector('.mk-plate'), plate);
  /* a: beam tilt in art px at the pan (left up is +), v its speed, t where it wants to rest; s/sv each pan's swing on its cords; drop: goods
     falling into the pan; coins: on the pan now, coinT: filling to. One step is 1/60 s. */
  const S = { a: 0, v: 0, t: 0, s: [0, 0], sv: [0, 0], drop: 0, dv: 0, coins: 0, coin0: 0, coinT: 0, fall: 0, raf: 0, last: 0, w: 0, h: 0, hy: 0, arm: 0, cord: 0, key: '', icon: null, px: false, qty: 0, total: 0, level: true, said: '', left: '', few: '', goods: '' };
  const still = () => motionReduced(view);
  /** @type {{ weights?: HTMLImageElement, inkwell?: HTMLImageElement }} */
  const art = {};
  const stamp = new URL(import.meta.url).search;
  for (const n of ['weights', 'inkwell']) pic(doc, new URL('assets/ui/iron/market/' + n + '.png' + stamp, doc.baseURI).href, (p) => { art[n] = p.img; draw(); });

  function draw() {
    if (!S.w || !cv.isConnected) return;
    const p = inks(doc), g = cv.getContext('2d'), { w, h, hy, arm, cord: L } = S, cx = Math.floor(w / 2), ct = h - FRONT;
    const BZ = [p['xp-0'], p.bronze, p['bronze-d'], p['bronze-dd'], p['brass-lo']];
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w * 2, h * 2); g.setTransform(2, 0, 0, 2, 0, 0);
    const r = (x, y, W, H, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), W, H); };
    const y0 = (x) => hy + Math.round((x - cx) / arm * S.a) - Math.round(Math.cos((x - cx) / arm * 1.45) * 4) + 3, panY = (s) => y0(cx + s * arm) + 2 + L;
    /* the counter: one hearthstone slab with a bronze lip, and the weighmaster's plate on its front */
    const R = rng(17);
    r(0, ct, w, 1, p.void); r(0, ct + 1, w, 6, p['slab-1']); r(0, ct + 1, w, 1, p['slab-3']);
    for (let i = 0; i < w * 0.9; i++) r(Math.floor(R() * w), ct + 2 + Math.floor(R() * 5), 1 + Math.floor(R() * 2), 1, R() < 0.6 ? p['slab-0'] : p['slab-2']);
    r(0, ct + 7, w, 1, p.void); r(0, ct + 8, w, 2, BZ[2]); r(0, ct + 8, w, 1, BZ[1]); r(0, ct + 10, w, 1, BZ[4]); r(0, ct + 11, w, 13, p.front); r(0, ct + 11, w, 1, p['front-lo']);
    for (let x = cx % 58; x < w; x += 58) { r(x, ct + 11, 1, 13, p['front-lo']); r(x + 1, ct + 12, 1, 12, p['front-hi']); }
    r(0, ct + 23, w, 1, p.void);
    r(cx - PLATE, ct + 12, PLATE * 2, 11, p.void); r(cx - 56, ct + 13, 112, 9, BZ[2]); r(cx - 56, ct + 13, 112, 1, BZ[0]); r(cx - 56, ct + 13, 1, 9, BZ[1]); r(cx - 56, ct + 21, 112, 1, BZ[3]);
    for (const x of [cx - 54, cx + 53]) r(x, ct + 17, 1, 1, BZ[4]);
    /* shadows on the stone: wide and faint while a pan hangs high, small and dark as it comes down */
    for (const s of [-1, 1]) {
      const gap = Math.max(0, ct - (panY(s) + 8)), k = gap < 3 ? 0 : gap < 9 ? 1 : gap < 16 ? 2 : 3, W = [15, 18, 21, 24][k], c = p['shade-' + k], x = cx + s * arm + S.s[(s + 1) / 2];
      r(x - W, ct + 2, W * 2, 2, c); r(x - W + 4, ct + 1, W * 2 - 8, 1, c); r(x - W + 4, ct + 4, W * 2 - 8, 1, c);
    }
    g.imageSmoothingEnabled = false;
    if (art.weights) { const x = cx - arm + 31; r(x + 2, ct + 1, 30, 1, p['shade-2']); g.drawImage(art.weights, x, ct - 18); }
    if (art.inkwell) { const x = cx + arm - 52; r(x + 4, ct + 1, 16, 1, p['shade-2']); g.drawImage(art.inkwell, x, ct - 33); }
    /* the hanger: a bronze plate bolted to the rail, and an iron chain */
    for (let y = 4; y < hy - 9; y += 5) { r(cx - 2, y, 4, 5, p.void); r(cx - 1, y, 2, 4, y % 2 ? p['iron-2'] : p['iron-3']); }
    r(cx - 13, 0, 26, 7, p.void); r(cx - 12, 0, 24, 6, BZ[2]); r(cx - 12, 5, 24, 1, BZ[4]); r(cx - 12, 0, 24, 1, BZ[1]);
    for (const x of [cx - 10, cx + 8]) { r(x, 2, 2, 2, BZ[0]); r(x, 3, 2, 1, BZ[3]); }
    r(cx - 4, 4, 8, 4, p.void); r(cx - 3, 5, 6, 2, p['iron-2']); r(cx - 5, hy - 10, 10, 5, p.void); r(cx - 4, hy - 9, 8, 3, p['iron-2']); r(cx - 4, hy - 9, 8, 1, p['iron-3']);
    /* the beam: iron, sheared by whole pixels, thick at the middle with an arched back */
    const thick = (x) => Math.max(2, Math.round(6 - Math.abs(x - cx) / arm * 3.4));
    for (let x = cx - arm - 3; x <= cx + arm + 3; x++) r(x, y0(x) - 1, 1, thick(x) + 2, p.void);
    for (let x = cx - arm - 2; x <= cx + arm + 2; x++) {
      const u = Math.abs(x - cx) / arm, n = thick(x), y = y0(x);
      r(x, y, 1, n, p['iron-1']); r(x, y, 1, 1, p['iron-3']);
      if (n > 3) r(x, y + n - 1, 1, 1, p['iron-0']);
      if (u > 0.93 || (u > 0.42 && u < 0.47)) { r(x, y, 1, n, BZ[2]); r(x, y, 1, 1, BZ[0]); r(x, y + n - 1, 1, 1, BZ[3]); }
    }
    /* the quadrant and its needle */
    for (let i = -14; i <= 14; i++) { const y = hy + 22 - Math.round(i * i / 28); r(cx + i, y - 1, 1, 4, p.void); r(cx + i, y, 1, 2, BZ[2]); r(cx + i, y, 1, 1, BZ[1]); }
    for (const i of [-12, -6, 0, 6, 12]) { const y = hy + 22 - Math.round(i * i / 28); r(cx + i, y - (i ? 2 : 3), 1, i ? 2 : 3, i ? BZ[1] : BZ[0]); }
    r(cx - 6, hy - 5, 12, 12, p.void); r(cx - 7, hy - 3, 14, 8, p.void); r(cx - 5, hy - 4, 10, 10, BZ[2]); r(cx - 6, hy - 2, 12, 6, BZ[2]); r(cx - 4, hy - 4, 8, 1, BZ[0]); r(cx - 6, hy - 2, 1, 5, BZ[1]);
    r(cx - 4, hy + 5, 8, 1, BZ[3]); r(cx - 2, hy - 1, 4, 4, p.void); r(cx - 1, hy, 2, 2, S.level ? p['iron-2'] : p['ember-2']);
    const nx = -S.a / MAX * 11, at = (i) => cx + Math.round(nx * i / 12) - (i < 5 ? 1 : 0);
    for (let i = 0; i < 13; i++) r(at(i) - 1, hy + 7 + i, i < 5 ? 4 : 3, 1, p.void);
    for (let i = 0; i < 13; i++) r(at(i), hy + 7 + i, i < 5 ? 2 : 1, 1, i < 9 ? p.label : p['coal-3']);
    /* the pans: a shallow brass dish seen from a little above, its far rim behind what lies in it, its near rim in front */
    const PW = 26, lip = (x) => Math.round(3 * Math.sqrt(Math.max(0, 1 - x * x / (PW * PW)))), deep = (u) => Math.round(5 * Math.sqrt(1 - u * u) * (1 - u * u * 0.35));
    const pan = (s, fill) => {
      const hx = cx + s * arm, y = y0(hx) + 2, sw = S.s[(s + 1) / 2], x = hx + Math.round(sw), py = y + L;
      const cord = (o, e, front) => {
        for (let i = 0; i <= L + e; i++) r(hx + Math.round((o + sw) * i / L) - 1, y + i, 3, 1, p.void);
        for (let i = 0; i <= L + e; i++) if (i % 3 !== 2) r(hx + Math.round((o + sw) * i / L), y + i, 1, 1, front ? (i % 3 ? p['iron-4'] : p['iron-5']) : p['iron-2']);
      };
      cord(0, -3, false);
      for (let i = -PW; i <= PW; i++) { const e = lip(i); r(x + i, py - e - 1, 1, e * 2 + 2, p.void); }
      for (let i = -PW + 1; i < PW; i++) { const e = lip(i); r(x + i, py - e, 1, e * 2 + 1, BZ[4]); r(x + i, py - e, 1, 1, BZ[2]); }
      fill(x, py);
      for (let i = -PW; i <= PW; i++) r(x + i, py + lip(i), 1, deep(i / PW) + 2, p.void);
      for (let i = -PW + 1; i < PW; i++) {
        const d = Math.max(1, deep(i / PW));
        for (let k = 0; k < d; k++) r(x + i, py + lip(i) + k, 1, 1, k === 0 ? (i > -18 && i < -7 ? p.glint : BZ[0]) : k === 1 ? BZ[1] : k >= d - 1 && d > 2 ? BZ[4] : i < -4 ? BZ[2] : BZ[3]);
      }
      cord(-PW + 2, 0, true); cord(PW - 2, 0, true); r(x - PW + 1, py - 1, 3, 3, BZ[0]); r(x + PW - 3, py - 1, 3, 3, BZ[1]);
    };
    pan(-1, (x, py) => {
      const I = S.icon;
      if (!I || !S.qty) return;
      if (S.drop < 2) r(x - 15, py + 1, 30, 1, p['shade-pan']);
      g.save(); g.imageSmoothingQuality = 'high';
      for (const [ox, up, z] of heapOf(S.qty)) {
        /* pixel art stays on whole pixels; a painted icon is scaled to its place */
        const k = S.px ? (z >= 30 ? 1 : 0.5) : z / Math.max(I.w, I.h), W = I.w * k, H = I.h * k;
        g.imageSmoothingEnabled = !S.px;
        g.drawImage(I.img, I.x, I.y, I.w, I.h, Math.round((x + ox - W / 2) * 2) / 2, Math.round((py + 3 - up - H - S.drop) * 2) / 2, W, H);
      }
      g.restore();
    });
    pan(1, (x, py) => {
      const n = Math.round(S.coins);
      if (!n) return;
      const sack = (a) => {
        const H = 17, y = py - 7 - H, W = (j) => (j < 3 ? 4 - j : j < 5 ? 2 : Math.round(3 + 7 * Math.sqrt(1 - Math.pow((j - 12) / 8, 2))));
        for (let j = 0; j < H; j++) r(a - W(j) - 1, y + j, W(j) * 2 + 2, 1, p.void);
        r(a - 3, y - 1, 7, 1, p.void);
        for (let j = 0; j < H - 1; j++) { const k = W(j), tie = j === 3 || j === 4; r(a - k, y + j, k * 2, 1, tie ? p.head : p['sack-1']); r(a - k, y + j, Math.max(1, k - 3), 1, tie ? BZ[0] : p['sack-2']); r(a + k - 2, y + j, 2, 1, p['sack-0']); }
      };
      const k = sacksFor(S.total);
      if (k && n > 8) { sack(x - 13); if (k > 1) sack(x + 13); }
      const on = COINS.slice(0, n).map((c, i) => [...c, i]).sort((a, b) => a[1] - b[1] || a[0] - b[0])
        .map(([ox, j, , z, i]) => [x + ox, py - j * 3 + (Math.abs(ox) > 13 ? -1 : 0) - Math.round(i >= n - 3 && S.fall ? S.fall * (1 + (n - 1 - i) * 0.7) : 0), z]);
      for (const [a, b] of on) { r(a - 4, b - 2, 9, 4, p.void); r(a - 3, b - 3, 7, 6, p.void); }
      for (const [a, b, z] of on.reverse()) {
        const dim = (a - x) * 0.02 + z * 0.7, dark = dim > 0.55, c = dark ? p['coin-3'] : p['coin-4'];
        r(a - 4, b - 1, 9, 3, p['coin-0']); r(a - 3, b - 2, 7, 5, p['coin-0']); r(a - 3, b - 1, 7, 2, dark ? p['coin-2'] : p['coin-3']); r(a - 2, b - 2, 5, 1, c); r(a - 2, b - 1, 4, 1, c);
        if (dim < 0.3) r(a - 2, b - 2, 2, 1, p.glint);
        r(a - 2, b + 1, 5, 1, p['coin-1']);
      }
    });
  }

  function rest() { S.a = S.t; S.v = 0; S.drop = S.dv = S.fall = 0; S.coins = S.coinT; S.s = [0, 0]; S.sv = [0, 0]; }
  /* one 60th of a second. Heavier trades swing slower. A pan that reaches the stone stops on it. True at rest. */
  function step() {
    const m = 1 + Math.log10(S.total + 1) * 0.22;
    S.v = (S.v + (S.t - S.a) * 0.03 / m) * 0.945;
    S.a += S.v;
    if (Math.abs(S.a) > MAX) { S.a = Math.sign(S.a) * MAX; S.v *= -0.22; }
    if (S.drop > 0 || S.dv) { S.dv += 0.42; S.drop -= S.dv; if (S.drop <= 0) { S.drop = 0; S.dv = 0; S.v -= 0.62; S.sv[0] += 0.35; } }
    if (S.coins !== S.coinT && !S.drop) {
      const d = S.coinT - S.coins, k = Math.sign(d) * Math.min(Math.abs(d), Math.max(0.5, Math.abs(S.coinT - S.coin0) / 26));
      S.coins += k; S.v += k > 0 ? 0.035 : -0.02; S.fall = k > 0 ? (S.fall > 0 ? S.fall - 1.6 : 5) : 0;
      if (S.coins === S.coinT) { S.fall = 0; S.sv[1] -= 0.3; }
    } else S.fall = 0;
    for (const i of [0, 1]) { S.sv[i] = (S.sv[i] - S.s[i] * 0.035 + S.v * (i ? -0.03 : 0.03)) * 0.955; S.s[i] = Math.max(-3, Math.min(3, S.s[i] + S.sv[i])); }
    const done = !S.drop && S.coins === S.coinT && Math.abs(S.v) < 0.012 && Math.abs(S.t - S.a) < 0.3 && S.s.every((s, i) => Math.abs(s) < 0.35 && Math.abs(S.sv[i]) < 0.02);
    if (done) rest();
    return done;
  }
  function run() {
    if (S.raf) return;
    if (still()) { rest(); draw(); return; }
    S.last = 0;
    const f = (now) => {
      S.raf = 0;
      if (!cv.isConnected) return;
      let k = S.last ? Math.min(4, Math.round((now - S.last) / 16.67)) : 1, done = false;
      if (k) { S.last = now; while (k-- > 0 && !done) done = step(); draw(); }
      if (!done) S.raf = view.requestAnimationFrame(f);
    };
    S.raf = view.requestAnimationFrame(f);
  }

  /* the captions stand under the pans and under the quadrant */
  function place() {
    const cx = Math.floor(S.w / 2), yc = (S.h - 13) * 2 + 1;
    for (const { n, x, y } of [{ n: 'left', x: cx - S.arm, y: yc }, { n: 'right', x: cx + S.arm, y: yc }, { n: 'mid', x: cx, y: (S.hy + 27) * 2 }]) { style(cap(n), 'left', x * 2 + 'px'); style(cap(n), 'top', y + 'px'); }
    style(host.querySelector('.mk-plate'), 'left', cx * 2 + 'px'); style(host.querySelector('.mk-plate'), 'top', (S.h - 11) * 2 + 'px');
  }
  /* what the left pan holds: read again only when the words or the width change. The sheet's head says the whole name right under it */
  function goods() {
    const c = cap('left'), said = [S.left, S.few, S.w].join('|');
    if (said === S.goods || !S.w) return;
    S.goods = said;
    text(c, S.left);
    const room = 4 * Math.min(Math.floor(S.w / 2) - S.arm, S.arm - PLATE - 2);
    if (c.offsetWidth > room) text(c, S.few);
  }
  return {
    lay(short) {
      const w = Math.floor(host.clientWidth / 2), h = short ? 124 : 154;
      if (w < 100 || (w === S.w && h === S.h)) return;
      Object.assign(S, { w, h, hy: short ? 37 : 47, arm: Math.min(98, Math.floor(w * 0.34)) });
      S.cord = h - FRONT - MAX - 9 - (S.hy + 5);
      cv.width = w * 2; cv.height = h * 2;
      style(host, 'height', h * 2 + 'px');
      place(); goods(); draw();
    },
    weigh(o) {
      S.left = o ? o.left : ''; S.few = o ? o.few || '' : ''; goods(); text(cap('right'), o ? o.right : '');
      text(cap('mid').firstChild, o ? o.midHead || '' : ''); text(cap('mid').lastChild, o ? o.mid || '' : ''); prop(cap('mid').firstChild, 'hidden', !(o && o.midHead));
      const said = o ? [o.key, o.qty, o.total, o.price, o.typical].join('|') : '';
      if (said === S.said) return;
      S.said = said;
      S.level = !o || !(o.price > 0) || !(o.typical > 0);
      S.t = o ? Math.round(tiltOf(o.price, o.typical) * MAX) : 0;
      S.qty = o ? o.qty : 0; S.total = (o && o.total) || 0; S.coin0 = S.coins; S.coinT = coinsFor(S.total);
      const key = o && o.qty && o.icon ? o.key : '', fresh = key !== S.key;
      S.key = key;
      if (!key) { S.icon = null; run(); return; }
      if (!fresh) { run(); return; }
      pic(doc, o.icon, (got) => {
        if (S.key !== key) return;
        S.icon = got; S.px = !!o.px; S.drop = FRONT; S.dv = 0; S.coins = 0; S.coin0 = 0;
        run();
      });
    },
    kick(n) { S.v += n * 0.4; run(); },
  };
}
