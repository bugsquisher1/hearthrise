// src/hunt-view/pack-spots.js — WHERE EACH OF A PACK RESTS, worked out from its map's own open floor.
//
// The engine stands a pack in a ring round the tile it is fought on. Before the heroes come the page draws each monster somewhere of its own in the
// room instead (pack-life.js), and this finds those places, for every ground alike, so a map drawn anew needs no list of its own:
//   SP1 open floor of the pocket's room, NEAR to FAR tiles from the middle of the ring, a straight clear run from its own tile, MOST
//       tiles at the longest (LAIN for one that has to get up first), so it is home before the fight (pack-life.js PL1);
//   SP2 ROOM tiles or more from every other of the pack, but a pair (talk, spar), who face each other across one or two tiles;
//   SP3 never a ring: each place is judged by how unlike the others' its distance and its side are;
//   SP4 the same for everyone, always: seeded by the pocket, nothing random.
// Pure: a ground and its grid in, tiles out. A boss alone, a called room and the new player's Cellar (rooms in order) rest where they stand.
import { MONSTERS } from '../data/monsters.js';
import { mannerOf } from '../data/world/pack-scenes.js';

const NEAR = 1.8, FAR = 5, MOST = 5, LAIN = 4, ROOM = 1.9, PACES = Object.freeze([[2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [2, 1], [-2, 1], [2, -1], [-2, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]);
const SIDES = Object.freeze(['s', 'se', 'sw', 'e', 'w', 'ne', 'nw']);
const WALLS = Object.freeze([['s', 0, 1], ['e', 1, 0], ['w', -1, 0], ['n', 0, -1]]);
const PAIRS = Object.freeze({ talk: true, spar: true });

/* a small seeded roll (mulberry32): 0..1 */
const rolls = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Every tile a body crosses from (x, y) by (dx, dy) is floor by `open`. */
export function clearRun(open, x, y, dx, dy) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 12));
  for (let q = 0; q <= n; q++) if (!open(Math.round(x + (dx * q) / n), Math.round(y + (dy * q) / n))) return false;
  return true;
}

/**
 * The places of pocket `pk`'s pack (`pack`: { monster, x, y } on its home tiles): one a monster in its order, { x, y, what, dir, dx, dy } (dir: the side it faces; dx, dy: a pacer's far
 * end), or null for a pack that rests where it stands. `open(x, y)`: floor to walk.
 */
