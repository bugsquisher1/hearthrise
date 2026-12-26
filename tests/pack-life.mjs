#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/pack-life.mjs — A PACK DOES SOMETHING BEFORE THE HEROES COME (src/hunt-view/pack-life.js, pack-spots.js; Tyler 2026-12-26: "they're always
// standing in a circle of 8 ... lets have them doing something around the maps"), and is where the engine has it when the fight opens.
//
//   node tests/pack-life.mjs            the rules on every ground (pure node)
//   node tests/pack-life.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | A pack at rest - every monster has a place and something to do on open floor, and all of it is home when the fight opens
// ci-run: node tests/pack-life.mjs
// ci-run: node tools/mutant-gate.mjs node tests/pack-life.mjs --mutate
// mutant-anchors: src/hunt-view/pack-life.js src/hunt-view/pack-spots.js src/data/world/pack-scenes.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
//   PK-DOES   every monster a ground stands has something the page can draw, and every hand-placed list (PLACED) matches its ground row for row
//   PK-FLOOR  a place, a pacer's way and the straight run home are open floor, no two of a pack nearer than a tile, no run over 6.2 tiles
//   PK-LOOSE  no pack rests in its ring: five or more of a pack of eight stand off the ring's tiles, in three or more directions
//   PK-ENGINE the tiles a pack runs home to are the ones the engine stands it on, at three pack sizes
//   PK-REST   with nobody near, each is drawn at its place, at something; a pacer never leaves its way, and none lies as a dead one does
//   PK-HOME   heroes walk in at a walk, or fast: when the leader stands where a fight opens every one is on its own tile, up, turned to him, and none
//             moved further in a frame than a run
//   PK-FIGHT  one that fights, or whose tile the engine changed, is the engine's: its run closes within 1.3 seconds and never starts again
//   PK-PASS   heroes who only pass: the pack is back at its places, on foot
//   PK-AHEAD  walking to a pack at rest the camera is given that pack; walking away, standing, or with it up, none
//   PK-STAY   the Cellar's rooms and a lone boss rest where they stand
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
const AWAY = [{ x: -50, y: -50 }];
/* the floor's own reading of a straight way, apart from the module's: a corner touched to a twentieth of a tile is no wall */
function clearRun(open, x, y, dx, dy) {
  for (let q = 0; q <= 40; q++) {
    const px = x + (dx * q) / 40, py = y + (dy * q) / 40;
    if ([-0.05, 0.05].every((a) => [-0.05, 0.05].every((b) => !open(Math.round(px + a), Math.round(py + b))))) return false;
  }
  return true;
}
const mean = (list, k) => list.reduce((n, s) => n + s[k], 0) / list.length;
const FASTEST = 6;   // tiles a second a monster is ever drawn moving

