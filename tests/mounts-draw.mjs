#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/mounts-draw.mjs — A HERO RIDES IN TOWN WHILE IT WALKS, AND NOWHERE ELSE (owner, 2026-12-14: town only, only while moving, never on
//   the battlefield; src/world/core/riding.js, src/world/core/compose.js, src/world/worn-sets.js ride).
//
//   node tests/mounts-draw.mjs            the guard
//   node tests/mounts-draw.mjs --mutate   the proof: each defect planted in a copy of the tree's modules must turn its own rule red
//
// ci-step: client-guards | Town mounts - ridden in town while walking, on foot standing, at home and in every hunt
// ci-run: node tests/mounts-draw.mjs
// ci-run: node tools/mutant-gate.mjs node tests/mounts-draw.mjs --mutate
// ci-run: node tools/world-art/import-mounts-2026-12-22.mjs --check
//
//   MD-RIDE   your hero, a walker and a party follower each ride the mount they are given while they walk: animal, hero, animal's head
//   MD-STOP   the frame it stops, and on a step of one tile, the hero is on foot
//   MD-ONE    a party follower gets on with its lead and off when it stops, once each, turns and all
//   MD-TOWN   on a hunt's or a home's map a unit that says it rides composes to exactly the list it composes to on foot
//   MD-ART    every mount of src/data/mounts.js has its two sprites in the mount set, a seat for all eight facings and every walk frame, and
//             no pixel under its feet; the set lists exactly its manifest
//   MD-LAZY   the mount set is asked for with the first rider only, and the hero walks until it lands and when it never does
//   MD-CUT    the backend draws a seated hero, its dye and its glow in two pieces that leave the cut rows out
// Exit: 0 green · 1 a rule broken or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FACINGS8 = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
const manifest = (set) => openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));

