#!/usr/bin/env node
// tools/packs-at-rest.mjs — FINDS WHERE EACH OF A GROUND'S PACKS STANDS BEFORE THE HEROES COME, on the map as it is painted.
//
//   node tools/packs-at-rest.mjs <ground>            draws the ground's rooms with their packs, as the data has them
//   node tools/packs-at-rest.mjs <ground> --find     ...as this tool would place them
//   node tools/packs-at-rest.mjs <ground> --find --write [--pocket 2]     ...and writes them (the whole ground, or that pocket alone)
//   --within 3       no farther than 3 tiles from the pull tile (Cobalt Delvings' stand so: half of them go for the back row, and strung out they beat a four with no tank)
//
// A ground about to open gets an empty row in both files first. It writes two rows a ground: the tiles (src/data/grounds/dens.js, the engine's) and what each does there (src/data/world/pack-scenes.js, the page's).
// A row is then hand-made like any other and may be changed by hand: tests/pack-life.mjs holds it to the ground. Run it again for a ground whose art moved.
//   PR1 open floor of the room, NEAR to FAR tiles from the pull tile, a straight clear run to it, inside one Challenge (hunt-roles.js CHALLENGE.radius)
//   PR2 nowhere a tree, a wall or a prop would hide it, and never on a prop
//   PR3 ROOM tiles or more from every other of the pack, but a pair (talk, spar), who face each other across one or two tiles
//   PR4 never a ring: a place is judged by how unlike the others' its distance and its side are
//   PR5 one that eats, works or lies likes something to be at: a prop or a wall beside it
//   PR6 a boss stands north of the pull tile, so he comes down on the party and faces the camera
//   PR7 nobody within DOOR tiles of where the party comes in, nor beside its way before the tile with the most room for a box: met there it would fight
//       in the doorway (pull-cycle.js travel)
// The same answer every time: seeded by the pocket, nothing random.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { sourceQuery } from './lib/version-stamp.mjs';
import { openManifest } from '../src/data/world/art-budget.js';
import { astar } from '../src/core/hunt/grid.js';
import { roomAt } from '../src/core/hunt/roles.js';

const ROOT = resolve(import.meta.dirname, '..'), V = sourceQuery(ROOT), imp = (p) => import(pathToFileURL(join(ROOT, p)).href + V);
const [G, D, S, M, H, R, maps, mapc, drawn, bookm, sets] = await Promise.all(['src/data/hunt-grounds.js', 'src/data/grounds/dens.js', 'src/data/world/pack-scenes.js', 'src/data/monsters.js',
  'src/core/hunt-ground.js', 'src/data/hunt-roles.js', 'src/data/world/maps/index.js', 'src/world/core/map-compile.js', 'src/data/world/drawn.js', 'src/world/core/book.js', 'src/data/world/atlas-sets.js'].map(imp));
const NEAR = 2, FAR = 5.4, ROOM = 1.9, DOOR = 2.3;
const WITHIN = process.argv.includes('--within') ? Number(process.argv[process.argv.indexOf('--within') + 1]) : Infinity;
const PACES = [[2, 0], [-2, 0], [0, 2], [0, -2], [3, 0], [-3, 0], [2, 1], [-2, 1], [2, -1], [-2, -1]];
const SIDES = ['s', 'se', 'sw', 'e', 'w', 'ne', 'nw'], FOUR = [['s', 0, 1], ['e', 1, 0], ['w', -1, 0], ['n', 0, -1]], PAIRS = { talk: 1, spar: 1 };
const rolls = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* WHAT A MONSTER DOES AT REST, the words pack-scenes.js explains. A list is read in the pack's order: the first of a kind takes its first, the next its second,
   round again. A pair left without a mate watches. */
const list = (s) => Object.freeze(s.split(' '));

