#!/usr/bin/env node
// tests/hunt-core/run-all.mjs — THE ONE CI STEP FOR THE HUNT CORE (HUNT_SCREEN_SPEC §1.6).
//
// Runs every tests/hunt-core/*.mjs (this file excepted), each in its own node
// process, and exits non-zero if any is red. Each test file carries its own
// cases AND its mutation proofs (planted into temp copies of src/core +
// src/data, never the tree). A core lane adds a test file here; nobody edits smoke.yml for it.
//
//   node tests/hunt-core/run-all.mjs            every file's cases (every run)
//   node tests/hunt-core/run-all.mjs --mutate   every file's cases and mutants (the nightly, behind tools/mutant-gate.mjs; a push
//                                               that edits a file here plays that file's, tools/lib/night-proofs.mjs)
//   node tests/hunt-core/run-all.mjs leash grid  just those (with or without --mutate)
//   ...--shard=K/N                              every Nth of those files from the Kth
//   node tests/hunt-core/leash.mjs              one file, cases and mutants
//
// THE MUTANTS WAIT FOR THE NIGHT (Tyler, 2026-12-23). They ran inside the plain step, so no gate ever skipped them: about half of its
// 28 minutes on every run. By day each file stops after its cases (tests/_mutant-batch.mjs casesDone), and a file that does not say it
// stopped is red, so a new file cannot carry its mutants back into every run.
//
// FOUR AT A TIME, AS A POOL (lane r-green-first, 2026-11-07). This ran the files in fixed
// batches of four and waited for each batch's slowest before starting the next, so the
// step cost the SUM of nine batch maxima: drop-tables (335 s), first-week-bands (287 s) and
// temper-play (110 s, retired 2026-11-26) each held three idle slots. Run 42351653896: 33 files, 1,365 s of
// work, 989 s of step (16.5 min, the long pole of economy-selftests and so of most
// releases). A free slot now takes the next file at once: the same 33 files, the same 4
// processes, the same verdict; ~400 s modelled from that run's own per-file times.
// tests/hunt-core/pool.mjs proves the pool (every file once, never past four, no barrier).
//
// ITS OWN JOB (lane/ci-reds-1127): this step ran 11.0-26.5 min (first-week-bands alone up to 24.4) and took economy-selftests past its 52
// on 45939361593, so it stands alone in economy-selftests-5.
// ci-step: economy-selftests-5 | Hunt core — movement, leash, world step (cases; the mutants at night)
// ci-run: node tests/hunt-core/run-all.mjs
// THE MUTANTS IN THREE JOBS (2026-12-23): v0.3.39's release run (51335892552) edited hunt-core tests, so one job played the cases (504 s) and then
// their mutants (1,418 s): 33 of the run's 40 minutes. On that run's own times each third is 7 to 8 min of work.
// The second third grew to 33 to 45 min and was cut off at its limit (52458328847), beside a first third of 8: its files are every sixth from the second (2 and 8 of 12, two parts: one went past half an hour, 2027-01-01) and from the fifth, which plays there.
// ci-step: economy-selftests-6 | Hunt core, mutants shard 1 of 3, and the second third's other half
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=1/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=7/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=4/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=10/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=5/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=11/12
// ci-step: economy-selftests-7 | Hunt core, mutants shard 2 of 3, its first half
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=2/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=8/12
// ci-step: economy-selftests-8 | Hunt core, mutants shard 3 of 3
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=3/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=9/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=6/12
// ci-run: node tools/mutant-gate.mjs node tests/hunt-core/run-all.mjs --mutate --shard=12/12
import { readdirSync, readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { isMain } from '../_is-main.mjs';
import { CASES_ONLY_SAID } from '../_mutant-batch.mjs';
import { guardSources, touchedBy } from '../../tools/lib/guard-deps.mjs';
import { fixtureSide, readHarness } from '../../tools/lib/harness-deps.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
export const POOL = 4;

/**
 * Run `work(item)` for every item, at most `size` at once; a free slot takes the next item at
 * once. Resolves to the results in the items' order.
 */
export async function pool(items, size, work) {
  const out = new Array(items.length);
  let next = 0;
  const lane = async () => { while (next < items.length) { const i = next++; out[i] = await work(items[i], i); } };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(size, items.length)) }, lane));
  return out;
}