/** The rules, over the modules under `base`. Returns the broken ones. */
async function run(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const [{ composeFrame }, { createBook }, walk, town, follow, { createWornSets }, sets, mounts, { RIDER_CUT }, { createSteer }] = await Promise.all([
    imp('src/world/core/compose.js'), imp('src/world/core/book.js'), imp('src/world/walk-scene.js'), imp('src/world/town-scene.js'), imp('src/world/party-follow.js'),
    imp('src/world/worn-sets.js'), imp('src/data/world/atlas-sets.js'), imp('src/data/mounts.js'), imp('src/world/core/riding.js'), imp('src/world/steer-local.js')]);
  const bad = [];
  const ok = (rule, cond, msg) => { if (!cond) bad.push(rule + '  ' + msg); };
  const book = createBook({ heroes: manifest('heroes'), farheroes: manifest('farheroes'), mounts: manifest('mounts') });
  const mapOf = (kind) => ({ id: 'probe', kind, T: 32, w: 30, h: 30, start: [5, 5], ground: new Array(900).fill('grass'), groundTerrain: null, mask: new Uint8Array(900), objects: [], buildings: [], lights: [], exits: [] });
  const view = { ox: 0, oy: 0, w: 960, h: 960 };
  const compose = (kind, hero, units = []) => composeFrame(mapOf(kind), book, { hero, units, t: 0 }, view, { materials: { grass: {} } }, 32);
  const drawn = (list) => list.sprites.filter((d) => d.kind === 'unit').map((d) => d.id).join(' ');
  const [A, B] = mounts.MOUNTS.map((m) => m.id);
  const TRIO = (outfit, mount) => `mount_${mount} ${outfit} mount_${mount}_front`;

  /* MD-RIDE, MD-STOP: the real scenes, stepped */
  const T0 = 1000, at = (tiles) => T0 + (1000 * tiles) / 3.2;
  const scene = (map, mount) => walk.createWalkScene(map, { sprites: book.sprites, openClasses: [], maps: {}, heroSprite: () => 'outfit_knight', heroMount: () => mount });
  const env = { kind: 'town', walkers: [] };
  const s = scene(mapOf('town'), A);
  s.frame(env, T0);
  s.goTo([5, 9], T0);
  let f = s.frame(env, at(2.5));
  ok('MD-RIDE', drawn(compose('town', f.hero)) === TRIO('outfit_knight', A), 'your hero walking south draws ' + drawn(compose('town', f.hero)));
  f = s.frame(env, at(4.01));
  ok('MD-STOP', f.hero.anim === 'idle' && drawn(compose('town', f.hero)) === 'outfit_knight', 'your hero arrived draws ' + drawn(compose('town', f.hero)));
  const one = scene(mapOf('town'), A);
  one.frame(env, T0); one.goTo([5, 6], T0);
  ok('MD-STOP', drawn(compose('town', one.frame(env, at(0.5)).hero)) === 'outfit_knight', 'a one-tile step mounts up');
  const none = scene(mapOf('town'), null);
  none.frame(env, T0); none.goTo([5, 9], T0);
  ok('MD-RIDE', drawn(compose('town', none.frame(env, at(2.5)).hero)) === 'outfit_knight', 'a hero with no mount rides');

  const walker = { id: 'u', slot: 0, name: 'Peer', role: 'tank', outfit: null, x: 8, y: 8, gx: 8, gy: 8, dir: 's', mount: B };
  const cast = town.createTownCast(mapOf('town'), { sprites: book.sprites });
  const still = cast.frame([walker], T0);
  ok('MD-STOP', !still[0].ride, 'a walker standing still rides');
  cast.frame([{ ...walker, gx: 13 }], T0 + 10);
  const peer = cast.frame([{ ...walker, gx: 13 }], at(2.5));
  ok('MD-RIDE', drawn(compose('town', null, peer)) === `mount_${B} ${peer[0].id}`, 'a walker going east draws ' + drawn(compose('town', null, peer)));

  const pf = follow.createPartyFollow(), body = [{ key: 'a:1', id: 'outfit_knight', mount: B }];
  const map = mapOf('town');
  pf.frame(map, { x: 10, y: 10, dir: 's' }, body, book.sprites, T0);
  pf.frame(map, { x: 10, y: 14, dir: 's' }, body, book.sprites, T0 + 10);
  const f1 = pf.frame(map, { x: 10, y: 14, dir: 's' }, body, book.sprites, at(2.5));
  ok('MD-RIDE', drawn(compose('town', null, f1)) === TRIO('outfit_knight', B), 'a party follower walking draws ' + drawn(compose('town', null, f1)));
  /* the party mounts and dismounts as one: over a walk with a turn, a follower gets on once and off once */
  const pt = follow.createPartyFollow(), lead = createSteer(map, [10, 10]), three = ['a:1', 'a:2', 'a:3'].map((key) => ({ key, id: 'outfit_knight', mount: B }));
  const turns = [0, 0, 0], was = [false, false, false], goals = [[15, 12], [15, 18]];
  let dir = 's', now = T0;
  for (let i = 0; i < 700; i++, now += 16) {
    let l = lead.step(now);
    if (!l.moving && goals.length && i > 5) { lead.walkTo(goals.shift(), now, false); l = lead.step(now); }
    if (l.moving) dir = l.dir;
    pt.frame(map, { x: l.x, y: l.y, dir, riding: l.moving && l.far }, three, book.sprites, now).forEach((u, k) => { if (!!u.ride !== was[k]) { was[k] = !was[k]; turns[k]++; } });
  }
  ok('MD-ONE', turns.join() === '2,2,2' && !was.includes(true), 'over one walk with a turn the followers got on or off ' + turns.join() + ' times, want 2 each');
  const home = mapOf('home'), ph = follow.createPartyFollow();
  ph.frame(home, { x: 10, y: 10, dir: 's' }, body, book.sprites, T0); ph.frame(home, { x: 10, y: 14, dir: 's' }, body, book.sprites, T0 + 10);
  ok('MD-TOWN', !ph.frame(home, { x: 10, y: 14, dir: 's' }, body, book.sprites, at(2.5))[0].ride, 'a follower at home rides');
  const hs = scene(home, A);
  hs.frame({ kind: 'home' }, T0); hs.goTo([5, 9], T0);
  ok('MD-TOWN', !hs.frame({ kind: 'home' }, at(2.5)).hero.ride, 'your hero at home rides');

  /* MD-TOWN: the draw list itself */
  const unit = { id: 'outfit_knight', x: 6, y: 6, dir: 'e', anim: 'walk', age: 120, bar: 1, plate: { text: 'P', kind: 'peer' } }, riding = { ...unit, ride: { id: 'mount_' + A, walked: 2 } };
  for (const kind of ['hunt', 'home']) for (const [h, u] of [[riding, []], [null, [riding]]]) {
    const foot = (o) => (o ? unit : null);
    ok('MD-TOWN', JSON.stringify(compose(kind, h, u)) === JSON.stringify(compose(kind, foot(h), u.map(foot))), 'on a ' + kind + ' map a unit that says it rides is not drawn as it is on foot');
  }

  /* MD-ART */
  const built = manifest('mounts');
  ok('MD-ART', JSON.stringify([...sets.MOUNT_SETS.mounts].sort()) === JSON.stringify(Object.keys(built.sprites).sort()), 'MOUNT_SETS does not list the built set');
  for (const { id } of mounts.MOUNTS) {
    const w = built.sprites['mount_' + id];
    for (const d of FACINGS8) {
      const n = w && w.anims.walk.dirs[d] ? w.anims.walk.dirs[d].length : 0, seats = ((w && w.seats) || {})[d] || [];
      ok('MD-ART', n > 0 && seats.length === n, `${id} facing ${d}: ${n} frames, ${seats.length} seats`);
      const l = compose('town', { ...riding, dir: d[0], diag: d.length > 1 ? d : null, ride: { id: 'mount_' + id, walked: 0.9 } });
      const rider = l.sprites.find((x) => x.id === 'outfit_knight'), beast = l.sprites.find((x) => x.id === 'mount_' + id);
      const lift = beast && rider ? beast.y + 68 - (rider.y + 58) : 0;
      ok('MD-ART', lift >= 12 && lift <= 44 && rider.cut && rider.cut[1] === RIDER_CUT.rows, `${id} facing ${d}: the hero's feet sit ${lift} px over the animal's`);
    }
  }

  /* MD-LAZY */
  const loads = [];
  const worn = (lands) => createWornSets({ book: { add() {} }, sheets: { ensure: async () => lands }, manifest: async (set) => { loads.push(set); return {}; }, wake() {} });
  const r = () => ({ id: 'outfit_knight', ride: { id: 'mount_' + A } });
  const w1 = worn(true);
  w1.ride({ id: 'outfit_knight', ride: null }); w1.ride(null);
  ok('MD-LAZY', loads.length === 0, 'a hero on foot fetches ' + loads.join());
  ok('MD-LAZY', w1.ride(r()).ride === null && loads.join() === 'mounts', 'the first rider rides before its art lands, or did not ask for it');
  await new Promise((d) => setTimeout(d, 5));
  ok('MD-LAZY', !!w1.ride(r()).ride && loads.length === 1, 'a rider walks once its art is in');
  const w2 = worn(false);
  w2.ride(r());
  await new Promise((d) => setTimeout(d, 5));
  ok('MD-LAZY', w2.ride(r()).ride === null, 'a rider whose art failed is drawn riding');
  ok('MD-LAZY', !sets.FIRST_OPEN_SETS.includes('mounts') && !sets.TOWN_SETS.includes('mounts'), 'every sign-in fetches the mounts');

  /* MD-CUT: the backend's own blit is a closure over a canvas, so its source is read: one path for the frame, its glow ring and the unit a drop lies behind */
  const src = readFileSync(join(base, 'src/world/render/canvas-backend.js'), 'utf8');
  const fn = src.slice(src.indexOf('  function drawCut('), src.indexOf('  function blit('));
  const calls = [];
  const drawCut = new Function(fn + '; return drawCut;')();
  drawCut({ drawImage: (img, ...n) => calls.push(n) }, 'I', 10, 20, { x: 5, y: 6, w: 64, h: 64, cut: [50, 4] }, { ox: 1, oy: 2 });
  ok('MD-CUT', JSON.stringify(calls) === '[[10,20,64,50,4,4,64,50],[10,74,64,10,4,54,64,10]]', 'a cut frame is drawn as ' + JSON.stringify(calls));
  ok('MD-CUT', (src.match(/[^n] drawCut\(g, (s\.img|r), /g) || []).length === 3, 'the frame, its glow ring and the unit that hides a drop behind it are not all drawn by drawCut');
  return bad;
}

const MUTANTS = [
  ['a hunt draws a rider', 'src/world/core/compose.js', "map.kind === 'town' && u.ride", 'u.ride', 'MD-TOWN'],
  ['a hero at home rides', 'src/world/walk-scene.js', "map.kind === 'town' && o.heroMount", 'o.heroMount', 'MD-TOWN'],
  ['a follower at home rides', 'src/world/party-follow.js', "ride: map.kind === 'town' ? rideOf(", 'ride: true ? rideOf(', 'MD-TOWN'],
  ['a standing hero rides', 'src/world/core/riding.js', 'id && at.moving && at.far', 'id && (at.moving ? at.far : true)', 'MD-STOP'],
  ['a one-tile step mounts up', 'src/world/core/riding.js', 'at.moving && at.far', 'at.moving', 'MD-STOP'],
  ['a follower drops off its mount at a turn', 'src/world/party-follow.js', 'lead.riding ? ', 'false ? ', 'MD-ONE'],
  ['the walkers never ride', 'src/world/town-scene.js', 'ride: rideOf(p.w.mount, at)', 'ride: null', 'MD-RIDE'],
  ['the head is not drawn over the rider', 'src/world/core/compose.js', "if (art) place(over", "if (false) place(over", 'MD-RIDE'],
  ['the hero rides before the art lands', 'src/world/worn-sets.js', 'u.ride && !landed.has(set)', 'u.ride && false', 'MD-LAZY'],
  ['a failed set counts as landed', 'src/world/worn-sets.js', 'if (a && b) landed.add(set)', 'landed.add(set)', 'MD-LAZY'],
  ['every sign-in fetches the mounts', 'src/data/world/atlas-sets.js', ' && !Object.hasOwn(MOUNT_SETS, s)', '', 'MD-LAZY'],
  ['the rider sits on the ground', 'src/world/core/compose.js', 'lift: seat ? -seat.y : u.wade ? -u.wade : u.hop || 0', 'lift: 0', 'MD-ART'],
  ['the cut rows stay a gap', 'src/world/render/canvas-backend.js', 'x, y + row, d.w, rest)', 'x, y + row + rows, d.w, rest)', 'MD-CUT'],
];

async function mutate() {
  let escaped = 0;
  for (const [name, file, find, repl, rule] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'mounts-draw-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const p = join(dir, file), s = readFileSync(p, 'utf8');
      if (s.split(find).length !== 2) { console.log(`  HARNESS ${name}: no single anchor in ${file}`); return 2; }
      writeFileSync(p, s.replace(find, () => repl));
      const hit = (await run(dir)).find((b) => b.startsWith(rule));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${name}${hit ? ': ' + hit.slice(0, 140) : ''}`);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(`mounts-draw --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
  return escaped ? 1 : 0;
}

if (isMain(import.meta.url)) {
  try {
    if (process.argv.includes('--mutate')) process.exit(await mutate());
    const bad = await run(ROOT);
    for (const b of bad) console.log('  ✗ ' + b);
    console.log(bad.length ? `mounts-draw: RED — ${bad.length}` : 'mounts-draw: green');
    process.exit(bad.length ? 1 : 0);
  } catch (e) { console.error('mounts-draw: harness error:', e && e.stack || e); process.exit(2); }
}
