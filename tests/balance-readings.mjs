#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/balance-readings.mjs — A CHECK THAT PASSES ON AN OLD READING SAYS SO (2026-12-24).
//
// Some balance checks play nothing: they judge numbers a long run measured and kept in a file. EL-PAY passed on December 24 on a reading
// from November 23, taken before the new Talents, and nothing on the run said it. This lists every kept reading a check judges, its date
// and whether the game moved since, and on GitHub puts one yellow warning on the run. An old reading is never red here: re-measuring takes
// hours and is the designer's call. Red is only a reading nobody could date:
//   BR-1  every listed reading is in the tree and has a date
//   BR-2  every measured file a test names under tools/balance-program is listed (or stands in SAMPLES with its reason)
// A reading with an `inputHash`/`hash` is current while the engine and data under it are the ones it was played on. One without (the Danger
// lab's, before 2026-12-24) can't be matched, so it reads as out of date.
// --selftest: a moved hash, no stamp, no date, a missing file and an unlisted reading are each told; a current one is silent.
// mutant-anchors: none — every plant is an object in memory
// ci-step: client-guards | Balance readings - which kept measurements are out of date (a warning), and none without a date
// ci-run: node tests/balance-readings.mjs
// ci-run: node tools/mutant-gate.mjs node tests/balance-readings.mjs --selftest
// Exit 0 (current or not) · 1 a reading without a date, or not listed.
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { inputHash } from '../tools/balance-program/progression-grid.mjs';
import { matrixHash } from '../tools/balance-program/balance-matrix.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BP = 'tools/balance-program/';

/* THE READINGS A CHECK JUDGES. `played` is the day a file without its own `at` was measured; a new run writes `at` and `inputHash` itself */
export const READINGS = Object.freeze([
  { file: BP + 'redesign/tuning/final/c0-muster-ref.json', what: 'hunting pay against wages', by: 'tests/econ-levers.mjs', played: '2026-11-23' },
  { file: BP + 'redesign/econ/rune-prices-muster-L60.json', what: 'supply cost as a share of pay', by: 'tests/econ-levers.mjs', played: '2026-12-23' },
  { file: BP + 'redesign/foundations/muster-ref.json', what: 'food and mana use, Muster Barrows', by: 'tests/sustain.mjs', played: '2026-11-23' },
  { file: BP + 'redesign/foundations/wing-ref.json', what: 'food and mana use, Catacomb Bone Wing', by: 'tests/sustain.mjs', played: '2026-11-23' },
  { file: BP + 'redesign/foundations/hasks-ref.json', what: 'food and mana use, Hasks Ford', by: 'tests/sustain.mjs', played: '2026-12-14' },
  { file: BP + 'progression-grid.json', what: 'the balance bands at every Level', by: 'tests/balance-guard.mjs', hash: 'grid' },
  { file: BP + 'balance-matrix-subset.json', what: 'the balance matrix', by: 'tools/balance-program/balance-matrix.mjs --report', hash: 'matrix' },
  { file: BP + 'ground-rates.json', what: 'pay and XP a ground', by: 'tools/balance-program/atlas/rates.mjs', hash: 'matrix', played: '2026-11-27' },
]);
/* measured files a test names without judging the game on them */
export const SAMPLES = Object.freeze({
  [BP + 'redesign/econ/after-muster-L60.json']: 'econ-levers plants it as the wrong reading',
  [BP + 'redesign/grounds/muster_barrows-ref.json']: 'engine-parity cites it in a comment',
});

const DAY = 86400e3;
/** One reading's state from its document: { date, days, current, why }. `hashes` = { grid, matrix } of this tree. Pure. */
export function stateOf(row, doc, hashes, now) {
  const date = String((doc && doc.at) || row.played || '').slice(0, 10);
  const stamp = doc && (doc.inputHash || doc.hash), here = hashes[row.hash || 'grid'];
  const ok = /^\d{4}-\d\d-\d\d$/.test(date);
  return { date: ok ? date : null, days: ok ? Math.max(0, Math.floor((now - Date.parse(date)) / DAY)) : null, current: !!stamp && stamp === here,
    why: !stamp ? 'no stamp' : stamp === here ? 'current' : 'the game changed since' };
}

