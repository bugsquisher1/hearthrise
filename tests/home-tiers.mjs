#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/home-tiers.mjs — EVERY PROPERTY RUNG SHOWS ITS OWN, BIGGER HOME (Tyler 2026-12-07: "are we planning to upgrade the visual of
// the house when people do upgrades?")
//
//   node tests/home-tiers.mjs             the guard
//   node tests/home-tiers.mjs --selftest  every planted defect goes red, the clean tree stays green
//
// mutant-anchors: none — every --selftest mutant transforms an in-memory copy of the tables, never a file
//
// ci-step: client-guards | Home tiers - each property rung its own bigger home
// ci-run: node tests/home-tiers.mjs
// ci-run: node tools/mutant-gate.mjs node tests/home-tiers.mjs --selftest
//
//   HT-1 each property rung below the Castle (PROPERTY_TIERS 0..4) picks a different home map (house-layouts.js HOUSE_TEMPLATES via
//        home-scene.js homeMapFor), and each of those maps is a shipped world map
//   HT-2 each rung's home is bigger than the last (more tiles), and every home's buildings cover more ground than the cottage's
//   HT-3 each home has a room layout (ROOM_LAYOUTS) with every room the cottage has
//   HT-5 the bigger homes' art is fetched only when one is entered: the World adds a map's place sets (atlas-sets.js PLACE_SETS) to the book
//        before that map compiles (src/world/world-boot.js setsOf); who draws from which set is tests/world-core.mjs A5
//   HT-6 a bigger home's house stands two rows clear of the map's top and bottom: a taller window repeats those rows (canvas-backend.js
//        edgeFill), and a roof in them drew a second strip of roof over the grass
//   HT-4 the painted grounds and the map rows are what their tools write (home-grounds.mjs / home-maps.mjs --check)
// The layouts' lint (no overlap, nothing north of a south wall, every tile reachable) is tests/world-town-home.mjs F; the maps' own
// lint is tests/world-core.mjs.
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PLACED = 'await placeSets(id);';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

async function load() {
  const layouts = await imp('src/data/world/house-layouts.js');
  return {
    templates: layouts.HOUSE_TEMPLATES, layouts: layouts.ROOM_LAYOUTS,
    tiers: (await imp('src/data/homestead-tiers.js')).PROPERTY_TIERS,
    maps: (await imp('src/data/world/maps/index.js')).WORLD_MAPS,
    placeSetsOf: (await imp('src/data/world/atlas-sets.js')).placeSetsOf,
    boot: readFileSync(join(ROOT, 'src/world/world-boot.js'), 'utf8'),
  };
}

/** The home map rung t shows (home-scene.js homeMapFor's rule over `templates`). */
const pick = (templates, t) => { let p = templates[0]; for (const r of templates) if (t >= r.fromTier) p = r; return p.map; };

export function check(d) {
  const bad = [];
  const rungs = d.tiers.map((t, i) => i).filter((i) => d.tiers[i].id !== 'castle');
  const picked = rungs.map((t) => pick(d.templates, t));
  if (new Set(picked).size !== picked.length) bad.push('HT-1 two property rungs show the same home: ' + picked.join(', '));
  const rows = picked.map((id) => d.maps.find((m) => m.id === id));
  rows.forEach((m, i) => { if (!m) bad.push('HT-1 rung ' + rungs[i] + ' shows ' + picked[i] + ', which is not a world map'); });
  if (bad.length) return bad;
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], b = rows[i], area = (m) => m.rows.length * m.rows[0].length, house = (m) => m.buildings.reduce((n, x) => n + x.rect[2] * x.rect[3], 0);
    if (!(area(b) > area(a))) bad.push('HT-2 ' + b.id + ' is not bigger than ' + a.id);
    if (!(house(b) > house(rows[0]))) bad.push('HT-2 ' + b.id + "'s buildings are no bigger than the cottage's");
  }
  for (const m of rows.slice(1)) if (!d.placeSetsOf(m.id).length) bad.push('HT-5 ' + m.id + ' draws from no place set: its art would be on every first open');
  for (const m of rows.slice(1)) for (const b of m.buildings) if (b.rect[1] < 2 || b.rect[1] + b.rect[3] > m.rows.length - 2) bad.push('HT-6 ' + m.id + ': ' + b.id + ' stands in the edge rows a taller window repeats');
  const at = d.boot.indexOf(PLACED), makes = d.boot.indexOf('sceneSetsSliced(mapOf(id)');
  if (at < 0 || makes < 0 || at > makes) bad.push('HT-5 world-boot.js compiles a map before its place sets are in the book: a bigger home draws stub boxes');
  const rooms = Object.keys(d.layouts.home_cottage.rooms);
  for (const m of rows) {
    const l = d.layouts[m.id];
    if (!l) { bad.push('HT-3 ' + m.id + ' has no room layout'); continue; }
    for (const r of rooms) if (!l.rooms[r]) bad.push('HT-3 ' + m.id + ' lays out no ' + r);
  }
  return bad;
}