/* EVERY FILE UNDER A HEAP BUDGET (lane/nightly-red-1128). A file that imports a planted copy of src per mutant keeps every copy (ES
   modules never unload; tests/_mutant-batch.mjs), against the ~2,048 MB heap of GitHub's Node 20 that killed alpha-windows-pure (nightly
   46142108500). Each process here, and each mutant batch it spawns, writes its heap AT EXIT (fixtures/heap-report.mjs), garbage included:
   it reads the growth of a runner that keeps its copies, not a mid-run peak. A file over HEAP_BUDGET_MB, half that heap, is RED before
   it is an out-of-memory crash; a file no process measured is RED too, never green by silence. pool.mjs proves both bite. */
export const HEAP_BUDGET_MB = 1024;
const HEAP_REPORT = pathToFileURL(join(DIR, 'fixtures', 'heap-report.mjs')).href;

/** The largest heap any of a file's processes wrote ({ heapMB, rssMB } lines), or null when none did. */
export function heapOf(text) {
  let top = null;
  for (const l of String(text || '').split('\n')) {
    try { const r = JSON.parse(l); if (Number.isFinite(r.heapMB) && (!top || r.heapMB > top.heapMB)) top = r; } catch { /* not a report line */ }
  }
  return top;
}

/** A file's verdict under its heap budget: its exit code, or 1 with the reason when its heap went over. */
export function underBudget(r, budgetMB = HEAP_BUDGET_MB) {
  if (!r.heap) return r.code === 0 ? { ...r, code: 1, out: r.out + '\nHEAP  ' + r.f + ' wrote no heap line: its budget was not judged (fixtures/heap-report.mjs)' } : r;
  if (r.heap.heapMB <= budgetMB) return r;
  return { ...r, code: r.code || 1, out: r.out + '\nHEAP  ' + r.f + ' held ' + r.heap.heapMB + ' MB of heap, over its ' + budgetMB
    + ' MB budget (GitHub\'s Node 20 stops near 2,048): judge its mutants in batches (fixtures/h1.js judgeMutants)' };
}

export const runOne = (f, { dir = DIR, budgetMB = HEAP_BUDGET_MB, measure = heapOf, verdict = underBudget } = {}) => new Promise((resolve) => {
  const t0 = Date.now();
  const report = join(mkdtempSync(join(tmpdir(), 'hr-heap-')), 'heap.jsonl');
  const p = spawn(process.execPath, ['--import=' + HEAP_REPORT, join(dir, f)], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, HR_HEAP_REPORT: report } });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => {
    let heap = null;
    try { heap = measure(readFileSync(report, 'utf8')); } catch { /* no process wrote a line: unmeasured */ }
    rmSync(dirname(report), { recursive: true, force: true });
    resolve(verdict({ f, code, out, ms: Date.now() - t0, heap }, budgetMB));
  });
});

/** The files a push's proof plays: those its diff edits, and those that load a fixture or a helper it edits. `changed`: the gate's
    list (HR_MUTANT_SCOPE), or null for every file. `graphOf`: the tests and their fixtures (tools/lib/harness-deps.mjs). */
export function picked(files, changed, graphOf = () => readHarness(join(DIR, '..', '..'), guardSources(join(DIR, '..', '..')), { engine: false })) {
  if (!changed || changed.includes(AT + 'run-all.mjs')) return files;
  const mine = changed.filter((f) => f.startsWith(AT) || HELPERS.includes(f));
  if (!mine.length) return [];
  const graph = graphOf();
  const hit = new Set([...touchedBy(mine, graph.sources).keys(), ...fixtureSide(mine, { graph }).keys()]);
  return files.filter((f) => hit.has(AT + f));
}
const AT = 'tests/hunt-core/';
const HELPERS = ['tests/_mutant-batch.mjs', 'tests/_mutant-verdict.mjs'];

