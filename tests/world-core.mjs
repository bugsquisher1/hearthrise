#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/world-core.mjs — THE WORLD RENDERER'S RULES, ON THE REAL MODULES AND ART
//
//   node tests/world-core.mjs             the guard
//   node tests/world-core.mjs --selftest  every planted defect must be caught
//   node tests/world-core.mjs --hashes    print each map's mask hash (authoring aid)
//
// The pure half of the World pane (src/world/core/*, the map rows, the shipped
// atlas manifests) decides every pixel's order and position; the canvas only
// executes the list. So the rules are asserted here, in node, on the same
// compose step and the same manifest book the canvas uses
// (src/world/render/null-backend.js):
//   Z  y-sort: north of a wall face is behind it, beside it (same row) is in
//      front; a tree likewise, by the interpolated feet row
//   R  roofs: only the LOCAL hero's building lifts; a peer inside lifts
//      nothing; that building is drawn from inside (north face, south stub,
//      doorway open), every other from its front; 150 ms fade
//   S  shadows: manifest ellipses at the contact point; cast silhouettes fall
//      down-right in proportion to height; one mask; hung art is lifted
//   C  ONE pixel density per screen class (x2, x3 above 2400 CSS px wide; no
//      per-room fit), one-device-pixel camera steps, and the camera inset: a
//      docked window never covers the hero, a small room centres in the
//      uncovered part; C9 a hunt camera stays on its map (centred when the map
//      is smaller than the World; Coordinator 2026-12-09); C10 the Great Hearth is framed
//      as far up as a new hero allows (the audit's town camera); C15 a kiting party never jerks a hunt's view
//   L  map lint over every shipped map, and over planted bad rows (whole
//      tiles, doors, roofs, reachability of walked maps, the wall kit, stations
//      in plain view)
//   P  8-way A* never cuts a corner
//   HL a ground's light (data/world/hunt-light.js): rows name hunt maps and tokens, the rim steps darker outward,
//      the veil past a map is ragged along its edge and climbs outward to solid (pools: tests/world-light.mjs)
//   W  the Wang vertex grid melts lone tiles and keeps plains whole; a fill
//      floor is laid in its cycle order
//   G  scene routing (every ground, the Tower's included, shows the map it is fought on; the Tower's seats and slots stand on its
//      floor); missing art compiles and draws as a stub; the canvas draws the layers in the plan's order, and every canvas text
//      size floors at 12 CSS px; a training session's World line says where the hero trains, never "isn't in the World yet"
//      (idle-banner.js), and stands above the shell's bottom inset, never under the action bar (G7)
//   N  NAME PLATES (src/world/core/plates.js; Tyler 2026-11-08: "Fingerguns / The Rat catcher (centered of
//      course)"): a titled hero's plate is two centred lines, the title under the name, the block's foot
//      where a one-line plate's is; an untitled plate is one line; a crowd of plates on one spot never
//      overlaps; compose carries the title of your hero and of every unit; a plate that YIELDS (a monster's
//      name, Monster names on) steps up one line at most and is left out of a crowd rather than towering,
//      never moving a hero's plate
//   V  FLOOR VARIETY (src/world/core/ground-variety.js; Tyler 2026-11-16: "you can see the tile repeat"): the
//      picker has no period under 64 cells along a row (a fixed cycle fails); every varied floor (the town's grass and
//      dirt, each painted ground's repeated tiles) draws its variants, at most 40% the plain tile, no run cycling under 12;
//      a variant's plain sides are the floor's own edge pixel for pixel; details 1 in 7-14 cells, never touching; the
//      same cell picks the same tile on a second load
//   A  art by scene (src/world/scene-sets.js): every shipped scene loads every
//      sheet it draws from (the whole map, every hero, its monsters and effects,
//      every room's furniture), and a walked scene loads nothing more: the
//      Common never pulls a hunting ground's sheet; A3 no scene loads a worn set
//      (atlas-sets.js WORN_SETS, the faction looks: they come with the hero who wears one); A4 the town and every home
//      compile and load the same with the town's own manifests alone (TOWN_SETS) as with every ground's;
//      A5 a place set (PLACE_SETS, the bigger homes' art) is drawn by the maps it names and by no other
//
// --selftest copies the module closure (and the manifests) to a temp dir,
// plants one defect per rule family into the copy (never the tree), and
// requires the named family to go red — after a clean control.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "World core - mutation proof"):
//  The renderer's pure rules on the real modules: y-sort, roofs, shadows,
//  zoom/camera steps, map lint + mask hashes, A*, Wang, routing, art budget,
//  layer order. --selftest plants 18 defects into a temp copy.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, mkdtempSync, cpSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { judgeMutants, inMutantBatch } from './_mutant-batch.mjs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePNG } from '../tools/world-art/png.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { openManifest } from '../src/data/world/art-budget.js';
const PITS = new Set(['arena', 'arena_flags', 'arena_great']);   // the arena's maps: no hunt stands on them (src/data/arena.js)

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);
const argv = process.argv.slice(2);
/* a shipped atlas sheet, decoded once a run (family V reads the variants' pixels; the selftest copy carries no PNGs) */
const SHEETS = new Map();
const atlasImage = (set) => { if (!SHEETS.has(set)) SHEETS.set(set, decodePNG(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.png')))); return SHEETS.get(set); };

async function load(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href + V);
  const [grid, zsort, roofs, shadows, camera, mapc, path, wang, route, compose, nullb, bookm, maps, terrain, hunts, sets, budget,
    sceneSets, outfits, grounds, vfx, layouts, homeScene, chunksM, canvasM, platesM, bannerM, viewSheets, imagesM, gv, rough, folk, stations, mobileQ, walk, seeThrough] = await Promise.all([
    'src/world/core/grid.js', 'src/world/core/zsort.js', 'src/world/core/roofs.js', 'src/world/core/shadows.js',
    'src/world/core/camera.js', 'src/world/core/map-compile.js', 'src/world/core/path.js', 'src/world/core/wang.js',
    'src/world/core/scene-route.js', 'src/world/core/compose.js', 'src/world/render/null-backend.js',
    'src/world/core/book.js', 'src/data/world/maps/index.js', 'src/data/world/drawn.js', 'src/data/hunts.js',
    'src/data/world/atlas-sets.js', 'src/data/world/art-budget.js',
    'src/world/scene-sets.js', 'src/data/hunt-outfits.js', 'src/data/hunt-grounds.js', 'src/data/hunt-vfx.js',
    'src/data/world/house-layouts.js', 'src/world/home-scene.js', 'src/world/render/ground-chunks.js', 'src/world/render/canvas-backend.js',
    'src/world/core/plates.js', 'src/world/idle-banner.js', 'src/world/view-sheets.js', 'src/render/images.js', 'src/world/core/ground-variety.js', 'src/world/core/ground-rough.js', 'src/data/world/town/folk.js',
    'src/data/world/stations.js', 'src/render/mobile-query.js', 'src/world/walk-scene.js', 'src/world/core/see-through.js',
  ].map(imp));
  await imp('src/world/hunt-maps.js');   // the hunting grounds' half (hunt-door.js): in, as it is once the town has stood a moment
  const townMaps = await imp('src/data/world/maps/town-maps.js');
  const hl = await imp('src/world/core/hunt-light.js'), hlData = await imp('src/data/world/hunt-light.js'), looks = await imp('src/data/world/ground-looks.js');
  const atlasM = await imp('src/world/atlas.js');
  const manifests = {};
  /* every set on any grid (atlas-sets.js LOADED_SETS): the sandbox map lints against its own grid's art */
  for (const set of sets.LOADED_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(base, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  /* every client module importing ATLAS_SETS (every base-grid set, the worn ones included) (A3) */
  const atlasReaders = readdirSync(join(base, 'src'), { recursive: true }).map((f) => String(f).replace(/\\/g, '/'))
    .filter((f) => f.endsWith('.js') && /import\s*\{[^}]*\bATLAS_SETS\b[^}]*\}\s*from/.test(readFileSync(join(base, 'src', f), 'utf8')));
  return { grid, zsort, roofs, shadows, camera, mapc, path, wang, route, compose, nullb, bookm, maps, terrain, hunts, budget, manifests, atlasReaders,
    hl, hlData, looks, sceneSets, outfits, grounds, vfx, layouts, homeScene, atlasSets: sets, chunksM, canvasM, platesM, bannerM, viewSheets, imagesM, gv, rough, folk, stations, mobileQ, walk, seeThrough, townMaps, atlasM,
    bootSrc: readFileSync(join(base, 'src/world/world-boot.js'), 'utf8'), canvasSrc: readFileSync(join(base, 'src/world/render/canvas-backend.js'), 'utf8'),
    worldCss: readFileSync(join(ROOT, 'src/styles/world.css'), 'utf8'), tokensCss: readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8') };
}

/** Every check, against one loaded module set. Returns [{ id, msg }] failures. */
async function check(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push({ id, msg }); };
  /* A family that throws is red for that family (a mutant may crash a rule, not the guard). */
  const fam = (id, body) => { try { body(); } catch (e) { fails.push({ id: id + '!', msg: 'threw: ' + (e && e.message) }); } };
  const famAsync = async (id, body) => { try { await body(); } catch (e) { fails.push({ id: id + '!', msg: 'threw: ' + (e && e.message) }); } };
  const T = M.grid.T;
  const book = M.bookm.createBook(M.manifests);
  const tables = { materials: M.terrain.MATERIALS, sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES,
    treeClasses: M.terrain.TREE_CLASSES, lights: M.terrain.LIGHTS, terrains: book.terrains };
  const rows = Object.fromEntries(M.maps.WORLD_MAPS.map((m) => [m.id, m]));
  /* KIT FIXTURES: the shipped town and home draw their buildings as whole style-1 sprites or
     paint them into the ground, so the engine's wall-kit buildings (wall slices, roofs fading
     over the one you stand in, the inside view) are proven on these planted rows: the real
     maps with their old kit buildings back, the kit pieces drawn as stubs (no atlas carries
     them; the draw ORDER and placement are what is under test, not pixels). */
  const kitTown = Object.assign({}, rows.town_common, {
    objects: rows.town_common.objects.filter((o) => !['smithy', 'mill', 'water_trough'].includes(o.id)),
    buildings: [
      { id: 'smithy', rect: [1, 1, 7, 5], wall: 'timber', floor: 'plank_floor', doors: [[4, 5]], windows: [2, 6], chimney: 6, closed: true, roof: { rect: [1, 1, 7, 5], kind: 'roof_wood' } },
      { id: 'mill', rect: [13, 0, 6, 5], wall: 'stone_house', floor: 'plank_floor', doors: [[16, 4]], windows: [14, 17], chimney: 14, closed: true, roof: { rect: [13, 0, 6, 5], kind: 'roof_slate' } },
    ] });
  const kitHome = Object.assign({}, rows.home_cottage, {
    objects: rows.home_cottage.objects.filter((o) => o.id !== 'neighbour_cottage'),
    buildings: [
      { id: 'cottage', rect: [2, 1, 12, 10], wall: 'plank', floor: 'plank_floor', doors: [[8, 10]], windows: [], chimney: null, roof: { rect: [2, 1, 12, 10], kind: 'roof_wood' } },
      { id: 'neighbour', rect: [16, 1, 5, 5], wall: 'timber', floor: 'plank_floor', doors: [[18, 5]], windows: [17, 20], chimney: 19, closed: true, roof: { rect: [16, 1, 5, 5], kind: 'roof_slate' } },
    ] });
  const fixtures = { _kit_town: kitTown, _kit_home: kitHome };
  /* a staged pack's map (the Unmarked Catacombs: the descent's wings fight in its rooms before the hunting ground opens) compiles for the
     Tower-seat check (G5) only; every shipped-map check reads `rows` alone */
  const staged = Object.fromEntries(M.maps.STAGED_MAPS.map((m) => [m.id, m]));
  const compiled = (id) => M.mapc.compileMap(rows[id] || fixtures[id] || staged[id], tables);
  const frame = (id, hero, extra = {}, view) => {
    const b = M.nullb.createNullBackend({ book, tables, view });
    b.mount(); b.setMap(compiled(id)); b.sync(Object.assign({ hero, name: 'Hero', t: 0 }, extra));
    return b.snapshot().last;
  };
  const wide = { w: 60 * T, h: 40 * T };
  const at = (list, pred) => list.findIndex(pred);
  /* the hero is drawn in its style-1 outfit; the knight's when the state names none (src/session/hero-look.js) */
  const HERO = 'outfit_knight';
  const heroIdx = (f) => at(f.sprites, (s) => s.id === HERO);
  const firstAt = (f, pred) => at(f.sprites, pred);

  fam('Z', () => {
    const millFace = (d) => d.kind === 'wall' && d.ty === 4 && d.tx >= 13 && d.tx <= 18;
    const north = frame('_kit_town', { x: 12, y: 3 }, {}, wide);
    ok('Z1', firstAt(north, millFace) >= 0 && heroIdx(north) < firstAt(north, millFace), 'a hero north of the mill\'s front row must draw BEHIND its wall slices');
    const beside = frame('_kit_town', { x: 12, y: 4 }, {}, wide);
    ok('Z1', heroIdx(beside) > at(beside.sprites, (d, i) => millFace(d) && !beside.sprites.slice(i + 1).some(millFace)), 'a hero beside a wall slice on the same row must draw in front of all of them');
    /* the town's first oak (a Westwood tree), and the open tiles north and south of it */
    const tree = rows.town_common.objects.find((o) => o.id === 'oak');
    const oak = (f) => at(f.sprites, (d) => d.id === 'oak' && d.tx === tree.x && d.ty === tree.y);
    const n = frame('town_common', { x: tree.x, y: tree.y - 1 }), s = frame('town_common', { x: tree.x, y: tree.y + 1 });
    ok('Z2', oak(n) >= 0 && heroIdx(n) < oak(n) && heroIdx(s) > oak(s), 'a hero north of a tree must draw behind it, south in front');
    const m1 = frame('town_common', { x: tree.x, y: tree.y - 0.5 }), m2 = frame('town_common', { x: tree.x, y: tree.y + 0.5 });
    ok('Z2', heroIdx(m1) < oak(m1) && heroIdx(m2) > oak(m2), 'a moving hero is keyed by its INTERPOLATED row');
    const items = [{ row: 2 }, { row: 2 }, { row: 1 }, { row: 1.5 }];
    const a = M.zsort.ySort(items).map((d) => d.seq).join(), b = M.zsort.ySort(items).map((d) => d.seq).join();
    ok('Z3', a === b && a === '2,3,0,1', 'ySort must be total and stable (got ' + a + ')');
    for (const id of Object.keys(rows)) {
      /* the map's middle: a hunt camera is the hero's middle at every edge (camera.js), so a start in a corner shows a quarter of the map */
      const cm = compiled(id), f = frame(id, { x: Math.floor(cm.w / 2), y: Math.floor(cm.h / 2) }, {}, wide);
      /* the arena's pits are bare sand (their fighters are what is drawn), so they are only held to the order */
      ok('Z3', (f.sprites.length > 10 || PITS.has(id)) && f.sprites.every((d, i) => !i || M.zsort.compareDraw(f.sprites[i - 1], d) <= 0), id + ': the draw list is empty or not in y-sort order');
    }
  });

  fam('R', () => {
    const roofOf = (f, id) => f.roofs.find((r) => r.id === id);
    const slices = (f, id) => f.raised.filter((d) => d.kind === 'roof' && d.building === id).length;
    const out = frame('_kit_town', { x: 11, y: 9 }, {}, wide);
    ok('R1', out.heroBuilding === null && roofOf(out, 'smithy').alpha === 1 && roofOf(out, 'mill').alpha === 1 && slices(out, 'smithy') > 0 && slices(out, 'mill') > 0,
      'outside, both roofs must be drawn');
    const inSmithy = frame('_kit_town', { x: 3, y: 3 }, {}, wide);
    ok('R1', inSmithy.heroBuilding === 'smithy' && slices(inSmithy, 'smithy') === 0 && slices(inSmithy, 'mill') > 0, 'inside the smithy, only the smithy roof lifts');
    const peer = frame('_kit_town', { x: 11, y: 9 }, { peers: [{ x: 3, y: 3 }, { x: 15, y: 2 }] }, wide);
    ok('R2', slices(peer, 'smithy') > 0 && slices(peer, 'mill') > 0 && peer.heroBuilding === null, 'a PEER inside a building must never lift its roof');
    const inside = frame('_kit_home', { x: 6, y: 7 }, {}, wide);
    const southRow = inside.sprites.filter((d) => d.ty === 10 && d.tx > 2 && d.tx < 13 && (d.kind === 'stub' || d.kind === 'wall' || d.kind === 'door'));
    ok('R3', southRow.length === 9 && southRow.every((d) => d.id === 'plank_stub') && !southRow.some((d) => d.tx === 8),
      'inside, the cottage\'s south wall is plank_stub with the doorway open (' + southRow.map((d) => d.id + '@' + d.tx).join(' ') + ')');
    ok('R3', inside.sprites.filter((d) => d.ty === 1 && d.id === 'plank_wall').length === 10, 'inside, the cottage\'s north wall is its full face');
    const front = inside.sprites.filter((d) => d.ty === 5 && d.tx >= 16 && d.tx <= 20 && d.kind === 'wall').map((d) => d.id);
    ok('R3', front.length === 5 && front.includes('timber_wall_door') && front.includes('timber_wall_window'), 'the neighbour shows its front face while you are in your cottage (' + front.join(' ') + ')');
    const st = M.roofs.stepAlpha;
    /* R5 a PAINTED building (the shipped cottage: walls and floor in the ground art) draws no kit and no roof */
    const painted = frame('home_cottage', { x: 6, y: 7 }, {}, wide);
    ok('R5', !painted.sprites.some((d) => d.kind === 'wall' || d.kind === 'stub' || d.kind === 'door') && !painted.raised.some((d) => d.kind === 'roof' && d.building === 'cottage'),
      'a painted building must draw no wall slice, stub, door or roof (its walls are the ground art)');
    ok('R4', st(1, 0, 75) === 0.5 && st(1, 0, 150) === 0 && st(1, 0, 900) === 0 && st(0, 1, 75) === 0.5 && M.roofs.ROOF_FADE_MS === 150, 'the roof fade is 150 ms linear and clamps');
  });

  fam('S', () => {
    const e = M.shadows.ellipseShadow({ w: 24, h: 8, dx: 5, dy: 6 }, 100, 50);
    ok('S1', e.cx === 103 && e.cy === 55 && e.w === 24 && e.h === 8, 'the ellipse sits on the contact point as the stills place it (got ' + JSON.stringify(e) + ')');
    const f = frame('mill_cellar', { x: 10, y: 7 });
    const hero = f.sprites[heroIdx(f)];
    const hs = book.sprite(HERO);
    ok('S1', f.shadows.some((s) => s.type === 'ellipse' && s.w === hs.shadow.w && s.cx === hero.x + hs.anchor[0] + hs.shadow.dx - 2), 'the hero\'s shadow must be its manifest ellipse at its contact point');
    const [x0, y0] = M.shadows.castPoint(50, 100, 100), [x1, y1] = M.shadows.castPoint(50, 90, 100), [x2, y2] = M.shadows.castPoint(50, 80, 100);
    ok('S2', x0 === 50 && y0 === 100 && x1 > 50 && y1 > 100 && Math.abs((x2 - 50) - 2 * (x1 - 50)) < 1e-9 && Math.abs((y2 - 100) - 2 * (y1 - 100)) < 1e-9,
      'a cast shadow keeps its foot and falls down-right in proportion to height');
    const [a, b, c, d, ee, ff] = M.shadows.castMatrix(100);
    ok('S2', Math.abs(a * 50 + c * 80 + ee - x2) < 1e-9 && Math.abs(b * 50 + d * 80 + ff - y2) < 1e-9, 'castMatrix must be castPoint as a canvas transform');
    ok('S2', frame('town_common', { x: 11, y: 9 }, {}, wide).shadows.some((s) => s.type === 'cast'), 'the Common\'s trees and lamps must cast');
    ok('S3', (M.canvasSrc.match(/drawImage\(shade\.c/g) || []).length === 1 && /source-in/.test(M.canvasSrc), 'every shadow must go into ONE mask, flattened to one tone, composited once');
    /* the style-1 torches hang at hover 0 (their image already sits where PixelLab hangs it), so the
       rule is proven on the shipped torch planted with a hover */
    const man = JSON.parse(JSON.stringify(M.manifests));
    const tset = Object.keys(man).find((k) => man[k].sprites.wall_torch);
    man[tset].sprites.wall_torch.hover = 12;
    const hung = M.bookm.createBook(man);
    const hTables = Object.assign({}, tables, { sprites: hung.sprites });
    const hb = M.nullb.createNullBackend({ book: hung, tables: hTables });
    hb.mount(); hb.setMap(M.mapc.compileMap(rows.mill_cellar, hTables)); hb.sync({ hero: { x: 10, y: 7 }, name: 'Hero', t: 0 });
    const hf = hb.snapshot().last;
    const torch = hf.sprites.concat(hf.raised).find((dd) => dd.id === 'wall_torch' && dd.tx === 6);
    const ts = hung.sprite('wall_torch');
    ok('S4', torch && ts.hover === 12 && torch.y === 2 * T + T - 1 - ts.anchor[1] - ts.hover, 'a hung sprite is drawn its hover above the floor line');
  });

  fam('C', () => {
    /* ONE PIXEL DENSITY PER SCREEN CLASS: x2 CSS px per art pixel on the desktop
       and the phone, x3 only on a window wider than 2400 and at least 1200 high; device px = density x DPR. */
    const table = [[1440, 1, 2], [1920, 1, 2], [922, 1, 2], [922, 3, 6], [1440, 2, 4], [1366, 1.5, 3], [2400, 1, 2], [2560, 1, 3], [3840, 2, 6], [0, 1, 2]];
    for (const [w, dd, z] of table) ok('C1', M.camera.zoomFor(w, dd) === z, 'zoomFor(' + w + ', ' + dd + ') is ' + M.camera.zoomFor(w, dd) + ', want ' + z);
    /* AN ULTRAWIDE KEEPS x2 (Tyler 2026-12-26, live at 2560x911: x3, the back heroes under the action bar; 1920x911 drew x2). [width, height, step] */
    for (const [w, hgt, z] of [[2560, 911, 2], [2560, 1080, 2], [3440, 1080, 2], [1920, 911, 2], [2560, 1200, 3], [2560, 1271, 3], [3440, 1271, 3], [3840, 2160, 3]])
      ok('C1', M.camera.zoomFor(w, 1, undefined, null, hgt) === z, 'a ' + w + 'x' + hgt + ' window draws x' + M.camera.zoomFor(w, 1, undefined, null, hgt) + ', want x' + z);
    ok('C1', M.camera.zoomFor(2560, 1, undefined, 1, 911) === 1, 'the viewer\'s own pick still wins on an ultrawide');
    /* ONE TILE SIZE, ANY GRID: the 64 px sandbox grid (hd64) is drawn at x1, so its tile is the base
       tile on screen (64 CSS px); above WIDE_CSS it stays x1 (96 / 64 is not whole). */
    const hd = M.budget.GRIDS.hd64;
    const hdTable = [[1440, 1, 1], [1920, 1, 1], [922, 1, 1], [922, 3, 3], [1440, 2, 2], [2560, 1, 1], [3840, 2, 2]];
    for (const [w, dd, z] of hdTable) ok('C1', M.camera.zoomFor(w, dd, hd) === z, 'hd64 zoomFor(' + w + ', ' + dd + ') is ' + M.camera.zoomFor(w, dd, hd) + ', want ' + z);
    for (const w of [922, 1440, 1920]) ok('C1', M.camera.zoomFor(w, 1, hd) * hd.T === M.camera.zoomFor(w, 1) * M.budget.GRIDS.base.T,
      'at ' + w + ' CSS px a sandbox tile must be the base tile on screen');
    ok('C1', M.camera.zoomFor(1440, 1, M.budget.GRIDS.base) === M.camera.zoomFor(1440, 1), 'the base grid, named or not, is the same zoom');
    /* THE VIEWER'S TOWN ZOOM (Tyler 2026-10-26): a whole pick rounds to whole device px, a fractional one is kept */
    const picks = [[2560, 1, 1, 1], [2560, 1, 2, 2], [1440, 1.25, 1, 1], [1440, 2, 1, 2], [2560, 1, 1.5, 1.5], [1280, 2, 1.5, 3], [922, 3, 2, 6]];
    for (const [w, dd, p, z] of picks) ok('C1', M.camera.zoomFor(w, dd, undefined, p) === z, 'zoomFor(' + w + ', ' + dd + ', pick ' + p + ') is ' + M.camera.zoomFor(w, dd, undefined, p) + ', want ' + z);
    ok('C1', M.camera.zoomFor(2560, 1, undefined, null) === 3 && M.camera.zoomFor(2560, 1, undefined, 0) === 3, 'no pick: the screen class\'s zoom');
    /* x1.5: the compose origin on an even art px, so the blit offset is a whole device px and an art pixel's 1-or-2 px
       width is the WORLD's (a 1-device-px camera step moves the world one device px; nothing re-cuts) */
    {
      let prev = null;
      for (let k = 0; k <= 9; k++) {
        const cam = { x: 100 + k / 1.5, y: 40 }, p = M.camera.blitPlan(cam, 1.5, T);
        const sx = (334 - p.ox) * 1.5 + p.dx;
        ok('C2', Number.isInteger(p.dx) && p.ox % 2 === 0 && sx === 334 * 1.5 - Math.round(cam.x * 1.5), 'the x1.5 blit does not keep the world\'s pixel grid (k ' + k + ': ox ' + p.ox + ' dx ' + p.dx + ')');
        if (prev !== null) ok('C2', prev - sx === 1, 'a 1/z art-px camera move at x1.5 must move the world one device pixel');
        prev = sx;
      }
    }
    /* ...and never per scene or room: the canvas sets z in measure() from the window and the map's ART GRID
       (nothing else of the map; a hunt's whole-step auto zoom, camera.js autoHuntZoom, is a pick like the viewer's) and nowhere else, and no room frame reaches it */
    const draws = M.canvasSrc.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    ok('C6', (draws.match(/(?<!let )\bz = /g) || []).length === 1 && /z = zoomFor\(win\.innerWidth \* size, dpr \/ size, map && map\.grid, \(map && map\.kind === 'hunt' && autoPick\) \|\| zoomPick \|\| \(phoneLook\(doc\) \? phoneZoom\(dpr \/ size\) : null\), win\.innerHeight \* size\);/.test(draws) && !/fitZoom|map\.frame/.test(draws),
      'the canvas must take ONE zoom from the window and the map\'s grid (measure) and never a per-room or fitted one');
    ok('C6', !('fitZoom' in M.camera) && !('frameCentre' in M.camera), 'the fitted zoom is gone (WORLD_SHELL §1: fitZoom is removed)');
    for (let z = 2; z <= 5; z++) {
      let prev = null;
      for (let k = 0; k <= 3 * z; k++) {
        const cam = { x: 100 + k / z, y: 40 + k / z };
        const p = M.camera.blitPlan(cam, z, T);
        const X = 333;
        const sx = (X - p.ox) * z + p.dx;
        ok('C2', Number.isInteger(p.dx) && Number.isInteger(p.ox) && sx === X * z - Math.round(cam.x * z), 'the blit at z=' + z + ' does not land a world pixel on a whole device pixel');
        if (prev !== null) ok('C2', prev - sx === 1, 'a 1/z art-px camera move must move the world exactly one device pixel (z=' + z + ')');
        prev = sx;
        ok('C3', p.dx <= -T * z && p.dx > -(T + 1) * z, 'the compose origin must carry one tile of overscan');
      }
    }
    const fv = M.camera.frameView({ x: 3, y: 3 }, 1240 / 3, 698 / 3, { w: 28, h: 18 }, 3, T);
    ok('C3', (1240 - fv.plan.dx) / 3 <= fv.view.w && (698 - fv.plan.dy) / 3 <= fv.view.h, 'the compose region must cover the screen after the blit offset');
    const small = M.camera.follow({ x: 0, y: 0 }, { w: 400, h: 300 }, { w: 200, h: 100 });
    ok('C4', small.x === -100 && small.y === -100, 'a world smaller than the view is centred');
    const edge = M.camera.follow({ x: 5, y: 5 }, { w: 100, h: 100 }, { w: 1000, h: 1000 });
    ok('C4', edge.x === 0 && edge.y === 0, 'the camera clamps at the world edge');

    /* C7 THE CAMERA INSET (WORLD_SHELL §1): a docked window (340 CSS px = 170 art px
       at x2) covers the right of the stage. On every tile of every walked map, with
       the camera leaning toward the map's focus as walk-scene.js leans it, the hero
       stands in the UNCOVERED part — on the phone stage and the desktop one; a room
       that fits the uncovered part is centred in it, and one that does not keeps the
       uncovered view inside the room. */
    const dock = { right: 170 };
    /* the uncovered part, from the camera alone: the view minus the docked strip on its right */
    const openOf = (fv, vw, vh) => ({ x: fv.cam.x, y: fv.cam.y, w: vw - dock.right, h: vh });
    const inOpen = (o, hx, hy) => { const cx = (hx + 0.5) * T, cy = (hy + 0.5) * T; return cx >= o.x && cx <= o.x + o.w && cy >= o.y && cy <= o.y + o.h; };
    for (const [stage, vw, vh] of [['922x423 phone', 834 / 2, 277 / 2], ['1440x900 desktop', 1240 / 2, 693 / 2]]) {
      for (const id of ['town_common', 'home_cottage']) {
        const m = compiled(id), f = m.focus;
        let bad = null, n = 0;
        for (let y = 0; y < m.h && !bad; y++) for (let x = 0; x < m.w && !bad; x++) {
          const look = f ? { x: x + (f[0] - x) * 0.5, y: y + (f[1] - y) * 0.5 } : { x, y };
          const o = openOf(M.camera.frameView(look, vw, vh, m, 2, T, { inset: dock, keep: { x, y } }), vw, vh);
          n++;
          if (!inOpen(o, x, y)) bad = [x, y, o];
        }
        ok('C7', !bad && n > 100, stage + ' ' + id + ': the hero on ' + JSON.stringify(bad) + ' stands under the docked window');
      }
    }
    /* C8 NO VOID (Tyler 10-18: "a black area to the right where the camera goes off the map").
       A docked window is shorter than the World, so the strip under it shows around it: on a
       map at least as big as the whole view, the WHOLE view stays on the map for every hero
       tile but the ones within the window's width of the far edge (there the hero wins, C7). */
    for (const [stage, vw, vh] of [['922x423 phone', 834 / 2, 277 / 2], ['1440x900 desktop', 1240 / 2, 693 / 2]]) {
      const m = compiled('town_common'), f = m.focus;
      if (m.w * T < vw || m.h * T < vh) continue;
      let bad = null, n = 0;
      for (let y = 0; y < m.h && !bad; y++) for (let x = 0; x < m.w - Math.ceil(dock.right / T) - 2 && !bad; x++) {
        const look = f ? { x: x + (f[0] - x) * 0.5, y: y + (f[1] - y) * 0.5 } : { x, y };
        const fv = M.camera.frameView(look, vw, vh, m, 2, T, { inset: dock, keep: { x, y } });
        n++;
        if (fv.cam.x < -0.5 || fv.cam.y < -0.5 || fv.cam.x + vw > m.w * T + 0.5 || fv.cam.y + vh > m.h * T + 0.5) bad = [x, y, fv.cam];
      }
      ok('C8', !bad && n > 100, stage + ' town_common: with a window docked, the hero on ' + JSON.stringify(bad) + ' shows the void past the map edge');
    }
    /* A hunt map smaller than the uncovered World is centred in that part, not in the whole stage (the docked window's strip counts). */
    const cellar = compiled('mill_cellar');
    const bo = openOf(M.camera.frameView({ x: 10, y: 6 }, 2400 / 2, 1400 / 2, cellar, 2, T, { inset: dock, keep: { x: 10, y: 6 } }), 2400 / 2, 1400 / 2);
    ok('C7', Math.abs(bo.x + bo.w / 2 - cellar.w * T / 2) <= 0.5 && Math.abs(bo.y + bo.h / 2 - cellar.h * T / 2) <= 0.5,
      'a hunt map smaller than the uncovered World must be centred in it, not in the whole stage: open ' + JSON.stringify(bo));
    /* ...and a town room smaller than the uncovered World is centred in that part, not the whole stage (one-sided window) */
    const sr = M.camera.follow({ x: 100, y: 50 }, { w: 600, h: 400 }, { w: 200, h: 100 }, { left: 200, right: 0, top: 0, bottom: 0 }, null, 0);
    ok('C7', Math.abs(sr.x + 200 + 200 - 100) <= 0.5, 'a small room must be centred in the uncovered World: cam ' + JSON.stringify(sr));

    /* C9 THE HUNT CAMERA IS BOUNDED BY THE MAP (Coordinator 2026-12-09: half the screen black at the Mill Cellar's edge).
       Every open tile of every hunt map, on the stages the three sizes measure (local world, 2026-11-19: the World's box
       and the hunt inset, CSS px at x2; the phone with the coach card's strip and without): on an axis where the map's art
       is longer than the uncovered World, that part stays on the art (no void beside the hero); where it is shorter, the
       art is centred in that part. The viewed hero always stands inside the uncovered World. */
    const STAGES = [['1440x900', 1422, 828, { left: 272, right: 302, top: 54, bottom: 180 }], ['1280x800', 1262, 728, { left: 272, right: 302, top: 54, bottom: 180 }],
      ['922x423 + coach', 904, 371, { left: 116, right: 325, top: 60, bottom: 93 }], ['922x423', 904, 371, { left: 116, right: 0, top: 60, bottom: 93 }]];
    const KEEP = 1.5 * T;   // the hero's tile and the tiles touching it: 1.5 tiles from its middle (camera.js HUNT_KEEP_TILES)
    const HUNT_DEAD_ZONE = T / 2;   // how far off the middle the viewed hero may stand
    for (const [stage, W, H, css] of STAGES) {
      const vw = W / 2, vh = H / 2, ins = { left: css.left / 2, right: css.right / 2, top: css.top / 2, bottom: css.bottom / 2 };
      const ax = [['x', vw, ins.left, ins.right, 'w'], ['y', vh, ins.top, ins.bottom, 'h']];
      let bad = null, n = 0;
      for (const id of Object.keys(rows).filter((k) => rows[k].kind === 'hunt')) {
        const m = compiled(id);
        for (let y = 0; y < m.h && !bad; y++) for (let x = 0; x < m.w && !bad; x++) {
          if (m.mask[y * m.w + x] && !(m.spawns.some(([sx, sy]) => sx === x && sy === y))) continue;
          const fv = M.camera.frameView({ x, y }, vw, vh, m, 2, T, { inset: ins, keep: { x, y } });
          n++;
          for (const [k, v, a, b, len] of ax) {
            const c = fv.cam[k], u = v - a - b, hero = ((k === 'x' ? x : y) + 0.5) * T, art = m[len] * T, lo = c + a;
            if (hero < lo || hero > lo + u) { bad = [id, x, y, k, 'the hero outside the uncovered World', Math.round(hero - lo), Math.round(u)]; break; }
            if (art >= u ? (lo < -0.5 || lo + u > art + 0.5) : Math.abs(lo + u / 2 - art / 2) > 0.5) { bad = [id, x, y, k, art >= u ? 'void beside the hero: the uncovered World past the map' : 'a map smaller than the World not centred', Math.round(lo), Math.round(u), art]; break; }
          }
        }
      }
      ok('C9', !bad && n > 1000, stage + ': ' + JSON.stringify(bad));
    }
    /* C9 on an ultrawide (owner's v0.3.53, 2026-12-26: Mosslight Glade ended in a dark strip beside the Party panel): the panels are shorter than the
       strips they cover, so the World shows there too. At every monster's stand, the whole view stays on the art as far as the viewed hero keeps
       ART_KEEP_TILES of open World beside it. The World's box and inset are the ones measured there, CSS px at x3. */
    {
      const z = 3, vw = 3440 / z, vh = 1440 / z, a = 330 / z, b = 386 / z, ins = { left: a, right: b, top: 88 / z, bottom: 155 / z }, KEPT = M.camera.ART_KEEP_TILES * T;
      let bad = null, n = 0;
      for (const id of Object.keys(rows).filter((k) => rows[k].kind === 'hunt')) {
        const m = compiled(id), art = m.w * T;
        if (art < vw) continue;
        for (const [x, y] of m.spawns) {
          const c = M.camera.frameView({ x, y }, vw, vh, m, z, T, { inset: ins, keep: { x, y } }).cam.x, hero = (x + 0.5) * T, left = hero - c - a, right = c + vw - b - hero;
          n++;
          if (!bad && ((c < -0.5 && left > KEPT + 0.5) || (c + vw > art + 0.5 && right > KEPT + 0.5))) bad = [id, x, y, 'World past the map with room to spare', Math.round(c), Math.round(c + vw - art)];
          if (!bad && Math.min(left, right) < Math.min(KEPT, hero, art - hero) - 0.5) bad = [id, x, y, 'the hero pressed to a panel', Math.round(left), Math.round(right)];
        }
      }
      ok('C9', !bad && n > 100, 'ultrawide: ' + JSON.stringify(bad) + ' of ' + n);
    }

    /* C11 DYNAMIC FRAMING (Tyler's #1 visual priority 2026-12-06). The hunt camera looks from the hero toward its fight's
       middle, FIGHT_LEAN of the way and never more than FIGHT_LEAN_MAX_TILES an axis (the dead zone); alone, at the hero.
       The auto zoom closes in to x3 only where the World shows 13 x 7 tiles at x3 and the fight fits with its pad; a big
       pull steps back to the screen class's. The eased follow glides a short move and cuts a far one. */
    {
      const C = M.camera, h = { x: 10, y: 10 };
      ok('C11', C.fightLook(h, []) === h && C.fightLook(h, null) === h, 'a hero alone is looked at itself');
      const one = C.fightLook(h, [{ x: 12, y: 10 }]);
      ok('C11', Math.abs(one.x - (10 + 2 * C.FIGHT_LEAN)) < 1e-9 && one.y === 10, 'a foe two tiles east leans the camera FIGHT_LEAN of the way: ' + JSON.stringify(one));
      const far = C.fightLook(h, [{ x: 17, y: 3 }]);
      ok('C11', far.x === 10 + C.FIGHT_LEAN_MAX_TILES && far.y === 10 - C.FIGHT_LEAN_MAX_TILES, 'a far pull leans at most the dead zone: ' + JSON.stringify(far));
      const quiet = C.autoHuntZoom(1800, 1000, h, [{ x: 11, y: 10 }], 2), pull = C.autoHuntZoom(1800, 1000, h, [{ x: 4, y: 10 }, { x: 16, y: 10 }], 2);
      ok('C11', quiet === 3 && pull === 2, 'on a 1800 x 1000 World a close fight takes x3 (' + quiet + ') and a 13-tile pull x2 (' + pull + ')');
      ok('C11', C.autoHuntZoom(1100, 560, h, [], 2) === 2, 'a 1280x720 World (1100 x 560 uncovered) never closes in: under 13 x 7 tiles at x3');
      ok('C11', C.autoHuntZoom(1200, 700, h, [], 2) === 2, 'a World 12.5 tiles wide at x3 never closes in, even with a lone hero that fits');
      /* THE WIDE STEP (hunting review 2026-12-23 H169): a party with the medallion 260 px up a World 641 px high is drawn one step out, at 768 it is not; no height said (a lone hero, a viewer's own pick, no medallion): never */
      const wide = [381, 508, null].map((over) => C.autoHuntZoom(806, 336, h, [{ x: 11, y: 10 }], 2, over)).concat(C.autoHuntZoom(806, 336, h, [], 1, 381));
      ok('C11', wide.join() === '1,2,2,1', 'a hunt over a medallion at 641 px, at 768 px, with no height said, and from x1: x' + wide.join(' x'));
      ok('C11', C.autoHuntZoom(1800, 1000, h, [{ x: 11, y: 10 }], 2, null, false) === 2, 'an ultrawide closed in on a small fight: its width let x3 in');
      const g = C.followCam({ x: 0, y: 0 }, { x: 32, y: 0 }, 16, 32);
      ok('C11', g.x > 0 && g.x < 16, 'a one-tile move glides (one frame: ' + g.x + ' px of 32)');
      ok('C11', C.followCam({ x: 0, y: 0 }, { x: 32 * (C.FOLLOW_SNAP_TILES + 1), y: 0 }, 16, 32).x === 32 * (C.FOLLOW_SNAP_TILES + 1), 'a far target (a hero switch) is cut to');
      let c = { x: 0, y: 0 };
      for (let i = 0; i < 120; i++) c = C.followCam(c, { x: 32, y: 0 }, 16, 32);
      ok('C11', c.x === 32, 'two seconds on, the follow has settled exactly (a held frame stops painting): ' + c.x);
    }

    /* C12 THE FIGHT IN VIEW ON A PHONE (QA phone pass 2026-12-11: at 922x423 a Staff healer at Distance 5 watched an empty corridor, its
       fight under the hunt bar, the Party panel or the action bar). The 922x423 hunt stage (local world 2026-12-11, CSS px at x2: the World's
       box, the Party panel of four, the hunt bar and the action bar; a phone sheet's keep-only strip) on a hunt map, with the fight's monsters
       given (canvas-backend.js asks it on a phone only): a melee fight leaves the camera where it was; a pull 7 tiles west shows its middle and
       the hero's figure both; a pull 4 tiles north (no room for both: the World is 3.4 tiles tall) keeps the HERO whole, at the foot, the fight
       as near as that allows (owner 2026-12-18: the fight won, and the hero stood under the hunt bar or off the screen); an open sheet's strip is no
       room for the fight; a hero in its fight (under 3 tiles across, 1.5 up or down from its middle) keeps the hold. A monster's figure: half a tile across, a tile up, half down from its
       tile's middle; the hero's: three quarters across, its bar and name 1.25 up. */
    {
      const C = M.camera, map = { kind: 'hunt', w: 60, h: 40 }, vw = 904 / 2, vh = 371 / 2, ins = { left: 244 / 2, right: 0, top: 60 / 2, bottom: 93 / 2 };
      const hero = { x: 30, y: 20 };
      const frame = (foes, inset = ins) => C.frameView(C.fightLook(hero, foes), vw, vh, map, 2, T, { inset, keep: hero, foes }).cam;
      const part = (cam, inset = ins) => ({ x: [cam.x + inset.left, cam.x + vw - inset.right - ((inset.keep && inset.keep.right) || 0)], y: [cam.y + inset.top, cam.y + vh - inset.bottom] });
      const mid = (foes, k) => foes.reduce((s, p) => s + p[k], 0) / foes.length;
      const foeBox = (foes) => ({ x: [(mid(foes, 'x') + 0.5 - 0.5) * T, (mid(foes, 'x') + 0.5 + 0.5) * T], y: [(mid(foes, 'y') + 0.5 - 1) * T, (mid(foes, 'y') + 0.5 + 0.5) * T] });
      const heroBox = { x: [(hero.x + 0.5 - 0.75) * T, (hero.x + 0.5 + 0.75) * T], y: [(hero.y + 0.5 - 1.25) * T, (hero.y + 0.5 + 0.5) * T] };
      const inside = (b, p) => ['x', 'y'].every((k) => b[k][0] >= p[k][0] - 0.5 && b[k][1] <= p[k][1] + 0.5);
      const melee = [{ x: 29, y: 20 }];
      const a = frame(melee), b = C.frameView(C.fightLook(hero, melee), vw, vh, map, 2, T, { inset: ins, keep: hero }).cam;
      ok('C12', a.x === b.x && a.y === b.y, 'a melee fight moves the camera: ' + JSON.stringify([a, b]));
      const west = [{ x: 23, y: 20 }, { x: 23, y: 21 }];
      const w = part(frame(west));
      ok('C12', inside(foeBox(west), w) && inside(heroBox, w), 'a pull 7 tiles west of the hero: its middle ' + JSON.stringify(foeBox(west).x) + ' and the hero ' + JSON.stringify(heroBox.x) + ' in the World ' + JSON.stringify(w.x));
      const north = [{ x: 30, y: 16 }];
      const n = part(frame(north)), south = part(frame([{ x: 30, y: 24 }]));
      ok('C12', inside(heroBox, n) && Math.abs(n.y[1] - heroBox.y[1]) <= 0.5, 'a pull 4 tiles north of the hero: the hero ' + JSON.stringify(heroBox.y) + ' is not whole at the foot of the World ' + JSON.stringify(n.y));
      ok('C12', inside(heroBox, south) && Math.abs(south.y[0] - heroBox.y[0]) <= 0.5, 'a pull 4 tiles south of the hero: the hero ' + JSON.stringify(heroBox.y) + ' is not whole at the top of the World ' + JSON.stringify(south.y));
      const sheet = Object.assign({}, ins, { keep: { left: 0, right: 100, top: 0, bottom: 0 } }), east = [{ x: 35, y: 20 }];
      const e = part(frame(east, sheet), sheet);
      ok('C12', inside(foeBox(east), e) && inside(heroBox, e), 'a pull 5 tiles east beside an open sheet: its middle ' + JSON.stringify(foeBox(east).x) + ' and the hero clear of the sheet, in ' + JSON.stringify(e.x));
      ok('C12', JSON.stringify(frame([])) === JSON.stringify(C.frameView(hero, vw, vh, map, 2, T, { inset: ins, keep: hero }).cam), 'no monster near: the camera is the hero\'s');
      /* ...and a hero IN its fight keeps the hold across, its party round it (PH-10 at 844x390: the far side of a melee moved into view pushed the party
         member beside the hero under the Party panel): monsters 2 tiles west move nothing, nor do monsters 1 tile north. Two tiles NORTH the camera
         looks up to them, the hero whole, and moves nothing across (owner 2026-12-18: the whole fight under the hunt bar) */
      const held = (foes) => C.frameView(C.fightLook(hero, foes), vw, vh, map, 2, T, { inset: ins, keep: hero }).cam;
      for (const close of [[{ x: 28, y: 20 }], [{ x: 30, y: 19 }]]) { const c0 = frame(close), c1 = held(close); ok('C12', c0.x === c1.x && c0.y === c1.y, 'a hero in its fight moves the camera off its party: ' + JSON.stringify([c0, c1])); }
      const two = [{ x: 28, y: 18 }], t0 = frame(two), t1 = part(t0);
      ok('C12', t0.x === held(two).x && inside(heroBox, t1) && (mid(two, 'y') + 0.5) * T >= t1.y[0] + 0.25 * T, 'a fight 2 tiles north: its middle under the hunt bar, the hero cut, or the camera moved across: ' + JSON.stringify([t1, heroBox.y]));
    }

    /* C15 A CALM VIEW (Tyler 2026-12-23, his tank watched in Bellstone Cut: "the camera jerking around super quickly when the ranged are
       kiting"). A tank stands still while a shooter steps between two spots and a pack comes and goes: the view glides, never over
       LEAD_MAX_TILES_S, and barely turns; it comes to rest exactly where the frame with no glide stands; a hero walking alone is
       followed as fast as ever; a fresh view and a view back from a gap take the lean whole; a glide near the map's edge shows no more past it. */
    {
      const C = M.camera, map = { kind: 'hunt', w: 80, h: 80 }, vw = 960, vh = 540, ins = { left: 160, right: 140, top: 30, bottom: 58 }, dt = 1000 / 60;
      const at = (hero, near, lead, m = map) => C.frameView(C.fightLook(hero, near), vw, vh, m, 2, T, { inset: ins, keep: hero, lead, leadMs: dt });
      const tank = { x: 40, y: 40 }, kite = (i) => [{ x: 40 + 5 * (Math.floor(i / 60) % 2 ? 1 : -1), y: 44 }].concat(Math.floor(i / 150) % 2 ? [{ x: 41, y: 35 }, { x: 42, y: 35 }] : []);
      const play = (n, near, hero, calm) => {
        let lead = null, cam = null, top = 0, went = 0;
        for (let i = 0; i < n; i++) {
          const fv = at(hero(i), near(i), calm ? lead : undefined), next = C.followCam(cam, fv.cam, dt, T);
          lead = fv.lead;
          if (cam) { const v = Math.hypot(next.x - cam.x, next.y - cam.y); went += v / T; top = Math.max(top, v / T * 60); }
          cam = next;
        }
        return { cam, top, went };
      };
      const still = () => tank, jolt = play(900, kite, still, false), calm = play(900, kite, still, true);
      ok('C15', jolt.top > 6, 'CONTROL: with no glide this fight does not jolt the view (' + jolt.top.toFixed(1) + ' tiles/s)');
      ok('C15', calm.top <= C.LEAD_MAX_TILES_S + 0.01 && calm.went < 0.6 * jolt.went, 'a kiting party moves a standing tank\'s view at ' + calm.top.toFixed(1) + ' tiles/s, ' + calm.went.toFixed(1) + ' tiles in 15 s (' + jolt.went.toFixed(1) + ' with no glide)');
      const pack = [{ x: 45, y: 36 }], rest = play(360, (i) => (i < 30 ? [] : pack), still, true).cam, own = at(tank, pack, undefined).cam;
      ok('C15', rest.x === own.x && rest.y === own.y, 'the glide does not come to rest where the fight puts the view: ' + JSON.stringify([rest, own]));
      const walk = (i) => ({ x: 20 + i / 15, y: 40 }), a = play(400, () => [], walk, true).cam, b = play(400, () => [], walk, false).cam;
      ok('C15', Math.abs(a.x - b.x) < 0.01, 'a hero walking to the next fight is followed ' + (b.x - a.x).toFixed(1) + ' art px late');
      const fresh = at(tank, pack, null), gap = C.steadyLead({ x: 0, y: 0, vx: 0, vy: 0 }, { x: 64, y: 0 }, 1200, T);
      ok('C15', fresh.cam.x === own.x && fresh.cam.y === own.y && gap.x === 64, 'a fresh view, or one back from a gap, glides in from the hero');
      /* the lean held from a fight to the west, the hero now by the west edge: past the art no further than its own frame */
      const edge = at({ x: 10, y: 40 }, [], { x: -2 * T, y: 0, vx: 0, vy: 0 });
      ok('C15', edge.cam.x + ins.left >= -0.01, 'a glide shows ' + (-(edge.cam.x + ins.left)).toFixed(1) + ' art px past the map');
    }

    /* C10 THE GREAT HEARTH, A SHOWPIECE (Tyler's UI audit 2026-11-18: centred on a new hero at 1440x900, the town never
       showed the Hearth's chimney, banner and crest). The town's stages (the World's box and its action-bar inset):
       on a new hero's first stand (hearth_square's first) the camera looks up the Hearth until its top shows, or a clean cut of it
       (sites.js `cuts`: the banner's rod, or below its tail) does, or until the hero stands one tile over the bar (it can look no further; at 1440x900 the art, 390 px, is taller than the
       World over the bar, 325), and fits its width while the hero stays in the middle half. The owner 2026-12-22 put that stand
       before the fire (stations.js HEARTH_FRONT), three rows further south than the west flank beside it: at 1920x1080 it shows the
       Hearth from over its banner's flame down (HEARTH_FLAME_PX under the finial; the Hearth of 2026-12-25 stands 416 px, 26 taller); from the flank there, and three rows north of it at
       1440x900, the whole top shows. A World over the bar under half its height (the phone's 139 px)
       frames nothing: the camera stays on the hero. On every tile near it the hero stands in the uncovered World, and
       the walk off it hands the camera over smoothly. The framing is the ARRIVAL's (`arrival`, walk-scene.js; owner 2026-12-22, "hard to
       walk south, camera angle sucks": it stayed on the chimney, the hero at the World's foot): once walked off, the camera is the hero's own.
       Under ?ui=iron the medallion is a keep-only strip the hero stands clear of. */
    const town = compiled('town_common'), hs = town.shows.find((s) => s.id === 'great_hearth');
    /* its box is the art as compose.js places it (frameBox: the footprint's middle less the anchor across, the contact row less
       the measured height down), from the visible top, not the frame's */
    const ho = town.objects.find((o) => o.id === 'great_hearth'), hsp = book.sprite('great_hearth');
    ok('C10', !!hs && !!ho && hs.box.x === ho.x * T + Math.floor((ho.fw * T) / 2) - hsp.anchor[0] && hs.box.y === (ho.y + ho.fh) * T - 1 - hsp.height
      && hs.box.w === hsp.frame[0] && hs.box.h === hsp.height, 'the town names the Great Hearth a showpiece, its box the art drawn: ' + JSON.stringify(hs && hs.box));
    /* ...measured from the art's visible top: the Great Hearth of 2026-12-25 fills its frame, so its anchor is its height too. One 40 px shorter in the same frame tells them apart. */
    const low = M.mapc.compileMap(rows.town_common, Object.assign({}, tables, { sprites: Object.assign({}, tables.sprites, { great_hearth: Object.assign({}, tables.sprites.great_hearth, { height: hsp.height - 40 }) }) })).shows.find((s) => s.id === 'great_hearth');
    ok('C10', !!low && low.box.y === hs.box.y + 40 && low.box.h === hs.box.h - 40, 'a showpiece with bare rows over its art is boxed from the art, not the frame: ' + JSON.stringify(low && low.box));
    const idle = M.stations.STATION_BY_ID.hearth_square.stands, first = idle[0], flank = idle.find((p) => p[1] < first[1]);
    const HEARTH_FLAME_PX = 98;   // the flame on the banner, art px under the art's visible top
    const TOWN_STAGES = [['1440x900', 1422, 828, 178], ['1280x800', 1262, 728, 178], ['922x423', 904, 371, 93], ['1920x1080', 1902, 1008, 178]];
    for (const [stage, W, H, bar] of hs ? TOWN_STAGES : []) {
      const vw = W / 2, vh = H / 2, ins = { bottom: bar / 2 }, u = vh - ins.bottom;
      const at = (hx, hy) => M.camera.frameView({ x: hx, y: hy }, vw, vh, town, 2, T, { inset: ins, keep: { x: hx, y: hy }, arrival: { x: hx, y: hy, w: 1 } }).cam;
      const c = at(first[0], first[1]), hy = (first[1] + 0.5) * T - c.y, hx = (first[0] + 0.5) * T - c.x;
      ok('C10', hy >= T - 0.5 && hy <= u - T + 0.5 && hx >= T - 0.5 && hx <= vw - T + 0.5, stage + ': the new hero stands outside the World over the bar: ' + JSON.stringify([hx, hy]));
      if (2 * u < hs.box.h) ok('C10', Math.abs(hx - vw / 2) <= 0.5 && Math.abs(hy - u / 2) <= 0.5, stage + ': a World ' + u + ' px tall over the bar frames the Hearth anyway: hero ' + JSON.stringify([hx, hy]));
      else {
        const cut = hs.cuts.some((k) => Math.abs(c.y - hs.box.y - k) <= 0.5);   // a clean cut (sites.js `cuts`): never through a line of the art
        ok('C10', c.y <= hs.box.y + 0.5 || cut || Math.abs(hy - (u - T)) <= 0.5, stage + ': the camera stops short of the Hearth\'s top with the hero ' + (u - T - hy).toFixed(0) + ' px over the lowest it may stand');
        ok('C10', (c.x <= hs.box.x + 0.5 && c.x + vw >= hs.box.x + hs.box.w - 0.5) || Math.abs(hx - vw / 4) <= 0.5 || Math.abs(hx - 3 * vw / 4) <= 0.5,
          stage + ': the Hearth\'s width is cut with the hero ' + hx.toFixed(0) + ' px in, inside the middle half of ' + vw);
      }
      if (stage === '1920x1080') {
        ok('C10', c.y <= hs.box.y + HEARTH_FLAME_PX, stage + ': the flame on the Hearth\'s banner is cut by the World\'s top: camera ' + c.y + ', flame ' + (hs.box.y + HEARTH_FLAME_PX));
        ok('C10', at(flank[0], flank[1]).y <= hs.box.y + 0.5, stage + ': on the west flank the Hearth\'s top is off the World');
      }
      if (stage === '1440x900') ok('C10', at(flank[0], flank[1] - 3).y <= hs.box.y + 0.5, stage + ': three rows north of the west flank\'s first stand, the Hearth\'s top is off the World');
      const n = hs.near, f = hs.fade;
      let bad = null;
      for (let y = n.y - f; y < n.y + n.h + f && !bad; y++) for (let x = n.x - f; x < n.x + n.w + f && !bad; x++) {
        if (town.mask[y * town.w + x]) continue;
        const q = at(x, y), px = (x + 0.5) * T - q.x, py = (y + 0.5) * T - q.y;
        if (px < T - 0.5 || px > vw - T + 0.5 || py < T - 0.5 || py > u - T + 0.5) bad = [x, y, px, py, 'under the bar or off the World'];
        else if (px < vw / 4 - 0.5 || px > (3 * vw) / 4 + 0.5) bad = [x, y, px, py, 'out of the middle half across'];
      }
      ok('C10', !bad, stage + ': near the Hearth the hero stands ' + (bad ? bad[4] : '') + ': ' + JSON.stringify(bad));
      /* the walk off: the shipped scene's own frames, a step south held from the arrival, at 60 a second */
      const ws = M.walk.createWalkScene(town, { at: first, sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES, maps: rows });
      const camOf = (fr, keep) => M.camera.frameView(fr.hero, vw, vh, town, 2, T, { inset: Object.assign({}, ins, keep ? { keep } : {}), keep: fr.hero, arrival: fr.arrival }).cam;
      const still = ws.frame({ kind: 'town', walkers: [] }, 0);
      ok('C10', still.arrival && still.arrival.w === 1 && ws.frame({ kind: 'town', walkers: [] }, 60000).arrival.w === 1, stage + ': a hero that has not moved lost its arrival frame');
      ws.drive([0, 1], 60000);
      let prev = camOf(ws.frame({ kind: 'town', walkers: [] }, 60000)), jump = null, fr = null;
      for (let ms = 60016; ms < 62000; ms += 16) {
        fr = ws.frame({ kind: 'town', walkers: [] }, ms);
        const q = camOf(fr), d = Math.max(Math.abs(q.x - prev.x), Math.abs(q.y - prev.y)), py = (fr.hero.y + 0.5) * T - q.y;
        if (d > 8 || py > u - T / 2) jump = jump || [ms, d, py];
        prev = q;
      }
      ok('C10', !jump, stage + ': walking off the arrival the camera jumps, or the hero goes under the bar: ' + JSON.stringify(jump));
      ok('C10', fr.arrival === null && Math.abs((fr.hero.y + 0.5) * T - prev.y - u / 2) <= 1, stage + ': two seconds south of the Hearth the camera is not the hero\'s own: ' + ((fr.hero.y + 0.5) * T - prev.y) + ' of ' + u);
      /* the GAME's walk to the stand (a reload finds the hero off it): no step of the player's, so the Hearth is framed once it stands there */
      const back = M.walk.createWalkScene(town, { at: [first[0], first[1] + 5], sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES, maps: rows });
      back.goTo(first, 60000);
      let bf = back.frame({ kind: 'town', walkers: [] }, 60000), hop = null;
      ok('C10', bf.arrival === null, stage + ': the game walking the hero to its stand, the camera waits at the stand: ' + JSON.stringify(bf.arrival));
      prev = camOf(bf);
      for (let ms = 60016; ms < 64000; ms += 16) {
        bf = back.frame({ kind: 'town', walkers: [] }, ms);
        const q = camOf(bf), d = Math.max(Math.abs(q.x - prev.x), Math.abs(q.y - prev.y));
        if (d > 8) hop = hop || [ms, d];
        prev = q;
      }
      ok('C10', !hop && bf.arrival && bf.arrival.w === 1 && prev.x === c.x && prev.y === c.y, stage + ': walked back to its stand by the game, a hero does not see the Hearth as a new one does: ' + JSON.stringify([hop, bf.arrival, prev, c]));
      const lift = ins.bottom + 60, m = camOf(still, { bottom: lift });
      if (2 * u >= hs.box.h) ok('C10', (first[1] + 0.5) * T - m.y <= vh - lift - T + 0.5, stage + ': a new hero stands under the medallion');
    }
    /* C13 YOUR HERO IS NEVER LOST BEHIND A BUILDING (core/see-through.js; owner 2026-12-22: straight south of the Hearth the Barracks hid the hero whole) */
    {
      const S = M.seeThrough, walker = M.walk.createWalkScene(town, { at: first, sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES, maps: rows });
      walker.frame({ kind: 'town', walkers: [] }, 0); walker.drive([0, 1], 0);
      const end = walker.frame({ kind: 'town', walkers: [] }, 30000).hero, hides = S.coveredBy(town, end).map((i) => town.objects[i].id);
      ok('C13', hides.includes('square_barracks'), 'walking south from the Hearth ends at ' + end.x + ',' + end.y + ' with nothing see-through over it: ' + hides);
      ok('C13', S.coveredBy(town, { x: first[0], y: first[1] }).length === 0, 'a hero in the open at the Hearth fades something');
      const fade = S.createSeeThrough(), i = town.objects.findIndex((o) => o.id === 'square_barracks');
      fade.step(town, end, 0);
      const a = fade.step(town, end, 50)[i], b = fade.step(town, end, 1000)[i];
      ok('C13', a < 1 && a > b && b === S.SEE_THROUGH, 'the Barracks does not fade to see-through: ' + a + ', ' + b);
      const drawn = M.compose.composeFrame(town, book, { hero: end, seeThrough: { [i]: b } }, { ox: end.x * T - 300, oy: end.y * T - 200, w: 600, h: 400 }, tables, T).sprites.find((d) => d.id === 'square_barracks');
      ok('C13', drawn && drawn.alpha === b, 'the frame draws the Barracks at ' + (drawn && drawn.alpha));
      ok('C13', fade.step(town, { x: first[0], y: first[1] }, 1000) === null, 'the Barracks stays see-through once the hero is out from behind it');
      /* ...and on a hunt (2026-12-26: a hero fought unseen behind a pine): the World asks on every map, and a tile behind Wickstead's trees fades them */
      const field = M.mapc.compileMap(M.maps.WORLD_MAPS.find((m) => m.id === 'wickstead'), { materials: M.terrain.MATERIALS, sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES, lights: M.terrain.LIGHTS });
      const behind = [...field.mask.keys()].map((n) => ({ x: n % field.w, y: Math.floor(n / field.w) })).find((c) => !field.mask[c.y * field.w + c.x] && S.coveredBy(field, c).length);
      ok('C13', behind, 'no open tile of Wickstead is behind anything: the check reads nothing');
      const over = behind && S.createSeeThrough().step(field, behind, 1000), at = over && Number(Object.keys(over)[0]);
      const tree = over && M.compose.composeFrame(field, book, { hero: behind, seeThrough: over }, { ox: behind.x * field.T - 300, oy: behind.y * field.T - 200, w: 600, h: 400 }, tables, field.T).sprites.find((d) => d.id === field.objects[at].id && d.tx === field.objects[at].x && d.ty === field.objects[at].y);
      ok('C13', tree && tree.alpha === S.SEE_THROUGH, 'on a hunt a hero stands unseen behind ' + (over && field.objects[at].id) + ' (drawn at ' + (tree && tree.alpha) + ')');
      ok('C13', /\n {4}cast\.seeThrough = seeThrough\.step\(map, cast\.hero, dt\);/.test(M.bootSrc), 'the World leaves a kind of map out of the see-through (world-boot.js)');
    }
    /* C14 A TAP ON THE FIRE'S CHIMNEY WALKS THE HERO BEFORE THE FIRE, never into the stonework (town review T15; the new interface's `front`) */
    {
      const stone = { id: 'great_hearth', tx: 112, ty: 45, ref: null }, up = { tile: [117, 41], hits: [stone] };
      /* the fire, its own picture over the stonework, tapped at its foot and at its tip */
      const fire = [[117, 46], [117, 44]].map((tile) => ({ tile, hits: [{ id: 'hearth_fire', tx: 117, ty: 48, ref: null }, stone] }));
      const endOf = (front, tap = up) => {
        const w = M.walk.createWalkScene(town, { at: [first[0], first[1] + 3], sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES, maps: rows, front });
        w.frame({ kind: 'town', walkers: [] }, 0);
        const act = w.tap(tap, 0);
        const h = w.frame({ kind: 'town', walkers: [] }, 60000).hero;
        return { kind: act.kind, x: h.x, y: h.y };
      };
      const now = endOf(() => true), off = endOf(() => false), foot = 45 + book.sprites.great_hearth.footprint[1];
      ok('C14', now.kind === 'window' && now.y >= foot && now.y <= foot + 2 && Math.abs(now.x - 117) <= 2, 'a tap on the chimney ends with the hero at ' + JSON.stringify(now) + ', the fire\'s foot at row ' + foot);
      for (const tap of fire) { const at = endOf(() => true, tap); ok('C14', at.kind === 'window' && at.y >= foot && at.y <= foot + 2 && Math.abs(at.x - 117) <= 2, 'a tap on the fire at row ' + tap.tile[1] + ' ends with the hero at ' + JSON.stringify(at)); }
      ok('C14', off.y < foot, 'CONTROL: with the switch off the hero goes where it went: ' + JSON.stringify(off));
    }
    ok('C5', M.camera.fpsFor(true) === 30 && M.camera.fpsFor(false) === 60, '30 fps on the phone query, 60 elsewhere');
    ok('C5', M.mobileQ.MOBILE_QUERY === '(max-width: 540px), (max-height: 540px) and (max-width: 1024px)' && M.worldCss.includes('@media ' + M.mobileQ.MOBILE_QUERY),
      'the 30 fps query must be the canonical mobile query world.css uses');
  });

  fam('L', () => {
    const ids = M.maps.WORLD_MAPS.map((m) => m.id);
    ok('L0', new Set(ids).size === ids.length, 'two maps share an id');
    for (const m of M.maps.WORLD_MAPS) for (const p of M.mapc.lintMap(m, tables)) ok('L0', false, p.code + ' ' + p.msg);
    for (const [kind, id] of Object.entries(M.maps.SCENE_MAPS)) ok('L0', rows[id] && rows[id].kind === kind, 'SCENE_MAPS.' + kind + ' is not a ' + kind + ' map');
    for (const m of M.maps.WORLD_MAPS) for (const h of m.hunts) ok('L0', !!M.hunts.HUNT_INDEX[h] || (PITS.has(m.id) && h === m.id), m.id + ' renders unknown hunt ' + h);
    /* A STAGED map (maps/index.js STAGED_MAPS: a staged hunt's, its painted ground still to come) passes every
       rule but the ground art's: lintMap without `terrains`. Opening it is tests/hunt-core/forest-cave.mjs staged-until-art. */
    const stagedTables = Object.assign({}, tables, { terrains: null });
    /* L-GRID: a map on another grid draws nothing the engine measures in base art px (a planted face, wall kit or cellar light is red) */
    const sand = rows.sandbox_hd64;
    ok('L2', sand && sand.grid === 'hd64' && M.mapc.compileMap(sand, tables).T === 64, 'the sandbox map compiles on the 64 px grid');
    for (const [what, over] of [['a rock face', { faces: [{ x: 1, y: 1, id: 'sandbox_rocks' }] }], ['the cellar light', { light: 'cellar' }],
      ['a wall-kit building', { buildings: [{ id: 'b', rect: [20, 1, 4, 4], wall: 'timber', floor: 'plank_floor', doors: [[21, 4]], roof: { rect: [20, 1, 4, 4], kind: 'roof_wood' } }] }],
      ['an unknown grid', { grid: 'hd96' }]]) {
      ok('L2', M.mapc.lintMap(Object.assign({}, sand, over), tables).some((p) => p.code === 'L-GRID'), 'a sandbox row with ' + what + ' must be red on L-GRID');
    }
    for (const m of M.maps.STAGED_MAPS) {
      ok('L0', !ids.includes(m.id), m.id + ' is both shipped and staged');
      for (const p of M.mapc.lintMap(m, stagedTables)) ok('L0', false, p.code + ' ' + p.msg);
      for (const h of m.hunts) ok('L0', !!M.hunts.HUNT_INDEX[h] && M.hunts.HUNT_INDEX[h].staged === true, m.id + ' is staged but its hunt ' + h + ' is not');
    }
    const plant = (id, edit) => { const r = JSON.parse(JSON.stringify(rows[id] || fixtures[id])); edit(r); return M.mapc.lintMap(r, tables).map((p) => p.code); };
    const want = [
      ['a fractional object', 'L-WHOLE', 'mill_cellar', (r) => { r.objects[1].x = 4.5; }],
      ['an object offset (ox)', 'L-WHOLE', 'mill_cellar', (r) => { r.objects[1].ox = 4; }],
      ['a sprite no atlas carries', 'L-WHOLE', 'mill_cellar', (r) => { r.objects[1].id = 'no_such_sprite'; }],
      ['an open patrol path', 'L-PATH', 'mill_cellar', (r) => { r.path = [[6, 5], [20, 5], [20, 10], [7, 10]]; }],
      ['a path across rock', 'L-PATH', 'mill_cellar', (r) => { r.path = [[6, 5], [20, 5], [20, 13], [6, 13]]; }],
      ['a door on a corner', 'L-DOOR', 'home_cottage', (r) => { r.buildings[0].doors = [[13, 10]]; }],
      ['a door off the edge', 'L-DOOR', 'home_cottage', (r) => { r.buildings[0].doors = [[8, 5]]; }],
      ['a roof that is not the footprint', 'L-ROOF', '_kit_home', (r) => { r.buildings[0].roof.rect = [2, 1, 12, 9]; }],
      ['a stale mask hash', 'L-HASH', 'mill_cellar', (r) => { r.rows[10] = '###...#................#'; }],
      ['furniture north of a south wall', 'L-NORTH', 'home_cottage', (r) => { r.objects.find((o) => o.id === 'table').y = 9; }],
      ['an outdoor map with a treeless window', 'L-TREES', 'town_common', (r) => { r.objects = r.objects.filter((o) => o.id !== 'oak' && o.id !== 'pine'); }],
      /* only a window MOSTLY of green ground may go without a tree: a treeless meadow on the sea's edge is still red */
      ['a meadow with no tree, beside the sea', 'L-TREES', 'home_cottage', (r) => { r.objects = r.objects.filter((o) => o.id !== 'oak' && o.id !== 'pine');
        r.rows = r.rows.map((row, y) => (y < 7 ? row : row.replace(/[^.]/g, '.'))); }],
      ['a barrel on rock', 'L-SPACE', 'mill_cellar', (r) => { r.objects.push({ id: 'barrels', x: 1, y: 7 }); }],
      ['a walled-off strip of a walked map', 'L-REACH', 'home_cottage', (r) => { r.objects.push({ id: 'bush', x: 1, y: 11 }); }],
      ['an enterable building with no inside wall kit', 'L-KIT', '_kit_town', (r) => { delete r.buildings[0].closed; }],
      ['a focus off the map', 'L-WHOLE', 'town_common', (r) => { r.focus = [r.rows[0].length + 3, 7]; }],
      ['an ambient row seated a fraction across', 'L-WHOLE', 'town_common', (r) => { r.ambient[r.ambient.length - 1].dx = 2.5; }],
      ['an ambient row seated off its tile', 'L-WHOLE', 'town_common', (r) => { r.ambient[r.ambient.length - 1].dx = 17; }],
      ['a station hidden behind the well', 'L-COVER', 'town_common', (r) => { const w = r.objects.find((o) => o.id === 'well'); r.stations = Object.assign({}, r.stations, { combat: [w.x, w.y - 1] }); }],
      ['a hunt map drawn in placeholder tones', 'L-KIND', 'mill_cellar', (r) => { r.ground = null; }],
      ['a ground no atlas carries', 'L-KIND', 'town_common', (r) => { r.ground = 'town_ground'; }],
      ['a showpiece that names nothing placed there', 'L-SHOW', 'town_common', (r) => { r.shows[0].x += 1; }],
      ['a showpiece near tiles off the map', 'L-SHOW', 'town_common', (r) => { r.shows[0].near = [r.rows[0].length - 3, 37, 27, 14]; }],
      ['a showpiece on a hunt map', 'L-SHOW', 'mill_cellar', (r) => { r.shows = [{ id: 'millstone', x: 19, y: 4, near: [3, 3, 19, 9], fade: 2 }]; }],
      /* lane/solid-props (Tyler 2026-12-09, Wickstead's shed): the engine walks the grid's blocks, so a prop moved without them is walked through */
      ['a prop moved without its grid\'s blocks', 'L-BLOCKS', 'wickstead', (r) => { r.objects.find((o) => o.id === 'wk_hen_coop').x = 45; }],
      ['blocks on a walked map (the training dummy stands on his own prop)', 'L-BLOCKS', 'town_common', (r) => { r.blocks = [[66, 66, 1]]; }],
    ];
    for (const [what, code, id, edit] of want) ok('L1', plant(id, edit).includes(code), 'the lint did not reject ' + what + ' with ' + code);
  });

  fam('P', () => {
    const fp = M.path.findPath;
    ok('P1', fp(Uint8Array.from([0, 1, 0, 1, 0, 0, 0, 0, 0]), 3, 3, [0, 0], [1, 1]) === null, 'a diagonal squeezed between two walls must be refused');
    const p4 = fp(Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 0, 0]), 3, 3, [0, 0], [1, 1]);
    ok('P1', p4 && p4.length === 3, 'with one orthogonal wall the path must go around the corner, got ' + JSON.stringify(p4));
    const p5 = fp(new Uint8Array(25), 5, 5, [0, 0], [4, 4]);
    ok('P2', p5 && p5.length === 5 && JSON.stringify(p5) === JSON.stringify(fp(new Uint8Array(25), 5, 5, [0, 0], [4, 4])), 'an open diagonal is 5 steps and deterministic');
    const town = compiled('town_common');
    for (const [name, s] of Object.entries(town.stations)) ok('P3', !!fp(town.mask, town.w, town.h, town.start, s), 'no walk from the town start to the ' + name + ' station');
    const cel = compiled('mill_cellar');
    ok('P3', !!fp(cel.mask, cel.w, cel.h, cel.path[0], cel.path[Math.floor(cel.path.length / 2)]), 'no walk across the cellar loop');
  });

  fam('W', () => {
    const grid = (cells, w, h) => M.wang.vertexGrid((x, y) => cells.includes(x + ',' + y), w, h);
    const lone = grid(['2,2'], 5, 5);
    ok('W1', M.wang.tileKey(lone, 5, 2, 2) === '0000', 'a lone upper tile must melt into its surroundings (got ' + M.wang.tileKey(lone, 5, 2, 2) + ')');
    const all = [];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) all.push(x + ',' + y);
    const full = grid(all, 5, 5);
    ok('W1', [[0, 0], [2, 2], [4, 4]].every(([x, y]) => M.wang.tileKey(full, 5, x, y) === '1111'), 'a field of upper tiles must stay whole to the map edge');
    const half = grid(all.filter((k) => +k.split(',')[0] >= 2), 5, 5);
    ok('W1', M.wang.tileKey(half, 5, 1, 2) === '0000' && M.wang.tileKey(half, 5, 2, 2) === '0101' && M.wang.tileKey(half, 5, 3, 2) === '1111',
      'a straight edge reads NW NE SW SE on the first upper column (got ' + [1, 2, 3].map((x) => M.wang.tileKey(half, 5, x, 2)).join(' ') + ')');
    for (const id of Object.keys(rows)) {
      const g = M.compose.groundTiles(compiled(id), book, tables, T);
      const m = compiled(id);
      /* A town ahead of its ground art (ground: null) is a placeholder tone under every cell, and no art or void. */
      if (m.groundTerrain === null) {
        /* ...except its patches (Hearth Square's paving): art there, in the patch's own set */
        const inPatch = (x, y) => m.patches.some((p) => x >= p.rect.x && y >= p.rect.y && x < p.rect.x + p.rect.w && y < p.rect.y + p.rect.h);
        let patched = 0;
        for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (inPatch(x, y)) patched++;
        const toneOk = g.tones.every((t) => !inPatch(t.x / T, t.y / T) && t.m === m.ground[(t.y / T) * m.w + t.x / T]);
        /* a BLENDED ground (m.blend) adds its pairs' tiles on the dual grid (half a cell off), laid UNDER the patches */
        const mod = (v) => ((v % T) + T) % T;
        const half = g.tiles.filter((t) => mod(t.x) !== 0 || mod(t.y) !== 0), whole = g.tiles.filter((t) => mod(t.x) === 0 && mod(t.y) === 0);
        ok('W2', g.tones.length === m.ground.length - patched && toneOk && whole.length === patched && g.tiles.every((t) => t.set) && !g.voids.length
          && (m.blend ? half.every((t) => mod(t.x) === T / 2 && mod(t.y) === T / 2) && g.tiles.indexOf(whole[0]) > g.tiles.indexOf(half[half.length - 1]) : !half.length),
          id + ': a ground with no art must lay one placeholder tone per cell outside its patches, in its material, art on every patch cell, and blend tiles only on the dual grid under the patches');
        if (m.blend) {
          /* every cell of a material a blend pair draws (alias applied), outside the patches, is covered by its four dual tiles */
          const mats = new Set(m.blend.pairs.flatMap((id2) => [book.terrains[id2].lower, book.terrains[id2].upper]));
          const at = new Set(half.map((t) => (t.x - T / 2) / T + ',' + (t.y - T / 2) / T));
          const bare = [];
          for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
            const mat = m.ground[y * m.w + x];
            if (inPatch(x, y) || !mats.has(m.blend.alias[mat] || mat)) continue;
            if (![[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].every(([a, b]) => at.has(a + ',' + b))) bare.push(x + ',' + y);
          }
          ok('W2', !bare.length && m.blend.pairs.every((p) => book.terrains[p] && book.terrains[p].kind === 'wang16'),
            id + ': every cell a blend pair draws must be under its four dual tiles (bare: ' + bare.slice(0, 6).join(' ') + ')');
        }
        ok('W2', id !== 'town_common' || patched === 24 * 24, 'Hearth Square\'s paving (24 x 24) must be a patch of the town');
        /* the map's ambient loops (the Great Hearth's fire) play on the clock where the map puts them */
        for (const a of m.ambient) {
          const fx = (t) => (frame(id, { x: a.x, y: a.y + 2 }, { t }).fx || []).find((e) => e.id === a.id);
          const f0 = fx(0), f1 = fx(130);
          ok('W2', !!f0 && !!f1 && f0.cy === Math.round((a.y + 1) * T - 1 - a.lift) && f0.cx === Math.round((a.x + 0.5) * T + (a.dx || 0))
            && (f0.sx !== f1.sx || f0.sy !== f1.sy),
            id + ': the ambient ' + a.id + ' at ' + a.x + ',' + a.y + ' must be drawn, lifted ' + a.lift + ' px and ' + (a.dx || 0) + ' across, and loop on the clock');
          /* an object standing on art (the Hearth Chest on the Hearth's ledge, lane/fix137-hearth-chest-art) keeps its manifest ellipse,
             at its foot by the one shadow rule (shadows.js), since the floor's mask lies under the art it stands on; a light casts none */
          const s = book.sprite(a.id), sh = s.blend !== 'add' && s.shadow && s.shadow.kind === 'ellipse' ? s.shadow : null;
          ok('W2', !f0 || (sh ? !!f0.shade && f0.shade.cx === f0.cx + sh.dx - 2 && f0.shade.cy === f0.cy + sh.dy - 1 && f0.shade.w === sh.w && f0.shade.h === sh.h
            : !f0.shade), id + ': the ambient ' + a.id + (sh ? ' must stand on its manifest ellipse at its foot' : ' must cast no shadow') + ', got ' + JSON.stringify(f0 && f0.shade));
        }
        ok('W2', id !== 'town_common' || m.ambient.some((a) => a.dx) && m.ambient.some((a) => book.sprite(a.id).shadow),
          'the town must keep an ambient row seated across a tile (dx) and one with a shadow (the Hearth Chest), or W2 proves neither');
        const css = M.tokensCss;
        const missing = [...new Set(m.ground)].filter((mat) => !['a', 'b'].every((k) => css.includes('--world-ground-' + mat + '-' + k + ':')));
        ok('W2', !missing.length, id + ': no placeholder tone token (src/styles/tokens.css --world-ground-<material>-a/-b) for ' + missing.join(', '));
        continue;
      }
      /* A painted ground (port-pixellab.mjs) is art under every cell, rock included: no void at all. */
      const painted = !!(book.terrains[m.groundTerrain] && book.terrains[m.groundTerrain].painted);
      const open = painted ? m.ground.length : m.ground.filter((mat) => !tables.materials[mat].solid).length;
      ok('W2', g.tiles.filter((t) => t.set).length >= open && g.voids.length === m.ground.length - open, id + ': the ground must cover every open tile with art and every rock tile with void' + (painted ? ' (painted: every tile with art)' : ''));
    }
    /* THE BLEND'S CORNERS (compose.js blendTiles), on a planted 4 x 3 town: grass | earth road | a river row, a cliff
       cell with no pair. The dual tile between four cells spells their materials; a hole (the cliff) takes its
       neighbours'; a third material is drawn as the member it pairs with. */
    {
      const rowsP = ['..==', '.^==', '~~..'], legend = { '.': 'grass', '=': 'earth', '~': 'water', '^': 'cliff' };
      const pm = { w: 4, h: 3, ground: rowsP.join('').split('').map((c) => legend[c]), blend: { pairs: ['ge', 'gw'], alias: {} } };
      const pb = { terrains: { ge: { kind: 'wang16', lower: 'grass', upper: 'earth' }, gw: { kind: 'wang16', lower: 'grass', upper: 'water' } },
        tile: (id, key) => ({ set: id + ':' + key, sx: 0, sy: 0 }) };
      const out = [];
      M.compose.blendTiles(pm, pb, T, () => false, out);
      const at = (x, y) => (out.find((t) => t.x === x * T + T / 2 && t.y === y * T + T / 2) || {}).set;
      const want = { '-1,-1': 'ge:0000', '1,-1': 'ge:0101', '1,0': 'ge:0111', '0,1': 'gw:0111', '2,1': 'ge:1100', '1,1': 'ge:1100' };
      const got = Object.keys(want).map((k) => k + '=' + at(...k.split(',').map(Number)));
      ok('W2', Object.entries(want).every(([k, v]) => at(...k.split(',').map(Number)) === v) && out.length === 5 * 4,
        'the blend must draw every dual tile of a planted town with the pair and key of its corners (got ' + got.join(' ') + ', ' + out.length + ' tiles)');
    }
    /* A fill floor (one periodic field, e.g. the cellar's flat earth) is laid in its cycle order, never hashed into seams.
       The one exception is a painted ground's VARIETY (src/world/core/ground-variety.js): a cell whose cycle tile is the
       tile a variety names (`at`) may draw one of that variety's variants instead, and no other cell may. */
    for (const id of Object.keys(rows)) {
      const m = compiled(id), terr = book.terrains[m.groundTerrain];
      if (!terr || terr.kind !== 'fill') continue;
      const [cols, rws] = terr.cycle || [1, 1];
      const want = (x, y) => book.tile(m.groundTerrain, '1111', (y % rws) * cols + (x % cols));
      const vars = Object.entries(book.terrains).filter(([, v]) => v.kind === 'variety' && v.of === m.groundTerrain);
      const bases = vars.map(([, v]) => terr.tiles['1111'][v.at[1] * cols + v.at[0]]);
      const varied = (t, w) => {
        const k = bases.findIndex((b) => b && b[0] === w.sx && b[1] === w.sy);
        return k >= 0 && t.set === vars[k][1].set && vars[k][1].tiles['1111'].some(([sx, sy]) => sx === t.sx && sy === t.sy);
      };
      const bad = M.compose.groundTiles(m, book, tables, T).tiles.filter((t) => {
        const w = want(t.x / T, t.y / T);
        return !w || ((w.set !== t.set || w.sx !== t.sx || w.sy !== t.sy) && !varied(t, w));
      });
      ok('W3', bad.length === 0, id + ': ' + bad.length + ' fill tiles are out of their ' + cols + 'x' + rws + ' cycle (and not a variant of a varied tile)');
    }
    ok('W3', (book.terrains[compiled('mill_cellar').groundTerrain] || {}).kind === 'fill', 'the Mill Cellar floor must be a fill (its painted style-1 ground), never a Wang patch that reads as a raised slab');
    /* W4 (perf lane P2): a scene's ground made in SLICES (compose.js groundOfSliced, the World's prepare task) is the
       list groundTiles makes in one go, and a big ground really is cut up: the town's was one 28-48 ms task on CI,
       88 ms on a phone's CPU. A fake clock: one tick per step, a 20-tick budget. */
    for (const id of Object.keys(rows)) {
      const m = Object.assign({}, compiled(id));   // a map of its own: nothing kept for it yet
      const q = [];
      let clock = 0, slices = 0;
      M.compose.groundOfSliced(m, book, tables, T, { later: (fn) => q.push(fn), now: () => clock++, budgetMs: 20 });
      slices = 1;
      while (q.length) { slices++; q.shift()(); }
      const kept = M.compose.takeGround(m, book, tables, T);
      ok('W4', JSON.stringify(kept) === JSON.stringify(M.compose.groundTiles(m, book, tables, T)), id + ': the ground made in slices differs from the ground made in one go');
      if (m.h > 40) ok('W4', slices >= m.h / 20, id + ': its ' + m.h + '-row ground was made in ' + slices + ' slice(s): a scene being prepared holds the page for the whole ground');
    }
    /* ...and EVERY whole-map pass in it is cut by row, never one step (nightly 44730692384: the town's rough edges, two passes a
       pair, were one 70 ms step of its sliced ground on CI, the town made after a death). A PLANTED HEAVY rule, the town's own
       pairs four times over: each pair must add at least a step per row; one step per slice (a 1-tick budget, one tick per look). */
    {
      const town = compiled('town_common');
      const steps = (rough) => {
        const m = Object.assign({}, town, { blend: Object.assign({}, town.blend, { rough }) });
        const q = [];
        let clock = 0, n = 1;
        M.compose.groundOfSliced(m, book, tables, T, { later: (fn) => q.push(fn), now: () => clock++, budgetMs: 1 });
        while (q.length) { n++; q.shift()(); }
        return n;
      };
      const own = town.blend && town.blend.rough;
      ok('W4', !!(own && own.pairs && own.pairs.length), 'the town has no rough rule to plant four times over: plant one here');
      if (own && own.pairs) {
        const heavy = Object.assign({}, own, { pairs: [...own.pairs, ...own.pairs, ...own.pairs, ...own.pairs] });
        const added = steps(heavy) - steps(null);
        ok('W4', added >= heavy.pairs.length * town.h, 'a rough rule of ' + heavy.pairs.length + ' pairs added ' + added + ' step(s) to the town\'s '
          + town.h + '-row sliced ground (at least ' + heavy.pairs.length * town.h + '): its whole-map passes run inside one step, one long task');
      }
    }
  });

  /* W5 (perf lane 10-28, Havora on v0.2.59: the scene's sheets and bins were single 12-28 ms tasks and the first
     view's chunk bakes one 30-110 ms frame): a scene being PREPARED runs in slices with the same result as one go; a
     chunk bakes in slices to the same paint calls as one go; and a new map's first view waits (ready()) until its
     ground is baked, so no FRAME bakes it. A fake clock ticks once per look: nothing here reads the wall clock. */
  await famAsync('W5', async () => {
    const q = [];
    let clock = 0;
    const sl = { later: (fn) => q.push(fn), now: () => clock++, budgetMs: 1 };
    const drive = async (p) => {
      let n = 1;
      for (;;) { await new Promise((r) => setImmediate(r)); if (!q.length) break; n++; q.shift()(); }
      return [await p, n];
    };
    /* a canvas whose 2d context logs its paint calls; anything else asked of it answers with itself */
    const canvases = [];
    const mockCanvas = () => {
      const log = [];
      const st = { fillStyle: '' };
      const g = new Proxy(st, {
        get: (t, k) => (k in t ? t[k]
          : k === 'fillRect' ? (...a) => log.push('f' + (typeof t.fillStyle === 'string' ? t.fillStyle : '?') + ':' + a.join(','))
          : k === 'drawImage' ? (...a) => log.push('d' + (a[0] && typeof a[0].id === 'string' ? a[0].id : '?') + ':' + a.slice(1).join(','))
          : () => g),
      });
      const c = { width: 0, height: 0, log, getContext: () => g, heard: {}, addEventListener(type, fn) { this.heard[type] = fn; }, setAttribute() {}, remove() {},
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 900 }) };
      canvases.push(c);
      return c;
    };
    const doc = { createElement: mockCanvas };
    const images = new Proxy({}, { get: (t, k) => (typeof k === 'string' ? { id: k } : undefined) });
    const tone = (n) => 'tone(' + n + ')';
    const row = rows.town_common;
    const fresh = () => Object.assign({}, compiled('town_common'));   // a map of its own: nothing kept for it yet
    /* the scene's sheets: sliced, the same sets */
    const [sets, setSlices] = await drive(M.sceneSets.sceneSetsSliced(fresh(), row, book, tables, sl));
    ok('W5', JSON.stringify(sets) === JSON.stringify(M.sceneSets.sceneSets(fresh(), row, book, tables)),
      'the town\'s sheets made in slices differ from its sheets made in one go');
    ok('W5', setSlices >= fresh().h + 2, 'the town\'s sheets (its ground, the whole-map passes) were made in ' + setSlices + ' slice(s): one long task');
    /* its chunk bins: sliced, the same bins */
    const mk = () => M.chunksM.createGroundChunks({ doc, tone, now: () => clock++ });
    const m1 = fresh(), m2 = fresh(), a = mk(), b = mk();
    const one = a.prepare(m1, { book, tables });
    const [two, binSlices] = await drive(b.prepare(m2, { book, tables }, sl));
    const flat = (bins) => JSON.stringify([bins.names, [...bins.cells].map(([k, v]) => [k, [...v.voids], [...v.tones], [...v.tiles]])]);
    ok('W5', flat(one) === flat(two), 'the town\'s chunk bins made in slices differ from its bins made in one go');
    ok('W5', binSlices >= 10, 'the town\'s chunk bins were made in ' + binSlices + ' slice(s): one long task');
    /* a chunk baked in slices paints exactly the calls one go paints, never more than a slice's worth a call */
    a.use(m1, { book, tables, images }); b.use(m2, { book, tables, images });
    const list = [[3, 2], [4, 2], [5, 3]];
    const whole = list.map(([cx, cy]) => a.get(cx, cy).log.join('|'));
    const from = canvases.length;
    const painted = () => canvases.slice(from).reduce((n, c) => n + c.log.length, 0);
    let calls = 0, worst = 0;
    for (;;) {
      const was = painted();
      const done = b.bake(list, clock + 8);
      worst = Math.max(worst, painted() - was);
      calls++;
      if (done || calls > 10000) break;
    }
    ok('W5', whole.every((l) => l.length > 0) && list.every(([cx, cy], i) => b.get(cx, cy).log.join('|') === whole[i]),
      'a chunk baked in slices paints different calls from one baked in one go');
    ok('W5', calls > list.length && worst <= (8 + list.length) * 16, 'the chunks were baked in ' + calls + ' call(s), up to ' + worst + ' paint calls in one: a bake is one long task');
    /* W7f: a sheet that failed and landed later (atlas.js landed) bakes again every kept chunk drawn from it, and only those */
    const before = a.stale(), bin32 = one.cells.get(2 * 65536 + 3), drawnFrom = bin32 && bin32.sets.length ? one.names[bin32.sets[0]] : 'none';   // chunk (3, 2) of `list`
    a.refill('no-such-sheet');
    const noneStale = a.stale();
    a.refill(drawnFrom);
    const nowStale = a.stale(), bakedAgain = canvases.length;
    list.forEach(([cx, cy]) => a.get(cx, cy));
    ok('W7f', !before && !noneStale && nowStale && canvases.length > bakedAgain && !a.stale(),
      'a late sheet must bake its chunks again (stale before ' + before + ', after another sheet ' + noneStale + ', after its own ' + nowStale + ', baked again ' + (canvases.length - bakedAgain) + ')');
    /* the canvas: a new map's first view is baked by ready(), a slice a frame, never inside the frame that draws it */
    let onResize = null;
    const win = { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1, performance: { now: () => clock++ }, addEventListener(type, fn) { if (type === 'resize') onResize = fn; }, removeEventListener() {},
      setTimeout: (fn) => q.push(fn), clearTimeout() {}, requestIdleCallback: (fn) => q.push(fn), cancelIdleCallback() {} };
    const paneFrom = canvases.length;
    const cb = M.canvasM.createCanvasBackend({ win, doc, book, images, tables, css: tone });
    const shownAt = canvases.length;
    cb.mount({ appendChild() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 900 }) });
    const shown = canvases[shownAt];   // the canvas on screen (mount's first canvas)
    const m3 = fresh();
    cb.setMap(m3);
    const at = row.start || [Math.floor(m3.w / 2), Math.floor(m3.h / 2)];
    const state = { hero: { x: at[0], y: at[1] }, t: 0 };
    let held = 0;
    while (!cb.ready(state) && held < 10000) held++;
    const chunkCount = () => canvases.filter((c) => c.width === 16 * T && c.height === 16 * T).length;
    const baked = chunkCount();
    cb.sync(state);
    ok('W5', held >= 2 && baked > 0 && chunkCount() === baked,
      'a new map\'s first frame must wait for its view\'s ground (held ' + held + ' frame(s), ' + (chunkCount() - baked) + ' chunk(s) baked inside the frame)');
    /* W5 (report #81, 2560x1271: "Black screened ... I zoomed in/out and screen came back"): a HELD frame keeps the last frame on
       screen. The stage resized (a window resize, the ResizeObserver) while a frame is held (a new zoom's ground baking, a sheet on its
       way) must not resize the shown canvas: a canvas given a new size is cleared, and this one is opaque, so it went BLACK with nothing
       drawn on it for as long as the hold lasted. Its bitmap takes the new size in the frame that paints it. */
    const firstSize = shown.width + 'x' + shown.height;
    shown.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1440, height: 800 });
    if (onResize) onResize();
    cb.setZoom(1);   // the viewer's zoom out: a wider view whose ground is baked first, the last frame held meanwhile
    let resizedHeld = 0, blanked = 0;
    while (!cb.ready(state) && resizedHeld < 10000) { resizedHeld++; if (shown.width + 'x' + shown.height !== firstSize) blanked++; }
    cb.sync(state);
    ok('W5', typeof onResize === 'function' && resizedHeld >= 1 && blanked === 0 && firstSize === '1440x900' && shown.width === 1440 && shown.height === 800,
      'a resize met while a frame is held must keep the last frame (' + blanked + ' of ' + resizedHeld + ' held frame(s) resized, so cleared, the shown canvas from '
      + firstSize + '; after the paint ' + shown.width + 'x' + shown.height + ', want 1440x800)');
    /* W5 (report #82: "Black screened again while fishing. Zooming in/out resolved"): the graphics card starts again and blanks every kept
       picture, telling only the ones a frame draws on. The ground's chunks are not told: each must be baked again, or the ground stays black under a hero who stands. */
    const chunk = (c) => c.width === 16 * T && c.height === 16 * T, blank = canvases.slice(paneFrom).filter(chunk), madeBefore = canvases.length;
    for (const c of canvases.slice()) if (c.width && c.heard.contextrestored) c.heard.contextrestored();
    let again = 0;
    while (!cb.ready(state) && again < 10000) again++;
    cb.sync(state);
    const fresh2 = canvases.slice(madeBefore).filter(chunk).length;
    ok('W5', again >= 1 && fresh2 > 0 && blank.every((c) => !c.width),
      'a graphics card that starts again blanks the kept ground: ' + blank.filter((c) => c.width).length + ' of ' + blank.length + ' blank chunk(s) still drawn, ' + fresh2 + ' baked again');
    ok('W5', blank.length > 0, 'CONTROL: no chunk was kept when the graphics card started again');
    /* W5 A FIGHT IS NOT READ EVERY FRAME (2026-12-24): while each frame differs most are painted unread, every one of them is painted, and a scene that
       comes to rest is held within a few frames */
    const k0 = cb.snapshot().kept;
    let stale = 0, moves = 0;   // frames whose view moved, and those of them drawn on the ground of the view before
    for (let i = 1, was = null; i <= 240; i++) {
      const f0 = cb.snapshot().kept.floorKept;
      cb.sync(Object.assign({}, state, { hero: { x: at[0] + (i % 40) / 40, y: at[1] } }));
      const view = JSON.stringify(cb.screenOf(at[0], at[1]));   // where one tile stands on the screen
      if (was !== null && view !== was) { moves++; if (cb.snapshot().kept.floorKept > f0) stale++; }
      was = view;
    }
    const k1 = cb.snapshot().kept;
    for (let i = 0; i < 30; i++) cb.sync(state);
    const k2 = cb.snapshot().kept;
    ok('W5', k1.painted - k0.painted === 240 && k1.read - k0.read <= 100, 'of 240 frames that differ ' + (k1.painted - k0.painted) + ' were painted (want all) and ' + (k1.read - k0.read) + ' walked whole to compare (want 100 at most)');
    ok('W5', moves >= 20 && stale === 0, stale + ' of ' + moves + ' frames whose view moved (want 20 moves or more) were drawn on the ground of the view before');
    ok('W5', k2.held - k1.held >= 20, 'a scene that came to rest was painted ' + (k2.painted - k1.painted) + ' times in 30 frames (want 10 at most)');
    /* W5: a pane let go gives every canvas back at once (left to the collector they came due as a 166-318 ms pause in a later frame, perf-budget long frames) */
    cb.destroy();
    const kept = canvases.slice(paneFrom).filter((c) => c.width || c.height);
    ok('W5', canvases.length > paneFrom + 5 && kept.length === 0, 'a destroyed backend still holds ' + kept.length + ' canvas(es) with pixels of its ' + (canvases.length - paneFrom));
    /* W5 ENTERING A GROUND IS ONE CUT (Tyler 2026-12-07, "jumping into the tower ... jumpy"): on a 1920x1080 World a hunt's auto
       zoom is x3; its first frame is drawn at x3. It opened at the screen class's x2 and cut to x3 ZOOM_HOLD_MS later, under a fade. */
    const wide = Object.assign({}, win, { innerWidth: 1920, innerHeight: 1080 });
    const hb = M.canvasM.createCanvasBackend({ win: wide, doc, book, images, tables, css: tone });
    const hbAt = canvases.length;
    hb.mount({ appendChild() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1920, height: 1080 }) });
    canvases[hbAt].getBoundingClientRect = () => ({ left: 0, top: 0, width: 1920, height: 1080 });
    const cellar = M.mapc.compileMap(rows.mill_cellar, tables);
    hb.setMap(cellar);
    const hs = { hero: { x: cellar.start[0], y: cellar.start[1] }, fight: [], t: 0 };
    let hheld = 0;
    while (!hb.ready(hs) && hheld < 10000) hheld++;
    hb.sync(hs);
    ok('W5', hb.snapshot().z === 3, 'a hunt entered on a 1920x1080 World must open at its auto zoom x3, not cut to it later (first frame at x' + hb.snapshot().z + ')');
    hb.destroy();
    /* W5 THE WIDE STEP (hunting review 2026-12-23 H169): the medallion's height comes with the shell, after the hunt's first frame. A party on a 641 px page then stands one
       step out in the next frame, not a second and a half later; it stays so while a window hides the medallion; a hero alone keeps x2, and a viewer's own pick ends it at once. */
    let ms = 0;   // the page's own clock, so the auto zoom's hold runs out between two frames (less motion: it cuts, no fade)
    const low = Object.assign({}, win, { innerWidth: 1366, innerHeight: 641, performance: { now: () => (ms += 0.001) }, matchMedia: (q) => ({ matches: /reduced-motion/.test(q) }) }), RING = { left: 274, right: 286, top: 156, bottom: 149, medal: { left: 581, right: 781, top: 0, bottom: 260 } };
    const huntAt = (mates) => {
      const b = M.canvasM.createCanvasBackend({ win: low, doc, book, images, tables, css: tone }), n = canvases.length, box = () => ({ left: 0, top: 0, width: 1366, height: 641 });
      b.mount({ appendChild() {}, getBoundingClientRect: box });
      canvases[n].getBoundingClientRect = box;
      b.setMap(cellar);
      const st = { hero: hs.hero, mates, foes: [], fight: [], t: 0 }, z = [];
      const frame = () => { let k = 0; while (!b.ready(st) && k < 10000) k++; b.sync(st); z.push(b.snapshot().z); };
      frame(); b.setInset(RING); frame();
      b.setInset(Object.assign({}, RING, { medal: undefined })); b.sync(st); ms += 2000; b.sync(st); frame();
      b.setZoom(null, true); frame();
      b.destroy();
      return z.join();
    };
    const four = huntAt([{ x: hs.hero.x + 1, y: hs.hero.y }]), alone = huntAt([]);
    ok('W5', four === '2,1,1,2' && alone === '2,2,2,2', 'a hunt on a 1366x641 page before the medallion, with it, with it hidden, and after a pick of the top step: a party x' + four + ', want 2,1,1,2; a hero alone x' + alone + ', want 2,2,2,2');
    /* W5 A PANE CLOSED INSIDE A ZOOM CUT'S FADE (a hero switched, a hunt over): the cut's own timer finds no canvas and does nothing. */
    {
      let now = 0;
      const due = [], big = Object.assign({}, win, { innerWidth: 1920, innerHeight: 1080, performance: { now: () => now } });
      const b = M.canvasM.createCanvasBackend({ win: big, doc, book, images, tables, css: tone }), n = canvases.length, box = () => ({ left: 0, top: 0, width: 1920, height: 1080 }), cls = new Set();
      b.mount({ appendChild() {}, getBoundingClientRect: box });
      Object.assign(canvases[n], { getBoundingClientRect: box, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c) } });
      b.setMap(cellar); b.setInset({ left: 320, right: 280, top: 60, bottom: 116 });
      const m = { x: hs.hero.x + 7, y: hs.hero.y }, frame = (fight) => { const st = { hero: hs.hero, mates: [m], foes: [], fight, t: now }; let k = 0; while (!b.ready(st) && k < 10000) k++; b.sync(st); };
      frame([]);
      big.setTimeout = (fn) => due.push(fn);
      for (let i = 0; i < 100 && !cls.size; i++) { now += 100; frame([m, m]); }
      const cut = cls.has('is-zoom-cut') && due.length > 0;
      b.destroy();
      let threw = null;
      try { for (const fn of due.splice(0)) fn(); } catch (e) { threw = String(e); }
      ok('W5', cut, 'CONTROL: no zoom cut was under way when the pane closed');
      ok('W5', threw === null, 'a pane closed inside a zoom cut threw as the fade ran out: ' + threw);
    }
    /* W5 A KITING PARTY IN THE REAL BACKEND (Tyler 2026-12-23; C15 has the rule): the tank stands still for a minute at 1920x1080 while a shooter steps out and back every 7 s.
       The World takes no step closer between two pulls, the tank's place on screen never jumps, and 25 s with the fight close brings the close-up back. */
    {
      let now = 0;
      const big = Object.assign({}, win, { innerWidth: 1920, innerHeight: 1080, performance: { now: () => now }, matchMedia: (m) => ({ matches: /reduced-motion/.test(m) }) });   // less motion: a zoom step cuts, no fade to wait for
      const b = M.canvasM.createCanvasBackend({ win: big, doc, book, images, tables, css: tone }), n = canvases.length, box = () => ({ left: 0, top: 0, width: 1920, height: 1080 });
      b.mount({ appendChild() {}, getBoundingClientRect: box });
      canvases[n].getBoundingClientRect = box;
      b.setMap(cellar); b.setInset({ left: 320, right: 280, top: 60, bottom: 116 });
      const h = Object.assign({ unit: 1 }, hs.hero), zs = [];
      let was = null, top = 0;
      const frame = (far) => {
        const m = { x: h.x + (far ? 7 : 2), y: h.y }, st = { hero: h, mates: [m], foes: [], fight: [m, m], t: now };
        let k = 0; while (!b.ready(st) && k < 10000) k++;
        b.sync(st);
        const at = b.screenOf(h.x, h.y), z = b.snapshot().z;
        if (was && z === was.z) top = Math.max(top, Math.hypot(at.x - was.at.x, at.y - was.at.y) / (T * z) * 10);   // tiles a second at 10 frames a second
        if (!was || z !== was.z) zs.push(z);
        was = { at, z }; now += 100;
      };
      for (let i = 0; i < 600; i++) frame(Math.floor(i / 70) % 2 === 1);
      const kited = zs.join();
      for (let i = 0; i < 250; i++) frame(false);
      ok('W5', kited === '3,2' && zs.join() === '3,2,3', 'a kiting party\'s World at 1920x1080 went x' + kited + ' in a minute (want x3,2), then x' + zs.join() + ' with the fight close for 25 s (want 3,2,3)');
      ok('W5', top > 0.1 && top <= M.camera.LEAD_MAX_TILES_S + 0.1, 'a standing tank slid across the screen at ' + top.toFixed(1) + ' tiles/s while its party kited');
      b.destroy();
    }
    q.length = 0;
  });

  /* W6 (perf lane 10-29): a frame places only the standing art near its view (it walked the town's 22,272 cells and
     placed its 966 objects every frame, to keep the ~10% on screen), and keeps every piece the whole walk keeps, in the
     whole walk's order. Counted (book.frame per frame), never timed. */
  fam('W6', () => {
    const everything = { ox: -1e6, oy: -1e6, w: 2e6, h: 2e6 };
    const key = (d) => d.id + '@' + d.x + ',' + d.y;
    for (const id of ['town_common', 'coppercap_warrens', 'mosslight_glade']) {
      const m = Object.assign({}, compiled(id));
      let calls = 0;
      const counted = Object.assign({}, book, { frame: (...a) => { calls++; return book.frame(...a); } });
      const all = M.compose.composeFrame(m, counted, { hero: null, t: 0 }, everything, tables, T);
      for (const [fx, fy] of [[0.5, 0.5], [0.1, 0.15], [0.9, 0.85], [0.33, 0.7]]) {
        const V = { ox: Math.round(fx * m.w * T - 360), oy: Math.round(fy * m.h * T - 225), w: 720, h: 450 };
        const near = (d) => d.x < V.ox + V.w + 2 * T && d.y < V.oy + V.h + 2 * T && d.x + d.w > V.ox - 2 * T && d.y + d.h > V.oy - 2 * T;
        calls = 0;
        const f = M.compose.composeFrame(m, counted, { hero: null, t: 0 }, V, tables, T);
        const drawn = f.decals.length + f.sprites.length + f.raised.length;
        ok('W6', calls <= drawn + 8 && (m.objects.length < 300 || calls < m.objects.length / 4),
          id + ': a ' + V.w + 'x' + V.h + ' view placed ' + calls + ' frames to draw ' + drawn + ' of the map\'s ' + m.objects.length + ' objects (every frame walks the whole map)');
        for (const layer of ['decals', 'sprites', 'raised']) {
          const want = all[layer].filter(near).map(key).join('|'), got = f[layer].map(key).join('|');
          ok('W6', got === want, id + ' ' + layer + ' at (' + V.ox + ',' + V.oy + '): the frame drew ' + f[layer].length + ', the whole walk keeps '
            + all[layer].filter(near).length + (got === want ? '' : ' (first difference near ' + (got.split('|').find((k, i) => k !== want.split('|')[i]) || 'the end') + ')'));
        }
      }
    }
  });

  /* W7 A LATE SHEET HOLDS NOTHING FOR LONG (report #81: the town held on a sheet that never came froze the picture, then a resize
        blanked it). On a clock and timers of the test's own: a frame naming a sheet whose load never settles holds until
        SHEET_HOLD_MS, then draws (the pane woken for it); a first view on such a sheet opens at the limit; a sheet request that
        stalls is let go and asked again, and one that stalls every try fails (then a later ask starts over). */
  await famAsync('W7', async () => {
    let t = 0;
    const timers = [];
    const win = { performance: { now: () => t }, setTimeout: (fn, ms) => timers.push({ at: t + (ms || 0), fn }), clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = null; } };
    const run = (to) => { t = to; for (const x of timers.slice()) if (x.fn && x.at <= t) { const f = x.fn; x.fn = null; f(); } };
    const settle = () => new Promise((k) => setTimeout(k, 0));
    const town = M.maps.SCENE_MAPS.town, HOLD = M.viewSheets.SHEET_HOLD_MS, cast = {};
    const never = new Promise(() => {});
    const views = (wake) => M.viewSheets.createViewSheets({ win, sheets: { ready: () => false, ensure: () => never },
      needs: new Map([[town, ['common', 'havora']]]), town: null, missing: () => ['havora'], wake });
    let wakes = 0;
    const vs = views(() => { wakes++; });
    const first = vs.held(town, cast);
    run(HOLD - 1);
    const under = vs.held(town, cast);
    run(HOLD);
    ok('W7', first === true && under === true && vs.held(town, cast) === false && wakes >= 1,
      'a frame naming a sheet that never comes must hold under ' + HOLD + ' ms and draw at it, the pane woken (held ' + first + ', '
      + under + ' at ' + (HOLD - 1) + ' ms, ' + vs.held(town, cast) + ' at ' + HOLD + ' ms; ' + wakes + ' wake(s))');
    t = 0; timers.length = 0;
    let opened = false;
    views(() => {}).open(() => ({ id: town, cast })).then(() => { opened = true; });
    await settle();
    const early = opened;
    run(HOLD);
    for (let i = 0; i < 5 && !opened; i++) await settle();
    ok('W7', !early && opened, 'a first view whose sheet never comes must open at the limit (open before it: ' + early + ', at it: ' + opened + ')');
    /* the sheet's own load: a stalled request let go and asked again; one that stalls every try fails, and is asked afresh later */
    t = 0; timers.length = 0;
    const imgs = [];
    const doc = { baseURI: 'http://world-core.test/', defaultView: win, createElement: () => { const i = { onload: null, onerror: null, src: '' }; imgs.push(i); return i; } };
    const { heldImage, LOAD_WAIT_MS, LOAD_TRIES } = M.imagesM;
    let got = null;
    heldImage(doc, 'assets/world/w7-stalls-once.png').then((v) => { got = v; }, () => { got = 'failed'; });
    run(LOAD_WAIT_MS);
    const tries = imgs.length, let1 = imgs[0] && imgs[0].src === '';
    if (imgs[1] && imgs[1].onload) imgs[1].onload();
    if (imgs[0] && imgs[0].onload) imgs[0].onload();   // the stuck try answering late is not the answer
    await settle();
    ok('W7', tries === 2 && let1 && got === imgs[1], 'a sheet request that stalls must be let go and asked again (' + tries + ' request(s), the first let go: ' + let1 + ', answered by the retry: ' + (got === imgs[1]) + ')');
    imgs.length = 0;
    t = 0;
    let failed = null;
    heldImage(doc, 'assets/world/w7-stalls-always.png').then(() => { failed = false; }, (e) => { failed = e.message; });
    for (let k = 1; k <= LOAD_TRIES; k++) run(k * LOAD_WAIT_MS);
    await settle();
    const all = imgs.length;
    heldImage(doc, 'assets/world/w7-stalls-always.png').catch(() => {});
    ok('W7', all === LOAD_TRIES && typeof failed === 'string' && imgs.length === all + 1,
      'a sheet that stalls every try must fail after ' + LOAD_TRIES + ' (' + all + ' request(s), failed: ' + failed + ') and be asked afresh by the next ask (' + (imgs.length - all) + ' new)');
  });

  /* W7f ONE FAILED REQUEST IS NOT FOR THE PAGE'S LIFE (audit 2026-12-17 client #2: a short drop left the World's boxes until a reload). A sheet
        request that errors is asked again after ERROR_WAIT_MS (a 404 that always errors fails after LOAD_TRIES, never a loop); a scene's sheet
        that failed is forgotten, asked again on its backoff and by retry() (the network back), and says it landed so the pane paints it;
        a set that fails for good is asked only SHEET_RETRY_MS.length more times; the ground baked from it is baked again (refill). */
  await famAsync('W7f', async () => {
    let t = 0;
    const timers = [];
    const win = { performance: { now: () => t }, setTimeout: (fn, ms) => timers.push({ at: t + (ms || 0), fn }), clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = null; } };
    const settle = async () => { for (let i = 0; i < 6; i++) await new Promise((k) => setTimeout(k, 0)); };
    const run = async (to) => { for (;;) { const due = timers.filter((x) => x.fn && x.at <= to).sort((a, b) => a.at - b.at)[0]; if (!due) break; t = due.at; const f = due.fn; due.fn = null; f(); await settle(); } t = to; };
    const imgs = [];
    const doc = { baseURI: 'http://world-core.test/', defaultView: win, createElement: () => { const i = { onload: null, onerror: null, src: '' }; imgs.push(i); return i; } };
    const { heldImage, ERROR_WAIT_MS, LOAD_TRIES } = M.imagesM;
    let got = null;
    heldImage(doc, 'assets/world/w7f-drops-once.png').then((v) => { got = v; }, () => { got = 'failed'; });
    imgs[0].onerror();
    await run(ERROR_WAIT_MS);
    if (imgs[1]) imgs[1].onload();
    await settle();
    ok('W7f', imgs.length === 2 && got === imgs[1], 'a sheet request that errors once must be asked again and answer (' + imgs.length + ' request(s), got ' + (got === imgs[1] ? 'the retry' : String(got)) + ')');
    imgs.length = 0; timers.length = 0; t = 0;
    let gone = null;
    heldImage(doc, 'assets/world/w7f-404.png').then(() => { gone = false; }, (e) => { gone = e.message; });
    for (let k = 0; k < 10 && imgs.length && imgs[imgs.length - 1].onerror; k++) { const i = imgs[imgs.length - 1]; const f = i.onerror; i.onerror = null; f(); await run(t + ERROR_WAIT_MS * LOAD_TRIES); }
    ok('W7f', imgs.length === LOAD_TRIES && typeof gone === 'string', 'a 404 must fail after ' + LOAD_TRIES + ' requests (' + imgs.length + ', failed: ' + gone + ')');
    /* the scene's sets: a fetch that fails for a manifest-free sheet URL is the image's own failure */
    imgs.length = 0; timers.length = 0; t = 0;
    const { createSceneImages, SHEET_RETRY_MS } = M.atlasM;
    const realFetch = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new TypeError('offline'));   // the sets' manifests: never the runner's own network (Node 20 waited on it and exited 13, run 50144285258)
    try {
    /* a manifest the line lost is asked again, then answers */
    const asked = [];
    let manifestDown = 1;
    const getJson = (u) => { asked.push(u); return manifestDown-- > 0 ? Promise.reject(new Error('offline')) : Promise.resolve({ sheets: {} }); };
    let man = null;
    M.atlasM.loadAtlasManifest({ doc, version: '0.0.0', getJson }, 'w7f-set').then((m) => { man = m; }, () => { man = 'failed'; });
    await settle(); await run(t + 5000);
    ok('W7f', man && man !== 'failed' && man.sheets && asked.length === 2, 'a manifest that fails once must be asked again and answer (' + asked.length + ' ask(s): ' + asked.join(' ') + ', got ' + (man === 'failed' ? 'failed' : typeof man) + ')');
    t = 0; timers.length = 0;
    const landed = [];
    let failNext = true;
    const fail = async () => { for (let g = 0; g < 50; g++) { await settle(); const i = imgs.find((x) => x.onerror && x.src); if (!i) { await run(t + ERROR_WAIT_MS * LOAD_TRIES); if (!imgs.some((x) => x.onerror && x.src)) break; continue; } const f = failNext ? i.onerror : i.onload; i.onerror = i.onload = null; f(); } };
    const sheets = createSceneImages({ doc, version: '0.0.0', landed: (s) => landed.push(s) });
    const first = sheets.ensure(['common']);
    await fail();
    const firstOk = await first;
    const askedFirst = imgs.length;
    ok('W7f', firstOk === false && sheets.ready(['common']) && askedFirst === LOAD_TRIES, 'a failed sheet must settle as failed after ' + LOAD_TRIES + ' requests (' + askedFirst + ', ok ' + firstOk + ')');
    failNext = false;
    await run(t + SHEET_RETRY_MS[0]);
    await fail();
    ok('W7f', !!sheets.images.common && landed.join() === 'common', 'a failed sheet must be asked again on its backoff and say it landed (' + (imgs.length - askedFirst) + ' new request(s), landed: ' + landed.join() + ')');
    /* for good: asked SHEET_RETRY_MS.length more times, then only by retry() */
    imgs.length = 0; timers.length = 0; t = 0; failNext = true;
    const dead = createSceneImages({ doc, version: '0.0.0', landed: () => {} });
    dead.ensure(['havora']);
    await fail();
    for (const ms of SHEET_RETRY_MS) { await run(t + ms); await fail(); }
    const spent = imgs.length;
    await run(t + 10 * 60000); await fail();
    const quiet = imgs.length === spent;
    dead.retry(); await fail();
    ok('W7f', spent === LOAD_TRIES * (1 + SHEET_RETRY_MS.length) && quiet && imgs.length === spent + LOAD_TRIES,
      'a sheet that fails for good must be asked ' + (1 + SHEET_RETRY_MS.length) + ' times then rest, and retry() must ask it again (' + spent + ' request(s), quiet after: ' + quiet + ', retry asked ' + (imgs.length - spent) + ')');
    } finally { globalThis.fetch = realFetch; }
  });

  /* W7g A PICTURE NOBODY DRAWS FROM IS LET GO (2026-12-31: every hunting ground visited, or looked up in Hunts and the Book, kept its sheets in memory
         until the page closed, 676 MB after one look at all 23). heldImage keeps the HELD_MB asked for last, never past them for one that landed long
         ago, and gives a kept one without a request; a pane's only() drops the sheets of a map left behind and loads them again when asked; the World
         calls it when the map changes, with the town, the map on screen and the one before it. */
  await famAsync('W7g', async () => {
    const imgs = [];
    const doc = { baseURI: 'http://world-core.test/', defaultView: { setTimeout: () => 0, clearTimeout: () => {} }, createElement: () => { const i = { width: 2048, height: 2048, src: '' }; imgs.push(i); return i; } };   // 16 MB each
    const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((k) => setTimeout(k, 0)); };
    const { heldImage, HELD_MB } = M.imagesM;
    let mine = null;
    const ask = async (n) => { const was = imgs.length; const p = heldImage(doc, 'assets/world/w7g-' + n + '.png'); if (imgs.length > was) imgs[was].onload(); mine = await p; await settle(); return imgs.length - was; };
    const room = HELD_MB / 16;
    for (let n = 0; n < room; n++) await ask(n);
    const kept = await ask(0);   // the oldest, asked again: now the newest
    await ask('over');
    const [first, third] = [await ask(0), await ask(2)];
    /* the one asked for longest ago went: while a pane still draws from it that same sheet is given again, and with nobody holding it it is read anew */
    const drawing = imgs[1], again = await ask(1), same = mine === drawing, real = globalThis.WeakRef;
    ok('W7g', kept === 0 && first === 0 && third === 0 && again === 0 && same, 'a sheet let go and still drawn from must be given again, never loaded twice (requests: with room for all ' + kept + ', the one just used ' + first + ', the next oldest ' + third + ', the one let go ' + again + ', the same sheet: ' + same + ')');
    try {
      globalThis.WeakRef = class { deref() { return undefined; } };   // nobody draws from any of them
      for (let n = 0; n < room; n++) await ask('new' + n);
      await ask('new0');   // in use again: the oldest is now new1
      await ask('newest');
      const [newer, gone] = [await ask('new0'), await ask('new1')];
      ok('W7g', newer === 0 && gone === 1, 'the page must hold ' + HELD_MB + ' MB of sheets, the ones asked for last (one sheet over: the one just used ' + newer + ' request(s), the one asked for longest ago ' + gone + ')');
    } finally { globalThis.WeakRef = real; }
    const realFetch = globalThis.fetch;
    globalThis.fetch = () => Promise.reject(new TypeError('offline'));
    try {
      const sheets = M.atlasM.createSceneImages({ doc, version: '0.0.0', getJson: () => Promise.resolve({ sheets: {} }) });
      const land = async (p) => { for (let g = 0; g < 20; g++) { await settle(); for (const i of imgs) if (i.onload) { const f = i.onload; i.onload = null; f(); } } return p; };
      await land(sheets.ensure(['common', 'havora', 'wardrobe']));
      const all = ['common', 'havora', 'wardrobe'].every((s) => sheets.images[s]);
      sheets.only(new Set(['common']), new Set(['common', 'havora']));
      const left = Object.keys(sheets.images).join();
      const ready = sheets.ready(['havora']);
      await land(sheets.ensure(['havora']));
      ok('W7g', all && left === 'common,wardrobe' && !ready && sheets.ready(['havora']) && !!sheets.images.havora,
        'a map left behind must let its own sheets go, no other, and have them again when asked (all loaded: ' + all + ', left: ' + left + ', the let-go one still called ready: ' + ready + ', back: ' + !!sheets.images.havora + ')');
    } finally { globalThis.fetch = realFetch; }
    ok('W7g', /backend\.setMap\(mapOf\(sc\.map\)[^\n]*keepSheets\(sc\.map\);/.test(M.bootSrc) && /new Set\(\[SCENE_MAPS\.town, mapWas, mapNow\]/.test(M.bootSrc), 'the World must let the sheets of maps left behind go when its map changes, keeping the town, this map and the one before (world-boot.js)');
  });

  /* W8 A HERO SWITCH MOUNTS THE WORLD AGAIN (src/app/world-pane.js; perf-budget run 48700821277, a 110 ms frame at a switch: each new
     backend read the whole map's ground back for its edge and made the veil's tiles again inside the switch's first frame). A pane on
     a hunt map the page has drawn reads none of its ground back and makes no veil tile; the veils of at most two maps are kept, and
     one let go gives its pixels back at once. Counted (pixel reads, veil tiles made), never timed. */
  fam('W8', () => {
    let reads = 0, made = 0, clock = 0;
    const veilCanvases = new Map();   // map id -> the veil tiles its first mount made
    let making = null;
    /* a hero's own edge (render/hero-rim.js): one frame's few px, no part of the map's */
    const hf = book.sprite(HERO).frame, heroEdge = (c) => c.width === hf[0] + 2 && c.height === hf[1] + 1;
    const lamp = (w) => w % 2 === 1;   // a light's pool or halo (render/light-paint.js) stands round its middle px; a veil tile is an even square
    const mock = () => {
      const st = {};
      const c = { width: 0, height: 0, addEventListener() {}, setAttribute() {}, remove() {}, classList: { add() {}, remove() {} },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 900 }) };
      const g = new Proxy(st, {
        get: (t, k) => (k in t ? t[k]
          : k === 'getImageData' ? (x, y, w, h) => { if (w * h > 1 && !heroEdge(c)) reads++; return { data: new Uint8ClampedArray(w * h * 4).fill(200) }; }
          : k === 'createImageData' ? (w, h) => { if (!heroEdge(c) && !lamp(w)) { made++; if (making) making.push(c); } return { data: new Uint8ClampedArray(w * h * 4) }; }
          : () => g),
        set: (t, k, v) => { t[k] = v; return true; },
      });
      c.getContext = () => g;
      return c;
    };
    const doc = { createElement: mock };
    const win = { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1, performance: { now: () => clock++ }, addEventListener() {}, removeEventListener() {},
      setTimeout: () => 0, clearTimeout() {} };
    const images = new Proxy({}, { get: (t, k) => (typeof k === 'string' ? { id: k, width: 1, height: 1 } : undefined) });
    /* one mount, as a switch makes it: a new backend, the map compiled anew (world-boot.js mapOf), held until its first frame paints */
    const pane = (id) => {
      const cb = M.canvasM.createCanvasBackend({ win, doc, book, images, tables, css: () => '#204060' });
      cb.mount({ appendChild() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 900 }) });
      const m = compiled(id);
      cb.setMap(m);
      const state = { hero: { x: 1, y: 1 }, t: 0 };   // a corner: the camera stays on the map, its overscan past it
      for (let i = 0; i < 10000 && !cb.ready(state); i++);
      const r0 = reads, v0 = made;
      if (!veilCanvases.has(id)) veilCanvases.set(id, (making = []));
      cb.sync(state);
      making = null;
      cb.destroy();
      return { reads: reads - r0, veils: made - v0 };
    };
    const firsts = [];
    for (const r of M.maps.WORLD_MAPS) {
      /* every map with a veil takes a place among the kept, a painted one too, whose edge is no pixel read back; the last must read its own */
      if (r.kind !== 'hunt' || (firsts.length >= 3 && firsts.at(-1)[1].reads > 0)) continue;
      const f = pane(r.id);
      if (f.veils > 0) firsts.push([r.id, f]); else veilCanvases.delete(r.id);
    }
    ok('W8', firsts.length >= 3, 'only ' + firsts.length + ' hunt map(s) show past their edge in a 1440x900 World with the hero in a corner: W8 needs three to prove the switch and the veils kept');
    if (firsts.length < 3) return;
    const [b, c] = firsts.slice(-2).map(([id]) => id), older = firsts.slice(0, -2).map(([id]) => id);
    const again = pane(c);
    ok('W8', again.reads === 0 && again.veils === 0, 'a pane mounted again on ' + c + ' read ' + again.reads + ' line(s) of its ground back and made ' + again.veils
      + ' veil tile(s): a hero switch pays the map\'s edge again inside its first frame (perf-budget run 48700821277)');
    const kept = (id) => veilCanvases.get(id).filter((v) => v.width > 0).length;
    ok('W8', older.every((id) => kept(id) === 0) && kept(b) > 0 && kept(c) > 0, 'the veils kept after ' + firsts.length + ' maps: ' + older.map((id) => id + ' ' + kept(id)).join(', ') + ', ' + b + ' ' + kept(b) + ', ' + c + ' ' + kept(c)
      + ' tile(s) with pixels (want the last two maps kept and the ones before given back)');
  });

  fam('G', () => {
    const idx = M.route.huntMapIndex(M.maps.WORLD_MAPS, M.hunts.HUNT_INDEX);
    const S = (a, c) => M.route.sceneFor(a, c, idx, M.maps.SCENE_MAPS);
    ok('G1', S({ kind: 'combat', id: 'mill_cellar' }, 'home').map === 'mill_cellar' && S({ kind: 'combat', id: 'rat' }, 'town').map === 'mill_cellar',
      'a mill_cellar hunt or a rat training fight must show the cellar');
    ok('G1', S({ kind: 'combat', id: 'goblin' }, 'home').map === 'home_cottage' && S(null, 'town').map === 'town_common' && S({ kind: 'gather', id: 'rat' }, 'home').kind === 'home' && S(null, 'garbage').map === 'town_common',
      'anything else shows the viewer\'s choice of town or home');
    /* G6 (audit F25; the designer's coherence pass 2026-11-15, walk row 5): a training session showed "Training Yard isn't in the World
       yet. The Mill Cellar is." with the yard standing in the town. Its line says where the hero trains and opens Training; a hunt with
       no map keeps its own line. */
    const town = { kind: 'town' }, mon = (id) => id;
    const yard = M.bannerM.unmappedBanner({ activeMonster: 'yard_dummy', _huntId: 'training_yard_defense', playerName: 'Wren' }, town, mon) || '';
    ok('G6', />Training Defense at the Training Yard</.test(yard) && /data-world-go="training"/.test(yard) && !/World yet|Mill Cellar/.test(yard),
      'a yard session must say where the hero trains and open Training: ' + yard);
    const home = M.bannerM.unmappedBanner({ activeMonster: 'yard_dummy', _huntId: 'training_house_magic', playerName: 'Wren' }, town, mon) || '';
    ok('G6', />Training Magic on the House Dummy</.test(home), 'a house dummy session must say it trains at home: ' + home);
    const ridge = M.bannerM.unmappedBanner({ activeMonster: 'wolf', _huntId: 'meadowbrook_thicket' }, town, mon) || '';
    ok('G6', /isn’t in the World yet/.test(ridge) && /data-world-go="hunt"/.test(ridge), 'a hunt with no map keeps its line: ' + ridge);
    /* G7 (lane/a-training-display): at 1440x900 the line sat 10 px off the stage's foot, under the action bar that the shell lays over
       the same foot, at every size the gate plays (1440x900, 1280x720, 922x423, 667x375). Its foot is the shell's bottom inset (the
       unmoved bottom widgets, src/shell/shell.js insetNow -> runtime.setInset) plus a gap, so neither covers the other. */
    const foot = (o) => (typeof M.bannerM.bannerFoot === 'function' ? M.bannerM.bannerFoot(o) : null);
    const bar = foot({ left: 0, right: 0, top: 120, bottom: 180 }), none = foot(null);
    ok('G7', bar !== null && bar > 180 && bar <= 200 && none !== null && none > 0 && none <= 20 && foot({ bottom: -5 }) === none && foot({ bottom: NaN }) === none,
      'the World\'s line must stand just above the shell\'s bottom inset (180 px -> 181..200; none -> a small gap): ' + JSON.stringify({ bar, none }));
    /* G5 (Krell's Hall showed the town, 2026-11-14): every hunt, called room and keyed hall routes to the map its fight is
       fought on (its ground row's `map`). An open one through WORLD_MAPS, the client's own table; a staged one through
       WORLD_MAPS + STAGED_MAPS, so a pack's map lists all its rooms before the pack ships. */
    const allIdx = M.route.huntMapIndex([...M.maps.WORLD_MAPS, ...M.maps.STAGED_MAPS], M.hunts.HUNT_INDEX);
    /* the Tower too (2026-11-16, "why is the tower lopsided"): its climb was fought on the Sewer's grid while the scene drew the flue, so the
       flue was bent round the Rat King's hall. Its ground's map is the room the scene shows, and its seats and slots stand on that room's floor. */
    const towers = Object.values(M.grounds.TOWER_GROUNDS);
    const fought = [...Object.values(M.grounds.HUNT_GROUNDS), ...Object.values(M.grounds.CALLED_GROUNDS), ...Object.values(M.grounds.HALL_GROUNDS), ...towers];
    const wrong = fought.filter((g) => {
      const staged = !M.hunts.HUNT_INDEX[g.hunt] || M.hunts.HUNT_INDEX[g.hunt].staged === true;
      const r = M.route.sceneFor({ kind: 'combat', id: g.hunt }, 'town', staged ? allIdx : idx, M.maps.SCENE_MAPS);
      return r.kind !== 'hunt' || r.map !== g.map;
    });
    ok('G5', fought.length >= 10 && fought.some((g) => g.hall) && towers.length >= 1 && !wrong.length,
      'every hunt, called room, hall and the Tower must show its own map (' + fought.length + ' grounds; wrong: ' + wrong.map((g) => g.hunt + '->' + g.map).join(', ') + ')');
    const shut = towers.flatMap((g) => {
      const m = compiled(g.map);
      return [...g.start, ...g.pockets.flatMap((p) => p.spawns.map((s) => [s.x, s.y]))]
        .filter(([x, y]) => !(x < m.w && y < m.h && m.mask[y * m.w + x] === 0)).map(([x, y]) => g.id + ' ' + x + ',' + y);
    });
    ok('G5', !shut.length, 'every Tower seat and slot must stand on open floor of its own map (shut: ' + shut.join(', ') + ')');
    const miss = book.frame('no_such_sprite');
    ok('G2', miss.set === '' && miss.w === M.bookm.STUB_SPRITE.frame[0] && book.sprite('no_such_sprite') === M.bookm.STUB_SPRITE, 'a sprite no atlas carries must resolve to the stub record and frame');
    const lost = M.bookm.createBook({ heroes: M.manifests.heroes });
    const stubTables = Object.assign({}, tables, { sprites: new Proxy(lost.sprites, { get: (t, k) => t[k] || M.bookm.STUB_SPRITE }) });
    let drawn = null;
    try {
      const b = M.nullb.createNullBackend({ book: lost, tables: stubTables });
      b.mount(); b.setMap(M.mapc.compileMap(rows.mill_cellar, stubTables)); b.sync({ hero: { x: 10, y: 7 }, t: 0 });
      drawn = b.snapshot().last;
    } catch (e) { drawn = null; }
    ok('G2', drawn && drawn.sprites.some((d) => d.set === '') && drawn.sprites.some((d) => d.set === 'heroes'), 'with an atlas missing, the scene must still compose (stubs for its sprites, real art for the rest)');
    const order = ['list.decals', 'shadows(g, list', 'for (const d of list.sprites)', 'list.raised', 'light(g, list', 'ctx.drawImage(comp.c', 'overlay(list'];
    const draw = M.canvasSrc.slice(M.canvasSrc.indexOf('function draw('));
    const pos = order.map((k) => draw.indexOf(k));
    ok('G3', pos.every((p, i) => p > 0 && (!i || pos[i - 1] < p)), 'canvas-backend draw() must paint ground, decals, shadows, sprites, raised, light, blit, screen overlay in that order (' + pos.join(',') + ')');
    /* §7 text at least 12 px: every canvas text size (a `px` or `font` floor, Math.round(N * dpr)) floors at 12 CSS px or more
       (audit 11-09 F13: the bleed badge's floor was 11). */
    const floors = M.canvasSrc.split('\n').filter((l) => /\b(?:const|let)\s+(?:px|font)\s*=/.test(l) && /\*\s*dpr\)/.test(l)).map((l) => {
      const a = l.lastIndexOf('Math.round(');
      return { l: l.trim(), n: (l.slice(a + 11, l.indexOf('* dpr)', a)).match(/\d+(?:\.\d+)?/g) || []).map(Number) };
    });
    const small = floors.filter((f) => !f.n.length || Math.min(...f.n) < 12);
    ok('G4', floors.length >= 3 && !small.length, 'every canvas text size must floor at 12 CSS px (' + floors.length + ' floors; under 12: ' + small.map((f) => f.l).join(' | ') + ')');
  });

  /* A  ART BY SCENE (scene-sets.js; 10-23: every sheet loaded on Play, 2.32 MB / ~45 MB decoded): a scene loads
        exactly the sheets it draws from. Measured here through the null backend over the WHOLE map, with
        everything that can walk or play on it: every hero outfit; on a hunt map every monster its grounds and
        hunts spawn and every hunt effect; at home every piece of every room, its signposts and trophy mounts. */
  fam('N', () => {
    const m = compiled('town_common');
    const at = [Math.floor(m.w / 2), Math.floor(m.h / 2)];
    const knight = M.outfits.OUTFITS.knight;
    const peer = (text, title) => ({ id: knight, x: at[0], y: at[1], plate: { text, title, kind: 'peer' }, ref: { player: { name: text } } });
    const everything = { ox: -1e6, oy: -1e6, w: 2e6, h: 2e6 };
    const f = M.compose.composeFrame(m, book, { hero: { x: at[0], y: at[1] }, name: 'Fingerguns', title: 'the Ratcatcher',
      units: [peer('Marlow · 18', 'the Wolfer'), peer('Tamsel · 18', null), peer('Wren · 9', 'the Gamekeeper')], t: 0 }, everything, tables, T);
    const mine = f.plates.find((p) => p.kind === 'self');
    ok('N', !!mine && mine.text === 'Fingerguns' && mine.title === 'the Ratcatcher', 'your hero\'s plate carries ' + JSON.stringify(mine) + ', not Fingerguns over the Ratcatcher');
    ok('N', f.plates.filter((p) => p.kind === 'peer').map((p) => p.title).join() === 'the Wolfer,,the Gamekeeper', 'the units\' plates carry the titles ' + f.plates.map((p) => p.title).join());
    /* laid out as the canvas does (yours first; widths from a fixed advance, sizes the canvas's at x3) */
    const order = f.plates.slice().sort((a, b) => (b.kind === 'self') - (a.kind === 'self'));
    const laid = M.platesM.layPlates(order.map((p) => Object.assign({}, p, { x: p.x * 3, y: p.y * 3 })),
      { measure: (s, px) => s.length * px * 0.55, px: (k) => (k === 'self' ? 15 : 13), width: 1e7, edge: 48 });
    const me = laid[0], tamsel = laid.find((l) => l.plate.text === 'Tamsel · 18');
    ok('N', me.lines.length === 2 && me.lines[0].text === 'Fingerguns' && me.lines[1].text === 'the Ratcatcher', 'a titled plate draws ' + JSON.stringify(me.lines));
    ok('N', me.lines[1].y === me.box.b && me.box.b === order[0].y * 3 && me.lines[0].y === me.lines[1].y - me.px - M.platesM.PLATE_GAP && me.box.t === me.box.b - 2 * me.px - M.platesM.PLATE_GAP,
      'the title is not under the name with the block\'s foot on the anchor: ' + JSON.stringify(me));
    ok('N', Math.abs((me.box.l + me.box.r) / 2 - me.x) < 1e-9 && me.x === order[0].x * 3, 'the plate is not centred on its owner');
    ok('N', tamsel && tamsel.lines.length === 1 && tamsel.box.t === tamsel.box.b - tamsel.px, 'an untitled plate draws ' + JSON.stringify(tamsel && tamsel.lines));
    const touch = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
    const clash = laid.flatMap((a, i) => laid.slice(i + 1).filter((b) => touch(a.box, b.box)).map((b) => a.plate.text + ' / ' + b.plate.text));
    ok('N', laid.length === 4 && clash.length === 0, 'four plates on one tile overlap: ' + clash.join(', '));
    /* A dense pull with Monster names on: eight yielding names on the spot after the four heroes' plates. Each steps up one
       line at most (so it stays over its own monster) and is left out rather than towering; the heroes' plates never move. */
    const pull = Array.from({ length: 8 }, (_, i) => ({ text: 'Giant Rat', kind: 'ambient', yields: true, x: order[0].x * 3 + (i % 2) * 6, y: order[0].y * 3 }));
    const opts = { measure: (s, px) => s.length * px * 0.55, px: (k) => (k === 'self' ? 15 : 13), width: 1e7, edge: 48 };
    const crowd = M.platesM.layPlates(order.map((p) => Object.assign({}, p, { x: p.x * 3, y: p.y * 3 })).concat(pull), opts);
    const names = crowd.filter((l) => l.plate.yields), heroesKept = crowd.filter((l) => !l.plate.yields);
    const clash2 = crowd.flatMap((a, i) => crowd.slice(i + 1).filter((b) => touch(a.box, b.box)).map((b) => a.plate.text + ' / ' + b.plate.text));
    ok('N', clash2.length === 0 && names.length < pull.length && names.every((l) => l.plate.y - l.box.b <= M.platesM.YIELD_STEPS * (l.px + M.platesM.PLATE_GAP))
      && JSON.stringify(heroesKept.map((l) => l.box)) === JSON.stringify(laid.map((l) => l.box)),
      'a crowd of monster names must give way, not tower or move a hero: ' + JSON.stringify({ clash: clash2, shown: names.length, lifts: names.map((l) => l.plate.y - l.box.b) }));
    /* four rats in one tile, no hero near: the first stands, the second steps up one line, the rest give way */
    const pack = M.platesM.layPlates(Array.from({ length: 4 }, () => ({ text: 'Giant Rat', kind: 'ambient', yields: true, x: 500, y: 500 })), opts);
    ok('N', pack.length === 1 + M.platesM.YIELD_STEPS && pack.every((l, i) => l.box.b === 500 - i * (l.px + M.platesM.PLATE_GAP)),
      'a pack of four must show one name per line it may step, then give way: ' + JSON.stringify(pack.map((l) => l.box.b)));
    const alone = M.platesM.layPlates([{ text: 'Giant Rat', kind: 'ambient', yields: true, x: 500, y: 500 }, { text: 'Giant Rat', kind: 'ambient', yields: true, x: 900, y: 500 }], opts);
    ok('N', alone.length === 2 && alone.every((l) => l.box.b === 500), 'two monsters apart must both show their names where they stand: ' + JSON.stringify(alone.map((l) => l.box)));
    /* THE BLEED MARK AFTER A NAME, A BOSS'S NAME OFF THE BARS BESIDE HIM (owner 2026-12-23, of "Rat King" and his red x2 over two heroes' health):
       the mark's room is the plate's own and no other name takes it, the name stays centred over him; he steps up from a hero's bar, never from
       his own, and a hero's name steps for none. */
    const king = { text: 'Rat King', kind: 'foe', unit: 103, x: 500, y: 500 }, near = { text: 'Anacid', kind: 'party', unit: 2, x: 560, y: 500 };
    const lay = (list, more) => M.platesM.layPlates(list, Object.assign({}, opts, more)), step = 13 + M.platesM.PLATE_GAP;
    const tail = (p) => (p.unit === 103 ? 30 : 0), barAt = (unit, x) => ({ unit, l: x - 27, r: x + 27, t: 490, b: 498 });
    const [bare] = lay([king]), [marked, beside] = lay([king, near], { tail });
    ok('N', marked.x === bare.x && marked.box.l === bare.box.l && marked.box.r === 500 + 'Rat King'.length * 13 * 0.55 / 2 + 30 && !touch(marked.box, beside.box),
      'a name with a mark after it keeps its place and the mark its own room: ' + JSON.stringify({ bare: bare.box, marked: marked.box, beside: beside.box }));
    const foot = (plate, bars) => lay([plate], { bars })[0].box.b;
    ok('N', foot(king, [barAt(2, 530)]) === 500 - step && foot(king, [barAt(103, 500)]) === 500 && foot(king, [barAt(2, 700)]) === 500 && foot(near, [barAt(3, 560)]) === 500,
      'a boss\'s name stands clear of a hero\'s bar, one line up, and moves for nothing else: ' + JSON.stringify([foot(king, [barAt(2, 530)]), foot(king, [barAt(103, 500)]), foot(king, [barAt(2, 700)]), foot(near, [barAt(3, 560)])]));
    const wall = Array.from({ length: 12 }, (_, i) => ({ unit: 2, l: 0, r: 1000, t: 490 - i * 15, b: 504 - i * 15 }));
    ok('N', foot(king, wall) === 500, 'a boss among bars at every line keeps his name over his own head: ' + foot(king, wall));
  });

  fam('A', () => {
    const setOf = (id) => book.frame(id).set;
    /* every hero outfit but a worn set's (the faction looks): those come with the hero who wears one (src/world/worn-sets.js), A3 */
    const worn = new Set(Object.keys(M.atlasSets.WORN_SETS));
    const heroes = Object.values(M.outfits.OUTFITS).filter((id) => !M.atlasSets.wornSetOf(id));
    const drawn = (id) => {
      const row = rows[id], m = compiled(id), at = row.start || [1, 1];
      const units = heroes.slice();
      /* the townsfolk walk the map in their own bodies (src/world/town-folk.js folkExtras) */
      for (const p of M.folk.FOLK[id] || []) units.push(p.body);
      if (row.kind === 'hunt') {
        for (const g of Object.values(M.grounds.HUNT_GROUNDS)) {
          if (g.map !== id) continue;
          for (const p of g.pockets) for (const s of [...p.spawns, ...(p.pack || [])]) units.push(s.monster);
        }
        for (const h of row.hunts || []) for (const s of (M.hunts.HUNT_INDEX[h] || {}).spawns || []) units.push(s.monster);
      }
      const props = [];
      const layout = M.layouts.ROOM_LAYOUTS[id];
      if (layout) {
        for (const def of Object.values(layout.rooms)) for (const rung of def.rungs) for (const p of rung) props.push({ id: p.id, x: p.x, y: p.y });
        for (const s of M.homeScene.furnish(id, {}, null)) props.push(s);
        /* the hall's works every one built (house-layouts.js bought.works; home-scene.js boughtProps) */
        if (layout.bought) for (const w of layout.bought.works || []) for (const p of w.pieces) props.push({ id: p.id, x: p.x, y: p.y });
        Object.values(M.layouts.TROPHY_MOUNT_SPRITES).forEach((sid, i) => { const [x, y] = layout.trophyMounts[i % layout.trophyMounts.length]; props.push({ id: sid, x, y }); });
      }
      const fx = row.kind === 'hunt' ? M.vfx.effectIds().map((e) => ({ id: e, x: at[0], y: at[1], age: 0, lift: 0 })) : [];
      const b = M.nullb.createNullBackend({ book, tables, view: { w: m.w * (m.T || T), h: m.h * (m.T || T) } });
      b.mount(); b.setMap(m);
      b.sync({ hero: { x: at[0], y: at[1] }, t: 0, props, fx, units: units.map((u) => ({ id: u, x: at[0], y: at[1] })) });
      const s = b.snapshot(), out = new Set(s.ground.tiles.map((t) => t.set));
      for (const k of ['decals', 'sprites', 'raised', 'fx']) for (const d of s.last[k] || []) out.add(d.set);
      for (const u of units) out.add(setOf(u));
      out.delete(''); out.delete(null); out.delete(undefined);
      return out;
    };
    const base = M.maps.WORLD_MAPS.filter((r) => !r.grid || r.grid === 'base');
    for (const row of base) {
      const loads = new Set(M.sceneSets.sceneSets(compiled(row.id), row, book, tables));
      const draws = drawn(row.id);
      const miss = [...draws].filter((s) => !loads.has(s));
      ok('A1', !miss.length, row.id + ' draws from ' + miss.join(', ') + ' but its scene does not load that sheet (a stub box until it does)');
      if (row.kind !== 'hunt') {
        const extra = [...loads].filter((s) => !draws.has(s));
        ok('A2', !extra.length, row.id + ' loads ' + extra.join(', ') + ' that nothing in it draws');
      }
      const early = [...loads].filter((s) => worn.has(s));
      ok('A3', !early.length, row.id + ' loads the worn set ' + early.join(', ') + ' with the scene: every player would fetch the faction looks');
      /* a place set (atlas-sets.js PLACE_SETS: the bigger homes' art) is drawn by the maps it names and by no other, or a map would draw stubs (or the town would fetch it) */
      const owed = M.atlasSets.placeSetsOf(row.id), got = [...loads].filter((s) => Object.hasOwn(M.atlasSets.PLACE_SETS, s));
      ok('A5', owed.slice().sort().join() === got.sort().join(), row.id + ' draws from the place sets [' + got.join(', ') + '] but PLACE_SETS gives it [' + owed.join(', ') + ']');
    }
    /* non-vacuity: a worn set exists, it is a hero set, and every sprite it lists is a worn outfit's, or a weapon version's of one (hunt-outfits.js OUTFITS, OUTFIT_VERSIONS), that the book draws from it (else A3 proves nothing) */
    const outfitSprites = new Set([...Object.values(M.outfits.OUTFITS), ...Object.values(M.outfits.OUTFIT_VERSIONS).flatMap((v) => Object.values(v))]);
    const wornIds = Object.entries(M.atlasSets.WORN_SETS).flatMap(([set, ids]) => ids.map((id) => [set, id]));
    ok('A3', wornIds.length > 0 && wornIds.every(([set, id]) => M.atlasSets.HERO_SETS.includes(set) && outfitSprites.has(id) && setOf(id) === set),
      'the worn sets ' + JSON.stringify(M.atlasSets.WORN_SETS) + ' are not hero sets whose outfits the book draws from them');
    /* ...and no client module reads every set: the World's first open, the Hunts window's creatures and the rest read FIRST_OPEN_SETS */
    ok('A3', !M.atlasReaders.length, 'src/' + M.atlasReaders.join(', src/') + ' reads ATLAS_SETS, the worn sets included: every player would fetch the faction looks\' manifest (read FIRST_OPEN_SETS)');
    ok('A3', !M.atlasSets.FIRST_OPEN_SETS.some((s) => worn.has(s)) && !M.atlasSets.FIRST_OPEN_SETS.some((s) => Object.hasOwn(M.atlasSets.PLACE_SETS, s) || Object.hasOwn(M.atlasSets.MOUNT_SETS, s) || Object.hasOwn(M.atlasSets.SEASON_SETS, s) || Object.hasOwn(M.atlasSets.PUP_SETS, s))
      && M.atlasSets.FIRST_OPEN_SETS.length === M.atlasSets.ATLAS_SETS.length - worn.size - Object.keys(M.atlasSets.PLACE_SETS).length - Object.keys(M.atlasSets.MOUNT_SETS).length - Object.keys(M.atlasSets.SEASON_SETS).length - Object.keys(M.atlasSets.PUP_SETS).length,
      'FIRST_OPEN_SETS is not every set but the worn, the mount, the season, the pup\'s and the place ones: ' + M.atlasSets.FIRST_OPEN_SETS.join(', '));
    /* A4  THE TOWN'S SETS ARE ENOUGH FOR THE TOWN (lane/town-perf-1217): with their manifests alone in the book (and a bigger home's entry sets, entrySetsOf), the town and every home compile
       to the same map and load the same sheets, in the same order, as with all of them, and none of the twelve is there for nothing. The
       World reads these before its first frame and the hunting grounds' after it (src/world/hunt-door.js): a sprite of any other set would
       stand as a stub box until then. */
    const townSets = M.atlasSets.TOWN_SETS, calm = base.filter((r) => r.kind !== 'hunt');
    const used = new Set();
    for (const row of calm) {
      const owed = M.atlasSets.entrySetsOf(row.id), has = [...townSets, ...owed];
      const smallBook = M.bookm.createBook(Object.fromEntries(has.map((s) => [s, M.manifests[s]])));
      const smallTables = { ...tables, sprites: new Proxy(smallBook.sprites, { get: (t, k) => t[k] || M.bookm.STUB_SPRITE }), terrains: smallBook.terrains };
      const small = M.mapc.compileMap(row, smallTables), want = M.sceneSets.sceneSets(compiled(row.id), row, book, tables);
      const got = M.sceneSets.sceneSets(small, row, smallBook, smallTables);
      want.forEach((s) => used.add(s));
      ok('A4', owed.every((s) => want.includes(s)), row.id + ' waits for ' + owed.filter((s) => !want.includes(s)).join(', ') + ', which it never draws from (atlas-sets.js entrySetsOf)');
      ok('A4', got.join() === want.join(), row.id + ' draws from ' + want.filter((s) => !has.includes(s)).join(', ') + ', which TOWN_SETS (src/data/world/atlas-sets.js) does not name: the first frame would draw stub boxes');
      ok('A4', JSON.stringify(small) === JSON.stringify(M.mapc.compileMap(row, { ...tables, sprites: new Proxy(book.sprites, { get: (t, k) => t[k] || M.bookm.STUB_SPRITE }) })), row.id + ' compiles another map with the town\'s sets alone: it names a sprite of a hunting ground\'s set');
    }
    ok('A4', townSets.every((s) => used.has(s)), 'TOWN_SETS names ' + townSets.filter((s) => !used.has(s)).join(', ') + ', which neither the town nor a home draws from: the town waits for a manifest it never reads');
    ok('A4', M.atlasSets.HUNT_SETS.length + townSets.length === M.atlasSets.FIRST_OPEN_SETS.length && calm.length >= 2, 'HUNT_SETS and TOWN_SETS are not every set but the worn and the place ones');
    ok('A4', M.maps.WORLD_MAPS.filter((r) => r.kind !== 'hunt').map((r) => r.id).sort().join() === M.townMaps.TOWN_MAPS.map((r) => r.id).sort().join(),
      'the maps the town loads with (src/data/world/maps/town.js) are not the maps of every scene that is no hunt');
    /* A6  WHAT THE TOWN OPENS ON COMES FIRST (2026-12-27: the Sewer's and the yard's sheets stood ahead of the largest the first view needs): round the
       new hero's stand every sheet the null backend draws in a laptop's view is fetched ahead of every one it doesn't, none lost and none added. */
    {
      const row = rows.town_common, map = compiled('town_common'), all = M.sceneSets.sceneSets(map, row, book, tables), at = M.stations.STATIONS.find((s) => s.kind === 'idle').stands[0], view = { w: 683, h: 384 };
      const first = M.sceneSets.viewFirst(all, map, book, tables, at, view.w, view.h);
      const b = M.nullb.createNullBackend({ book, tables, view });
      b.mount(); b.setMap(map); b.sync({ hero: { x: at[0], y: at[1] }, t: 0, props: [], fx: [], units: [] });
      const l = b.snapshot().last, x0 = (at[0] + 0.5) * T - view.w / 2 + 40, y0 = (at[1] + 0.5) * T - view.h / 2 + 40, seen = new Set();   // 40 px in: the two frame the hero a little differently
      for (const k of ['decals', 'sprites', 'raised']) for (const d of l[k] || []) if (d.set && d.x < x0 + view.w - 80 && d.x + d.w > x0 && d.y < y0 + view.h - 80 && d.y + d.h > y0) seen.add(d.set);
      const last = Math.max(...[...seen].map((s) => first.indexOf(s)));
      ok('A6', first.slice().sort().join() === all.slice().sort().join(), 'the sheets the town is fetched in are not its own: ' + first.join(', '));
      ok('A6', seen.size >= 5 && ['sewer', 'havora-floor'].every((s) => !seen.has(s) && first.indexOf(s) > last), 'the town opens on ' + [...seen].join(', ') + ', fetched in the order ' + first.join(', '));
    }
    /* non-vacuity: the Common leaves out a sheet the hunting grounds need (else A2 proves nothing about boot) */
    const town = new Set(M.sceneSets.sceneSets(compiled('town_common'), rows.town_common, book, tables));
    const ground = new Set(base.filter((r) => r.kind === 'hunt').flatMap((r) => M.sceneSets.sceneSets(compiled(r.id), r, book, tables)));
    ok('A2', [...ground].some((s) => !town.has(s)) && town.size < M.atlasSets.ATLAS_SETS.length, 'the Common loads every hunting ground\'s sheet: ' + [...town].join(', '));
  });
  /* V  FLOOR VARIETY (src/world/core/ground-variety.js, tools/world-art/variety.mjs; Tyler 2026-11-16: "you can see the tile repeat").
     The picker never cycles along a row; every varied floor draws its variants, the plain tile only where the pick lands on it;
     a variant meets the plain floor on its plain sides pixel for pixel; details never touch; the same cell picks the same tile. */
  fam('V', () => {
    const GV = M.gv, MIN = 64;
    /* the shortest p with seq[i] === seq[i + p] all along (the whole length when none) */
    const period = (seq) => { for (let p = 1; p < seq.length; p++) { let i = 0; while (i + p < seq.length && seq[i] === seq[i + p]) i++; if (i + p >= seq.length) return p; } return seq.length; };
    let worst = Infinity, where = '';
    for (const seed of [1, 2, 11, 25]) for (let y = -4; y < 60; y++) {
      const p = period(Array.from({ length: 192 }, (_, x) => GV.subAt(x, y, seed)));
      if (p < worst) { worst = p; where = 'seed ' + seed + ', row ' + y; }
    }
    ok('V1', worst >= MIN, 'the floor picker repeats every ' + worst + ' cells along a row (' + where + '): a cycle under ' + MIN + ' shows the tile repeat');
    /* V2 the town and V3 each painted ground: of the cells a variety covers, few draw its plain tile, and no long run of them cycles */
    const vars = Object.entries(book.terrains).filter(([, t]) => t.kind === 'variety');
    const rectKey = (t) => t.set + ':' + t.sx + ':' + t.sy;
    const share = (id, fam2, tiles, isVaried, plain) => {
      const rowsOf = new Map();
      let n = 0, flat = 0;
      for (const t of tiles) {
        if (!isVaried(t)) continue;
        n++; if (plain.has(rectKey(t))) flat++;
        if (!rowsOf.has(t.y)) rowsOf.set(t.y, []);
        rowsOf.get(t.y).push(t);
      }
      /* the plain tile is one pick in about four (j 0 of the 4 plain-or-shifted picks); 40% leaves 3 sd over 60 cells */
      ok(fam2, n > 0 && flat / n <= 0.4, id + ': ' + flat + ' of ' + n + ' varied floor cells draw the plain tile (the rest must be its variants: at most 40% plain)');
      let short = null;
      for (const list of rowsOf.values()) {
        list.sort((a, b) => a.x - b.x);
        for (let i = 0, j = 0; i < list.length; i = j) {
          for (j = i + 1; j < list.length && list[j].x === list[j - 1].x + T; j++);
          if (j - i < 24) continue;
          const p = period(list.slice(i, j).map(rectKey));
          if (p < 12 && !short) short = 'row ' + list[i].y / T + ' x ' + list[i].x / T + '..' + list[j - 1].x / T + ' repeats every ' + p;
        }
      }
      ok(fam2, !short, id + ': ' + short + ' (a floor run that cycles shows its tile repeat)');
    };
    const town = compiled('town_common');
    const townTiles = M.compose.groundTiles(town, book, tables, T).tiles;
    /* the town: an all-one-material dual tile of a material with a variety (those tiles are the variety's, the plain one is the pair's interior) */
    const townVars = vars.filter(([, v]) => v.key);
    const plainTown = new Set(townVars.map(([, v]) => { const o = book.terrains[v.of]; const [sx, sy] = o.tiles[v.key][0]; return o.set + ':' + sx + ':' + sy; }));
    const townRects = new Set(townVars.flatMap(([, v]) => v.tiles['1111'].map(([sx, sy]) => v.set + ':' + sx + ':' + sy)));
    share('town_common', 'V2', townTiles, (t) => townRects.has(rectKey(t)) || plainTown.has(rectKey(t)), plainTown);
    ok('V2', townVars.length >= 2, 'the town\'s grass and dirt have no variety (' + townVars.length + ')');
    for (const row of M.maps.WORLD_MAPS) {
      const own = vars.filter(([, v]) => v.at && v.of === row.ground);
      if (!own.length) continue;
      const m = compiled(row.id), terr = book.terrains[m.groundTerrain], [cols] = terr.cycle;
      const bases = own.map(([, v]) => terr.tiles['1111'][v.at[1] * cols + v.at[0]]);
      const plain = new Set(bases.map(([sx, sy]) => terr.set + ':' + sx + ':' + sy));
      const isBase = (x, y) => { const [sx, sy] = terr.tiles['1111'][y * cols + x]; return plain.has(terr.set + ':' + sx + ':' + sy); };
      share(row.id, 'V3', M.compose.groundTiles(m, book, tables, T).tiles, (t) => t.set !== undefined && isBase(t.x / T, t.y / T), plain);
    }
    /* V4 a variant's side whose two corners are plain is the floor's own edge, pixel for pixel (no seam against the plain floor,
       a transition or a painted wall): read off the shipped sheets */
    for (const [id, v] of vars) {
      const o = book.terrains[v.of];
      const base = v.at ? o.tiles['1111'][v.at[1] * o.cycle[0] + v.at[0]] : (o.tiles[v.key] || [])[0];
      if (!base) { ok('V4', false, id + ': names no base tile of ' + v.of); continue; }
      const img = atlasImage(v.set), baseImg = atlasImage(o.set);
      const px = (im, x, y) => { const i = (y * im.width + x) * 4; return im.data[i] << 16 | im.data[i + 1] << 8 | im.data[i + 2]; };
      let seams = 0;
      v.tiles['1111'].forEach(([sx, sy], i) => {
        const key = Math.floor(i / GV.VARIETY.sub), nw = key >> 3 & 1, ne = key >> 2 & 1, sw = key >> 1 & 1, se = key & 1;
        const sides = [[!nw && !ne, (k) => [k, 0]], [!sw && !se, (k) => [k, T - 1]], [!nw && !sw, (k) => [0, k]], [!ne && !se, (k) => [T - 1, k]]];
        for (const [plainSide, at] of sides) if (plainSide) for (let k = 0; k < T; k++) { const [x, y] = at(k); if (px(img, sx + x, sy + y) !== px(baseImg, base[0] + x, base[1] + y)) { seams++; break; } }
      });
      ok('V4', seams === 0 && v.tiles['1111'].length === GV.VARIETY_COUNT, id + ': ' + seams + ' plain sides differ from ' + v.of + '\'s own edge (' + v.tiles['1111'].length + ' variants)');
    }
    /* V5 details: about one cell in ten, never beside another in a row or a column */
    let det = 0, touch = 0;
    const isDet = (x, y) => GV.subAt(x, y, 7) >= GV.VARIETY.micro;
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) if (isDet(x, y)) { det++; if (isDet(x + 1, y) || isDet(x, y + 1)) touch++; }
    ok('V5', det >= 40000 / 14 && det <= 40000 / 7 && touch === 0, 'details on ' + det + ' of 40000 cells (want 1 in 7 to 14), ' + touch + ' beside another');
    /* V6 the same cell picks the same tile on every load (and on the server's replayed world): no clock, no Math.random */
    const again = M.compose.groundTiles(compiled('town_common'), M.bookm.createBook(M.manifests), tables, T).tiles;
    ok('V6', again.length === townTiles.length && again.every((t, i) => rectKey(t) === rectKey(townTiles[i]) && t.x === townTiles[i].x && t.y === townTiles[i].y), 'the town\'s ground differs between two loads');
  });
  /* E  A NATURAL EDGE DRAWN RAGGED (src/world/core/ground-rough.js; Tyler 2026-11-16: "the ground transitions look like shit").
     On a planted ground (a grass field cut by a two-wide road, a wide yard with one stray grass cell, a row of ponds along the
     yard's edge, a meadow): the rule redraws only cells on a grass|earth edge, as the other material; never narrows the
     two-wide road; never touches a cell beside a third material (the ponds); leaves no pinhole (the stray cell); is the same on
     every call and does nothing without a rule; and the town keeps its rule. */
  fam('E', () => {
    const rowsP = ['............==............', '............==............', '............==............', '............==............',
      '............==............', '............==............', '............==............', '............==............',
      '==========================', '==========================', '=====.====================', '==========================',
      '==========================', '=~=~=~=~=~=~=~=~=~=~=~=~==', '..........................', '..........................',
      '..........................', '..........................', '..........................'];
    const Wp = rowsP[0].length, Hp = rowsP.length, idOf = new Map([['grass', 0], ['earth', 1], ['water', 2]]);
    const code = { '.': 0, '=': 1, '~': 2 };
    const mat = Int16Array.from(rowsP.join('').split('').map((c) => code[c]));
    const rule = { seed: 23, pairs: [['grass', 'earth']], spill: 0.5, bite: 0.5, scale: 2.6, deep: 4 };
    /* the rule run to its end (it is made in steps: W4) */
    const roughEdges = (...a) => { const it = M.rough.roughEdgeSteps(...a); let r = it.next(); while (!r.done) r = it.next(); return r.value; };
    const out = roughEdges(mat, Wp, Hp, idOf, rule);
    const at = (a, x, y) => (x < 0 || y < 0 || x >= Wp || y >= Hp ? -1 : a[y * Wp + x]);
    const n4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    let changed = 0, offEdge = 0, narrowed = 0, nearThird = 0, pinholes = 0;
    for (let y = 0; y < Hp; y++) for (let x = 0; x < Wp; x++) {
      const a = at(mat, x, y), b = at(out, x, y);
      if (a !== b) {
        changed++;
        if (!n4.some(([dx, dy]) => at(mat, x + dx, y + dy) === b) || a === 2) offEdge++;
        if (y < 8 && (x === 12 || x === 13)) narrowed++;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (at(mat, x + dx, y + dy) === 2) nearThird++;
      }
      if (b !== 2 && n4.every(([dx, dy]) => { const m = at(out, x + dx, y + dy); return m >= 0 && m !== b && m !== 2; })) pinholes++;
    }
    ok('E1', changed > 4 && offEdge === 0, 'the rough rule must redraw some edge cells and only cells on a grass|earth edge (' + changed + ' changed, ' + offEdge + ' off an edge)');
    ok('E2', narrowed === 0, 'the rough rule narrowed a two-wide road (' + narrowed + ' of its cells drawn as grass)');
    ok('E3', nearThird === 0, 'the rough rule redrew a cell beside a third material (the pond): ' + nearThird);
    ok('E4', pinholes === 0, 'the rough rule left ' + pinholes + ' pinhole cells (a lone square in the other material)');
    const again = roughEdges(mat, Wp, Hp, idOf, rule);
    ok('E5', again.every((v, i) => v === out[i]) && roughEdges(mat, Wp, Hp, idOf, null).every((v, i) => v === mat[i]), 'the rough rule is not the same on every call, or draws without a rule');
    const town = compiled('town_common');
    ok('E6', !!(town.blend && town.blend.rough), 'the town\'s blend lost its rough rule (its edges are ruled straight again)');
  });
  /* HL A GROUND'S LIGHT (lane/camera-light 2026-12-07, src/data/world/hunt-light.js): every row names a hunt map and a
     --world-light-* token; the rim's bands step darker outward on whole px (each px its outermost band, the middle clear);
     past a map the veil is 0 inside, climbs with distance, is ragged along the edge (not one ruled line), carries the
     first tile on and is solid by its end. A light's pool and the rock it stops at: tests/world-light.mjs. */
  fam('HL', () => {
    const { HUNT_LIGHT, EDGE_VEIL } = M.hlData;
    for (const [id, r] of Object.entries(HUNT_LIGHT)) {
      const own = id.split(':')[0], row = id.includes(':') && rows[own] ? M.looks.lookRows(rows[own])[id] : rows[id] || staged[id];   // a ground painted before it opens (STAGED_MAPS) has its light waiting for it
      ok('HL', row && row.kind === 'hunt', id + ': a light row names a hunt map');
      if (!row) continue;
      if (r.ambient) ok('HL', new RegExp('--world-light-' + r.ambient + ':\\s*#[0-9a-f]{6};', 'i').test(M.tokensCss), id + ': ambient ' + r.ambient + ' has no --world-light token');
      if (r.haze) ok('HL', new RegExp('--world-haze-' + r.haze[0] + ':\\s*#[0-9a-f]{6};', 'i').test(M.tokensCss) && r.haze[1] > 0 && r.haze[1] <= 0.15, id + ': haze ' + r.haze + ' has no --world-haze token, or is thick enough to hide a floor');
      if (r.rim) ok('HL', r.rim.at.length === r.rim.n.length && r.rim.at.every((a, i) => i === 0 || a > r.rim.at[i - 1]), id + ': rim bands must step outward');
      ok('HL', M.hl.lightOf(M.mapc.compileMap(row, tables)) === r, id + ': lightOf must answer its row');
    }
    ok('HL', M.hl.lightOf(M.mapc.compileMap(rows.town_common, tables)) === null, 'a walked map has no hunt light');
    const rim = { at: [0.5, 0.9], n: [2, 5] }, W = 80, H = 40, px = new Array(W * H).fill(0);
    for (const [x, y, w, n] of M.hl.rimSpans(W, H, 40, 20, 40, 20, rim)) for (let i = x; i < x + w; i++) px[y * W + i] = n;
    ok('HL', px[20 * W + 40] === 0 && px[0] === 5 && px[20 * W + 8] === 2, 'rim: the middle clear, a corner its outer band, the side its inner band: ' + [px[20 * W + 40], px[0], px[20 * W + 8]]);
    let mono = true;
    for (let x = 1; x <= 40; x++) if (px[20 * W + x - 1] < px[20 * W + x]) mono = false;
    ok('HL', mono, 'rim: darkness must only fall toward the middle');
    const Wm = 20 * T, Hm = 10 * T, d = (X, Y) => M.hl.veilDensity(X, Y, Wm, Hm, T);
    ok('HL', d(0, 0) === 0 && d(Wm - 1, Hm - 1) === 0, 'veil: nothing inside the map');
    const run = [];
    for (let y = 0; y < Hm; y++) run.push(d(-24, y));
    ok('HL', new Set(run).size > 1, 'veil: its start must be ragged along the edge, got one step all down it: ' + run[0]);
    let up = true;
    for (let k = 1; k < 6 * T; k++) if (d(-k - 1, 40) < d(-k, 40)) up = false;
    ok('HL', up && d(-6 * T, 40) === 16 && EDGE_VEIL.cap === 16, 'veil: it must climb outward to solid (no band of the edge repeats past it)');
    let first = 0;
    for (let k = 1; k <= T; k++) first += d(-k, 40);
    ok('HL', first / T <= 3.2, 'veil: the first tile past the map must carry the ground on (mean ' + (first / T).toFixed(1) + ' of 16)');
  });

  return fails;
}