export function spotsOf(pk, pack, open, seed) {
  const [x0, y0, x1, y1] = pk.room;
  if (pack.length < 2) return null;
  const mid = pk.pull ? { x: pk.pull[0], y: pk.pull[1] } : { x: pack.reduce((n, s) => n + s.x, 0) / pack.length, y: pack.reduce((n, s) => n + s.y, 0) / pack.length };
  const roll = rolls(seed * 7919 + pack[0].x * 131 + pack[0].y * 17), nth = new Map(), out = pack.map(() => null);
  const does = pack.map((s) => { const n = nth.get(s.monster) || 0; nth.set(s.monster, n + 1); return mannerOf(s.monster, (MONSTERS[s.monster] || {}).className, n); });
  /* SP2: each pair verb takes the next monster of the pack with the same one, of its own kind first; one with no mate watches */
  const mate = new Map();
  does.forEach((w, i) => {
    if (!PAIRS[w] || mate.has(i)) return;
    const free = does.map((v, k) => k).filter((k) => k > i && does[k] === w && !mate.has(k));
    const k = free.find((q) => pack[q].monster === pack[i].monster) ?? free[0];
    if (k === undefined) does[i] = 'watch'; else { mate.set(i, k); mate.set(k, i); }
  });
  const big = (i) => !!(MONSTERS[pack[i].monster] || {}).boss;   // a wide body
  const floor = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(x - mid.x, y - mid.y); if (open(x, y) && d >= NEAR && d <= FAR) floor.push({ x, y, d, a: Math.atan2(y - mid.y, x - mid.x) }); }
  const taken = [];   // every tile rested on or paced over
  const runs = (i, t) => Math.hypot(t.x - pack[i].x, t.y - pack[i].y) <= (does[i] === 'lie' || does[i] === 'graze' ? LAIN : MOST) && clearRun(open, pack[i].x, pack[i].y, t.x - pack[i].x, t.y - pack[i].y);
  const far = (t, ...not) => taken.reduce((n, o) => (not.includes(o) ? n : Math.min(n, Math.hypot(o.x - t.x, o.y - t.y))), 9);
  const worth = (t) => {   // SP3
    let w = roll() * 1.6 + Math.min(3, far(t)) * 0.5;
    for (const o of taken) { const turn = Math.abs(Math.atan2(Math.sin(t.a - o.a), Math.cos(t.a - o.a))); if (Math.abs(t.d - o.d) < 0.6) w -= 0.35; if (turn < 0.5) w -= 0.3; if (t.x === o.x || t.y === o.y) w -= 0.25; }
    return w;
  };
  const best = (fits) => floor.filter(fits).map((t) => ({ t, w: worth(t) })).reduce((m, q) => (!m || q.w > m.w ? q : m), null);
  /* the pairs first, they need the most room; then the pack in its order */
  const order = [...mate.keys()].filter((i) => i < mate.get(i)).concat(pack.map((s, i) => i).filter((i) => !mate.has(i)));
  for (const i of order) {
    const k = mate.get(i);
    if (k !== undefined) {
      const gap = does[i] === 'talk' && !big(i) && !big(k) ? 1 : 2, by = (t) => floor.find((o) => o.x === t.x + gap && o.y === t.y);
      const q = best((t) => { const o = by(t); return !!o && far(t) >= ROOM && far(o) >= ROOM && runs(i, t) && runs(k, o) && clearRun(open, t.x, t.y, gap, 0); });
      if (q) {
        const o = by(q.t);
        out[i] = { x: q.t.x, y: q.t.y, what: does[i], dir: 'e' }; out[k] = { x: o.x, y: o.y, what: does[k], dir: 'w' };
        taken.push(q.t, o); continue;
      }
      does[i] = does[k] = 'watch'; mate.delete(i); mate.delete(k); order.push(k);
    }
    const q = best((t) => far(t) >= ROOM && runs(i, t)) || best((t) => far(t) >= 1 && runs(i, t));
    if (!q) continue;   // no floor for it: it rests on its own tile
    /** @type {any} */ const s = { x: q.t.x, y: q.t.y, what: does[i], dir: SIDES[Math.floor(roll() * SIDES.length)] };
    if (s.what === 'lie') s.dir = s.dir.includes('w') ? 'w' : 'e';   // seen from the side it lies, from any other it sprawls
    if (s.what === 'work') { const n = Math.floor(roll() * 4), four = WALLS.map((w, j) => WALLS[(n + j) % 4]); s.dir = (four.find(([, dx, dy]) => !open(s.x + dx, s.y + dy)) || four[0])[0]; }   // at a wall when one is beside it
    taken.push(q.t);
    if (s.what === 'pace') {
      const first = Math.floor(roll() * PACES.length), way = PACES.map((p, n) => PACES[(first + n) % PACES.length]).sort((a, b) => Math.hypot(...b) - Math.hypot(...a) > 1 ? 1 : 0)
        .find(([dx, dy]) => clearRun(open, s.x, s.y, dx, dy) && runs(i, { x: s.x + dx, y: s.y + dy }) && s.x + dx >= x0 && s.x + dx <= x1 && s.y + dy >= y0 && s.y + dy <= y1 && [0.5, 1].every((f) => far({ x: s.x + dx * f, y: s.y + dy * f }, q.t) >= 1));
      if (way) { s.dx = way[0]; s.dy = way[1]; taken.push({ x: s.x + s.dx, y: s.y + s.dy, d: q.t.d, a: q.t.a }); } else s.what = 'watch';
    }
    out[i] = s;
  }
  /* one with no floor keeps its own tile: the ring's, where nobody else rests */
  return out.map((s, i) => s || { x: pack[i].x, y: pack[i].y, what: 'watch', dir: 's' });
}
