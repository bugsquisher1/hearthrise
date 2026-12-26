#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/town-trips.mjs — A HERO AT WORK CARRIES ITS GOODS PAST THE HEARTH TO STORAGE (src/world/town-trips.js, display only)
//   Tyler 2026-12-25: "make sure that players see each other as often as possible".
//
//   node tests/town-trips.mjs            the rules on the real town map (pure node)
//   node tests/town-trips.mjs --mutate   every planted defect must turn its rule red
//
//   TR-1  every stand of every station with a load has a walk: it leaves its stand, carries to a Storage counter, stands by the fire and comes
//         back to the tile it left, on open ground all the way and never more than a walk's step between two frames
//   TR-2  two browsers draw it on the same pixel at the same server time, whatever either showed before; with no clock it stays at its work
//   TR-3  it is at its work at least half the time, and seldom more than a third of a station's heroes are out at once
//   TR-4  the people of the town: a new report, or the job's end, on the way never jumps it, and it walks on to its stand
//   TR-5  the hero on screen: out on a trip its `place` stays its stand (nothing is sent), and a tap sends it on from where it is seen
//   TR-6  sixty heroes at work bring somebody walking into view of the fire nearly always, eight most of the time
//
// mutant-anchors: src/world/town-trips.js src/world/town-scene.js src/world/walk-scene.js
// ci-step: in-page-24 | Town trips - a hero at work carries its goods past the Hearth, the same in every browser
// ci-run: node tests/town-trips.mjs
// ci-run: node tools/mutant-gate.mjs node tests/town-trips.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';

const T0 = Date.UTC(2026, 11, 26, 18, 0, 0), FRAME = 50, STEP = 3.2 * FRAME / 1000 + 0.05;

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const [{ compileMap }, { WORLD_MAPS }, terrain, { createBook }, trips, { STATIONS }, { TRIPS }, { createTownCast }, { createWalkScene }] = await Promise.all([
    imp('src/world/core/map-compile.js'), imp('src/data/world/maps/index.js'), imp('src/data/world/terrain.js'), imp('src/world/core/book.js'), imp('src/world/town-trips.js'),
    imp('src/data/world/stations.js'), imp('src/data/world/town/trips.js'), imp('src/world/town-scene.js'), imp('src/world/walk-scene.js')]);
  await (await imp('src/world/extras-door.js')).loadExtras();   // the World waits for it before any scene opens
  const at = join(ROOT, 'assets/world'), sheets = {};
  for (const f of readdirSync(at)) if (/^atlas-.*\.json$/.test(f)) sheets[f.slice(6, -5)] = JSON.parse(readFileSync(join(at, f), 'utf8'));
  const book = createBook(sheets);
  const map = compileMap(WORLD_MAPS.find((m) => m.id === 'town_common'), { materials: terrain.MATERIALS, sprites: book.sprites, openClasses: terrain.OPEN_CLASSES, lights: terrain.LIGHTS });
  return { ...trips, map, sprites: { ...book.sprites, ...Object.fromEntries(Object.values(TRIPS.town_common.loads).map((id) => [id, book.sprites[id] || {}])) }, open: terrain.OPEN_CLASSES, stations: STATIONS.filter((s) => TRIPS.town_common.loads[s.id]), TRIPS: TRIPS.town_common, createTownCast, createWalkScene };
}

