#!/usr/bin/env node
// ci-step: client-guards | Side-by-side guards each get their own copy of the tree
// ci-run: node tests/ci-slot.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ci-slot.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/ci-slot.mjs — THE SHELL THAT RUNS A JOB'S GUARDS SIDE BY SIDE (tools/ci-slot.sh) KEEPS THEM APART (2026-12-24).
//
// Guards plant faults in the tree and put them back. Two at once in one tree would read each other's plants: a false red, or a fault
// that hides another. This runs the real script on a small tree of its own, with steps that try to meet:
//
//   SLOT-1  what one step writes, no other step and not the checkout ever sees
//   SLOT-2  a step's own exit code is the script's, for a green and for a red
//   SLOT-3  as many steps work at once as the job says, never more
//   SLOT-4  no copy of the tree: exit 97 and the step never ran
//   SLOT-5  a red step's picture is copied back for the upload, its other writes are not
//   SLOT-6  the database cache is one for all: what a step stores there, the next one finds
//   SLOT-8  the job's variables reach the step whole, whatever becoming root does to them, and no copy of them is left on the disk
//   SLOT-7  a file a step keeps in the temp folder is its own (guards name theirs, hr-ground-advice-world.json)
//
// Linux only (mount namespaces, as on GitHub's runners); elsewhere it says so and judges nothing. --mutate plants a fault in the script
// per rule. Exit: 0 green · 1 red or escaped · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REAL = readFileSync(join(ROOT, 'tools/ci-slot.sh'), 'utf8').replace(/\r\n/g, '\n');

async function judge(script) {
  const fails = [];
  const dir = mkdtempSync(join(tmpdir(), 'ci-slot-'));
  const ws = join(dir, 'ws'); const temp = join(dir, 'temp'); const seen = join(dir, 'seen'); const bin = join(dir, 'bin');
  for (const d of [join(ws, 'tests'), temp, seen, bin]) mkdirSync(d, { recursive: true });
  writeFileSync(join(ws, 'tests/a.txt'), 'clean\n');
  writeFileSync(join(dir, 'ci-slot.sh'), script);
  let n = 0;
  const step = (body, env = {}) => new Promise((done) => {
    const file = join(dir, `step-${++n}.sh`);
    writeFileSync(file, body);
    const p = spawn('bash', [join(dir, 'ci-slot.sh'), file, '2'], {
      cwd: ws, stdio: 'ignore', timeout: 30000,
      env: { ...process.env, GITHUB_ACTIONS: '', GITHUB_WORKSPACE: ws, RUNNER_TEMP: temp, SEEN: seen, ...env },
    });
    p.on('close', (code) => done(code));
  });
  const said = (f) => (existsSync(join(seen, f)) ? readFileSync(join(seen, f), 'utf8').trim() : null);

  /* two steps that plant in the same file, hold it, and read it again; six more that only count who is working */
  const plant = (k) => step(`cat tests/a.txt > "$SEEN/before-${k}"; echo ${k} > tests/a.txt; touch "$SEEN/up-${k}"; sleep 1; cat tests/a.txt > "$SEEN/after-${k}"`);
  const pair = await Promise.all([plant('one'), plant('two')]);
  for (const k of ['one', 'two']) {
    if (said('before-' + k) !== 'clean' || said('after-' + k) !== k) fails.push(`SLOT-1 step ${k} read ${JSON.stringify([said('before-' + k), said('after-' + k)])}, not its own copy`);
  }
  if (readFileSync(join(ws, 'tests/a.txt'), 'utf8') !== 'clean\n') fails.push('SLOT-1 a step\'s write reached the checkout');
  if (pair.some((c) => c !== 0)) fails.push(`SLOT-2 two green steps ended ${pair.join(' and ')}`);

  const [red, crowd] = await Promise.all([
    step('echo shot > tests/red.png; echo x > tests/left.txt; exit 7'),
    Promise.all(Array.from({ length: 6 }, (_, i) => step(`mkdir "$SEEN/w-${i}"; ls -d "$SEEN"/w-* | wc -l > "$SEEN/count-${i}"; sleep 0.8; rmdir "$SEEN/w-${i}"`, { RUNNER_TEMP: join(dir, 'temp2') }))),
  ]);
  if (red !== 7) fails.push(`SLOT-2 a step that exits 7 ended ${red}`);
  if (!existsSync(join(ws, 'tests/red.png'))) fails.push('SLOT-5 a red step\'s picture did not come back');
  if (existsSync(join(ws, 'tests/left.txt'))) fails.push('SLOT-5 a red step\'s other write came back');
  const most = Math.max(...crowd.map((_, i) => Number(said(`count-${i}`)) || 0));
  if (most !== 2) fails.push(`SLOT-3 with 2 slots, ${most} step(s) worked at once`);

  await step('echo kept > tests/.pglite-cache/k');
  await step('cat tests/.pglite-cache/k > "$SEEN/cache"');
  if (said('cache') !== 'kept') fails.push('SLOT-6 the next step did not find what one stored in the cache');

  const probe = '"${TMPDIR:-/tmp}/' + basename(dir) + '-probe"';   // a name of this run's own: the mutants run at the same time
  await step('echo mine > ' + probe);
  await step('[ ! -e ' + probe + ' ] && touch "$SEEN/own-temp"; rm -f ' + probe);
  if (said('own-temp') === null) fails.push('SLOT-7 a step read what another kept in the temp folder');

  const word = 'two words, a "quote", a $dollar\nand a second line';
  await step('printf %s "$HR_WORD" > "$SEEN/word"; ls "${TMPDIR%/tmp}/env" > "$SEEN/left" 2>/dev/null || true', { HR_WORD: word });
  if (said('word') !== word) fails.push(`SLOT-8 the step read ${JSON.stringify(said('word'))} of a variable of the job`);
  if (said('left')) fails.push('SLOT-8 the job\'s variables are left in a file');

  /* a machine that refuses the overlay: a `mount` first on the path that says no to it */
  writeFileSync(join(bin, 'mount'), '#!/bin/sh\ncase "$*" in *overlay*) exit 32;; esac\nexec /bin/mount "$@"\n', { mode: 0o755 });
  const refused = await step('touch "$SEEN/ran"', { PATH: bin + ':' + process.env.PATH });
  if (refused !== 97 || existsSync(join(seen, 'ran'))) fails.push(`SLOT-4 with no overlay the step ended ${refused}${existsSync(join(seen, 'ran')) ? ' and ran all the same' : ''}`);
  return fails;
}

