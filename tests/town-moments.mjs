#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/town-moments.mjs — THE SMALL FUNNY THINGS IN TOWN (src/world/town-moments.js, display only): a hero crossing the bridge trips over the dog,
//   falls in the river, wades out and runs back into its own footsteps. Tyler 2026-12-26: "without actually slowing a player down", "not like SUPER
//   common just every now and then".
//
//   node tests/town-moments.mjs            the rules on the real town map (pure node)
//   node tests/town-moments.mjs --mutate   every planted defect must turn its rule red
//
//   TM-1  now and then: of many crossings each way some fall and most don't, never two within the row's rest on one screen, never with less
//         motion on, without the server's clock or on a mount
//   TM-2  it slows nobody: the hero's place, every frame, is the one it has with no moment at all, and it is drawn there again within 9.5 seconds
//   TM-3  what is drawn never jumps: off the planks it is in the air, in the river or on open ground, over its waist in the deep, and its frame ends
//         at the water
//   TM-4  a tap in the middle of it is obeyed at once, from the bank it was making for, never from the water
//   TM-5  the dog: always there, once, never jumps, rests off the planks, is under the hero's feet when it falls and unhurt after
//   TM-6  a hero at work falls with its load, which floats beside it and is on its back again, and its walk's own clock never moves
//
// mutant-anchors: src/world/town-moments.js src/world/walk-scene.js src/world/town-scene.js src/world/core/compose.js src/data/world/town/moments.js
// ci-step: in-page-24 | Town moments - a hero falls off the bridge now and then, and is never slowed by it
// ci-run: node tests/town-moments.mjs
// ci-run: node tools/mutant-gate.mjs node tests/town-moments.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';

const T0 = Date.UTC(2026, 11, 27, 18, 0, 0), FRAME = 40, WEST_END = [105, 50], EAST_END = [129, 51];

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const [{ compileMap }, { WORLD_MAPS }, terrain, { createBook }, { createTownMoments }, { MOMENTS }, { createTownCast }, { createWalkScene }, { composeFrame }, { STATIONS }] = await Promise.all([
    imp('src/world/core/map-compile.js'), imp('src/data/world/maps/index.js'), imp('src/data/world/drawn.js'), imp('src/world/core/book.js'), imp('src/world/town-moments.js'), imp('src/data/world/town/moments.js'),
    imp('src/world/town-scene.js'), imp('src/world/walk-scene.js'), imp('src/world/core/compose.js'), imp('src/data/world/stations.js')]);
  const x = await (await imp('src/world/extras-door.js')).loadExtras();
  const at = join(ROOT, 'assets/world'), sheets = {};
  for (const f of readdirSync(at)) if (/^atlas-.*\.json$/.test(f)) sheets[f.slice(6, -5)] = JSON.parse(readFileSync(join(at, f), 'utf8'));
  const book = createBook(sheets), tables = { materials: terrain.MATERIALS, sprites: book.sprites, openClasses: terrain.OPEN_CLASSES, lights: terrain.LIGHTS };
  return { book, tables, map: compileMap(WORLD_MAPS.find((m) => m.id === 'town_common'), tables), row: MOMENTS.town_common[0], createTownMoments, createTownCast, createWalkScene, createTownTrips: x.createTownTrips, loadMoments: x.loadMoments, composeFrame, STATIONS };
}

