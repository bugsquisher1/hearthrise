#!/usr/bin/env node
// tests/edge-comments.mjs — THE ENGINE SHIPS WITHOUT ITS COMMENTS AND IS THE SAME PROGRAM (2026-12-24).
//
//   node tests/edge-comments.mjs              the guard
//   node tests/edge-comments.mjs --selftest   a stripper that breaks code must turn its rule red
//
// ci-step: economy-selftests-2 | The engine ships without its comments and is the same program (tests/edge-comments.mjs)
// ci-run: node tests/edge-comments.mjs
// ci-run: node tools/mutant-gate.mjs node tests/edge-comments.mjs --selftest
// mutant-anchors: none — every --selftest case hands a wrong stripper the real modules in memory
//
// WHY. tools/pack-edge.mjs leaves comments out of what it deploys (tools/strip-comments.mjs). A stripper that reads a string as
// a comment, or joins two lines, would change a price or a rule in the one engine that pays players. For every module of every
// function's payload, against the file on disk:
//   EC-1 SAME     esbuild, a parser of its own, prints the very same program from both
//   EC-2 LINES    every token stands on the line it has on disk, so a live error's line is the repo's
//   EC-3 GONE     no comment is left
//   EC-4 HARD     the same three on the lines a pattern gets wrong (a `//` in a string, a template, a regular expression; a
//                 comment that is all that parts two words; a line break inside a comment)
//   EC-5 FLOOR    at least MIN_FILES modules read, and hr-accrue among the functions
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { isMain } from './_is-main.mjs';
import { HASH_FILE, functionNames, pack, rewriteFunctionSource, stripVersionQueries } from '../tools/pack-edge.mjs';
import { stripComments, tokensOf } from '../tools/strip-comments.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MIN_FILES = 100;

const HARD = [
  ['a string', "export const a = 'https://x.y/z'; // gone\n"],
  ['a string that holds a whole comment', 'export const a = "/* kept */ // kept";\n'],
  ['a template', 'export const a = (b) => `//${b /* gone */}/* kept */ // kept`;\n'],
  ['a template that spans lines', 'export const a = `\n// kept\n/* kept */\n`;\n'],
  ['a regular expression', "export const a = /[/*]\\/\\/x/.test('q'); // gone\n"],
  ['a division, then a comment', 'export const a = (b, c) => b / c // gone / kept\n  / 2;\n'],
  ['a comment that parts two words', 'export const a = (b) => { return/* gone */b; };\n'],
  ['a line break inside a comment ends the statement', 'export const a = (b) => { return /*\n*/ b; };\n'],
  ['a comment between statements with no semicolon', 'let a = 1 // gone\nlet b = 2 /* gone */\nexport { a, b }\n'],
  ['a comment last in the file', 'export const a = 1;\n// gone'],
];

const printed = (src, name) => transformSync(src, { minifyWhitespace: true, legalComments: 'none', charset: 'utf8', loader: name.endsWith('.ts') ? 'ts' : 'js' }).code;
/* each token's text and line; and whether anything but space stands between two of them */
function read(src, name) {
  let line = 1; let at = 0; const tokens = []; let comments = 0;
  for (const t of tokensOf(src, name)) {
    if (/\S/.test(src.slice(t.from, t.start))) comments += 1;
    line += (src.slice(at, t.start).match(/\n/g) || []).length;
    at = t.start;
    tokens.push(`${line} ${src.slice(t.start, t.end)}`);
  }
  return { tokens, comments };
}

/** What is wrong with `shipped` as `disk` without its comments. */
export function judge(name, disk, shipped) {
  let got;
  try { got = read(shipped, name); } catch (e) { return [`EC-1 ${name}: what ships does not parse (${String(e.message).slice(0, 120)})`]; }
  const out = [];
  let same = false;
  try { same = printed(disk, name) === printed(shipped, name); } catch { /* not the same, then */ }
  if (!same) out.push(`EC-1 ${name}: what ships is not the program on disk`);
  const want = read(disk, name);
  const i = want.tokens.findIndex((t, k) => t !== got.tokens[k]);
  if (i >= 0 || want.tokens.length !== got.tokens.length) out.push(`EC-2 ${name}: a token is not where the disk has it: disk "${String(want.tokens[i]).slice(0, 60)}", shipped "${String(got.tokens[i]).slice(0, 60)}"`);
  if (got.comments) out.push(`EC-3 ${name}: ${got.comments} comment(s) still ship`);
  return out;
}

const hard = (strip) => HARD.flatMap(([what, src]) => judge(`${what}.js`, src, strip(src, 'x.js')).map((p) => 'EC-4 ' + p));

async function modules() {
  const out = [];
  const fns = await functionNames();
  for (const fn of fns) {
    const { files, problems } = await pack(fn);
    if (problems.length) throw new Error(problems.join('; '));
    for (const f of files) {
      if (f.config) continue;
      const src = readFileSync(join(ROOT, f.origin), 'utf8');
      const disk = f.vendored ? stripVersionQueries(src) : rewriteFunctionSource(src);
      out.push({ name: f.name, disk, shipped: f.name === HASH_FILE ? f.content.replace(/'[0-9a-f]{64}'/, "'unpacked'") : f.content });
    }
  }
  return { fns, out };
}

async function main() {
  const { fns, out } = await modules();
  if (process.argv.includes('--selftest')) {
    const noLines = (s) => stripComments(s).replace(/\n\s*\n/g, '\n');
    const pattern = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    const big = out.reduce((a, b) => (a.disk.length > b.disk.length ? a : b));
    const cases = [
      ['clean: the stripper as it is', hard(stripComments), null],
      ['a stripper that is a pattern, on the hard lines', hard(pattern), 'EC-4 EC-1'],
      ['a stripper that drops empty lines', out.flatMap((m) => judge(m.name, m.disk, noLines(m.disk))), 'EC-2'],
      ['a module shipped as written', judge(big.name, big.disk, big.disk), 'EC-3'],
      ['one number moved', judge(big.name, big.disk, big.shipped.replace(/\b([1-8])\b/, (n) => String(Number(n) + 1))), 'EC-1'],
    ];
    let bad = 0;
    for (const [name, got, want] of cases) {
      const ok = want === null ? !got.length : got.some((g) => g.startsWith(want));
      if (!ok) bad += 1;
      console.log(`${ok ? '✓' : '✗'} ${name} → ${got[0] ? got[0].slice(0, 120) : 'GREEN'} (want ${want || 'GREEN'})`);
    }
    if (bad) { console.error(`✗ edge-comments --selftest: ${bad} of ${cases.length} wrong`); process.exit(1); }
    console.log(`✓ edge-comments --selftest: all ${cases.length} behave`);
    return;
  }
  const problems = [...hard(stripComments), ...out.flatMap((m) => judge(m.name, m.disk, m.shipped))];
  if (out.length < MIN_FILES || !fns.includes('hr-accrue')) problems.push(`EC-5 only ${out.length} module(s) read, of ${fns.join(', ')}: the payload is not being read`);
  if (problems.length) { for (const p of problems.slice(0, 20)) console.error('✗ ' + p); console.error(`✗ edge-comments: ${problems.length} problem(s)`); process.exit(1); }
  console.log(`✓ edge-comments: ${out.length} modules ship as the program on disk, line for line, with no comment left`);
}

if (isMain(import.meta.url)) await main();
