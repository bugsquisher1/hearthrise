// ════════════════════════════════════════════════════════════════════════
// src/world/core/stir.js — WHAT NEVER QUITE STANDS STILL ON A HUNTING GROUND, AS HARD PIXELS (display only; rows: src/data/world/hunt-stir.js).
//
// PURE. Laid once per compiled map (stirOf) and drawn per frame (stirDraws) as rectangles in art px, { x, y, w, h, tone, n }, in hunt-atmos.js's three layers. One
// more kind of piece: with `take`, the painted ground from `take` px to its left is laid there instead of a tone (canvas-backend.js pixels), which is how painted water
// and painted corn move. Everything is a function of the clock, the map and where the units stand: no state, no randomness. Steam and smoke never cross a body.
// Late code (../extras.js).
// ════════════════════════════════════════════════════════════════════════
import { HUNT_STIR } from '../../data/world/hunt-stir.js';
import { HUNT_WIND, WIND_BEAT_MS } from '../../data/world/hunt-wind.js';

/** An integer hash of three numbers, the same on every client. */
function hash3(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const BITS = Object.freeze({ full: 1, less: 3, off: 0 });   // hunt-atmos.js BITS
const CHUNK = 16;   // tiles: a piece of the ground is taken from inside one of the canvas's own squares (canvas-backend.js CHUNK)
const STRIP = 8, REACH = 6, LEAF = Object.freeze([32, 8]);   // a strip of water's height, and the most tiles across; a stand of corn's width and height

/* the px of a row of tiles that `on` covers with more of it on every side and nothing lying on it, cut where a ground square ends: [x, width] in px, 4 px off its ends */
function runsOf(map, on, y, T, covered) {
  const is = (x, j) => map.ground[Math.max(0, Math.min(map.h - 1, j)) * map.w + Math.max(0, Math.min(map.w - 1, x))] === on;
  const deep = (x) => is(x, y) && is(x - 1, y) && is(x + 1, y) && is(x, y - 1) && is(x, y + 1) && !covered.has(y * map.w + x), out = [];
  for (let x = 0; x < map.w; x++) {
    if (!deep(x)) continue;
    let e = x; while (e + 1 < map.w && deep(e + 1) && (e + 1) % CHUNK && e + 1 - x < 2 + (hash3(x, y, 91) % (REACH - 1))) e++;
    out.push([x * T + 4, (e - x + 1) * T - 8]);
    x = e;
  }
  return out;
}
/* the tiles a thing lies on or stands over, and the boxes a row keeps still (a painted boat): what is drawn there is no water */
function coveredBy(map, still = []) {
  const out = new Set(), add = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(map.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(map.w - 1, x1); x++) out.add(y * map.w + x); };
  for (const o of map.objects || []) add(o.x - 1, o.y - 2, o.x + (o.fw || 1), o.y + (o.fh || 1));
  for (const [x, y, w, h] of still) add(Math.floor(x), Math.floor(y), Math.ceil(x + w) - 1, Math.ceil(y + h) - 1);
  return out;
}

/* a small flame, `w` px across its foot and `h` tall, in four frames: three tones inside each other, a row of px at a time, leaning as it licks */
/** @type {[string, number][]} a tone, and its share of the flame */
const FLAME = [['atmos-glint', 1], ['atmos-ember', 0.72], ['atmos-ear', 0.42]];
const flames = new Map();
function flameOf(w, h) {
  const key = w * 100 + h;
  if (!flames.has(key)) flames.set(key, [0, 1, 2, 3].map((f) => {
    const out = /** @type {[number, number, number, number, string][]} */ ([]), tall = h - ((f * 3) % 4);
    for (const [tone, share] of FLAME) for (let j = 0; j < Math.round(tall * share); j++) {
      const up = j / (tall * share), half = (w / 2) * share * (up < 0.25 ? 0.8 + up * 0.8 : Math.pow(1 - (up - 0.25) / 0.75, 0.8)), lean = Math.sin(j * 0.55 + f * 1.57) * 1.7 * (j / tall), x = Math.round(lean - half), wide = Math.max(1, Math.round(half * 2));
      const last = out[out.length - 1];
      if (last && last[4] === tone && last[0] === x && last[2] === wide) { last[1]--; last[3]++; } else out.push([x, -1 - j, wide, 1, tone]);   // rows alike are one piece
    }
    out.push([Math.round(Math.sin(f * 2.1) * w * 0.35), -tall - 2 - f, 1, 2, 'atmos-ember']);   // the bit that breaks off its tip
    return out;
  }));
  return flames.get(key);
}

