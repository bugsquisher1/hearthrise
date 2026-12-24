#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/world-look.mjs — THE LOOK EXAMPLES (?look=) CHANGE NOTHING WHEN OFF, AND STAY READABLE WHEN ON.
//
//   node tests/world-look.mjs              the checks
//   node tests/world-look.mjs --selftest   each planted defect must turn its check red
//
// ci-step: client-guards | Look examples (?look=) - the World is unchanged with none on, names and bars never touched, counts and darkness bounded
// ci-run: node tests/world-look.mjs
// ci-run: node tools/mutant-gate.mjs node tests/world-look.mjs --selftest
//
//   WL-OFF    no ?look=: no switch, the backend is given nothing, and the World's code asks for the file only behind that address
//   WL-ROWS   every row names a real map or a real drawn thing, and no sky is so dark or so strong it hides a floor
//   WL-WALL   a pool lights the wall's face and nothing behind it; the same on every client
//   WL-COUNT  weather and flashes hold their counts, hang on the world, and stop with Idle animations off
//   WL-NAMES  names, bars, numbers and rings are never touched, and are painted after everything the look paints
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ROWS from '../src/data/world/look.js';
import { poolLevels, weatherOf, flashesOf } from '../src/world/core/look-light.js';
import { lookOf, openLook } from '../src/world/look-door.js';
import { createLook } from '../src/world/render/look-paint.js';
import { WORLD_MAPS } from '../src/data/world/maps/index.js';
import { LIGHTS } from '../src/data/world/terrain.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const VIEW = { ox: 400, oy: 300, w: 960, h: 540 };
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const canvasStub = () => ({ width: 0, height: 0, getContext: () => ({}) });