async function rules(root) {
  const m = await load(root), { map, row, book } = m, fails = [], fail = (id, s) => { if (!fails.some((f) => f.startsWith(id))) fails.push(id + ' ' + s); };
  const ground = (x, y) => map.ground[Math.round(y) * map.w + Math.round(x)], open = (x, y) => !map.mask[Math.round(y) * map.w + Math.round(x)];
  await m.loadMoments();
  /* the moments' code comes after the scene (extras.js loadMoments): one more turn of the loop and it is in */
  const scene = async (at, o = {}) => {
    const s = m.createWalkScene(map, { at, sprites: book.sprites, openClasses: m.tables.openClasses, maps: {}, ...o });
    await m.loadMoments(); await new Promise((r) => setImmediate(r));
    return s;
  };
  /** One hero over the bridge: every frame's draw state. */
  const cross = async (from, to, t0, env = {}, o = {}, secs = 22) => {
    const s = await scene(from, o), out = []; s.goTo(to, t0);
    for (let t = t0; t < t0 + secs * 1000; t += FRAME) out.push(s.frame({ kind: 'town', walkers: [], me: null, clock: t, ...env }, t));
    return { s, out };
  };
  const fell = (r) => r.out.findIndex((f) => f.lead);

  /* TM-1 */
  const falls = [];
  for (const [from, to] of [[WEST_END, EAST_END], [EAST_END, WEST_END]]) {
    let n = 0; const N = 240;
    for (let k = 0; k < N; k++) { const t = T0 + k * 61000, r = await cross(from, to, t, {}, {}, 7); if (fell(r) >= 0) { n++; falls.push({ from, to, t }); } }
    if (n < N * 0.02 || n > N * 0.15) fail('TM-1', n + ' of ' + N + ' crossings from ' + from + ' fell');
  }
  const one = falls.slice(0, 2).concat(falls.slice(-2));
  for (const f of one) {
    if (fell(await cross(f.from, f.to, f.t, { calm: true }, {}, 7)) >= 0) fail('TM-1', 'it falls with less motion on');
    if (fell(await cross(f.from, f.to, f.t, { clock: NaN }, {}, 7)) >= 0) fail('TM-1', 'it falls without the server\'s clock');
    if (fell(await cross(f.from, f.to, f.t, {}, { heroMount: () => 'hold_charger' }, 7)) >= 0) fail('TM-1', 'it falls off a mount');
  }
  {   /* a crowd crossing all day on one screen */
    const mo = m.createTownMoments(map, book.sprites), at = []; let was = false;
    for (let t = T0; t < T0 + 3600e3; t += 100) {
      mo.open(t, t, false); let down = false;
      for (let i = 0; i < 12; i++) { const k = ((t + i * 2500) % 30000) / 1000, x = 105 + k * 3.2; if (mo.over('h' + i, { x: Math.min(x, 130), y: 50, dir: 'e', diag: null, moving: x < 130, walked: k * 3.2 }, t) && mo.fx(t).length) down = true; }
      if (down && !was) at.push(t);
      was = down;
    }
    if (at.length < 3) fail('TM-1', 'a busy bridge has ' + at.length + ' falls an hour');
    const gap = Math.min(...at.slice(1).map((t, i) => t - at[i]));
    if (gap < row.restMs) fail('TM-1', 'two falls ' + Math.round(gap / 1000) + ' s apart');
  }

  for (const f of one) {
    const r = await cross(f.from, f.to, f.t), calm = await cross(f.from, f.to, f.t, { calm: true }), i0 = fell(r), way = f.to[0] > f.from[0] ? 'e' : 'w';
    /* TM-2 */
    r.out.forEach((a, i) => { if (JSON.stringify(a.place) !== JSON.stringify(calm.out[i].place)) fail('TM-2', 'its place is ' + JSON.stringify(a.place) + ' and would have been ' + JSON.stringify(calm.out[i].place)); });
    const back = r.out.findIndex((a, i) => i > i0 && !a.lead);
    if (back < 0 || (back - i0) * FRAME > 9500) fail('TM-2', 'it is not back in its own footsteps within 9.5 s');
    else if (r.out.slice(back).some((a, i) => a.hero.x !== calm.out[back + i].hero.x)) fail('TM-2', 'it is drawn away from its place after');
    /* TM-3 */
    let wet = 0, deep = 0;
    for (let i = Math.max(1, i0); i < r.out.length; i++) {
      const h = r.out[i].hero, p = r.out[i - 1].hero, d = Math.hypot(h.x - p.x, h.y - p.y);
      if (d > 0.45) fail('TM-3', 'it jumps ' + d.toFixed(2) + ' tiles at ' + [h.x, h.y]);
      if (h.wade) { wet++; deep = Math.max(deep, h.wade); if (i < back && !/water|deck/.test(ground(h.x, h.y)) && h.wade > 12) fail('TM-3', 'it wades deep on ' + ground(h.x, h.y) + ' at ' + [h.x, h.y]); }
      else if (!h.hop && !h.alpha && h.y > row.rail + 0.5 && !open(h.x, h.y)) fail('TM-3', 'it walks on ' + ground(h.x, h.y) + ' at ' + [h.x, h.y]);
    }
    if (!wet || deep < 18) fail('TM-3', 'it is never over its waist in the river');
    const w = r.out.find((a) => a.hero.wade > 15 && a.hero.alpha !== 0), T = map.T;
    if (w) {
      const view = { ox: (w.hero.x - 8) * T, oy: (w.hero.y - 8) * T, w: 16 * T, h: 16 * T };
      const d = m.composeFrame(map, book, { roofAlpha: {}, t: f.t, ...w }, view, m.tables, T), me = d.sprites.find((s) => s.id === w.hero.id), foot = Math.round((w.hero.y + 1) * T) - 1;
      if (!me || Math.abs(me.y + me.h - 1 - foot) > 1) fail('TM-3', 'its frame ends ' + (me ? me.y + me.h - 1 - foot : 'nowhere') + ' px from the water');
      if (!d.chips.length) fail('TM-3', 'the water round it does not move');
    }
    /* TM-4 */
    for (const into of [900, 1500, 2600]) {
      const s = await scene(f.from), t1 = f.t + i0 * FRAME + into, tap = way === 'e' ? [121, 50] : [108, 50]; let t = f.t, last = null; s.goTo(f.to, t);
      for (; t <= t1; t += FRAME) last = s.frame({ kind: 'town', walkers: [], me: null, clock: t }, t);
      if (!last.lead) fail('TM-4', 'the case is not in the moment');
      s.tap({ tile: tap, hits: [] }, t);
      const next = s.frame({ kind: 'town', walkers: [], me: null, clock: t }, t);
      if (next.lead || next.hero.wade || !open(next.hero.x, next.hero.y) || Math.hypot(next.hero.x - row.banks[way][0], next.hero.y - row.banks[way][1]) > 0.5) fail('TM-4', 'tapped ' + into + ' ms in, it goes on from ' + [next.hero.x, next.hero.y]);
      for (let k = 0; k < 200; k++, t += FRAME) last = s.frame({ kind: 'town', walkers: [], me: null, clock: t }, t);
      if (last.hero.x !== tap[0] || last.hero.y !== tap[1]) fail('TM-4', 'it ends at ' + [last.hero.x, last.hero.y] + ', not where it was sent');
    }
    /* TM-5 */
    let dog = null;
    r.out.forEach((a, i) => {
      const ds = a.units.filter((u) => u.id === row.dog.body), d = ds[0];
      if (ds.length !== 1) { fail('TM-5', ds.length + ' dogs'); return; }
      if (dog && Math.hypot(d.x - dog.x, d.y - dog.y) > 0.75) fail('TM-5', 'the dog jumps from ' + [dog.x, dog.y] + ' to ' + [d.x, d.y]);
      if (i === i0 && Math.hypot(d.x - a.hero.x, d.y - a.hero.y) > 0.9) fail('TM-5', 'it falls over nothing: the dog is at ' + [d.x, d.y]);
      if (!['idle', 'walk'].includes(d.anim) || d.alpha === 0) fail('TM-5', 'the dog is struck');
      dog = d;
    });
  }
  const decks = (x, y) => ground(x, y) === 'deck';
  for (const [x, y] of row.dog.route) if (!open(x, y) || decks(x, y)) fail('TM-5', 'the dog rests in the heroes\' way at ' + [x, y]);
  for (const b of Object.values(row.banks)) if (!open(...b)) fail('TM-3', 'the bank at ' + b + ' is not open ground');

  /* TM-6: every stand west of the river whose load crosses the bridge, until one falls */
  let seen = null; const trips = m.createTownTrips(map), rows = m.STATIONS.filter((s) => ['smithy_forges', 'westwood', 'tavern_kitchen'].includes(s.id)).flatMap((s) => s.stands.map((p) => ({ s: s.id, p })));
  rows.forEach((w, i) => trips.at(w.p, w.s, T0 - i));
  for (let k = 0; k < 40 && !seen; k++) for (const w of rows) {
    const l = trips.loopOf(w.p, w.s); if (!l) continue;
    const from = T0 - ((T0 + l.phase * l.loop) % l.loop) + l.work + l.loop * k;
    let t = from; for (; t < from + 60000; t += 200) { const a = trips.at(w.p, w.s, t); if (a && a.load && a.x > 108) break; }
    if (t >= from + 60000) continue;
    const walker = { id: 'w', slot: 0, name: 'Yeva', level: 9, role: null, outfit: 'ranger', x: w.p[0], y: w.p[1], gx: w.p[0], gy: w.p[1], dir: 's', work: true, station: w.s };
    const mo = m.createTownMoments(map, book.sprites), cast = m.createTownCast(map, { sprites: book.sprites, trips, moments: () => mo }), log = [];
    for (let u = t - 1000; u < t + 16000; u += FRAME) { mo.open(u, u, false); const us = cast.frame([walker], u, u); log.push({ u, hero: us.find((q) => q.plate), load: us.find((q) => q.id === l.load), busy: mo.busy('w:0') }); }
    if (log.some((q) => q.hero.wade)) { seen = { w, log }; break; }
  }
  if (!seen) fail('TM-6', 'no hero at work ever falls');
  else {
    const { w, log } = seen, wade = log.filter((q) => q.hero.wade && q.hero.alpha !== 0), dry = log.filter((q) => q.busy && !q.hero.wade && !q.hero.hop);
    if (!wade.some((q) => q.load && q.load.wade)) fail('TM-6', 'its load does not float');
    if (log.some((q) => q.load && Math.hypot(q.load.x - q.hero.x, q.load.y - q.hero.y) > 1.6)) fail('TM-6', 'its load is left behind');
    const end = log[log.length - 1], at = trips.at(w.p, w.s, end.u);
    if (!dry.length || end.busy || !at || Math.hypot(at.x - end.hero.x, at.y - end.hero.y) > 0.05) fail('TM-6', 'it is not back on its walk');
  }
  return { fails, says: falls.length + ' of 480 crossings fall' };
}

