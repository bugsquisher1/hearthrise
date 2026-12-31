#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/world-light.mjs — THE WORLD'S LIGHT: EVERY GROUND READABLE, EVERY POOL STOPPED AT ITS WALLS, ONE HOUR FOR EVERY PLAYER.
//
//   node tests/world-light.mjs              the checks
//   node tests/world-light.mjs --selftest   each planted defect must turn its check red
//
// ci-step: client-guards | The World's light - grounds stay readable, pools stop at walls, the town's hour is the server's, names and bars are never lit
// ci-run: node tests/world-light.mjs
// ci-run: node tools/mutant-gate.mjs node tests/world-light.mjs --selftest
//
//   WL-ROWS   every row names a real map, token or drawn thing; every hunting ground has a sky of its own, none so dark it hides a floor
//   WL-WALL   a pool lights the wall's face and nothing behind it; the same on every client; the Sewer's deep rock is rock, its floor is not
//   WL-EDGE   no ring crosses open ground: a hunt's corners alone darken, a cave keeps its own rim, the town and a home have none
//   WL-HOUR   the town's hour comes from the server's clock, covers the whole round without a jump, and burns no lamp by day
//   WL-COUNT  lights and flashes hold their counts, and a flame stands still with Idle animations off
//   WL-BOX    the parts of the screen the light is painted in hold every pool whole, never meet (lit twice), and leave the dark between far lamps alone
//   WL-KEPT   a hero switch opens a new World over the same lamps and works none of their pools out again; new materials cut them afresh
//   WL-NAMES  names, bars and numbers are painted after the light
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ROWS from '../src/data/world/pool-light.js';
import { HUNT_LIGHT, CORNERS } from '../src/data/world/hunt-light.js';
import { boxesOf, poolLevels, flashesOf, poolsOf, rockAt } from '../src/world/core/pool-light.js';
import { createLightPaint } from '../src/world/render/light-paint.js';
import { rimSpans } from '../src/world/core/hunt-light.js';
import { townHour, TOWN_ROUND_MS } from '../src/world/core/town-hour.js';
import { compileMap } from '../src/world/core/map-compile.js';
import { STUB_SPRITE } from '../src/world/core/book.js';
import { WORLD_MAPS } from '../src/data/world/maps/index.js';
import { LIGHTS, MATERIALS, OPEN_CLASSES } from '../src/data/world/drawn.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
/* the darkest a ground may be, by the light kind its map names: a cave is dark by design, a day's ground never is */
const DARKEST = { cellar: 0.37, indoor: 0.6, day: 0.72 };

