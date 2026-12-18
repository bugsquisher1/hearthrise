#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-door.mjs — THE HUNTING GROUNDS COME BEHIND THE TOWN, AND NOTHING LOST ON THE WAY STAYS LOST (src/world/hunt-door.js).
//
// The town opens on its own twelve manifests; the hunting grounds' maps and the other thirty-four come behind it (lane/town-perf-1217).
// In Node, on the shipped modules with the line faked (the page's own walk is client-boot B-25; the two set lists, world-core A4):
//   HD-1  before they are in the World knows the town's maps alone, and the town's read asks for no hunting ground's manifest
//   HD-2  a manifest the line loses holds the door shut and is asked for again after RETRY_MS, alone; then every set is in the book,
//         every drawn map has its row, a fight's ground is known, and the pane is woken once
//   HD-3  a manifest the server answers with an error is left out, and the door still opens
//   HD-4  a pane opened later finds them in and asks for nothing
//   HD-5  a pane closed while the line is down asks no more
//   HD-6  asked for soon, they wait for the page's first frame and then for an idle moment
// --selftest: one defect per rule in a copy of the modules, each caught by its rule, after a clean control.
// ════════════════════════════════════════════════════════════════════════
// ci-step: client-guards | World - the hunting grounds load behind the town, and a lost file is asked for again
// ci-run: node tests/hunt-door.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-door.mjs --selftest
// mutant-anchors: src/world/hunt-door.js src/world/atlas.js src/world/hunt-maps.js
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const O = { doc: { baseURI: 'https://town.test/play.html' }, version: '0.0.0' };
const settle = () => new Promise((r) => setTimeout(r, 5));