const P = 'src/world/town-moments.js';
const MUTANTS = [
  ['every crossing falls', 'TM-1', P, '* m.row.oneIn >= 1', '* m.row.oneIn >= 99'],
  ['no rest between two', 'TM-1', P, 'now - m.last < m.row.restMs || ', ''],
  ['less motion is not asked', 'TM-1', P, 'if (m.act || still || at.ride', 'if (m.act || at.ride'],
  ['a rider falls', 'TM-1', P, 'still || at.ride ||', 'still ||'],
  ['the hero really walks out of the river', 'TM-2', 'src/world/walk-scene.js', 'const here = steer.cell(),', 'if (seen) steer.setAt(seen.x, seen.y, now);\n      const here = steer.cell(),'],
  ['it only walks after', 'TM-2', P, '* WALK_TILES_PER_S * m.row.catchUp', '* WALK_TILES_PER_S'],
  ['it runs from the bridge, not the bank', 'TM-3', P, 'm.scene.exit(act, t), [gx0', '[m.row.at, 50], [gx0'],
  ['it walks on the water', 'TM-3', P, 'DEEP_PX = 21', 'DEEP_PX = 3'],
  ['a wader is drawn whole', 'TM-3', 'src/world/core/compose.js', 'f.ay + 1 - u.wade', 'f.ay + 1'],
  ['a tap waits for the river', 'TM-4', 'src/world/walk-scene.js', 'if (from) steer.setAt(from[0], from[1], now);', ''],
  ['the dog stays home', 'TM-5', P, 'const k = 1 + t / act.lead;', 'const k = 0;'],
  ['the dog is back at once', 'TM-5', P, 'm.back = p ? { x: p.x, y: p.y, at: now } : null;', 'm.back = null;'],
  ['the dog lies on the planks', 'TM-5', 'src/data/world/town/moments.js', "stop(96, 48, 24000, 'sw')", "stop(90, 50, 24000, 'sw')"],
  ['a load stays on the bridge', 'TM-6', 'src/world/town-scene.js', 'p.feet.load(seen)', 'p.feet.load(null)'],
];