/** The problems and the lines for `readings`; `docOf(file)` is the document, or null. Pure. */
export function judge({ readings, samples, docOf, named, hashes, now }) {
  const problems = [], rows = [];
  for (const r of readings) {
    const doc = docOf(r.file);
    if (!doc) { problems.push('BR-1 ' + r.file + ' is listed and not in the tree'); continue; }
    const s = stateOf(r, doc, hashes, now);
    if (!s.date) { problems.push('BR-1 ' + r.file + ' has no date: write `at` into it, or `played` in READINGS'); continue; }
    rows.push({ ...r, ...s });
  }
  const known = new Set([...readings.map((r) => r.file), ...Object.keys(samples)]);
  for (const f of named) if (!known.has(f)) problems.push('BR-2 a test names ' + f + ', a measured file that READINGS does not list');
  return { problems, rows };
}

/** The one warning for the run, or null when every reading is current. Pure. */
export function warningOf(rows) {
  const old = rows.filter((r) => !r.current).sort((a, b) => b.days - a.days);
  if (!old.length) return null;
  return old.length + ' of ' + rows.length + ' balance readings are out of date. The checks that use them passed on old numbers: '
    + old.map((r) => r.what + ' (' + r.date + ', ' + r.days + ' day' + (r.days === 1 ? '' : 's') + ')').join('; ') + '.';
}

const load = (f) => (existsSync(join(ROOT, f)) ? JSON.parse(readFileSync(join(ROOT, f), 'utf8')) : null);
/* a measured file has seeds and cells; a table of rules under the same folder has neither */
function namedReadings() {
  const files = [...readdirSync(join(ROOT, 'tests')).map((f) => 'tests/' + f), ...readdirSync(join(ROOT, 'tests/hunt-core')).map((f) => 'tests/hunt-core/' + f)];
  const found = new Set();
  for (const f of files) if (f.endsWith('.mjs')) for (const m of readFileSync(join(ROOT, f), 'utf8').matchAll(/tools\/balance-program\/[\w./-]+\.json/g)) found.add(m[0]);
  return [...found].filter((f) => { const d = load(f); return d && d.seeds && d.cells; });
}

function selftest() {
  const now = Date.parse('2026-12-24T12:00Z'), hashes = { grid: 'g1', matrix: 'm1' };
  const R = [{ file: 'a.json', what: 'pay', by: 't', hash: 'matrix' }];
  const run = (doc, extra = {}) => judge({ readings: R, samples: {}, docOf: () => doc, named: [], hashes, now, ...extra });
  const says = (x) => warningOf(x.rows) || '';
  const fresh = { at: '2026-12-20T01:00Z', hash: 'm1' };
  const cases = [
    ['a current reading is silent', () => { const x = run(fresh); return !x.problems.length && says(x) === ''; }],
    ['a moved game is told with its date and age', () => /1 of 1 .*pay \(2026-12-20, 4 days\)/.test(says(run({ ...fresh, hash: 'm0' })))],
    ['the hash is the one the file was stamped with, not the other', () => says(run({ ...fresh, hash: 'g1' })) !== ''],
    ['no stamp reads as out of date', () => says(run({ at: '2026-12-24' })) !== ''],
    ['a date on the list serves a file without one', () => says(judge({ readings: [{ ...R[0], played: '2026-11-23' }], samples: {}, docOf: () => ({}), named: [], hashes, now })).includes('2026-11-23, 31 days')],
    ['no date is red', () => run({ hash: 'm1' }).problems.some((p) => p.startsWith('BR-1'))],
    ['a missing file is red', () => run(null).problems.some((p) => p.startsWith('BR-1'))],
    ['an unlisted reading is red', () => run(fresh, { named: ['b.json'] }).problems.some((p) => p.startsWith('BR-2'))],
    ['a sample with its reason is not', () => !run(fresh, { named: ['b.json'], samples: { 'b.json': 'x' } }).problems.length],
  ];
  let bad = 0;
  for (const [name, f] of cases) { const ok = f(); if (!ok) bad++; console.log((ok ? '✓ ' : '✗ ') + name); }
  console.log('balance-readings --selftest: ' + (cases.length - bad) + ' of ' + cases.length);
  return bad ? 1 : 0;
}

function main() {
  const { problems, rows } = judge({ readings: READINGS, samples: SAMPLES, docOf: load, named: namedReadings(), hashes: { grid: inputHash(ROOT), matrix: matrixHash(ROOT) }, now: Date.now() });
  for (const r of rows) console.log((r.current ? 'current     ' : 'OUT OF DATE ') + r.date + '  ' + r.what + '  (' + r.by + '; ' + r.why + ')');
  const w = warningOf(rows);
  if (w) console.log((process.env.GITHUB_ACTIONS ? '::warning title=Old balance readings::' : '') + w);
  for (const p of problems) console.error('✗ ' + p);
  return problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) process.exit(process.argv.includes('--selftest') ? selftest() : main());