const d = await load();
if (process.argv.includes('--selftest')) {
  const plant = [
    ['HT-1', (x) => ({ ...x, templates: x.templates.slice(0, 2) })],
    ['HT-1', (x) => ({ ...x, maps: x.maps.filter((m) => m.id !== 'home_manor') })],
    ['HT-2', (x) => ({ ...x, maps: x.maps.map((m) => (m.id === 'home_keep' ? { ...m, rows: m.rows.slice(0, 5) } : m)) })],
    ['HT-2', (x) => ({ ...x, maps: x.maps.map((m) => (m.id === 'home_farmstead' ? { ...m, buildings: [{ ...m.buildings[0], rect: [1, 1, 3, 3] }] } : m)) })],
    ['HT-3', (x) => ({ ...x, layouts: { ...x.layouts, home_manor: undefined } })],
    ['HT-6', (x) => ({ ...x, maps: x.maps.map((m) => (m.id === 'home_manor' ? { ...m, buildings: m.buildings.map((b) => ({ ...b, rect: [b.rect[0], 1, b.rect[2], b.rect[3]] })) } : m)) })],
    ['HT-5', (x) => ({ ...x, boot: x.boot.replace(PLACED, '') })],
    ['HT-5', (x) => ({ ...x, placeSetsOf: (id) => (id === 'home_keep' ? [] : x.placeSetsOf(id)) })],
    ['HT-3', (x) => ({ ...x, layouts: { ...x.layouts, home_keep: { ...x.layouts.home_keep, rooms: { kitchen: x.layouts.home_keep.rooms.kitchen } } } })],
  ];
  let miss = 0;
  if (check(d).length) { console.error('home-tiers --selftest: the clean tree is red'); process.exit(1); }
  for (const [rule, f] of plant) if (!check(f(d)).some((m) => m.startsWith(rule))) { miss++; console.error('  ✗ a planted ' + rule + ' defect stayed green'); }
  if (miss) { console.error('home-tiers --selftest FAILED'); process.exit(1); }
  console.log('home-tiers --selftest PASSED — ' + plant.length + '/' + plant.length + ' planted defects caught');
} else {
  const bad = check(d);
  for (const tool of ['tools/world-art/home-grounds.mjs', 'tools/world-art/home-maps.mjs']) {
    try { execFileSync('node', [tool, '--check'], { cwd: ROOT, stdio: 'pipe' }); } catch (e) { bad.push('HT-4 ' + tool + ' --check: ' + String(e.stderr || e.stdout).trim()); }
  }
  for (const b of bad) console.error('  ✗ ' + b);
  if (bad.length) { console.error('home-tiers: ' + bad.length + ' failure(s)'); process.exit(1); }
  console.log('home-tiers: green — five rungs, five homes, each bigger than the last, every room laid out, grounds and rows as their tools write them');
}