async function rules(root) {
  const m = await load(root), fails = [], fail = (id, s) => { if (!fails.some((f) => f.startsWith(id))) fails.push(id + ' ' + s); };
  const { map, stations, TRIPS } = m, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), solid = (x, y) => map.mask[Math.round(y) * map.w + Math.round(x)];
  const stands = stations.flatMap((s) => s.stands.map((p) => ({ s: s.id, p })));
  const A = m.createTownTrips(map), B = m.createTownTrips(map), counters = TRIPS.counters.map(String), fires = TRIPS.fire.map(String);
  /* each loop is planned on a clock of its own: one a frame */
  stands.forEach((w, i) => A.at(w.p, w.s, T0 - i)); [...stands].reverse().forEach((w, i) => B.at(w.p, w.s, T0 - 9999 - i));

  const byStation = {};
  for (const { s, p } of stands) {
    const l = A.loopOf(p, s);
    if (!l) { fail('TR-1', s + ' stand ' + p + ' has no walk'); continue; }
    if (l.work < l.loop / 2) fail('TR-3', s + ' stand ' + p + ' works ' + Math.round(100 * l.work / l.loop) + '% of the time');
    let last = p, stored = false, warmed = false, out = 0, n = 0;
    const from = T0 - ((T0 + l.phase * l.loop) % l.loop);   // it sets to work
    for (let t = from; t < from + l.loop + FRAME; t += FRAME) {
      const a = A.at(p, s, t); n++;
      const q = a ? [a.x, a.y] : p;
      if (a) {
        out++;
        if (solid(a.x, a.y) && String([Math.round(a.x), Math.round(a.y)]) !== String(p)) fail('TR-1', s + ' stand ' + p + ' walks through ' + [a.x.toFixed(1), a.y.toFixed(1)]);
        if (a.load && !stored && counters.includes(String(q))) stored = true;
        if (a.load && warmed) fail('TR-1', s + ' carries its load home');
        if (!a.load && stored && !a.moving && fires.includes(String(q))) warmed = true;
      }
      if (Math.hypot(q[0] - last[0], q[1] - last[1]) > STEP) fail('TR-1', s + ' stand ' + p + ' jumps from ' + last + ' to ' + q);
      last = q;
    }
    if (!stored || !warmed) fail('TR-1', s + ' stand ' + p + ' brings nothing to Storage and the fire');
  }
  for (const s of stations) byStation[s.id] = s.stands;
  for (let k = 0; k < 400; k++) {
    const t = T0 + k * 1777, w = stands[(k * 37) % stands.length];
    if (!same(A.at(w.p, w.s, t), B.at(w.p, w.s, t))) fail('TR-2', 'two browsers draw ' + w.s + ' ' + w.p + ' apart');
  }
  if (A.at(stands[0].p, stands[0].s, NaN) !== null) fail('TR-2', 'with no server clock it leaves its work');
  for (const [id, ps] of Object.entries(byStation)) {
    let sum = 0;
    for (let k = 0; k < 300; k++) sum += ps.filter((p) => A.at(p, id, T0 + k * 3100)).length / ps.length;
    if (sum / 300 > 0.5) fail('TR-3', id + ' has ' + Math.round(sum / 3) + '% of its heroes out');
  }

  /* TR-4: the people of the town */
  const { s, p } = stands[Math.floor(stands.length / 2)], l = A.loopOf(p, s), leave = T0 - ((T0 + l.phase * l.loop) % l.loop) + l.work;
  const walker = (o) => ({ id: 'a', slot: 0, name: 'Ada', level: 9, title: null, role: 'knight', outfit: null, weapon: null, dye: null, glow: null, mount: null, x: p[0], y: p[1], gx: p[0], gy: p[1], dir: 'n', station: s, work: true, ...o });
  for (const [what, next] of [['a new report', walker({ dir: 's' })], ['the job\'s end', walker({ work: false })]]) {
    const cast = m.createTownCast(map, { sprites: m.sprites });
    let last = null, far = 0, load = 0, u = null;
    for (let i = 0; i < 2400; i++) {
      const t = leave - 1000 + i * FRAME, units = cast.frame([i < 200 ? walker({}) : next], 1000 + i * FRAME, what === 'a new report' && i >= 200 ? NaN : t);
      u = units.find((x) => x.ref); load += units.length > 1 ? 1 : 0;
      if (last && Math.hypot(u.x - last.x, u.y - last.y) > STEP + 0.05) fail('TR-4', what + ' jumps it ' + Math.hypot(u.x - last.x, u.y - last.y).toFixed(1) + ' tiles');
      far = Math.max(far, Math.hypot(u.x - p[0], u.y - p[1])); last = u;
    }
    if (far < 3 || !load) fail('TR-4', 'it never left with its load');
    if (u.x !== p[0] || u.y !== p[1]) fail('TR-4', 'after ' + what + ' it stands at ' + [u.x, u.y] + ', not on its stand ' + p);
  }

  /* TR-5: the hero on screen */
  const scene = m.createWalkScene(map, { at: p, sprites: m.sprites, openClasses: m.open, maps: {} }), me = { work: true, station: s, at: p };
  let seen = null;
  for (let i = 0; i < 200; i++) {
    const f = scene.frame({ walkers: [], me, clock: leave - 1000 + i * FRAME }, 1000 + i * FRAME);
    if (f.place.x !== p[0] || f.place.y !== p[1] || f.place.gx !== p[0] || f.place.gy !== p[1]) fail('TR-5', 'a trip is told to the server: ' + JSON.stringify(f.place));
    seen = f.hero;
  }
  if (Math.hypot(seen.x - p[0], seen.y - p[1]) < 3) fail('TR-5', 'the hero on screen never leaves its work');
  scene.tap({ tile: [141, 56], hits: [] }, 1000 + 200 * FRAME);
  const f = scene.frame({ walkers: [], me, clock: leave - 1000 + 200 * FRAME }, 1000 + 201 * FRAME);
  if (Math.hypot(f.hero.x - seen.x, f.hero.y - seen.y) > STEP + 0.05) fail('TR-5', 'a tap jumps it from where it is seen');
  if (!f.place.gx || (f.place.gx === p[0] && f.place.gy === p[1])) fail('TR-5', 'a tap while it is out is lost');

  /* TR-6: what a player at the fire sees */
  const near = (n) => {
    const who = Array.from({ length: n }, (_, i) => stands[(i * 53 + 11) % stands.length]);
    let hit = 0;
    for (let k = 0; k < 600; k++) if (who.some((w) => { const a = A.at(w.p, w.s, T0 + k * 2000); return a && a.moving && Math.abs(a.x - 141) < 15 && Math.abs(a.y - 49) < 11; })) hit++;
    return hit / 600;
  };
  const few = near(8), full = near(60);
  if (few < 0.5 || full < 0.95) fail('TR-6', 'somebody walks by the fire ' + Math.round(100 * few) + '% of the time with 8 at work, ' + Math.round(100 * full) + '% with 60');
  return { fails, says: 'somebody walks in view of the fire ' + Math.round(100 * near(3)) + '% of the time with 3 at work, ' + Math.round(100 * few) + '% with 8, ' + Math.round(100 * near(15)) + '% with 15, ' + Math.round(100 * full) + '% with 60' };
}

