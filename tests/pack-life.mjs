#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/pack-life.mjs — A PACK DOES SOMETHING WHERE IT STANDS (src/hunt-view/pack-life.js; Tyler 2026-12-26: "lets have them doing something
// around the maps in groups of 8 for now, but not so uniformly structured").
//
//   node tests/pack-life.mjs            the rules (pure node)
//   node tests/pack-life.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | A pack at rest - every monster has something to do on floor it can stand on, and all of it is up when the heroes come
// ci-run: node tests/pack-life.mjs
// ci-run: node tools/mutant-gate.mjs node tests/pack-life.mjs --mutate
// mutant-anchors: src/hunt-view/pack-life.js src/data/world/pack-scenes.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
//   PK-ROWS   a map's rows (pack-scenes.js) match its ground: a row a monster, a pocket a list, only the five things pack-life.js draws
//   PK-FLOOR  a pacer's way is open floor, clear of props that stand and of every tile another of its pack rests on
//   PK-REST   with nobody near, the pack is busy: lying, eating, playing, watching and pacing are all drawn, and no pacer leaves its way
//   PK-UP     a hero this near any of it: within a second and a half all eight stand on their own tiles, turned to that hero, none left lying
//   PK-AHEAD  walking to a pack at rest, the camera is given that pack to lean to, before any of it is near; walking away, standing, or with it up, none
//   PK-FIGHT  one that moves, fights or stands off its own tile is the scene's own, but for the last of a pacer's step back
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './hunt-core/fixtures/h1.js';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
const CLIPS = { idle: { fps: 4 }, walk: { fps: 10 }, attack: { fps: 10 }, death: { fps: 10 } };
const frames = (anim) => ({ idle: 4, walk: 8, attack: 6, death: 7 })[anim] || 0;

