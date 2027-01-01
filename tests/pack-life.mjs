#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/pack-life.mjs — A PACK DOES SOMETHING ROUND ITS ROOM BEFORE THE HEROES COME (src/data/grounds/dens.js, src/hunt-view/pack-life.js; Tyler 2026-12-26:
// "they're always standing in a circle of 8 ... lets have them doing something around the maps"), and is where the engine has it when the fight opens.
//
//   node tests/pack-life.mjs            the rules on every ground (pure node)
//   node tests/pack-life.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | A pack at rest - every monster stands on open floor of its own at something, and is up when the heroes come
// ci-run: node tests/pack-life.mjs
// ci-run: node tools/mutant-gate.mjs node tests/pack-life.mjs --mutate
// mutant-anchors: src/hunt-view/pack-life.js src/data/world/pack-scenes.js src/data/grounds/dens.js src/data/grounds/shape.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
//   PK-DOES   every open ground but the Cellar is spread (one not open yet may wait for the art it opens with), and every monster of every pack has something the page can draw, row for row with its tile
//   PK-FLOOR  a place and a pacer's way are open floor inside the room, no two of a pack on one tile, a straight clear run to the open ground they fight on,
//             and all of it inside one Challenge from there
//   PK-LOOSE  no pack rests in a ring: six or more of eight stand off the tiles round the pull tile, in three or more directions
//   PK-ENGINE the engine stands each pack on those tiles, at three pack sizes
//   PK-BOSS   a boss stands north of the ground he is fought on
//   PK-REST   with nobody near, each is drawn at its place, at something; a pacer never leaves its way, and none lies as a dead one does
//   PK-WAKE   a hero comes in, from each side: every one is up and turned to him before he is as near as the engine pulls, and none moves faster than a run
//   PK-PAIR   one of a pair whose other the pull did not bring only watches
//   PK-FIGHT  one that fights or walks is the engine's: what a pacer was off its tile closes within 1.3 seconds, and the rest of its pack is up
//   PK-PASS   heroes who only pass: the pack is back at what it was doing
//   PK-ONCE   the ground's floor is worked out once a hunt, never once a monster a frame (it was a tenth of a hunt's script, 2026-12-31)
//   PK-AHEAD  walking to a pack at rest the camera is given that pack; walking away, standing, or with it up, none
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
const DOES = new Set(['lie', 'graze', 'talk', 'spar', 'work', 'pace', 'watch', 'root']);
const SIDES = new Set(['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']);
const AWAY = [{ x: -50, y: -50 }];
/* the floor's own reading of a straight way, apart from the module's: a corner touched to a twentieth of a tile is no wall */
function clearRun(open, x, y, dx, dy) {
  for (let q = 0; q <= 40; q++) {
    const px = x + (dx * q) / 40, py = y + (dy * q) / 40;
    if ([-0.05, 0.05].every((a) => [-0.05, 0.05].every((b) => !open(Math.round(px + a), Math.round(py + b))))) return false;
  }
  return true;
}
const FASTEST = 6;   // tiles a second a monster is ever drawn moving