/* src/data and src/core whole: the scene sheets (src/world/scene-sets.js) read the grounds, effects and rooms, and those their own imports */
/* every module the copied closure imports (lane/phone-reads: the backend's world-type.js was missing, so the copy failed to load) */
const COPY = ['src/world', 'src/data', 'src/core', 'src/hunt-view', 'src/session', 'src/render', 'src/net/connection.js', 'src/shell/widgets/bits.js', 'src/shell/item-standing.js', 'src/shell/press-ack.js', 'src/utils', 'src/build-info.js', 'assets/world'];
function copyTree() {
  const dir = mkdtempSync(join(tmpdir(), 'world-core-'));
  for (const p of COPY) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    cpSync(join(ROOT, p), join(dir, p), { recursive: true, filter: (src) => !src.endsWith('.png') });
  }
  return dir;
}
/** Apply [from, to] edits to one copied file; anchors follow the file's own line endings. */
function plantIn(dir, rel, edits) {
  const f = join(dir, rel);
  let s = readFileSync(f, 'utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  for (const [from, to] of edits) {
    const a = from.replace(/\n/g, eol);
    if (!s.includes(a)) throw new Error('mutant anchor not found in ' + rel + ': ' + from);
    s = s.replace(a, to.replace(/\n/g, eol));
  }
  writeFileSync(f, s);
}