const kept = new WeakMap();

/** The map's stir, laid once. Null when it has no row. */
export function stirOf(map, T, rows = HUNT_STIR) {
  const at = kept.get(map);
  if (at && at.T === T && at.rows === rows) return at.stir;
  const r = rows[map.look] || rows[map.id] || null;
  let stir = null;
  if (r) {
    const water = [], foam = [], corn = [], sources = [];
    const covered = r.swell ? coveredBy(map, r.swell.still) : null;
    if (r.swell && r.swell.on) for (let y = 0; y < map.h; y++) for (const [x, w] of runsOf(map, r.swell.on, y, T, covered)) for (let j = 0; j < T; j += STRIP) water.push({ x, y: y * T + j, w, p: (y * T + j) * 0.21 + (hash3(x, y >> 1, 5) % 64) / 10 });
    for (const [bx, by, bw, bh] of (r.swell || {}).boxes || []) for (let y = by * T; y < (by + bh) * T; y += STRIP) for (let x = bx * T; x < (bx + bw) * T;) {
      const e = Math.min((bx + bw) * T, (Math.floor(x / (CHUNK * T)) + 1) * CHUNK * T, x + REACH * T); water.push({ x: x + 2, y, w: e - x - 4, p: y * 0.21 + (hash3(x, y >> 6, 5) % 64) / 10 }); x = e;
    }
    if (r.foam) for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      const is = (i, j) => map.ground[(y + j) * map.w + x + i] === r.foam.on;
      if (hash3(x, y, 0x5f) % r.foam.every || !(is(0, 0) && is(1, 0) && is(-1, 0) && is(0, 1) && is(0, -1))) continue;
      foam.push({ x: x * T, y: y * T, off: 3 + (hash3(x, y, 1) % (T - 6)), p: hash3(x, y, 2) % (2 * T), long: 3 + (hash3(x, y, 3) % (r.foam.long - 2)), tone: r.foam.tones[hash3(x, y, 4) % r.foam.tones.length] });
    }
    for (const [bx, by, bw, bh] of r.bend || []) for (let y = by * T; y + LEAF[1] <= (by + bh) * T; y += 2 * LEAF[1])   /* every other row leans, against one that stands */ for (let x = bx * T + 4; x + 8 <= (bx + bw) * T; x += LEAF[0]) {
      const X = Math.round(x), Y = Math.round(y), h = Math.min(LEAF[1], CHUNK * T - (Y % (CHUNK * T)));
      corn.push({ x: X, y: Y, w: Math.min(LEAF[0], Math.floor((bx + bw) * T - x)), h });
    }
    for (const q of r.rise || []) {
      const spots = (q.at || []).map(([x, y]) => [x * T, y * T]).concat((map.objects || []).filter((o) => o.id === q.of).map((o) => [(o.x + (o.fw || 1) / 2) * T, (o.y + (o.fh || 1)) * T]));
      for (const [x, y] of spots) if (!q.every || hash3(x, y, 8) % q.every === 0) sources.push({ q, x: Math.round(x + (q.dx || 0)), y: Math.round(y + (q.dy || 0)), p: hash3(x, y, 6) });
    }
    /* what runs along a line: gutters */
    const flow = (r.flow || []).flatMap((q) => q.line.slice(1).flatMap(([bx, by], i) => {
      const [ax, ay] = q.line[i], L = Math.round(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * T), n = Math.round(L / q.every);
      return Array.from({ length: n }, (_, k) => ({ q, L, x: ax * T, y: ay * T, dx: Math.sign(bx - ax), dy: Math.sign(by - ay), p: k * q.every + (hash3(k, L, i) % q.every), off: (hash3(k, i, L) % (2 * q.wide - 1)) - q.wide + 1, long: 4 + (hash3(L, k, i) % 9), tone: q.tones[hash3(i, L, k) % q.tones.length] }));
    }));
    const glints = (r.wink || []).flatMap((q) => (q.at || (map.objects || []).filter((o) => o.id === q.of).map((o) => [o.x + (o.fw || 1) / 2, o.y + (o.fh || 1)])).flatMap(([x, y], i) => Array.from({ length: q.n || 1 }, (_, k) => {
      const h = hash3(Math.round(x * T) + k * 7, Math.round(y * T), 61 + i), [ox, oy, w, ht] = q.box || [0, 0, 1, 1];
      return { q, k: k + i, x: Math.round(x * T + ox + (h % w)), y: Math.round(y * T + oy + ((h >>> 9) % ht)), p: h >>> 5 };
    })));
    /* rain lying on the floor: ragged ovals, two px a row, the sky in the upper half of each */
    const pools = (r.pools || []).map(([x, y, rx, ry], i) => {
      const X = Math.round(x * T), Y = Math.round(y * T), rows = [];
      for (let j = -ry; j < ry; j += 2) { const w = Math.round(rx * Math.sqrt(1 - ((j + 1) / (ry + 1)) ** 2)) + (hash3(i, j, 83) % 5) - 2, dx = (hash3(i, j, 84) % 5) - 2; if (w > 1) { rows.push([dx - w, j, 2 * w, 2, 'atmos-pool']); if (j > -ry && j < ry * 0.3 && w > 8) rows.push([dx - w + 5 + (hash3(i, j, 85) % 3), j, Math.round(w * 1.2) + (hash3(i, j, 86) % 5), 2, 'atmos-pool-sky']); } }
      return { x: X, y: Y, rx, ry, rows };
    });
    stir = { row: r, water, foam, corn, flow, glints, sources, pools, gust: ((HUNT_WIND[map.look] || HUNT_WIND[map.id] || {}).gust) || null };
  }
  kept.set(map, { T, rows, stir });
  return stir;
}

