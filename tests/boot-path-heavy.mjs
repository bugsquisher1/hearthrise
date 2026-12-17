#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boot-path-heavy.mjs — THE HEAVIEST WINDOWS STAY OFF THE TOWN'S BOOT PATH (lane/boot-path-diet-2).
//
// The town stage's gzip ceiling (tools/build-site.mjs SITE-10) was raised by a few hundred bytes by nearly every lane, so the
// windows no first town screen shows load on their first open (src/shell/renderers.js, ./window-door.js). This names the three
// biggest movers: if a static import brings one back, the page's game list (src/app/game-modules.js, kept honest by
// tests/module-preload.mjs) names it again and this is red.
//   HEAVY-1  none of HEAVY is in the game list or the sign-in preload block of play.html
//   HEAVY-2  each of HEAVY is still a window door in src/shell/renderers.js (the file exists and is reached on need)
// --selftest: a list naming one of them is red, and the real list is green.
// ════════════════════════════════════════════════════════════════════════
// ci-step: client-guards | Boot path - the hunt summary, the Tally and Storage load on their first open, never with the town
// ci-run: node tests/boot-path-heavy.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boot-path-heavy.mjs --selftest
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const HEAVY = Object.freeze(['src/shell/windows/hunt-summary.js', 'src/shell/windows/tally.js', 'src/shell/windows/storage.js']);

export function problems(gameList, page, renderers) {
  const out = [];
  for (const f of HEAVY) {
    if (gameList.includes(f) || page.includes('href="' + f)) out.push('HEAVY-1 ' + f + ' is on the town boot path again: open it through windowDoor in src/shell/renderers.js, never a static import.');
    const rel = './windows/' + f.split('/').pop();
    if (!existsSync(join(ROOT, f)) || !renderers.includes("new URL('" + rel + "', import.meta.url)")) out.push('HEAVY-2 ' + f + ' is no window door in src/shell/renderers.js.');
  }
  return out;
}

const { GAME_MODULES } = await import(pathToFileURL(join(ROOT, 'src/app/game-modules.js')).href);
const page = readFileSync(join(ROOT, 'play.html'), 'utf8');
const renderers = readFileSync(join(ROOT, 'src/shell/renderers.js'), 'utf8');
let bad;
if (process.argv.includes('--selftest')) {
  bad = [];
  if (problems(GAME_MODULES, page, renderers).length) bad.push('CONTROL the real tree is red');
  if (!problems([...GAME_MODULES, HEAVY[1]], page, renderers).some((p) => p.startsWith('HEAVY-1'))) bad.push('a game list naming the Tally was not caught');
  if (!problems(GAME_MODULES, page, renderers.replace("new URL('./windows/storage.js', import.meta.url)", "x")).some((p) => p.startsWith('HEAVY-2'))) bad.push('a lost Storage door was not caught');
} else bad = problems(GAME_MODULES, page, renderers);
for (const b of bad) console.error('✗ ' + b);
if (bad.length) process.exit(1);
console.log('✓ boot-path-heavy' + (process.argv.includes('--selftest') ? ' --selftest' : '') + ': ' + HEAVY.length + ' heavy windows off the town boot path');
