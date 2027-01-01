#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boot-path-heavy.mjs — THE HEAVIEST WINDOWS STAY OFF THE TOWN'S BOOT PATH (lane/boot-path-diet-2).
//
// The town stage's gzip ceiling (tools/build-site.mjs SITE-10) was raised by a few hundred bytes by nearly every lane, so the
// windows no first town screen shows load on their first open (src/shell/renderers.js, ./window-door.js), and the hunting grounds'
// maps behind the town (src/world/hunt-door.js, lane/town-perf-1217). This names the biggest movers: if a static import brings one back, the page's game list (src/app/game-modules.js, kept honest by
// tests/module-preload.mjs) names it again and this is red.
//   HEAVY-1  none of HEAVY is in the game list or the sign-in preload block of play.html, nor the maps it is made of (src/data/world/maps/index.js)
//   HEAVY-2  each of HEAVY is still opened by its door: a window's in src/shell/renderers.js, the hunting grounds' maps in src/world/hunt-door.js
//   HEAVY-3  none of LATE_SHEETS is linked by play.html (both stages paid for them), and each is linked by src/shell/lazy-sheet.js
//   HEAVY-4  a computer's first load carries no fight rules (HUNT_ONLY): it loads the new interface's HUD beside the town, which no ceiling and no game
//            list counts, and that brought 69 KB only a running hunt reads (2026-12-31); src/hunt-view/cast-door.js fetches them with the hunt
// --selftest: a list naming one of them is red, and the real list is green.
// ════════════════════════════════════════════════════════════════════════
// ci-step: client-guards | Boot path - the hunt summary, the Tally, Storage and the hunting grounds' maps load on need, never with the town
// ci-run: node tests/boot-path-heavy.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boot-path-heavy.mjs --selftest
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* what loads late -> the module that opens it, by its URL */
const WINDOWS = 'src/shell/renderers.js', GROUNDS = 'src/world/hunt-door.js', MAPS = 'src/data/world/maps/index.js';
export const HEAVY = Object.freeze({ 'src/shell/windows/hunts.js': WINDOWS, 'src/shell/windows/hunt-summary.js': WINDOWS, 'src/shell/windows/tally.js': WINDOWS, 'src/shell/windows/storage.js': WINDOWS,
  'src/shell/windows/inventory/index.js': WINDOWS, 'src/shell/windows/character/index.js': WINDOWS, 'src/shell/windows/party.js': WINDOWS,
  'src/shell/windows/monster.js': WINDOWS, 'src/shell/windows/away.js': WINDOWS, 'src/shell/windows/faction-join.js': WINDOWS,
  'src/world/hunt-maps.js': GROUNDS });
/* the stylesheets only late windows wear, and the module that links them (src/shell/lazy-sheet.js) */
const SHEET_DOOR = 'src/shell/lazy-sheet.js';
export const LATE_SHEETS = Object.freeze(['tower', 'market', 'summary', 'character']);