const SPARK = Object.freeze(['atmos-ear', 'atmos-ember', 'atmos-stain']);
const TINT = Object.freeze({ steam: 'atmos-steam', smoke: 'atmos-smoke', vapor: 'atmos-vapor' });
/* a puff by its age, 0 to 3: slabs [x, y, w, h] lying over each other about its middle, and how dense each is: thickest where they all lie, wider and thinner as it goes */
/** @type {readonly [number[][], number][]} the slabs of a puff at each age, and how solid they are of 16 */
const PUFF = Object.freeze([[[[-2, -1, 5, 2], [-1, -2, 3, 4]], 6], [[[-5, -1, 10, 3], [-4, -2, 7, 5], [-2, -4, 4, 8]], 4], [[[-7, -1, 14, 4], [-5, -3, 11, 7], [-3, -5, 6, 11]], 3], [[[-10, -1, 19, 4], [-7, -3, 14, 8], [-4, -6, 8, 13]], 2]]);

/**
 * The stir in view at clock `t` (ms), added to `out` ({ floor, air, glow }).
 * @param {object} map  compiled map
 * @param {number} t
 * @param {{ox: number, oy: number, w: number, h: number}} view
 * @param {number} T
 * @param {{floor: object[], air: object[], glow: object[]}} out
 * @param {{bits?: 'full'|'less'|'off', units?: {x: number, y: number}[], rows?: object}} [o]
 */
