// ════════════════════════════════════════════════════════════════════════
// src/world/core/wind.js — THE WIND ON AN OPEN HUNTING GROUND AS HARD PIXELS (display only; rows: src/data/world/hunt-wind.js).
//
// PURE. Laid once per compiled map (windOf) and drawn per frame (windDraws) as rectangles in art px, { x, y, w, h, tone, n }, in hunt-atmos.js's three layers
// (floor, air, glow), which the canvas already paints. Everything is a function of the clock, the map and where the units stand: no state, no randomness, so
// every client sees the same wind and a paused clock holds it still. Late code (../extras.js): hunt-atmos.js asks for it through extras-door.js.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_WIND, WIND_BEAT_MS } from '../../data/world/hunt-wind.js';

/** An integer hash of three numbers, the same on every client. */
function hash3(a, b, c) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/* one in this many at each Particles setting, none when off (hunt-atmos.js BITS) */
const BITS = Object.freeze({ full: 1, less: 3, off: 0 });
/* a leaf turning over as it goes: its px at each quarter turn */
const LEAF = Object.freeze([[[0, 2, 7, 2], [2, 1, 4, 4]], [[1, 0, 4, 3], [0, 1, 6, 2]], [[2, 0, 2, 6], [1, 1, 4, 3]], [[0, 1, 6, 1], [1, 2, 4, 1]]]);
/* what a gust bends, by kind: each stalk's foot and height, px, and its two tones (the stalk, its lit head) */
const STALKS = Object.freeze({ tuft: { stalks: [[-5, 9], [-2, 14], [0, 11], [3, 16], [6, 10]], tones: ['atmos-blade', 'atmos-blade-lit'] }, ear: { stalks: [[0, 7]], tones: ['atmos-leaf-rust', 'atmos-ear'] } });
const EDGE = 48;   // px past the map a drifting thing enters and leaves by
const HEAD = Object.freeze({ n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0], ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1] });

const kept = new WeakMap();
const within = ([x0, y0, w, h], x, y) => x > x0 && y > y0 && x < x0 + w && y < y0 + h;

/** The map's wind, laid once: its stalks, its drifting things, its ripples. Null when its row names none. */
export function windOf(map, T, rows = HUNT_WIND) {
  const at = kept.get(map);
  if (at && at.T === T && at.rows === rows) return at.wind;
  const r = rows[map.look] || rows[map.id] || null;
  let wind = null;
  if (r) {
    /* the brook's own tiles, water on every side: the banks are drawn ragged */
    const stream = [], brook = (x, y) => map.ground[y * map.w + x] === 'brook', under = (x, y) => (r.stream.under || []).some((b) => within(b, x + 0.5, y + 0.5));
    if (r.stream) for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      if (hash3(x, y, 0x57) % r.stream.every || under(x, y) || ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([i, j]) => brook(x + i, y + j))) continue;
      stream.push({ x: x * T, y: y * T, off: 3 + (hash3(x, y, 1) % (T - 6)), p: hash3(x, y, 2) % T, long: 3 + (hash3(x, y, 3) % 4) });
    }
    const beds = ((r.gust || {}).beds || []).map(({ kind, step: [sx, sy], box: [bx, by, bw, bh] }) => {
      const at = [];
      for (let j = 0; j * sy < bh * T; j++) for (let i = 0; i * sx < bw * T; i++) at.push([Math.round(bx * T + i * sx + ((j & 1) * sx) / 2 + (hash3(i, j, 11) % Math.max(1, sx >> 1))), Math.round(by * T + j * sy + (hash3(j, i, 12) % Math.max(1, sy >> 1)))]);
      return { ...STALKS[kind], at, x: bx * T, y: by * T, w: bw * T, h: bh * T };
    });
    const W = map.w * T + 2 * EDGE, H = map.h * T + 2 * EDGE;
    const drift = (r.drift || []).flatMap((d, j) => Array.from({ length: Math.round((map.w * map.h * d.n) / 100) }, (_, k) => ({ d, k, x: hash3(k, j, 21) % W, y: hash3(j, k, 22) % H,
      p: hash3(k, j, 23) % 4096, quick: 0.75 + (hash3(k, j, 24) % 64) / 128, tone: d.tones[hash3(k, j, 25) % d.tones.length] })));
    wind = { row: r, beds, stream, drift, W, H };
  }
  kept.set(map, { T, rows, wind });
  return wind;
}

/**
 * The wind in view at clock `t` (ms), added to `out` ({ floor, air, glow }).
 * @param {object} map  compiled map
 * @param {number} t
 * @param {{ox: number, oy: number, w: number, h: number}} view
 * @param {number} T
 * @param {{floor: object[], air: object[], glow: object[]}} out
 * @param {{bits?: 'full'|'less'|'off', units?: {x: number, y: number, anim?: string, dir?: string, diag?: string}[], rows?: object}} [o]
 */
