#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tab-left.mjs — THE WINDOW LEFT AND COME BACK TO (src/app/tab-left.js)
//
//   node tests/tab-left.mjs             the guard
//   node tests/tab-left.mjs --mutate    every planted defect must go RED
//
// mutant-anchors: src/app/tab-left.js
//
// ci-step: client-guards | The window left and come back to - a glance away reads no hero again, a real absence reads each one before its card
// ci-run: node tests/tab-left.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tab-left.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';

const FILE = new URL('../src/app/tab-left.js', import.meta.url);

async function judge(src) {
  const { watchTabLeft, GLANCE_MS } = await import('data:text/javascript,' + encodeURIComponent(src + '\n//' + Math.random()));
  const bad = [];
  const play = async (what, moves, want) => {
    const on = {}; const log = []; let t = 1e6;
    const heroes = [0, 1, 2, 3].map((n) => ({ load: async () => { log.push('read ' + n); if (n === 3) throw new Error('lost'); } }));
    const alerts = { attend: (h) => log.push(h ? 'back' : 'away') };
    watchTabLeft({ addEventListener: (k, f) => { on[k] = f; } }, () => alerts, () => ({ characters: () => heroes }), () => t);
    for (const m of moves) { if (typeof m === 'number') t += m; else { on[m](); await new Promise((r) => setTimeout(r, 0)); } }
    if (log.join(',') !== want) bad.push(`${what}: ${log.join(',')}, want ${want}`);
  };
  const reads = 'read 0,read 1,read 2,read 3';
  await play('a glance', ['blur', 3000, 'focus'], 'away,back');
  await play('just under the line', ['blur', GLANCE_MS - 1, 'focus'], 'away,back');
  await play('a real absence', ['blur', GLANCE_MS, 'focus'], `away,${reads},back`);
  await play('a second blur keeps the first one\'s start', ['blur', GLANCE_MS - 1000, 'blur', 2000, 'focus'], `away,away,${reads},back`);
  await play('each absence is timed by itself', ['blur', GLANCE_MS, 'focus', 5000, 'blur', 1000, 'focus'], `away,${reads},back,away,back`);
  await play('a clock set back', ['blur', -50000, 'focus'], `away,${reads},back`);
  await play('a focus with nothing left', ['focus'], '');
  return bad;
}

const MUTANTS = [
  ['a glance reads every hero', 'gone < GLANCE_MS', 'gone < 0'],
  ['an absence reads none', 'gone < GLANCE_MS', 'gone < Infinity'],
  ['a glance never comes back', '{ a.attend(true); return; }', '{ return; }'],
  ['a second blur starts the absence again', 'if (!away) since = now();', 'since = now();'],
  ['a clock set back reads nothing', 'gone >= 0 && ', ''],
];

if (isMain(import.meta.url)) {
  const src = readFileSync(FILE, 'utf8');
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [what, from, to] of MUTANTS) {
      const hit = src.split(from).length === 2 && (await judge(src.replace(from, () => to))).length > 0;
      if (!hit) missed += 1;
      console.log(`${hit ? '✓ caught' : '✗ MISSED'}: ${what}`);
    }
    process.exit(missed ? 1 : 0);
  }
  const bad = await judge(src);
  for (const b of bad) console.error('✗ ' + b);
  if (bad.length) process.exit(1);
  console.log('✓ tab-left: a glance away reads nothing, a real absence reads every hero first');
}