export function stirDraws(map, t, view, T, out, o = {}) {
  const a = stirOf(map, T, o.rows), one = BITS[o.bits || 'full'];
  if (!a) return out;
  const beat = Math.floor(Math.max(0, t) / WIND_BEAT_MS), now = (beat * WIND_BEAT_MS) / 1000, r = a.row;
  const near = (x, y, w = 1, h = 1) => x + w > view.ox && y + h > view.oy && x < view.ox + view.w && y < view.oy + view.h;
  const put = (to, x, y, w, h, tone, n = 16) => { if (near(x, y, w, h)) to.push({ x, y, w, h, tone, n }); };
  const haze = (to, x, y, w, h, tone, n) => { if (near(x, y, w, h)) to.push({ x, y, w, h, tone, n, soft: true }); };   // steam, smoke and mist thin out as they would: in a dither they read as dots
  const take = (x, y, w, h, by) => { if (near(x, y, w, h)) out.floor.push({ x, y, w, h, tone: 'atmos-stream', n: 16, take: by }); };
  /* the water: each strip slides a px or two and back, the swing running down the river */
  if (r.swell) for (const s of a.water) { const by = Math.round(r.swell.amp * 1.3 * Math.sin(s.p - (beat * 6.283) / r.swell.slow)); if (by) take(s.x, s.y, s.w, STRIP, by); }
  if (r.foam) for (const s of a.foam) {
    const span = 2 * T, k = (beat * r.foam.v + s.p) % span, on = k < T - 1 ? k : -1;
    if (on < 0) continue;
    const w = Math.min(s.long, T - on);
    if (r.foam.way === 's') put(out.floor, s.x + s.off, s.y + on, 1, w, s.tone); else put(out.floor, s.x + (r.foam.way === 'w' ? T - on - w : on), s.y + s.off, w, 1, s.tone);
  }
  for (const s of a.flow) {
    const k = (s.p + beat * s.q.v) % (s.L - s.long), x = Math.round(s.x + (s.dx ? s.dx * k : s.off)), y = Math.round(s.y + (s.dy ? s.dy * k : s.off));
    put(out.floor, s.dx < 0 ? x - s.long : x, s.dy < 0 ? y - s.long : y, s.dx ? s.long : 1, s.dy ? s.long : 1, s.tone);
  }
  for (const q of a.pools) if (near(q.x - q.rx - 4, q.y - q.ry, 2 * q.rx + 8, 2 * q.ry)) for (const [x, y, w, h, tone] of q.rows) put(out.floor, q.x + x, q.y + y, w, h, tone);
  for (const [i, [tx, ty]] of (r.bubble || []).entries()) {
    const x = Math.round(tx * T), y = Math.round(ty * T), life = 22 + (hash3(i, 1, 41) % 23), age = (beat + (hash3(i, 2, 41) % life)) % life;
    if (!near(x - 4, y - 4, 8, 8) || age > 11) continue;
    if (age < 3) put(out.floor, x, y, 2, 1, 'atmos-bubble');
    else if (age < 6) { put(out.floor, x - 1, y - 1, 3, 1, 'atmos-bubble'); put(out.floor, x - 1, y, 1, 1, 'atmos-bubble'); put(out.floor, x + 1, y, 1, 1, 'atmos-sludge'); put(out.floor, x - 1, y + 1, 3, 1, 'atmos-sludge'); }
    else if (age < 10) { put(out.floor, x - 1, y - 2, 4, 1, 'atmos-bubble'); put(out.floor, x - 2, y - 1, 1, 3, 'atmos-bubble'); put(out.floor, x + 3, y - 1, 1, 3, 'atmos-sludge'); put(out.floor, x - 1, y + 2, 4, 1, 'atmos-sludge'); }
    else for (const [dx, dy] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) put(out.floor, x + dx, y + dy, 1, 1, 'atmos-bubble');
  }
  if (!one) return out;
  for (const [i, [tx, ty, w, h]] of (r.fire || []).entries()) {
    const x = Math.round(tx * T), y = Math.round(ty * T);
    if (!near(x - w, y - h - 8, 2 * w, h + 10)) continue;
    for (const [dx, dy, wide, high, tone] of flameOf(w, h)[((beat >> 1) + hash3(i, 3, 41)) & 3]) put(out.glow, x + dx, y + dy, wide, high, tone);
  }
  /* what looks back: two px that shut for a blink now and then, and are gone a while */
  for (const [i, [tx, ty, apart]] of (r.eyes || []).entries()) {
    const long = 150 + (hash3(i, 4, 41) % 70), k = (beat + hash3(i, 5, 41)) % long, x = Math.round(tx * T), y = Math.round(ty * T) + (k > long * 0.7 ? 1 : 0);
    if (k < long * 0.24 || k % 37 === 0 || k % 37 === 3) continue;
    for (const d of [0, apart]) { put(out.glow, x + d, y, 2, 1, 'atmos-ear'); put(out.glow, x + d + (d ? 0 : 1), y + 1, 1, 1, 'atmos-ember'); }
  }
  /* motes and little lights, wandering over a box that may lean (`slope`: tiles across for a tile down) */
  for (const [j, q] of (r.flies || []).entries()) {
    const [bx, by, bw, bh] = q.box;
    if (!near((bx - Math.abs(q.slope || 0) * bh) * T, by * T, (bw + 2 * Math.abs(q.slope || 0) * bh) * T, bh * T)) continue;
    for (let k = 0; k < q.n; k += one) {
      const h = hash3(k, j, 51), span = bh * T, down = (((h >>> 8) % span) + (now * (q.v || 0) * (0.6 + (h % 8) / 10))) % span, v = (down + span) % span;
      const run = q.vx ? now * q.vx * (0.7 + (h % 7) / 10) : 0, x = Math.round(bx * T + (((hash3(j, k, 52) + run) % (bw * T)) + bw * T) % (bw * T) + (q.slope || 0) * v + Math.sin(now * 0.5 + (h % 63)) * q.sway), y = Math.round(by * T + v + Math.sin(now * 0.8 + (h % 41)) * q.sway * 0.5);
      if (q.lit && Math.sin(now * q.lit + (h % 97)) < 0) continue;   // a light that goes out and comes back
      if (q.long) { if (Math.sin(now * 0.7 - (x + y * 0.4) / 90) > 0.1) put(out.floor, x, y, 5 + (h % q.long), 1, q.tone, 13); continue; }   // blown along the ground, in gusts
      if (!q.lit) { put(out.air, x, y, 1 + (h % 5 === 0 ? 1 : 0), 1, q.tone); continue; }
      put(out.glow, x, y, 2, q.v ? 1 : 2, q.tone);
      if (!q.v) { put(out.glow, x - 2, y - 1, 6, 4, q.tone, 3); put(out.glow, x - 1, y - 2, 4, 6, q.tone, 3); }
    }
  }
  /* mist: flat banks that slide over the floor and thin out at both ends of their box */
  for (const [j, q] of (r.mist || []).entries()) for (const [i, [bx, by, bw, bh]] of q.boxes.entries()) {
    if (!near(bx * T - 40, by * T - 8, bw * T + 80, bh * T + 16)) continue;
    for (let k = 0; k < q.n; k += one) {
      const h = hash3(i * 7 + j, k, 71), L = bw * T, at = (((h % L) + now * q.v * (0.7 + ((h >>> 9) % 7) / 10)) % L + L) % L, thin = Math.min(1, Math.min(at, L - at) / (L * 0.3)), n = Math.round(q.dense * thin);
      if (n < 1) continue;
      const w = 26 + (h >>> 5) % 30, x = Math.round(bx * T + at - w / 2), y = Math.round(by * T + ((h >>> 12) % Math.max(1, Math.round(bh * T))));
      haze(out.floor, x, y, w, 3, q.tone, n); haze(out.floor, x + 5, y - 2, w - 14, 2, q.tone, n); haze(out.floor, x + 9, y + 3, w - 16, 2, q.tone, Math.max(1, n - 2));
    }
  }
  /* rain: streaks that belong to the ground, not the screen, so a camera that moves does not drag them; and where drops break on the floor */
  if (r.rain) {
    const q = r.rain, area = view.w * view.h, wrap = (v, from, span) => Math.floor(from + ((((v - from) % span) + span) % span)), W2 = view.w + 40, H2 = view.h + 40;
    for (let k = 0; k < area / q.every; k += one) {
      const h = hash3(k, 1, 81), x = wrap((h % 8191) + beat * q.lean, view.ox - 20, W2), y = wrap(((h >>> 13) % 8191) + beat * (q.fall + (h % 7)), view.oy - 20, H2), long = q.long - (h % 3), half = long >> 1;
      put(out.air, x, y, 1, half, q.tone); put(out.air, x - 1, y + half, 1, long - half, q.tone);
    }
    for (let k = 0; k < area / q.ring; k += one) {
      const own = beat + (hash3(k, 2, 81) % 4), h = hash3(k, own >> 2, 82), x = wrap(h % 8191, view.ox - 20, W2), y = wrap((h >>> 13) % 8191, view.oy - 20, H2), age = own & 3;
      if (age === 0) put(out.floor, x, y - 2, 1, 2, q.tone); else if (age === 1) put(out.floor, x - 1, y, 3, 1, q.tone); else if (age === 2) { put(out.floor, x - 3, y, 2, 1, q.tone); put(out.floor, x + 2, y, 2, 1, q.tone); }
    }
  }
  /* a glint that comes and goes in one place */
  for (const s of a.glints) {
    const k = (beat + (s.p % s.q.every)) % s.q.every;
    if (k > (s.q.dot ? s.q.every >> 1 : 5) || s.k % one) continue;
    if (s.q.dot) { put(out.glow, s.x, s.y, 1 + (s.p & 1), 1, k % 7 === 3 ? 'atmos-ear' : s.q.tone); continue; }
    put(out.glow, s.x, s.y, 1, 1, s.q.tone);
    if (k > 0 && k < 5) { put(out.glow, s.x - 1, s.y, 3, 1, s.q.tone); put(out.glow, s.x, s.y - 1, 1, 3, s.q.tone); }
    if (k === 2 || k === 3) { put(out.glow, s.x - 2, s.y, 5, 1, s.q.tone, s.q.soft ? 6 : 16); put(out.glow, s.x, s.y - 2, 1, 5, s.q.tone, s.q.soft ? 6 : 16); }
  }
  /* the corn: the same front as the wind's (./wind.js), so the lit heads run with the lean */
  if (a.gust) {
    const { long, speed } = a.gust, every = long * 3;
    for (const s of a.corn) {
      if (!near(s.x, s.y, s.w, s.h)) continue;
      const into = (((now * speed - s.x - s.y * 0.4 - (hash3(s.x >> 6, s.y >> 6, 31) % long) * 0.5) % every) + every) % every, force = into < long ? Math.sin((Math.PI * into) / long) : 0;
      const by = Math.round(force * 2.6);
      if (by) take(s.x, s.y, s.w, s.h, by);
    }
  }
  /* what goes up */
  const bodies = (o.units || []).filter(Boolean).map((u) => [(u.x + 0.5) * T - 15, (u.y + 1) * T - 46]), clear = (x, y, w, h) => !bodies.some(([bx, by]) => x < bx + 30 && x + w > bx && y < by + 48 && y + h > by);
  for (const { q, x, y, p } of a.sources) {
    if (!near(x - 40, y - q.up - 12, 80, q.up + 24)) continue;
    for (let k = 0; k < q.n; k += one) {
      const h = hash3(p, k, 7), life = q.kind === 'spark' ? 10 + (h % 9) : 26 + (h % 10), age = ((beat + Math.floor((k * life) / q.n) + (h % 5)) % life) / life, round = Math.floor((beat + Math.floor((k * life) / q.n) + (h % 5)) / life), g = hash3(p + k, round, 9);
      const side = (g % (q.wide + 1)) - (q.wide >> 1);
      if (q.kind === 'spark') {
        const X = x + side + Math.round(Math.sin(age * 5 + (g % 7)) * 4 * age), Y = y - Math.round(q.up * age * (0.6 + ((g >> 4) % 5) / 10));
        put(out.glow, X, Y, 1, age < 0.3 ? 2 : 1, (q.tones || SPARK)[age < 0.35 ? 0 : age < 0.75 ? 1 : 2]);
        continue;
      }
      const X = x + side + Math.round(age * age * 14 + Math.sin(age * 6 + (g % 7)) * 2), Y = y - Math.round(q.up * age), [rects, n] = PUFF[Math.min(3, Math.floor(age * 4))];
      for (const [i, j, w, d] of rects) if (clear(X + i, Y + j, w, d)) haze(out.air, X + i, Y + j, w, d, TINT[q.kind], n);
    }
  }
  return out;
}