/* the new interface's HUD, and what only a running hunt reads */
const HUD = 'src/shell/widgets/iron-hud.js';
export const HUNT_ONLY = Object.freeze(['src/hunt-view/cast-view.js', 'src/core/hunt/damage.js']);
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
/** Every module `from` brings by its static imports, itself with them. `src(path)`: a module's source. */
export function brings(from, src = read) {
  const all = new Set([from]);
  for (const f of all) for (const m of src(f).matchAll(/^(?:import|export)\b[^'"]*?from\s*'(\.[^']+)'|^import\s*'(\.[^']+)'|;\s*import\b[^'"]*?from\s*'(\.[^']+)'/gm)) all.add(posix.join(posix.dirname(f), m[1] || m[2] || m[3]));
  return all;
}
const huntOnly = (hud) => HUNT_ONLY.filter((f) => hud.has(f)).map((f) => 'HEAVY-4 ' + f + ' is on every computer\'s first load again, by ' + HUD + ': ask src/hunt-view/cast-door.js.');

/** `doors`: each door module's source, by path. */
export function problems(gameList, page, doors) {
  const out = [];
  const early = (f) => gameList.includes(f) || page.includes('href="' + f);
  for (const [f, door] of Object.entries(HEAVY)) {
    if (early(f)) out.push('HEAVY-1 ' + f + ' is on the town boot path again: open it through its door (' + door + '), never a static import.');
    const rel = './' + posix.relative(posix.dirname(door), f);
    if (!existsSync(join(ROOT, f)) || !doors[door].includes("new URL('" + rel + "', import.meta.url)")) out.push('HEAVY-2 ' + f + ' is no door in ' + door + '.');
  }
  for (const n of LATE_SHEETS) {
    if (page.includes('src/styles/' + n + '.css')) out.push('HEAVY-3 src/styles/' + n + '.css is linked by play.html again: its windows bring it (' + SHEET_DOOR + ').');
    if (!doors[SHEET_DOOR].includes("new URL('../styles/" + n + ".css', import.meta.url)")) out.push('HEAVY-3 src/styles/' + n + '.css is linked by nothing in ' + SHEET_DOOR + '.');
  }
  if (early(MAPS)) out.push('HEAVY-1 ' + MAPS + ' (every hunting ground\'s map) is on the town boot path again: a town module reads src/data/world/maps/town.js, or ' + GROUNDS + '.');
  return out;
}

const { GAME_MODULES } = await import(pathToFileURL(join(ROOT, 'src/app/game-modules.js')).href);
const page = readFileSync(join(ROOT, 'play.html'), 'utf8');
const doors = Object.fromEntries([WINDOWS, GROUNDS, SHEET_DOOR].map((d) => [d, readFileSync(join(ROOT, d), 'utf8')]));
const lose = (d, url) => ({ ...doors, [d]: doors[d].replace("new URL('" + url + "', import.meta.url)", 'x') });
let bad;
if (process.argv.includes('--selftest')) {
  bad = [];
  const bar = 'src/shell/widgets/iron-bar.js', back = (f) => (f === bar ? read(f).replace('cast-door.js', 'cast-view.js') : read(f));
  if (huntOnly(brings(HUD)).length || !brings(HUD).has(bar) || brings(HUD).size < 300) bad.push('CONTROL the HUD is red, or its imports are not read');
  if (huntOnly(brings(HUD, back)).length !== HUNT_ONLY.length) bad.push('the bar asking the fight\'s rules itself was not caught');
  if (problems(GAME_MODULES, page, doors).length) bad.push('CONTROL the real tree is red');
  for (const f of ['src/shell/windows/tally.js', 'src/world/hunt-maps.js', MAPS]) if (!problems([...GAME_MODULES, f], page, doors).some((p) => p.startsWith('HEAVY-1 ' + f))) bad.push('a game list naming ' + f + ' was not caught');
  if (!problems(GAME_MODULES, page + '<link rel="stylesheet" href="src/styles/summary.css">', doors).some((p) => p.startsWith('HEAVY-3'))) bad.push('a late sheet linked by the page was not caught');
  if (!problems(GAME_MODULES, page, { ...doors, [SHEET_DOOR]: '' }).some((p) => p.startsWith('HEAVY-3'))) bad.push('a late sheet nobody links was not caught');
  for (const [d, url] of [[WINDOWS, './windows/storage.js'], [GROUNDS, './hunt-maps.js']]) if (!problems(GAME_MODULES, page, lose(d, url)).some((p) => p.startsWith('HEAVY-2'))) bad.push('a lost door to ' + url + ' was not caught');
} else bad = problems(GAME_MODULES, page, doors).concat(huntOnly(brings(HUD)));
for (const b of bad) console.error('✗ ' + b);
if (bad.length) process.exit(1);
console.log('✓ boot-path-heavy' + (process.argv.includes('--selftest') ? ' --selftest' : '') + ': ' + Object.keys(HEAVY).length + ' heavy movers off the town boot path');