export function check(o = {}) {
  const red = [], ok = (c, m) => { if (!c) red.push(m); };
  const { grounds = HUNT_LIGHT, corners = CORNERS, pool = poolLevels, pools = poolsOf, boxes = boxesOf, rock = rockAt, hour = townHour, tokens = read('src/styles/tokens.css'),
    paint = createLightPaint, backend = read('src/world/render/canvas-backend.js'), boot = read('src/world/world-boot.js') } = o;
  const token = (name) => { const m = new RegExp('--world-' + name + ':\\s*#([0-9a-f]{6});', 'i').exec(tokens); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };

  const maps = new Map(WORLD_MAPS.map((m) => [m.id, m])), drawn = new Map();
  for (const f of readdirSync(join(ROOT, 'assets/world'))) if (/^atlas-.*\.json$/.test(f)) for (const [k, s] of Object.entries(JSON.parse(read('assets/world/' + f)).sprites || {})) drawn.set(k, s);
  for (const m of WORLD_MAPS.filter((r) => r.kind === 'hunt')) {
    const sky = grounds[m.id] && token('light-' + grounds[m.id].ambient);
    ok(sky, 'WL-ROWS a hunting ground with no light of its own: ' + m.id);
    if (sky) ok(lum(sky) >= DARKEST[m.light], `WL-ROWS ${m.id} is too dark to read: ${lum(sky).toFixed(2)} under ${DARKEST[m.light]}`);
  }
  for (const [id, least] of [['evening', 0.65], ['night', 0.48]]) ok(token('light-' + id) && lum(token('light-' + id)) >= least, 'WL-ROWS the town too dark to read: ' + id);
  for (const t of new Set([...Object.values(LIGHTS).map((l) => l.tint), ...Object.values(ROWS.LIT_PROPS).map((r) => r[1]), ...ROWS.FLASH.tints.map((r) => r[1]), 'hero', 'window'])) ok(token('light-' + t), 'WL-ROWS a light with no color: ' + t);
  for (const [id, [r]] of Object.entries(ROWS.LIT_PROPS)) ok(drawn.has(id) && r > 0 && r <= 8 && !LIGHTS[id], 'WL-ROWS a lit prop that is not drawn, or is lit twice: ' + id);
  for (const [id, p] of Object.entries(ROWS.PANES)) {
    const s = drawn.get(id);
    ok(!!s, 'WL-ROWS windows of a building that is not drawn: ' + id);
    if (s) for (const [x, y, w, h] of (p.dark || []).concat(p.lit || [])) ok(x >= 0 && y >= 0 && x + w <= s.frame[0] && y + h <= s.frame[1], 'WL-ROWS a window outside its building: ' + id);
  }

  const wall = (x) => (x > 40 ? (x > 80 ? 2 : 1) : 0), a = pool({ r: 120, seed: 7, wall, deep: 20 }), b = pool({ r: 120, seed: 7, wall, deep: 20 }), at = (L, x, y) => L.at[(y + L.ry) * L.w + x + L.r];
  ok(at(a, 0, 0) === ROWS.POOL.steps && at(a, 30, 0) > 0 && at(a, 52, 0) > 0 && at(a, -60, 0) > 0, 'WL-WALL a pool does not light its floor and the wall in front of it');
  ok(at(a, 72, 0) === 0 && at(a, 95, 0) === 0, 'WL-WALL a pool lights what is behind a wall');
  ok(a.at.every((v, i) => v === b.at[i]), 'WL-WALL one light, two pictures');
  /* a torch low on a wall that sticks out: the wall's top-down shadow on the floor beside it fades, it never ends on a line as straight as the wall */
  const post = (x, y) => (Math.abs(x) < 40 && y < 30 ? 1 : 0), torch = pool({ r: 120, seed: 7, wall: post, deep: 20, from: 32 });
  let cut = 0;
  for (let x = -90; x <= 90; x++) for (let y = 10; y < 60; y++) if (!post(x, y) && !post(x, y + 1) && Math.abs(at(torch, x, y) - at(torch, x, y + 1)) > 2) cut++;
  ok(cut === 0 && at(torch, 60, 60) > at(torch, 60, 20), `WL-WALL a wall's shadow ends on a straight line across the open floor: ${cut} px of it`);
  const tables = { materials: MATERIALS, lights: LIGHTS, openClasses: OPEN_CLASSES, sprites: new Proxy({}, { get: (t, k) => drawn.get(k) || STUB_SPRITE }) };
  const sewer = compileMap(maps.get('millrace_sewer'), tables), town = compileMap(maps.get('town_common'), tables);
  let floor = 0, faces = 0, deep = 0;
  for (let y = 0; y < sewer.h; y++) for (let x = 0; x < sewer.w; x++) { const k = rock(sewer, MATERIALS, x, y); if (k === 1) faces++; else if (k === 2) deep++; if (k && sewer.mask[y * sewer.w + x] === 0) floor++; }
  ok(floor === 0 && faces > 0 && deep > 0 && rock(sewer, MATERIALS, 0, 0) === 2 && rock(sewer, MATERIALS, -3, 5) === rock(sewer, MATERIALS, 0, 5), `WL-WALL the Sewer's rock is misread: ${floor} floor cells as rock, ${faces} faces, ${deep} deep`);

  const W = 960, H = 540, px = new Uint8Array(W * H);
  for (const [x, y, w, n] of rimSpans(W, H, W / 2, H / 2, W / 2, H / 2, corners)) px.fill(n, y * W + x, y * W + x + w);
  ok(px[0] > 0 && px.every((n, i) => n === 0 || Math.hypot((i % W) - W / 2, ((i / W | 0) - H / 2) * (W / H)) > 0.51 * W), 'WL-EDGE the corner shade crosses the open ground');
  const lit = backend.slice(backend.indexOf('  function light(g, list'), backend.indexOf('  function drawRim('));
  ok(/if \(map\.kind !== 'hunt'\) return;[\s\S]*own \|\| CORNERS/.test(lit), 'WL-EDGE the town or a home is given an edge shade, or a hunt is not');

  const each = Array.from({ length: 1201 }, (_, i) => hour(1.8e12 - (1.8e12 % TOWN_ROUND_MS) + (i * TOWN_ROUND_MS) / 1200));
  ok(each.every((h, i) => h >= 0 && h <= 2 && Number.isInteger(h * 16) && (!i || Math.abs(h - each[i - 1]) <= 1 / 16)) && each[0] === each[1200], 'WL-HOUR the sky jumps, or slides between its steps');
  ok(each.filter((h) => h === 0).length >= 590 && each.filter((h) => h === 2).length >= 290 && hour(NaN) === 0 && hour(null) === 0, 'WL-HOUR the round has lost its day or its night, or an unread clock is not day');
  ok(/if \(map\.kind === 'town'\) [^;]*\bf\.hour = townHour\(serverNowOf\(character\)\)/.test(boot), 'WL-HOUR the town reads another clock than the server\'s');
  const T = 32, all = { ox: 0, oy: 0, w: town.w * T, h: town.h * T }, points = town.lights.map((l) => ({ x: l.x * T, y: l.y * T, r: l.radius * T, tint: l.tint }));
  const knight = { id: 'outfit_knight', x: 100, y: 60 }, inTown = (dusk) => pools({ map: town, state: { t: 0, hero: knight }, sprites: [{ id: 'square_bank', x: 900, y: 900 }], points, view: all, T, dusk, dim: dusk > 0 });
  ok(inTown(0).length === 0 && inTown(0.5).length > 4 && inTown(0.5).every((p) => p.k === 0.5 && p.tint !== 'hero'), 'WL-HOUR a lamp or window burns by day, or a hero glows in town');

  const fx = Array.from({ length: 12 }, (_, i) => ({ id: 'fx_hit_fire', x: i, y: 1, age: i * 10 })), view = { ox: 0, oy: 0, w: sewer.w * T, h: sewer.h * T };
  ok(flashesOf(fx).length === ROWS.FLASH.max && flashesOf([{ id: 'fx_hit_fire', x: 1, y: 1, age: ROWS.FLASH.ms + 1 }]).length === 0 && flashesOf([{ id: 'fx_melee_slash', x: 1, y: 1, age: 5 }]).length === 0, 'WL-COUNT effects light more than they may');
  const torches = sewer.lights.map((l) => ({ x: l.x * T, y: l.y * T, r: l.radius * T, tint: l.tint })), units = Array.from({ length: 80 }, (_, i) => ({ id: 'outfit_ranger', x: i % 40, y: 10 }));
  const inSewer = (t, still) => JSON.stringify(pools({ map: sewer, state: { t, hero: knight, units: [], stillIdle: still }, sprites: [], points: torches, view, T, dim: true }));
  ok(pools({ map: sewer, state: { t: 0, hero: knight, units, fx }, sprites: [], points: torches, view, T, dim: true }).length === ROWS.POOL.max, 'WL-COUNT a crowd lights more than ' + ROWS.POOL.max + ' pools');
  ok(new Set([0, 250, 500, 750].map((t) => inSewer(t, true))).size === 1 && new Set([0, 250, 500, 750].map((t) => inSewer(t, false))).size > 1, 'WL-COUNT a torch does not breathe, or breathes with Idle animations off');

  /* five of the Glade's glowing mushrooms, far apart (one box round them was the whole screen); then a chain that meets one after another; then both, in every turn */
  const screen = { ox: 1000, oy: 500, w: 865, h: 515 }, spot = (x, y, r) => ({ x: 1000 + x, y: 500 + y, r });
  const far = [spot(477, 609, 112), spot(45, 161, 80), spot(605, 300, 90), spot(749, 100, 64), spot(173, 449, 64)], chain = [spot(100, 100, 40), spot(300, 100, 40), spot(200, 100, 70), spot(200.5, 230.25, 80)];
  for (const [name, ps, most] of [['far', far, 0.45], ['chain', chain, 1], ['both', far.concat(chain), 1], ['turned', chain.concat(far).reverse(), 1]]) {
    const bs = boxes(ps, screen), size = bs.reduce((n, [, , w, h]) => n + w * h, 0) / (screen.w * screen.h);
    const whole = ps.every((p) => bs.some(([x, y, w, h]) => x <= Math.max(0, p.x - p.r - 1000) && y <= Math.max(0, p.y - p.r - 500) && x + w >= Math.min(865, p.x + p.r + 1 - 1000) && y + h >= Math.min(515, p.y + p.r + 1 - 500)));
    const meet = bs.some((a, i) => bs.some((b, j) => i < j && a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]));
    ok(whole && !meet && size <= most && bs.flat().every(Number.isInteger), `WL-BOX ${name}: ${whole ? '' : 'a pool is cut, '}${meet ? 'two parts meet, ' : ''}${size.toFixed(2)} of the screen painted`);
  }

  /* the ground's tiles a World's first light asks for: counted, never timed */
  const asks = (materials) => {
    let asked = 0;
    const canvas = () => ({ width: 0, height: 0, addEventListener() {}, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
    const map = Object.assign({}, sewer, { ground: new Proxy(sewer.ground, { get: (g, k) => { asked++; return g[k]; } }) });
    const p = paint({ doc: { createElement: canvas }, tone: () => '#ffffff', art: () => ({ images: {}, tables: { materials } }), restored() {} });
    p.warm(map, { t: 0 }, { ox: 0, oy: 0, w: sewer.w * T, h: sewer.h * T }, T, () => true);
    p.destroy();
    return asked;
  };
  const one = Object.assign({}, MATERIALS), first = asks(one), again = asks(one), other = asks(Object.assign({}, MATERIALS));
  ok(first > 0 && again === 0 && other === first, `WL-KEPT a World's lamps asked for ${first} tiles, the same lamps in the next World ${again}, in other materials ${other}`);

  const draw = backend.slice(backend.indexOf('  function draw(state) {')), last = Math.max(...['paint.haze(', 'paint.panes(', 'light(g, list, view, fv)'].map((s) => draw.lastIndexOf(s)));
  ok(last > 0 && last < draw.indexOf('overlay(list, view, plan)'), 'WL-NAMES the light is laid over the names');
  return red;
}

if (process.argv.includes('--selftest')) {
  const src = read('src/world/render/canvas-backend.js'), boot = read('src/world/world-boot.js'), css = read('src/styles/tokens.css'), { charwood, ...rest } = HUNT_LIGHT;
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('selftest: not found: ' + a); return s.replace(a, b); };
  const cases = [
    ['WL-ROWS', { grounds: rest }],
    ['WL-ROWS', { tokens: css.replace(/--world-light-cobalt:.*/, '--world-light-cobalt: #505868;') }],
    ['WL-ROWS', { tokens: css.replace(/--world-light-frost:.*/, '') }],
    ['WL-WALL', { pool: (p) => poolLevels(Object.assign({}, p, { wall: null })) }],
    ['WL-WALL', { pool: (p) => { const L = poolLevels(p); if (p.from) L.at.fill(0, 0, (L.ry + p.from - 2) * L.w); return L; } }],
    ['WL-WALL', { rock: (m, mat, x, y) => Math.min(1, rockAt(m, mat, x, y)) }],
    ['WL-EDGE', { corners: { at: [0.75, 1, 1.25, 1.5], n: [4, 4, 4, 4] } }],
    ['WL-EDGE', { backend: swap(src, "if (map.kind !== 'hunt') return;", '') }],
    ['WL-HOUR', { hour: (ms) => (townHour(ms) >= 1 ? 2 : 0) }],
    ['WL-HOUR', { boot: swap(boot, 'townHour(serverNowOf(character))', 'townHour(now)') }],
    ['WL-HOUR', { pools: (p) => poolsOf(Object.assign({}, p, p.map.kind === 'town' ? { dusk: 1 } : {})) }],
    ['WL-COUNT', { pools: (p) => { const s = Object.assign({}, p.state, { stillIdle: false }); return poolsOf(Object.assign({}, p, { state: s })); } }],
    ['WL-BOX', { boxes: (ps, v) => ps.flatMap((p) => boxesOf([p], v)) }],
    ['WL-BOX', { boxes: (ps, v) => (ps.length ? [[0, 0, v.w, v.h]] : []) }],
    ['WL-KEPT', { paint: (o) => createLightPaint(Object.assign({}, o, { art: () => ({ images: {}, tables: { materials: Object.assign({}, MATERIALS) } }) })) }],
    ['WL-NAMES', { backend: swap(swap(src, '    light(g, list, view, fv);\n', ''), '    overlay(list, view, plan);\n', '    overlay(list, view, plan);\n    light(g, list, view, fv);\n') }],
  ];
  const missed = cases.map(([id, o], i) => (check(o).some((m) => m.startsWith(id)) ? null : id + ' #' + i)).filter(Boolean);
  console.log(missed.length ? '✗ not caught: ' + missed.join(', ') : `✓ world-light --selftest: ${cases.length} planted defects, all caught`);
  process.exit(missed.length ? 1 : 0);
}
const red = check();
for (const m of red) console.log('✗ ' + m);
if (!red.length) console.log('✓ world-light: every ground readable, every pool inside its walls, one hour for every player');
process.exit(red.length ? 1 : 0);
