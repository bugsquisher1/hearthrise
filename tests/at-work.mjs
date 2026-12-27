#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/at-work.mjs — A HERO AT WORK FACES ITS WORK, AND ONE IN TRAINING STRIKES ITS TARGET (src/world/at-work.js, display only)
//   Tyler 2026-12-26: "Training needs to not be at the hunting gate, and people need to not face the camera while they're doing jobs lol".
//
//   node tests/at-work.mjs            the rules on the real town map and the real sprites (pure node)
//   node tests/at-work.mjs --mutate   every planted defect must turn its rule red
//
//   AW-1  every stand of every trade, bench and training kind, and of the stations they overflow to: the hero on screen and the same hero to
//         another player never face the camera (s, se, sw), whichever way they walked up, and both draw the same facing
//   AW-2  the hero on screen tells the server that facing, not its last step's
//   AW-3  a hero in training swings at a dummy or a butt, facing it, and that very target shakes; one at a trade never swings its weapon
//   AW-4  two players see a swing on the same frame at the same server time; with no clock nobody swings
//   AW-5  each training skill has its own station: Ranged at the butts, Magic by the rune corner, the rest at the dummies
//   AW-6  a hero whose job ended, or who walks, is not turned
//   Tyler 2026-12-27: "we should probably get some things put in like mining actions/fishing etc", "just do all of them".
//   AW-7  every hero at a trade holds its trade's tool, its weapon put away, and every stand a station hands out first really works: the tool
//         lands on a thing of that station within reach, and a rock or a tree shivers. No two heroes stand in each other at it
//   AW-8  two players see the same tool in the same place at the same server time
//   AW-9  a fisher casts, waits, gets a bite and pulls up a catch, its bobber always on water; mostly fish
//   AW-10 the weapon comes off every hero look by its shape: thin things go, the head and the feet stay
//   Tyler 2026-12-27: "the pickaxes are not in their hands lol", "all the tools are floating".
//   AW-12 on every frame the hero's own hand is where its tool is held, on a big look too, and on all looks an unbroken arm reaches from the
//         body to that hand; a look whose north-west view shows its face is turned over
//   AW-11 a hero's job ends and its weapon is back, and it stands on its stand again
//
// mutant-anchors: src/world/at-work.js src/world/render/bare-hands.js src/data/world/town/at-work.js src/world/town-scene.js src/world/walk-scene.js src/world/core/compose.js src/data/world/stations.js
// ci-step: in-page-24 | At work - a hero at a job faces its work, and one in training strikes its target
// ci-run: node tests/at-work.mjs
// ci-run: node tools/mutant-gate.mjs node tests/at-work.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './schema-replay.mjs';
import { openManifest } from '../src/data/world/art-budget.js';
import { isMain } from './_is-main.mjs';
import { decodePNG } from '../tools/world-art/png.mjs';

const T0 = Date.UTC(2026, 11, 26, 18, 0, 0), CAMERA = new Set(['s', 'se', 'sw']);

async function load(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const [{ compileMap }, { WORLD_MAPS }, terrain, { createBook }, S, { createTownCast }, { createWalkScene }, { composeFrame }, { OUTFITS }, { TRAINING_SKILLS }] = await Promise.all([
    'src/world/core/map-compile.js', 'src/data/world/maps/index.js', 'src/data/world/drawn.js', 'src/world/core/book.js', 'src/data/world/stations.js', 'src/world/town-scene.js',
    'src/world/walk-scene.js', 'src/world/core/compose.js', 'src/data/hunt-outfits.js', 'src/data/training.js'].map(imp));
  await (await imp('src/world/extras-door.js')).loadExtras();   // the World waits for it before any scene opens
  const at = join(ROOT, 'assets/world'), sheets = {};
  for (const f of readdirSync(at)) if (/^atlas-.*\.json$/.test(f)) sheets[f.slice(6, -5)] = openManifest(JSON.parse(readFileSync(join(at, f), 'utf8')));
  const book = createBook(sheets);
  const map = compileMap(WORLD_MAPS.find((m) => m.id === 'town_common'), { materials: terrain.MATERIALS, sprites: book.sprites, openClasses: terrain.OPEN_CLASSES, lights: terrain.LIGHTS });
  return { map, book, S, createTownCast, createWalkScene, composeFrame, OUTFITS, TRAINING_SKILLS, tables: { materials: terrain.MATERIALS }, open: terrain.OPEN_CLASSES };
}