/* [family that must go red, the defect, file, [[anchor, replacement], …]] */
const MUTANTS = [
  ['Z1', 'wall faces sort after units on their row', 'src/world/core/compose.js', [["{ i: x % 4, kind: 'wall' });\n        if (x === doorX)", "{ i: x % 4, kind: 'wall', bias: 1 });\n        if (x === doorX)"]]],
  ['Z2', 'units keyed by the nearest whole row', 'src/world/core/compose.js', [['row: ty * T + fh * T - 1 + (o.bias || 0)', 'row: Math.round(ty) * T + fh * T - 1 + (o.bias || 0)']]],
  ['R2', 'the roof follows a peer inside', 'src/world/core/compose.js', [['const heroId = heroBuilding(map.buildings, hero);', 'const heroId = heroBuilding(map.buildings, (state.peers || [])[0] || hero);']]],
  ['R3', 'the inside view forgets the doorway', 'src/world/core/compose.js', [["if (x !== doorX) place(b.wall + '_stub'", "place(b.wall + '_stub'"]]],
  ['R4', 'the fade runs at 300 ms', 'src/world/core/roofs.js', [['ROOF_FADE_MS = 150', 'ROOF_FADE_MS = 300']]],
  ['S1', 'the ellipse ignores its offset', 'src/world/core/shadows.js', [['cx: cx + spec.dx - 2', 'cx: cx']]],
  ['S2', 'a cast shadow that ignores height', 'src/world/core/shadows.js', [['return [px + SHEAR.x * hgt,', 'return [px + SHEAR.x * 10,']]],
  ['S3', 'a second shadow composite', 'src/world/render/canvas-backend.js', [['    g.drawImage(shade.c, 0, 0);\n', '    g.drawImage(shade.c, 0, 0);\n    g.drawImage(shade.c, 0, 0);\n']]],
  ['S4', 'hung art drawn on the floor', 'src/world/core/compose.js', [["const air = s.class === 'hanging' || s.class === 'flier' ? s.hover || 0 : 0;", 'const air = 0;']]],
  ['C1', 'the density read off device px (a DPR-3 phone drawn at x3)', 'src/world/core/camera.js', [['const css = (innerWidth || 0) > WIDE_CSS', 'const css = (innerWidth || 0) * (dpr || 1) > WIDE_CSS']]],
  ['C1', 'an ultrawide drawn at x3 again (2026-12-26)', 'src/world/core/camera.js', [['> WIDE_CSS && !isUltrawide(innerWidth, innerHeight) ?', '> WIDE_CSS ?']]],
  ['C6', 'a per-room zoom comes back', 'src/world/render/canvas-backend.js', [['    const k = dpr / z;\n', '    z = map.frame ? z + 1 : z;\n    const k = dpr / z;\n']]],
  ['C2', 'the x1.5 compose origin on any art px (its uneven columns re-cut as the camera moves)', 'src/world/core/camera.js', [['  const q = alignOf(z);\n  const cx', '  const q = 1;\n  const cx']]],
  ['C1', 'a whole town-zoom pick kept fractional at DPR 1.25', 'src/world/core/camera.js', [['return Number.isInteger(pick) || Math.abs(z - Math.round(z)) < 1e-6 ? Math.max(1, Math.round(z)) : z;', 'return z;']]],
  ['C6', 'a zoom fitted to the map width, passed in as a grid','src/world/render/canvas-backend.js', [['z = zoomFor(win.innerWidth * size, dpr / size, map && map.grid, (map && map.kind', 'z = zoomFor(win.innerWidth * size, dpr / size, map && { density: Math.max(1, Math.floor(W / (map.w * T))), wideDensity: 1 }, (map && map.kind']]],
  ['C1', 'the sandbox grid drawn at the base density (its tile twice the town\'s)', 'src/world/core/camera.js', [['  const g = grid || GRIDS.base;', '  const g = GRIDS.base;']]],
  ['C7', 'the camera ignores the docked window', 'src/world/core/camera.js', [['const inset = cleanInset(o.inset);', 'const inset = cleanInset(null);']]],
  ['C7', 'the leaning camera lets the hero walk under the window', 'src/world/core/camera.js', [['inset, mid(o.keep), margin, rule);', 'inset, null, margin, rule);']]],
  /* (C9's "a hunt hero held one tile in" left 2026-12-06: the hunt hero is the middle of the uncovered World, so the margin binds only to a keep-only cover) */
  ['C9', 'the hunt camera unbounded again: the hero at the middle, half the screen past the map', 'src/world/core/camera.js', [['    const s = Math.min(art[1] - u, Math.max(al, hold(t - u / 2))) - a;', '    return hold(t - u / 2) - a; const s = 0;']]],
  ['C9', 'an ultrawide shows a dark strip past the map beside the Party panel again', 'src/world/core/camera.js', [['    return s + onArt(s, k, v, a, b, art);', '    return s;']]],
  ['C7', 'a hunt map smaller than the World no longer centred', 'src/world/core/camera.js', [['    if (as <= u) return al + (as - u) / 2 - a;', '    if (as <= u) return hold(t - u / 2) - a;']]],
  ['C10', 'the town frames no showpiece: a new hero never sees the Hearth\'s top', 'src/world/core/camera.js', [['show = a && a.w > 0 ? showAt(map, a, vh - inset.top - inset.bottom) : null;', 'show = null;']]],
  ['C12', 'the camera keeps no fight in view: a healer at Distance 5 watches an empty corridor', 'src/world/core/camera.js', [['  const hold = fit ? (c) => fitted(held(c), u, k, fit, ea, eb) : held;', '  const hold = held;']]],
  ['C12', 'the fight wins where both cannot be framed: the hero leaves the screen', 'src/world/core/camera.js', [['  return w0 > h1 ? h1 : h0;', '  return w0 > h1 ? w0 : w1;']]],
  ['C12', 'where both cannot be framed the camera stays put: the fight is no nearer', 'src/world/core/camera.js', [['  return w0 > h1 ? h1 : h0;', '  return Math.min(h1, Math.max(h0, c));']]],
  ['C12', 'a fight two tiles up stays under the hunt bar', 'src/world/core/camera.js', [['const FIT_BACK_Y_TILES = 1.5;', 'const FIT_BACK_Y_TILES = 3;']]],
  ['C12', 'a hero in its own fight is moved off its party for the fight\'s far side', 'src/world/core/camera.js', [['const FIT_BACK_TILES = 3;', 'const FIT_BACK_TILES = 0;']]],
  ['C12', 'the fight comes into view under an open sheet', 'src/world/core/camera.js', [['  const w0 = f.hi + eb - u, w1 = f.lo - ea;', '  const w0 = f.hi - u, w1 = f.lo;']]],
  ['C11', 'the lean has no dead zone: a far pull drags the hero off screen', 'src/world/core/camera.js', [['const lean = (d) => Math.max(-most, Math.min(most, d * by));', 'const lean = (d) => d * by;']]],
  ['C11', 'the auto zoom closes in whatever the pull', 'src/world/core/camera.js', [['return x1 - x0 + 1 + 2 * AUTO_PAD_TILES <= cw', 'return true || x1 - x0 + 1 + 2 * AUTO_PAD_TILES <= cw']]],
  ['C11', 'the auto zoom closes in on a small screen', 'src/world/core/camera.js', [['if (cw < AUTO_CLOSE_TILES[0] || ch < AUTO_CLOSE_TILES[1]) return base;', '']]],
  ['C11', 'a party on a short page keeps the close view (H169)', 'src/world/core/camera.js', [['if (over !== null && base > 1 && over < AUTO_WIDE_TILES * 32 * base) return base - 1;', '']]],
  ['W5', 'the wide step fades in a second and a half after the hunt opens', 'src/world/render/canvas-backend.js', [['if (!rise) { zoomSettled = false; hold = true; } ', '']]],
  ['W5', 'a hero alone is drawn one step out too', 'src/world/render/canvas-backend.js', [['rise > 0 && !zoomOwn && state.mates && state.mates.length ?', 'rise > 0 && !zoomOwn ?']]],
  ['W5', 'a window over the medallion ends the wide step', 'src/world/render/canvas-backend.js', [['rise = next.medal.bottom; }', 'rise = next.medal.bottom; } else rise = 0;']]],
  ['W5', 'the viewer cannot step back in on a short page', 'src/world/render/canvas-backend.js', [['wide = own && wideStep() !== null;', 'wide = false;']]],
  ['C11', 'the follow never cuts: a hero switch slides across the map', 'src/world/core/camera.js', [['> FOLLOW_SNAP_TILES * T) return to;', '> Infinity) return to;']]],
  ['C15', 'the lean turns at once: kiting jerks a standing hero\'s view', 'src/world/core/camera.js', [['lead = steadyLead(o.lead, ', 'lead = steadyLead(null, ']]],
  ['C15', 'the glide has no top speed', 'src/world/core/camera.js', [['k = v > top ? top / v : 1;', 'k = 1;']]],
  ['C15', 'a glide by the edge shows past the map', 'src/world/core/camera.js', [['Math.max(Math.min(a, b, -i0), c)', 'c']]],
  ['C15', 'a view back from a gap glides', 'src/world/core/camera.js', [['dt < 0 || dt > LEAD_GAP_MS', 'dt < 0']]],
  ['C11', 'the follow never settles: a still hunt repaints forever', 'src/world/core/camera.js', [['return Math.abs(to.x - x) < 0.1 && Math.abs(to.y - y) < 0.1 ? to : { x, y };', 'return { x, y };']]],
  ['C10', 'the showpiece takes its wish, not the move the hero allows: a new hero under the bar', 'src/world/core/camera.js', [['(k == null ? a : hold(', '(true ? a : hold(']]],
  ['C10', 'the camera stays on the Hearth as the hero walks away from it', 'src/world/walk-scene.js', [['{ steered = true; sent = false; land(now); }', '{ sent = false; land(now); }']]],
  ['C10', 'the game walking the hero to its stand counts as the player\'s step: after a reload the fire is cut in half', 'src/world/walk-scene.js', [['sent = !steered;', 'steered = true;']]],
  ['C14', 'a tap on the chimney sends the hero behind the fire', 'src/world/walk-scene.js', [['if (!under) return pick.tile;', 'if (under) return pick.tile;']]],
  ['C14', 'a tap on the fire sends the hero behind the stonework it burns in', 'src/world/walk-scene.js', [["(o.front && o.front() && pick.hits) || []", "(o.front && o.front() && pick.hits.slice(0, 1)) || []"]]],
  ['C10', 'the camera cuts off the arrival at the first step', 'src/world/walk-scene.js', [['const ARRIVAL_LEAVE_MS = 900;', 'const ARRIVAL_LEAVE_MS = 1;']]],
  ['C13', 'the Barracks hides the hero again', 'src/world/core/compose.js', [['state.seeThrough ? state.seeThrough[i] : undefined', 'undefined']]],
  ['C13', 'a building faded for a hero never comes back', 'src/world/core/see-through.js', [['now.includes(Number(i)) ? SEE_THROUGH : 1', 'SEE_THROUGH']]],
  ['W7g', 'every sheet the page ever read is held', 'src/render/images.js', [['    if (mb <= HELD_MB) return;', '    return;']]],
  ['W7g', 'a sheet still drawn from is loaded twice', 'src/render/images.js', [['  if (still) {', '  if (false) {']]],
  ['W7g', 'the sheet in use goes first', 'src/render/images.js', [['  if (ready) { HELD.delete(url); HELD.set(url, ready); return ready; }', '  if (ready) return ready;']]],
  ['W7g', 'a map left behind keeps its sheets', 'src/world/atlas.js', [['delete images[set]; settled.delete(set); loading.delete(set);', '']]],
  ['W7g', 'a sheet let go still counts as ready', 'src/world/atlas.js', [['delete images[set]; settled.delete(set);', 'delete images[set];']]],
  ['W7g', 'the World never lets a map go', 'src/world/world-boot.js', [[' keepSheets(sc.map); }', ' }']]],
  ['C13', 'a tree hides the hero on a hunt', 'src/world/world-boot.js', [['    cast.seeThrough =', "    if (sc.kind !== 'hunt') cast.seeThrough ="]]],
  ['C10', 'the showpiece shoves the hero to the World\'s side to fit the Hearth\'s width', 'src/world/core/camera.js', [['const SHOW_REACH_X = 0.25;', 'const SHOW_REACH_X = 0.5;']]],
  ['C10', 'a phone frames the Hearth too: the hero shoved to a corner for a sliver of it', 'src/world/core/camera.js', [['const SHOW_MIN_SHARE = 0.5;', 'const SHOW_MIN_SHARE = 0;']]],
  ['C10', 'the showpiece box taken from the frame\'s top, not the art\'s', 'src/world/core/map-compile.js', [['y: foot - s.height, w: s.frame[0], h: s.height', 'y: foot - s.anchor[1], w: s.frame[0], h: s.height']]],
  ['L1', 'the lint lets a showpiece name nothing placed', 'src/world/core/map-compile.js', [["    if (!(row.objects || []).some((o) => o.id === s.id && o.x === s.x && o.y === s.y)) bad('L-SHOW'", "    if (false) bad('L-SHOW'"]]],
  ['C7', 'a small room centred in the whole stage, not the uncovered part', 'src/world/core/camera.js', [['if (span <= u) c = lo + (span - u) / 2;', 'if (span <= u) c = lo + (span - v) / 2 + a;']]],
  ['C8', 'a docked HUD panel shows the void past the map', 'src/world/core/camera.js', [['    if (whole && span >= v) c = hold(', '    if (false) c = hold(']]],
  ['C2', 'the camera rounded to art pixels', 'src/world/core/camera.js', [['const cx = Math.round(cam.x * z), cy', 'const cx = Math.round(cam.x) * z, cy']]],
  ['L2', 'the lint lets a 64 px map keep rock faces', 'src/world/core/map-compile.js', [["    if ((row.faces || []).length) bad('L-GRID'", "    if (false) bad('L-GRID'"]]],
  ['L1', 'the lint accepts offsets', 'src/world/core/map-compile.js', [["k !== 'id' && k !== 'x' && k !== 'y'", "k !== 'id' && k !== 'x' && k !== 'y' && k !== 'ox'"]]],
  ['L0', 'a map row edited without its hash', 'src/data/world/maps/mill_cellar.grid.js', [["    '########################',\n    '###...................##',\n", "    '########################',\n    '###.......#...........##',\n"]]],
  ['L0', 'a grid that lets the engine walk through the hen coop (one prop\'s block dropped)', 'src/data/world/maps/wickstead.grid.js', [['[38,2,4], [44,2,1],', '[38,2,4],']]],
  ['L1', 'the lint lets a hunt grid walk through its props', 'src/world/core/map-compile.js', [['    if (missing.length || extra.length || JSON.stringify(row.blocks || []) !== JSON.stringify(want)) {', '    if (false) {']]],
  ['P1', 'diagonals cut corners', 'src/world/core/path.js', [['if (dx && dy) return walkable', 'if (false) return walkable']]],
  ['W1', 'a lone tile stops melting', 'src/world/core/wang.js', [['up >= 3 ? 1 : 0', 'up >= 1 ? 1 : 0']]],
  ['W2', 'a patch of painted ground is left as tones', 'src/world/core/compose.js', [['const p = patchAt(x, y), pt', 'const p = null, pt']]],
  ['W2', 'the map\'s ambient loop never plays', 'src/world/core/compose.js', [["const i = Math.floor((Math.max(0, state.t || 0) * (s.anims[name].fps || 0)) / 1000) % n;", 'const i = 0;']]],
  ['W2', 'an ambient row\'s whole-px seat across its tile ignored', 'src/world/core/compose.js', [['const px = Math.round((a.x + 0.5) * T + (a.dx || 0)), py', 'const px = Math.round((a.x + 0.5) * T), py']]],
  ['W2', 'the chest on the ledge stands with no shadow', 'src/world/core/compose.js', [["if (e.blend === 'over' && s.shadow && s.shadow.kind === 'ellipse') e.shade", "if (false) e.shade"]]],
  ['W2', 'the compiled map drops an ambient row\'s dx', 'src/world/core/map-compile.js', [['lift: a.lift || 0, dx: a.dx || 0 })', 'lift: a.lift || 0 })']]],
  ['W2', 'a ground with no art lays nothing', 'src/world/core/compose.js', [['tones.push({ m: map.ground[y * map.w + x]', 'void ({ m: map.ground[y * map.w + x]']]],
  ['W2', 'the blend drawn on the cell grid, not the dual grid', 'src/world/core/compose.js', [['x: x * T + H, y: y * T + H', 'x: x * T, y: y * T']]],
  ['W2', 'the blend laid over the patches', 'src/world/core/compose.js', [['    if (map.blend) yield* blendSteps(map, book, T, (x, y) => !!patchAt(x, y), tiles);\n    tiles.push(...laid);', '    tiles.push(...laid);\n    if (map.blend) yield* blendSteps(map, book, T, (x, y) => !!patchAt(x, y), tiles);']]],
  ['W4', 'a scene\'s ground made in one task again (no slice budget)', 'src/world/core/compose.js', [['    if (now() - t0 >= budgetMs) return undefined;\n', '']]],
  ['W4', 'the rough edges made in one step of a sliced ground again (nightly 44730692384)', 'src/world/core/compose.js', [['yield* roughEdgeSteps(authored, W, Hm, idOf, map.blend.rough)', 'drain(roughEdgeSteps(authored, W, Hm, idOf, map.blend.rough))']]],
  ['W4', 'a slice that skips the rest of the ground','src/world/core/compose.js', [['        if (r) done(finish(r.value)); else o.later(slice);', '        if (r) done(finish(r.value)); else done(finish({ tiles: [], voids: [], tones: [] }));']]],
  ['W5', 'a scene\'s sheets made in one task again', 'src/world/scene-sets.js', [['export function sceneSetsSliced(map, row, book, tables, o) {\n', 'export function sceneSetsSliced(map, row, book, tables, o) {\n  return Promise.resolve(sceneSets(map, row, book, tables));\n']]],
  ['W5', 'a map\'s chunk bins made in one task again', 'src/world/render/ground-chunks.js', [['    prepare(m, art, sl) { return sl ? binsSliced(m, art, sl) : binsFor(m, art); },', '    prepare(m, art, sl) { return binsFor(m, art); },']]],
  ['W5', 'a chunk baked past its deadline (one long task)', 'src/world/render/ground-chunks.js', [['    const spent = () => timed && ++n % CHECK_EVERY === 0 && now() >= until;', '    const spent = () => false;']]],
  ['W5', 'a resumed chunk skips the tile it stopped at', 'src/world/render/ground-chunks.js', [['      for (const t = own.tiles; j.i < t.length; j.i += 5) {\n        if (spent()) return false;', '      for (const t = own.tiles; j.i < t.length; j.i += 5) {\n        if (spent()) { j.i += 5; return false; }']]],
  ['W6', 'a frame places every object of the map again', 'src/world/core/compose.js', [['    if (!near(b[4 * i], b[4 * i + 1], b[4 * i + 2], b[4 * i + 3])) continue;\n', '']]],
  ['W6', 'the cull drops art that reaches into the view from its west edge', 'src/world/core/compose.js', [['if (!near(b[4 * i], b[4 * i + 1], b[4 * i + 2], b[4 * i + 3])) continue;', 'if (!near(b[4 * i], b[4 * i + 1], 0, b[4 * i + 3])) continue;']]],
  ['W5', 'the World closes in between two pulls and out again in each', 'src/world/render/canvas-backend.js', [['const ZOOM_IN_HOLD_MS = 20000;', 'const ZOOM_IN_HOLD_MS = 1500;']]],
  ['W5', 'the ground stays black once the graphics card starts again', 'src/world/render/canvas-backend.js', [['    ground.again(); hold = true;', '    hold = true;']]],
  ['W5', 'the backend keeps no lean: a kiting party jerks the view', 'src/world/render/canvas-backend.js', [['lead: hunt ? lead : undefined,', 'lead: undefined,']]],
  ['W5', 'a fight is read whole every frame', 'src/world/render/canvas-backend.js', [['if (moving >= MOVING_FRAMES) {', 'if (false) {']]],
  ['W5', 'an unread frame stands on old ground', 'src/world/render/canvas-backend.js', [['    if (floorChanged(list.decals, fv.view)) floorTurn++;', '    if (unread <= 0 && floorChanged(list.decals, fv.view)) floorTurn++;']]],
  ['W5', 'a frame not read is held', 'src/world/render/canvas-backend.js', [['if (!--unread) repaint(); return true; }', 'if (!--unread) repaint(); return false; }']]],
  ['W5', 'a scene at rest is never read again', 'src/world/render/canvas-backend.js', [['if (!--unread) repaint(); return true; }', 'return true; }']]],
  ['W5', 'a pane let go leaves its canvases to the collector', 'src/world/render/canvas-backend.js', [['if (c) { c.width = 0; c.height = 0; }', 'if (c) { }']]],
  ['W5', 'a chunk let go keeps its pixels', 'src/world/render/ground-chunks.js', [['  function release(c) { c.width = 0; c.height = 0; }', '  function release(c) { }']]],
  ['W5', 'a new map drawn before its view\'s ground is baked', 'src/world/render/canvas-backend.js', [['      if ((!hold && !ground.stale()) || !map || !canvas) return true;', '      return true;']]],
  ['W5', 'a held frame resizes (so blanks) the shown canvas again (report #81)', 'src/world/render/canvas-backend.js', [['    dirty = false;\n  }\n', '    sizeTo(canvas, W, H);\n    dirty = false;\n  }\n']]],
  ['W8', 'each pane reads its map\'s edge back and makes its veil again (perf-budget run 48700821277)', 'src/world/render/canvas-backend.js', [['  const page = pageArt(doc);', '  const page = { edges: new Map(), veils: new Map() };']]],
  ['W8', 'the veil tiles of every map drawn are kept for ever', 'src/world/render/canvas-backend.js', [['    if (page.veils.size <= VEIL_MAPS) break;', '    break;']]],
  ['W8', 'a map let go keeps its veil\'s pixels', 'src/world/render/canvas-backend.js', [['    for (const c of old.values()) { c.width = 0; c.height = 0; }\n', '']]],
  ['W7', 'a late sheet holds the town frame for good again (report #81)', 'src/world/view-sheets.js', [['return miss.some((set) => t - asked.get(set) < SHEET_HOLD_MS);', 'return miss.length > 0;']]],
  ['W7', 'the first view waits on a late sheet for good', 'src/world/view-sheets.js', [['await Promise.race([sheets.ensure(missing(now.cast)), new Promise((done) => win.setTimeout(done, SHEET_HOLD_MS))]);', 'await sheets.ensure(missing(now.cast));']]],
  ['W7', 'a pane with no loop is never woken at the limit', 'src/world/view-sheets.js', [['      win.setTimeout(wakeUp, SHEET_HOLD_MS);\n', '']]],
  ['W7', 'a stalled sheet request is never let go', 'src/render/images.js', [['      }, LOAD_WAIT_MS) : 0;', '      }, Infinity) : 0;']]],
  ['W7', 'a stalled sheet request fails at once instead of asking again', 'src/render/images.js', [['if (n < LOAD_TRIES) attempt(n + 1); else fail(', 'if (false) attempt(n + 1); else fail(']]],
  ['W5', 'a painted frame never gives the shown canvas its new size','src/world/render/canvas-backend.js', [['    sizeTo(canvas, W, H);   // the size measure() read', '    // the size measure() read']]],
  ['W2', 'a hole corner (cliff) leaves its dual tile undrawn', 'src/world/core/compose.js', [['for (let i = 0; i < 4; i++) if (c[i] < 0) c[i] = most;', 'if (c.some((m) => m < 0)) continue;']]],
  ['W2', 'a third material drawn as the upper of the pair', 'src/world/core/compose.js', [['(m !== lo && !pairM[m * K + lo] && pairM[m * K + up])', '(m !== lo)']]],
  ['L1', 'every window of a map is let off the tree rule', 'src/world/core/map-compile.js', [['if (2 * greenIn(wx, wy) < ww * wh) continue;', 'continue;']]],
  ['W3', 'a fill floor hashed into seams', 'src/world/core/compose.js', [['const n = fill ? (y % fill[1]) * fill[0] + (x % fill[0]) : cellHash(x, y);', 'const n = cellHash(x, y);']]],
  ['G6', 'a training session reads as a fight the World is missing (audit F25)', 'src/world/idle-banner.js', [['  if (train) {', '  if (false) {']]],
  ['G7', 'the World\'s line sits under the action bar again (its foot ignores the shell\'s inset)', 'src/world/idle-banner.js', [['  return Math.round(Math.max(0, b) + BANNER_GAP);', '  return Math.round(BANNER_GAP);']]],
  ['V1', 'the floor pick a fixed cycle again', 'src/world/core/ground-variety.js', [['export function subAt(x, y, seed) {\n', 'export function subAt(x, y, seed) {\n  return ((x % 4) + 4) % 4;\n']]],
  ['V2', 'the town grass and dirt drawn from one tile again', 'src/world/core/compose.js', [['const v = c[0] === c[1] && c[0] === c[2] && c[0] === c[3] ? VAR[c[0]] : null;', 'const v = null;']]],
  ['V3', 'a painted ground repeated tile drawn as painted', 'src/world/core/compose.js', [['const k = vkind ? vkind[y * map.w + x] : -1;', 'const k = -1;']]],
  ['V4', 'a variety laid over another floor (its edges seam)', 'assets/world/atlas-common.json', [['"key":"0000"', '"key":"1111"']]],
  ['V5', 'details laid side by side', 'src/world/core/ground-variety.js', [['if (rolls(x, y, seed) && !rolls(x - 1, y, seed) && !rolls(x, y - 1, seed))', 'if (rolls(x, y, seed))']]],
  ['E1', 'the rough rule redraws nothing', 'src/world/core/ground-rough.js', [['if (a === lo ? n > pSpill : n < pBite) out[y * W + x] = b;', 'void n;']]],
  ['E2', 'the rough rule narrows a two-wide road', 'src/world/core/ground-rough.js', [['for (let k = 1; k < deep; k++)', 'for (let k = 1; k < 1; k++)']]],
  ['E3', 'the rough rule redraws beside a third material', 'src/world/core/ground-rough.js', [['if (m !== lo && m !== up) { ok = false; break; }', 'void m;']]],
  ['E4', 'the rough rule leaves pinholes', 'src/world/core/ground-rough.js', [['if (DIRS.every(([dx, dy]) => was(x + dx, y + dy) === b)) out[y * W + x] = b;', 'void b;']]],
  ['E5', 'the rough rule rolls a new edge every call', 'src/world/core/ground-rough.js', [['const n = edgeNoise(x, y, scale, seed);', 'const n = Math.random();']]],
  ['E6', 'the town\'s blend drops its rough rule', 'src/world/core/map-compile.js', [['row.blend.rough ? { rough: row.blend.rough } : {}', '{}']]],
  ['V6', 'a pick that changes every load', 'src/world/core/ground-variety.js', [['export function vhash(x, y, seed) {\n', 'export function vhash(x, y, seed) {\n  if (y > 40) return (Math.random() * 4294967296) >>> 0;\n']]],
  ['G1', 'an unmapped monster falls into the cellar', 'src/world/core/scene-route.js', [['if (id && index[id]) return', "if (id) return { map: 'mill_cellar', kind: 'hunt' }; if (id && index[id]) return"]]],
  ['G5', 'a keyed hall left off its map (Krell\'s Hall showed the town)', 'src/data/grounds/krells_hold/map.js', [["hunts: Object.freeze(['krells_hold', 'krells_hold_hall'])", "hunts: Object.freeze(['krells_hold'])"]]],
  ['G5', 'a called room left off its map', 'src/data/world/maps/coppercap_warrens.js', [["hunts: Object.freeze(['coppercap_warrens', 'coppercap_warrens_called'])", "hunts: Object.freeze(['coppercap_warrens'])"]]],
  ['G5', 'the Tower fought on the Sewer\'s grid under the flue\'s art again', 'src/data/hunt-grounds.js', [["map: 'burning_tower', tower: true", "map: 'millrace_sewer', tower: true"]]],
  ['G5', 'a Tower seat in the flue\'s brick', 'src/data/hunt-grounds.js', [['start: Object.freeze([[30, 21], [29, 21]', 'start: Object.freeze([[30, 21], [22, 21]']]],
  ['G2', 'a missing sprite resolves to nothing', 'src/world/core/book.js', [['const sprite = (id) => sprites[id] || STUB_SPRITE;', 'const sprite = (id) => sprites[id];']]],
  ['A1', 'the scene sheets forget the heroes', 'src/world/scene-sets.js', [['  const ids = new Set(SCENE_OUTFITS);', '  const ids = new Set();']]],
  /* the homes set names Quickthorn Maze after the Keep since dc26189f06 */
  ['A5', 'the Keep draws from a place set that does not name it', 'src/data/world/atlas-sets.js', [["'home_manor', 'home_keep', 'quickthorn_maze']", "'home_manor', 'quickthorn_maze']"]]],
  ['A6', 'the town fetches a corner nobody looks at first', 'src/world/scene-sets.js', [['  return sets.filter((s) => seen.has(s)).concat(sets.filter((s) => !seen.has(s)));', '  return sets.slice();']]],
  ['A3', 'every scene loads the faction looks again', 'src/world/scene-sets.js', [['  const ids = new Set(SCENE_OUTFITS);', '  const ids = new Set(Object.values(OUTFITS));']]],
  ['A3', 'the first open reads the faction looks\' manifest again', 'src/world/atlas.js', [["import { TOWN_SETS, FIRST_OPEN_SETS } from '../data/world/atlas-sets.js", "import { TOWN_SETS, ATLAS_SETS as FIRST_OPEN_SETS } from '../data/world/atlas-sets.js"]]],
  ['A4', 'the town opens without the manifest of a set it draws from', 'src/data/world/atlas-sets.js', [["'hearth', 'havora', 'havora-floor', 'townside']", "'hearth', 'havora', 'townside']"]]],
  ['A4', 'the Keep opens before its gatehouse\'s set is asked for', 'src/data/world/atlas-sets.js', [["home_keep: Object.freeze(['hold', 'stead'])", 'home_keep: STEAD']]],
  ['A4', 'the town waits for a hunting ground\'s manifest again', 'src/data/world/atlas-sets.js', [["'hearth', 'havora', 'havora-floor', 'townside']", "'hearth', 'havora', 'havora-floor', 'townside', 'glade']"]]],
  ['A4', 'a home map the town\'s own list does not name', 'src/data/world/maps/town-maps.js', [['[townCommon, homeCottage, homeHomestead,', '[townCommon, homeHomestead,']]],
  ['A3', 'the Hunts window reads the faction looks\' manifest again', 'src/render/creature-sprite.js', [["import { FIRST_OPEN_SETS } from '../data/world/atlas-sets.js", "import { ATLAS_SETS as FIRST_OPEN_SETS } from '../data/world/atlas-sets.js"]]],
  ['A1', 'the scene sheets forget the hunt effects', 'src/world/scene-sets.js', [['    for (const id of effectIds()) ids.add(id);\n', '']]],
  ['A1', 'the scene sheets forget the home\'s furniture', 'src/world/scene-sets.js', [['  const layout = ROOM_LAYOUTS[row.id];', '  const layout = null;']]],  ['A2', 'every scene loads every sheet', 'src/world/scene-sets.js', [['  return fetchOrder(sets, groundTiles, book);', '  for (const id of Object.keys(book.sprites)) note(book.frame(id).set);\n  return fetchOrder(sets, groundTiles, book);']]],
  ['N', 'a name takes the room of another\'s Bleed mark', 'src/world/core/plates.js', [["const reach = tail ? Math.max(half, o.measure(p.text, px, p) / 2 + tail) : half;", 'const reach = half;']]],
  ['N', 'a boss\'s name lies on a hero\'s health again', 'src/world/core/plates.js', [["if (p.kind === 'foe' && o.bars) for", 'if (false) for']]],
  ['N', 'a boss\'s name steps up from his own bar', 'src/world/core/plates.js', [['q.unit !== p.unit && x - half', 'x - half']]],
  ['G4', 'the bleed badge floors at 11 px again', 'src/world/render/canvas-backend.js', [['const px = Math.max(Math.round(4.5 * zs), Math.round(12 * dpr)), text = String(k.n)', 'const px = Math.max(Math.round(4.5 * zs), Math.round(11 * dpr)), text = String(k.n)']]],
  ['G3', 'sprites drawn over the roofs', 'src/world/render/canvas-backend.js', [
    ['    for (const d of list.sprites) {\n      if (d.kind === \'unit\' && d.grey) blitUnit(g, d, view);\n      else { g.globalAlpha = d.alpha == null ? 1 : d.alpha; blit(g, d, view); }\n      paint.panes(g, d, view, L.dusk);\n    }\n', ''],
    ['    if (list.atmos) pixels(g, list.atmos.air, view);\n    light(g, list, view, fv);', '    for (const d of list.sprites) blit(g, d, view);\n    g.globalAlpha = 1;\n    if (list.atmos) pixels(g, list.atmos.air, view);\n    light(g, list, view, fv);']]],
  ['N', 'the title is dropped from the plate', 'src/world/core/plates.js', [['const lines = p.title ? [p.text, p.title] : [p.text];', 'const lines = [p.text];']]],
  ['N', 'a two-line plate is placed as one line', 'src/world/core/plates.js', [['const tall = lines.length * px + (lines.length - 1) * PLATE_GAP;', 'const tall = px;']]],
  ['N', 'the title lies on the head art, under the anchor', 'src/world/core/plates.js', [['y: y - (lines.length - 1 - i) * (px + PLATE_GAP)', 'y: y + i * (px + PLATE_GAP)']]],
  ['N', 'a crowded plate never steps up', 'src/world/core/plates.js', [['for (let k = 0; k < (p.yields ? YIELD_STEPS : PLATE_STEPS) && touches(y); k++) y -= px + PLATE_GAP;', 'void touches;']]],
  ['N', 'a yielding plate towers like a hero\'s', 'src/world/core/plates.js', [['(p.yields ? YIELD_STEPS : PLATE_STEPS)', 'PLATE_STEPS']]],
  ['N', 'a yielding plate that is not clear draws over the crowd', 'src/world/core/plates.js', [['    if (p.yields && touches(y)) continue;\n', '']]],
  ['N', 'compose drops a unit\'s title', 'src/world/core/compose.js', [["title: u.plate.title || null, kind: u.plate.kind,", 'kind: u.plate.kind,']]],
  ['W5', 'a ground opens at x2 and cuts to its auto zoom later (the jumpy tower entry)', 'src/world/render/canvas-backend.js', [['        autoZoom(state, win.performance.now(), true);', '        void 0;']]],
  ['HL', 'the veil starts on one ruled line (no rag)', 'src/world/core/hunt-light.js', [['return d <= 0 ? 0 : d + (hash2(Math.floor(along / v.run), side) % (v.rag + 1));', 'return d <= 0 ? 0 : d;']]],
  ['HL', 'a light row names a ground no map has', 'src/data/world/hunt-light.js', [['  the_saltings: row({', '  the_saltmarsh: row({']]],
  ['HL', 'the rim paints the inner band over the outer one', 'src/world/core/hunt-light.js', [['for (let k = 0; k < rim.at.length; k++) {', 'for (let k = rim.at.length - 1; k >= 0; k--) {']]],
  ['N', 'compose drops your own title', 'src/world/core/compose.js', [["title: state.title || null, kind: 'self'", "kind: 'self'"]]],
];