/** `--shard=K/N` as [K, N]; null without one; NaN when it is malformed. */
export function shardArg(argv) {
  const a = argv.find((x) => x.startsWith('--shard')); if (!a) return null;
  const m = /^--shard=(\d+)\/(\d+)$/.exec(a);
  return m && +m[1] >= 1 && +m[1] <= +m[2] ? [+m[1], +m[2]] : NaN;
}
/** Every Nth file from the Kth: N shards hold every file once. */
export const shardOf = (files, shard) => (shard ? files.filter((_, i) => i % shard[1] === shard[0] - 1) : files);

/** A day's verdict on a file: red too when it never said that its mutants wait. */
export const verdictOf = (r, mutate) => (mutate || r.code !== 0 || r.out.split('\n').includes(CASES_ONLY_SAID) ? r
  : { ...r, code: 1, out: r.out + '\nDAY  ' + r.f + ' did not stop after its cases: call casesDone(R) (tests/_mutant-batch.mjs) where its mutants begin' });

/** What the gate handed over (tools/mutant-gate.mjs), or null: every file. */
function scopeOf(env) {
  if (!env.HR_MUTANT_SCOPE) return null;
  try { const c = JSON.parse(readFileSync(env.HR_MUTANT_SCOPE, 'utf8')).changed; return Array.isArray(c) ? c : null; } catch { return null; }
}

async function main(argv) {
  const only = argv.filter((a) => !a.startsWith('-'));
  const mutate = argv.includes('--mutate');
  const all = readdirSync(DIR).filter((f) => f.endsWith('.mjs') && f !== 'run-all.mjs').sort();
  const shard = shardArg(argv);
  if (Number.isNaN(shard)) { console.error('run-all: want --shard=K/N, 1 <= K <= N'); return 2; }
  const whole = picked(all, mutate ? scopeOf(process.env) : null).filter((f) => !only.length || only.includes(f.replace(/\.mjs$/, '')));
  if (!whole.length) { console.error('run-all: no hunt-core test files matched'); return 1; }
  const files = shardOf(whole, shard);
  if (!files.length) { console.log(`hunt-core: shard ${shard.join('/')} holds none of the ${whole.length} file(s) to play (${whole.join(', ')})`); return 0; }
  if (mutate) delete process.env.HR_CASES_ONLY; else process.env.HR_CASES_ONLY = '1';
  const t0 = Date.now();
  const results = (await pool(files, POOL, runOne)).map((r) => verdictOf(r, mutate));
  let red = 0;
  for (const r of results) {
    const tag = r.code === 0 ? 'ok ' : 'RED';
    console.log(tag + ' ' + r.f + ' (' + r.ms + ' ms, ' + (r.heap ? r.heap.heapMB + ' MB heap' : 'heap unmeasured') + ')');
    if (r.code !== 0) { red++; console.log(r.out.trim().split('\n').map((l) => '    ' + l).join('\n')); }
  }
  const top = results.filter((r) => r.heap).sort((a, b) => b.heap.heapMB - a.heap.heapMB)[0];
  console.log('hunt-core' + (mutate ? ', cases and mutants' : ', cases') + (shard ? ', shard ' + shard.join('/') + ' of ' + whole.length + ' files' : '') + ': ' + (results.length - red) + '/' + results.length + ' green, ' + Math.round((Date.now() - t0) / 1000) + ' s, ' + POOL + ' at a time'
    + (top ? ', top heap ' + top.heap.heapMB + ' MB (' + top.f + ') of a ' + HEAP_BUDGET_MB + ' MB budget' : ''));
  return red ? 1 : 0;
}

if (isMain(import.meta.url)) main(process.argv.slice(2)).then((c) => process.exit(c));