async function rules(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  const { createPackLife, placesOf } = await imp('src/hunt-view/pack-life.js');
  const { HUNT_GROUNDS } = await imp('src/data/hunt-grounds.js');
  const { MONSTERS } = await imp('src/data/monsters.js');
  const { PLACED, MANNERS, CLASS_MANNERS } = await imp('src/data/world/pack-scenes.js');
  const { huntGroundOf } = await imp('src/core/hunt-ground.js');
  const { newHuntWorld } = await imp('src/core/hunt-spawn.js');
  const bad = [];
  for (const [id, l] of Object.entries({ ...MANNERS, ...CLASS_MANNERS })) for (const w of l) if (!DOES.has(w)) bad.push('PK-DOES ' + id + ' does "' + w + '"');
  for (const id of Object.keys(MANNERS)) if (!MONSTERS[id]) bad.push('PK-DOES ' + id + ' is no monster');
  let packs = 0;
  for (const [id, g] of Object.entries(HUNT_GROUNDS)) {
    const places = placesOf(g.hunt), grid = huntGroundOf(g.hunt).grid, open = (x, y) => x >= 0 && y >= 0 && x < grid.w && y < grid.h && grid.walk[y * grid.w + x] === 1;
    if (g.rooms === true) { if (places.length) bad.push('PK-STAY ' + id + ' draws its packs away from their rooms'); continue; }
    const own = PLACED[g.map];
    if (own && own.length !== g.pockets.length) bad.push('PK-DOES ' + id + ': ' + own.length + ' lists for ' + g.pockets.length + ' pockets');
    /* PK-ENGINE: where the engine itself stands each pack, at every size a hunt draws one */
    for (const n of [3, 5, 8]) {
      const stood = newHuntWorld(g, grid, [{ role: 'tank', maxHp: 200, acc: 1000, maxHit: 12, def: 0 }], { density: n }).units.filter((u) => u.side === 'mon');
      places.forEach((pl, i) => pl && stood.filter((u) => u.pocket === i).forEach((u, k) => {
        const h = pl.pack[k];
        if (!h || h.x !== u.x || h.y !== u.y || h.monster !== u.kind) bad.push('PK-ENGINE ' + id + ' pocket ' + i + ' at ' + n + ': the engine stands ' + u.kind + ' on ' + u.x + ',' + u.y + ', the page thinks ' + JSON.stringify(h));
      }));
    }
    g.pockets.forEach((pk, i) => {
      const pl = places[i], pack = pl ? pl.pack : pk.spawns, at = id + ' pocket ' + i;
      if (pack.length < 2) { if (pl) bad.push('PK-STAY ' + at + ': a lone monster is moved'); return; }
      if (!pl || pl.spots.length !== pack.length) { bad.push('PK-DOES ' + at + ': ' + (pl ? pl.spots.length : 'no') + ' places for ' + pack.length); return; }
      packs++;
      const { spots, mid } = pl;
      for (const s of pack) if (!MANNERS[s.monster] && !CLASS_MANNERS[(MONSTERS[s.monster] || {}).className]) bad.push('PK-DOES ' + at + ': nothing for ' + s.monster);
      spots.forEach((s, k) => {
        const h = pack[k], me = at + ' ' + h.monster + ' (' + k + ') at ' + s.x + ',' + s.y;
        if (!DOES.has(s.what)) bad.push('PK-DOES ' + me + ' does "' + s.what + '"');
        if (!clearRun(open, h.x, h.y, s.x - h.x, s.y - h.y)) bad.push('PK-FLOOR ' + me + ' has no clear run home to ' + h.x + ',' + h.y);
        if (Math.hypot(s.x - h.x, s.y - h.y) > 6.2) bad.push('PK-FLOOR ' + me + ' rests too far from home');
        if (s.what === 'pace' && !clearRun(open, s.x, s.y, s.dx, s.dy)) bad.push('PK-FLOOR ' + me + ' paces through a wall');
        if (s.what === 'pace' && !clearRun(open, h.x, h.y, s.x + s.dx - h.x, s.y + s.dy - h.y)) bad.push('PK-FLOOR ' + me + ' has no clear run home from its way\'s end');
        for (let o = k + 1; o < spots.length; o++) if (Math.hypot(spots[o].x - s.x, spots[o].y - s.y) < 1) bad.push('PK-FLOOR ' + me + ' rests on its ' + o);
      });
      if (pack.length === 8) {
        const loose = spots.filter((s) => Math.max(Math.abs(s.x - mid.x), Math.abs(s.y - mid.y)) > 1), ways = new Set(loose.map((s) => Math.round((Math.atan2(s.y - mid.y, s.x - mid.x) * 3) / Math.PI)));
        if (loose.length < 5 || ways.size < 3) bad.push('PK-LOOSE ' + at + ': ' + loose.length + ' off the ring, in ' + ways.size + ' directions');
      }
      const o = { huntId: g.hunt, clips: CLIPS, frames, fights: false };
      const draw = (life, t, heroes, more) => pack.map((s, k) => life.of('m' + k, { x: s.x, y: s.y, moving: false }, t, { ...o, ...more, heroes }));
      /* at rest */
      let life = createPackLife(), t = 100000;
      for (; t < 112000; t += 100) draw(life, t, AWAY).forEach((d, k) => {
        const s = spots[k], h = pack[k];
        if (!d || !d.anim) { bad.push('PK-REST ' + at + ': its ' + k + ' does nothing'); return; }
        if (d.anim === 'death' && d.frame >= frames('death', s.dir) - 1) bad.push('PK-REST ' + at + ': its ' + k + ' (' + h.monster + ') lies as a dead one does');
        if (s.what === 'lie' && s.dir !== 'e' && s.dir !== 'w') bad.push('PK-REST ' + at + ': its ' + k + ' (' + h.monster + ') sprawls, facing ' + s.dir);
        if (Math.hypot(d.dx - (s.x - h.x), d.dy - (s.y - h.y)) > (s.what === 'pace' ? Math.hypot(s.dx, s.dy) : 0) + 1e-6) bad.push('PK-REST ' + at + ': its ' + k + ' is drawn off its place');
      });
      /* a hero walks in from each side the map lets him, slow and fast */
      for (const pace of [2.4, 3.2, 4.2]) for (const [wx, wy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        life = createPackLife(); t = 200000;
        let was = null, d = 14;
        for (; d > 2.4; d -= pace * 0.05, t += 50) {
          const now = draw(life, t, [{ x: mid.x + wx * d, y: mid.y + wy * d }]);
          if (was) now.forEach((r, k) => { const step = Math.hypot(r.dx - was[k].dx, r.dy - was[k].dy); if (step > FASTEST * 0.05 + 1e-6) bad.push('PK-HOME ' + at + ': its ' + k + ' jumps ' + step.toFixed(2) + ' tiles in a frame'); });
          was = now;
        }
        const h = { x: mid.x + wx * 2.2, y: mid.y + wy * 2.2 };
        draw(life, t, [h]).forEach((r, k) => { if (!r || r.anim || Math.hypot(r.dx, r.dy) > 0.9 || r.hx === undefined) bad.push('PK-HOME ' + at + ' at ' + pace + ' tiles a second: as the fight opens its ' + k + ' (' + spots[k].what + ') is ' + JSON.stringify(r)); });
        /* and on past it */
        if (pace === 3.2 && wx === 1) {
          for (let q = 0; q < 200; q++, t += 50) draw(life, t, AWAY);
          draw(life, t, AWAY).forEach((r, k) => { const s = spots[k], away = Math.hypot(r.dx - (s.x - pack[k].x), r.dy - (s.y - pack[k].y)); if (away > (s.what === 'pace' ? Math.hypot(s.dx, s.dy) : 0) + 1e-6) bad.push('PK-PASS ' + at + ': its ' + k + ' never went back'); });
        }
      }
      /* pulled from afar: the engine has them from that instant */
      life = createPackLife(); t = 300000;
      for (let q = 0; q < 5; q++, t += 50) draw(life, t, AWAY);
      for (let q = 0; q < 26; q++, t += 50) draw(life, t, AWAY, { fights: true });
      if (draw(life, t, AWAY, { fights: true }).some((r) => r !== null)) bad.push('PK-FIGHT ' + at + ': 1.3 seconds into the fight one is still drawn off its tile');
      /* at its waiting place, struck at, and then left to stand there: it goes on home, never back to where it waited (PK-FIGHT) */
      life = createPackLife(); t = 400000;
      for (let q = 0; q < 5; q++, t += 50) draw(life, t, AWAY);
      const [mx, my] = [mean(pack, 'x'), mean(pack, 'y')], by = [{ x: mx, y: my }];
      for (let q = 0; q < 60; q++, t += 50) draw(life, t, by);
      for (let q = 0; q < 3; q++, t += 50) draw(life, t, by, { fights: true });
      let was = draw(life, t, by, { fights: true });
      for (let q = 0; q < 26; q++) {
        t += 50; const r = draw(life, t, by);
        if (r.some((d, k) => Math.hypot((d ? d.dx : 0) - (was[k] ? was[k].dx : 0), (d ? d.dy : 0) - (was[k] ? was[k].dy : 0)) > (FASTEST * 50) / 1000 + 0.01)) { bad.push('PK-FIGHT ' + at + ': one that has struck jumps as it stops'); break; }
        was = r;
      }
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
  if (packs < 100) bad.push('PK-DOES only ' + packs + ' packs were read');
  return [...new Set(bad)];
}

const L = 'src/hunt-view/pack-life.js', S = 'src/hunt-view/pack-spots.js', T = 'src/data/world/pack-scenes.js';
const MUTANTS = [
  ['a hand-placed pocket lost a row (PK-DOES)', T, "[[19, 3, 'graze', 'e'], ", '['],
  ['places are found in the walls (PK-FLOOR)', S, 'if (!open(Math.round(', 'if (dx > 99 && !open(Math.round('],
  ['the page guesses where a pack\'s spare monsters stand (PK-ENGINE)', L, 'on.add(x + \',\' + y);', ''],
  ['the pack keeps its ring (PK-LOOSE)', S, 'd >= NEAR && d <= FAR', 'd >= 0.9 && d <= 1.5'],
  ['one asleep lies as a dead one does (PK-REST)', L, 'low = falls - 3', 'low = falls - 2'],
  ['the pack is always up (PK-REST)', L, 'NOTICE = 8.6', 'NOTICE = 900'],
  ['nobody sees them come (PK-HOME)', L, 'CLOSE = 3.6, NOTICE = 8.6', 'CLOSE = 0.1, NOTICE = 0.1'],
  ['they pop home (PK-HOME)', L, 'RUN = 5.8', 'RUN = 40'],
  ['one that has struck goes back to where it waited (PK-FIGHT)', L, 'was.met && pack.near', 'false'],
  ['a fighter is drawn at rest (PK-FIGHT)', L, 'p.moving || o.fights ? null', 'p.moving ? null'],
  ['heroes who pass leave it up for good (PK-PASS)', L, 'had.near ? far <= LEAVE', 'had.near ? true'],
  ['the camera looks back at a pack it left (PK-AHEAD)', L, '(mid.y - hero.y) * vy > 0)', '(mid.y - hero.y) * vy > -1e9)'],
  ['the Cellar\'s rooms are drawn anew (PK-STAY)', L, 'at.ground.rooms === true ? []', 'false ? []'],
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
console.log(bad.length ? 'pack-life: ' + bad.length + ' FAILED' : '✓ pack-life: every pack has places and something to do on open floor, and is home when the fight opens');
process.exit(bad.length ? 1 : 0);