export function windDraws(map, t, view, T, out, o = {}) {
  const a = windOf(map, T, o.rows), one = BITS[o.bits || 'full'];
  if (!a) return out;
  const beat = Math.floor(Math.max(0, t) / WIND_BEAT_MS), now = (beat * WIND_BEAT_MS) / 1000;
  const near = (x, y, w = 1, h = 1) => x + w > view.ox && y + h > view.oy && x < view.ox + view.w && y < view.oy + view.h;
  const put = (to, x, y, w, h, tone, n = 16) => { if (near(x, y, w, h)) to.push({ x, y, w, h, tone, n }); };
  /* the brook: a ripple slides down it, a px a beat, over its tile */
  const east = (a.row.stream || {}).way === 'e';
  for (const s of a.stream) { const k = (beat + s.p) % T; if (east) put(out.floor, s.x + k, s.y + s.off, s.long, 1, 'atmos-stream'); else put(out.floor, s.x + s.off, s.y + k, 1, s.long, 'atmos-stream'); }
  if (!one) return out;
  /* a gust: a front crossing the map to the east, its edge broken by the ground it runs over. A stalk shows only while it bends */
  if (a.row.gust) {
    const { long, speed } = a.row.gust, every = long * 3;
    for (const { stalks, tones: [blade, lit], at, ...b } of a.beds) if (near(b.x - 16, b.y - 16, b.w + 32, b.h + 32)) for (let k = 0; k < at.length; k += one) {
      const [x, y] = at[k];
      if (!near(x - 16, y - 16, 32, 20)) continue;
      const into = (((now * speed - x - y * 0.4 - (hash3(x >> 6, y >> 6, 31) % long) * 0.5) % every) + every) % every, force = into < long ? Math.sin((Math.PI * into) / long) : 0, lean = force * 6;   // up, over, and up again
      if (force < 0.2) continue;
      for (const [foot, tall] of stalks) {
        const h = Math.round(tall * (0.5 + force / 2)), low = h >> 1, over = lean * (tall / 16);
        if (tall > 8) put(out.floor, x + foot, y - low, 1, low, blade);   // a low stalk is one stroke
        put(out.floor, x + foot + Math.round(over * 0.4), y - h + 3, 1, Math.max(1, h - low - 2), blade);
        put(out.floor, x + foot + Math.round(over), y - h + 1, 2, 2, lit);
      }
    }
  }
  /* what the wind carries, round and round a map a little larger than this one */
  for (const p of a.drift) {
    if (p.k % one) continue;
    const { v, sway, shape } = p.d, s = now * p.quick;
    const x = Math.floor((((p.x + v[0] * s) % a.W) + a.W) % a.W) - EDGE + Math.round(sway * Math.sin(s * 0.9 + p.p)), y = Math.floor((((p.y + v[1] * s) % a.H) + a.H) % a.H) - EDGE + Math.round(sway * 0.4 * Math.sin(s * 1.7 + p.p));
    if (!near(x, y, 7, 6)) continue;
    if (shape === 'leaf') {
      put(out.air, x + 1, y + 12, 2, 1, 'atmos-leaf-shade');   // its shadow on the ground under it
      for (const [dx, dy, w, h] of LEAF[((beat >> 1) + p.p) & 3]) put(out.air, x + dx, y + dy, w, h, p.tone);
    } else put(p.tone === 'atmos-ember' || p.tone === 'atmos-glint' ? out.glow : out.air, x, y, 1 + (p.p % 3), 1 + ((p.p >> 1) & 1), p.tone);   // an ember is its own light
  }
  /* dust: three puffs behind a walking body's feet, each older one lower on life and further back */
  if (a.row.dust) for (const u of o.units || []) {
    if (!u || u.anim !== 'walk') continue;
    const on = a.row.dust.find((d) => within(d.box, u.x + 0.5, u.y + 0.8)), to = HEAD[u.diag || u.dir];
    if (!on || !to) continue;
    const { tone } = on, fx = Math.round((u.x + 0.5) * T), fy = Math.round((u.y + 1) * T) - 2;
    for (let k = 0; k < 3; k += one) {
      const age = (beat + k * 2) % 6, side = ((k * 5 + (beat >> 2)) % 5) - 2;
      const x = fx - to[0] * (5 + age * 2) + (to[0] ? 0 : side * 2), y = fy - to[1] * (4 + age) - (age >> 1) + (to[1] ? 0 : side >> 1);
      put(out.floor, x - 3 - (age >> 1), y - 1, 6 + age, 3, tone, age < 2 ? 14 : age < 4 ? 8 : 4);
      put(out.floor, x - 2, y - 3, 4 + (age >> 1), 2, tone, age < 2 ? 10 : 4);
    }
  }
  return out;
}