const MUTANTS = [
  ['the job\'s variables left to sudo', 'SLOT-8', /^\[ "\$\{HR_SLOT_INNER:-\}" != 1 \].*$/m, ':'],
  ['the variables left on the disk', 'SLOT-8', /^ {2}rm -f "\$HR_SLOT_DIR\/env"$/m, '  :'],
  ['the overlay left out (every step in the shared tree)', 'SLOT-1', /^ {2}mount -t overlay .*$/m, '  :'],
  ['a red step reported green', 'SLOT-2', /^exit "\$rc"$/m, 'exit 0'],
  ['no limit on how many work at once', 'SLOT-3', 'if flock -n "$slot"; then break 2; fi', 'break 2'],
  ['one slot, whatever the job asks', 'SLOT-3', 'seq "$slots"', 'seq 1'],
  ['a refused mount goes on in the shared tree', 'SLOT-4', 'set -euo pipefail', 'set -uo pipefail'],
  ['a red step\'s pictures dropped', 'SLOT-5', "-name '*.png'", "-name '*.none'"],
  ['every write of a red step copied back', 'SLOT-5', /\\\( -name '\*\.png' -o -name '\*\.log' \\\)/, ''],
  ['one temp folder for every step', 'SLOT-7', /^ {2}export TMPDIR=.*$/m, '  :'],
  ['a cache of its own for each step', 'SLOT-6', /^ {2}mount --bind "\$HR_SLOT_DIR\/cache" .*$/m, '  :'],
];

if (process.platform !== 'linux') { console.log('ci-slot: nothing judged here (the script needs Linux mount namespaces, as GitHub\'s runners have)'); process.exit(0); }
if (process.getuid() !== 0 && spawnSync('sudo', ['-n', 'true']).status !== 0) { console.error('HARNESS: ci-slot needs root or a sudo that asks nothing'); process.exit(2); }
const clean = await judge(REAL);
for (const f of clean) console.log('  ✗ ' + f);
if (clean.length) { console.log('ci-slot: RED'); process.exit(1); }
if (!process.argv.includes('--mutate')) { console.log('ci-slot: green (own copy, own exit code, two at a time, no copy no run, pictures back, one cache, own temp folder)'); process.exit(0); }
let escaped = 0;
const plants = MUTANTS.map(([name, rule, from, to]) => {
  const text = REAL.replace(from, () => to);
  if (text === REAL) { console.error(`HARNESS: "${name}" has no anchor in tools/ci-slot.sh`); process.exit(2); }
  return { name, rule, text };
});
for (const { name, rule, got } of await Promise.all(plants.map(async (p) => ({ ...p, got: await judge(p.text) })))) {
  const hit = got.find((f) => f.startsWith(rule));
  if (!hit) escaped++;
  console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${name}: ${hit || got[0] || 'every rule held'}`);
}
console.log(`ci-slot --mutate: ${MUTANTS.length - escaped}/${MUTANTS.length} caught`);
process.exit(escaped ? 1 : 0);
