#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/fx-pixel-clean.mjs — THE WORLD AND HUNT DRAW HARD PIXELS (ART_DIRECTION §2, §3; lane/fx-style-audit 2026-12-07)
//
// ci-step: client-guards | FX pixel-clean - no blur, glow, gradient or smooth ellipse in world and hunt drawing
// ci-run: node tests/fx-pixel-clean.mjs
// ci-run: node tools/mutant-gate.mjs node tests/fx-pixel-clean.mjs --selftest
//
//   node tests/fx-pixel-clean.mjs             gate
//   node tests/fx-pixel-clean.mjs --selftest  mutation proof
//
// The 12-07 effects audit found the last soft drawing beside pixel heroes: the tap-to-walk mark stroked as a smooth
// ring at screen resolution, the outdoor vignette a radial gradient, shadows and light pools anti-aliased canvas
// ellipses. They now draw whole pixels (src/world/core/pixel-ellipse.js, the rim's stepped bands). This guard keeps
// any canvas blur, glow, gradient or smooth curve out of src/world and src/hunt-view; an exception is a row in ALLOW
// with its reason. It also proves pixel-ellipse.js returns whole pixels.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ellipseRows, ellipseRing } from '../src/world/core/pixel-ellipse.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIRS = ['src/world', 'src/hunt-view'];
const BANNED = [
  ['shadowBlur', /\bshadowBlur\b/],
  ['createRadialGradient', /\bcreateRadialGradient\s*\(/],
  ['createLinearGradient', /\bcreateLinearGradient\s*\(/],
  ['createConicGradient', /\bcreateConicGradient\s*\(/],
  ['ctx filter', /\.filter\s*=\s*['"`]/],
  ['smooth ellipse', /\.ellipse\s*\(/],
  ['smooth arc', /\.arc\s*\(/],
  ['imageSmoothingEnabled = true', /imageSmoothingEnabled\s*=\s*true/],
];
/* 'path|rule' -> why it may. Empty today: every world and hunt draw is whole pixels. */
const ALLOW = Object.freeze({});

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

function files(dir) {
  const out = [];
  for (const n of readdirSync(join(ROOT, dir))) {
    const p = join(dir, n);
    if (statSync(join(ROOT, p)).isDirectory()) out.push(...files(p));
    else if (n.endsWith('.js')) out.push(p.replace(/\\/g, '/'));
  }
  return out;
}

export function scan(sources) {
  const bad = [];
  for (const [path, text] of sources) {
    const lines = strip(text).split('\n');
    lines.forEach((l, i) => {
      for (const [rule, re] of BANNED) if (re.test(l) && !ALLOW[path + '|' + rule]) bad.push(path + ':' + (i + 1) + ' ' + rule);
    });
  }
  return bad;
}

export function ellipseFaults() {
  const bad = [];
  for (const [cx, cy, rx, ry] of [[0, 0, 9, 4], [10.4, 7.7, 5.5, 2.25], [-3.2, 1.6, 30, 26]]) {
    const rows = ellipseRows(cx, cy, rx, ry);
    if (!rows.length) bad.push('no rows for ' + [cx, cy, rx, ry]);
    for (const r of rows) if (!r.every(Number.isInteger) || r[2] < 1) bad.push('a row off the pixel grid ' + r);
    const ys = rows.map((r) => r[1]);
    if (new Set(ys).size !== ys.length) bad.push('two rows on one line');
  }
  const ring = ellipseRing(9, 4);
  const on = new Set(ring.map(([i, j]) => i + ',' + j));
  for (const [i, j] of ring) if (!Number.isInteger(i) || !Number.isInteger(j) || !on.has(-i - 1 + ',' + j)) bad.push('ring not whole and mirrored at ' + i + ',' + j);
  if (ring.length < 20) bad.push('ring too thin: ' + ring.length);
  return bad;
}

function live() {
  const sources = DIRS.flatMap(files).map((p) => [p, readFileSync(join(ROOT, p), 'utf8')]);
  return { bad: scan(sources).concat(ellipseFaults()), n: sources.length };
}

if (process.argv.includes('--selftest')) {
  const base = live();
  if (base.bad.length) { console.error('selftest: the tree must be green first\n  ' + base.bad.join('\n  ')); process.exit(1); }
  let miss = 0;
  const plant = ['g.shadowBlur = 8;', 'const v = r.createRadialGradient(0, 0, 1, 0, 0, 2);', 'r.createLinearGradient(0, 0, 1, 1);',
    'g.createConicGradient(0, 0, 0);', "ctx.filter = 'blur(2px)';", 'ctx.ellipse(x, y, 9, 4, 0, 0, 7);', 'g.arc(1, 1, 3, 0, 7);', 'v.imageSmoothingEnabled = true;'];
  for (const line of plant) {
    const hit = scan([['src/hunt-view/combat-juice.js', 'const a = 1;\n' + line + '\n']]);
    if (!hit.length) { miss++; console.error('MISSED: ' + line); }
  }
  if (scan([['src/world/x.js', '// g.shadowBlur = 8\n/* ctx.ellipse(1) */\n']]).length) { miss++; console.error('a comment was read as code'); }
  console.log((miss ? '✗' : '✓') + ' fx-pixel-clean selftest: ' + (plant.length - miss) + '/' + plant.length + ' plants caught');
  process.exit(miss ? 1 : 0);
}

const { bad, n } = live();
if (bad.length) { console.error('✗ fx-pixel-clean: soft drawing beside pixel art (core/pixel-ellipse.js, the rim bands):\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('✓ fx-pixel-clean: ' + n + ' world and hunt files draw whole pixels; pixel-ellipse rows and ring whole');