/** By the monster's class (src/data/monsters.js `className`). */
export const CLASS_MANNERS = Object.freeze({
  Mammal: list('graze pace watch'),
  Vermin: list('pace watch'),
  Humanoid: list('talk talk pace work watch'),
  Human: list('talk talk watch pace'),
  Troll: list('talk talk pace watch'),
  Undead: list('pace watch pace root'),
  Elemental: list('pace watch'),
  Demon: list('spar spar pace watch'),
  Plant: list('root'),
  Construct: list('root'),
  Dragon: list('watch pace spar spar'),
});

/** By the monster, where its class says too little. */
export const MANNERS = Object.freeze({
  gray_whelp: list('spar spar watch pace pace'), gray_wolf: list('lie pace graze watch'),
  briarcoat_wolf: list('watch graze pace'), dire_gray: list('watch graze'), grayjaw: list('lie'),
  brook_bear: list('lie pace graze watch'), camp_boar: list('lie pace graze watch'),
  drain_rat: list('pace work watch pace'), granary_rat: list('work pace watch'), pit_rat: list('pace work watch'), cellar_rat: list('pace'),
  sump_slime: list('root pace'), goblin_digger: list('work'), goblin_coaler: list('work pace'), goblin_sluicer: list('work talk talk'), kobold_delver: list('work'),
  ice_cutter: list('work'), troll_picker: list('work talk talk'), stoker: list('work'), lime_burner: list('work pace'), farmhand: list('work talk talk'),
  body_taker: list('work talk talk'), charred_pikeman: list('spar spar watch'), barrow_pikeman: list('spar spar watch pace'),
  banded_deserter: list('spar spar talk talk'), banded_pikeman: list('spar spar watch pace'), greened_pikeman: list('spar spar watch pace'),
  yoke_ox: list('graze watch'), gravedigger_ox: list('graze watch'), topiary_bull: list('root'), ice_block: list('root'), crucible: list('root'),
  sister_marl: list('pace'), sir_yew: list('watch'), vault_leech: list('pace'), pyre_wraith: list('pace'), ledger_wight: list('work pace'),
});

/** What monster `id` of class `cls` does, the `n`th of its kind in its pack. */
const mannerOf = (id, cls, n) => { const l = MANNERS[id] || CLASS_MANNERS[cls] || CLASS_MANNERS.Construct; return l[n % l.length]; };

/** The ground as painted: open(x, y), hidden(x, y), prop(x, y). */
function floorOf(ground) {
  const manifests = {};
  for (const set of sets.LOADED_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  const book = bookm.createBook(manifests), { grid } = H.huntGroundOf(ground.hunt);
  const map = mapc.compileMap(maps.mapRowOf(ground.map), { materials: drawn.MATERIALS, sprites: book.sprites, openClasses: drawn.OPEN_CLASSES, lights: drawn.LIGHTS, terrains: book.terrains });
  const props = new Set();
  for (const o of map.objects) if ((book.sprites[o.id] || {}).layer !== 'decal') for (let y = o.y; y < o.y + o.fh; y++) for (let x = o.x; x < o.x + o.fw; x++) props.add(x + ',' + y);
  return { grid, open: (x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h && grid.walk[y * grid.w + x] === 1, hidden: (x, y) => (map.overlap[y * map.w + x] & mapc.OVER) !== 0, prop: (x, y) => props.has(x + ',' + y) };
}
const clear = (open, x, y, dx, dy) => { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 12)); for (let q = 0; q <= n; q++) if (!open(Math.round(x + (dx * q) / n), Math.round(y + (dy * q) / n))) return false; return true; };