async function rules(root) {
  const m = await load(root), fails = [], fail = (id, s) => { if (!fails.some((f) => f.startsWith(id))) fails.push(id + ' ' + s); };
  const { map, book, S } = m, A = S.ACTIVITY_STATIONS, by = S.STATION_BY_ID, sprites = book.sprites;
  const ids = new Set([...Object.values(A.artisan), ...Object.values(A.trade), ...Object.values(A.trainingSkill), A.training]);
  for (const id of ids) for (let f = by[id].fallback; f && f !== A.idle && !ids.has(f); f = by[f].fallback) ids.add(f);   // a full station's overflow
  const walker = (p, s, o) => ({ id: 'a', slot: 0, name: 'Ada', level: 9, title: null, role: 'knight', outfit: null, weapon: null, dye: null, glow: null, mount: null, x: p[0], y: p[1], gx: p[0], gy: p[1], dir: 's', station: s, work: true, ...o });
  const mine = (p) => m.createWalkScene(map, { at: p, sprites, openClasses: m.open, maps: {}, heroSprite: () => m.OUTFITS.knight });
  let stands = 0;

  for (const id of ids) for (const p of by[id].stands) {
    stands++;
    const training = by[id].kind === 'training', scene = mine(p), cast = m.createTownCast(map, { sprites }), me = { work: true, station: id, at: p }, what = id + ' stand ' + p;
    let swung = 0, shook = 0;
    for (let k = 0; k < (training ? 80 : 6); k++) {
      const clock = T0 + k * 50, f = scene.frame({ walkers: [], me, clock }, 1000 + k * 50), u = cast.frame([walker(p, id)], 1000 + k * 50, clock).find((x) => x.ref), h = f.hero;
      if (Math.hypot(h.x - p[0], h.y - p[1]) > 2.2) continue;   // out with its goods: tests/town-trips.mjs
      const looks = h.diag || h.dir;
      if (CAMERA.has(looks) || h.dir === 's') fail('AW-1', what + ': the hero on screen faces the camera (' + looks + ')');
      if (u.dir !== h.dir || u.diag !== h.diag) fail('AW-1', what + ': another player sees it face ' + (u.diag || u.dir) + ', its own player ' + looks);
      if (f.place.dir !== h.dir) fail('AW-2', what + ' tells the server it faces ' + f.place.dir + ', drawn ' + h.dir);
      if (h.anim !== u.anim || (h.anim === 'attack' && h.age !== u.age)) fail('AW-4', what + ': two players see its swing apart');
      if (h.anim === 'attack') swung++;
      const hit = f.struck && Object.keys(f.struck);
      if (!hit) continue;
      const [tx, ty] = hit[0].split(',').map(Number), o = map.objects.find((q) => q.x === tx && q.y === ty), T = map.T;
      if (hit.length !== 1 || !o || !/^ty_(straw_dummy|archery_butt|butt_small)/.test(o.id)) { fail('AW-3', what + ' strikes ' + hit + (o ? ' (' + o.id + ')' : ', where nothing stands')); continue; }
      if (ty > p[1] || (ty === p[1] && tx === p[0])) fail('AW-3', what + ' strikes something behind it, at ' + hit);
      const drawn = (struck) => { const d = m.composeFrame(map, book, { hero: h, units: [], struck, t: 0 }, { ox: tx * T - 60, oy: ty * T - 60, w: 120, h: 120 }, m.tables, T).sprites.find((q) => q.id === o.id && q.tx === tx && q.ty === ty); return d && d.sx + ',' + d.sy; };
      if (drawn(f.struck) !== drawn(null)) shook++;
    }
    if (training && (swung < 5 || !shook)) fail('AW-3', what + ' in training swings on ' + swung + ' frames of 80 and its target shakes on ' + shook);
    if (!training && swung) fail('AW-3', what + ' swings at its trade');
  }

  /* AW-7, AW-8, AW-9: the trades, once each hero is home and has stepped up to its work */
  const W = await import(pathToFileURL(join(root, 'src/data/world/town/at-work.js')).href), T = map.T;
  const wet = ([x, y]) => /water/.test(map.ground[Math.floor(y) * map.w + Math.floor(x)]);
  const catches = { fish: 0, boot: 0 };
  for (const id of [...Object.keys(W.TRADES), ...Object.keys(W.FISHING.at)]) {
    const st = by[id], props = new Set(st.props.map((q) => q.x + ',' + q.y)), homes = [], fishes = !!W.FISHING.at[id];
    st.stands.forEach((p, i) => {
      const what = id + ' stand ' + p, scene = mine(p), cast = m.createTownCast(map, { sprites }), me = { work: true, station: id, at: p }, first = i < st.primary, seen = new Set(), hit = new Set();
      let at = null, held = 0, frames = 0, caught = null;
      for (let k = 0; k < (fishes ? 520 : 200); k++) {
        const clock = T0 + (i * 7919) % 90000 + k * 60, now = 1000 + k * 60, f = scene.frame({ walkers: [], me, clock }, now), all = cast.frame([walker(p, id)], now, clock), u = all.find((x) => x.ref), h = f.hero;
        if (Math.hypot(h.x - p[0], h.y - p[1]) > 2.2 || k < 25 || h.anim === 'walk' || f.units.some((x) => /^load_/.test(x.id))) continue;
        const parts = (list) => JSON.stringify(list.filter((x) => /^(work_|fx_)/.test(x.id)).map((x) => [x.id, x.x, x.y, x.hop, x.anim, x.dir, x.frame, x.age]));
        const mineParts = f.units.filter((x) => /^(work_|fx_)/.test(x.id));
        if (parts(f.units) !== parts(all)) fail('AW-8', what + ': two players see different work');
        if (h.x !== u.x || h.y !== u.y) fail('AW-8', what + ': two players see it stand apart');
        frames++;
        const tool = mineParts.find((x) => /^work_(?!chips|catch)/.test(x.id));
        if (tool && h.bare && h.bare.hand && JSON.stringify(h.bare) === JSON.stringify(u.bare)) {
          held++;
          /* AW-12: the hero's own hand is where the tool is held, frame for frame */
          const hand = [Math.round((h.x - p[0]) * T + h.bare.side * h.bare.hand[0] + (h.recoil ? h.recoil[0] : 0)), Math.round((h.y - p[1]) * T - h.bare.hand[1])], on = [Math.round((tool.x - p[0]) * T), Math.round((tool.y - p[1]) * T - tool.hop)];
          if (hand[0] !== on[0] || hand[1] !== on[1]) fail('AW-12', what + ' holds its ' + tool.id + ' at ' + on + ' with its hand at ' + hand + ' (frame ' + tool.frame + ')');
        }
        for (const x of mineParts) if (!sprites[x.id] || !sprites[x.id].anims[x.anim]) fail('AW-7', what + ' draws ' + x.id + ' ' + x.anim + ', which is not in the art');
        at = [h.x, h.y];
        if (tool) seen.add(tool.frame);
        for (const q of Object.keys(f.struck || {})) hit.add(q);
        const c = mineParts.find((x) => /catch/.test(x.id));
        if (c) caught = c.id;
        if (!c && caught) { catches[/boot/.test(caught) ? 'boot' : 'fish']++; caught = null; }
        if (fishes && tool && tool.frame < 3) {
          const [bx, down] = W.FISHING.bob[W.FISHING.at[id]], spot = [p[0] + 0.5 + ((h.dir === 'w' ? -1 : 1) * bx) / T, p[1] + 1 + (down - 1) / T];
          if (!wet(spot)) fail('AW-9', what + ' has its bobber on dry land, at ' + spot);
          if (map.objects.some((o) => /pier/.test(o.id) && spot[0] >= o.x && spot[0] < o.x + o.fw && spot[1] >= o.y && spot[1] < o.y + o.fh)) fail('AW-9', what + ' fishes in the planks of the pier');
        }
      }
      if (!frames) return;   // out with its goods the whole time: tests/town-trips.mjs
      if (held !== frames) fail('AW-7', what + ' has its tool in hand on ' + held + ' of ' + frames + ' frames');
      if (fishes) { if (first && seen.size < 3 && frames > 400) fail('AW-9', what + ' only ever holds the rod one way'); return; }
      if (first && frames > 60 && seen.size < 2) fail('AW-7', what + ' holds its tool and never uses it');
      for (const q of hit) if (!props.has(q)) fail('AW-7', what + ' strikes ' + q + ', no part of its station');
      if (first && W.TRADES[id].shake && frames > 120 && !hit.size) fail('AW-7', what + ': what it strikes never shivers');
      if (first) { for (const q of homes) if (Math.hypot(q[0] - at[0], q[1] - at[1]) < 0.8) fail('AW-7', what + ' stands in the hero beside it, at ' + at); homes.push(at); }
    });
  }
  if (!catches.fish || catches.boot * 4 > catches.fish) fail('AW-9', 'the catch is ' + JSON.stringify(catches));

  /* AW-10 */
  const { bareFrame, armFrame } = await import(pathToFileURL(join(root, 'src/world/render/bare-hands.js')).href), pages = {}, kept = {};
  for (const [id, s] of Object.entries(sprites)) {
    if (!/^outfit_/.test(id) || /_(mask|weapon)$/.test(id) || !s.anims.idle) continue;
    const set = book.frame(id, 'idle', 'e', 0).set, page = pages[set] || (pages[set] = decodePNG(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.png')))), [w, h] = s.frame;
    for (const dir of ['ne', 'nw', 'e', 'w']) {
      const list = s.anims.idle.dirs[dir];
      if (!list) continue;
      const px = new Uint8ClampedArray(w * h * 4), count = () => { let n = 0, top = h, low = 0; for (let i = 0; i < w * h; i++) if (px[4 * i + 3] > 40) { n++; const y = Math.floor(i / w); top = Math.min(top, y); low = Math.max(low, y); } return { n, top, low }; };
      for (let y = 0; y < h; y++) for (let x = 0; x < 4 * w; x++) px[y * 4 * w + x] = page.data[((list[0][1] + y) * page.width + list[0][0]) * 4 + x];
      const was = count();
      bareFrame(px, w, h);
      const now = count();
      kept[id + '.' + dir] = now.n / was.n;
      if (now.n < was.n * 0.5) fail('AW-10', id + ' ' + dir + ' keeps ' + now.n + ' of ' + was.n + ' pixels: more than a weapon is gone');
      if (now.low < was.low - 3) fail('AW-10', id + ' ' + dir + ' loses its feet');
      /* AW-12: an unbroken arm from the body to the hand, on every look, for every way a tool is held */
      const big = W.BIG.looks.test(id) ? W.BIG : { out: 0, up: 0 }, side = /w/.test(dir) ? -1 : 1, bare = px.slice();
      for (const [tool, clips] of Object.entries(W.GRIPS)) for (const [i, [, across, up]] of Object.values(clips).flat().entries()) {
        const arm = armFrame(bare.slice(), w, h, s.anchor, { hand: [across + big.out, up + big.up], far: null, side, up: big.up, back: /n/.test(dir) }), at = (s.anchor[1] - up - big.up) * w + s.anchor[0] + side * (across + big.out);
        const seen = new Uint8Array(w * h), way = arm[4 * at + 3] > 40 ? [at] : [];
        let body = false;
        for (let k = 0; k < way.length && !body; k++) { body = way[k] % w === s.anchor[0] - side * 2; for (const o of [1, -1, w, -w]) { const n = way[k] + o; if (n >= 0 && n < w * h && !seen[n] && arm[4 * n + 3] > 40) { seen[n] = 1; way.push(n); } } }
        if (!body) fail('AW-12', id + ' ' + dir + ' does not reach its ' + tool + ' (grip ' + i + ')');
      }
    }
  }
  for (const id of ['outfit_sorcerer.ne', 'outfit_reaper.ne', 'outfit_santa_staff.ne']) if (!(kept[id] < 0.97)) fail('AW-10', id + ' still holds its weapon (' + kept[id] + ' kept)');

  /* AW-12: a big look, and the one that is turned over */
  for (const outfit of ['santa', null]) for (const p of by.mine.stands.slice(0, 6)) {
    const cast = m.createTownCast(map, { sprites });
    for (let k = 0; k < 200; k++) {
      const us = cast.frame([walker(p, 'mine', outfit ? { outfit } : { role: 'ranger' })], 1000 + k * 60, T0 + k * 60), u = us.find((x) => x.ref), tool = us.find((x) => x.id === 'work_pick');
      if (!u.bare || !u.bare.hand || !tool) continue;
      const hand = [(u.x - p[0]) * T + u.bare.side * u.bare.hand[0] + (u.recoil ? u.recoil[0] : 0), (u.y - p[1]) * T - u.bare.hand[1]], on = [(tool.x - p[0]) * T, (tool.y - p[1]) * T - tool.hop];
      if (Math.abs(hand[0] - on[0]) > 0.01 || Math.abs(hand[1] - on[1]) > 0.01) fail('AW-12', u.id + ' holds its pick at ' + on + ' with its hand at ' + hand);
      if (tool.y <= u.y) fail('AW-12', u.id + ' is drawn over its own pick');
      if (u.id === 'outfit_ranger' && u.diag === 'nw') fail('AW-12', u.id + ' works with its face to the camera');
    }
  }

  /* AW-11 */
  { const p = by.mine.stands[0], cast = m.createTownCast(map, { sprites }), at = (work, now) => cast.frame([walker(p, 'mine', { work })], now, T0 + now).find((x) => x.ref);
    for (let k = 0; k < 60; k++) at(true, 1000 + k * 50);
    for (let k = 0; k < 60; k++) at(false, 4000 + k * 50);
    const u = at(false, 7050);
    if (u.bare || u.x !== p[0] || u.y !== p[1]) fail('AW-11', 'its job over, it still stands at ' + u.x + ',' + u.y + (u.bare ? ' with its weapon away' : '')); }

  /* AW-4: no clock, no swing */
  const y = by.training_yard.stands[0], still = mine(y);
  for (let k = 0; k < 60; k++) if (still.frame({ walkers: [], me: { work: true, station: 'training_yard', at: y } }, 1000 + k * 50).hero.anim === 'attack') fail('AW-4', 'with no server clock it swings');

  /* AW-5 */
  for (const skill of m.TRAINING_SKILLS) {
    const want = skill === 'ranged' ? 'training_range' : skill === 'magic' ? 'training_runes' : 'training_yard', got = S.stationFor({ kind: 'training', skill });
    if (got !== want) fail('AW-5', skill + ' trains at ' + got);
  }

  /* AW-6 */
  const idle = m.createTownCast(map, { sprites }), u = idle.frame([walker(y, 'training_yard', { work: false, dir: 'e' })], 1000, T0).find((x) => x.ref);
  if (u.dir !== 'e' || u.anim === 'attack') fail('AW-6', 'a hero with no job is turned to the dummies');
  const go = mine(y), me = { work: true, station: 'training_yard', at: y };
  go.frame({ walkers: [], me, clock: T0 }, 1000);
  go.tap({ tile: [y[0], y[1] + 5], hits: [] }, 1050);
  for (let k = 0; k < 10; k++) { const h = go.frame({ walkers: [], me, clock: T0 + k * 50 }, 1100 + k * 50).hero; if ((h.x !== y[0] || h.y !== y[1]) && (h.anim === 'attack' || h.dir === 'n')) fail('AW-6', 'a hero walking away is drawn at its dummy'); }
  return { fails, says: stands + ' stands at ' + ids.size + ' stations' };
}

const MUTANTS = [
  ['your own hero keeps its last step', 'AW-1', 'src/world/walk-scene.js', 'const face = works && !trip && atWork ?', 'const face = works && !trip && false ?'],
  ['another player sees the last step', 'AW-1', 'src/world/town-scene.js', 'face = cell && atWork.face(cell, p.w.station);', 'face = null;'],
  ['a thing behind it turns it round', 'AW-1', 'src/world/at-work.js', '(t[1] > y ? 1e6 : 0)', '0'],
  ['a fisher looks at the camera', 'AW-2', 'src/world/at-work.js', "? 'w' : 'e') : null", "? 'w' : 's') : null"],
  ['a hero at a trade keeps its weapon out', 'AW-7', 'src/world/walk-scene.js', 'bare: pose ? pose.arms || true : null,', 'bare: null,'],
  ['a hero steps into the one beside it', 'AW-7', 'src/world/at-work.js', 'const ROOM = 0.85;', 'const ROOM = 0;'],
  ['a rock never shivers', 'AW-7', 'src/world/at-work.js', 'if (row.shake && off.there', 'if (false && off.there'],
  ['a tool is timed by who watches', 'AW-8', 'src/world/at-work.js', 't = ((clock + (seedOf(at) % turn))', 't = ((clock + Math.floor(Math.random() * 900) + (seedOf(at) % turn))'],
  ['a line lands on the pier', 'AW-9', 'src/data/world/town/at-work.js', 'westOf: 61 + WEST', 'westOf: 50 + WEST'],
  ['every catch is a boot', 'AW-9', 'src/world/at-work.js', '% F.bootIn === 0', '% 1 === 0'],
  ['a weapon stays in the hand', 'AW-10', 'src/world/render/bare-hands.js', 'if (!whole[i]) { px[4 * i + 3] = 0; continue; }', 'if (!whole[i]) continue;'],
  ['the tool floats beside the hand', 'AW-12', 'src/world/at-work.js', 'part(id, at, off, [side * (x + lean), up], 1 + lift,', 'part(id, at, off, [side * (x + lean + 3), up], 1 + lift,'],
  ['the arm stops short of the hand', 'AW-12', 'src/world/render/bare-hands.js', '  limb([sx, su], hand, sleeve, true);', '  limb([sx, su], [sx, su - 4], sleeve, true);'],
  ['a big body leaves its tool behind', 'AW-12', 'src/world/at-work.js', 'at[0] + (off.x - (big ? p.arms.side * big.out : 0)) / T', 'at[0] + off.x / T'],
  ['the archer looks at the camera', 'AW-12', 'src/world/at-work.js', "if (p.diag === 'nw' && TURNED.includes(look))", "if (p.diag === 'none' && TURNED.includes(look))"],
  ['the feet go with the sword', 'AW-10', 'src/world/render/bare-hands.js', 'if (near || head || legs)', 'if (near || head)'],
  ['it never steps back', 'AW-11', 'src/world/town-scene.js', 'p.stance.to(null, now)', 'p.stance.to([9, 9], now)'],
  ['the server hears the last step', 'AW-2', 'src/world/walk-scene.js', 'gy: goal ? goal.y : here[1], dir }', 'gy: goal ? goal.y : here[1], dir: at.dir }'],
  ['nothing shakes', 'AW-3', 'src/world/core/compose.js', "anims.hit) { place(", "anims.nothing) { place("],
  ['a caster throws at the lectern', 'AW-3', 'src/data/world/town/at-work.js', '  training_runes: Object.freeze({ toward: Object.freeze(DUMMIES) }),\n', ''],
  ['a swing is timed by who watches', 'AW-4', 'src/world/at-work.js', 'const seed = (', 'const seed = (faces.size * 311 + Math.floor(Math.random() * 999) + '],
  ['archers go to the dummies', 'AW-5', 'src/data/world/stations.js', "ranged: 'training_range'", "ranged: 'training_yard'"],
  ['a hero with no job is turned', 'AW-6', 'src/world/town-scene.js', 'const cell = p.w.work === true && atWork', 'const cell = atWork'],
];

async function mutate() {
  const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
  let bad = (await rules(ROOT)).fails.length;
  console.log(bad ? '  ✗ clean control RED' : '  ✓ clean control green');
  for (const [name, id, file, from, to] of MUTANTS) {
    if (only && !name.includes(only)) continue;
    const dir = mkdtempSync(join(tmpdir(), 'at-work-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
      const src = readFileSync(join(dir, file), 'utf8');
      if (src.split(from).length !== 2) throw new Error('HARNESS: ' + name + ': its line is not there once');
      writeFileSync(join(dir, file), src.replace(from, to));
      const { fails } = await rules(dir), hit = fails.find((f) => f.startsWith(id));
      console.log(hit ? '  ✓ ' + name + ' — caught (' + hit.slice(0, 110) + ')' : '  ✗ ' + name + ' — NOT caught by ' + id + (fails.length ? ' (' + fails[0] + ')' : ''));
      if (!hit) bad++;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(bad ? 'at-work --mutate: ' + bad + ' escaped' : 'at-work --mutate: every defect caught');
  process.exit(bad ? 1 : 0);
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) await mutate();
  const { fails, says } = await rules(ROOT);
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? 'at-work: ' + fails.length + ' rule(s) RED' : 'at-work: every hero at a job faces its work and every hero in training strikes its target; ' + says);
  process.exit(fails.length ? 1 : 0);
}