export function check(o = {}) {
  const red = [], ok = (c, m) => { if (!c) red.push(m); };
  const { rows = ROWS, pool = poolLevels, weather = weatherOf, backend = read('src/world/render/canvas-backend.js'), boot = read('src/world/world-boot.js'), parse = lookOf } = o;

  ok(parse('').size === 0 && parse('?map=x').size === 0 && parse('?look=').size === 0 && parse('?look=nope').size === 0, 'WL-OFF an address with no switch turns one on');
  ok([...parse('?look=edges,night')].join() === 'edges,night' && !parse('?look=all').has('night') && parse('?look=all').has('evening'), 'WL-OFF ?look= does not turn on what it names');
  let given = 0;
  openLook({ doc: { createElement: canvasStub }, search: '', backend: { setLook: () => given++ }, images: {}, tables: {}, tone: () => '' });
  ok(given === 0, 'WL-OFF the backend was given a look with no switch on');
  const asks = boot.split('\n').filter((l) => /lateImport\(LOOK_URL\)/.test(l));
  ok(asks.length === 1 && /if \(\/\[\?&\]look=\/\.test\(win\.location\.search/.test(asks[0]) && !/from '\.\/look-door\.js'/.test(boot), 'WL-OFF world-boot.js asks for the look without ?look= in the address');
  const bare = backend.split('\n').filter((l) => /\blook\.(extend|under|sprite|air|flash|light|edge|destroy)\(/.test(l) && !/if \(look\)|look &&|look \?/.test(l));
  ok(bare.length === 0, 'WL-OFF the canvas calls a look it may not have: ' + bare.join(' / '));

  const maps = new Set(WORLD_MAPS.map((m) => m.id)), drawn = new Map();
  for (const f of readdirSync(join(ROOT, 'assets/world'))) if (/^atlas-.*\.json$/.test(f)) for (const [k, s] of Object.entries(JSON.parse(read('assets/world/' + f)).sprites || {})) drawn.set(k, s);
  for (const id of Object.keys(rows.GROUND_LIGHT)) ok(maps.has(id), 'WL-ROWS no map is named ' + id);
  for (const id of Object.keys(rows.WEATHER)) ok(maps.has(id) || id === 'town_snow', 'WL-ROWS weather over no map: ' + id);
  for (const [id, [r, tint]] of Object.entries(rows.LIT_PROPS)) ok(drawn.has(id) && rows.GLOW[tint] && r > 0 && r <= 8, 'WL-ROWS a lit prop that is not drawn, or has no light: ' + id);
  for (const l of Object.values(LIGHTS)) ok(rows.GLOW[l.tint], 'WL-ROWS a map light with no color: ' + l.tint);
  for (const [id, p] of Object.entries(rows.PANES)) {
    const s = drawn.get(id);
    ok(!!s, 'WL-ROWS windows of a building that is not drawn: ' + id);
    if (s) for (const [x, y, w, h] of (p.dark || []).concat(p.lit || [])) ok(x >= 0 && y >= 0 && x + w <= s.frame[0] && y + h <= s.frame[1], 'WL-ROWS a window outside its building: ' + id);
  }
  for (const [id, r] of Object.entries(rows.GROUND_LIGHT)) ok(lum(r.sky) >= 0.6 && Math.max(...r.sky) <= 1 && (!r.haze || r.haze[3] <= 0.15), 'WL-ROWS a ground too dark, or its haze too thick, to read: ' + id);
  for (const [id, c] of Object.entries(rows.TOWN_HOUR)) ok(lum(c) >= 0.45, 'WL-ROWS the town too dark to read: ' + id);

  const wall = (x) => (x > 40 ? (x > 80 ? 2 : 1) : 0), a = pool({ r: 120, seed: 7, wall, deep: 20 }), b = pool({ r: 120, seed: 7, wall, deep: 20 }), at = (L, x, y) => L.at[(y + L.ry) * L.w + x + L.r];
  ok(at(a, 0, 0) === rows.POOL.steps && at(a, 30, 0) > 0 && at(a, 52, 0) > 0 && at(a, -60, 0) > 0, 'WL-WALL a pool does not light its floor and the wall in front of it');
  ok(at(a, 72, 0) === 0 && at(a, 95, 0) === 0, 'WL-WALL a pool lights what is behind a wall');
  ok(a.at.every((v, i) => v === b.at[i]), 'WL-WALL one light, two pictures');

  for (const [id, ws] of Object.entries(rows.WEATHER)) for (const t of [0, 1234, 98765]) {
    const w = weather(id, t, VIEW), cap = ws.reduce((n, r) => n + r.max, 0);
    ok(w.shades.length + w.specks.length <= cap * 2 && cap <= 60 && w.shades.every((s) => s.a <= 0.25), 'WL-COUNT too much weather over ' + id);
    ok(w.specks.every((s) => Number.isInteger(s.x) && Number.isInteger(s.y) && s.w <= 2 && s.h <= 4), 'WL-COUNT a speck off the pixel grid, or too big: ' + id);
  }
  const fx = Array.from({ length: 12 }, (_, i) => ({ id: 'fx_hit_fire', x: i, y: 1, age: i * 10 }));
  ok(flashesOf(fx).length === rows.FLASH.max && flashesOf([{ id: 'fx_hit_fire', x: 1, y: 1, age: rows.FLASH.ms + 1 }]).length === 0 && flashesOf([{ id: 'fx_melee_slash', x: 1, y: 1, age: 5 }]).length === 0, 'WL-COUNT effects light more than they may');
  const look = createLook({ doc: { createElement: canvasStub }, on: new Set(['light', 'weather', 'spells']), images: {}, tables: { materials: {} }, tone: () => '#808080', lightOf: () => null, ellipseRows: () => [] });
  const list = () => ({ sprites: [], lights: { kind: 'day', points: [] }, plates: [{ text: 'A' }], bars: [{ pct: 1 }], floats: [{ text: '9' }], target: { cx: 1 } });
  const map = { id: 'the_slake', kind: 'hunt', w: 60, h: 40, lights: [], objects: [], light: 'day' };
  const moving = list(), still = list();
  look.extend(moving, map, { t: 5000, fx }, VIEW, 32);
  look.extend(still, map, { t: 5000, fx, stillIdle: true }, VIEW, 32);
  ok(moving.look.specks.length > 0 && still.look.specks.length === 0 && still.look.shades.length === 0, 'WL-COUNT the weather goes on with Idle animations off');

  const named = (l) => JSON.stringify([l.plates, l.bars, l.floats, l.target]);
  ok(named(moving) === named(list()), 'WL-NAMES the look changed a name, a bar, a number or the target ring');
  const draw = backend.slice(backend.indexOf('  function draw(state) {')), last = Math.max(...['look.under(', 'look.sprite(', 'look.air(', 'look.flash('].map((s) => draw.indexOf(s)));
  ok(last > 0 && last < draw.indexOf('overlay(list, view, plan)'), 'WL-NAMES the look paints over the names');
  return red;
}

if (process.argv.includes('--selftest')) {
  const src = read('src/world/render/canvas-backend.js'), boot = read('src/world/world-boot.js');
  const cases = [
    ['WL-OFF', { parse: () => new Set(['edges']) }],
    ['WL-OFF', { boot: boot.replace("if (/[?&]look=/.test(win.location.search || '')) lateImport", 'lateImport') }],
    ['WL-OFF', { backend: src.replace('if (look) look.under(', 'look.under(') }],
    ['WL-ROWS', { rows: Object.assign({}, ROWS, { GROUND_LIGHT: { charwood: { sky: [0.3, 0.3, 0.3] } } }) }],
    ['WL-WALL', { pool: (p) => poolLevels(Object.assign({}, p, { wall: null })) }],
    ['WL-COUNT', { weather: (k, t, v) => weatherOf(k, t, v, { [k]: ROWS.WEATHER[k].map((w) => Object.assign({}, w, { n: 900, max: 900 })) }) }],
    ['WL-NAMES', { backend: src.replace('look.flash(g, list, view, map, T);', '').replace('    overlay(list, view, plan);\n    msLast', '    overlay(list, view, plan);\n    if (look) look.flash(g, list, view, map, T);\n    msLast') }],
  ];
  const missed = cases.filter(([id, o]) => !check(o).some((m) => m.startsWith(id))).map(([id], i) => id + ' #' + i);
  console.log(missed.length ? '✗ not caught: ' + missed.join(', ') : `✓ world-look --selftest: ${cases.length} planted defects, all caught`);
  process.exit(missed.length ? 1 : 0);
}
const red = check();
for (const m of red) console.log('✗ ' + m);
if (!red.length) console.log('✓ world-look: off changes nothing; on, it keeps to its limits');
process.exit(red.length ? 1 : 0);