/** The places of pocket `i`: [{ x, y, what, dir | dx, dy }], one a monster in its pack's order. */
function find(ground, i, { grid, open, hidden, prop }) {
  const pk = ground.pockets[i], pack = pk.pack, [x0, y0, x1, y1] = pk.room, [mx, my] = pk.pull, reach = R.CHALLENGE.radius;
  const roll = rolls((i + 1) * 7919 + mx * 131 + my * 17), nth = new Map(), out = pack.map(() => null), boss = (k) => !!M.MONSTERS[pack[k].monster].boss;
  const does = pack.map((s) => { const n = nth.get(s.monster) || 0; nth.set(s.monster, n + 1); return mannerOf(s.monster, M.MONSTERS[s.monster].className, n); });
  const mate = new Map();
  does.forEach((w, k) => {
    if (!PAIRS[w] || mate.has(k)) return;
    const free = does.map((v, q) => q).filter((q) => q > k && does[q] === w && !mate.has(q)), q = free.find((o) => pack[o].monster === pack[k].monster) ?? free[0];
    if (q === undefined) does[k] = 'watch'; else { mate.set(k, q); mate.set(q, k); }
  });
  const by = (x, y) => FOUR.filter(([, dx, dy]) => prop(x + dx, y + dy) || !open(x + dx, y + dy));
  const floor = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - mx, y - my);
    if (d >= NEAR && d <= FAR && Math.max(Math.abs(x - mx), Math.abs(y - my)) <= Math.min(reach, WITHIN) && open(x, y) && !prop(x, y) && !hidden(x, y) && clear(open, x, y, mx - x, my - y)) floor.push({ x, y, d, a: Math.atan2(y - my, x - mx), at: by(x, y).length });
  }
  /* the way in: from the pull tile of the pocket before it on the round to the first tile of this room */
  const at = ground.route.indexOf(i), from = ground.pockets[ground.route[(at + ground.route.length - 1) % ground.route.length]].pull;
  const way = at < 0 ? [] : (astar(grid, from[0], from[1], mx, my) || []), inst = { ground, grid };
  const door = way.find(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1), rooms = way.map(([x, y]) => roomAt(inst, i, x, y)), full = rooms.indexOf(Math.max(...rooms));
  const met = ({ x, y }) => (door && Math.hypot(x - door[0], y - door[1]) < DOOR) || way.slice(0, full).some(([wx, wy]) => Math.max(Math.abs(x - wx), Math.abs(y - wy)) <= 1);
  for (let k = floor.length - 1; k >= 0; k--) if (met(floor[k])) floor.splice(k, 1);
  const taken = [], far = (t, ...not) => taken.reduce((n, o) => (not.includes(o) ? n : Math.min(n, Math.hypot(o.x - t.x, o.y - t.y))), 9);
  const worth = (t, what) => {
    let w = roll() * 1.6 + Math.min(3, far(t)) * 0.5 + (t.at && /graze|work|lie|root/.test(what) ? 0.7 : 0) - (t.at > 2 ? 0.8 : 0);
    for (const o of taken) { const turn = Math.abs(Math.atan2(Math.sin(t.a - o.a), Math.cos(t.a - o.a))); if (Math.abs(t.d - o.d) < 0.6) w -= 0.35; if (turn < 0.5) w -= 0.3; if (t.x === o.x || t.y === o.y) w -= 0.25; }
    return w;
  };
  const best = (what, fits) => floor.filter(fits).map((t) => ({ t, w: worth(t, what) })).reduce((m, q) => (!m || q.w > m.w ? q : m), null);
  const single = pack.map((s, k) => k).filter((k) => !mate.has(k));
  const order = [...single.filter(boss), ...[...mate.keys()].filter((k) => k < mate.get(k)), ...single.filter((k) => !boss(k))];
  for (const k of order) {
    const o = mate.get(k);
    if (o !== undefined) {
      const gap = does[k] === 'talk' ? 1 : 2, next = (t) => floor.find((q) => q.x === t.x + gap && q.y === t.y);
      const q = best(does[k], (t) => { const n = next(t); return !!n && far(t) >= ROOM && far(n) >= ROOM && clear(open, t.x, t.y, gap, 0); });
      if (q) { const n = next(q.t); out[k] = { x: q.t.x, y: q.t.y, what: does[k], dir: 'e' }; out[o] = { x: n.x, y: n.y, what: does[o], dir: 'w' }; taken.push(q.t, n); continue; }
      does[k] = does[o] = 'watch'; mate.delete(k); mate.delete(o); order.push(o);
    }
    const q = best(does[k], (t) => far(t) >= ROOM && (!boss(k) || (t.y < my && Math.abs(t.x - mx) <= 2))) || best(does[k], (t) => far(t) >= 1);
    if (!q) throw new Error(ground.id + ' pocket ' + i + ': no floor for its ' + k + ' (' + pack[k].monster + ')');
    const { x, y } = q.t, s = { x, y, what: does[k], dir: boss(k) ? 's' : SIDES[Math.floor(roll() * SIDES.length)] };
    if (s.what === 'lie') s.dir = s.dir.includes('w') ? 'w' : 'e';
    if (s.what === 'work' || s.what === 'graze') { const at = by(x, y); if (at.length) s.dir = at[Math.floor(roll() * at.length)][0]; else if (s.what === 'work') s.dir = FOUR[Math.floor(roll() * 4)][0]; }
    taken.push(q.t);
    if (s.what === 'pace') {
      const first = Math.floor(roll() * PACES.length), way = PACES.map((p, n) => PACES[(first + n) % PACES.length]).find(([dx, dy]) => clear(open, x, y, dx, dy) && floor.some((t) => t.x === x + dx && t.y === y + dy)
        && [0.5, 1].every((f) => far({ x: x + dx * f, y: y + dy * f }, q.t) >= 1.4));
      if (way) { delete s.dir; [s.dx, s.dy] = way; taken.push({ x: x + s.dx, y: y + s.dy, d: q.t.d, a: q.t.a }); } else s.what = 'watch';
    }
    out[k] = s;
  }
  return out;
}