async function check(base) {
  const fails = [], imp = (p) => import(pathToFileURL(join(base, p)).href);
  const A = await imp('src/world/atlas.js'), D = await imp('src/world/hunt-door.js'), S = await imp('src/data/world/atlas-sets.js');
  const ST = await imp('src/world/store.js'), { RETRY_MS } = await imp('src/utils/late-import.js');
  const asked = [], real = globalThis.fetch, warn = console.warn;
  let lost = new Set(), gone = new Set();
  const ok = (id, cond, msg) => { if (!cond) fails.push(id + ' ' + msg); };
  /* the line: a manifest answers with its own set's name as its one sprite, `lost` ones never answer, `gone` ones answer 404 */
  globalThis.fetch = async (url) => {
    const set = /atlas-(.+?)\.json/.exec(String(url))[1];
    asked.push(set);
    if (lost.has(set)) throw new TypeError('Failed to fetch');
    return gone.has(set) ? { ok: false, status: 404 } : { ok: true, status: 200, json: async () => ({ size: [1, 1], sprites: { ['of_' + set]: {} } }) };
  };
  console.warn = () => {};
  /* one pane: its book, its timers (run by hand), how often it was woken */
  const pane = () => {
    const p = { sets: new Set(), timers: [], drawn: [], idle: [], woken: 0, open: true };
    p.door = D.createHuntDoor({ win: { setTimeout: (fn, ms) => p.timers.push({ fn, ms }), requestAnimationFrame: (fn) => p.drawn.push(fn), requestIdleCallback: (fn) => p.idle.push(fn) }, o: O, book: { add: (set) => p.sets.add(set) }, live: () => p.open, wake: () => { p.woken++; } });
    return p;
  };
  const FIGHT = { activeMonster: 'cellar_rat', _huntId: 'mill_cellar' };
  try {
    const town = await A.loadManifests(O);
    ok('HD-1', asked.length === S.TOWN_SETS.length && asked.every((s) => S.TOWN_SETS.includes(s)), 'the town asked for ' + asked.filter((s) => !S.TOWN_SETS.includes(s)).join(', ') + ' before its first frame');
    ok('HD-1', Object.keys(town).length === S.TOWN_SETS.length, 'the town read ' + Object.keys(town).length + ' of its ' + S.TOWN_SETS.length + ' manifests');
    ok('HD-1', !('mill_cellar' in D.ROW_OF) && D.openHunt() === null && ST.readScene(FIGHT).kind === 'town', 'a hunting ground is known before its maps are in: the town loads them');

    /* HD-5 first: the line is down for every set, the pane closes, its timer runs */
    lost = new Set(S.HUNT_SETS); asked.length = 0;
    const shut = pane();
    shut.door.load(); await settle(); await settle();
    /* its retry is set once the maps' module is in too, which a slow runner reads after two settles (run 50225244828) */
    for (let k = 0; k < 200 && !shut.timers.length; k++) await new Promise((r) => setTimeout(r, 25));
    const first = asked.length;
    shut.open = false;
    for (const t of shut.timers.splice(0)) t.fn();
    await settle();
    ok('HD-5', first === S.HUNT_SETS.length && asked.length === first && !shut.door.ready(), 'a closed pane went on asking (' + asked.length + ' asks, ' + first + ' while it was open)');

    /* HD-6 no frame yet, then a frame, then an idle moment */
    asked.length = 0;
    const next = pane(), at = [];
    next.door.soon(); await settle(); at.push(next.idle.length + asked.length);
    for (const fn of next.drawn.splice(0)) fn();
    await settle(); at.push(asked.length);
    for (const fn of next.idle.splice(0)) fn();
    await settle(); at.push(asked.length);
    next.open = false;
    ok('HD-6', at[0] === 0 && at[1] === 0 && at[2] === S.HUNT_SETS.length, 'asked for soon, the hunting grounds came before the first frame or an idle moment, or never (' + at.join(', ') + ' asks)');

    /* HD-2, HD-3 the line comes back but for one set; another is a 404 */
    lost = new Set(['glade']); gone = new Set(['warren']); asked.length = 0;
    const a = pane();
    a.door.load(); a.door.load(); await settle(); await settle();
    ok('HD-2', !a.door.ready() && a.sets.size === 0 && a.woken === 0, 'with a manifest lost the door opened on ' + a.sets.size + ' sets: its ground would stand in stub boxes');
    ok('HD-2', a.timers.length === 1 && a.timers[0].ms >= RETRY_MS, 'a lost manifest is not asked for again after RETRY_MS (' + a.timers.map((t) => t.ms).join() + ')');
    lost = new Set(); asked.length = 0;
    for (const t of a.timers.splice(0)) t.fn();
    await settle(); await settle();
    ok('HD-2', asked.join() === 'glade', 'the second ask was for ' + (asked.join(', ') || 'nothing') + ', not the lost manifest alone');
    const want = S.HUNT_SETS.filter((s) => s !== 'warren');
    ok('HD-2', a.door.ready() && want.every((s) => a.sets.has(s)) && a.woken === 1, 'the door did not open once every manifest was in (' + a.sets.size + ' of ' + want.length + ', woken ' + a.woken + ')');
    ok('HD-3', a.door.ready() && !a.sets.has('warren'), 'a manifest the server does not have held the door shut, or joined the book');
    const { DRAWN_MAPS } = await imp('src/world/hunt-maps.js');
    ok('HD-2', DRAWN_MAPS.length > 10 && DRAWN_MAPS.every((m) => D.ROW_OF[m.id] === m || m.kind !== 'hunt'), 'a drawn map has no row once the maps are in: ' + DRAWN_MAPS.filter((m) => !D.ROW_OF[m.id]).map((m) => m.id).join());
    ok('HD-2', ST.readScene(FIGHT).map === 'mill_cellar' && ST.readScene(FIGHT).kind === 'hunt' && D.openHunt() && D.openHunt().id === 'mill_cellar', 'a fight in the Mill Cellar is routed to ' + JSON.stringify(ST.readScene(FIGHT)));

    asked.length = 0;
    const b = pane();
    const was = b.door.ready();
    await Promise.race([b.door.load(), settle()]);
    ok('HD-4', was && asked.length === 0 && want.every((s) => b.sets.has(s)), 'a pane opened later was not ready at once (' + was + ') or asked for ' + asked.length + ' files again');
  } catch (e) { fails.push('HARNESS ' + (e && e.stack || e)); } finally { globalThis.fetch = real; console.warn = warn; }
  return fails;
}