async function rules(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const { createPackLife } = await imp('src/hunt-view/pack-life.js');
  const { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
  const { PACK_SCENES } = await imp('src/data/world/pack-scenes.js');
  const { huntGroundOf } = await imp('src/core/hunt-ground.js');
  const bad = [];
  let seen = 0;
  for (const [id, g] of Object.entries(HUNT_GROUNDS)) {
    if (!g.pockets.some((p) => p.spread)) continue;
    seen++;
    const busy = PACK_SCENES[g.map];
    if (!busy || busy.length !== g.pockets.length) { bad.push('PK-ROWS ' + id + ': ' + (busy ? busy.length : 'no') + ' lists for ' + g.pockets.length + ' pockets'); continue; }
    const grid = huntGroundOf(g.hunt).grid, open = (x, y) => grid.walk[y * grid.w + x] === 1;
    g.pockets.forEach((p, i) => {
      if (busy[i].length !== p.pack.length) bad.push('PK-ROWS ' + id + ' pocket ' + i + ': ' + busy[i].length + ' rows for ' + p.pack.length + ' monsters');
      busy[i].forEach(([what, a, b], k) => {
        const s = p.pack[k], at = id + ' pocket ' + i + ' ' + s.monster + ' at ' + s.x + ',' + s.y;
        if (!['lie', 'eat', 'play', 'watch', 'pace'].includes(what)) { bad.push('PK-ROWS ' + at + ': does "' + what + '"'); return; }
        if (what !== 'pace') return;
        const n = Math.max(Math.abs(a), Math.abs(b)) * 4;
        for (let q = 1; q <= n; q++) {
          const x = Math.round(s.x + (a * q) / n), y = Math.round(s.y + (b * q) / n);
          if (x === s.x && y === s.y) continue;
          if (!open(x, y)) { bad.push('PK-FLOOR ' + at + ' walks through ' + x + ',' + y + ', no floor'); break; }
          if (p.pack.some((o) => o !== s && o.x === x && o.y === y)) { bad.push('PK-FLOOR ' + at + ' walks over the one at ' + x + ',' + y); break; }
        }
      });
      /* the pack, drawn for a while with nobody near, then with a hero beside its first */
      const life = createPackLife(busy), o = { huntId: g.hunt, clips: CLIPS, frames, fights: false }, did = new Set();
      const draw = (t, heroes) => p.pack.map((s, k) => life.of('m' + k, { x: s.x, y: s.y, moving: false }, t, { ...o, heroes }));
      let t = 100000;
      for (; t < 130000; t += 50) draw(t, [{ x: -50, y: -50 }]).forEach((d, k) => {
        if (t < 102500) return;
        if (!d) { bad.push('PK-REST ' + id + ' pocket ' + i + ': its ' + k + ' does nothing'); return; }
        did.add(busy[i][k][0] === 'pace' ? (d.dx || d.dy ? 'pace' : 'stop') : busy[i][k][0] === 'watch' ? 'watch' : d.anim);
        const [what, a, b] = busy[i][k];
        if (Math.hypot(d.dx, d.dy) > (what === 'pace' ? Math.hypot(a, b) : 0) + 1e-6) bad.push('PK-REST ' + id + ' pocket ' + i + ': its ' + k + ' is drawn off its way');
      });
      if (!did.has('death')) bad.push('PK-REST ' + id + ' pocket ' + i + ': none of it lies or eats (' + [...did].join() + ')');
      const h = { x: p.pack[0].x + 3, y: p.pack[0].y };
      for (const end = t + 1500; t < end; t += 50) draw(t, [h]);
      draw(t, [h]).forEach((d, k) => {
        const s = p.pack[k];
        if (!d || d.anim || d.dx || d.dy || d.hx !== h.x - s.x || d.hy !== h.y - s.y) bad.push('PK-UP ' + id + ' pocket ' + i + ': with a hero 3 tiles off, its ' + k + ' is ' + JSON.stringify(d));
      });
      /* the walk in: a hero from 12 tiles off, and back out */
      const walk = createPackLife(busy), to = p.pull, seen2 = { in: 0, out: 0, still: 0 };
      const step = (x, tt, key) => { const h2 = { x, y: to[1] }; p.pack.forEach((s, k) => walk.of('m' + k, { x: s.x, y: s.y, moving: false }, tt, { ...o, heroes: [{ x: -50, y: -50 }] })); if (walk.ahead(h2, tt)) seen2[key]++; };
      for (let q = 0; q < 40; q++) step(to[0] - 14 + q * 0.2, 1000 + q * 50, 'in');
      for (let q = 0; q < 40; q++) step(to[0] - 6 - q * 0.2, 9000 + q * 50, 'out');
      for (let q = 0; q < 40; q++) step(to[0] - 8, 20000 + q * 50, 'still');
      if (seen2.in < 30 || seen2.out || seen2.still) bad.push('PK-AHEAD ' + id + ' pocket ' + i + ': given to the camera ' + JSON.stringify(seen2) + ' of 40 frames each');
      const fighting = life.of('m1', { x: p.pack[1].x, y: p.pack[1].y, moving: false }, t + 50, { ...o, heroes: [h], fights: true });
      if (fighting) bad.push('PK-FIGHT ' + id + ' pocket ' + i + ': one that fights is still drawn at rest: ' + JSON.stringify(fighting));
    });
  }
  if (!seen) bad.push('PK-ROWS no ground has a spread pack');
  return [...new Set(bad)];
}

const L = 'src/hunt-view/pack-life.js', T = 'src/data/world/pack-scenes.js';
const MUTANTS = [
  ['a pocket\'s list lost a row (PK-ROWS)', T, "[['eat', 'e'], ['eat', 'n'], ", "[['eat', 'e'], "],
  ['a pacer walks into the wood (PK-FLOOR)', T, "['pace', 0, -2]", "['pace', -6, 0]"],
  ['a hero beside them wakes nobody (PK-UP)', L, 'const SEES = 3.6', 'const SEES = 0.1'],
  ['the pack is always up (PK-REST)', L, 'const SEES = 3.6', 'const SEES = 900'],
  ['a pacer never comes back to its tile (PK-UP)', L, 'SLIDE = 4', 'SLIDE = 0'],
  ['the camera looks back at a pack it left (PK-AHEAD)', L, ' + (y - hero.y) * vy > 0)', ' + (y - hero.y) * vy > -1e9)'],
  ['one that fights is drawn at rest (PK-FIGHT)', L, 'p.moving || o.fights ? null', 'p.moving ? null'],
];

if (process.argv.includes('--mutate')) {
  let missed = 0;
  for (const [name, file, from, to] of MUTANTS) {
    const id = /\((PK-[A-Z]+)\)/.exec(name)[1], dir = mkdtempSync(join(tmpdir(), 'pack-life-'));
    let got;
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const f = join(dir, file), s = readFileSync(f, 'utf8');
      if (s.split(from).length !== 2) throw new Error(file + ' has ' + (s.split(from).length - 1) + ' copies of the anchor');
      writeFileSync(f, s.replace(from, () => to));
      got = await rules(dir);
    } catch (e) { got = ['HARNESS ' + e.message]; } finally { rmSync(dir, { recursive: true, force: true }); }
    const hit = got.find((b) => b.startsWith(id));
    if (!hit) missed++;
    console.log((hit ? 'caught  ' : 'MISSED  ') + name + ': ' + (hit || got[0] || 'nothing red'));
  }
  console.log('pack-life --mutate: ' + (MUTANTS.length - missed) + '/' + MUTANTS.length + ' caught');
  process.exit(missed ? 1 : 0);
}
const bad = await rules(ROOT);
for (const b of bad) console.error('✗ ' + b);
console.log(bad.length ? 'pack-life: ' + bad.length + ' FAILED' : '✓ pack-life: every spread pack is busy on open floor, and up when the heroes come');
process.exit(bad.length ? 1 : 0);