const id = process.argv[2], ground = G.HUNT_GROUNDS[id], has = (f) => process.argv.includes(f), only = has('--pocket') ? Number(process.argv[process.argv.indexOf('--pocket') + 1]) : null;
if (!ground || !(ground.id in D.DENS)) { console.error('packs-at-rest: name a ground of src/data/grounds/dens.js'); process.exit(2); }
const floor = floorOf(ground), said = S.scenesOf(ground.map);
const packs = ground.pockets.map((pk, i) => (has('--find') && (only === null || only === i) ? find(ground, i, floor) : pk.pack.map((s, k) => ({ x: s.x, y: s.y, ...said[i][k] }))));
packs.forEach((spots, i) => {
  const pk = ground.pockets[i], [x0, y0, x1, y1] = pk.room;
  console.log('pocket ' + i + ': ' + spots.map((s, k) => k + ' ' + pk.pack[k].monster + ' ' + s.what + ' ' + (s.dir || s.dx + ',' + s.dy)).join('  '));
  for (let y = y0; y <= y1; y++) {
    let r = String(y).padStart(3) + ' ';
    for (let x = x0; x <= x1; x++) { const k = spots.findIndex((s) => s.x === x && s.y === y); r += k >= 0 ? k : x === pk.pull[0] && y === pk.pull[1] ? '+' : !floor.open(x, y) ? '#' : floor.prop(x, y) ? 'o' : floor.hidden(x, y) ? '~' : '.'; }
    console.log(r);
  }
});
if (has('--write')) {
  const put = (file, text) => { const f = join(ROOT, file), s = readFileSync(f, 'utf8'), re = new RegExp('^  ' + ground.map + ': .*?\\n(?=  [a-z_]+: |\\}\\);)', 'ms'); if (!re.test(s)) throw new Error(file + ' has no row for ' + ground.map); writeFileSync(f, s.replace(re, () => text)); };
  put('src/data/grounds/dens.js', '  ' + ground.map + ": '" + packs.map((spots, i) => spots.map((s) => (s.x - ground.pockets[i].room[0]).toString(36) + (s.y - ground.pockets[i].room[1]).toString(36)).join('')).join(' ') + "',\n");
  put('src/data/world/pack-scenes.js', '  ' + ground.map + ': [\n' + packs.map((spots) => "    '" + spots.map((s) => s.what + ' ' + (s.dir || s.dx + ' ' + s.dy)).join(', ') + "',\n").join('') + '  ],\n');
  console.log('packs-at-rest: ' + ground.map + ' written');
}
