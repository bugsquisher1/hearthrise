#!/usr/bin/env node
// ci-step: client-guards | Door-aware waits - a page test waits for a window through waitWin, never on data-hs-built alone
// ci-run: node tests/door-aware-waits.mjs
// ci-run: node tools/mutant-gate.mjs node tests/door-aware-waits.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
// tests/door-aware-waits.mjs — ONE WAY TO WAIT FOR A WINDOW (lane/door-aware-tests, 2026-12-09).
//
// A window behind a door (src/shell/window-door.js) is marked built while it still shows its Loading line, so a test that
// waits on the built mark alone reads a loading window. Seven windows moving behind doors turned preset-names and party-ui
// red that way, each patched by hand. The one door-aware wait is waitWin / winDrawn in tests/_client-harness.mjs; any other
// file under tests/ or tools/qa/ that names the built mark is red here.
//
//   node tests/door-aware-waits.mjs             exit 1 on a file naming the built mark outside the harness
//   node tests/door-aware-waits.mjs --selftest  plants a bare built wait and requires the rule to name it
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MARK = 'data-hs-' + 'built';
const HOME = new Set(['tests/_client-harness.mjs', 'tests/door-aware-waits.mjs']);

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (n !== 'node_modules' && !n.startsWith('.')) walk(p, out); }
    else if (/\.(mjs|js|cjs)$/.test(n)) out.push(p);
  }
  return out;
}

export function files() { return [...walk(join(ROOT, 'tests')), ...walk(join(ROOT, 'tools/qa'))].map((p) => relative(ROOT, p).split('\\').join('/')); }

/** Findings over these repo-relative files, reading each through `read` (the selftest plants a bare wait there). */
export function check(list, read = (f) => readFileSync(join(ROOT, f), 'utf8')) {
  const bad = [];
  for (const f of list) {
    if (HOME.has(f)) continue;
    read(f).split('\n').forEach((l, i) => { if (l.includes(MARK)) bad.push(`${f}:${i + 1} waits on ${MARK} alone (use waitWin / winDrawn from tests/_client-harness.mjs)`); });
  }
  return bad;
}

function main(argv) {
  const list = files();
  if (argv.includes('--selftest')) {
    const victim = 'tests/preset-names.mjs';
    const bad = check(list, (f) => readFileSync(join(ROOT, f), 'utf8') + (f === victim ? `\nawait wait(page, () => document.querySelector('[data-hs-win="shop"] [${MARK}]'), null, 3000);\n` : ''));
    const ok = bad.some((l) => l.startsWith(victim + ':'));
    const home = check(['tests/_client-harness.mjs']).length === 0;
    console.log(ok && home ? 'door-aware-waits --selftest: the planted bare wait is caught, the harness passes' : 'door-aware-waits --selftest: RED, a planted bare wait passed');
    return ok && home ? 0 : 1;
  }
  const bad = check(list);
  for (const l of bad) console.log('  ✗ ' + l);
  console.log(bad.length ? `door-aware-waits: RED (${bad.length})` : `door-aware-waits: ${list.length} files, every window wait goes through waitWin`);
  return bad.length ? 1 : 0;
}
if (isMain(import.meta.url)) process.exit(main(process.argv.slice(2)));