async function rules(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const { createPackLife, placesOf } = await imp('src/hunt-view/pack-life.js');
  const { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
  const { HUNT_TUNING } = await imp('src/data/hunt-tuning.js');
  const { CHALLENGE } = await imp('src/data/hunt-roles.js');
  const { MONSTERS } = await imp('src/data/monsters.js');
  const { scenesOf } = await imp('src/data/world/pack-scenes.js');
  const { huntGroundOf } = await imp('src/core/hunt-ground.js');
  const { newHuntWorld } = await imp('src/core/hunt-spawn.js');
  const { los } = await imp('src/core/hunt/grid.js');
  const { OPEN_HUNTS } = await imp('src/data/hunts.js');
  const bad = [], opened = new Set(OPEN_HUNTS.map((h) => h.id));
  let packs = 0;
  for (const [id, g] of Object.entries(HUNT_GROUNDS)) {
    if (g.rooms === true) { if (g.pockets.some((pk) => pk.spread) || placesOf(g.hunt).some(Boolean)) bad.push('PK-DOES ' + id + ' walks its rooms in order: its packs stay where they stand'); continue; }
    if (!opened.has(id) && !g.pockets.some((pk) => pk.spread)) continue;
    const places = placesOf(g.hunt), grid = huntGroundOf(g.hunt).grid, open = (x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h && grid.walk[y * grid.w + x] === 1;
    /* PK-ENGINE: where the engine itself stands each pack, at every size a hunt draws one */
    for (const n of [3, 5, 8]) {
      const stood = newHuntWorld(g, grid, [{ role: 'tank', maxHp: 200, acc: 1000, maxHit: 12, def: 0 }], { density: n }).units.filter((u) => u.side === 'mon');
      places.forEach((pl, i) => pl && stood.filter((u) => u.pocket === i).forEach((u, k) => {
        const s = pl.spots[k];
        if (!s || s.x !== u.x || s.y !== u.y) bad.push('PK-ENGINE ' + id + ' pocket ' + i + ' at ' + n + ': the engine stands ' + u.kind + ' on ' + u.x + ',' + u.y + ', the page thinks ' + JSON.stringify(s));
      }));
    }
    g.pockets.forEach((pk, i) => {
      const pl = places[i], pack = pk.pack, at = id + ' pocket ' + i, said = pk.spread && id === g.map ? (scenesOf(g.map)[i] || []).length : 8;
      if (!pk.spread || !pl || said !== pack.length) { bad.push('PK-DOES ' + at + ': ' + (pl ? said + ' rows for ' + pack.length : 'its pack stands in the ring')); return; }
      packs++;
      const { spots, mid } = pl, [x0, y0, x1, y1] = pk.room;
      spots.forEach((s, k) => {
        const me = at + ' ' + pack[k].monster + ' (' + k + ') at ' + s.x + ',' + s.y;
        if (!DOES.has(s.what) || (s.what === 'pace' ? !(Math.hypot(s.dx, s.dy) >= 1) : !SIDES.has(s.dir))) bad.push('PK-DOES ' + me + ' does ' + JSON.stringify(s));
        if ((s.what === 'spar' || s.what === 'talk') && s.mate < 0) bad.push('PK-DOES ' + me + ' has nobody to ' + s.what + ' with');
        for (const [x, y] of [[s.x, s.y], [s.x + s.dx, s.y + s.dy]]) {
          if (!open(x, y) || x < x0 || x > x1 || y < y0 || y > y1) bad.push('PK-FLOOR ' + me + ' is on no floor of its room at ' + x + ',' + y);
          if (!clearRun(open, x, y, mid.x - x, mid.y - y)) bad.push('PK-FLOOR ' + me + ' has no clear run to ' + mid.x + ',' + mid.y);
        }
        if (s.what === 'pace' && !clearRun(open, s.x, s.y, s.dx, s.dy)) bad.push('PK-FLOOR ' + me + ' paces through a wall');
        if (Math.max(Math.abs(s.x - mid.x), Math.abs(s.y - mid.y)) > CHALLENGE.radius) bad.push('PK-FLOOR ' + me + ' is out of a Challenge\'s reach');
        for (let o = k + 1; o < spots.length; o++) if (spots[o].x === s.x && spots[o].y === s.y) bad.push('PK-FLOOR ' + me + ' rests on its ' + o);
        if (MONSTERS[pack[k].monster].boss && s.y >= mid.y) bad.push('PK-BOSS ' + me + ' stands south of ' + mid.x + ',' + mid.y);
      });
      const loose = spots.filter((s) => Math.max(Math.abs(s.x - mid.x), Math.abs(s.y - mid.y)) > 1), ways = new Set(loose.map((s) => Math.round((Math.atan2(s.y - mid.y, s.x - mid.x) * 3) / Math.PI)));
      if (loose.length < 6 || ways.size < 3) bad.push('PK-LOOSE ' + at + ': ' + loose.length + ' off the ring, in ' + ways.size + ' directions');
      const o = { huntId: g.hunt, clips: CLIPS, frames, fights: false };
      const draw = (life, t, heroes, more, some = pack) => some.map((s, k) => life.of('m' + k, { x: s.x, y: s.y, moving: false }, t, { ...o, ...more, heroes }));
      const off = (d, s) => Math.hypot(d.dx, d.dy) > (s.what === 'pace' ? Math.hypot(s.dx, s.dy) : 0) + 1e-6;
      if (bad.some((b) => b.startsWith('PK-ENGINE ' + at + ' '))) return;   // the page draws nothing of a pack it looks for elsewhere
      /* at rest */
      let life = createPackLife(), t = 100000;
      for (; t < 112000; t += 100) draw(life, t, AWAY).forEach((d, k) => {
        const s = spots[k], who = at + ': its ' + k + ' (' + pack[k].monster + ')';
        if (!d || !d.anim) { bad.push('PK-REST ' + who + ' does nothing'); return; }
        if (d.anim === 'death' && d.frame >= frames('death', s.dir) - 1) bad.push('PK-REST ' + who + ' lies as a dead one does');
        if (s.what === 'lie' && s.dir !== 'e' && s.dir !== 'w') bad.push('PK-REST ' + who + ' sprawls, facing ' + s.dir);
        if (off(d, s)) bad.push('PK-REST ' + who + ' is drawn off its place');
      });
      const odd = spots.findIndex((s) => s.mate >= 0);
      if (odd >= 0) for (let q = 0; q < 90; q++, t += 100) if (life.of('m' + odd, { x: pack[odd].x, y: pack[odd].y, moving: false }, t, { ...o, heroes: AWAY }).anim === 'attack' && q > 5) { bad.push('PK-PAIR ' + at + ': its ' + odd + ' spars with nobody'); break; }
      /* a hero walks in from each side the map lets him, slow and fast */
      for (const pace of [2.4, 4.2]) for (const [wx, wy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        life = createPackLife(); t = 200000;
        let was = null, d = 16, h = null, seenMs = 0;   // how long he has been in the sight of one of it, 4.5 tiles off or less
        const seen = () => pack.some((s) => Math.max(Math.abs(s.x - h.x), Math.abs(s.y - h.y)) <= HUNT_TUNING.packNotice && los(grid, { x: Math.round(h.x), y: Math.round(h.y) }, s));
        for (; d > 0; d -= pace * 0.05, t += 50) {
          h = { x: mid.x + wx * d, y: mid.y + wy * d };
          const now = draw(life, t, [h]);
          if (was) now.forEach((r, k) => { const step = Math.hypot(r.dx - was[k].dx, r.dy - was[k].dy); if (step > FASTEST * 0.05 + 1e-6) bad.push('PK-WAKE ' + at + ': its ' + k + ' jumps ' + step.toFixed(2) + ' tiles in a frame'); });
          was = now;
          if (pack.some((s) => Math.hypot(s.x - h.x, s.y - h.y) <= 4.5 && los(grid, { x: Math.round(h.x), y: Math.round(h.y) }, s))) seenMs += 50;
          if (seen()) break;
        }
        if (was && open(Math.round(h.x), Math.round(h.y))) was.forEach((r, k) => { if (r.anim === 'death' && spots[k].what === 'lie' && seenMs > 700) bad.push('PK-WAKE ' + at + ': its ' + k + ' still lies as the pull comes at it'); });
        for (let q = 0; q < 40; q++, t += 50) was = draw(life, t, [h]);
        if (seen()) was.forEach((r, k) => { if (r.anim || r.dx || r.dy || r.hx === undefined) bad.push('PK-WAKE ' + at + ': two seconds after its ' + k + ' (' + spots[k].what + ') could see him it is ' + JSON.stringify(r)); });
        /* and on past it */
        if (pace < 3 && wx === 1) {
          for (let q = 0; q < 200; q++, t += 50) draw(life, t, AWAY);
          draw(life, t, AWAY).forEach((r, k) => { if (!r.anim || off(r, spots[k])) bad.push('PK-PASS ' + at + ': its ' + k + ' never went back'); });
        }
      }
      /* pulled from afar: the engine has them from that instant, and the last of them, not yet off, is up */
      life = createPackLife(); t = 300000;
      for (let q = 0; q < 100; q++, t += 50) draw(life, t, AWAY);
      for (let q = 0; q < 26; q++, t += 50) { draw(life, t, AWAY, { fights: true }, pack.slice(0, 7)); life.of('m7', { x: pack[7].x, y: pack[7].y, moving: false }, t, { ...o, heroes: AWAY }); }
      if (draw(life, t, AWAY, { fights: true }, pack.slice(0, 7)).some((r) => r !== null)) bad.push('PK-FIGHT ' + at + ': 1.3 seconds into the fight one is still drawn off its tile');
      const last = life.of('m7', { x: pack[7].x, y: pack[7].y, moving: false }, t, { ...o, heroes: AWAY });
      if (last.anim) bad.push('PK-FIGHT ' + at + ': its last goes on with its ' + spots[7].what + ' while the rest fight');
      /* the camera */
      if (i === 0) {
        const look = createPackLife(), n = { in: 0, out: 0, still: 0 };
        const step = (x, tt, key) => { draw(look, tt, AWAY); if (look.ahead({ x, y: mid.y }, tt)) n[key]++; };
        for (let q = 0; q < 40; q++) step(mid.x - 14 + q * 0.2, 1000 + q * 50, 'in');
        for (let q = 0; q < 40; q++) step(mid.x - 6 - q * 0.2, 9000 + q * 50, 'out');
        for (let q = 0; q < 40; q++) step(mid.x - 8, 20000 + q * 50, 'still');
        if (n.in < 30 || n.out > 0 || n.still) bad.push('PK-AHEAD ' + at + ': given to the camera ' + JSON.stringify(n) + ' of 40 frames each');
      }
    });
  }
  const src = readFileSync(join(root, 'src/hunt-view/pack-life.js'), 'utf8'), reads = src.split('huntGroundOf(').length - 1;
  if (reads !== 1 || !src.slice(src.indexOf('const read = '), src.indexOf('PL1, asked once')).includes('huntGroundOf(')) bad.push('PK-ONCE the ground is worked out in ' + reads + ' places, or outside the one read a hunt');
  if (packs < 100) bad.push('PK-DOES only ' + packs + ' packs were read');
  return [...new Set(bad)];
}

const L = 'src/hunt-view/pack-life.js', D = 'src/data/grounds/dens.js', T = 'src/data/world/pack-scenes.js', S = 'src/data/grounds/shape.js';
const MUTANTS = [
  ['the floor is worked out for every monster every frame (PK-ONCE)', L, 'const { spots } = places[p], live', 'const { spots } = places[p], { grid } = huntGroundOf(hunt), live'],
  ['a pocket lost what one of its pack does (PK-DOES)', T, "'spar e, spar w, lie w, pace 0 -2,", "'spar e, spar w, lie w,"],
  ['a ground keeps its rings (PK-DOES)', D, '  wickstead:', '  wickstead_was:'],
  ['one stands in the wood (PK-FLOOR)', D, "meadowbrook_thicket: '93", "meadowbrook_thicket: '00"],
  ['every pack stands by its pull tile (PK-LOOSE)', S, 'x: pk.room[0] + parseInt(row[2 * i], 36), y: pk.room[1] + parseInt(row[2 * i + 1], 36)', 'x: s.x, y: s.y'],
  ['the page has another tile (PK-ENGINE)', L, 'spots = pk.pack.map((s, i) => ({ x: s.x,', 'spots = pk.pack.map((s, i) => ({ x: s.x + 1,'],
  ['the Rat King stands at the south wall (PK-BOSS)', D, ' 1358652c', ' 1b58652c'],
  ['one asleep lies as a dead one does (PK-REST)', L, 'low = falls - 3', 'low = falls - 2'],
  ['nobody sees them come (PK-WAKE)', L, 'SEES = 4.6', 'SEES = 0.1'],
  ['they pop back to their tiles (PK-WAKE)', L, 'BACK = 3,', 'BACK = 40,'],
  ['one of a pair spars with nobody (PK-PAIR)', L, "alone ? { ...spot, what: 'watch' } : spot", 'spot'],
  ['a fighter is drawn at rest (PK-FIGHT)', L, 'p.moving || o.fights ? null', 'p.moving ? null'],
  ['the rest sleep through the pull (PK-FIGHT)', L, 'packs.get(was.p).roused = now', 'packs.get(was.p).roused = -Infinity'],
  ['heroes who pass leave it up for good (PK-PASS)', L, 'ROUSED_MS) || heroes', 'ROUSED_MS) || (live && had.near) || heroes'],
  ['the camera looks back at a pack it left (PK-AHEAD)', L, '(mid.y - hero.y) * vy > 0)', '(mid.y - hero.y) * vy > -1e9)'],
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
for (const b of bad.slice(0, 40)) console.error('✗ ' + b);
console.log(bad.length ? 'pack-life: ' + bad.length + ' FAILED' : '✓ pack-life: every pack stands round its room on open floor, at something, and is up when the heroes come');
process.exit(bad.length ? 1 : 0);