async function selftest() {
  let bad = 0;
  if (!inMutantBatch()) {
    const clean = copyTree();
    try {
      const f = await check(await load(clean));
      if (f.length) { console.log('  ✗ clean control is RED: ' + f.map((x) => x.id + ' ' + x.msg).join(' | ')); bad++; }
      else console.log('  ✓ clean control — an unmutated copy is green');
    } finally { rmSync(clean, { recursive: true, force: true }); }
  }
  /* a batch of mutants a process (tests/_mutant-batch.mjs): one process still held 1,446 MB after its last full GC (lane/nightly-red-1128),
     of Node 20's ~2,048. A list of rule ids is an answer; anything else (a throw, a dead batch) never is. */
  const answers = await judgeMutants(MUTANTS, async ([, , rel, edits]) => {
    const dir = copyTree();
    try { plantIn(dir, rel, edits); return (await check(await load(dir))).map((x) => x.id); } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  MUTANTS.forEach(([id, why], i) => {
    const ids = answers[i];
    if (!Array.isArray(ids)) { console.log('  ✗ ' + id + ' could not be planted or crashed the guard: ' + ids); bad++; }
    else if (ids.some((x) => x === id || x === id[0] + '!')) console.log('  ✓ ' + id + ' caught: ' + why);
    else { console.log('  ✗ ' + id + ' NOT CAUGHT: ' + why + (ids.length ? ' (red elsewhere: ' + [...new Set(ids)].join(',') + ')' : '')); bad++; }
  });
  if (bad) { console.error('world-core --selftest FAILED — ' + bad + ' unproven'); process.exit(1); }
  console.log('world-core --selftest PASSED — clean control green, ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught by their own family.');
}

if (argv.includes('--selftest')) await selftest();
else if (argv.includes('--hashes')) {
  const M = await load(ROOT);
  const book = M.bookm.createBook(M.manifests);
  const tables = { materials: M.terrain.MATERIALS, sprites: book.sprites, openClasses: M.terrain.OPEN_CLASSES, lights: M.terrain.LIGHTS };
  for (const m of M.maps.WORLD_MAPS.concat(M.maps.STAGED_MAPS)) console.log(m.id.padEnd(16), M.mapc.compileMap(m, tables).maskHash, m.maskHash ? '(row says ' + m.maskHash + ')' : '');
} else {
  const M = await load(ROOT);
  const fails = await check(M);
  if (fails.length) {
    for (const f of fails) console.error('  ✗ ' + f.id + '  ' + f.msg);
    console.error('world-core: ' + fails.length + ' failure(s)');
    process.exit(1);
  }
  console.log('world-core: green — y-sort, roofs, shadows, camera, floor variety, ragged edges, map lint (' + M.maps.WORLD_MAPS.length + ' maps over ' + Object.keys(M.manifests).length + ' atlases), path, Wang, routing, stubs, layer order, art by scene');
}