const MUTANTS = [
  ['the way home starts at the counter\'s other end', 'TR-1', 'src/world/town-trips.js', 'walkOf(map, counter, warm)', 'walkOf(map, by, warm)'],
  ['a walk is timed from when it was first seen', 'TR-2', 'src/world/town-trips.js', 'phase: s % 7919 / 7919', 'phase: (loops.size % 97) / 97'],
  ['no clock counts as one', 'TR-4', 'src/world/town-trips.js', '|| !Number.isFinite(clock)) return null;', ') return null;\n      clock = Number.isFinite(clock) ? clock : l0 += 200000;'],
  ['it hardly works', 'TR-3', 'src/world/town-trips.js', 'Math.max(rules.workMs, away * rules.workShare)', 'away * 0.2'],
  ['a new report jumps it home', 'TR-4', 'src/world/town-scene.js', 'if (!out && Math.hypot(', 'if (Math.hypot('],
  ['the job\'s end jumps it home', 'TR-4', 'src/world/town-scene.js', 'if (w.work !== true && p.feet.land(p.steer, now))', 'if (false)'],
  ['its trip is told to the server', 'TR-5', 'src/world/walk-scene.js', 'place: { map: map.id, x: here[0]', 'place: { map: map.id, x: Math.round(at.x)'],
  ['a tap takes it from its stand', 'TR-5', 'src/world/walk-scene.js', "act.kind === 'window') land(now);", "act.kind === 'window') feet.at(null);"],
];

async function mutate() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  let bad = (await rules(ROOT)).fails.length;
  console.log(bad ? '  ✗ clean control RED' : '  ✓ clean control green');
  for (const [name, id, file, from, to] of MUTANTS) {
    if (only && !name.includes(only)) continue;
    const dir = mkdtempSync(join(tmpdir(), 'town-trips-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const src = readFileSync(join(dir, file), 'utf8');
      if (src.split(from).length !== 2) throw new Error('HARNESS: ' + name + ': its line is not there once');
      writeFileSync(join(dir, file), src.replace(from, to).replace('let made = -1;', 'let l0 = 0, made = -1;'));
      const { fails } = await rules(dir), hit = fails.find((f) => f.startsWith(id));
      console.log(hit ? '  ✓ ' + name + ' — caught (' + hit.slice(0, 110) + ')' : '  ✗ ' + name + ' — NOT caught by ' + id + (fails.length ? ' (' + fails[0] + ')' : ''));
      if (!hit) bad++;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(bad ? 'town-trips --mutate: ' + bad + ' escaped' : 'town-trips --mutate: every defect caught');
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) await mutate();
  const { fails, says } = await rules(ROOT);
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'town-trips: ' + fails.length + ' rule(s) RED' : 'town-trips: every hero at a job walks its goods past the Hearth, the same in every browser; ' + says);
  process.exit(fails.length ? 1 : 0);
}