async function mutate() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  let bad = (await rules(ROOT)).fails.length;
  console.log(bad ? '  ✗ clean control RED' : '  ✓ clean control green');
  for (const [name, id, file, from, to] of MUTANTS) {
    if (only && !name.includes(only)) continue;
    const dir = mkdtempSync(join(tmpdir(), 'town-moments-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const src = readFileSync(join(dir, file), 'utf8');
      if (src.split(from).length !== 2) throw new Error('HARNESS: ' + name + ': its line is not there once');
      writeFileSync(join(dir, file), src.replace(from, () => to));
      const { fails } = await rules(dir), hit = fails.find((f) => f.startsWith(id));
      console.log(hit ? '  ✓ ' + name + ' — caught (' + hit.slice(0, 110) + ')' : '  ✗ ' + name + ' — NOT caught by ' + id + (fails.length ? ' (' + fails[0] + ')' : ''));
      if (!hit) bad++;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(bad ? 'town-moments --mutate: ' + bad + ' escaped' : 'town-moments --mutate: every defect caught');
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) await mutate();
  const { fails, says } = await rules(ROOT);
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'town-moments: ' + fails.length + ' rule(s) RED' : 'town-moments: now and then a hero goes in the river, and it is never slowed by it; ' + says);
  process.exit(fails.length ? 1 : 0);
}