const MUTANTS = [
  ['HD-1', 'the town reads every manifest again', 'src/world/atlas.js', 'sets = TOWN_SETS', 'sets = FIRST_OPEN_SETS'],
  ['HD-1', 'the hunt maps come with the town', 'src/world/store.js', "import { huntIndex } from './hunt-door.js';", "import { huntIndex } from './hunt-door.js';\nimport './hunt-maps.js';"],
  ['HD-2', 'a lost manifest is given up as if the server had said no', 'src/world/hunt-door.js', 'if (!e || !e.status) return false;', ''],
  ['HD-2', 'a lost manifest stays lost for the page', 'src/render/images.js', '    asked.catch(() => JSONS.delete(url));\n', '    asked.catch(() => {});\n'],
  ['HD-2', 'the door opens on what has come', 'src/world/hunt-door.js', 'return got.every(Boolean);', 'return true;'],
  ['HD-2', 'the maps never join the World\'s rows', 'src/world/hunt-door.js', '  for (const m of maps) ROW_OF[m.id] = m;\n', ''],
  ['HD-3', 'a missing file holds every ground shut', 'src/world/hunt-door.js', "      held.set(set, null);\n      return true;", '      return false;'],
  ['HD-4', 'each pane fetches them again', 'src/world/hunt-door.js', '  if (inNow()) take();\n', ''],
  ['HD-6', 'they come ahead of the first frame', 'src/world/hunt-door.js', '      p.win.requestAnimationFrame(() => {\n', '      [0].forEach(() => {\n'],
  ['HD-6', 'they never come on their own', 'src/world/hunt-door.js', 'idle.call(p.win, go, { timeout: 4000 });', 'void idle;'],
  ['HD-5', 'a closed pane asks for ever', 'src/world/hunt-door.js', 'if (p.live()) again(null);', 'again(null);'],
];
const COPY = ['src/world', 'src/data', 'src/core', 'src/session', 'src/utils', 'src/render', 'src/build-info.js'];
async function inCopy(edit) {
  const dir = mkdtempSync(join(tmpdir(), 'hunt-door-'));
  try {
    for (const p of COPY) { mkdirSync(dirname(join(dir, p)), { recursive: true }); cpSync(join(ROOT, p), join(dir, p), { recursive: true }); }
    writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    if (edit) {
      const [, name, file, from, to] = edit, src = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
      if (src.split(from).length !== 2) return ['HARNESS the anchor of "' + name + '" stands ' + (src.split(from).length - 1) + ' times in ' + file];
      writeFileSync(join(dir, file), src.replace(from, () => to));
    }
    return await check(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv.includes('--selftest')) {
  const clean = await inCopy(null);
  if (clean.length) { console.error('✗ clean control RED:\n  ' + clean.join('\n  ')); process.exit(1); }
  let missed = 0;
  for (const m of MUTANTS) {
    const red = await inCopy(m), hit = red.some((f) => f.startsWith(m[0] + ' '));
    console.log((hit ? '  caught  ' : '  MISSED  ') + m[0] + ' ' + m[1] + (hit ? '' : ': ' + (red.join(' | ') || 'green')));
    if (!hit) missed++;
  }
  console.log(missed ? 'hunt-door --selftest: ' + missed + ' MISSED' : 'hunt-door --selftest: all ' + MUTANTS.length + ' mutants caught, clean control green');
  process.exit(missed ? 1 : 0);
}
const fails = await check(ROOT);
for (const f of fails) console.error('  ✗ ' + f);
console.log(fails.length ? 'hunt-door: ' + fails.length + ' RED' : 'hunt-door: green, the hunting grounds come behind the town and a lost file is asked for again');
process.exit(fails.length ? 1 : 0);
